/* ============================================
   ARES 3D Studio — French / English text
   --------------------------------------------
   Every piece of shop text lives here, in both languages.
   To change a sentence, edit it in EN and FR below.
   Product names and descriptions are shown as typed in the admin.
   ============================================ */

import { DOCUMENT, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type Lang = 'en' | 'fr';
export const LANGS: Lang[] = ['en', 'fr'];

const EN = {
  // Header / navigation
  'nav.universes': 'Universes',
  'nav.products': 'Products',
  'nav.custom': 'Custom',
  'nav.about': 'About',
  'nav.contact': 'Contact',
  'nav.language': 'Language',
  'nav.toDark': 'Switch to dark mode',
  'nav.toLight': 'Switch to light mode',

  // Hero
  'hero.eyebrow': 'Made-to-order in Tunisia',
  'hero.title1': 'Custom',
  'hero.title2': '3D-printed',
  'hero.title3': 'products, crafted for you.',
  'hero.sub': 'Figurines, katanas, keychains, masks and props — designed and printed in our studio. Pick a product, place your order, we ship within 3–5 days.',
  'hero.browse': 'Browse products',
  'hero.instagram': 'See our work on Instagram',

  // Best sellers
  'best.title1': 'Best',
  'best.title2': 'sellers',
  'best.sub': "Our customers' favourites.",

  // Universes
  'uni.title1': 'Shop by',
  'uni.title2': 'universe',
  'uni.sub': 'Pick your world, then find its figurines, katanas, keychains, masks and props.',
  'uni.items': '{n} items',
  'uni.item': '1 item',
  'uni.soon': 'Coming soon',
  'uni.back': '← All universes',
  'uni.empty': 'Nothing here yet — new pieces are coming soon. Have an idea? Send us a custom request below.',
  'uni.anime': 'Anime',
  'uni.marvel': 'Marvel',
  'uni.disney': 'Disney',
  'uni.samurai': 'Samurai',
  'uni.other': 'Other',

  // Categories
  'cat.all': 'All',
  'cat.figurines': 'Figurines',
  'cat.katanas': 'Katanas',
  'cat.keychains': 'Keychains',
  'cat.masks': 'Masks',
  'cat.props': 'Props',
  'cat.other': 'Other',
  'cat.empty': 'No {cat} yet — they are coming soon. Follow us on Instagram.',

  // Products
  'products.title': 'Our products',
  'products.sub': 'Tap a card to place an order. Custom requests welcome.',
  'products.filter': 'Filter by category',
  'products.loadError': "We couldn't load the products right now.",
  'products.retry': 'Try again',
  'products.none': 'New products are coming soon — follow us on Instagram.',

  // Product card
  'card.soldOut': 'Sold out',
  'card.sale': 'Sale',
  'card.bestSeller': 'Best seller',
  'card.order': 'Order',

  // About
  'about.title': 'About ',
  'about.text1': "We're a small Tunisian studio obsessed with bringing ideas to life one layer at a time. Every order is printed, finished and packed by hand. Have a custom idea?",
  'about.link1': 'Send it to us below',
  'about.text2': 'or DM us on',
  'about.text3': "with your reference image — we'll quote you back the same day.",

  // Footer
  'footer.tag': 'Custom 3D prints, made to order.',
  'footer.contact': 'Contact',
  'footer.links': 'Quick links',
  'footer.custom': 'Custom request',

  // Order window
  'order.close': 'Close',
  'order.perUnit': 'per unit',
  'order.material': 'Material',
  'order.size': 'Size',
  'order.readyIn': 'Ready in',
  'order.soldOut': "This product is sold out for now. DM us on Instagram to be told when it's back.",
  'order.quantity': 'Quantity',
  'order.decrease': 'Decrease',
  'order.increase': 'Increase',
  'order.colour': 'Colour',
  'order.name': 'Your name',
  'order.phone': 'Phone',
  'order.address': 'Shipping address',
  'order.notes': 'Notes (optional)',
  'order.notesPlaceholder': 'Customisation, colour, reference picture link…',
  'order.total': 'Total',
  'order.sending': 'Sending…',
  'order.place': 'Place order',
  'order.sent': 'Order sent!',
  'order.thanks1': 'Thanks — we received your order for',
  'order.thanks2': "We'll reach out on your phone shortly to confirm.",
  'order.number': 'Your order number:',
  'order.photo': 'Photo {n}',
  'order.errFields': 'Please fill in your name, phone and address.',
  'order.errColour': 'Please choose a colour.',
  'order.errNotConfigured': 'Order delivery is not configured yet. Please contact us directly on Instagram.',
  'order.errFailed': 'Sorry, the order could not be sent. Please try again, or DM us on Instagram.',

  // Custom request form
  'custom.eyebrow': 'Made just for you',
  'custom.title1': 'Have a',
  'custom.title2': 'custom',
  'custom.title3': 'idea?',
  'custom.intro': "A figurine of your favourite character, a katana, a mask, a gift with a name on it… Describe it, add a reference photo if you have one, and we'll send you a price — usually the same day.",
  'custom.step1': 'Tell us your idea',
  'custom.step2': 'We send you a quote',
  'custom.step3': 'We print & deliver',
  'custom.sent': 'Request sent!',
  'custom.sentText': "Thanks — we'll get back to you on your phone with a price soon.",
  'custom.number': 'Your request number:',
  'custom.another': 'Send another idea',
  'custom.what': 'What would you like us to make? *',
  'custom.whatPlaceholder': 'e.g. A 25 cm painted figurine of Rengoku, from the photo below',
  'custom.photos': 'Reference photos (optional, up to {n})',
  'custom.removePhoto': 'Remove photo',
  'custom.uploading': 'Uploading…',
  'custom.addPhoto': '+ Photo',
  'custom.size': 'Size',
  'custom.sizePlaceholder': 'e.g. 10 cm tall',
  'custom.quantity': 'Quantity',
  'custom.budget': 'Budget',
  'custom.budgetPlaceholder': 'e.g. around 80 DT',
  'custom.name': 'Your name *',
  'custom.phone': 'Phone *',
  'custom.sending': 'Sending…',
  'custom.send': 'Send my idea',
  'custom.chat1': 'Prefer to chat? DM us on',
  'custom.errContact': 'Please give your name and phone number so we can reply.',
  'custom.errIdea': 'Tell us a bit about what you would like us to make.',
  'custom.errUploading': 'Please wait for the photos to finish uploading.',
  'custom.errUpload': 'Could not upload {file}. Try a JPG or PNG under 5 MB.',
  'custom.errFailed': 'Sorry, your request could not be sent. Please try again, or DM us on Instagram.',

  // Messages from the database (shown to customers)
  'db.unavailable': 'This product is no longer available.',
  'db.soldOut': 'Sorry, this product is sold out.',
  'db.colour': 'Please choose one of the available colours.',
};

export type TKey = keyof typeof EN;

const FR: Record<TKey, string> = {
  'nav.universes': 'Univers',
  'nav.products': 'Produits',
  'nav.custom': 'Sur mesure',
  'nav.about': 'À propos',
  'nav.contact': 'Contact',
  'nav.language': 'Langue',
  'nav.toDark': 'Passer en mode sombre',
  'nav.toLight': 'Passer en mode clair',

  'hero.eyebrow': 'Fabriqué sur commande en Tunisie',
  'hero.title1': 'Des produits',
  'hero.title2': 'imprimés en 3D',
  'hero.title3': 'faits pour vous.',
  'hero.sub': "Figurines, katanas, porte-clés, masques et accessoires — conçus et imprimés dans notre atelier. Choisissez un produit, passez commande, on livre en 3 à 5 jours.",
  'hero.browse': 'Voir les produits',
  'hero.instagram': 'Nos réalisations sur Instagram',

  'best.title1': 'Meilleures',
  'best.title2': 'ventes',
  'best.sub': 'Les préférés de nos clients.',

  'uni.title1': 'Acheter par',
  'uni.title2': 'univers',
  'uni.sub': 'Choisissez votre univers, puis ses figurines, katanas, porte-clés, masques et accessoires.',
  'uni.items': '{n} articles',
  'uni.item': '1 article',
  'uni.soon': 'Bientôt',
  'uni.back': '← Tous les univers',
  'uni.empty': "Rien ici pour l'instant — de nouvelles pièces arrivent bientôt. Une idée ? Envoyez-nous une demande sur mesure plus bas.",
  'uni.anime': 'Anime',
  'uni.marvel': 'Marvel',
  'uni.disney': 'Disney',
  'uni.samurai': 'Samouraï',
  'uni.other': 'Autres',

  'cat.all': 'Tout',
  'cat.figurines': 'Figurines',
  'cat.katanas': 'Katanas',
  'cat.keychains': 'Porte-clés',
  'cat.masks': 'Masques',
  'cat.props': 'Accessoires',
  'cat.other': 'Autres',
  'cat.empty': 'Pas encore de {cat} — ça arrive bientôt. Suivez-nous sur Instagram.',

  'products.title': 'Nos produits',
  'products.sub': 'Touchez une carte pour commander. Demandes sur mesure bienvenues.',
  'products.filter': 'Filtrer par catégorie',
  'products.loadError': "Impossible de charger les produits pour le moment.",
  'products.retry': 'Réessayer',
  'products.none': 'De nouveaux produits arrivent bientôt — suivez-nous sur Instagram.',

  'card.soldOut': 'Épuisé',
  'card.sale': 'Promo',
  'card.bestSeller': 'Meilleure vente',
  'card.order': 'Commander',

  'about.title': 'À propos d’',
  'about.text1': "Nous sommes un petit atelier tunisien passionné, qui donne vie aux idées couche après couche. Chaque commande est imprimée, finie et emballée à la main. Une idée sur mesure ?",
  'about.link1': 'Envoyez-la-nous plus bas',
  'about.text2': 'ou écrivez-nous sur',
  'about.text3': 'avec votre image de référence — on vous répond avec un prix le jour même.',

  'footer.tag': 'Impressions 3D sur mesure, fabriquées à la commande.',
  'footer.contact': 'Contact',
  'footer.links': 'Liens rapides',
  'footer.custom': 'Demande sur mesure',

  'order.close': 'Fermer',
  'order.perUnit': "l'unité",
  'order.material': 'Matière',
  'order.size': 'Taille',
  'order.readyIn': 'Prêt en',
  'order.soldOut': 'Ce produit est épuisé pour le moment. Écrivez-nous sur Instagram pour être prévenu de son retour.',
  'order.quantity': 'Quantité',
  'order.decrease': 'Diminuer',
  'order.increase': 'Augmenter',
  'order.colour': 'Couleur',
  'order.name': 'Votre nom',
  'order.phone': 'Téléphone',
  'order.address': 'Adresse de livraison',
  'order.notes': 'Remarques (facultatif)',
  'order.notesPlaceholder': 'Personnalisation, couleur, lien vers une image…',
  'order.total': 'Total',
  'order.sending': 'Envoi…',
  'order.place': 'Commander',
  'order.sent': 'Commande envoyée !',
  'order.thanks1': 'Merci — nous avons bien reçu votre commande de',
  'order.thanks2': 'Nous vous appelons très vite pour la confirmer.',
  'order.number': 'Votre numéro de commande :',
  'order.photo': 'Photo {n}',
  'order.errFields': 'Merci de remplir votre nom, téléphone et adresse.',
  'order.errColour': 'Merci de choisir une couleur.',
  'order.errNotConfigured': "La prise de commande n'est pas encore configurée. Contactez-nous directement sur Instagram.",
  'order.errFailed': "Désolé, la commande n'a pas pu être envoyée. Réessayez, ou écrivez-nous sur Instagram.",

  'custom.eyebrow': 'Fait rien que pour vous',
  'custom.title1': 'Une idée',
  'custom.title2': 'sur mesure',
  'custom.title3': '?',
  'custom.intro': "La figurine de votre personnage préféré, un katana, un masque, un cadeau personnalisé… Décrivez-le, ajoutez une photo de référence si vous en avez une, et on vous envoie un prix — souvent le jour même.",
  'custom.step1': 'Décrivez votre idée',
  'custom.step2': 'On vous envoie un devis',
  'custom.step3': 'On imprime et on livre',
  'custom.sent': 'Demande envoyée !',
  'custom.sentText': 'Merci — on vous recontacte très vite par téléphone avec un prix.',
  'custom.number': 'Votre numéro de demande :',
  'custom.another': 'Envoyer une autre idée',
  'custom.what': 'Que voulez-vous que l’on fabrique ? *',
  'custom.whatPlaceholder': 'ex. Une figurine peinte de Rengoku de 25 cm, d’après la photo ci-dessous',
  'custom.photos': 'Photos de référence (facultatif, jusqu’à {n})',
  'custom.removePhoto': 'Retirer la photo',
  'custom.uploading': 'Envoi…',
  'custom.addPhoto': '+ Photo',
  'custom.size': 'Taille',
  'custom.sizePlaceholder': 'ex. 10 cm de haut',
  'custom.quantity': 'Quantité',
  'custom.budget': 'Budget',
  'custom.budgetPlaceholder': 'ex. environ 80 DT',
  'custom.name': 'Votre nom *',
  'custom.phone': 'Téléphone *',
  'custom.sending': 'Envoi…',
  'custom.send': 'Envoyer mon idée',
  'custom.chat1': 'Vous préférez discuter ? Écrivez-nous sur',
  'custom.errContact': 'Indiquez votre nom et votre téléphone pour qu’on puisse vous répondre.',
  'custom.errIdea': 'Décrivez-nous un peu ce que vous aimeriez.',
  'custom.errUploading': 'Attendez la fin de l’envoi des photos.',
  'custom.errUpload': "Impossible d'envoyer {file}. Essayez un JPG ou PNG de moins de 5 Mo.",
  'custom.errFailed': "Désolé, votre demande n'a pas pu être envoyée. Réessayez, ou écrivez-nous sur Instagram.",

  'db.unavailable': "Ce produit n'est plus disponible.",
  'db.soldOut': 'Désolé, ce produit est épuisé.',
  'db.colour': 'Merci de choisir une des couleurs disponibles.',
};

const DICTS: Record<Lang, Record<TKey, string>> = { en: EN, fr: FR };
const STORAGE_KEY = 'ares-lang';

/** Database error messages (always English) mapped to their translation. */
const DB_MESSAGES: Record<string, TKey> = {
  [EN['db.unavailable']]: 'db.unavailable',
  [EN['db.soldOut']]: 'db.soldOut',
  [EN['db.colour']]: 'db.colour',
};

@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** The page is pre-rendered in English; the visitor's language is applied once it opens. */
  readonly lang = signal<Lang>('en');

  /** Picks the saved language, or French when the browser is in French. Call once in the browser. */
  restore(): void {
    if (!this.isBrowser) return;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {}
    const browserFr = (navigator.language || '').toLowerCase().startsWith('fr');
    this.apply(saved === 'fr' || saved === 'en' ? saved : browserFr ? 'fr' : 'en');
  }

  set(lang: Lang): void {
    this.apply(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {}
  }

  /** Translates a key; {name} placeholders are filled from params. */
  t(key: TKey, params?: Record<string, string | number>): string {
    let text = DICTS[this.lang()][key] ?? EN[key] ?? key;
    if (params) for (const [k, v] of Object.entries(params)) text = text.replace(`{${k}}`, String(v));
    return text;
  }

  /** Translates a known database message, otherwise returns it unchanged. */
  dbMessage(message: string): string {
    const key = DB_MESSAGES[message];
    return key ? this.t(key) : message;
  }

  private apply(lang: Lang): void {
    this.lang.set(lang);
    this.document.documentElement.lang = lang;
  }
}
