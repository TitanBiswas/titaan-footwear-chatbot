export type VoiceLang = 'en-IN' | 'hi-IN' | 'bn-IN';

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
};

function getCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export const voiceInputSupported = () => typeof window !== 'undefined' && !!getCtor();
export const voiceOutputSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Start one listening turn. Returns a stop function. */
export function listenOnce(
  lang: VoiceLang,
  handlers: { onInterim?: (t: string) => void; onFinal: (t: string) => void; onError: (msg: string) => void; onEnd: () => void },
): () => void {
  const Ctor = getCtor();
  if (!Ctor) {
    handlers.onError('Voice input is not supported in this browser. Try Chrome or Edge.');
    handlers.onEnd();
    return () => {};
  }
  const rec = new Ctor();
  rec.lang = lang;
  rec.interimResults = true;
  rec.continuous = false;
  let finalText = '';
  rec.onresult = (e: any) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript;
      else interim += r[0].transcript;
    }
    if (interim) handlers.onInterim?.(interim);
  };
  rec.onerror = (e: any) => {
    const code = e?.error;
    if (code === 'not-allowed' || code === 'service-not-allowed') handlers.onError('Microphone permission is blocked. Allow it in the address bar and try again.');
    else if (code === 'no-speech') handlers.onError("I didn't hear anything. Tap the mic and try again.");
    else if (code === 'network') handlers.onError('Speech recognition needs an internet connection (the browser sends audio to its speech service).');
    else if (code !== 'aborted') handlers.onError('Voice input failed. Please type instead.');
  };
  rec.onend = () => {
    if (finalText.trim()) handlers.onFinal(finalText.trim());
    handlers.onEnd();
  };
  rec.start();
  return () => rec.stop();
}

export const recordingSupported = () =>
  typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

/**
 * Fallback for browsers without built-in speech recognition (embedded previews, Firefox, Brave):
 * records up to `maxMs`, then sends the audio to /api/transcribe. Returns a stop function.
 */
export function recordOnce(
  lang: VoiceLang,
  handlers: { onFinal: (t: string) => void; onError: (msg: string) => void; onEnd: () => void },
  maxMs = 10000,
): () => void {
  let stopFn: () => void = () => {};
  let cancelled = false;
  (async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return handlers.onEnd(); }
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        try {
          const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          if (blob.size < 1500) { handlers.onError("I didn't hear anything. Tap the mic and try again."); return; }
          const audio: string = await new Promise((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => resolve(String(fr.result));
            fr.onerror = reject;
            fr.readAsDataURL(blob);
          });
          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audio, lang }),
          });
          if (res.status === 501) { handlers.onError('Voice needs the server key. Open this page in Chrome or Edge, or add GEMINI_API_KEY.'); return; }
          if (!res.ok) { handlers.onError('Could not understand the audio. Please type instead.'); return; }
          const { text } = await res.json();
          if (text) handlers.onFinal(text); else handlers.onError("I didn't catch that. Try again.");
        } catch {
          handlers.onError('Voice failed. Please type instead.');
        } finally {
          handlers.onEnd();
        }
      };
      stopFn = () => rec.state !== 'inactive' && rec.stop();
      rec.start();
      setTimeout(stopFn, maxMs);
    } catch {
      handlers.onError('Microphone permission is blocked. Allow it in the address bar and try again.');
      handlers.onEnd();
    }
  })();
  return () => { cancelled = true; stopFn(); };
}

export function stopSpeaking() {
  if (voiceOutputSupported()) window.speechSynthesis.cancel();
}

export function speak(text: string, lang: VoiceLang, onEnd?: () => void) {
  if (!voiceOutputSupported()) return onEnd?.();
  const clean = text.replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, '').replace(/\s+/g, ' ').trim();
  if (!clean) return onEnd?.();
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = lang;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang === lang) || window.speechSynthesis.getVoices().find((v) => v.lang.startsWith(lang.slice(0, 2)));
  if (voice) u.voice = voice;
  u.rate = 1.02;
  u.onend = () => onEnd?.();
  window.speechSynthesis.speak(u);
}
