/* ============================================
   ARES 3D Studio — English / French / Arabic text
   --------------------------------------------
   Every piece of shop text lives here, in all three languages.
   To change a sentence, edit it in EN, FR and AR below.
   Arabic reads right to left: choosing it also flips the page.
   Product names and descriptions are shown as typed in the admin.
   ============================================ */

import { DOCUMENT, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type Lang = 'en' | 'fr' | 'ar';
export const LANGS: Lang[] = ['en', 'fr', 'ar'];

/** The language switch: a short label, and each language's own name (read by screen readers). */
export const LANG_LABELS: Record<Lang, { short: string; name: string }> = {
  en: { short: 'EN', name: 'English' },
  fr: { short: 'FR', name: 'Français' },
  ar: { short: 'ع', name: 'العربية' },
};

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
  'uni.items': '{n} items', // see I18n.count() for languages with more plural forms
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

  // Search bar above the products
  'search.label': 'Search the shop',
  'search.placeholder': 'Search figurines, masks, katanas…',
  'search.placeholderPhoto': 'Add a word to narrow it down…',
  'search.clear': 'Clear the search',
  'search.photo': 'Search with a photo',
  'search.removePhoto': 'Remove the photo',
  'search.drop': 'Drop your photo to find similar pieces',
  'search.result': '1 result',
  'search.results': '{n} results',
  'search.closest': 'No exact match — here are the closest',
  'search.none': 'Nothing matches “{q}” yet.',
  'search.noneCat': 'Nothing in {cat} matches your search — try “All”.',
  'search.custom': 'We print to order: tell us what you want and we’ll make it.',
  'search.customButton': 'Ask for a custom piece',
  'search.photoModel': 'Getting photo search ready… {n}%',
  'search.photoCompare': 'Comparing your photo with our pieces… {n}%',
  'search.photoReady': 'Closest to your photo',
  'search.photoPrivate': 'Your photo stays on your device.',
  'search.photoFailed': "Photo search couldn't start. Check your connection and try again.",
  'search.photoBad': "We couldn't open this photo. Try a JPG or PNG.",
  'search.photoCustom': 'Want exactly this? We can 3D-print it from your photo.',
  'search.photoCustomButton': 'Use my photo for a custom order',

  // Product card
  'card.soldOut': 'Sold out',
  'card.sale': 'Sale',
  'card.bestSeller': 'Best seller',
  'card.order': 'Order',
  'card.currency': 'DT',

  // About
  'about.title': 'About ',
  'about.text1': "We're a small Tunisian studio obsessed with bringing ideas to life one layer at a time. Every order is printed, finished and packed by hand. Have a custom idea?",
  'about.link1': 'Send it to us below',
  'about.text2': 'or DM us on',
  'about.text3': "with your reference image — we'll quote you back the same day.",
  'partners.title1': 'Our',
  'partners.title2': 'partners',
  'partners.sub': 'Brands and shops that trust ARES 3D Studio.',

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

  'search.label': 'Rechercher dans la boutique',
  'search.placeholder': 'Rechercher figurines, masques, katanas…',
  'search.placeholderPhoto': 'Ajoutez un mot pour affiner…',
  'search.clear': 'Effacer la recherche',
  'search.photo': 'Rechercher avec une photo',
  'search.removePhoto': 'Retirer la photo',
  'search.drop': 'Déposez votre photo pour trouver des pièces similaires',
  'search.result': '1 résultat',
  'search.results': '{n} résultats',
  'search.closest': 'Pas de résultat exact — voici les plus proches',
  'search.none': 'Rien ne correspond à « {q} » pour l’instant.',
  'search.noneCat': 'Rien dans {cat} ne correspond à votre recherche — essayez « Tout ».',
  'search.custom': 'On imprime sur commande : dites-nous ce que vous voulez, on le fabrique.',
  'search.customButton': 'Demander une pièce sur mesure',
  'search.photoModel': 'Préparation de la recherche par photo… {n} %',
  'search.photoCompare': 'Comparaison avec nos pièces… {n} %',
  'search.photoReady': 'Les plus proches de votre photo',
  'search.photoPrivate': 'Votre photo reste sur votre appareil.',
  'search.photoFailed': "La recherche par photo n'a pas pu démarrer. Vérifiez votre connexion et réessayez.",
  'search.photoBad': "Impossible d'ouvrir cette photo. Essayez un JPG ou un PNG.",
  'search.photoCustom': 'Vous voulez exactement ça ? On peut l’imprimer en 3D d’après votre photo.',
  'search.photoCustomButton': 'Utiliser ma photo pour une demande sur mesure',

  'card.soldOut': 'Épuisé',
  'card.sale': 'Promo',
  'card.bestSeller': 'Meilleure vente',
  'card.order': 'Commander',
  'card.currency': 'DT',

  'about.title': 'À propos d’',
  'about.text1': "Nous sommes un petit atelier tunisien passionné, qui donne vie aux idées couche après couche. Chaque commande est imprimée, finie et emballée à la main. Une idée sur mesure ?",
  'about.link1': 'Envoyez-la-nous plus bas',
  'about.text2': 'ou écrivez-nous sur',
  'about.text3': 'avec votre image de référence — on vous répond avec un prix le jour même.',
  'partners.title1': 'Nos',
  'partners.title2': 'partenaires',
  'partners.sub': 'Les marques et boutiques qui font confiance à ARES 3D Studio.',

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

// Arabic: written right to left — choosing it flips the whole page (see apply() below).
const AR: Record<TKey, string> = {
  'nav.universes': 'العوالم',
  'nav.products': 'المنتجات',
  'nav.custom': 'طلب خاص',
  'nav.about': 'من نحن',
  'nav.contact': 'اتصل بنا',
  'nav.language': 'اللغة',
  'nav.toDark': 'التبديل إلى الوضع الداكن',
  'nav.toLight': 'التبديل إلى الوضع الفاتح',

  'hero.eyebrow': 'صُنع حسب الطلب في تونس',
  'hero.title1': 'منتجات مطبوعة',
  'hero.title2': 'ثلاثية الأبعاد',
  'hero.title3': 'مصنوعة خصيصًا لك.',
  'hero.sub': 'مجسّمات، سيوف كاتانا، ميداليات مفاتيح، أقنعة وإكسسوارات — نصمّمها ونطبعها في ورشتنا. اختر منتجًا، اطلبه، ونوصله إليك خلال 3 إلى 5 أيام.',
  'hero.browse': 'تصفّح المنتجات',
  'hero.instagram': 'شاهد أعمالنا على إنستغرام',

  'best.title1': 'الأكثر',
  'best.title2': 'مبيعًا',
  'best.sub': 'المفضّلة لدى زبائننا.',

  'uni.title1': 'تسوّق حسب',
  'uni.title2': 'عالمك',
  'uni.sub': 'اختر عالمك، ثم اكتشف مجسّماته وسيوف الكاتانا وميداليات المفاتيح والأقنعة والإكسسوارات.',
  'uni.items': 'منتجان|{n} منتجات|{n} منتجًا|{n} منتج', // 2 | 3–10 | 11–99 | 100 and more
  'uni.item': 'منتج واحد',
  'uni.soon': 'قريبًا',
  'uni.back': '→ كل العوالم', // the arrow points right: "back" in a right-to-left page
  'uni.empty': 'لا شيء هنا بعد — قطع جديدة قادمة قريبًا. لديك فكرة؟ أرسل لنا طلبًا خاصًا في الأسفل.',
  'uni.anime': 'أنمي',
  'uni.marvel': 'مارفل',
  'uni.disney': 'ديزني',
  'uni.samurai': 'ساموراي',
  'uni.other': 'أخرى',

  'cat.all': 'الكل',
  'cat.figurines': 'مجسّمات',
  'cat.katanas': 'كاتانا',
  'cat.keychains': 'ميداليات مفاتيح',
  'cat.masks': 'أقنعة',
  'cat.props': 'إكسسوارات',
  'cat.other': 'أخرى',
  'cat.empty': 'لا توجد {cat} بعد — ستصل قريبًا. تابعنا على إنستغرام.',

  'products.title': 'منتجاتنا',
  'products.sub': 'اضغط على أي بطاقة للطلب. الطلبات الخاصة مرحّب بها.',
  'products.filter': 'التصفية حسب الفئة',
  'products.loadError': 'تعذّر تحميل المنتجات حاليًا.',
  'products.retry': 'أعد المحاولة',
  'products.none': 'منتجات جديدة قادمة قريبًا — تابعنا على إنستغرام.',

  'search.label': 'ابحث في المتجر',
  'search.placeholder': 'ابحث عن مجسّمات، أقنعة، كاتانا…',
  'search.placeholderPhoto': 'أضف كلمة لتضييق النتائج…',
  'search.clear': 'امسح البحث',
  'search.photo': 'ابحث بصورة',
  'search.removePhoto': 'أزل الصورة',
  'search.drop': 'أفلت صورتك هنا لتجد قطعًا مشابهة',
  'search.result': 'نتيجة واحدة',
  'search.results': 'نتيجتان|{n} نتائج|{n} نتيجةً|{n} نتيجة', // 2 | 3–10 | 11–99 | 100 and more
  'search.closest': 'لا توجد نتيجة مطابقة تمامًا — إليك الأقرب',
  'search.none': 'لا شيء يطابق «{q}» حاليًا.',
  'search.noneCat': 'لا شيء في {cat} يطابق بحثك — جرّب «الكل».',
  'search.custom': 'نطبع حسب الطلب: أخبرنا بما تريد وسنصنعه لك.',
  'search.customButton': 'اطلب قطعة خاصة',
  'search.photoModel': 'جارٍ تجهيز البحث بالصورة… {n}٪',
  'search.photoCompare': 'جارٍ مقارنة صورتك بقطعنا… {n}٪',
  'search.photoReady': 'الأقرب إلى صورتك',
  'search.photoPrivate': 'صورتك تبقى على جهازك.',
  'search.photoFailed': 'تعذّر تشغيل البحث بالصورة. تحقّق من اتصالك وأعد المحاولة.',
  'search.photoBad': 'تعذّر فتح هذه الصورة. جرّب صورة JPG أو PNG.',
  'search.photoCustom': 'تريد هذا بالضبط؟ يمكننا طباعته بتقنية ثلاثية الأبعاد انطلاقًا من صورتك.',
  'search.photoCustomButton': 'استخدم صورتي لطلب خاص',

  'card.soldOut': 'نفدت الكمية',
  'card.sale': 'تخفيض',
  'card.bestSeller': 'الأكثر مبيعًا',
  'card.order': 'اطلب',
  'card.currency': 'د.ت',

  'about.title': 'عن ',
  'about.text1': 'نحن ورشة تونسية صغيرة شغوفة بتحويل الأفكار إلى حقيقة، طبقةً تلو الأخرى. كل طلب يُطبع ويُشطَّب ويُغلَّف يدويًا. لديك فكرة خاصة؟',
  'about.link1': 'أرسلها لنا في الأسفل',
  'about.text2': 'أو راسلنا على',
  'about.text3': 'مع صورة مرجعية — ونرسل لك السعر في اليوم نفسه.',
  'partners.title1': 'شركاء',
  'partners.title2': 'النجاح',
  'partners.sub': 'علامات تجارية ومتاجر تثق في ARES 3D Studio.',

  'footer.tag': 'طباعة ثلاثية الأبعاد حسب الطلب.',
  'footer.contact': 'اتصل بنا',
  'footer.links': 'روابط سريعة',
  'footer.custom': 'طلب خاص',

  'order.close': 'إغلاق',
  'order.perUnit': 'للقطعة',
  'order.material': 'المادة',
  'order.size': 'الحجم',
  'order.readyIn': 'جاهز خلال',
  'order.soldOut': 'هذا المنتج غير متوفر حاليًا. راسلنا على إنستغرام لنعلمك عند عودته.',
  'order.quantity': 'الكمية',
  'order.decrease': 'إنقاص',
  'order.increase': 'زيادة',
  'order.colour': 'اللون',
  'order.name': 'الاسم',
  'order.phone': 'الهاتف',
  'order.address': 'عنوان التوصيل',
  'order.notes': 'ملاحظات (اختياري)',
  'order.notesPlaceholder': 'تخصيص، لون، رابط لصورة مرجعية…',
  'order.total': 'المجموع',
  'order.sending': 'جارٍ الإرسال…',
  'order.place': 'تأكيد الطلب',
  'order.sent': 'تم إرسال طلبك!',
  'order.thanks1': 'شكرًا — استلمنا طلبك:',
  'order.thanks2': 'سنتصل بك قريبًا لتأكيده.',
  'order.number': 'رقم طلبك:',
  'order.photo': 'الصورة {n}',
  'order.errFields': 'يرجى إدخال اسمك ورقم هاتفك وعنوانك.',
  'order.errColour': 'يرجى اختيار لون.',
  'order.errNotConfigured': 'استقبال الطلبات غير مُفعَّل بعد. يرجى التواصل معنا مباشرة على إنستغرام.',
  'order.errFailed': 'عذرًا، تعذّر إرسال الطلب. حاول مجددًا، أو راسلنا على إنستغرام.',

  'custom.eyebrow': 'مصنوع خصيصًا لك',
  'custom.title1': 'لديك فكرة',
  'custom.title2': 'خاصة؟',
  'custom.title3': '',
  'custom.intro': 'مجسّم لشخصيتك المفضّلة، سيف كاتانا، قناع، هدية تحمل اسمًا… صِفها لنا، وأضف صورة مرجعية إن وُجدت، وسنرسل لك السعر — غالبًا في اليوم نفسه.',
  'custom.step1': 'أخبرنا بفكرتك',
  'custom.step2': 'نرسل لك عرض سعر',
  'custom.step3': 'نطبع ونوصّل',
  'custom.sent': 'تم إرسال طلبك!',
  'custom.sentText': 'شكرًا — سنتصل بك قريبًا على هاتفك ومعنا السعر.',
  'custom.number': 'رقم طلبك:',
  'custom.another': 'أرسل فكرة أخرى',
  'custom.what': 'ماذا تريد أن نصنع لك؟ *',
  'custom.whatPlaceholder': 'مثال: مجسّم ملوّن لرينغوكو بطول 25 سم، حسب الصورة أدناه',
  'custom.photos': 'صور مرجعية (اختياري، حتى {n})',
  'custom.removePhoto': 'حذف الصورة',
  'custom.uploading': 'جارٍ الرفع…',
  'custom.addPhoto': '+ صورة',
  'custom.size': 'الحجم',
  'custom.sizePlaceholder': 'مثال: بطول 10 سم',
  'custom.quantity': 'الكمية',
  'custom.budget': 'الميزانية',
  'custom.budgetPlaceholder': 'مثال: حوالي 80 د.ت',
  'custom.name': 'الاسم *',
  'custom.phone': 'الهاتف *',
  'custom.sending': 'جارٍ الإرسال…',
  'custom.send': 'أرسل فكرتي',
  'custom.chat1': 'تفضّل الدردشة؟ راسلنا على',
  'custom.errContact': 'يرجى إدخال اسمك ورقم هاتفك لنتمكّن من الرد عليك.',
  'custom.errIdea': 'أخبرنا قليلًا عمّا تريد أن نصنعه لك.',
  'custom.errUploading': 'يرجى الانتظار حتى يكتمل رفع الصور.',
  'custom.errUpload': 'تعذّر رفع {file}. جرّب صورة JPG أو PNG أصغر من 5 ميغابايت.',
  'custom.errFailed': 'عذرًا، تعذّر إرسال طلبك. حاول مجددًا، أو راسلنا على إنستغرام.',

  'db.unavailable': 'هذا المنتج لم يعد متوفرًا.',
  'db.soldOut': 'عذرًا، نفدت كمية هذا المنتج.',
  'db.colour': 'يرجى اختيار أحد الألوان المتوفرة.',
};

const DICTS: Record<Lang, Record<TKey, string>> = { en: EN, fr: FR, ar: AR };

/** A text in every language: the search uses it, so "Porte-clés" finds keychains on the English page too. */
export const allTranslations = (key: TKey): string[] => LANGS.map((lang) => DICTS[lang][key]);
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

  /** Picks the saved language, or the browser's when it is French or Arabic. Call once in the browser. */
  restore(): void {
    if (!this.isBrowser) return;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {}
    const browser = (navigator.language || '').toLowerCase();
    const fromBrowser: Lang = browser.startsWith('fr') ? 'fr' : browser.startsWith('ar') ? 'ar' : 'en';
    this.apply(LANGS.includes(saved as Lang) ? (saved as Lang) : fromBrowser);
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

  /**
   * A number of things: "{n} items". A translation may give one form per plural category,
   * separated by "|" in the order two|few|many|other — Arabic says 2, 3–10, 11–99 and 100+
   * differently — and the right one is picked for n.
   */
  count(key: TKey, n: number): string {
    const forms = (DICTS[this.lang()][key] ?? EN[key]).split('|');
    const at = ['two', 'few', 'many', 'other'].indexOf(new Intl.PluralRules(this.lang()).select(n));
    return (forms.length === 1 ? forms[0] : forms[at < 0 ? forms.length - 1 : at]).replace('{n}', String(n));
  }

  /** Translates a known database message, otherwise returns it unchanged. */
  dbMessage(message: string): string {
    const key = DB_MESSAGES[message];
    return key ? this.t(key) : message;
  }

  private apply(lang: Lang): void {
    this.lang.set(lang);
    const html = this.document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr'; // Arabic reads right to left: the layout follows
  }
}
