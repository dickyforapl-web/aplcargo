import { useCallback, useEffect, useState } from 'react';
import { errText, supabase } from '../lib/supabase';
import { Icon, Spinner, useLive, useToast } from './ui';

export const MAX_PHOTOS = 5;
const MAX_SIDE = 1024; // px, sisi terpanjang
const QUALITY = 0.6; // JPEG

/** Kecilkan foto di perangkat sebelum diunggah: maks 1024 px, JPEG kualitas 0,6 (±100–150 KB). */
export async function compressImage(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  return await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Gagal memproses foto'))), 'image/jpeg', QUALITY));
}

type Photo = { id: number; path: string; url: string };

export function usePhotos(shipmentId: number | null | undefined) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!shipmentId) { setPhotos([]); setLoading(false); return; }
    const { data } = await supabase.from('shipment_photos').select('id, path').eq('shipment_id', shipmentId).order('created_at');
    const rows = (data || []) as { id: number; path: string }[];
    if (!rows.length) { setPhotos([]); setLoading(false); return; }
    const { data: signed } = await supabase.storage.from('repack-photos').createSignedUrls(rows.map((r) => r.path), 3600);
    setPhotos(rows.map((r, i) => ({ ...r, url: signed?.[i]?.signedUrl || '' })).filter((p) => p.url));
    setLoading(false);
  }, [shipmentId]);
  useEffect(() => { load(); }, [load]);
  useLive(['shipment_photos'], load, shipmentId ? `shipment_id=eq.${shipmentId}` : undefined);
  return { photos, loading, reload: load };
}

export function PhotoGrid({ shipmentId, editable, title = 'Foto hasil repack' }: { shipmentId: number; editable?: boolean; title?: string }) {
  const say = useToast();
  const { photos, loading, reload } = usePhotos(shipmentId);
  const [busy, setBusy] = useState(0);
  const [view, setView] = useState<number | null>(null);
  const left = MAX_PHOTOS - photos.length;

  async function add(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, left);
    if (files.length > left) say(`Maksimal ${MAX_PHOTOS} foto. ${files.length - left} foto tidak diunggah.`);
    setBusy(list.length);
    for (const f of list) {
      try {
        const blob = await compressImage(f);
        const path = `${shipmentId}/${crypto.randomUUID()}.jpg`;
        const up = await supabase.storage.from('repack-photos').upload(path, blob, { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
        const ins = await supabase.from('shipment_photos').insert({ shipment_id: shipmentId, path } as never);
        if (ins.error) { await supabase.storage.from('repack-photos').remove([path]); throw ins.error; }
      } catch (e) { say(errText(e)); }
      setBusy((n) => n - 1);
    }
    reload();
  }
  async function del(p: Photo) {
    const { error } = await supabase.from('shipment_photos').delete().eq('id', p.id);
    if (error) return say(errText(error));
    await supabase.storage.from('repack-photos').remove([p.path]);
    setView(null); reload();
  }

  if (!editable && !loading && photos.length === 0) return null;
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="between"><span className="sm b">{title}</span><span className="small muted">{photos.length}/{MAX_PHOTOS}</span></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gap: 8 }}>
        {photos.map((p, i) => (
          <button key={p.id} className="press" onClick={() => setView(i)} aria-label={`Lihat foto ${i + 1}`}
            style={{ border: 0, padding: 0, borderRadius: 12, overflow: 'hidden', aspectRatio: '1', background: 'rgba(20,20,20,.06)' }}>
            <img src={p.url} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          </button>
        ))}
        {Array.from({ length: busy }).map((_, i) => (
          <span key={'b' + i} style={{ borderRadius: 12, aspectRatio: '1', background: 'rgba(20,20,20,.06)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spinner /></span>
        ))}
        {editable && left > busy && (
          <label className="press" style={{ borderRadius: 12, aspectRatio: '1', border: '1.5px dashed rgba(20,20,20,.25)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, cursor: 'pointer', fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>
            <Icon name="image" size={22} />Foto
            <input type="file" accept="image/*" capture="environment" multiple className="hide" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
          </label>
        )}
      </div>
      {editable && photos.length === 0 && !busy && <span className="small muted">Foto tumpukan kardus dan label marking. Foto dikecilkan otomatis sebelum diunggah, dan langsung tampil di akun customer.</span>}
      {view !== null && photos[view] && (
        <div role="dialog" aria-modal="true" aria-label="Foto" onClick={() => setView(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(10,10,10,.92)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 16, gap: 12 }}>
          <img src={photos[view].url} alt={`Foto ${view + 1}`} style={{ maxWidth: '100%', maxHeight: '78dvh', borderRadius: 12, objectFit: 'contain' }} />
          <div className="row" onClick={(e) => e.stopPropagation()}>
            {view > 0 && <button className="btn btn-sm press" onClick={() => setView(view - 1)}>‹ Sebelumnya</button>}
            <span className="small" style={{ color: '#D4D4D4' }}>{view + 1} / {photos.length}</span>
            {view < photos.length - 1 && <button className="btn btn-sm press" onClick={() => setView(view + 1)}>Berikutnya ›</button>}
            {editable && <button className="btn btn-sm btn-red press" onClick={() => del(photos[view])}>Hapus</button>}
            <button className="btn btn-sm press" onClick={() => setView(null)}>Tutup</button>
          </div>
        </div>
      )}
    </div>
  );
}
