import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { errText, supabase } from '../../lib/supabase';
import { TRACKING_RE, normTracking } from '../../lib/format';
import { Icon, Spinner, useToast } from '../../components/ui';
import { CustShell } from './Home';
import { useAuth } from '../../lib/auth';
import { PendingMarking } from '../../components/PendingMarking';

type Cand = { no: string; note: string; warn: boolean; on: boolean };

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

export default function AddResi() {
  const { markingApproved } = useAuth();
  const nav = useNavigate();
  const say = useToast();
  const [tab, setTab] = useState<'manual' | 'foto'>('manual');
  const [text, setText] = useState('');
  const [cands, setCands] = useState<Cand[]>([]);
  const [ocr, setOcr] = useState<'idle' | 'run' | 'done'>('idle');
  const [progress, setProgress] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [d, setD] = useState({ item_name: '', marketplace: 'Taobao', koli: 1 });
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<string[]>([]);

  const manual = [...new Set(text.split(/[\s,;]+/).map(normTracking).filter(Boolean))];
  const bad = manual.filter((x) => !TRACKING_RE.test(x));
  const list = tab === 'manual' ? manual.filter((x) => TRACKING_RE.test(x)) : cands.filter((c) => c.on).map((c) => c.no);

  async function readImage(file: File) {
    setOcr('run'); setProgress(0); setCands([]);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(file));
    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng', 1, { logger: (m: { status: string; progress: number }) => m.status === 'recognizing text' && setProgress(Math.round(m.progress * 100)) });
      const { data } = await worker.recognize(file);
      await worker.terminate();
      setCands(extractCandidates(data.text));
    } catch (e) { say('Gagal membaca gambar: ' + errText(e)); }
    setOcr('done');
  }

  async function save() {
    if (!list.length) return;
    setBusy(true); setErrs([]);
    const fails: string[] = []; let ok = 0;
    for (const no of list) {
      const { error } = await supabase.from('resi').insert({ tracking_no: no, item_name: d.item_name || null, marketplace: d.marketplace, koli: Number(d.koli) || 1, courier: guessCourier(no) || null } as never);
      if (error) fails.push(no + ': ' + errText(error)); else ok++;
    }
    setBusy(false);
    if (fails.length) { setErrs(fails); if (ok) say(ok + ' resi tersimpan'); return; }
    say(ok + ' resi tersimpan');
    nav('/resi');
  }

  if (!markingApproved) return <CustShell><h1 className="page-title rise">Tambah resi</h1><PendingMarking /></CustShell>;
  return (
    <CustShell>
      <h1 className="page-title rise">Tambah resi</h1>
      <div className="seg glass" role="tablist">
        <button role="tab" aria-selected={tab === 'manual'} className={tab === 'manual' ? 'active' : ''} onClick={() => setTab('manual')}>Ketik manual</button>
        <button role="tab" aria-selected={tab === 'foto'} className={tab === 'foto' ? 'active' : ''} onClick={() => setTab('foto')}>Dari foto</button>
      </div>
      <div className="split">
        <div className="main stack">
          {tab === 'manual' ? (
            <label className="glass card field rise">Nomor resi, satu per baris
              <textarea className="input head" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={'SF1402955512037\n75391200348812'} style={{ fontWeight: 600, fontSize: 16 }} autoCapitalize="characters" spellCheck={false} />
              <span className="hint" style={{ color: bad.length ? 'var(--red)' : manual.length ? 'var(--green)' : undefined }}>
                {bad.length ? `${bad.length} nomor formatnya tidak dikenali: ${bad.slice(0, 3).join(', ')}` : manual.length ? `${manual.length} nomor valid` : 'Tempel beberapa nomor sekaligus, dipisah baris baru atau spasi.'}
              </span>
            </label>
          ) : (
            <div className="stack rise">
              <label className="glass card row press" style={{ cursor: 'pointer' }}>
                {preview ? <img src={preview} alt="" style={{ width: 52, height: 66, objectFit: 'cover', borderRadius: 10 }} /> : <span style={{ width: 52, height: 66, borderRadius: 10, background: 'rgba(20,20,20,.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="image" color="#525252" /></span>}
                <span className="stack grow" style={{ gap: 3 }}>
                  <span className="b" style={{ fontSize: 14 }}>{preview ? 'Ganti screenshot' : 'Pilih screenshot pesanan'}</span>
                  <span className="small muted">Gambar dibaca di perangkat ini dan tidak diunggah ke server.</span>
                </span>
                <input type="file" accept="image/*" className="hide" onChange={(e) => e.target.files?.[0] && readImage(e.target.files[0])} />
              </label>
              {ocr === 'run' && <div className="glass card row"><Spinner /><span className="sm">Membaca nomor… {progress}%</span></div>}
              {ocr === 'done' && (
                <>
                  <div className="between"><h2 style={{ fontSize: 15 }}>{cands.length} nomor ditemukan</h2><span className="small muted">Centang yang benar</span></div>
                  {cands.map((c, i) => (
                    <label key={c.no} className="glass item" style={{ outline: c.on ? '2px solid var(--ink)' : 'none', cursor: 'pointer' }}>
                      <input type="checkbox" checked={c.on} onChange={() => setCands(cands.map((x, k) => k === i ? { ...x, on: !x.on } : x))} style={{ width: 22, height: 22, accentColor: '#141414' }} />
                      <span className="grow stack" style={{ gap: 2 }}><span className="no" style={{ fontSize: 16 }}>{c.no}</span><span className="small" style={{ color: c.warn ? '#B45309' : 'var(--muted)' }}>{c.note}</span></span>
                    </label>
                  ))}
                  {cands.length === 0 && <div className="note-yellow">Tidak ada nomor yang terbaca. Pastikan nomor tidak terpotong, atau ketik manual.</div>}
                </>
              )}
            </div>
          )}
        </div>
        <div className="side stack">
          <div className="glass card stack">
            <span className="sm b">Detail (opsional, berlaku untuk semua resi di atas)</span>
            <label className="field" style={{ fontWeight: 400 }}>Nama barang<input className="input" value={d.item_name} onChange={(e) => setD({ ...d, item_name: e.target.value })} placeholder="Contoh: perlengkapan dapur" /></label>
            <div className="grid2">
              <label className="field" style={{ fontWeight: 400 }}>Marketplace<select className="input" value={d.marketplace} onChange={(e) => setD({ ...d, marketplace: e.target.value })}>{['Taobao', '1688', 'Alibaba', 'Pinduoduo', 'Lainnya'].map((m) => <option key={m}>{m}</option>)}</select></label>
              <label className="field" style={{ fontWeight: 400 }}>Jumlah koli<input className="input" type="number" min={1} max={99} value={d.koli} onChange={(e) => setD({ ...d, koli: Number(e.target.value) })} /></label>
            </div>
          </div>
          {errs.length > 0 && <div className="note-red">{errs.map((e) => <div key={e}>{e}</div>)}</div>}
          <button className="btn btn-primary btn-block press" disabled={!list.length || busy} onClick={save}>{busy ? 'Menyimpan…' : list.length ? `Simpan ${list.length} resi` : 'Isi minimal 1 resi'}</button>
        </div>
      </div>
    </CustShell>
  );
}
