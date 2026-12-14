/**
 * POST /api/transcribe  { audio: "data:audio/webm;base64,...", lang: "en-IN" | "hi-IN" | "bn-IN" }
 * -> { text: string }
 * Fallback for browsers without built-in speech recognition. Key stays on the server.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';

const MAX_BODY = 4 * 1024 * 1024;
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage & { body?: unknown }): Promise<any> {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > MAX_BODY) throw new Error('too_large');
    chunks.push(c as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return send(res, 501, { error: 'no_key' });

  let body: any;
  try { body = await readBody(req); } catch (e: any) { return send(res, e?.message === 'too_large' ? 413 : 400, { error: 'bad_request' }); }

  const m = /^data:(audio\/(?:webm|ogg|mp4|mpeg|wav|x-wav))(?:;codecs=[^;]+)?;base64,([A-Za-z0-9+/=]+)$/.exec(String(body?.audio || ''));
  if (!m) return send(res, 400, { error: 'bad_request' });
  const language = body?.lang === 'hi-IN' ? 'Hindi or Hinglish' : body?.lang === 'bn-IN' ? 'Bengali, in Bengali script' : 'English (Indian accent) or Hinglish';

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [
          { text: `Transcribe this short shopping request exactly as spoken (${language}). Output only the transcript, nothing else. If there is no speech, output an empty string.` },
          { inlineData: { mimeType: m[1], data: m[2] } },
        ] }],
        generationConfig: { temperature: 0 },
      }),
    });
    if (!r.ok) return send(res, 502, { error: 'upstream_failed' });
    const data: any = await r.json();
    const text = String(data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim().slice(0, 500);
    return send(res, 200, { text });
  } catch {
    return send(res, 502, { error: 'upstream_failed' });
  }
}
