import type { Brand, Gender, MainCategory, Product } from '../../types';

export type Overlay = 'cart' | 'wishlist' | 'checkout' | 'track' | 'stores' | 'size_guide' | 'login';

/** One place the concierge can open. `id` is also its link: `/#/<id>`. */
export interface Page {
  id: string;
  label: string;
  gender?: Gender;
  category?: MainCategory;
  brand?: Brand;
  sale?: boolean;
  overlay?: Overlay;
  anchor?: string; // element id to scroll to
  deal?: string; // offer tab on the sale banner
}

const CATALOGUE = 'product-catalogue-container';

type Entry = [slug: string, label: string, aliases: string[]];

const GENDERS: [Gender, Entry][] = [
  ['Men', ['men', 'Men', ['men', 'mens', "men's", 'gents', 'मेन', 'मेन्स', 'पुरुष', 'आदमी', 'जेंट्स']]],
  ['Women', ['women', 'Women', ['women', 'womens', "women's", 'ladies', 'woman', 'वीमेन', 'विमेन', 'वुमन', 'वूमेन', 'महिला', 'लेडीज', 'लेडीज़']]],
  ['Kids', ['kids', 'Kids', ['kids', 'kid', 'children', 'बच्चों', 'बच्चे', 'किड्स']]],
];

const CATEGORIES: [MainCategory, Entry][] = [
  ['Sneakers', ['sneakers', 'Sneakers', ['sneakers', 'sneaker', 'स्नीकर', 'स्नीकर्स']]],
  ['Loafers & Moccasins', ['loafers', 'Loafers', ['loafers', 'loafer', 'moccasins', 'लोफर', 'लोफर्स']]],
  ['Casual Shoes', ['casual', 'Casual Shoes', ['casual', 'कैज़ुअल', 'कैजुअल']]],
  ['Formal Shoes', ['formal', 'Formal Shoes', ['formal', 'formals', 'फॉर्मल']]],
  ['Boots', ['boots', 'Boots', ['boots', 'boot', 'बूट', 'बूट्स']]],
  ['Sandals & Floaters', ['sandals', 'Sandals', ['sandals', 'sandal', 'floaters', 'सैंडल', 'सैंडल्स']]],
  ['Slippers & Flip Flops', ['slippers', 'Slippers', ['slippers', 'slipper', 'flip flops', 'chappal', 'चप्पल', 'स्लिपर']]],
  ['Heels & Pumps', ['heels', 'Heels', ['heels', 'heel', 'pumps', 'हील', 'हील्स']]],
  ['Wedges', ['wedges', 'Wedges', ['wedges', 'wedge']]],
  ['Flats & Ballerinas', ['flats', 'Flats', ['flats', 'ballerinas']]],
  ['Ethnic & Kolhapuris', ['ethnic', 'Ethnic', ['ethnic', 'kolhapuri', 'kolhapuris', 'juttis', 'कोल्हापुरी', 'जूती']]],
  ['Bags & Handbags', ['bags', 'Bags', ['bags', 'bag', 'handbags', 'बैग', 'हैंडबैग']]],
  ['Wallets & Belts', ['wallets', 'Wallets & Belts', ['wallets', 'wallet', 'belts', 'वॉलेट', 'बेल्ट']]],
  ['Shoe Care & Accessories', ['shoe-care', 'Shoe Care', ['shoe care', 'care', 'accessories']]],
];

const BRANDS: Brand[] = ['Metro', 'J.Fontini', 'Davinci', 'Fila', 'Crocs', 'Biofoot', 'Zeemo', 'Clarks', 'Skechers'];

const OTHER: [Omit<Page, 'id'>, Entry][] = [
  [{ label: '', anchor: 'top' }, ['home', 'Home', ['home', 'main', 'main page', 'homepage', 'home page', 'होम', 'मुख्य', 'मेन पेज', 'होम पेज']]],
  [{ label: '', anchor: CATALOGUE }, ['products', 'All Products', ['products', 'all products', 'collection', 'catalogue', 'catalog', 'प्रोडक्ट', 'प्रोडक्ट्स']]],
  [{ label: '', sale: true, anchor: CATALOGUE }, ['sale', 'Sale', ['sale', 'offers', 'deals', 'discount', 'सेल', 'ऑफर', 'ऑफ़र']]],
  [{ label: '', overlay: 'cart' }, ['cart', 'Cart', ['cart', 'bag cart', 'shopping bag', 'कार्ट']]],
  [{ label: '', overlay: 'checkout' }, ['checkout', 'Checkout', ['checkout', 'check out', 'billing', 'payment', 'चेकआउट', 'बिलिंग', 'पेमेंट']]],
  [{ label: '', overlay: 'wishlist' }, ['wishlist', 'Wishlist', ['wishlist', 'wish list', 'favourites', 'favorites', 'विशलिस्ट']]],
  [{ label: '', overlay: 'track' }, ['track-order', 'Track Order', ['track order', 'tracking', 'order status', 'ट्रैक ऑर्डर']]],
  [{ label: '', overlay: 'stores' }, ['stores', 'Store Locator', ['stores', 'store', 'store locator', 'showroom', 'स्टोर', 'दुकान']]],
  [{ label: '', overlay: 'size_guide' }, ['size-guide', 'Size Guide', ['size guide', 'size chart', 'साइज़ गाइड', 'साइज गाइड']]],
  [{ label: '', overlay: 'login' }, ['login', 'Login', ['login', 'log in', 'sign in', 'account', 'लॉगिन']]],
  [{ label: '', anchor: 'newsletter' }, ['subscribe', 'Subscribe', ['subscribe', 'subscription', 'newsletter', 'सब्सक्राइब']]],
  [{ label: '', anchor: 'titaan-footer' }, ['help', 'Help & Contact', ['contact', 'contact us', 'customer care', 'footer', 'संपर्क']]],
];

const DEALS: Entry[] = [
  ['flat50', 'Flat 50% Off', ['flat 50', 'half price', 'ফ্ল্যাট ৫০', 'অর্ধেক দাম']],
  ['under1499', 'Under ₹1,499', ['under 1499', 'budget', 'budget steals', 'cheap shoes', 'सस्ते', 'সস্তা', 'কম দামের']],
  ['under1999', 'Under ₹1,999', ['under 1999', 'value picks']],
  ['bestseller', 'Bestsellers', ['bestsellers', 'bestseller', 'best sellers', 'popular', 'top rated', 'बेस्टसेलर', 'বেস্টসেলার', 'জনপ্রিয়']],
  ['leather', 'Pure Leather', ['leather', 'pure leather', 'genuine leather', 'लेदर', 'চামড়া', 'চামড়ার']],
  ['heels', 'Party & Heels', ['party', 'party wear', 'wedding', 'पार्टी', 'পার্টি', 'বিয়ে']],
];

// Bengali words for the sections above, by section id.
const BENGALI: Record<string, string[]> = {
  home: ['হোম', 'মূল পাতা', 'প্রধান পাতা'],
  products: ['প্রোডাক্ট', 'সব জুতো', 'পণ্য'],
  sale: ['সেল', 'অফার', 'ছাড়'],
  cart: ['কার্ট', 'ব্যাগ কার্ট'],
  checkout: ['চেকআউট', 'বিলিং', 'পেমেন্ট'],
  wishlist: ['উইশলিস্ট', 'পছন্দের তালিকা'],
  'track-order': ['অর্ডার ট্র্যাক', 'ট্র্যাক অর্ডার'],
  stores: ['দোকান', 'স্টোর'],
  'size-guide': ['সাইজ গাইড', 'সাইজ চার্ট'],
  login: ['লগইন'],
  subscribe: ['সাবস্ক্রাইব'],
  help: ['যোগাযোগ', 'সাহায্য'],
  men: ['পুরুষ', 'পুরুষদের', 'ছেলেদের', 'মেনস', 'মেন'],
  women: ['মহিলা', 'মহিলাদের', 'মেয়েদের', 'লেডিস', 'উইমেন'],
  kids: ['বাচ্চা', 'বাচ্চাদের', 'কিডস'],
  sneakers: ['স্নিকার', 'স্নিকার্স'],
  loafers: ['লোফার', 'লোফার্স'],
  casual: ['ক্যাজুয়াল'],
  formal: ['ফর্মাল', 'অফিসের জুতো'],
  boots: ['বুট'],
  sandals: ['স্যান্ডেল'],
  slippers: ['চপ্পল', 'স্লিপার'],
  heels: ['হিল', 'হিলস'],
  wedges: ['ওয়েজ'],
  flats: ['ফ্ল্যাট'],
  ethnic: ['কোলাপুরি', 'জুতি'],
  bags: ['ব্যাগ', 'হ্যান্ডব্যাগ'],
  wallets: ['ওয়ালেট', 'বেল্ট'],
};

/** Same letters typed two ways (Bengali য়, ড়) must compare as equal. */
const clean = (s: string) => s.normalize('NFC').toLowerCase();

const aliasMap = new Map<string, Page>();
export const PAGES: Page[] = [];

function add(page: Page, aliases: string[]) {
  PAGES.push(page);
  [...aliases, ...(BENGALI[page.id] ?? [])].forEach((a) => aliasMap.set(clean(a), page));
}

OTHER.forEach(([extra, [id, label, aliases]]) => add({ ...extra, id, label }, aliases));
GENDERS.forEach(([gender, [id, label, aliases]]) => add({ id, label, gender, anchor: CATALOGUE }, aliases));
CATEGORIES.forEach(([category, [id, label, aliases]]) => add({ id, label, category, anchor: CATALOGUE }, aliases));
BRANDS.forEach((brand) => add({ id: `brand/${brand.toLowerCase()}`, label: brand, brand, anchor: CATALOGUE }, [brand.toLowerCase()]));

DEALS.forEach(([id, label, aliases]) => add({ id: `offer/${id}`, label, deal: id, anchor: CATALOGUE }, aliases));

// Words that only say "take me there"; they never change which page is meant.
const FILLER = new Set(clean(
  'go to the a open show me my i want wanna need take please section page tab category shoes shoe footwear brand of for on in into can you ' +
  'mujhe muje mein me ka ke ki ko wala wale jana jaana hai hain kholo khol dikhao dikha do karo kar chahiye par pe ' +
  'मुझे मेरा मेरी में का के की को वाला वाले जाना है हैं खोलो खोल दिखाओ दिखा दो करो कर चाहिए पर पे सेक्शन पेज जूते शूज़ शूज ओपन गो टू ' +
  'আমাকে আমার আমি একটু দেখাও দেখান দেখব দেখতে খোলো খুলুন খুলে যাও যেতে যাব চাই করো করুন দিন দাও সেকশন পেজ পাতা বিভাগ নিয়ে সেকশনে পেজে জুতো জুতা এর টা গুলো গুলি তে ওপেন'
).split(' '));

const genderOf = new Map<string, [Gender, string]>();
GENDERS.forEach(([gender, [id, , aliases]]) => aliases.forEach((a) => genderOf.set(clean(a), [gender, id])));
GENDERS.forEach(([gender, [id]]) => BENGALI[id].forEach((a) => genderOf.set(clean(a), [gender, id])));

/**
 * Match a command like "go to the women's heels section". Returns undefined when anything else is in the
 * sentence (a colour, a budget, "add"...), so those still go to product search and the cart commands.
 */
export function findPage(raw: string): Page | undefined {
  const words = clean(raw).replace(/[.,!?।"]/g, ' ').split(/\s+/).filter(Boolean);
  const whole = aliasMap.get(words.join(' '));
  if (whole) return whole;

  let rest = words.filter((w) => !FILLER.has(w));
  const direct = aliasMap.get(rest.join(' '));
  if (direct) return direct;

  const genderWord = rest.find((w) => genderOf.has(w));
  if (!genderWord) return undefined;
  const [gender, genderId] = genderOf.get(genderWord)!;
  rest = rest.filter((w) => w !== genderWord);
  const page = aliasMap.get(rest.join(' '));
  return page?.category ? { ...page, id: `${genderId}/${page.id}`, label: `${gender} ${page.label}`, gender } : undefined;
}

export const pageLink = (page: Page) => `${window.location.origin}${window.location.pathname}#/${page.id}`;

export const productLink = (p: Product) => `${window.location.origin}${window.location.pathname}#/product/${p.id}`;

export const productFromHash = (hash: string, products: Product[]) =>
  hash.startsWith('#/product/') ? products.find((p) => p.id === decodeURIComponent(hash.slice('#/product/'.length))) : undefined;

/** What the catalogue shows for a section (same rules and order as the store's filters). */
export const sectionProducts = (products: Product[], page: Page) =>
  products
    .filter((p) =>
      (!page.gender || p.gender === page.gender || p.gender === 'Unisex') &&
      (!page.category || p.category === page.category) &&
      (!page.brand || p.brand === page.brand) &&
      (!page.sale || p.discountPercentage >= 40) &&
      p.price >= 499 && p.price <= 7999)
    .sort((a, b) => b.reviewsCount - a.reviewsCount);

/** Every men/women/kids sub-section that actually has a product in it. */
export function subPages(products: Product[]): Page[] {
  return GENDERS.flatMap(([gender, [slug]]) =>
    CATEGORIES.filter(([category]) => products.some((p) => p.gender === gender && p.category === category))
      .map(([category, [id, label]]) => ({ id: `${slug}/${id}`, label: `${gender} ${label}`, gender, category, anchor: CATALOGUE })));
}

/** Resolve `#/women/heels` back to its page. */
export function pageFromHash(hash: string): Page | undefined {
  if (!hash.startsWith('#/')) return undefined;
  const id = decodeURIComponent(hash.slice(2));
  const exact = PAGES.find((p) => p.id === id);
  if (exact) return exact;
  const [g, c] = id.split('/');
  const gender = GENDERS.find(([, [slug]]) => slug === g);
  const page = PAGES.find((p) => p.id === c && p.category);
  return gender && page ? { ...page, id, label: `${gender[0]} ${page.label}`, gender: gender[0] } : undefined;
}

/** Every keyword that opens a page. Sub-sections combine a gender word with a category word. */
export function keywordsFor(page: Page): string[] {
  const [g, c] = page.id.split('/');
  const of = (id: string) => [...aliasMap].filter(([, p]) => p.id === id).map(([a]) => a);
  if (c && g !== 'brand') return of(g).slice(0, 4).flatMap((x) => of(c).slice(0, 3).map((y) => `${x} ${y}`));
  return of(page.id);
}

// A sentence with one of these is a request to move around the site...
const GO = /\b(go|open|show|take|see|view|visit|section|page|jana|jaana|kholo|khol|dikhao|dikha|chalo)\b|जाना|खोल|दिखा|चलो|सेक्शन|पेज|ओपन|দেখা|দেখব|দেখতে|খোল|খুল|যেতে|যাও|সেকশন|পাতা|ওপেন/i;
// ...unless it is really about buying, price, size or delivery.
const NOT_NAV = /\b(add|buy|price|cost|under|below|size|deliver\w*|pincode|return|refund|coupon|video|black|brown|white|blue|red|tan)\b|\d|लेना|डाल|दाम|कीमत|যোগ কর|কিনব|কিনতে|নেব|সাইজ|ডেলিভারি/i;

/** One typo (one letter wrong, missing or extra) is still the same word. */
function near(a: string, b: string) {
  if (a === b) return true;
  if (!/^[a-z']+$/.test(a + b) || a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const skipA = a.length >= b.length ? 1 : 0;
  const skipB = b.length >= a.length ? 1 : 0;
  return a.slice(i + skipA) === b.slice(i + skipB);
}

/** Exact command first; then pick keywords out of a longer, messier sentence. */
export function matchPage(raw: string): Page | undefined {
  const exact = findPage(raw);
  if (exact) return exact;
  if (!GO.test(raw) || NOT_NAV.test(raw)) return undefined;
  const words = clean(raw).replace(/[.,!?।"]/g, ' ').split(/\s+/).filter(Boolean);
  const has = (alias: string) => {
    const parts = alias.split(' ');
    return words.some((_, i) => parts.every((p, j) => words[i + j] !== undefined && near(words[i + j], p)));
  };
  const hits = [...aliasMap].filter(([a]) => has(a)).sort((a, b) => b[0].length - a[0].length).map(([, p]) => p);
  const gender = hits.find((p) => p.gender && !p.category);
  const other = hits.find((p) => !p.gender && p.id !== 'home' && p.id !== 'products') ?? hits.find((p) => !p.gender);
  if (gender && other?.category) {
    return { ...other, id: `${gender.id}/${other.id}`, label: `${gender.label} ${other.label}`, gender: gender.gender };
  }
  return gender && (!other || other.id === 'home' || other.id === 'products') ? gender : other;
}
