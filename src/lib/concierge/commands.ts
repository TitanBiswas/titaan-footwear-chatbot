const words = (raw: string) => raw.normalize('NFC').toLowerCase().replace(/[.,!?।"]/g, ' ').split(/\s+/).filter(Boolean);

/** "scroll down", "नीचे करो", "upar scroll karo" → which way to move the page. */
export function parseScroll(raw: string): 'down' | 'up' | undefined {
  const w = words(raw);
  const has = (...list: string[]) => list.some((x) => w.includes(x));
  const asksToMove = has('scroll', 'स्क्रॉल', 'स्क्रोल', 'স্ক্রল') || (w.length <= 3 && has('karo', 'करो', 'jao', 'जाओ', 'go', 'করো', 'করুন', 'যাও'));
  const bare = w.length === 1;
  if (!asksToMove && !bare) return undefined;
  if (has('down', 'niche', 'neeche', 'नीचे', 'डाउन', 'নিচে', 'নীচে')) return 'down';
  if (has('up', 'upar', 'ऊपर', 'अप', 'উপরে', 'ওপরে')) return 'up';
  return undefined;
}

const ORDINALS = [
  ['first', '1st', 'pehla', 'pahla', 'पहला', 'पहले', 'फर्स्ट', 'প্রথম', 'প্রথমটা'],
  ['second', '2nd', 'dusra', 'doosra', 'दूसरा', 'दूसरे', 'सेकंड', 'দ্বিতীয়', 'দ্বিতীয়টা'],
  ['third', '3rd', 'teesra', 'tisra', 'तीसरा', 'तीसरे', 'थर्ड', 'তৃতীয়', 'তৃতীয়টা'],
  ['fourth', '4th', 'chautha', 'चौथा', 'चौथे'],
];

/** "the second one" / "दूसरा वाला" → 1 (position in the products just shown). */
export function parseOrdinal(raw: string): number | undefined {
  const w = words(raw);
  const i = ORDINALS.findIndex((names) => names.some((n) => w.includes(n.normalize('NFC'))));
  return i < 0 ? undefined : i;
}

/** "mujhe ye wala shoes lena hai", "I want this one" */
export const wantsToBuy = (raw: string) =>
  /\b(lena|leni|lunga|lungi)\b|নেব|নিতে চাই|কিনব|কিনতে চাই|लेना|लेनी|लूँगा|लूंगा|लूँगी|लूंगी|\bi (want|need) (this|that|the (first|second|third|fourth))\b|(ye|yeh|ये|यह) (wala|wali|वाला|वाली).*(chahiye|चाहिए)/i.test(raw);
