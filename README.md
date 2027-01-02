# ARES 3D Studio — Website

Shopfront for ARES 3D Studio. Customer orders are saved in a free Supabase
database **and** emailed to your inbox (EmailJS). Products and orders are
managed from a private admin page (`/admin`).

---

## 1 · Run it locally

```powershell
npm install
npm start
```

Then open http://localhost:4200 in your browser. The page hot-reloads when
you edit any file.

---

## 2 · Add your real logo

Save the ARES 3D Studio logo image as **`public/logo.png`**.
That's the only thing you need to do — the site automatically uses it in
the header and as the favicon. While the file is missing, a stylised
spartan helmet placeholder is shown instead.

> Tip: a square image around 200×200 px or bigger looks best.

---

## 3 · Admin panel — orders & products (~5 minutes, one time)

Go to **`/admin`** on the site (for example
`https://your-site.vercel.app/admin`). It has four tabs:

- **Orders**: every order from the shop, newest first. Move each order
  through *New → Confirmed → Printing → Shipped → Delivered* (or
  *Cancelled*). It also shows customer contact (call / WhatsApp), private
  notes, search, and this month's revenue. It checks for new orders every
  minute.
- **Requests**: ideas sent from the **“Have a custom idea?”** form at the
  bottom of the shop. Each one shows the description, size, quantity,
  budget, up to 3 reference photos (click to enlarge) and the customer's
  contact. Move each request through *New → Quoted → Accepted → Done* (or
  *Declined*), and use the private note to remember the price you quoted.
  Custom requests are emailed to you too, marked "✨ CUSTOM REQUEST".
- **Products**: add, edit, hide or delete products, upload photos, set
  sale prices, colours and specs, mark items **sold out**, and change their
  order. You can also see how many orders each product has.
- **Universes**: the worlds in **Shop by universe** on the home page. Add one
  with its name (and its French and Arabic names, if different), a **card**
  picture and, if you like, a wide **banner** for the top of its page (without
  one, the card picture is used). Tap a picture to zoom and move it. You can
  also hide, reorder or delete universes; deleting one keeps its products in
  the shop, just without a universe. Each universe has its own link, shown in
  the list (e.g. `https://<your site>/#marvel`), handy for Instagram.

**Categories and universes:** every product has one of the fixed
**categories** (Figurines, Katanas, Keychains, Masks, Props) and can belong to
one of your **universes** (Anime, Marvel… added in the **Universes** tab). Pick
both in the product editor. The home page has a **Shop by universe** section:
open a universe (e.g. Anime) to see its products grouped by category (Anime ·
Keychains, Anime · Figurines…). To add a category, add it in
`src/app/products.ts`, in `src/app/i18n.ts` (its English, French and Arabic name)
and in the `CATEGORIES` part of `supabase/setup.sql`.

**Product list:** the shop shows the first 12 products, then a **See more**
button adds 12 more each time (a new search or category starts again from 12).
On phones the products sit 3 to a row, with a shorter card (photo, name,
price); tapping a card opens the order form. The number is `PRODUCTS_PER_PAGE`
in `src/app/shop/shop.ts`.

**English / French / Arabic:** visitors switch language with the **EN | FR | ع**
button at the top. The choice is remembered, and French or Arabic browsers open
in their language. In Arabic the whole shop reads right to left (prices in د.ت);
the admin always stays in English. All shop text is in
[`src/app/i18n.ts`](src/app/i18n.ts). Product names and descriptions are shown
as you type them in the admin.

**Partners banner:** the home page shows the partner logos sliding slowly
in a loop (it pauses under the mouse, and stays still for visitors who
turned off animations). Each logo keeps its own colours; only the parts that
would disappear into the page change colour (white lettering turns dark on the
light page, dark lettering turns light in dark mode). The list is in
`src/app/partners.ts`; the logo files are in `public/partners/`, made with
`tools/partner-logos/`.

**Adjusting photos:** in the product editor, tap a photo (or its ⤢ button)
to zoom and drag it so the shop card shows the right part. Tick
**Show the whole photo** to avoid any cropping. Press **Apply**, then
**Save**. The framing is stored at the end of the photo link
(`…/photo.jpg#x=50&y=20&z=1.4`), so the database needs no change
(`src/app/image-frame.ts`).

**Dark mode:** the shop and admin follow the phone or computer's own
light/dark setting. The sun/moon button next to **EN | FR** switches it, with a
short fade, and remembers the choice. Choosing the same mode as the device
goes back to automatic. The dark colours are in `src/styles.css` under
`:root[data-theme='dark']`.

**Search:** the bar above the category buttons filters the products as you
type. It reads names, categories, universes, colours and descriptions in
English, French and Arabic (*mask*, *masque* and *قناع* all find the masks),
ignores accents and forgives small typos. Press **/** to jump to it. The
search is kept in the page address, so a link like `https://<your site>/?q=spiderman`
opens the shop already searched (handy for Instagram).

**Search by photo:** the picture button at the end of the bar (or dropping or
pasting a picture on it) shows the products that look most like the photo.
It all happens in the visitor's browser: the photo is never uploaded. The
first photo search downloads a free image-recognition model from Google
(about 14 MB, then kept by the browser); visitors who never use it download
nothing. Under the results, **Use my photo for a custom order** puts the
photo into the custom-idea form.

**Best sellers are automatic:** the 3 products with the most orders
(cancelled orders don't count) get the ★ Best seller tag and appear in the
Best sellers section at the top of the shop. To show more or fewer, change
`top_n` in `refresh_best_sellers()` in
[`supabase/setup.sql`](supabase/setup.sql) and run the file again.

**Keeping it private:** `/admin` isn't linked anywhere on the shop, and it
tells search engines not to list it. Anyone who types the address only sees
a sign-in form. The database itself refuses every account except the
admin's, and sign-ups are turned off, so nobody else can create an account.
Customers can only *add* an order. They can't read anyone's orders, and the
price is always taken from the product, so it can't be faked.

Until the setup below is done, the shop shows the four starter products and
`/admin` shows these same steps.

### 3a · Create the Supabase project

1. Sign up at https://supabase.com/dashboard (free) → **New project**.
   Name it `ares-3d`, pick a region close to Tunisia (e.g. *Central EU*),
   choose a database password (save it somewhere), **Create**.
2. Left menu → **SQL Editor** → *New query*. Open
   [`supabase/setup.sql`](supabase/setup.sql), copy **all** of it, paste,
   click **Run**. It creates the products table, the photo storage, the
   security rules and the four starter products.

### 3b · Create the admin login

1. Left menu → **Authentication → Users** → *Add user* → *Create new user*.
2. Email `aresstudio26@gmail.com`, a strong password, tick
   **Auto Confirm User** → *Create user*.
3. **Authentication → Sign In / Providers** → turn **off**
   *Allow new users to sign up* → *Save*.

> Different admin email? Change it in **both** `is_admin()` in
> `supabase/setup.sql` (then run the file again) and `adminEmail` in
> `src/app/supabase.config.ts`.

### 3c · Connect the site

1. **Project Settings → API** (or *Data API*): copy the **Project URL** and
   the **anon public** key.
2. Paste them into [`src/app/supabase.config.ts`](src/app/supabase.config.ts):

   ```ts
   url: 'https://xxxx.supabase.co',
   anonKey: 'eyJ…',
   ```

   The anon key is designed to be public; the security rules decide what it
   can do.
3. Open `/admin`, sign in, and your products are there.

> Free plan: 500 MB database, 1 GB of photos. Photos are shrunk before upload.
> Supabase pauses a free project after a week with **no visits at all**;
> open the dashboard and click *Restore* if that ever happens.

---

## 4 · Wire up the order email (~5 minutes, one time)

Orders are sent through **EmailJS** with a fully designed HTML template
(ARES logo, brand colours, customer + order details). The ready-made
template is in [`email-template.html`](email-template.html) — you paste
it into the EmailJS dashboard once.

### 4a · Create the EmailJS account & connect Gmail

1. Sign up at https://dashboard.emailjs.com/sign-up (free, no credit card).
2. **Email Services** → *Add New Service* → choose **Gmail** → connect
   `aresstudio26@gmail.com` → save. **Copy the Service ID.**

### 4b · Host the logo so the email can show it

Pick whichever is easiest:
- **Easiest:** drag-and-drop `logo.jpg` onto https://imgbb.com → copy the
  "Direct link".
- **Once your site is deployed**, use `https://YOUR-SITE.netlify.app/logo.jpg`.

Save this URL — you'll paste it in the next step.

### 4c · Create the template

1. **Email Templates** → *Create New Template*.
2. Up top, set:
   - **Subject:** `New order — {{product_name}} × {{quantity}} ({{total}})`
   - **To Email:** `aresstudio26@gmail.com`
   - **From Name:** `ARES 3D Studio — Website Orders`
3. In the "Content" area, click the **`</>` Code editor** toggle in the
   editor's top-right.
4. Delete what's there, then open
   [`email-template.html`](email-template.html) from this project, copy
   **all** its contents, and paste it in.
5. Use Ctrl+F in the editor to find `LOGO_URL_PLACEHOLDER` and replace it
   with the logo URL from step 4b.
6. Click **Save**. **Copy the Template ID** from the URL bar.
7. Hit **Test it** — confirm the email looks good in your inbox.

### 4d · Get the public key & paste all three

1. **Account → General** → copy the **Public Key**.
2. Open [`src/app/email.config.ts`](src/app/email.config.ts) and paste all
   three values:

   ```ts
   publicKey: 'paste public key',
   serviceId: 'paste service id',
   templateId: 'paste template id',
   ```

Save. Place a real test order from the site — you should receive the
designed HTML email seconds later.

> Free plan: 200 orders / month. Until all three keys are pasted, the form
> shows a friendly error directing customers to your Instagram.

---

## 5 · Publish it on Vercel (free)

The project includes a [`vercel.json`](vercel.json), so Vercel knows how to
build it.

**If the project is connected to GitHub** (recommended): push your
changes, and Vercel rebuilds and publishes automatically.

**Or from your computer** with the Vercel CLI:

```powershell
npx vercel --prod
```

The admin page is at `https://YOUR-SITE.vercel.app/admin`. Changes to
products and orders made there show up straight away and need no rebuild.
Rebuild only when you change the code.

---

## What's where

| File                            | What it controls                          |
| ------------------------------- | ----------------------------------------- |
| `/admin` page                   | Orders, requests, products, universes     |
| `supabase/setup.sql`            | Database, security rules, auto best sellers|
| `src/app/supabase.config.ts`    | Supabase keys + admin email               |
| `src/app/email.config.ts`       | EmailJS keys                              |
| `src/app/shop/`                 | Shop page layout and styling              |
| `src/app/admin/`                | Admin page (orders, requests, products, universes) |
| `src/app/admin/photo-framer/`   | The zoom-and-move window for photos       |
| `src/app/order.service.ts`      | Saving and loading orders                 |
| `src/app/custom-request.service.ts` | Saving and loading custom requests    |
| `src/app/shop/custom-request-form/` | The “Have a custom idea?” form        |
| `src/app/products.ts`           | Product fields and categories             |
| `src/app/universes.ts`          | Universe fields and the first four        |
| `src/app/universe.service.ts`   | Saving and loading universes              |
| `src/app/i18n.ts`               | All shop text in English, French, Arabic  |
| `vercel.json`                   | Vercel build settings                     |
| `src/styles.css`                | Brand colours (light + dark), fonts, buttons |
| `src/app/theme.ts`              | Light / dark mode switch                  |
| `src/app/search.ts`             | Text search (languages, typos, synonyms)  |
| `src/app/photo-search.ts`       | Search by photo                           |
| `src/app/shop/product-search/`  | The search bar                            |
| `public/logo.jpg`               | Your logo                                 |

---

## Brand colours used

- Teal  `#0F7373` (dark `#095454`)
- Orange `#F2A93B` (dark `#D88E1F`)
- Cream  `#FFFAF0`

Change them once in `src/styles.css` (top of file) and the whole site updates.
