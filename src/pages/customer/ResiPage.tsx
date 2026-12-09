import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { errText, supabase } from '../../lib/supabase';
import { ADMIN_WA, LATE_DAYS, STATUS, copyText, daysSince, dt, waLink } from '../../lib/format';
import type { Resi, ResiStatus, StatusLog } from '../../lib/types';
import { Empty, Icon, Loading, Sheet, StatusPill, Timeline, must, useLive, useLoad, useToast } from '../../components/ui';
import { CustShell } from './Home';
import { useAuth } from '../../lib/auth';

const FILTERS: [ResiStatus | 'all', string][] = [['all', 'Semua'], ['menunggu', 'Menunggu'], ['diterima', 'Diterima'], ['bermasalah', 'Bermasalah'], ['repacked', 'Sudah repack'], ['dikirim', 'Dikirim']];
const late = (r: Resi) => r.status === 'menunggu' && daysSince(r.created_at) > LATE_DAYS;
const sub = (r: Resi) => r.status === 'menunggu'
  ? (late(r) ? `Belum tiba · ${daysSince(r.created_at)} hari` : `Diinput ${dt(r.created_at, false)} · ${daysSince(r.created_at)} hari`)
  : 'Tiba ' + dt(r.received_at);

export default function ResiPage() {
  const [sp, setSp] = useSearchParams();
  const f = (sp.get('f') as ResiStatus | 'all') || 'all';
  const [q, setQ] = useState(sp.get('no') || '');
  const [sel, setSel] = useState<Resi | null>(null);
  const r = useLoad(async () => must(await supabase.from('resi').select('*').order('created_at', { ascending: false })) as Resi[]);
  useLive(['resi'], r.reload);
  const all = r.data || [];

  useEffect(() => { // buka langsung kalau datang dari tautan ?no=
    const no = sp.get('no');
    if (no && all.length) { const x = all.find((a) => a.tracking_no === no); if (x) setSel(x); }
  }, [all.length]);
  useEffect(() => { if (sel) setSel(all.find((a) => a.id === sel.id) || null); }, [r.data]);

  const rows = useMemo(() => all.filter((x) => (f === 'all' || x.status === f) &&
    (!q || x.tracking_no.includes(q.toUpperCase().trim()) || (x.item_name || '').toLowerCase().includes(q.toLowerCase()))), [all, f, q]);
  const lateList = all.filter(late);

  return (
    <CustShell>
      <div className="between rise"><h1 className="page-title">Resi</h1><span className="sm muted">{all.length} resi</span></div>
      <label className="search glass"><Icon name="search" size={18} color="#525252" /><input type="search" placeholder="Cari nomor resi atau barang" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari resi" /></label>
      <div className="chips">{FILTERS.map(([k, l]) => (
        <button key={k} className={'chip glass press' + (f === k ? ' active' : '')} onClick={() => { sp.set('f', k); sp.delete('no'); setSp(sp, { replace: true }); }}>
          {l} {k === 'all' ? all.length : all.filter((x) => x.status === k).length}
        </button>))}
      </div>
      {lateList.length > 0 && (
        <button className="note-warn between press" style={{ textAlign: 'left', fontWeight: 600, color: 'var(--orange-text)' }} onClick={() => setSel(lateList[0])}>
          {lateList.length} resi belum tiba lebih dari {LATE_DAYS} hari<Icon name="chev" size={16} />
        </button>
      )}
      {r.loading ? <Loading /> : (
        <div className="list">
          {rows.map((x) => (
            <button key={x.id} className="item glass lift press" onClick={() => setSel(x)}>
              <span className="stack" style={{ gap: 3, minWidth: 0 }}>
                <span className="no">{x.tracking_no}</span>
                <span className="small muted">{x.item_name || 'Tanpa nama barang'}{x.marketplace ? ' · ' + x.marketplace : ''} · {x.koli} koli</span>
                <span className="small" style={{ color: late(x) ? 'var(--orange-text)' : 'var(--muted)', fontWeight: late(x) ? 700 : 400 }}>{sub(x)}</span>
              </span>
              <StatusPill s={x.status} />
            </button>
          ))}
          {rows.length === 0 && <Empty>{all.length ? 'Tidak ada resi yang cocok.' : 'Belum ada resi. Tekan tombol + untuk menambah.'}</Empty>}
        </div>
      )}
      <Sheet open={!!sel} onClose={() => setSel(null)} label="Detail resi">
        {sel && <ResiDetail r={sel} onClose={() => setSel(null)} />}
      </Sheet>
    </CustShell>
  );
}

function ResiDetail({ r, onClose }: { r: Resi; onClose: () => void }) {
  const say = useToast();
  const { marking } = useAuth();
  const [mode, setMode] = useState<'view' | 'edit' | 'del'>('view');
  const [ed, setEd] = useState({ item_name: r.item_name || '', marketplace: r.marketplace || 'Taobao', koli: r.koli });
  const [busy, setBusy] = useState(false);
  const logs = useLoad(async () => must(await supabase.from('resi_status_log').select('*').eq('resi_id', r.id).order('at')) as StatusLog[], [r.id, r.status]);
  const ship = useLoad(async () => r.shipment_id ? must(await supabase.from('shipments').select('*').eq('id', r.shipment_id).single()) as { stage: string; packed_at: string | null; shipped_at: string | null; route: string | null } : null, [r.shipment_id, r.status]);
  const waiting = useLoad(async () => {
    const { count } = await supabase.from('resi').select('id', { count: 'exact', head: true }).eq('status', 'menunggu').is('shipment_id', null).neq('id', r.id);
    return count || 0;
  }, [r.id]);

  const at = (s: ResiStatus) => logs.data?.filter((l) => l.to_status === s).pop()?.at;
  const done = (s: ResiStatus) => ['menunggu', 'diterima', 'bermasalah', 'repacked', 'dikirim'].indexOf(r.status) >= ['menunggu', 'diterima', 'bermasalah', 'repacked', 'dikirim'].indexOf(s);
  const steps = [
    { t: 'Resi diinput', d: dt(r.created_at), done: true },
    { t: 'Diterima gudang Guangzhou', d: r.received_at ? dt(r.received_at) : 'Belum tiba', done: !!r.received_at },
    { t: 'Siap repack', d: r.shipment_id ? dt(ship.data?.packed_at || null) : waiting.data ? `${waiting.data} resi lain di ${marking} belum tiba` : 'Menunggu gudang', done: !!r.shipment_id },
    { t: 'Sudah repack', d: ship.data?.packed_at ? dt(ship.data.packed_at) : '', done: done('repacked') },
    { t: 'Dikirim ke Indonesia', d: ship.data?.shipped_at ? dt(ship.data.shipped_at) + (ship.data.route ? ' · ' + ship.data.route : '') : '', done: r.status === 'dikirim' },
  ];
  if (at('bermasalah')) steps.splice(2, 0, { t: 'Ditandai bermasalah', d: dt(at('bermasalah')), done: true });

  async function save() {
    setBusy(true);
    try {
      must(await supabase.from('resi').update({ item_name: ed.item_name || null, marketplace: ed.marketplace, koli: Number(ed.koli) || 1 }).eq('id', r.id).select().single());
      say('Detail resi tersimpan'); setMode('view');
    } catch (e) { say(errText(e)); } finally { setBusy(false); }
  }
  async function del() {
    setBusy(true);
    try { must(await supabase.from('resi').delete().eq('id', r.id).select()); say('Resi ' + r.tracking_no + ' dihapus'); onClose(); }
    catch (e) { say(errText(e)); } finally { setBusy(false); }
  }

  return (
    <>
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <span className="stack" style={{ gap: 4, minWidth: 0 }}><span className="no" style={{ fontSize: 20, fontWeight: 800 }}>{r.tracking_no}</span><span className="sm muted">{r.item_name || 'Tanpa nama barang'}</span></span>
        <button className="btn btn-sm press" style={{ borderRadius: 999 }} onClick={async () => { await copyText(r.tracking_no); say('Nomor resi tersalin'); }}>Salin</button>
      </div>
      <StatusPill s={r.status} />
      <div className="kv">
        <div><span>Marketplace</span><span>{r.marketplace || '—'}</span></div>
        <div><span>Ekspedisi China</span><span>{r.courier || '—'}</span></div>
        <div><span>Jumlah koli</span><span>{r.koli}</span></div>
        <div><span>Marking</span><span>{r.marking_code}</span></div>
      </div>
      {late(r) && <div className="note-warn"><b style={{ color: 'var(--orange-text)' }}>Belum tiba setelah {daysSince(r.created_at)} hari</b><br />Tanyakan ke penjual apakah paket sudah dikirim, dan cocokkan nomor resi dengan yang ada di aplikasi belanja.</div>}
      {r.status === 'bermasalah' && r.problem_note && <div className="note-red"><b style={{ color: 'var(--red)' }}>Catatan admin</b><br />{r.problem_note}</div>}
      <div className="stack" style={{ gap: 10 }}><span className="b" style={{ fontSize: 14 }}>Riwayat</span><Timeline steps={steps} /></div>

      {r.status === 'menunggu' && mode === 'view' && (
        <div className="row"><button className="btn press grow" onClick={() => setMode('edit')}>Ubah detail</button><button className="btn btn-danger press grow" onClick={() => setMode('del')}>Hapus resi</button></div>
      )}
      {mode === 'edit' && (
        <div className="stack rise">
          <label className="field">Nama barang<input className="input" value={ed.item_name} onChange={(e) => setEd({ ...ed, item_name: e.target.value })} /></label>
          <div className="grid2">
            <label className="field">Marketplace<select className="input" value={ed.marketplace} onChange={(e) => setEd({ ...ed, marketplace: e.target.value })}>{['Taobao', '1688', 'Alibaba', 'Pinduoduo', 'Lainnya'].map((m) => <option key={m}>{m}</option>)}</select></label>
            <label className="field">Jumlah koli<input className="input" type="number" min={1} max={99} value={ed.koli} onChange={(e) => setEd({ ...ed, koli: Number(e.target.value) })} /></label>
          </div>
          <div className="row"><button className="btn press grow" onClick={() => setMode('view')}>Batal</button><button className="btn btn-primary press grow" disabled={busy} onClick={save}>Simpan</button></div>
        </div>
      )}
      {mode === 'del' && (
        <div className="note-red stack rise" style={{ gap: 10 }}>
          <span>Hapus resi ini dari daftar? Resi bisa diinput lagi kapan saja.</span>
          <div className="row"><button className="btn press grow" onClick={() => setMode('view')}>Batal</button><button className="btn btn-red press grow" disabled={busy} onClick={del}>Hapus</button></div>
        </div>
      )}
      {r.status === 'bermasalah' && ADMIN_WA && <a className="btn btn-wa press" href={waLink(ADMIN_WA, `Halo admin APL, saya ${marking}. Soal resi ${r.tracking_no}:`)} target="_blank" rel="noreferrer"><Icon name="wa" size={18} color="#fff" />Chat admin soal resi ini</a>}
      {r.status !== 'menunggu' && <span className="small muted">Resi yang sudah diterima gudang tidak bisa diubah. Hubungi admin kalau datanya salah.</span>}
      <span className="small muted">{STATUS[r.status].desc}</span>
    </>
  );
}
