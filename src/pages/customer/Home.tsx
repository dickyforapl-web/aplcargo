import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';
import { LATE_DAYS, STATUS, boxTotals, copyText, daysSince, dt, num, resiMeta, FREE_RESI, MAX_RESI, RESI_FEE_RMB, extraResi } from '../../lib/format';
import type { Announcement, Box, Resi, ResiStatus, Shipment } from '../../lib/types';
import { Avatar, Content, Icon, Loading, Pill, Shell, useLive, useLoad, useToast, must } from '../../components/ui';
import { CUST_NAV } from '../../components/navs';
import { PhotoGrid } from '../../components/Photos';
import { PendingMarking } from '../../components/PendingMarking';

export function CustShell({ children }: { children: React.ReactNode }) {
  const { profile, marking } = useAuth();
  return (
    <Shell nav={CUST_NAV} right={<><span className="glass head only-d" style={{ height: 38, padding: '0 14px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', fontWeight: 800, fontSize: 14 }}>{marking}</span><Link to="/profil" aria-label="Profil"><Avatar name={profile?.full_name} /></Link></>}>
      <Content>{children}</Content>
    </Shell>
  );
}

type LogRow = { id: number; to_status: ResiStatus; at: string; note: string | null; resi: { tracking_no: string; item_name: string | null; courier: string | null; koli: number } | null };
export type ShipWithBoxes = Shipment & { shipment_boxes: Box[]; resi: { count: number }[] };

export default function Home() {
  const { marking } = useAuth();
  const say = useToast();
  const q = useLoad(async () => {
    const [resi, logs, ships, info] = await Promise.all([
      supabase.from('resi').select('*').order('created_at', { ascending: false }),
      supabase.from('resi_status_log').select('id,to_status,at,note,resi(tracking_no,item_name,courier,koli)').order('at', { ascending: false }).limit(6),
      supabase.from('shipments').select('*, shipment_boxes(*), resi(count)').order('seq', { ascending: false }),
      supabase.from('announcements').select('*').is('ended_at', null).gte('show_until', new Date().toISOString().slice(0, 10)).order('created_at', { ascending: false }),
    ]);
    return { resi: must(resi) as Resi[], logs: must(logs) as unknown as LogRow[], ships: must(ships) as ShipWithBoxes[], info: must(info) as Announcement[] };
  });
  useLive(['resi', 'shipments'], q.reload);

  const s = useMemo(() => {
    const open = (q.data?.resi || []).filter((r) => !r.shipment_id);
    const c = (st: ResiStatus) => open.filter((r) => r.status === st).length;
    const late = open.filter((r) => r.status === 'menunggu' && daysSince(r.created_at) > LATE_DAYS).length;
    return { total: open.length, wait: c('menunggu'), rcv: c('diterima'), prob: c('bermasalah'), late };
  }, [q.data]);
  const atGudang = s.rcv + s.prob;
  const pct = s.total ? Math.round((atGudang / s.total) * 100) : 0;
  const ships = (q.data?.ships || []).filter((x) => x.stage !== 'dikirim' || daysSince(x.shipped_at || x.started_at) < 30);
  const nextSeq = (q.data?.ships[0]?.seq || 0) + 1;

  return (
    <CustShell>
      <div className="between rise"><h1 className="page-title">Beranda</h1><Link to="/resi/tambah" className="btn btn-primary press only-d"><Icon name="plus" size={18} sw={2.6} />Tambah resi</Link></div>
      <PendingMarking />
      <div className="split" style={{ alignItems: 'stretch' }}>
        <section className="glass-dark sheen card-lg rise main stack" style={{ gap: 8 }}>
          <span className="small" style={{ color: '#D4D4D4' }}>Kode marking</span>
          <div className="between"><span className="head" style={{ fontSize: 34, fontWeight: 800, color: 'var(--yellow)' }}>{marking}</span>
            <button className="btn btn-sm press" style={{ background: 'rgba(255,255,255,.12)', color: '#fff', borderColor: 'rgba(255,255,255,.2)', borderRadius: 999 }} onClick={async () => { await copyText(marking || ''); say('Marking tersalin'); }}>Salin</button></div>
          <span className="sm" style={{ color: '#E5E5E5' }}>Tulis di akhir alamat gudang saat checkout.</span>
        </section>
        <div className="side stack" style={{ position: 'static' }}>
          <div className="grid3">
            <Link to="/resi?f=menunggu" className="stat glass lift rise"><span className="n" style={{ color: '#525252' }}>{s.wait}</span><span className="small muted">Menunggu</span></Link>
            <Link to="/resi?f=diterima" className="stat glass lift rise"><span className="n" style={{ color: 'var(--blue)' }}>{s.rcv}</span><span className="small muted">Diterima</span></Link>
            <Link to="/resi?f=bermasalah" className="stat glass lift rise"><span className="n" style={{ color: 'var(--red)' }}>{s.prob}</span><span className="small muted">Bermasalah</span></Link>
          </div>
          <div className="glass card rise stack" style={{ gap: 8 }}>
            <div className="between sm"><span className="b">Kiriman {nextSeq} · {atGudang} dari {s.total} resi di gudang</span><span className="muted">{pct}%</span></div>
            <div className="bar"><span style={{ width: pct + '%' }} /></div>
            <span className="small muted">Repack dimulai setelah semua resi di marking ini tiba.</span>
            <span className="small" style={{ color: extraResi(s.total) ? 'var(--orange-text)' : 'var(--muted)', lineHeight: 1.5 }}>{s.total} dari {MAX_RESI} resi per trip. {extraResi(s.total) ? `${extraResi(s.total)} resi di atas ${FREE_RESI} gratis, ${extraResi(s.total) * RESI_FEE_RMB} RMB.` : `${FREE_RESI} resi pertama gratis.`}</span>
          </div>
        </div>
      </div>
      {q.loading && <Loading />}
      {(s.late > 0 || s.prob > 0) && (
        <Link to="/resi" className="note-warn between press rise" style={{ textDecoration: 'none' }}>
          <span className="stack" style={{ gap: 2 }}><span className="b" style={{ color: 'var(--orange-text)' }}>Perlu dicek</span>
            <span>{[s.late && `${s.late} resi belum tiba lebih dari ${LATE_DAYS} hari`, s.prob && `${s.prob} resi bermasalah`].filter(Boolean).join(', ')}.</span></span>
          <Icon name="chev" size={16} />
        </Link>
      )}
      {ships.map((sh) => <ShipmentCard key={sh.id} sh={sh} />)}
      {(q.data?.info || []).map((a) => (
        <section key={a.id} className="glass card rise stack" style={{ gap: 4, borderLeft: '4px solid var(--yellow)' }}>
          <div className="between"><span className="sm b">Info gudang</span><span className="small muted">{dt(a.created_at, false)}</span></div>
          <span className="sm" style={{ lineHeight: 1.5 }}>{a.body}</span>
        </section>
      ))}
      <section className="glass card rise stack" style={{ gap: 0 }}>
        <div className="between" style={{ paddingBottom: 8 }}><h2 style={{ fontSize: 15 }}>Aktivitas terakhir</h2><Link to="/resi" className="sm b">Semua resi</Link></div>
        {(q.data?.logs || []).map((l) => (
          <Link to={'/resi?no=' + (l.resi?.tracking_no || '')} key={l.id} className="row" style={{ alignItems: 'flex-start', gap: 12, padding: '11px 0', borderTop: '1px solid rgba(20,20,20,.06)', textDecoration: 'none' }}>
            <span style={{ width: 10, height: 10, borderRadius: 5, background: STATUS[l.to_status].fg, marginTop: 5, flexShrink: 0 }} />
            <span className="grow stack" style={{ gap: 2 }}>
              <span className="sm b" style={{ color: STATUS[l.to_status].fg }}>{l.to_status === 'menunggu' ? 'Resi diinput' : l.to_status === 'diterima' ? 'Diterima gudang' : STATUS[l.to_status].label}</span>
              <span className="no" style={{ fontSize: 14 }}>{l.resi?.tracking_no}</span>
              {l.resi && <span className="small muted">{resiMeta(l.resi)}</span>}
            </span>
            <span className="small muted">{dt(l.at)}</span>
          </Link>
        ))}
        {q.data && q.data.logs.length === 0 && <span className="sm muted" style={{ padding: '8px 0 4px' }}>Belum ada resi. Tambahkan resi setelah checkout di aplikasi belanja.</span>}
      </section>
    </CustShell>
  );
}

export function ShipmentCard({ sh }: { sh: ShipWithBoxes }) {
  const [open, setOpen] = useState(false);
  const boxes = [...(sh.shipment_boxes || [])].sort((a, b) => a.idx - b.idx);
  const t = boxTotals(boxes);
  const label = sh.stage === 'proses' ? 'Sedang dikemas' : sh.stage === 'selesai' ? 'Sudah repack' : 'Dikirim';
  const color = sh.stage === 'proses' ? ['var(--orange-text)', 'rgba(244,81,30,.12)'] : sh.stage === 'selesai' ? ['var(--green)', 'rgba(21,128,61,.12)'] : ['#141414', 'rgba(251,194,45,.5)'];
  return (
    <section className="glass card rise stack" style={{ gap: 10, borderLeft: '4px solid ' + color[0] }}>
      <div className="between"><span style={{ fontSize: 15, fontWeight: 700 }}>Kiriman {sh.seq}</span><Pill fg={color[0]} bg={color[1]}>{label}</Pill></div>
      <span className="small muted">
        {sh.resi?.[0]?.count ?? 0} resi{extraResi(sh.resi?.[0]?.count ?? 0) ? ` (${extraResi(sh.resi?.[0]?.count ?? 0)} berbayar, ${extraResi(sh.resi?.[0]?.count ?? 0) * RESI_FEE_RMB} RMB)` : ''} · {sh.stage === 'proses' ? 'mulai dikemas ' + dt(sh.started_at) : 'direpack ' + dt(sh.packed_at)} di gudang Guangzhou{sh.route ? ' · jalur ' + sh.route : ''}{sh.shipped_at ? ' · dikirim ' + dt(sh.shipped_at, false) : ''}
      </span>
      {boxes.length > 0 && (
        <>
          <div className="grid3" style={{ background: 'rgba(20,20,20,.04)', borderRadius: 12, padding: '10px 12px' }}>
            <span className="stack" style={{ gap: 2 }}><span className="small muted">Kardus</span><span className="head" style={{ fontSize: 17, fontWeight: 800 }}>{t.n}</span></span>
            <span className="stack" style={{ gap: 2 }}><span className="small muted">Berat</span><span className="head" style={{ fontSize: 17, fontWeight: 800 }}>{t.kgT}</span></span>
            <span className="stack" style={{ gap: 2 }}><span className="small muted">Volume</span><span className="head" style={{ fontSize: 17, fontWeight: 800 }}>{t.cbmT}</span></span>
          </div>
          {open && boxes.map((b) => (
            <div key={b.id} className="between sm" style={{ padding: '6px 0', borderTop: '1px solid rgba(20,20,20,.06)' }}>
              <span><b>Kardus {b.idx}</b> · {num(Number(b.length_cm))} × {num(Number(b.width_cm))} × {num(Number(b.height_cm))} cm</span><span className="b">{num(Number(b.weight_kg), 1)} kg</span>
            </div>
          ))}
          <button className="btn-link" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(!open)}>{open ? 'Tutup rincian' : 'Rincian per kardus'}</button>
        </>
      )}
      <PhotoGrid shipmentId={sh.id} />
      {sh.stage === 'selesai' && <span className="small muted">Menunggu jadwal kirim. Tagihan dihitung dari data di atas.</span>}
    </section>
  );
}
