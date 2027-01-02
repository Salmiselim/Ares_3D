-- ============================================================
-- ARES 3D Studio — Supabase setup (run once)
-- ------------------------------------------------------------
-- Supabase dashboard → SQL Editor → New query → paste this whole
-- file → Run. It is safe to run again: it only creates what is
-- missing and refreshes the security rules and functions.
--
-- ADMIN EMAIL: only the account with this email can add, edit or
-- delete products and photos. To change it, replace it in the
-- is_admin() function below AND in src/app/supabase.config.ts.
-- ============================================================

-- ---------- Products table ----------
create table if not exists public.products (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  description    text not null default '',     -- short text on the card
  details        text not null default '',     -- longer text in the order window
  price          numeric(10,2) not null check (price >= 0),
  old_price      numeric(10,2) check (old_price >= 0), -- shown crossed out (sale)
  category       text not null default '',
  badge          text not null default '',     -- ribbon, e.g. "New"
  images         text[] not null default '{}', -- photo URLs, first = cover
  colors         text[] not null default '{}', -- colours the customer can pick
  material       text not null default '',
  dimensions     text not null default '',
  lead_time      text not null default '',     -- e.g. "3–5 days"
  is_best_seller boolean not null default false,
  is_visible     boolean not null default true,
  in_stock       boolean not null default true,
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists products_touch_updated_at on public.products;
create trigger products_touch_updated_at
  before update on public.products
  for each row execute function public.touch_updated_at();

-- ---------- Who is the admin ----------
create or replace function public.is_admin()
returns boolean language sql stable as $$
  select coalesce(auth.jwt() ->> 'email', '') = 'aresstudio26@gmail.com'
$$;

-- ---------- Security rules for products ----------
alter table public.products enable row level security;

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

drop policy if exists "Anyone can read visible products" on public.products;
create policy "Anyone can read visible products" on public.products
  for select using (is_visible or public.is_admin());

drop policy if exists "Admin can add products" on public.products;
create policy "Admin can add products" on public.products
  for insert to authenticated with check (public.is_admin());

drop policy if exists "Admin can edit products" on public.products;
create policy "Admin can edit products" on public.products
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin can delete products" on public.products;
create policy "Admin can delete products" on public.products
  for delete to authenticated using (public.is_admin());

-- ---------- Photo storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admin can upload product photos" on storage.objects;
create policy "Admin can upload product photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admin can replace product photos" on storage.objects;
create policy "Admin can replace product photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

-- Storage only deletes (or replaces) files the account can also see.
drop policy if exists "Admin can see product photos" on storage.objects;
create policy "Admin can see product photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admin can delete product photos" on storage.objects;
create policy "Admin can delete product photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

-- ---------- Starter products (only if the table is empty) ----------
insert into public.products (name, price, description, badge, is_best_seller, sort_order, lead_time)
select * from (values
  ('Custom Keychain', 15, 'Personalised 3D-printed keychain. Pick your name, logo or favourite character.', '', true, 10, '3–5 days'),
  ('Phone Stand', 35, 'Sleek desktop stand with adjustable angle. Fits all phone sizes.', '', false, 20, '3–5 days'),
  ('Tabletop Miniature', 45, 'High-detail miniature for D&D, Warhammer or display. Unpainted or painted.', 'Made to order', false, 30, '5–7 days'),
  ('Custom Figurine', 120, 'Send us a reference — we model and print a one-of-a-kind figurine of you, your pet or your character.', '', false, 40, '7–10 days')
) as seed(name, price, description, badge, is_best_seller, sort_order, lead_time)
where not exists (select 1 from public.products);

-- ============================================================
-- ORDERS
-- ------------------------------------------------------------
-- Every order placed on the shop is saved here (the email is
-- still sent too). Customers can only ADD an order; only the
-- admin can see, update or delete orders.
-- The price, total and product name are always taken from the
-- products table, so nobody can change the price they pay.
-- ============================================================

create table if not exists public.orders (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  customer_name    text not null check (char_length(customer_name) between 1 and 100),
  customer_phone   text not null check (char_length(customer_phone) between 3 and 40),
  customer_address text not null check (char_length(customer_address) between 1 and 500),
  notes            text not null default '' check (char_length(notes) <= 1000),
  product_id       uuid references public.products(id) on delete set null,
  product_name     text not null default '',
  color            text not null default '' check (char_length(color) <= 40),
  quantity         integer not null check (quantity between 1 and 100),
  unit_price       numeric(10,2) not null default 0,
  total            numeric(10,2) not null default 0,
  status           text not null default 'new'
                   check (status in ('new', 'confirmed', 'printing', 'shipped', 'delivered', 'cancelled')),
  admin_note       text not null default ''
);

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_product_id_idx on public.orders (product_id);

drop trigger if exists orders_touch_updated_at on public.orders;
create trigger orders_touch_updated_at
  before update on public.orders
  for each row execute function public.touch_updated_at();

-- Checks a new order and fills in the real price from the product.
create or replace function public.orders_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  p public.products;
begin
  select * into p from public.products where id = new.product_id;
  if not found or not p.is_visible then
    raise exception 'This product is no longer available.';
  end if;
  if not p.in_stock then
    raise exception 'Sorry, this product is sold out.';
  end if;
  if coalesce(array_length(p.colors, 1), 0) > 0 and not (new.color = any (p.colors)) then
    raise exception 'Please choose one of the available colours.';
  end if;
  if coalesce(array_length(p.colors, 1), 0) = 0 then
    new.color := '';
  end if;

  new.product_name := p.name;
  new.unit_price   := p.price;
  new.total        := p.price * new.quantity;
  new.status       := 'new';
  new.admin_note   := '';
  new.created_at   := now();
  new.updated_at   := now();
  return new;
end $$;

drop trigger if exists orders_before_insert on public.orders;
create trigger orders_before_insert
  before insert on public.orders
  for each row execute function public.orders_before_insert();

alter table public.orders enable row level security;

grant insert on public.orders to anon, authenticated;
grant select, update, delete on public.orders to authenticated;

drop policy if exists "Customers can place orders" on public.orders;
create policy "Customers can place orders" on public.orders
  for insert to anon, authenticated with check (true);

drop policy if exists "Admin can see orders" on public.orders;
create policy "Admin can see orders" on public.orders
  for select to authenticated using (public.is_admin());

drop policy if exists "Admin can update orders" on public.orders;
create policy "Admin can update orders" on public.orders
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin can delete orders" on public.orders;
create policy "Admin can delete orders" on public.orders
  for delete to authenticated using (public.is_admin());

-- ============================================================
-- AUTOMATIC BEST SELLERS
-- ------------------------------------------------------------
-- The products with the most orders (cancelled ones don't count)
-- are marked as best sellers automatically, every time an order
-- is added, changes status or is deleted.
-- To show more or fewer best sellers, change top_n below and run
-- this file again.
-- ============================================================

create or replace function public.refresh_best_sellers()
returns void language plpgsql security definer set search_path = public as $$
declare
  top_n constant integer := 3;
  top_ids uuid[];
begin
  select coalesce(array_agg(product_id), '{}') into top_ids
  from (
    select product_id
    from public.orders
    where status <> 'cancelled' and product_id is not null
    group by product_id
    order by count(*) desc, sum(quantity) desc, max(created_at) desc
    limit top_n
  ) ranked;

  update public.products
  set is_best_seller = (id = any (top_ids))
  where is_best_seller is distinct from (id = any (top_ids));
end $$;

create or replace function public.orders_after_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.refresh_best_sellers();
  return null;
end $$;

drop trigger if exists orders_refresh_best_sellers on public.orders;
create trigger orders_refresh_best_sellers
  after insert or delete or update of status, product_id on public.orders
  for each statement execute function public.orders_after_change();

-- Only the database itself may run these (not visitors through the API).
revoke execute on function public.refresh_best_sellers() from public, anon, authenticated;
revoke execute on function public.orders_after_change() from public, anon, authenticated;
revoke execute on function public.orders_before_insert() from public, anon, authenticated;

select public.refresh_best_sellers();

-- ============================================================
-- CUSTOM REQUESTS
-- ------------------------------------------------------------
-- The "Have a custom idea?" form at the bottom of the shop.
-- Visitors can send a request (with up to 3 reference photos);
-- only the admin can see, update or delete requests.
-- ============================================================

create table if not exists public.custom_requests (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  customer_name  text not null check (char_length(customer_name) between 1 and 100),
  customer_phone text not null check (char_length(customer_phone) between 3 and 40),
  description    text not null check (char_length(description) between 5 and 2000),
  size           text not null default '' check (char_length(size) <= 100),
  quantity       integer not null default 1 check (quantity between 1 and 1000),
  budget         text not null default '' check (char_length(budget) <= 60),
  images         text[] not null default '{}' check (coalesce(array_length(images, 1), 0) <= 3),
  status         text not null default 'new'
                 check (status in ('new', 'quoted', 'accepted', 'done', 'declined')),
  admin_note     text not null default ''
);

create index if not exists custom_requests_created_at_idx on public.custom_requests (created_at desc);

drop trigger if exists custom_requests_touch_updated_at on public.custom_requests;
create trigger custom_requests_touch_updated_at
  before update on public.custom_requests
  for each row execute function public.touch_updated_at();

-- New requests always start as "new", and photos must come from our own bucket.
create or replace function public.custom_requests_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  img text;
begin
  foreach img in array coalesce(new.images, '{}') loop
    if img not like '%/storage/v1/object/public/custom-references/%' then
      raise exception 'Invalid photo.';
    end if;
  end loop;
  new.status     := 'new';
  new.admin_note := '';
  new.created_at := now();
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists custom_requests_before_insert on public.custom_requests;
create trigger custom_requests_before_insert
  before insert on public.custom_requests
  for each row execute function public.custom_requests_before_insert();

revoke execute on function public.custom_requests_before_insert() from public, anon, authenticated;

alter table public.custom_requests enable row level security;

grant insert on public.custom_requests to anon, authenticated;
grant select, update, delete on public.custom_requests to authenticated;

drop policy if exists "Visitors can send custom requests" on public.custom_requests;
create policy "Visitors can send custom requests" on public.custom_requests
  for insert to anon, authenticated with check (true);

drop policy if exists "Admin can see custom requests" on public.custom_requests;
create policy "Admin can see custom requests" on public.custom_requests
  for select to authenticated using (public.is_admin());

drop policy if exists "Admin can update custom requests" on public.custom_requests;
create policy "Admin can update custom requests" on public.custom_requests
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin can delete custom requests" on public.custom_requests;
create policy "Admin can delete custom requests" on public.custom_requests
  for delete to authenticated using (public.is_admin());

-- Reference photos: visitors can upload (images only, 5 MB max, random
-- file names); nobody can list them; only the admin can delete them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('custom-references', 'custom-references', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Visitors can upload reference photos" on storage.objects;
create policy "Visitors can upload reference photos" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'custom-references'
    and name ~ '^[0-9a-f-]{36}\.(jpg|png|webp)$'
  );

-- Storage only deletes files the account can also see, so the admin needs both.
drop policy if exists "Admin can see reference photos" on storage.objects;
create policy "Admin can see reference photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'custom-references' and public.is_admin());

drop policy if exists "Admin can delete reference photos" on storage.objects;
create policy "Admin can delete reference photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'custom-references' and public.is_admin());

-- ============================================================
-- CATEGORIES
-- ------------------------------------------------------------
-- Fixed product types (Figurines, Katanas, Keychains, Masks, Props).
-- To add one, add it here AND in src/app/products.ts + src/app/i18n.ts.
-- (Universes are further down: the admin manages them.)
-- ============================================================

alter table public.products add column if not exists universe text not null default '';

-- Old free-text categories → the fixed ones (anything else becomes "no category").
update public.products
set category = case lower(trim(category))
  when 'figurine' then 'figurines'  when 'figurines' then 'figurines'
  when 'katana'   then 'katanas'    when 'katanas'   then 'katanas'
  when 'keychain' then 'keychains'  when 'keychains' then 'keychains'
  when 'mask'     then 'masks'      when 'masks'     then 'masks'
  else '' end
where category not in ('', 'figurines', 'katanas', 'keychains', 'masks', 'props');

alter table public.products drop constraint if exists products_category_check;
alter table public.products add constraint products_category_check
  check (category in ('', 'figurines', 'katanas', 'keychains', 'masks', 'props'));

-- ============================================================
-- UNIVERSES
-- ------------------------------------------------------------
-- The worlds shown in "Shop by universe" (Anime, Marvel…). The admin
-- adds and edits them, with their pictures, in the Universes tab.
-- A product's universe column holds the universe's id (e.g. 'marvel').
-- ============================================================

create table if not exists public.universes (
  id         text primary key  -- used in links, e.g. /#marvel
             check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(id) <= 40),
  name       text not null check (char_length(name) between 1 and 40),   -- English (and default) name
  name_fr    text not null default '' check (char_length(name_fr) <= 40), -- empty = same as name
  name_ar    text not null default '' check (char_length(name_ar) <= 40),
  image      text not null default '', -- picture on the card (its framing after #)
  banner     text not null default '', -- wide picture on the universe page ('' = the card picture)
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists universes_touch_updated_at on public.universes;
create trigger universes_touch_updated_at
  before update on public.universes
  for each row execute function public.touch_updated_at();

alter table public.universes enable row level security;

grant select on public.universes to anon, authenticated;
grant insert, update, delete on public.universes to authenticated;

drop policy if exists "Anyone can read visible universes" on public.universes;
create policy "Anyone can read visible universes" on public.universes
  for select using (is_visible or public.is_admin());

drop policy if exists "Admin can add universes" on public.universes;
create policy "Admin can add universes" on public.universes
  for insert to authenticated with check (public.is_admin());

drop policy if exists "Admin can edit universes" on public.universes;
create policy "Admin can edit universes" on public.universes
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin can delete universes" on public.universes;
create policy "Admin can delete universes" on public.universes
  for delete to authenticated using (public.is_admin());

-- The first four universes; their pictures are in the site's public/universes folder.
insert into public.universes (id, name, name_fr, name_ar, image, banner, sort_order) values
  ('anime',   'Anime',   'Anime',    'أنمي',    'universes/anime.jpg',   'universes/anime-banner.jpg#y=55',   10),
  ('marvel',  'Marvel',  'Marvel',   'مارفل',   'universes/marvel.jpg',  'universes/marvel-banner.jpg#y=30',  20),
  ('disney',  'Disney',  'Disney',   'ديزني',   'universes/disney.jpg',  'universes/disney-banner.jpg#y=40',  30),
  ('samurai', 'Samurai', 'Samouraï', 'ساموراي', 'universes/samurai.jpg', 'universes/samurai-banner.jpg#y=45', 40)
on conflict (id) do nothing;

-- Products can be in any of these universes (this replaces the old fixed list).
alter table public.products drop constraint if exists products_universe_check;

-- Deleting a universe keeps its products in the shop, just without a universe.
create or replace function public.universes_after_delete()
returns trigger language plpgsql as $$
begin
  update public.products set universe = '' where universe = old.id;
  return old;
end $$;

drop trigger if exists universes_after_delete on public.universes;
create trigger universes_after_delete
  after delete on public.universes
  for each row execute function public.universes_after_delete();

revoke execute on function public.universes_after_delete() from public, anon, authenticated;
