import type { ResiStatus, Stage, Box } from './types';

export const STATUS: Record<ResiStatus, { label: string; fg: string; bg: string; desc: string }> = {
  menunggu: { label: 'Menunggu', fg: '#525252', bg: 'rgba(20,20,20,.07)', desc: 'Resi sudah diinput, paket belum tiba di gudang.' },
  diterima: { label: 'Diterima', fg: '#1D4ED8', bg: 'rgba(29,78,216,.11)', desc: 'Paket sudah di-scan di gudang Guangzhou.' },
  bermasalah: { label: 'Bermasalah', fg: '#B91C1C', bg: 'rgba(220,38,38,.1)', desc: 'Rusak, koli kurang, atau data tidak cocok. Admin akan menghubungi.' },
  repacked: { label: 'Sudah repack', fg: '#15803D', bg: 'rgba(21,128,61,.12)', desc: 'Paket sudah digabung, ditimbang, dan diukur.' },
  dikirim: { label: 'Dikirim', fg: '#141414', bg: 'rgba(251,194,45,.5)', desc: 'Dalam perjalanan ke Indonesia.' },
};
export const STAGE: Record<Stage | 'siap', { label: string; fg: string; bg: string }> = {
  siap: { label: 'Siap repack', fg: '#1D4ED8', bg: 'rgba(29,78,216,.11)' },
  proses: { label: 'Sedang dikemas', fg: '#C2410C', bg: 'rgba(244,81,30,.12)' },
  selesai: { label: 'Sudah repack', fg: '#15803D', bg: 'rgba(21,128,61,.12)' },
  dikirim: { label: 'Dikirim', fg: '#141414', bg: 'rgba(251,194,45,.5)' },
};

/** Pembagi berat volume udara. Sesuaikan dengan ketentuan APL. */
export const VOL_DIVISOR = 6000;
/** Resi menunggu lebih dari ini (hari) ditandai lama belum tiba. */
export const LATE_DAYS = 7;
export const ADMIN_WA = (import.meta.env.VITE_ADMIN_WA as string | undefined) || '';

export const WAREHOUSE = {
  name: '王师傅',
  phone: '13018713950',
  region: '广东省 广州市 白云区 龙归街道',
  street: '南岭西路伽蓝工业园东侧约30米 - 运峰国际物流',
};
export const fullAddress = (marking: string) =>
  `收件人: ${WAREHOUSE.name}\n电话: ${WAREHOUSE.phone}\n地址: 广东省广州市白云区龙归街道${WAREHOUSE.street}${marking}`;

const nf = (d: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
export const num = (n: number, d = 0) => nf(d).format(n);

export function dt(iso: string | null | undefined, withTime = true) {
  if (!iso) return '—';
  const d = new Date(iso);
  const date = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  if (!withTime) return date;
  const time = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Hari ini ' + time;
  const y = new Date(today); y.setDate(today.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Kemarin ' + time;
  return date + ' ' + time;
}
export const time = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
export const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));

export function boxTotals(boxes: Pick<Box, 'length_cm' | 'width_cm' | 'height_cm' | 'weight_kg'>[]) {
  const kg = boxes.reduce((a, b) => a + Number(b.weight_kg), 0);
  const cbm = boxes.reduce((a, b) => a + (Number(b.length_cm) * Number(b.width_cm) * Number(b.height_cm)) / 1e6, 0);
  const vol = boxes.reduce((a, b) => a + (Number(b.length_cm) * Number(b.width_cm) * Number(b.height_cm)) / VOL_DIVISOR, 0);
  return { n: boxes.length, kg, cbm, vol, kgT: num(kg, 1) + ' kg', cbmT: num(cbm, 3) + ' CBM', volT: num(vol, 1) + ' kg' };
}

/** Nomor HP Indonesia → format 62xxxxxxxxxx */
export function normPhone(p: string) {
  let d = p.replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d;
}
export const phoneToEmail = (p: string) => `${normPhone(p)}@hp.aplcargo.asia`;
export const prettyPhone = (p: string | null) => {
  if (!p) return '—';
  const d = normPhone(p);
  return d.startsWith('62') ? '+62 ' + d.slice(2).replace(/(\d{3})(\d{4})(\d+)/, '$1-$2-$3') : p;
};
export const waLink = (phone: string, text = '') => `https://wa.me/${normPhone(phone)}${text ? '?text=' + encodeURIComponent(text) : ''}`;
/** Aturan konsolidasi marketplace: per trip (satu kiriman) */
export const FREE_RESI = 10;
export const MAX_RESI = 25;
export const RESI_FEE_RMB = 10;
export const extraResi = (n: number) => Math.max(0, n - FREE_RESI);
export const MARKING_RE = /^APL\/[A-Z]{3,6}$/;
/** Ketikan marking: selalu diawali APL/, hanya huruf, maksimal 6. */
export const cleanMarking = (v: string) => 'APL/' + v.toUpperCase().replace(/^APL\/?/, '').replace(/[^A-Z]/g, '').slice(0, 6);
export const normTracking = (s: string) => s.toUpperCase().replace(/\s/g, '');
export const TRACKING_RE = /^[A-Z0-9-]{6,30}$/;

export async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); return true; } catch {
    const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  }
}

/** Keterangan singkat resi: nama barang (kalau ada), ekspedisi, koli. */
export const resiMeta = (r: { item_name?: string | null; courier?: string | null; koli?: number | null; koli_in?: number | null; status?: string }) =>
  [r.item_name, r.courier, koliText(r)].filter(Boolean).join(' · ');
/** Resi diterima tapi belum semua koli (kardus) tiba. */
export const isPartial = (r: { status?: string; koli?: number | null; koli_in?: number | null }) =>
  r.status === 'diterima' && (r.koli_in ?? 0) < (r.koli || 1);
/** "3 koli" sebelum tiba, "2/3 koli" kalau sebagian, "3 koli" kalau lengkap. */
export const koliText = (r: { status?: string; koli?: number | null; koli_in?: number | null }) =>
  isPartial(r) ? `${r.koli_in ?? 0}/${r.koli || 1} koli` : `${r.koli || 1} koli`;
export const PARTIAL = { label: 'Diterima sebagian', fg: '#C2410C', bg: 'rgba(244,81,30,.12)', desc: 'Sebagian koli sudah tiba di gudang. Repack menunggu semua koli lengkap.' };

/** Alamat file di folder public, mengikuti base path (/konsolidasi/). */
export const asset = (p: string) => import.meta.env.BASE_URL + p.replace(/^\//, '');
/** Alamat lengkap halaman aplikasi, mis. appUrl('masuk'). */
export const appUrl = (p = '') => location.origin + import.meta.env.BASE_URL + p.replace(/^\//, '');
