/** Pengenalan nomor resi: dipakai scan admin (OCR) dan input resi customer. */
export type Cand = { no: string; note: string; warn: boolean; on: boolean };

/** Tebak ekspedisi dari awalan nomor resi. Nomor yang hanya angka tidak ditebak. */
export function guessCourier(no: string): string {
  if (/^SF\d{12,15}$/.test(no)) return 'SF Express';
  if (/^YT\d{13}$/.test(no)) return 'YTO Express';
  if (/^JT\d{13}$/.test(no)) return 'J&T Express';
  if (/^(JD|JDV)[A-Z0-9]{10,16}$/.test(no)) return 'JD Logistics';
  return '';
}

/** Ambil kandidat nomor resi dari teks hasil OCR. */
export function extractCandidates(text: string): Cand[] {
  const seen = new Set<string>();
  const out: Cand[] = [];
  const tokens = text.toUpperCase().replace(/[OoIl|]/g, (c) => ({ O: '0', o: '0', I: '1', l: '1', '|': '1' } as Record<string, string>)[c] ?? c)
    .split(/[^A-Z0-9]+/);
  for (const t of tokens) {
    if (!/^[A-Z]{0,4}\d{9,20}$/.test(t) || seen.has(t)) continue;
    seen.add(t);
    const orderLike = /^\d{16,20}$/.test(t);
    const c = guessCourier(t);
    out.push({ no: t, note: orderLike ? 'Kemungkinan nomor pesanan (订单号), bukan resi' : c || 'Nomor resi', warn: orderLike, on: !orderLike });
  }
  return out;
}

