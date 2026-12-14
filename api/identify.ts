/**
 * POST /api/identify  { image: "data:image/jpeg;base64,...", catalog: [{id,title,category,gender,colors}] }
 * -> { productIds: string[], description: string }
 *
 * Runs as a Vercel function, inside the Vite dev server, or on a VPS behind any Node server
 * (call `handler(req, res)`). The API key stays on the server; it is never sent to the browser.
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
  try {
    body = await readBody(req);
  } catch (e: any) {
    return send(res, e?.message === 'too_large' ? 413 : 400, { error: 'bad_request' });
  }

  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(body?.image || ''));
  const catalog = Array.isArray(body?.catalog) ? body.catalog.slice(0, 300) : [];
  if (!m || !catalog.length) return send(res, 400, { error: 'bad_request' });

  const list = catalog
    .map((p: any) => `${String(p.id)} | ${String(p.title)} | ${String(p.category)} | ${String(p.gender)} | ${(p.colors || []).join('/')}`)
    .join('\n');
  const prompt =
    'You help a footwear store match a customer photo to its catalog. ' +
    'Look at the shoe/bag in the image and pick up to 4 catalog items that look most similar (style, category, colour). ' +
    'Reply as JSON: {"productIds":[ids best first],"description":"one short sentence describing what is in the photo"}. ' +
    'Use only ids from the list. If the image is not footwear or a bag, return an empty productIds array.\n\nCATALOG (id | title | category | gender | colours):\n' + list;

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: m[1], data: m[2] } }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    });
    if (!r.ok) return send(res, 502, { error: 'upstream_failed' });
    const data: any = await r.json();
    const parsed = JSON.parse(data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}');
    const valid = new Set(catalog.map((p: any) => String(p.id)));
    const productIds = (Array.isArray(parsed.productIds) ? parsed.productIds : []).filter((id: string) => valid.has(id)).slice(0, 4);
    return send(res, 200, { productIds, description: String(parsed.description || '').slice(0, 200) });
  } catch {
    return send(res, 502, { error: 'upstream_failed' });
  }
}
