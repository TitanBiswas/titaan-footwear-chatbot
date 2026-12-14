import type { Product } from '../../types';

export type Intent =
  | { type: 'add_to_cart'; size?: string }
  | { type: 'price' }
  | { type: 'delivery'; pincode?: string }
  | { type: 'open_cart' }
  | { type: 'checkout' }
  | { type: 'wishlist' }
  | { type: 'track' }
  | { type: 'stores' }
  | { type: 'size_guide' }
  | { type: 'size_help'; footCm?: number; size?: string }
  | { type: 'greet' }
  | { type: 'help' }
  | { type: 'search' };

const has = (t: string, re: RegExp) => re.test(t);

/** Turn a typed or spoken sentence (English / Hinglish / a little Hindi) into one intent. */
export function parseIntent(raw: string): Intent {
  const t = raw.toLowerCase().trim();
  const pin = t.match(/\b[1-9]\d{5}\b/)?.[0];
  const footCm = t.match(/(\d{2}(?:\.\d)?)\s*(?:cm|centimet)/)?.[1];
  const sizeMatch =
    t.match(/\b(?:size|uk|number|साइज़?)\s*(?:is|=|:)?\s*(\d{1,2}(?:\.5)?)\b/) ||
    t.match(/\b(?:in|ka|ke)\s+(\d{1,2}(?:\.5)?)\b(?!\d)/);
  const size = sizeMatch?.[1];

  if (pin || has(t, /deliver|shipping|ship to|pincode|pin code|arrive|डिलीवर|कब तक पहुँच/)) {
    return { type: 'delivery', pincode: pin };
  }
  if (has(t, /check ?out|checkout|bill|billing|pay\b|payment|place (the )?order|चेकआउट|बिल/)) {
    return { type: 'checkout' };
  }
  if (has(t, /track|order status|where is my order|ऑर्डर कहाँ/)) return { type: 'track' };
  if (has(t, /size (guide|chart)|sizing chart/)) return { type: 'size_guide' };
  if (has(t, /\bstores?\b|showroom|shop near|nearest shop|store locator/)) return { type: 'stores' };
  if (has(t, /wish ?list|favou?rites?|saved items/)) return { type: 'wishlist' };
  if (has(t, /\b(add|put|buy|order|purchase|get me|i('| a)ll take|take this)\b|daal|dal do|kharid|खरीद|डाल|कार्ट में/) && !has(t, /show (my )?cart|open cart|view cart/)) {
    return { type: 'add_to_cart', size };
  }
  if (has(t, /\b(show|open|view|see|go to)\b.*\bcart\b|^cart$|my cart|कार्ट दिखा/)) return { type: 'open_cart' };
  if (has(t, /price|cost|how much|kitn|daam|dam kya|rate|कीमत|दाम|कितन|₹.*\?/)) return { type: 'price' };
  if (footCm || has(t, /\bsize\b|\bfit\b|which size|साइज़?|suggest.*size|my size/)) {
    return { type: 'size_help', footCm: footCm ? Number(footCm) : undefined, size };
  }
  if (has(t, /^(hi|hii|hello|hey|namaste|namaskar|नमस्ते|good (morning|evening|afternoon))\b/)) return { type: 'greet' };
  if (has(t, /^(help|what can you do|options|menu)\b/)) return { type: 'help' };
  return { type: 'search' };
}

const STOP = new Set([
  'the', 'a', 'an', 'is', 'are', 'for', 'me', 'my', 'i', 'want', 'need', 'show', 'find', 'looking', 'look', 'to',
  'of', 'in', 'on', 'and', 'with', 'please', 'some', 'any', 'shoes', 'shoe', 'footwear', 'pair', 'can', 'you',
  'give', 'get', 'have', 'do', 'what', 'this', 'that', 'one', 'it', 'under', 'below', 'above', 'less', 'than',
  'rs', 'inr', 'rupees', 'price', 'cost', 'much', 'how', 'add', 'cart', 'size', 'buy', 'order', 'all', 'list',
]);

const SYNONYMS: Record<string, string[]> = {
  men: ['men', 'mens', 'male', 'gents', 'man'],
  women: ['women', 'womens', 'ladies', 'female', 'woman'],
  kids: ['kids', 'kid', 'children', 'child', 'boys', 'girls', 'junior'],
  sneakers: ['sneaker', 'sneakers', 'trainers', 'running', 'sports'],
  loafers: ['loafer', 'loafers', 'moccasin', 'moccasins'],
  formal: ['formal', 'office', 'oxford', 'derby', 'work'],
  heels: ['heel', 'heels', 'pump', 'pumps', 'stiletto'],
  sandals: ['sandal', 'sandals', 'floater', 'floaters'],
  slippers: ['slipper', 'slippers', 'flip', 'flops', 'chappal'],
  boots: ['boot', 'boots'],
  party: ['party', 'wedding', 'festive'],
  ethnic: ['ethnic', 'kolhapuri', 'kolhapuris', 'traditional'],
  bags: ['bag', 'bags', 'handbag', 'handbags', 'wallet', 'belt'],
};

function expand(tokens: string[]): string[] {
  const out = new Set(tokens);
  for (const group of Object.values(SYNONYMS)) {
    if (tokens.some((t) => group.includes(t))) group.forEach((g) => out.add(g));
  }
  return [...out];
}

export function parseMaxPrice(text: string): number | undefined {
  const m = text.toLowerCase().match(/(?:under|below|less than|within|upto|up to|max|budget)\s*(?:rs\.?|inr|₹)?\s*(\d[\d,]*)/);
  if (m) return Number(m[1].replace(/,/g, ''));
  const k = text.toLowerCase().match(/(\d[\d,]*)\s*(?:tak|se kam|ke andar)/);
  return k ? Number(k[1].replace(/,/g, '')) : undefined;
}

function haystack(p: Product): string {
  return [
    p.title, p.brand, p.gender, p.category, p.occasion, p.material, p.sku,
    ...p.colors.map((c) => c.name),
  ].join(' ').toLowerCase();
}

/** Rank catalog products against free text. Always reads the live `products` list. */
export function searchProducts(products: Product[], text: string, limit = 4): Product[] {
  const maxPrice = parseMaxPrice(text);
  const tokens = expand(
    text.toLowerCase().replace(/[^a-z0-9ऀ-ॿ\s]/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w) && !/^\d+$/.test(w)),
  );
  // If the shopper names a gender, only show that gender (plus unisex).
  const textWords = new Set(text.toLowerCase().split(/[^a-z0-9]+/));
  const wants = (group: string[]) => group.some((w) => textWords.has(w));
  const wantWomen = wants(SYNONYMS.women);
  const wantMen = wants(SYNONYMS.men);
  const wantKids = wants(SYNONYMS.kids);
  const genderOk = (p: Product) => {
    if (!wantWomen && !wantMen && !wantKids) return true;
    if (p.gender === 'Unisex') return !wantKids;
    return (wantWomen && p.gender === 'Women') || (wantMen && p.gender === 'Men') || (wantKids && p.gender === 'Kids');
  };
  const scored = products
    .filter((p) => p.inStock && genderOk(p) && (maxPrice === undefined || p.price <= maxPrice))
    .map((p) => {
      // Whole-word match (so "men" does not hit "women"); long tokens may match a word prefix ("sneaker" -> "sneakers").
      const words = haystack(p).split(/[^a-z0-9]+/).filter(Boolean);
      let score = 0;
      for (const tok of tokens) {
        const hit = words.some((w) => w === tok || (tok.length > 3 && w.startsWith(tok)));
        if (hit) score += tok.length > 3 ? 2 : 1;
      }
      score += p.isBestseller ? 0.3 : 0;
      return { p, score };
    });
  const hasTokens = tokens.length > 0;
  return scored
    .filter((s) => (hasTokens ? s.score >= 1.5 : maxPrice !== undefined))
    .sort((a, b) => b.score - a.score || b.p.rating - a.p.rating)
    .slice(0, limit)
    .map((s) => s.p);
}

/** Foot length (cm) → nearest UK size the product actually offers. */
export function suggestSize(product: Product, input: { footCm?: number; size?: string }): { size: string; note: string } | null {
  const numeric = product.sizes.map((s) => Number(s)).filter((n) => !Number.isNaN(n));
  if (!numeric.length) return null;
  let uk: number | undefined = input.size ? Number(input.size) : undefined;
  let note = '';
  if (uk === undefined && input.footCm) {
    uk = Math.round(((input.footCm - 25.4) / 0.847 + 7) * 2) / 2;
    note = `Foot length ${input.footCm} cm is about UK ${uk}. `;
  }
  if (uk === undefined || Number.isNaN(uk)) return null;
  // Closest offered size; on a tie take the larger one (a bit roomy beats tight).
  const nearest = numeric.reduce((a, b) => {
    const da = Math.abs(a - uk!), db = Math.abs(b - uk!);
    return db < da || (db === da && b > a) ? b : a;
  });
  const exact = nearest === uk;
  return {
    size: String(nearest),
    note: note + (exact ? `UK ${nearest} is available.` : `UK ${uk} isn't offered, so UK ${nearest} is the closest.`),
  };
}

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
