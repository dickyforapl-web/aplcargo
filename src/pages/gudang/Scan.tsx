import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { errText, supabase } from '../../lib/supabase';
import { TRACKING_RE, asset, dt, normTracking } from '../../lib/format';
import { Icon, KoliEditor, Shell, Spinner, type NavItem } from '../../components/ui';
import { extractCandidates } from '../../lib/tracking';
import { readFrame, readImageFile } from '../../lib/barcode';

type Similar = { resi_id: number; tracking_no: string; marking_code: string; customer: string | null; item: string | null; score: number };
type Res = { result: 'ok' | 'dup' | 'unk'; scan_id: number; resi_id?: number; tracking_no: string; marking?: string | null; customer?: string; item?: string | null; koli?: number; koli_in?: number; can_add?: boolean; added?: boolean; received?: number; total?: number; first_at?: string; unknown?: boolean };

function beep(ok: boolean) {
  try {
    const a = new AudioContext(); const o = a.createOscillator(); const g = a.createGain();
    o.frequency.value = ok ? 880 : 220; g.gain.value = 0.15; o.connect(g); g.connect(a.destination);
    o.start(); o.stop(a.currentTime + (ok ? 0.12 : 0.3)); setTimeout(() => a.close(), 500);
  } catch { /* tanpa suara */ }
  navigator.vibrate?.(ok ? 60 : [80, 60, 80]);
}

export default function Scan({ nav, unknownPath }: { nav: NavItem[]; unknownPath: string }) {
  const go = useNavigate();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const last = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const busyRef = useRef(false);
  const [cam, setCam] = useState<'start' | 'on' | 'off' | 'error'>('start');
  const [camErr, setCamErr] = useState('');
  const [torch, setTorch] = useState(false);
  const [res, setRes] = useState<Res | null>(null);
  const [err, setErr] = useState('');
  const [manual, setManual] = useState(false);
  const [typed, setTyped] = useState('');
  const [count, setCount] = useState(0);
  const [ocr, setOcr] = useState<string[] | null>(null);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [zoomCap, setZoomCap] = useState<{ min: number; max: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rawHint, setRawHint] = useState<string | null>(null);
  const [imgBusy, setImgBusy] = useState(false);
  const [similar, setSimilar] = useState<Similar[] | null>(null);

  const loadCount = useCallback(async () => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const { count: c } = await supabase.from('scan_events').select('id', { count: 'exact', head: true }).gte('scanned_at', start.toISOString()).is('cancelled_at', null).neq('result', 'dup');
    setCount(c || 0);
  }, []);
  useEffect(() => { loadCount(); }, [loadCount]);

  const submit = useCallback(async (raw: string) => {
    const code = normTracking(raw);
    if (!TRACKING_RE.test(code) || busyRef.current) return;
    const now = Date.now();
    if (code === last.current.code && now - last.current.at < 4000) return; // kamera membaca label yang sama berulang
    last.current = { code, at: now };
    busyRef.current = true; setErr('');
    const { data, error } = await supabase.rpc('scan_package', { p_tracking: code });
    busyRef.current = false;
    if (error) { setErr(errText(error)); beep(false); return; }
    const r = data as Res; setRes(r); beep(r.result === 'ok'); loadCount();
    setSimilar(null);
    if (r.result === 'unk') {
      const s = await supabase.rpc('similar_resi', { p_no: r.tracking_no });
      setSimilar(s.error ? [] : (s.data as Similar[]));
    }
  }, [loadCount]);

  // kamera + pembaca barcode
  useEffect(() => {
    let stop = false; let timer = 0;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (stop) { s.getTracks().forEach((t) => t.stop()); return; }
        stream.current = s;
        const track = s.getVideoTracks()[0];
        try { await track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }); } catch { /* tidak didukung */ }
        const caps = (track.getCapabilities?.() || {}) as { zoom?: { min: number; max: number } };
        if (caps.zoom && caps.zoom.max > 1) setZoomCap({ min: caps.zoom.min, max: caps.zoom.max });
        if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => {}); }
        setCam('on');
        let step = 0;
        const tick = async () => {
          if (stop) return;
          const v = video.current;
          if (v && v.readyState >= 2 && !busyRef.current) {
            try {
              const r = await readFrame(v, step++);
              if (r.tracking) { setRawHint(null); await submit(r.tracking); }
              else if (r.raw.length) setRawHint(r.raw[0]);
            } catch { /* frame dilewati */ }
          }
          timer = window.setTimeout(tick, 150);
        };
        tick();
      } catch (e) {
        setCam('error');
        setCamErr((e as Error).name === 'NotAllowedError' ? 'Izin kamera ditolak. Izinkan kamera di pengaturan browser, atau ketik nomor resi.' : 'Kamera tidak bisa dibuka. Ketik nomor resi.');
      }
    })();
    return () => { stop = true; clearTimeout(timer); stream.current?.getTracks().forEach((t) => t.stop()); };
  }, [submit]);

  async function toggleTorch() {
    const t = stream.current?.getVideoTracks()[0];
    try { await t?.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }); setTorch(!torch); }
    catch { setErr('Senter tidak didukung di perangkat ini.'); }
  }
  async function setZoomTo(z: number) {
    const t = stream.current?.getVideoTracks()[0];
    try { await t?.applyConstraints({ advanced: [{ zoom: z } as MediaTrackConstraintSet] }); setZoom(z); } catch { setErr('Zoom tidak didukung di perangkat ini.'); }
  }
  async function readImage(file: File) {
    setImgBusy(true); setErr(''); setRawHint(null);
    try {
      const r = await readImageFile(file);
      if (r.tracking) { last.current = { code: '', at: 0 }; await submit(r.tracking); }
      else if (r.raw.length) setRawHint(r.raw[0]);
      else setErr('Barcode tidak terbaca dari gambar. Pastikan barcode utuh dan tidak buram, atau pakai Baca teks / Ketik.');
    } catch (e) { setErr(errText(e)); }
    setImgBusy(false);
  }
  async function readText() {
    const v = video.current; if (!v || cam !== 'on') return;
    setOcrBusy(true);
    try {
      const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
      c.getContext('2d')!.drawImage(v, 0, 0);
      const { createWorker } = await import('tesseract.js');
      const w = await createWorker('eng'); const { data } = await w.recognize(c); await w.terminate();
      setOcr(extractCandidates(data.text).filter((x) => !x.warn).map((x) => x.no));
    } catch (e) { setErr(errText(e)); }
    setOcrBusy(false);
  }
  async function addKoli() {
    if (!res?.resi_id) return;
    setErr('');
    const { data, error } = await supabase.rpc('add_koli', { p_resi_id: res.resi_id });
    if (error) { setErr(errText(error)); beep(false); return; }
    setRes(data as Res); beep(true); loadCount();
  }
  async function saveKoli(kin: number, tot: number) {
    if (!res?.resi_id) return false;
    setErr('');
    const a = await supabase.rpc('set_koli_in', { p_resi_id: res.resi_id, p_in: kin });
    if (a.error) { setErr(errText(a.error)); return false; }
    const b = await supabase.rpc('set_koli', { p_resi_id: res.resi_id, p_total: tot });
    if (b.error) { setErr(errText(b.error)); return false; }
    setRes((r) => r && { ...r, ...(a.data as Partial<Res>), koli: tot }); loadCount();
    return true;
  }
  // pilih saran resi yang mirip: batalkan scan tak dikenal, lalu scan resi yang benar
  async function pickSimilar(no: string) {
    if (!res) return;
    await supabase.rpc('cancel_scan', { p_scan_id: res.scan_id });
    setRes(null); setSimilar(null); last.current = { code: '', at: 0 };
    await submit(no);
  }
  async function cancel() {
    if (!res) return;
    const { error } = await supabase.rpc('cancel_scan', { p_scan_id: res.scan_id });
    if (error) return setErr(errText(error));
    setRes(null); last.current = { code: '', at: 0 }; loadCount();
  }

  const kIn = res?.koli_in ?? 0, kTot = res?.koli ?? 1;
  const look = res?.result === 'ok'
    ? (kIn < kTot ? { t: res.added ? `Koli ke-${kIn} diterima` : 'Diterima sebagian', i: '✓', c: '#C2410C' } : { t: res.added ? `Koli ke-${kIn} diterima, lengkap` : 'Diterima', i: '✓', c: '#15803D' })
    : res?.result === 'dup' ? { t: res.can_add ? 'Resi ini sudah di-scan' : 'Sudah di-scan', i: '!', c: '#A16207' } : res ? { t: 'Tidak dikenal', i: '?', c: '#DC2626' } : null;
  const color = look?.c || '#FBC22D';

  return (
    <Shell nav={nav} dark>
      <div className="scanner">
        <div className="wrapc">
          <header className="glass-dark between" style={{ margin: '10px 10px 0', borderRadius: 22, padding: '10px 12px' }}>
            <div className="row"><img src={asset('logo-dark.png')} alt="APL Trading and Logistics" style={{ height: 34 }} /><span className="stack" style={{ gap: 0 }}><h1 style={{ fontSize: 16 }}>Scan paket masuk</h1><span className="small" style={{ color: '#A3A3A3' }}>Gudang Guangzhou</span></span></div>
            <span className="head" style={{ fontSize: 14, fontWeight: 800, background: 'rgba(255,255,255,.1)', padding: '7px 12px', borderRadius: 999 }}>{count} hari ini</span>
          </header>
          <div className="cam">
            <video ref={video} playsInline muted />
            {[['left', 'top'], ['right', 'top'], ['left', 'bottom'], ['right', 'bottom']].map(([x, y]) => (
              <span key={x + y} className="corner" style={{ [x]: 16, [y]: 16, borderColor: color, [`border${x === 'left' ? 'Left' : 'Right'}Width`]: 3, [`border${y === 'top' ? 'Top' : 'Bottom'}Width`]: 3, borderRadius: 10 } as React.CSSProperties} />
            ))}
            {cam === 'on' && <span className="scanline" style={{ background: color, boxShadow: '0 0 16px ' + color }} />}
            {cam === 'start' && <div className="msg"><Spinner /></div>}
            {cam === 'error' && <div className="msg">{camErr}</div>}
          </div>
          <div className="grid3" style={{ padding: '12px 16px', gap: 8, gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
            <button className="glass-dark press" style={{ height: 60, borderRadius: 16, fontSize: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, opacity: cam === 'on' ? 1 : .4 }} onClick={toggleTorch} disabled={cam !== 'on'} aria-pressed={torch}><Icon name="bolt" size={20} />{torch ? 'Senter nyala' : 'Senter'}</button>
            <button className="glass-dark press" style={{ height: 60, borderRadius: 16, fontSize: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, opacity: cam === 'on' ? 1 : .4 }} onClick={readText} disabled={cam !== 'on' || ocrBusy}>{ocrBusy ? <Spinner /> : <Icon name="text" size={20} />}Baca teks</button>
            <label className="glass-dark press" style={{ height: 60, borderRadius: 16, fontSize: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, cursor: 'pointer' }}>{imgBusy ? <Spinner /> : <Icon name="image" size={20} />}Gambar
              <input type="file" accept="image/*" className="hide" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) readImage(f); }} /></label>
            <button className="glass-dark press" style={{ height: 60, borderRadius: 16, fontSize: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }} onClick={() => setManual(!manual)}><Icon name="key" size={20} />Ketik</button>
          </div>
          {zoomCap && cam === 'on' && (
            <div className="row" style={{ margin: '0 16px 8px', gap: 6 }}>
              <span className="small" style={{ color: '#A3A3A3' }}>Zoom</span>
              {[1, 2, 3].filter((z) => z >= zoomCap.min && z <= zoomCap.max).map((z) => (
                <button key={z} className="btn btn-sm press" onClick={() => setZoomTo(z)} style={{ height: 32, borderRadius: 999, background: zoom === z ? 'var(--yellow)' : 'rgba(255,255,255,.1)', color: zoom === z ? 'var(--ink)' : '#fff', borderColor: 'rgba(255,255,255,.2)' }}>{z}×</button>
              ))}
            </div>
          )}
          {rawHint && !res && (
            <div className="glass-dark card" style={{ margin: '0 16px 8px', fontSize: 13 }}>
              Terbaca: <b style={{ wordBreak: 'break-all' }}>{rawHint.slice(0, 80)}</b><br /><span className="small" style={{ color: '#A3A3A3' }}>Isi barcode ini bukan nomor resi. Coba barcode lain di label, atau ketik nomornya.</span>
            </div>
          )}
          {err && <div className="note-red" style={{ margin: '0 16px', color: '#fff', background: 'rgba(220,38,38,.25)' }}>{err}</div>}
          {ocr && (
            <div className="glass-dark card" style={{ margin: '8px 16px 0' }}>
              <div className="between" style={{ marginBottom: 8 }}><span className="sm b">{ocr.length ? 'Pilih nomor resi' : 'Tidak ada nomor terbaca'}</span><button className="btn-link" style={{ color: '#fff' }} onClick={() => setOcr(null)}>Tutup</button></div>
              <div className="row wrap">{ocr.map((n) => <button key={n} className="btn btn-sm press head" onClick={() => { setOcr(null); last.current = { code: '', at: 0 }; submit(n); }}>{n}</button>)}</div>
            </div>
          )}
          {manual && (
            <form className="row" style={{ margin: '8px 16px 0' }} onSubmit={(e) => { e.preventDefault(); last.current = { code: '', at: 0 }; submit(typed); setTyped(''); }}>
              <input className="input head" autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Nomor resi" autoCapitalize="characters" style={{ fontWeight: 700 }} aria-label="Nomor resi" />
              <button className="btn btn-primary press" disabled={!TRACKING_RE.test(normTracking(typed))}>Cek</button>
            </form>
          )}
          {res && look ? (
            <div className="result up" key={res.scan_id}>
              <div className="row" style={{ gap: 12 }}>
                <span style={{ width: 42, height: 42, flexShrink: 0, borderRadius: 21, background: look.c, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 18 }}>{look.i}</span>
                <span className="stack" style={{ gap: 2, minWidth: 0 }}><span style={{ fontSize: 17, fontWeight: 700, color: look.c }}>{look.t}</span>
                  <span className="small muted" style={{ wordBreak: 'break-all' }}>{res.tracking_no}{res.result === 'dup' && res.first_at ? ' · scan terakhir ' + dt(res.first_at) : res.unknown ? ' · sudah tercatat tak dikenal' : res.result === 'unk' ? ' · belum diinput customer' : ''}</span></span>
              </div>
              {res.resi_id && res.result !== 'unk' && (
                <div className="stack" style={{ background: kIn < kTot ? 'rgba(244,81,30,.1)' : 'rgba(20,20,20,.05)', borderRadius: 14, padding: '10px 14px', gap: 10 }}>
                  <span className="stack" style={{ gap: 0 }}><span className="head" style={{ fontSize: 22, fontWeight: 800, color: kIn < kTot ? '#C2410C' : 'var(--ink)' }}>{kIn}/{kTot} koli</span><span className="small muted">{kIn < kTot ? `Kurang ${kTot - kIn} koli` : 'Koli lengkap'}</span></span>
                  {res.can_add && <KoliEditor koliIn={kIn} koli={kTot} onSave={saveKoli} />}
                </div>
              )}
              {res.marking ? (
                <div className="between" style={{ background: 'rgba(20,20,20,.05)', borderRadius: 14, padding: '12px 14px' }}>
                  <span className="stack" style={{ gap: 2 }}><span className="head" style={{ fontSize: 24, fontWeight: 800 }}>{res.marking}</span><span className="sm muted">{res.customer}{res.item ? ' · ' + res.item : ''}</span></span>
                  <span className="stack" style={{ gap: 2, alignItems: 'flex-end' }}><span className="head" style={{ fontSize: 20, fontWeight: 800 }}>{res.received}/{res.total}</span><span className="small muted">resi diterima</span></span>
                </div>
              ) : (
                <div className="stack" style={{ gap: 8 }}>
                  {res.result === 'unk' && similar === null && <div className="small muted">Mencari resi yang mirip…</div>}
                  {res.result === 'unk' && similar && similar.length > 0 && <div className="stack" style={{ gap: 6 }}>
                    <span className="sm b">Mungkin maksudnya:</span>
                    {similar.map((x) => (
                      <button key={x.resi_id} type="button" className="press" onClick={() => pickSimilar(x.tracking_no)}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, textAlign: 'left', padding: '10px 12px', borderRadius: 14, border: '1px solid rgba(20,20,20,.1)', background: 'rgba(255,255,255,.85)' }}>
                        <span className="stack" style={{ gap: 1, minWidth: 0 }}>
                          <span className="head" style={{ fontWeight: 800, fontSize: 16, wordBreak: 'break-all' }}><Diff a={res.tracking_no} b={x.tracking_no} /></span>
                          <span className="small muted">{x.marking_code}{x.customer ? ' · ' + x.customer : ''}{x.item ? ' · ' + x.item : ''}</span>
                        </span>
                        <span className="btn btn-sm btn-primary" style={{ flexShrink: 0, pointerEvents: 'none' }}>Pakai</span>
                      </button>
                    ))}
                  </div>}
                  <div style={{ background: 'rgba(20,20,20,.05)', borderRadius: 14, padding: '12px 14px' }} className="sm">{res.unknown ? 'Paket ini sudah ada di daftar tak dikenal.' : similar && similar.length ? 'Kalau bukan salah satu di atas, catat sebagai paket tak dikenal: rak simpan dan marking yang tertulis di kardus.' : 'Tidak ada resi yang mirip. Catat sebagai paket tak dikenal: rak simpan dan marking yang tertulis di kardus.'}</div>
                </div>
              )}
              <div className="grid2" style={{ gap: 10 }}>
                {res.result === 'ok' && <button className="btn press" onClick={cancel}>Batalkan scan</button>}
                {res.result === 'dup' && res.can_add && <button className="btn btn-primary press" onClick={addKoli} style={{ gridColumn: '1 / -1' }}>Tambah koli ke-{kIn + 1}</button>}
                {res.result === 'dup' && <button className="btn press" onClick={() => { setRes(null); last.current = { code: '', at: 0 }; }} style={res.can_add ? { gridColumn: '1 / -1' } : undefined}>{res.can_add ? 'Bukan koli baru, scan ulang saja' : 'Tutup'}</button>}
                {res.result === 'unk' && <button className="btn btn-primary press" onClick={() => go(unknownPath + '?no=' + res.tracking_no)}>Catat paket</button>}
                {!(res.result === 'dup' && res.can_add) && <button className="btn btn-dark press" onClick={() => { setRes(null); setSimilar(null); last.current = { code: '', at: 0 }; }}>Scan berikutnya</button>}
              </div>
            </div>
          ) : (
            <div className="result" style={{ background: 'rgba(255,255,255,.08)', color: '#D4D4D4' }}>
              <span className="sm">Arahkan kamera ke barcode label paket, sekitar 15–20 cm. Barcode dari WhatsApp: simpan gambarnya lalu tekan Gambar. Kalau barcode rusak, pakai Baca teks atau Ketik.</span>
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}

// tandai karakter yang beda dari hasil scan (dicocokkan dari belakang)
function Diff({ a, b }: { a: string; b: string }) {
  const A = a.toUpperCase(), B = b.toUpperCase(), off = A.length - B.length;
  return <>{[...b].map((ch, i) => { const j = i + off; const same = j >= 0 && j < A.length && A[j] === B[i]; return <span key={i} style={same ? undefined : { color: '#C2410C', textDecoration: 'underline' }}>{ch}</span>; })}</>;
}
