/** Instant answers to basic chat, so the assistant can greet and introduce itself even without the server. */
const TALK: [RegExp, [string, string, string]][] = [
  [/\bhow (are|r) (you|u)\b|how are you doing|kaise ho|kaisi ho|कैसे हो|कैसी हो|कैसे हैं|कैसी हैं|কেমন আছ/i,
    ["I'm doing well, thank you. How are you doing? How can I assist you?", 'मैं बढ़िया हूँ, धन्यवाद। आप कैसे हैं? मैं आपकी क्या मदद करूँ?', 'আমি ভালো আছি, ধন্যবাদ। আপনি কেমন আছেন? কীভাবে সাহায্য করতে পারি?']],
  [/your name|who are you|aap kaun|tumhara naam|aapka naam|आपका नाम|तुम्हारा नाम|कौन हो|তোমার নাম|আপনার নাম|কে তুমি/i,
    ["I'm Titaan AI Assistant. How can I assist you?", 'मैं Titaan AI Assistant हूँ। मैं आपकी क्या मदद करूँ?', 'আমি Titaan AI Assistant। কীভাবে সাহায্য করতে পারি?']],
  [/^(hi|hii|hey|hello|namaste|namaskar|नमस्ते|हैलो|হ্যালো|নমস্কার|good (morning|afternoon|evening))( (titaan|titan))?[\s!.।]*$/i,
    ["Hello! I'm Titaan AI Assistant. How can I assist you?", 'नमस्ते! मैं Titaan AI Assistant हूँ। मैं आपकी क्या मदद करूँ?', 'নমস্কার! আমি Titaan AI Assistant। কীভাবে সাহায্য করতে পারি?']],
  [/^(thanks|thank you|dhanyavad|shukriya|धन्यवाद|शुक्रिया|ধন্যবাদ)[\s!.।]*$/i,
    ["You're welcome. Anything else I can help you with?", 'आपका स्वागत है। और कुछ मदद करूँ?', 'আপনাকে স্বাগতম। আর কিছু সাহায্য করব?']],
];

export const speechLang = (text: string) => (/[ঀ-৿]/.test(text) ? 'bn-IN' : /[ऀ-ॿ]/.test(text) ? 'hi-IN' : 'en-IN') as 'en-IN' | 'hi-IN' | 'bn-IN';

export function smallTalk(raw: string): string | undefined {
  const text = raw.normalize('NFC').trim();
  const hit = TALK.find(([re]) => re.test(text));
  if (!hit) return undefined;
  const lang = speechLang(text);
  return hit[1][lang === 'bn-IN' ? 2 : lang === 'hi-IN' || /kaise|kaisi|aap|tumhara|namaste/i.test(text) ? 1 : 0];
}
