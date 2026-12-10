// Pembaca barcode: pakai detektor bawaan browser kalau ada (Chrome Android, lebih andal untuk gambar dari layar HP),
// selain itu pakai zxing (ponyfill). Mencoba beberapa potongan, skala, dan putaran gambar.
import { TRACKING_RE, normTracking } from './format';

type Det = { detect: (src: ImageBitmapSource) => Promise<{ rawValue: string }[]> };
const FORMATS = ['code_128', 'code_39', 'code_93', 'codabar', 'ean_13', 'ean_8', 'itf', 'upc_a', 'qr_code', 'data_matrix', 'pdf417'];
let cached: Promise<Det> | null = null;

export function getDetector(): Promise<Det> {
  if (cached) return cached;
  cached = (async () => {
    const Native = (globalThis as unknown as { BarcodeDetector?: { new (o: object): Det; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector;
    if (Native) {
      try {
        const sup = await Native.getSupportedFormats();
        if (sup.includes('code_128')) return new Native({ formats: FORMATS.filter((f) => sup.includes(f)) });
      } catch { /* pakai ponyfill */ }
    }
    const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill');
    prepareZXingModule({
      overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? new URL(import.meta.env.BASE_URL + 'zxing_reader.wasm', location.href).href : prefix + path) },
    });
    return new BarcodeDetector({ formats: FORMATS as never }) as unknown as Det;
  })();
  return cached;
}

/** Ambil nomor resi dari isi barcode (bisa berupa teks panjang / link). */
export function pickTracking(raw: string): string | null {
  const n = normTracking(raw);
  if (TRACKING_RE.test(n)) return n;
  const m = raw.toUpperCase().match(/[A-Z]{0,4}\d{8,20}/g);
  return m?.find((x) => TRACKING_RE.test(x)) || null;
}

const canvas = () => document.createElement('canvas');

/** Gambar potongan sumber ke kanvas, dengan skala dan putaran (0/90/180/270). */
function draw(src: CanvasImageSource, sw: number, sh: number, crop: [number, number, number, number], scale: number, rot: number) {
  const [cx, cy, cw, ch] = crop;
  const w = Math.max(1, Math.round(cw * scale)), h = Math.max(1, Math.round(ch * scale));
  const c = canvas();
  const swap = rot % 180 !== 0;
  c.width = swap ? h : w; c.height = swap ? w : h;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.translate(c.width / 2, c.height / 2); g.rotate((rot * Math.PI) / 180);
  g.drawImage(src, cx, cy, cw, ch, -w / 2, -h / 2, w, h);
  void sw; void sh;
  return c;
}

export type ReadResult = { tracking: string | null; raw: string[] };

async function tryOn(det: Det, c: HTMLCanvasElement, raws: string[]): Promise<string | null> {
  try {
    const found = await det.detect(c);
    for (const f of found) {
      if (!raws.includes(f.rawValue)) raws.push(f.rawValue);
      const t = pickTracking(f.rawValue);
      if (t) return t;
    }
  } catch { /* lewati */ }
  return null;
}

/** Satu percobaan cepat untuk frame kamera. step berganti tiap frame: penuh, tengah diperbesar, tengah diputar. */
export async function readFrame(v: HTMLVideoElement, step: number): Promise<ReadResult> {
  const det = await getDetector();
  const W = v.videoWidth, H = v.videoHeight, raws: string[] = [];
  if (!W || !H) return { tracking: null, raw: raws };
  const mode = step % 3;
  let c: HTMLCanvasElement;
  if (mode === 0) c = draw(v, W, H, [0, 0, W, H], Math.min(1, 1600 / Math.max(W, H)), 0);
  else if (mode === 1) { const cw = W * 0.9, ch = H * 0.45; c = draw(v, W, H, [(W - cw) / 2, (H - ch) / 2, cw, ch], Math.min(2, 1800 / cw), 0); }
  else { const cw = W * 0.45, ch = H * 0.9; c = draw(v, W, H, [(W - cw) / 2, (H - ch) / 2, cw, ch], Math.min(2, 1800 / ch), 90); }
  return { tracking: await tryOn(det, c, raws), raw: raws };
}

/** Baca barcode dari file gambar (screenshot, foto dari WhatsApp). Mencoba beberapa skala dan putaran. */
export async function readImageFile(file: File): Promise<ReadResult> {
  const det = await getDetector();
  const bmp = await createImageBitmap(file);
  const W = bmp.width, H = bmp.height, raws: string[] = [];
  const base = Math.min(1, 2000 / Math.max(W, H));
  const scales = [base, base * 1.6, base * 0.6].filter((s, i, a) => s > 0.1 && s <= 3 && a.indexOf(s) === i);
  try {
    for (const rot of [0, 90]) {
      for (const s of scales) {
        const t = await tryOn(det, draw(bmp, W, H, [0, 0, W, H], s, rot), raws);
        if (t) return { tracking: t, raw: raws };
      }
    }
    // potongan per sepertiga (barcode kecil di gambar besar)
    for (let i = 0; i < 3; i++) {
      const t = await tryOn(det, draw(bmp, W, H, [0, (H / 3) * i, W, H / 3], Math.min(2.5, 1800 / W), 0), raws);
      if (t) return { tracking: t, raw: raws };
    }
  } finally { bmp.close?.(); }
  return { tracking: null, raw: raws };
}
