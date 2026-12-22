import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { adminUsers, errText, supabase } from '../../lib/supabase';
import { FREE_RESI, MAX_RESI, RESI_FEE_RMB, extraResi, MARKING_RE, STAGE, cleanMarking, STATUS, boxTotals, appUrl, copyText, daysSince, dt, num, prettyPhone, waLink, isPartial, koliText, PARTIAL } from '../../lib/format';
import type { Announcement, Box, Profile, Resi, ResiStatus, Shipment, Summary, Unknown } from '../../lib/types';
import { Avatar, BackLink, Content, Empty, Icon, Loading, Pill, Sheet, Shell, StatusPill, must, useLive, useLoad, useToast, Stepper, KoliEditor } from '../../components/ui';
import { useAdminNav, usePendingMarkingCount, useUnknownCount } from '../../components/navs';
import { LogoutButton, PasswordForm } from '../customer/Profile';
import { RepackForm, UnknownCard, type RepackItem } from '../gudang/Gudang';
import { PhotoGrid } from '../../components/Photos';

export function AdminShell({ children }: { children: ReactNode }) {
  const nav = useAdminNav();
  const { profile } = useAuth();
  return <Shell nav={nav} right={<Link to="/admin/lainnya" aria-label="Akun"><Avatar name={profile?.full_name} /></Link>}><Content>{children}</Content></Shell>;
}
const Title = ({ t, sub, right }: { t: string; sub?: string; right?: ReactNode }) => (
  <div className="between wrap rise" style={{ alignItems: 'flex-end' }}><div className="stack" style={{ gap: 4 }}><h1 className="page-title">{t}</h1>{sub && <span className="sm muted">{sub}</span>}</div>{right}</div>
);
const Search = ({ v, set, ph }: { v: string; set: (s: string) => void; ph: string }) => (
  <label className="search glass" style={{ minWidth: 240 }}><Icon name="search" size={18} color="#525252" /><input type="search" placeholder={ph} value={v} onChange={(e) => set(e.target.value)} aria-label="Cari" /></label>
);
function Chips<K extends string>({ opts, cur, set }: { opts: [K, string][]; cur: K; set: (k: K) => void }) {
  return <div className="chips">{opts.map(([k, l]) => <button key={k} className={'chip glass press' + (cur === k ? ' active' : '')} onClick={() => set(k)}>{l}</button>)}</div>;
}
const codePath = (code: string) => '/admin/marking/' + code.replace(/^APL\//, '');

// ======================= Dashboard =======================
export function Dashboard() {
  const [q, setQ] = useState('');
  const [f, setF] = useState<'all' | 'open' | 'full'>('all');
  const unk = useUnknownCount();
  const r = useLoad(async () => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const [s, sc] = await Promise.all([
      supabase.from('v_marking_summary').select('*').gt('total', 0).order('last_scan', { ascending: false, nullsFirst: false }),
      supabase.from('scan_events').select('id', { count: 'exact', head: true }).eq('result', 'ok').is('cancelled_at', null).gte('scanned_at', start.toISOString()),
    ]);
    return { rows: must(s) as Summary[], today: sc.count || 0 };
  });
  useLive(['resi', 'scan_events'], r.reload);
  const all = r.data?.rows || [];
  const rows = all.filter((x) => (f === 'all' || (f === 'full' ? x.waiting === 0 : x.waiting > 0)) && (!q || (x.code + x.full_name).toLowerCase().includes(q.toLowerCase())));
  const kpis = [
    ['Marking aktif', all.length, 'var(--ink)'], ['Diterima hari ini', r.data?.today ?? 0, 'var(--blue)'],
    ['Belum tiba', all.reduce((a, x) => a + x.waiting, 0), '#525252'], ['Tak dikenal', unk, 'var(--orange-text)'],
  ] as const;
  return (
    <AdminShell>
      <Title t="Rekap per marking" sub={new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} />
      <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
        {kpis.map(([l, v, c]) => <div key={l} className="stat glass rise"><span className="n" style={{ color: c }}>{v}</span><span className="small muted">{l}</span></div>)}
      </div>
      <div className="between wrap"><Chips opts={[['all', 'Semua ' + all.length], ['open', 'Belum lengkap ' + all.filter((x) => x.waiting > 0).length], ['full', 'Lengkap ' + all.filter((x) => x.waiting === 0).length]]} cur={f} set={setF} /><Search v={q} set={setQ} ph="Cari marking atau nama" /></div>
      {r.loading ? <Loading /> : (
        <>
          <section className="tablewrap glass only-d scroll-x">
            <table className="tbl"><thead><tr><th>Marking</th><th>Customer</th><th className="r">Total</th><th className="r">Diterima</th><th className="r">Belum</th><th style={{ width: 220 }}>Progres</th><th>Scan terakhir</th><th /></tr></thead>
              <tbody>{rows.map((x) => { const pct = x.total ? Math.round(x.received / x.total * 100) : 0; return (
                <tr key={x.code}>
                  <td><Link to={codePath(x.code)} className="head" style={{ fontWeight: 800, textDecoration: 'none' }}>{x.code}</Link></td><td>{x.full_name}</td>
                  <td className="r">{x.total}</td><td className="r b" style={{ color: 'var(--blue)' }}>{x.received}</td><td className="r">{x.waiting}</td>
                  <td><div className="row"><div className="bar grow"><span style={{ width: pct + '%', background: pct === 100 ? 'var(--green)' : undefined }} /></div><span className="small muted" style={{ width: 36, textAlign: 'right' }}>{pct}%</span></div></td>
                  <td className="muted">{dt(x.last_scan)}</td>
                  <td className="r">{x.packing ? <Pill fg={STAGE.proses.fg} bg={STAGE.proses.bg}>Dikemas</Pill> : x.waiting === 0 ? <Link to="/admin/repack" className="btn btn-sm btn-primary press">Siap repack</Link> : <Link to={codePath(x.code)} className="sm b">Detail</Link>}</td>
                </tr>); })}</tbody></table>
          </section>
          <div className="list only-m">{rows.map((x) => { const pct = x.total ? Math.round(x.received / x.total * 100) : 0; return (
            <Link key={x.code} to={codePath(x.code)} className="glass lift card stack" style={{ gap: 8, textDecoration: 'none', borderRadius: 16 }}>
              <span className="between"><span className="head" style={{ fontSize: 17, fontWeight: 800 }}>{x.code}</span><span className="head b" style={{ fontSize: 15 }}>{x.received}/{x.total}</span></span>
              <span className="between small muted"><span>{x.full_name}</span><span>{dt(x.last_scan)}</span></span>
              <div className="bar" style={{ height: 6 }}><span style={{ width: pct + '%', background: pct === 100 ? 'var(--green)' : undefined }} /></div>
            </Link>); })}</div>
          {rows.length === 0 && <Empty>{all.length ? 'Tidak ada marking yang cocok.' : 'Belum ada resi dari customer.'}</Empty>}
        </>
      )}
    </AdminShell>
  );
}

// ======================= Detail marking =======================
export function MarkingDetail() {
  const { code: c } = useParams();
  const code = 'APL/' + (c || '');
  const say = useToast();
  const go = useNavigate();
  const [tab, setTab] = useState<'all' | 'wait' | 'recv'>('all');
  const [sel, setSel] = useState<Resi | null>(null);
  const r = useLoad(async () => {
    const [s, rs] = await Promise.all([
      supabase.from('v_marking_summary').select('*').eq('code', code).maybeSingle(),
      supabase.from('resi').select('*').eq('marking_code', code).is('shipment_id', null).order('created_at', { ascending: false }),
    ]);
    return { s: must(s) as Summary | null, resi: must(rs) as Resi[] };
  }, [code]);
  useLive(['resi'], r.reload, `marking_code=eq.${code}`);
  const all = r.data?.resi || [];
  const rows = all.filter((x) => tab === 'all' || (tab === 'wait' ? x.status === 'menunggu' : x.status !== 'menunggu'));
  async function repack(force: boolean) {
    const { error } = await supabase.rpc('start_repack', { p_marking: code, p_force: force });
    if (error) return say(errText(error));
    say('Repack dimulai. Resi yang belum tiba masuk kiriman berikutnya.'); go('/admin/repack');
  }
  const s = r.data?.s;
  return (
    <AdminShell>
      <BackLink to="/admin">Rekap per marking</BackLink>
      <Title t={code} sub={s ? `${s.full_name} · ${prettyPhone(s.phone)}${s.city ? ' · ' + s.city : ''}` : ''}
        right={s && s.received > 0 && !s.packing ? <button className="btn press" onClick={() => repack(s.waiting > 0)}>{s.waiting > 0 ? `Repack sebagian (${s.received} resi)` : 'Mulai repack'}</button> : undefined} />
      {s && <div className="glass card stack" style={{ gap: 8 }}>
        <div className="between sm"><span className="b">{s.received} dari {s.total} resi diterima gudang</span><span className="muted">{s.total ? Math.round(s.received / s.total * 100) : 0}%</span></div>
        <div className="bar"><span style={{ width: (s.total ? s.received / s.total * 100 : 0) + '%' }} /></div>
        <span className="small" style={{ color: extraResi(all.length) ? 'var(--orange-text)' : 'var(--muted)' }}>Trip ini {all.length} dari {MAX_RESI} resi.{extraResi(all.length) ? ` Biaya resi tambahan: ${extraResi(all.length)} × ${RESI_FEE_RMB} RMB = ${extraResi(all.length) * RESI_FEE_RMB} RMB.` : ` ${FREE_RESI} resi pertama gratis.`}</span>
      </div>}
      <Chips opts={[['all', 'Semua ' + all.length], ['wait', 'Belum ' + all.filter((x) => x.status === 'menunggu').length], ['recv', 'Diterima ' + all.filter((x) => x.status !== 'menunggu').length]]} cur={tab} set={setTab} />
      {r.loading ? <Loading /> : <ResiList rows={rows} onOpen={setSel} sel={sel} />}
      <Sheet open={!!sel} onClose={() => setSel(null)} label="Detail resi">{sel && <AdminResiDetail r={sel} onChanged={() => { r.reload(); setSel(null); }} />}</Sheet>
    </AdminShell>
  );
}

function ResiList({ rows, onOpen, sel, showMarking }: { rows: Resi[]; onOpen: (r: Resi) => void; sel: Resi | null; showMarking?: boolean }) {
  return (
    <>
      <section className="tablewrap glass only-d scroll-x">
        <table className="tbl"><thead><tr><th>Nomor resi</th>{showMarking && <th>Marking</th>}<th>Barang</th><th className="r">Koli</th><th>Status</th><th>Diinput</th><th>Tiba di gudang</th></tr></thead>
          <tbody>{rows.map((x) => (
            <tr key={x.id} className={'click' + (sel?.id === x.id ? ' sel' : '')} onClick={() => onOpen(x)}>
              <td className="no">{x.tracking_no}</td>{showMarking && <td className="head b">{x.marking_code}</td>}<td>{x.item_name || '—'}{x.marketplace ? <span className="muted"> · {x.marketplace}</span> : null}</td>
              <td className="r" style={isPartial(x) ? { color: 'var(--orange-text)', fontWeight: 700 } : undefined}>{isPartial(x) ? `${x.koli_in}/${x.koli}` : x.koli}</td><td><StatusPill s={x.status} partial={isPartial(x)} /></td><td className="muted sm">{dt(x.created_at, false)}</td><td className="muted sm">{dt(x.received_at)}</td>
            </tr>))}</tbody></table>
      </section>
      <div className="list only-m">{rows.map((x) => (
        <button key={x.id} className="item glass lift press" onClick={() => onOpen(x)}>
          <span className="stack" style={{ gap: 3, minWidth: 0 }}><span className="no">{x.tracking_no}</span><span className="small muted">{showMarking && <b style={{ color: 'var(--ink)' }}>{x.marking_code} · </b>}{x.item_name || 'Tanpa nama'} · {koliText(x)}</span></span>
          <StatusPill s={x.status} partial={isPartial(x)} />
        </button>))}</div>
      {rows.length === 0 && <Empty>Tidak ada resi.</Empty>}
    </>
  );
}

function AdminResiDetail({ r, onChanged }: { r: Resi; onChanged: () => void }) {
  const say = useToast();
  const [flag, setFlag] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(fn: string, args: Record<string, unknown>, ok: string) {
    setBusy(true); const { error } = await supabase.rpc(fn, args); setBusy(false);
    if (error) return say(errText(error));
    say(ok); onChanged();
  }
  return (
    <>
      <div className="between" style={{ alignItems: 'flex-start' }}><span className="stack" style={{ gap: 3, minWidth: 0 }}><span className="no" style={{ fontSize: 20, fontWeight: 800 }}>{r.tracking_no}</span><span className="sm muted">{r.item_name || 'Tanpa nama barang'} · {koliText(r)}</span></span><StatusPill s={r.status} partial={isPartial(r)} /></div>
      <div className="kv">
        <div><span>Marking</span><span>{r.marking_code}</span></div><div><span>Diinput customer</span><span>{dt(r.created_at)}</span></div>
        <div><span>Tiba di gudang</span><span>{dt(r.received_at)}</span></div><div><span>Ekspedisi</span><span>{r.courier || '—'}</span></div>
        <div><span>Koli tiba</span><span style={isPartial(r) ? { color: 'var(--orange-text)' } : undefined}>{r.status === 'menunggu' ? 'Belum tiba' : `${r.koli_in} dari ${r.koli}`}</span></div>
      </div>
      {r.status === 'diterima' && !r.shipment_id && <KoliEditor koliIn={r.koli_in} koli={r.koli} inLabel="Ketik jumlah kardus yang sudah masuk" onSave={async (kin, tot) => {
        const a = await supabase.rpc('set_koli_in', { p_resi_id: r.id, p_in: kin }); if (a.error) { say(errText(a.error)); return false; }
        const b = await supabase.rpc('set_koli', { p_resi_id: r.id, p_total: tot }); if (b.error) { say(errText(b.error)); return false; }
        say(`Koli tiba ${kin} dari ${tot} tersimpan.`); onChanged(); return true;
      }} />}
      {!r.shipment_id && r.status !== 'diterima' && r.status !== 'dikirim' && r.status !== 'repacked' && <div className="between"><span className="sm b">Jumlah koli seharusnya</span><Stepper value={r.koli} min={Math.max(1, r.koli_in)} disabled={busy} label="Jumlah koli seharusnya" onChange={(n) => run('set_koli', { p_resi_id: r.id, p_total: n }, 'Jumlah koli jadi ' + n + '.')} /></div>}
      {r.status === 'menunggu' && !r.shipment_id && <button className="btn btn-primary btn-block press" disabled={busy} onClick={() => run('receive_resi', { p_resi_id: r.id }, `${r.tracking_no} diterima, ${r.koli} koli. Kalau belum lengkap, buka resinya lagi dan ubah Koli tiba.`)}>✓ Sudah diterima di gudang · {r.koli} koli</button>}
      {r.status === 'diterima' && !r.shipment_id && <button className="btn-link" style={{ alignSelf: 'center' }} disabled={busy} onClick={() => run('unreceive_resi', { p_resi_id: r.id }, 'Dibatalkan. Status kembali Menunggu.')}>Salah tekan? Batalkan, belum diterima</button>}
      {isPartial(r) && <div className="note-warn">Baru {r.koli_in} dari {r.koli} koli tiba. Repack marking ini menunggu semua koli lengkap. Isi Koli tiba di atas lalu tekan Simpan, atau scan koli berikutnya di menu Scan.</div>}
      {r.status === 'menunggu' && daysSince(r.created_at) > 7 && <div className="note-warn">Belum tiba setelah {daysSince(r.created_at)} hari.</div>}
      {r.status === 'bermasalah' && <>
        <div className="note-red"><b style={{ color: 'var(--red)' }}>Catatan untuk customer</b><br />{r.problem_note}</div>
        <button className="btn press" disabled={busy} onClick={() => run('resolve_problem', { p_resi_id: r.id }, 'Masalah ditandai selesai.')}>Tandai masalah selesai</button>
      </>}
      {(r.status === 'menunggu' || r.status === 'diterima') && (!flag
        ? <button className="btn btn-danger press" onClick={() => setFlag(true)}>Tandai bermasalah</button>
        : <div className="stack rise">
            <label className="field">Catatan untuk customer<textarea className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: Baru tiba 1 dari 2 koli. Mohon cek ke penjual." /></label>
            <div className="row"><button className="btn press grow" onClick={() => setFlag(false)}>Batal</button><button className="btn btn-red press grow" disabled={busy || !note.trim()} onClick={() => run('flag_problem', { p_resi_id: r.id, p_note: note }, 'Status Bermasalah dan catatan tampil di akun ' + r.marking_code + '.')}>Simpan &amp; kirim</button></div>
          </div>)}
      <span className="small muted">{isPartial(r) ? PARTIAL.desc : STATUS[r.status].desc}</span>
    </>
  );
}

// ======================= Semua resi =======================
export function SemuaResi() {
  const [f, setF] = useState<ResiStatus | 'all'>('all');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Resi | null>(null);
  const r = useLoad(async () => {
    let qq = supabase.from('resi').select('*').order('updated_at', { ascending: false }).limit(300);
    if (f !== 'all') qq = qq.eq('status', f);
    const t = q.trim().toUpperCase();
    if (t) qq = qq.or(`tracking_no.ilike.%${t.replace(/[%,()]/g, '')}%,marking_code.ilike.%${t.replace(/[%,()]/g, '')}%,item_name.ilike.%${q.trim().replace(/[%,()]/g, '')}%`);
    return must(await qq) as Resi[];
  }, [f, q]);
  useLive(['resi'], r.reload);
  return (
    <AdminShell>
      <Title t="Semua resi" sub="Semua marking. Menampilkan 300 perubahan terbaru." />
      <div className="between wrap"><Chips opts={(['all', 'menunggu', 'diterima', 'bermasalah', 'repacked', 'dikirim'] as const).map((k) => [k, k === 'all' ? 'Semua' : STATUS[k].label])} cur={f} set={setF} /><Search v={q} set={setQ} ph="Cari resi, marking, barang" /></div>
      {r.loading ? <Loading /> : <ResiList rows={r.data || []} onOpen={setSel} sel={sel} showMarking />}
      <Sheet open={!!sel} onClose={() => setSel(null)} label="Detail resi">{sel && <AdminResiDetail r={sel} onChanged={() => { r.reload(); setSel(null); }} />}</Sheet>
    </AdminShell>
  );
}

// ======================= Tak dikenal =======================
const lev = (a: string, b: string) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};
export function TakDikenalAdmin() {
  const say = useToast();
  const [tab, setTab] = useState<'wait' | 'done'>('wait');
  const [sel, setSel] = useState<Unknown | null>(null);
  const [mq, setMq] = useState('');
  const [pick, setPick] = useState<string | null>(null);
  const r = useLoad(async () => {
    const [u, m, p] = await Promise.all([
      supabase.from('unknown_packages').select('*').order('recorded_at', { ascending: false }).limit(200),
      supabase.from('v_marking_summary').select('code,full_name'),
      supabase.from('profiles').select('id,full_name').neq('role', 'customer'),
    ]);
    const staff = new Map((must(p) as { id: string; full_name: string }[]).map((x) => [x.id, x.full_name]));
    return { u: (must(u) as Unknown[]).map((x) => ({ ...x, who: staff.get(x.recorded_by || '') })), m: must(m) as { code: string; full_name: string }[] };
  });
  useLive(['unknown_packages'], r.reload);
  const list = (r.data?.u || []).filter((x) => tab === 'wait' ? !x.resolved_at : !!x.resolved_at);
  const hint = (u: Unknown) => {
    const lab = (u.label_marking || '').toUpperCase().replace(/\s/g, '');
    if (!lab) return null;
    const norm = lab.startsWith('APL/') ? lab : 'APL/' + lab.replace(/^APL/, '');
    return (r.data?.m || []).find((m) => m.code === norm || lev(m.code, norm) <= 1)?.code || null;
  };
  const opts = (r.data?.m || []).filter((m) => !mq || (m.code + m.full_name).toLowerCase().includes(mq.toLowerCase())).slice(0, 6);
  const open = (u: Unknown) => { setSel(u); setPick(u.resolved_at ? null : hint(u)); setMq(''); };
  async function match() {
    if (!sel || !pick) return;
    const { error } = await supabase.rpc('match_unknown', { p_unknown_id: sel.id, p_marking: pick });
    if (error) return say(errText(error));
    say(sel.tracking_no + ' masuk ke ' + pick + '. Status resi: Diterima.'); setSel(null); r.reload();
  }
  return (
    <AdminShell>
      <Title t="Paket tak dikenal" sub="Dicatat saat scan. Cocokkan ke marking setelah dipastikan ke customer." />
      <Chips opts={[['wait', 'Menunggu ' + (r.data?.u.filter((x) => !x.resolved_at).length ?? 0)], ['done', 'Sudah dicocokkan']]} cur={tab} set={setTab} />
      {r.loading ? <Loading /> : <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 10 }}>{list.map((u) => <UnknownCard key={u.id} u={u} sel={sel?.id === u.id} onClick={u.resolved_at ? undefined : () => open(u)} />)}</div>}
      {list.length === 0 && !r.loading && <Empty>{tab === 'wait' ? 'Tidak ada paket yang menunggu dicocokkan.' : 'Belum ada.'}</Empty>}
      <Sheet open={!!sel} onClose={() => setSel(null)} label="Cocokkan paket">
        {sel && <>
          <span className="no" style={{ fontSize: 20, fontWeight: 800 }}>{sel.tracking_no}</span>
          <div className="kv"><div><span>Ekspedisi</span><span>{sel.courier || '—'}</span></div><div><span>Koli</span><span>{sel.koli}</span></div><div><span>Di kardus</span><span>{sel.label_marking || 'tidak ada'}</span></div><div><span>Rak</span><span>{sel.rack || '—'}</span></div></div>
          <span className="small muted">Dicatat {dt(sel.recorded_at)}{sel.note ? ' · ' + sel.note : ''}</span>
          {hint(sel) && <span className="note-yellow">Tulisan di kardus mirip {hint(sel)}. Pastikan dulu ke customer sebelum mencocokkan.</span>}
          <label className="field">Cari marking atau nama customer<input className="input" type="search" value={mq} onChange={(e) => setMq(e.target.value)} placeholder="APL/..." /></label>
          <div className="list" style={{ gap: 6 }}>{opts.map((m) => (
            <button key={m.code} className="press" onClick={() => setPick(m.code)} style={{ border: '1px solid rgba(20,20,20,.1)', borderRadius: 12, padding: '9px 12px', background: pick === m.code ? 'var(--ink)' : 'rgba(255,255,255,.7)', color: pick === m.code ? '#fff' : 'var(--ink)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left' }}>
              <span className="stack" style={{ gap: 1 }}><span className="head b">{m.code}</span><span className="small" style={{ opacity: .75 }}>{m.full_name}</span></span>
              {hint(sel) === m.code && <Pill fg="var(--orange-text)" bg="rgba(244,81,30,.12)">Mirip</Pill>}
            </button>))}</div>
          <button className="btn btn-dark press" disabled={!pick} onClick={match}>{pick ? 'Cocokkan ke ' + pick : 'Pilih marking dulu'}</button>
        </>}
      </Sheet>
    </AdminShell>
  );
}

// ======================= Customer & marking =======================
type Cust = Profile & { code: string | null; total: number; pending: boolean };
/** Pesan WA berisi info login customer (password = marking). */
const loginText = (name: string, phone: string | null, code: string) =>
  `Halo ${name}, akun APL Cargo Anda sudah aktif.\n\nMasuk di: ${appUrl('masuk')}\nNomor HP: ${prettyPhone(phone)}\nPassword: ${code}\n\nMarking Anda ${code}. Tulis marking ini di akhir alamat gudang saat checkout. Nomor resi cukup disalin ke menu Tambah resi.`;

export function CustomerAdmin() {
  const say = useToast();
  const [add, setAdd] = useState(false);
  const [f, setF] = useState({ full_name: '', phone: '', marking: 'APL/' });
  const [fAvail, setFAvail] = useState<boolean | null>(null);
  const [made, setMade] = useState<{ phone: string; marking: string; name: string } | null>(null);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Cust | null>(null);
  const [pw, setPw] = useState<string | null>(null);
  const [ren, setRen] = useState<string | null>(null);
  const [avail, setAvail] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const r = useLoad(async () => {
    const [p, s, mk] = await Promise.all([
      supabase.from('profiles').select('*').eq('role', 'customer').order('created_at', { ascending: false }),
      supabase.from('v_marking_summary').select('code,customer_id,total'),
      supabase.from('markings').select('code,customer_id,approved_at'),
    ]);
    const S = must(s) as { code: string; customer_id: string; total: number }[];
    const M = must(mk) as { code: string; customer_id: string; approved_at: string | null }[];
    const list = (must(p) as Profile[]).map((x) => {
      const m = S.find((y) => y.customer_id === x.id); const k = M.find((y) => y.customer_id === x.id);
      return { ...x, code: k?.code || m?.code || null, total: m?.total || 0, pending: !!k && !k.approved_at };
    });
    return list.sort((a, b) => Number(b.pending) - Number(a.pending));
  });
  const rows = (r.data || []).filter((x) => !q || [x.code, x.full_name, x.phone, x.city].join(' ').toLowerCase().includes(q.toLowerCase()));
  const nm = (ren || '').toUpperCase().trim();
  async function check(v: string) {
    setRen(v); setAvail(null);
    const c = v.toUpperCase().trim();
    if (MARKING_RE.test(c)) { const { data } = await supabase.rpc('marking_available', { p_code: c }); setAvail(Boolean(data)); }
  }
  async function reset() {
    if (!sel) return; setBusy(true);
    try { const d = await adminUsers<{ password: string }>({ action: 'reset_password', user_id: sel.id }); setPw(d.password); } catch (e) { say(errText(e)); }
    setBusy(false);
  }
  async function saveRen() {
    if (!sel?.code) return; setBusy(true);
    const { error } = await supabase.rpc('change_marking', { p_old: sel.code, p_new: nm });
    setBusy(false);
    if (error) return say(errText(error));
    say('Marking diganti ke ' + nm + '. Resi aktif ikut pindah.'); setRen(null); setSel(null); r.reload();
  }
  const open = (x: Cust) => { setSel(x); setPw(null); setRen(null); setApproved(false); };
  const [approved, setApproved] = useState(false);
  async function approve() {
    if (!sel?.code) return; setBusy(true);
    const { error } = await supabase.rpc('approve_marking', { p_code: sel.code });
    setBusy(false);
    if (error) return say(errText(error));
    say('Marking ' + sel.code + ' dikonfirmasi'); setApproved(true); setSel({ ...sel, pending: false }); r.reload();
  }
  const pendingN = (r.data || []).filter((x) => x.pending).length;
  const fm = f.marking.toUpperCase();
  async function checkNew(v: string) {
    setF({ ...f, marking: v }); setFAvail(null);
    if (MARKING_RE.test(v)) { const { data } = await supabase.rpc('marking_available', { p_code: v }); setFAvail(Boolean(data)); }
  }
  async function create() {
    setBusy(true);
    try {
      const d = await adminUsers<{ phone: string; marking: string }>({ action: 'create_customer', ...f });
      setMade({ phone: d.phone, marking: d.marking, name: f.full_name.trim() }); r.reload();
    } catch (e) { say(errText(e)); }
    setBusy(false);
  }
  const openAdd = () => { setF({ full_name: '', phone: '', marking: 'APL/' }); setFAvail(null); setMade(null); setAdd(true); };
  const PendPill = () => <Pill fg="#A16207" bg="rgba(202,138,4,.14)">Menunggu konfirmasi</Pill>;
  return (
    <AdminShell>
      <Title t="Customer & marking" sub={(r.data?.length ?? 0) + ' customer' + (pendingN ? ' · ' + pendingN + ' marking menunggu konfirmasi' : '')} right={<div className="row wrap" style={{ gap: 8 }}><Search v={q} set={setQ} ph="Cari marking, nama, HP, kota" /><button className="btn btn-primary press" onClick={openAdd}><Icon name="plus" size={18} />Tambah customer</button></div>} />
      {r.loading ? <Loading /> : <>
        <section className="tablewrap glass only-d scroll-x"><table className="tbl"><thead><tr><th>Marking</th><th>Nama</th><th>Nomor HP</th><th>Kota</th><th className="r">Resi aktif</th><th>Daftar</th></tr></thead>
          <tbody>{rows.map((x) => <tr key={x.id} className={'click' + (sel?.id === x.id ? ' sel' : '')} onClick={() => open(x)}><td className="head b">{x.code || '—'}{x.pending && <> <PendPill /></>}</td><td>{x.full_name}</td><td className="muted">{prettyPhone(x.phone)}</td><td className="muted">{x.city || '—'}</td><td className="r b">{x.total}</td><td className="muted">{dt(x.created_at, false)}</td></tr>)}</tbody></table></section>
        <div className="list only-m">{rows.map((x) => <button key={x.id} className="item glass lift press" onClick={() => open(x)}><span className="stack" style={{ gap: 3 }}><span className="row" style={{ gap: 8 }}><span className="head b" style={{ fontSize: 16 }}>{x.code || '—'}</span>{x.pending && <PendPill />}</span><span className="small muted">{x.full_name} · {x.city || '—'}</span></span><span className="stack" style={{ alignItems: 'flex-end', gap: 1 }}><span className="head b">{x.total}</span><span className="small muted">resi aktif</span></span></button>)}</div>
        {rows.length === 0 && <Empty>Belum ada customer.</Empty>}
      </>}
      <Sheet open={!!sel} onClose={() => setSel(null)} label="Detail customer">
        {sel && <>
          <div className="row"><Avatar name={sel.full_name} /><span className="stack" style={{ gap: 2 }}><span className="head" style={{ fontSize: 20, fontWeight: 800 }}>{sel.code}</span><span className="sm muted">{sel.full_name}</span></span></div>
          <div className="kv"><div><span>Nomor HP</span><span>{prettyPhone(sel.phone)}</span></div><div><span>Kota</span><span>{sel.city || '—'}</span></div><div><span>Resi aktif</span><span>{sel.total}</span></div><div><span>Daftar</span><span>{dt(sel.created_at, false)}</span></div></div>
          {sel.address && <span className="sm muted">{sel.address}</span>}
          {sel.pending && sel.code && (
            <div className="stack rise" style={{ background: 'rgba(202,138,4,.1)', borderRadius: 14, padding: 12, gap: 8 }}>
              <span className="sm b">Marking belum dikonfirmasi</span>
              <span className="small muted" style={{ lineHeight: 1.5 }}>Customer belum bisa input resi. Konfirmasi setelah cek data di WhatsApp. Kalau marking perlu diganti, ganti dulu di bawah.</span>
              <button className="btn btn-primary press" disabled={busy} onClick={approve}>Konfirmasi {sel.code}</button>
            </div>)}
          {approved && sel.phone && sel.code && <a className="btn btn-wa press rise" href={waLink(sel.phone, `Marking ${sel.code} sudah dikonfirmasi. Resi sudah bisa diinput di aplikasi APL Cargo. Pakai marking ini di akhir alamat gudang saat checkout.`)} target="_blank" rel="noreferrer"><Icon name="wa" size={18} color="#fff" />Kabari customer</a>}
          {sel.phone && <a className="btn btn-wa press" href={waLink(sel.phone)} target="_blank" rel="noreferrer"><Icon name="wa" size={18} color="#fff" />Chat customer</a>}
          {!sel.code ? <CustomerLogin sel={sel} busy={busy} call={async (b, ok) => { try { const d = await adminUsers(b); say(ok); r.reload(); return d; } catch (e) { say(errText(e)); } }} /> : <>
          <span className="b" style={{ fontSize: 14, paddingTop: 8, borderTop: '1px solid var(--line)' }}>Password</span>
          {!pw ? <button className="btn press" disabled={busy} onClick={reset}>Reset password ke marking</button> : (
            <div className="stack rise" style={{ background: 'rgba(20,20,20,.05)', borderRadius: 14, padding: 12, gap: 8 }}>
              <span className="small muted">Password sekarang sama dengan marking:</span>
              <span className="head" style={{ fontSize: 22, fontWeight: 800, letterSpacing: '.04em' }}>{pw}</span>
              {sel.phone && <a className="btn btn-sm btn-wa press" href={waLink(sel.phone, loginText(sel.full_name, sel.phone, pw))} target="_blank" rel="noreferrer"><Icon name="wa" size={16} color="#fff" />Kirim info login</a>}
            </div>)}
          <span className="b" style={{ fontSize: 14, paddingTop: 8, borderTop: '1px solid var(--line)' }}>Marking</span>
          {ren === null ? <button className="btn press" onClick={() => setRen('APL/')}>Ganti marking</button> : (
            <div className="stack rise">
              <input className="input head" style={{ fontWeight: 800, textTransform: 'uppercase' }} value={ren} onChange={(e) => check(cleanMarking(e.target.value))} aria-label="Marking baru" />
              <span className="small" style={{ color: avail ? 'var(--green)' : MARKING_RE.test(nm) && avail === false ? 'var(--red)' : 'var(--muted)' }}>{!MARKING_RE.test(nm) ? 'Format APL/ lalu 3–6 huruf.' : avail === null ? 'Mengecek…' : avail ? 'Tersedia.' : 'Sudah dipakai.'}</span>
              <span className="small muted" style={{ lineHeight: 1.5 }}>Resi aktif ikut pindah. Customer perlu mengganti marking di alamat tersimpan aplikasi belanja. Password tidak ikut berubah: setelah ganti, tekan Reset password ke marking.</span>
              <div className="row"><button className="btn press grow" onClick={() => setRen(null)}>Batal</button><button className="btn btn-dark press grow" disabled={!avail || busy} onClick={saveRen}>Simpan</button></div>
            </div>)}
          </>}
        </>}
      </Sheet>
      <Sheet open={add} onClose={() => setAdd(false)} label="Tambah customer">
        {!made ? <>
          <h2 className="head" style={{ fontSize: 20, fontWeight: 800 }}>Tambah customer</h2>
          <label className="field">Nama<input className="input" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} placeholder="Nama lengkap" /></label>
          <label className="field">Nomor HP (WhatsApp)<input className="input" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="0812xxxxxxxx" /></label>
          <label className="field">Marking<input className="input head" style={{ fontWeight: 800, textTransform: 'uppercase' }} value={f.marking} onChange={(e) => checkNew(cleanMarking(e.target.value))} autoCapitalize="characters" />
            <span className="small" style={{ fontWeight: 400, color: fAvail ? 'var(--green)' : MARKING_RE.test(fm) && fAvail === false ? 'var(--red)' : 'var(--muted)' }}>{!MARKING_RE.test(fm) ? 'APL/ lalu 3–6 huruf, misalnya APL/BUDI.' : fAvail === null ? 'Mengecek…' : fAvail ? 'Tersedia. Ini juga jadi password customer.' : 'Sudah dipakai.'}</span>
          </label>
          <button className="btn btn-primary btn-block press" disabled={busy || !fAvail || !f.full_name.trim() || f.phone.replace(/\D/g, '').length < 9} onClick={create}>{busy ? 'Membuat akun…' : 'Buat akun'}</button>
        </> : <>
          <h2 className="head" style={{ fontSize: 20, fontWeight: 800 }}>Akun dibuat</h2>
          <div className="kv"><div><span>Nama</span><span>{made.name}</span></div><div><span>Nomor HP</span><span>{prettyPhone(made.phone)}</span></div><div><span>Marking</span><span>{made.marking}</span></div><div><span>Password</span><span>{made.marking}</span></div></div>
          <a className="btn btn-wa btn-block press" href={waLink(made.phone, loginText(made.name, made.phone, made.marking))} target="_blank" rel="noreferrer"><Icon name="wa" size={18} color="#fff" />Kirim info login ke customer</a>
          <button className="btn btn-block press" onClick={async () => { await copyText(loginText(made.name, made.phone, made.marking)); say('Info login tersalin'); }}>Salin info login</button>
          <button className="btn btn-block press" onClick={openAdd}>Tambah customer lain</button>
        </>}
      </Sheet>
    </AdminShell>
  );
}

// ======================= Repack & kirim =======================
type Ship = Shipment & { shipment_boxes: Box[]; resi: { count: number }[] };
type Card = { key: string; code: string; name: string; stage: 'siap' | 'proses' | 'selesai' | 'dikirim'; info: string; ship?: Ship; resiN: number };
export function RepackAdmin() {
  const say = useToast();
  const [tab, setTab] = useState<Card['stage']>('siap');
  const [editBoxes, setEditBoxes] = useState(false);
  const [sel, setSel] = useState<Card | null>(null);
  const r = useLoad(async () => {
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const [s, sh] = await Promise.all([
      supabase.from('v_marking_summary').select('*').gt('received', 0).eq('waiting', 0).eq('packing', false),
      supabase.from('shipments').select('*, shipment_boxes(*), resi(count)').or(`stage.neq.dikirim,shipped_at.gte.${since}`).order('started_at', { ascending: false }),
    ]);
    const S = must(s) as Summary[]; const SH = must(sh) as Ship[];
    const names = new Map((must(await supabase.from('v_marking_summary').select('code,full_name')) as { code: string; full_name: string }[]).map((x) => [x.code, x.full_name]));
    const cards: Card[] = [
      ...S.map((x) => ({ key: 's' + x.code, code: x.code, name: x.full_name, stage: 'siap' as const, info: 'Lengkap · scan terakhir ' + dt(x.last_scan), resiN: x.received })),
      ...SH.map((x) => ({ key: 'k' + x.id, code: x.marking_code, name: names.get(x.marking_code) || '', stage: x.stage, ship: x, resiN: x.resi?.[0]?.count || 0,
        info: x.stage === 'proses' ? 'Mulai ' + dt(x.started_at) : x.stage === 'selesai' ? 'Direpack ' + dt(x.packed_at) : 'Dikirim ' + dt(x.shipped_at, false) + ' · ' + x.route })),
    ];
    return cards;
  });
  useLive(['shipments'], r.reload);
  const cards = r.data || [];
  const cols = (['siap', 'proses', 'selesai', 'dikirim'] as const).map((k) => ({ k, list: cards.filter((c) => c.stage === k) }));
  const cur = sel ? cards.find((c) => c.key === sel.key) || sel : null;
  const boxes = [...(cur?.ship?.shipment_boxes || [])].sort((a, b) => a.idx - b.idx);
  const t = boxTotals(boxes);
  async function setRoute(route: 'laut' | 'udara') {
    if (!cur?.ship) return;
    const { error } = await supabase.rpc('set_route', { p_shipment_id: cur.ship.id, p_route: route });
    if (error) return say(errText(error)); r.reload();
  }
  async function ship() {
    if (!cur?.ship) return;
    const { error } = await supabase.rpc('mark_shipped', { p_shipment_id: cur.ship.id });
    if (error) return say(errText(error));
    say(cur.code + ' ditandai dikirim.'); setSel(null); r.reload();
  }
  const CardBtn = ({ c }: { c: Card }) => {
    const ct = c.ship?.shipment_boxes?.length ? boxTotals(c.ship.shipment_boxes) : null;
    return <button className="glass lift press card stack" style={{ gap: 4, textAlign: 'left', borderRadius: 16, outline: cur?.key === c.key ? '2px solid var(--ink)' : 'none' }} onClick={() => setSel(c)}>
      <span className="head" style={{ fontSize: 17, fontWeight: 800 }}>{c.code}</span>
      <span className="small muted">{c.name}{c.ship ? ' · kiriman ' + c.ship.seq : ''}</span>
      <span className="small b">{ct ? `${ct.n} kardus · ${ct.kgT} · ${ct.cbmT}` : c.resiN + ' resi'}</span>
      <span className="small muted">{c.info}</span>
    </button>;
  };
  const route = cur?.ship?.route;
  return (
    <AdminShell>
      <Title t="Repack" sub="Ketuk marking untuk mulai repack, isi kardus, dan ambil foto. Setelah itu pilih jalur dan tandai dikirim." />
      {r.loading ? <Loading /> : <>
        <div className="kanban only-d">{cols.map(({ k, list }) => (
          <section key={k} className="stack" style={{ gap: 10, minWidth: 0 }}>
            <div className="between" style={{ padding: '0 4px' }}><span className="b" style={{ fontSize: 14 }}>{STAGE[k].label}</span><span className="head b muted">{list.length}</span></div>
            {list.map((c) => <CardBtn key={c.key} c={c} />)}
            {list.length === 0 && <span className="small muted center" style={{ padding: 16, border: '1px dashed rgba(20,20,20,.15)', borderRadius: 14 }}>Kosong</span>}
          </section>))}</div>
        <div className="only-m stack">
          <Chips opts={cols.map(({ k, list }) => [k, STAGE[k].label + ' ' + list.length])} cur={tab} set={setTab} />
          <div className="list">{cols.find((c) => c.k === tab)!.list.map((c) => <CardBtn key={c.key} c={c} />)}</div>
          {cols.find((c) => c.k === tab)!.list.length === 0 && <Empty>Kosong</Empty>}
        </div>
      </>}
      <Sheet open={!!cur} onClose={() => { setSel(null); setEditBoxes(false); r.reload(); }} label="Detail repack">
        {cur && <>
          <div className="between" style={{ alignItems: 'flex-start' }}><span className="stack" style={{ gap: 3 }}><span className="head" style={{ fontSize: 22, fontWeight: 800 }}>{cur.code}</span><span className="sm muted">{cur.name} · {cur.resiN} resi{cur.ship ? ' · kiriman ' + cur.ship.seq : ''}</span>{extraResi(cur.resiN) > 0 && <span className="small b" style={{ color: 'var(--orange-text)' }}>Tagihkan resi tambahan: {extraResi(cur.resiN)} × {RESI_FEE_RMB} RMB = {extraResi(cur.resiN) * RESI_FEE_RMB} RMB</span>}</span><Pill fg={STAGE[cur.stage].fg} bg={STAGE[cur.stage].bg}>{STAGE[cur.stage].label}</Pill></div>
          <span className="small muted">{cur.info}{cur.ship?.note ? ' · catatan gudang: ' + cur.ship.note : ''}</span>
          {(cur.stage === 'siap' || cur.stage === 'proses' || editBoxes) && (
            <RepackForm key={cur.key} embedded item={{ code: cur.code, full_name: cur.name, received: cur.resiN, ship: cur.ship } as unknown as RepackItem}
              onBack={() => { setSel(null); setEditBoxes(false); r.reload(); }} />
          )}
          {!!boxes.length && !editBoxes && cur.stage !== 'proses' && <>
            <div style={{ borderRadius: 14, overflow: 'hidden', background: 'rgba(255,255,255,.75)' }}><table className="tbl" style={{ fontSize: 13 }}><thead><tr><th>#</th><th>P × L × T cm</th><th className="r">kg</th><th className="r">CBM</th></tr></thead>
              <tbody>{boxes.map((b) => <tr key={b.id}><td className="b">{b.idx}</td><td>{num(Number(b.length_cm))} × {num(Number(b.width_cm))} × {num(Number(b.height_cm))}</td><td className="r">{num(Number(b.weight_kg), 1)}</td><td className="r">{num(Number(b.length_cm) * Number(b.width_cm) * Number(b.height_cm) / 1e6, 3)}</td></tr>)}</tbody></table></div>
            <div className="grid3">{[['Berat asli', t.kgT], ['Berat volume', t.volT], ['Volume', t.cbmT]].map(([a, b]) => <span key={a} className="stack" style={{ gap: 2 }}><span className="small muted">{a}</span><span className="head b" style={{ fontSize: 16 }}>{b}</span></span>)}</div>
            <PhotoGrid shipmentId={cur.ship!.id} editable={cur.stage !== 'dikirim'} />
            {cur.stage === 'selesai' && <button className="btn btn-sm press" style={{ alignSelf: 'flex-start' }} onClick={() => setEditBoxes(true)}>Ubah data kardus</button>}
            {cur.stage === 'selesai' && <>
              <span className="sm b">Jalur kirim (sesuai permintaan customer)</span>
              <div className="seg glass"><button className={route === 'laut' ? 'active' : ''} onClick={() => setRoute('laut')}>Laut</button><button className={route === 'udara' ? 'active' : ''} onClick={() => setRoute('udara')}>Udara</button></div>
            </>}
            {route && <span className="note-yellow">{route === 'laut' ? `Ditagih ${t.cbmT} (laut)` : `Ditagih ${num(Math.max(t.kg, t.vol), 1)} kg (udara, ${t.vol > t.kg ? 'berat volume' : 'berat asli'} lebih besar)`}</span>}
            {cur.stage === 'selesai' && <button className="btn btn-primary press" disabled={!route} onClick={ship}>{route ? 'Tandai dikirim' : 'Pilih jalur dulu'}</button>}
          </>}
        </>}
      </Sheet>
    </AdminShell>
  );
}

// ======================= Info gudang =======================
export function InfoAdmin() {
  const say = useToast();
  const { profile } = useAuth();
  const [body, setBody] = useState('');
  const [until, setUntil] = useState(() => { const d = new Date(Date.now() + 14 * 86400000); return d.toISOString().slice(0, 10); });
  const r = useLoad(async () => must(await supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(30)) as Announcement[]);
  const today = new Date().toISOString().slice(0, 10);
  async function publish() {
    const { error } = await supabase.from('announcements').insert({ body: body.trim(), show_until: until, created_by: profile?.id } as never);
    if (error) return say(errText(error));
    setBody(''); say('Info tampil di Beranda semua customer.'); r.reload();
  }
  async function end(id: number) {
    const { error } = await supabase.from('announcements').update({ ended_at: new Date().toISOString() } as never).eq('id', id);
    if (error) return say(errText(error));
    say('Info tidak tampil lagi.'); r.reload();
  }
  return (
    <AdminShell>
      <Title t="Info gudang" sub="Pengumuman yang tampil di Beranda semua customer." />
      <div className="split">
        <section className="glass card-lg stack side" style={{ position: 'static', flexBasis: 440 }}>
          <h2 style={{ fontSize: 16 }}>Info baru</h2>
          <label className="field">Isi info<textarea className="input" rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Contoh: Gudang tutup 1–3 Januari 2027." /></label>
          <label className="field">Tampil sampai<input className="input" type="date" min={today} value={until} onChange={(e) => setUntil(e.target.value)} /></label>
          <span className="small muted">Pratinjau di Beranda customer</span>
          <section className="card stack" style={{ gap: 4, borderLeft: '4px solid var(--yellow)', background: 'rgba(255,255,255,.75)', borderRadius: 16 }}>
            <div className="between"><span className="sm b">Info gudang</span><span className="small muted">{dt(new Date().toISOString(), false)}</span></div>
            <span className="sm" style={{ color: body.trim() ? 'var(--ink)' : 'var(--muted)', lineHeight: 1.5 }}>{body.trim() || 'Tulis info di kolom atas.'}</span>
          </section>
          <button className="btn btn-primary press" disabled={!body.trim()} onClick={publish}>Tampilkan ke semua customer</button>
        </section>
        <section className="main stack">
          <h2 style={{ fontSize: 16 }}>Riwayat</h2>
          {r.loading ? <Loading /> : (r.data || []).map((a) => { const live = !a.ended_at && a.show_until >= today; return (
            <div key={a.id} className="glass card stack" style={{ gap: 8 }}>
              <div className="between"><span className="small muted">Dibuat {dt(a.created_at, false)} · sampai {new Date(a.show_until).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>{live ? <Pill fg="var(--green)" bg="rgba(21,128,61,.12)">Tampil</Pill> : <Pill fg="#525252" bg="rgba(20,20,20,.07)">Selesai</Pill>}</div>
              <span style={{ fontSize: 14, lineHeight: 1.5 }}>{a.body}</span>
              {live && <button className="btn btn-sm press" style={{ alignSelf: 'flex-start' }} onClick={() => end(a.id)}>Berhenti tampilkan</button>}
            </div>); })}
          {r.data?.length === 0 && <Empty>Belum ada info.</Empty>}
        </section>
      </div>
    </AdminShell>
  );
}

// ======================= Lainnya (menu HP) & akun =======================
export function Lainnya() {
  const { profile } = useAuth();
  const unk = useUnknownCount();
  const pm = usePendingMarkingCount();
  const sa = profile?.role === 'super_admin';
  const items: [string, string, string, string][] = [
    ['/admin/tak-dikenal', 'alert', 'Paket tak dikenal', unk ? unk + ' paket menunggu dicocokkan' : 'Tidak ada yang menunggu'],
    ['/admin/riwayat', 'list', 'Riwayat scan', 'Scan hari ini, batalkan scan'],
    ['/admin/customer', 'users', 'Customer & marking', pm ? pm + ' marking menunggu konfirmasi' : 'Tambah customer, reset password'],
    ['/admin/info', 'mega', 'Info gudang', 'Pengumuman di Beranda customer'],
    ...(sa ? [['/admin/pengguna', 'shield', 'Pengguna & peran', 'Akun admin'] as [string, string, string, string]] : []),
  ];
  return (
    <AdminShell>
      <h1 className="page-title rise">Lainnya</h1>
      <div className="stack" style={{ maxWidth: 560 }}>
        <nav className="glass rise only-m" style={{ borderRadius: 20, padding: '2px 16px' }}>
          {items.map(([to, ic, t, d], i) => (
            <Link key={to} to={to} className="row press" style={{ padding: '13px 0', borderTop: i ? '1px solid var(--line)' : 0, textDecoration: 'none', gap: 12 }}>
              <span style={{ width: 38, height: 38, flexShrink: 0, borderRadius: 12, background: 'rgba(251,194,45,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={20} /></span>
              <span className="grow stack" style={{ gap: 2 }}><span className="b" style={{ fontSize: 15 }}>{t}</span><span className="small muted">{d}</span></span><Icon name="chev" size={16} color="#525252" />
            </Link>))}
        </nav>
        <section className="glass card row rise"><Avatar name={profile?.full_name} /><span className="grow stack" style={{ gap: 2 }}><span className="b" style={{ fontSize: 15 }}>{profile?.full_name}</span><span className="small muted">{sa ? 'Super Admin' : 'Admin'}</span></span></section>
        <section className="glass rise" style={{ borderRadius: 20, padding: '2px 18px' }}><PasswordForm /></section>
        <LogoutButton />
      </div>
    </AdminShell>
  );
}

// ======================= Pengguna (Super Admin) =======================
const ROLE_LABEL: Record<string, string> = { customer: 'Customer', warehouse: 'Admin', admin: 'Admin', super_admin: 'Super Admin' };
/** Di menu Pengguna: login customer selalu nomor HP + marking sebagai password. */
function CustomerLogin({ sel, busy, call }: { sel: Profile; busy: boolean; call: (b: Record<string, unknown>, ok: string) => Promise<unknown> }) {
  const r = useLoad(async () => (await supabase.from('markings').select('code').eq('customer_id', sel.id).maybeSingle()).data?.code as string | undefined, [sel.id]);
  const [m, setM] = useState('APL/');
  const [avail, setAvail] = useState<boolean | null>(null);
  const [done, setDone] = useState('');
  async function check(v: string) {
    const c = cleanMarking(v); setM(c); setAvail(null);
    if (MARKING_RE.test(c)) { const { data } = await supabase.rpc('marking_available', { p_code: c }); setAvail(Boolean(data)); }
  }
  if (r.loading) return <Loading />;
  const code = done || r.data;
  if (code) return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="kv"><div><span>Marking</span><span className="b">{code}</span></div><div><span>Password</span><span className="b">{code}</span></div></div>
      {!done && <button className="btn press" disabled={busy} onClick={async () => { if (await call({ action: 'reset_password', user_id: sel.id }, 'Password dikembalikan ke ' + code)) setDone(code); }}>Reset password ke marking</button>}
      <a className="btn btn-wa press" href={waLink(sel.phone || '', loginText(sel.full_name, sel.phone, code))} target="_blank" rel="noreferrer">Kirim info login ke customer</a>
    </div>);
  return (
    <div className="stack" style={{ gap: 10 }}>
      <span className="note-yellow">Customer ini belum punya marking. Isi marking-nya. Password customer otomatis sama dengan marking.</span>
      <label className="field">Marking<input className="input" value={m} autoCapitalize="characters" onChange={(e) => check(e.target.value)} />
        <span className="small" style={{ fontWeight: 400, color: avail ? 'var(--green)' : avail === false ? 'var(--red)' : 'var(--muted)' }}>{!MARKING_RE.test(m) ? 'APL/ lalu 3–6 huruf, misalnya APL/BUDI.' : avail === null ? 'Mengecek…' : avail ? 'Tersedia.' : 'Sudah dipakai.'}</span>
      </label>
      <button className="btn btn-dark press" disabled={busy || !avail} onClick={async () => { const d = await call({ action: 'set_customer_marking', user_id: sel.id, marking: m }, 'Marking disimpan. Password = ' + m) as { marking: string } | undefined; if (d) setDone(d.marking); }}>Simpan marking dan jadikan password</button>
    </div>);
}

const randomPw = () => { const c = 'abcdefghjkmnpqrstuvwxyz23456789'; return Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => c[n % c.length]).join(''); };
const staffLoginText = (name: string, phone: string | null, pw: string) =>
  `Halo ${name}, ini data masuk admin APL Cargo.\n\nMasuk di: ${appUrl('masuk')}\nNomor HP: ${prettyPhone(phone)}\nPassword: ${pw}\n\nSetelah masuk, password bisa diganti di menu Lainnya.`;
/** Super Admin mengisi password akun admin / super admin. */
function StaffPassword({ sel, busy, call }: { sel: Profile; busy: boolean; call: (b: Record<string, unknown>, ok: string) => Promise<unknown> }) {
  const { profile: me } = useAuth();
  const [pw, setPw] = useState('');
  const [saved, setSaved] = useState('');
  return (
    <div className="stack" style={{ gap: 10, paddingTop: 8, borderTop: '1px solid var(--line)' }}>
      <span className="b" style={{ fontSize: 14 }}>Password</span>
      <label className="field">Password baru
        <div className="row" style={{ gap: 8 }}>
          <input className="input grow" value={pw} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => { setPw(e.target.value); setSaved(''); }} placeholder="Minimal 6 karakter" />
          <button className="btn press" type="button" onClick={() => { setPw(randomPw()); setSaved(''); }}>Acak</button>
        </div>
        {sel.id === me?.id && <span className="hint">Ini akun Anda sendiri. Setelah disimpan, pakai password baru ini untuk masuk.</span>}
      </label>
      <button className="btn btn-dark press" disabled={busy || pw.length < 6} onClick={async () => { if (await call({ action: 'set_password', user_id: sel.id, password: pw }, 'Password disimpan')) setSaved(pw); }}>Simpan password</button>
      {saved && sel.id !== me?.id && <div className="stack rise" style={{ background: 'rgba(20,20,20,.05)', borderRadius: 14, padding: 12, gap: 8 }}>
        <span className="small muted">Password {sel.full_name} sekarang:</span>
        <span className="head" style={{ fontSize: 20, fontWeight: 800 }}>{saved}</span>
        {sel.phone && <a className="btn btn-sm btn-wa press" href={waLink(sel.phone, staffLoginText(sel.full_name, sel.phone, saved))} target="_blank" rel="noreferrer"><Icon name="wa" size={16} color="#fff" />Kirim info login</a>}
      </div>}
    </div>);
}

export function Pengguna() {
  const say = useToast();
  const { profile: me } = useAuth();
  const [f, setF] = useState<'all' | 'staff' | 'customer'>('staff');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Profile | null>(null);
  const [form, setForm] = useState(false);
  const [nf, setNf] = useState({ full_name: '', phone: '', email: '', role: 'admin', password: '' });
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const r = useLoad(async () => must(await supabase.from('profiles').select('*').order('created_at', { ascending: false })) as Profile[]);
  const rows = (r.data || []).filter((x) => (f === 'all' || (f === 'staff' ? x.role !== 'customer' : x.role === 'customer')) && (!q || (x.full_name + (x.phone || '')).toLowerCase().includes(q.toLowerCase())));
  const counts = useMemo(() => Object.fromEntries(['customer', 'warehouse', 'admin', 'super_admin'].map((k) => [k, (r.data || []).filter((x) => x.role === k).length])), [r.data]);
  async function call(body: Record<string, unknown>, ok: string) {
    setBusy(true);
    try { const d = await adminUsers(body); say(ok); r.reload(); return d; } catch (e) { say(errText(e)); } finally { setBusy(false); }
  }
  async function create() {
    const d = await call({ action: 'create_staff', ...nf }, 'Akun dibuat.') as { email: string; password: string } | undefined;
    if (d) setCreated(d);
  }
  return (
    <AdminShell>
      <Title t="Pengguna & peran" sub={`${counts.customer ?? 0} customer · ${(counts.warehouse ?? 0) + (counts.admin ?? 0) + (counts.super_admin ?? 0)} admin`} right={<button className="btn btn-primary press" onClick={() => { setForm(true); setCreated(null); }}><Icon name="plus" size={18} sw={2.6} />Akun admin</button>} />
      <div className="between wrap"><Chips opts={[['staff', 'Staf'], ['customer', 'Customer'], ['all', 'Semua']]} cur={f} set={setF} /><Search v={q} set={setQ} ph="Cari nama atau HP" /></div>
      <div className="glass card sm muted" style={{ lineHeight: 1.6 }}>
        <b style={{ color: 'var(--ink)' }}>Hak akses.</b> Customer: resi miliknya. Admin: scan, repack dan foto, semua resi, cocokkan paket, customer & marking, kirim, info gudang. Super Admin: semua itu plus akun dan peran.
      </div>
      {r.loading ? <Loading /> : <div className="list">{rows.map((x) => (
        <button key={x.id} className="item glass lift press" onClick={() => setSel(x)}>
          <span className="row"><Avatar name={x.full_name} /><span className="stack" style={{ gap: 2 }}><span className="b">{x.full_name || '(tanpa nama)'}</span><span className="small muted">{prettyPhone(x.phone)} · {dt(x.created_at, false)}</span></span></span>
          <span className="row" style={{ gap: 6 }}>{!x.active && <Pill fg="var(--red)" bg="rgba(220,38,38,.1)">Nonaktif</Pill>}<Pill fg="var(--ink)" bg="rgba(20,20,20,.07)">{ROLE_LABEL[x.role]}</Pill></span>
        </button>))}</div>}
      <Sheet open={!!sel} onClose={() => { setSel(null); setCreated(null); }} label="Detail pengguna">
        {sel && <>
          <div className="row"><Avatar name={sel.full_name} /><span className="stack" style={{ gap: 2 }}><span className="b" style={{ fontSize: 18 }}>{sel.full_name}</span><span className="sm muted">{prettyPhone(sel.phone)}</span></span></div>
          <label className="field">Peran
            <select className="input" value={sel.role} disabled={sel.id === me?.id || busy} onChange={async (e) => { const role = e.target.value; if (await call({ action: 'set_role', user_id: sel.id, role }, 'Peran diganti ke ' + ROLE_LABEL[role])) setSel({ ...sel, role: role as Profile['role'] }); }}>
              {Object.entries(ROLE_LABEL).filter(([k]) => k !== 'warehouse' || sel.role === 'warehouse').map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            {sel.role === 'customer' && <span className="hint">Mengubah customer jadi staf tidak menghapus marking-nya.</span>}
          </label>
          {sel.role === 'customer' ? <CustomerLogin sel={sel} busy={busy} call={call} /> : <StaffPassword key={sel.id} sel={sel} busy={busy} call={call} />}
          {sel.id !== me?.id && <button className={'btn press ' + (sel.active ? 'btn-danger' : '')} disabled={busy} onClick={async () => { if (await call({ action: 'set_active', user_id: sel.id, active: !sel.active }, sel.active ? 'Akun dinonaktifkan' : 'Akun diaktifkan')) setSel({ ...sel, active: !sel.active }); }}>{sel.active ? 'Nonaktifkan akun' : 'Aktifkan lagi'}</button>}
        </>}
      </Sheet>
      <Sheet open={form} onClose={() => setForm(false)} label="Akun admin baru">
        <span style={{ fontSize: 18, fontWeight: 700 }}>Akun admin baru</span>
        {!created ? <>
          <label className="field">Nama<input className="input" value={nf.full_name} onChange={(e) => setNf({ ...nf, full_name: e.target.value })} /></label>
          <label className="field">Nomor HP<input className="input" inputMode="tel" value={nf.phone} onChange={(e) => setNf({ ...nf, phone: e.target.value })} /><span className="hint">Dipakai untuk masuk. Atau isi email di bawah.</span></label>
          <label className="field">Email (opsional)<input className="input" type="email" value={nf.email} onChange={(e) => setNf({ ...nf, email: e.target.value })} /></label>
          <label className="field">Peran<select className="input" value={nf.role} onChange={(e) => setNf({ ...nf, role: e.target.value })}><option value="admin">Admin</option><option value="super_admin">Super Admin</option></select></label>
          <label className="field">Password<input className="input" value={nf.password} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => setNf({ ...nf, password: e.target.value })} placeholder="Minimal 6 karakter" /><span className="hint">Kosongkan kalau mau dibuat otomatis.</span></label>
          <button className="btn btn-dark press" disabled={busy || !nf.full_name.trim() || !(nf.phone.trim() || nf.email.trim()) || (nf.password.length > 0 && nf.password.length < 6)} onClick={create}>{busy ? 'Membuat…' : 'Buat akun'}</button>
        </> : (
          <div className="stack rise">
            <span className="sm">Berikan data masuk ini ke admin. Password bisa diganti sendiri di menu Lainnya.</span>
            <div className="kv"><div><span>Masuk dengan</span><span>{nf.phone ? prettyPhone(nf.phone) : created.email}</span></div><div><span>Password</span><span className="head" style={{ letterSpacing: '.04em' }}>{created.password}</span></div></div>
            {nf.phone ? <a className="btn btn-wa press" href={waLink(nf.phone, staffLoginText(nf.full_name, nf.phone, created.password))} target="_blank" rel="noreferrer"><Icon name="wa" size={18} color="#fff" />Kirim info login</a>
              : <button className="btn press" onClick={async () => { await copyText(`Login: ${created.email}\nPassword: ${created.password}`); say('Tersalin'); }}>Salin</button>}
            <button className="btn btn-primary press" onClick={() => { setForm(false); setCreated(null); setNf({ full_name: '', phone: '', email: '', role: 'admin', password: '' }); }}>Selesai</button>
          </div>)}
      </Sheet>
    </AdminShell>
  );
}
