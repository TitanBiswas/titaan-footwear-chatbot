import type { Product } from '../../types';

export interface IdentifyResult {
  productIds: string[];
  description: string;
  source: 'ai' | 'color';
}

/** Downscale an uploaded image so uploads stay small and fast. */
export async function fileToDataUrl(file: File, maxSide = 768): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL('image/jpeg', 0.82);
}

/** Ask the server (vision model) which catalog product the photo shows; fall back to colour matching. */
export async function identifyProduct(dataUrl: string, products: Product[]): Promise<IdentifyResult> {
  try {
    const res = await fetch('/api/identify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image: dataUrl,
        catalog: products.map((p) => ({
          id: p.id,
          title: p.title,
          category: p.category,
          gender: p.gender,
          colors: p.colors.map((c) => c.name),
        })),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const ids = (data.productIds as string[]).filter((id) => products.some((p) => p.id === id));
      return { productIds: ids, description: data.description || '', source: 'ai' };
    }
  } catch {
    /* fall through to colour matching */
  }
  return colorMatch(dataUrl, products);
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

async function dominantColor(dataUrl: string): Promise<[number, number, number]> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, img.width * 0.2, img.height * 0.2, img.width * 0.6, img.height * 0.6, 0, 0, 32, 32);
  const d = ctx.getImageData(0, 0, 32, 32).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const max = Math.max(d[i], d[i + 1], d[i + 2]);
    const min = Math.min(d[i], d[i + 1], d[i + 2]);
    if (max > 235 && max - min < 18) continue; // ignore near-white background
    r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
  }
  return n ? [r / n, g / n, b / n] : [128, 128, 128];
}

async function colorMatch(dataUrl: string, products: Product[]): Promise<IdentifyResult> {
  const [r, g, b] = await dominantColor(dataUrl);
  const scored = products
    .filter((p) => p.inStock)
    .map((p) => {
      const best = Math.min(
        ...p.colors.map((c) => {
          const [cr, cg, cb] = hexToRgb(c.hex);
          return Math.hypot(cr - r, cg - g, cb - b);
        }),
      );
      return { id: p.id, dist: best };
    })
    .sort((a, b2) => a.dist - b2.dist)
    .slice(0, 4);
  return {
    productIds: scored.map((s) => s.id),
    description: 'Matched by dominant colour only (photo recognition is not switched on yet).',
    source: 'color',
  };
}
