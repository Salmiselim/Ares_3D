import { TestBed } from '@angular/core/testing';

import { AdminUniverses } from './admin-universes';
import { UniverseService, UniversesNotSetUpError } from '../../universe.service';
import { ProductService } from '../../product.service';
import { DEFAULT_UNIVERSES, Universe } from '../../universes';
import { STARTER_PRODUCTS } from '../../products';

/** Stand-in for the universes table. */
class FakeUniverseService {
  rows: Universe[] = DEFAULT_UNIVERSES.map((u) => ({ ...u }));
  missing = false;
  saved: [Universe, boolean][] = [];
  removed: string[] = [];
  fieldUpdates: [string, string, unknown][] = [];
  list = async () => {
    if (this.missing) throw new UniversesNotSetUpError();
    return this.rows.map((u) => ({ ...u }));
  };
  save = async (u: Universe, isNew: boolean) => {
    this.saved.push([u, isNew]);
    return { ...u };
  };
  setField = async (id: string, field: string, value: unknown) => {
    this.fieldUpdates.push([id, field, value]);
  };
  remove = async (id: string) => {
    this.removed.push(id);
  };
}

/** Stand-in for products and photo storage: the starter keychain is in Anime. */
class FakeProductService {
  uploads = 0;
  deleted: string[] = [];
  list = async () => STARTER_PRODUCTS.map((p) => ({ ...p }));
  uploadImage = async () => `https://example.test/picture-${++this.uploads}.webp`;
  deleteImages = async (urls: string[]) => {
    this.deleted.push(...urls);
  };
}

/** What a file picker hands over when a picture is chosen. */
const picked = (): Event =>
  ({ target: { files: [new File(['x'], 'picture.jpg', { type: 'image/jpeg' })], value: 'picture.jpg' } }) as unknown as Event;

describe('AdminUniverses', () => {
  let universes: FakeUniverseService;
  let products: FakeProductService;

  async function render() {
    const fixture = TestBed.createComponent(AdminUniverses);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r)); // let the universes and products load
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(async () => {
    universes = new FakeUniverseService();
    products = new FakeProductService();
    await TestBed.configureTestingModule({
      imports: [AdminUniverses],
      providers: [
        { provide: UniverseService, useValue: universes },
        { provide: ProductService, useValue: products },
      ],
    }).compileComponents();
  });

  it('lists the universes with their names, number of products and links', async () => {
    const el = (await render()).nativeElement as HTMLElement;
    const rows = [...el.querySelectorAll('.row')];
    expect(rows.map((r) => r.querySelector('.row-title strong')?.textContent)).toEqual(['Anime', 'Marvel', 'Disney', 'Samurai']);
    expect(rows[0].textContent).toContain('1 product');
    expect(rows[0].textContent).toContain('/#anime');
    expect(rows[3].textContent).toContain('FR: Samouraï');
    expect(rows[3].textContent).toContain('ساموراي');
  });

  it('adds a universe with its card picture, its names and a link made from the name', async () => {
    const fixture = await render();
    const admin = fixture.componentInstance;
    admin.newUniverse();
    admin.draft()!.name = 'Harry Potter';
    await admin.save();
    expect(admin.formError()).toContain('picture'); // the card picture is needed
    expect(universes.saved.length).toBe(0);

    await admin.onPicturePicked('image', picked());
    admin.draft()!.nameAr = 'هاري بوتر';
    await admin.save();
    expect(universes.saved.length).toBe(1);
    const [saved, isNew] = universes.saved[0];
    expect(isNew).toBe(true);
    expect(saved).toMatchObject({
      id: 'harry-potter',
      name: 'Harry Potter',
      nameAr: 'هاري بوتر',
      image: 'https://example.test/picture-1.webp',
      banner: '',
      sortOrder: 50,
    });
    expect(admin.universes().map((u) => u.id)).toContain('harry-potter');
    expect(products.deleted).toEqual([]);
  });

  it('deletes a replaced picture only once the changes are saved', async () => {
    const old = 'https://x.supabase.co/storage/v1/object/public/product-images/old.jpg#y=20';
    universes.rows[0] = { ...universes.rows[0], banner: old };
    const fixture = await render();
    const admin = fixture.componentInstance;
    admin.edit(admin.universes()[0]);
    await admin.onPicturePicked('banner', picked());
    expect(products.deleted).toEqual([]);

    await admin.save();
    const [saved, isNew] = universes.saved[0];
    expect(isNew).toBe(false);
    expect(saved).toMatchObject({ id: 'anime', banner: 'https://example.test/picture-1.webp' });
    expect(products.deleted).toEqual(['https://x.supabase.co/storage/v1/object/public/product-images/old.jpg']);
  });

  it('removes a picture uploaded for changes that are cancelled', async () => {
    const fixture = await render();
    const admin = fixture.componentInstance;
    admin.edit(admin.universes()[1]);
    await admin.onPicturePicked('image', picked());
    await admin.closeEditor();
    expect(universes.saved.length).toBe(0);
    expect(products.deleted).toEqual(['https://example.test/picture-1.webp']);
  });

  it('deletes a universe after asking, and says its products stay in the shop', async () => {
    const fixture = await render();
    const admin = fixture.componentInstance;
    admin.confirmDelete.set(admin.universes()[0]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.confirm')?.textContent).toContain('1 product will stay in the shop');

    await admin.doDelete();
    expect(universes.removed).toEqual(['anime']);
    expect(admin.universes().map((u) => u.id)).toEqual(['marvel', 'disney', 'samurai']);
  });

  it('asks for the database update when the universes table is missing', async () => {
    universes.missing = true;
    const el = (await render()).nativeElement as HTMLElement;
    expect(el.textContent).toContain('supabase/setup.sql');
    expect((el.querySelector('.dash-head .btn-primary') as HTMLButtonElement).disabled).toBe(true);
  });
});
