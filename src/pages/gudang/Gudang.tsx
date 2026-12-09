import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { errText, supabase } from '../../lib/supabase';
import { boxTotals, dt, num, normTracking, prettyPhone, time } from '../../lib/format';
import type { ScanEvent, Shipment, Summary, Unknown } from '../../lib/types';
import { Avatar, Content, Empty, Icon, Loading, Pill, Sheet, Shell, must, useLive, useLoad, useToast } from '../../components/ui';
import { useGudangNav } from '../../components/navs';
import { LogoutButton, PasswordForm } from '../customer/Profile';
import { PhotoGrid } from '../../components/Photos';

export function GudangShell({ children }: { children: ReactNode }) {
  const nav = useGudangNav();
  const { profile } = useAuth();
  return (
    <Shell nav={nav} right={<><span className="small muted" style={{ textAlign: 'right', lineHeight: 1.3 }}>Gudang<br />Guangzhou</span><Avatar name={profile?.full_name} /></>}>
      <Content>{children}</Content>
    </Shell>
  );
}

const KIND = {
  ok: { label: 'Diterima', fg: '#15803D', bg: 'rgba(21,128,61,.12)', help: 'Membatalkan scan mengembalikan status resi ke Menunggu.' },
  dup: { label: 'Scan ulang', fg: '#A16207', bg: 'rgba(202,138,4,.14)', help: 'Resi sudah di-scan sebelumnya. Scan ulang tidak mengubah data.' },
  unk: { label: 'Tak dikenal', fg: '#B91C1C', bg: 'rgba(220,38,38,.1)', help: 'Dicatat di menu Tak dikenal. Tercocokkan otomatis saat customer menginput resinya.' },
};

// ---------------- Riwayat ----------------
export function Riwayat() {
  const say = useToast();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); }, []);
  const r = useLoad(async () => must(await supabase.from('scan_events').select('*').gte('scanned_at', today).is('cancelled_at', null).order('scanned_at', { ascending: false }).limit(500)) as ScanEvent[]);
  useLive(['scan_events'], r.reload);
  const all = r.data || [];
  const c = (k: ScanEvent['result']) => all.filter((x) => x.result === k).length;
  const rows = all.filter((x) => !q || x.tracking_no.includes(q.toUpperCase()) || (x.marking_code || '').includes(q.toUpperCase()));
  async function undo(id: number) {
    const { error } = await supabase.rpc('cancel_scan', { p_scan_id: id });
    if (error) return say(errText(error));
    say('Scan dibatalkan.'); setOpen(null); r.reload();
  }
  return (
    <GudangShell>
      <div className="between rise"><h1 className="page-title">Riwayat scan</h1><span className="sm muted">Hari ini, {dt(new Date().toISOString(), false)}</span></div>
      <div className="grid3">
        <div className="stat glass"><span className="n" style={{ color: 'var(--green)' }}>{c('ok')}</span><span className="small muted">Diterima</span></div>
        <div className="stat glass"><span className="n" style={{ color: '#A16207' }}>{c('dup')}</span><span className="small muted">Scan ulang</span></div>
        <div className="stat glass"><span className="n" style={{ color: '#DC2626' }}>{c('unk')}</span><span className="small muted">Tak dikenal</span></div>
      </div>
      <label className="search glass"><Icon name="search" size={18} color="#525252" /><input type="search" placeholder="Cari nomor resi atau marking" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari" /></label>
      {r.loading ? <Loading /> : (
        <div className="list">
          {rows.map((s) => (
            <div key={s.id} className="glass" style={{ borderRadius: 16, overflow: 'hidden' }}>
              <button className="press" onClick={() => setOpen(open === s.id ? null : s.id)} style={{ width: '100%', border: 0, background: 'transparent', padding: '11px 14px', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }}>
                <span className="sm b muted" style={{ width: 40, flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{time(s.scanned_at)}</span>
                <span className="grow stack" style={{ gap: 2 }}><span className="no">{s.tracking_no}</span><span className="small muted">{s.marking_code || 'Tanpa marking'}{s.note ? ' · ' + s.note : ''}</span></span>
                <Pill fg={KIND[s.result].fg} bg={KIND[s.result].bg}>{KIND[s.result].label}</Pill>
              </button>
              {open === s.id && (
                <div className="rise stack" style={{ padding: '0 14px 12px 66px', gap: 8 }}>
                  <span className="small muted" style={{ lineHeight: 1.5 }}>{KIND[s.result].help}</span>
                  {s.result !== 'unk' && <button className="btn btn-sm btn-danger press" style={{ alignSelf: 'flex-start' }} onClick={() => undo(s.id)}>Batalkan scan</button>}
                </div>
              )}
            </div>
          ))}
          {rows.length === 0 && <Empty>Belum ada scan hari ini.</Empty>}
        </div>
      )}
    </GudangShell>
  );
}

// ---------------- Tak dikenal (gudang) ----------------
export function UnknownForm({ initialNo, onDone }: { initialNo: string; onDone: () => void }) {
  const say = useToast();
  const [f, setF] = useState({ no: initialNo, courier: '', koli: 1, label: '', rack: '', note: '' });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function save() {
    if (!normTracking(f.no)) return say('Isi nomor resi.');
    setBusy(true);
    const { error } = await supabase.rpc('record_unknown', { p_tracking: f.no, p_courier: f.courier, p_koli: Number(f.koli) || 1, p_label: f.label, p_rack: f.rack, p_note: f.note });
    setBusy(false);
    if (error) return say(errText(error));
    say('Tercatat di rak ' + (f.rack || '—') + '. Admin bisa melihatnya sekarang.'); onDone();
  }
  return (
    <>
      <span style={{ fontSize: 18, fontWeight: 700 }}>Catat paket tak dikenal</span>
      <label className="field">Nomor resi<input className="input head" style={{ fontWeight: 700 }} value={f.no} onChange={set('no')} autoCapitalize="characters" /></label>
      <label className="field">Marking yang tertulis di kardus<input className="input" value={f.label} onChange={set('label')} placeholder="Kosongkan kalau tidak ada" /></label>
      <div className="grid2">
        <label className="field">Jumlah koli<input className="input" type="number" min={1} value={f.koli} onChange={set('koli')} /></label>
        <label className="field">Rak simpan<input className="input" value={f.rack} onChange={set('rack')} placeholder="T-01" /></label>
      </div>
      <label className="field">Ekspedisi<input className="input" value={f.courier} onChange={set('courier')} placeholder="ZTO, SF, YTO, …" /></label>
      <label className="field">Catatan<input className="input" value={f.note} onChange={set('note')} placeholder="Contoh: label basah, sebagian terbaca" /></label>
      <button className="btn btn-dark press" disabled={busy} onClick={save}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
    </>
  );
}

export function UnknownCard({ u, onClick, sel }: { u: Unknown & { who?: string }; onClick?: () => void; sel?: boolean }) {
  const inner = (
    <>
      <span className="between" style={{ width: '100%' }}><span className="no">{u.tracking_no}</span>{u.rack && <span className="head" style={{ fontSize: 12, fontWeight: 800, background: 'rgba(20,20,20,.07)', padding: '3px 8px', borderRadius: 8 }}>{u.rack}</span>}</span>
      <span className="small muted">{u.courier || 'Ekspedisi ?'} · {u.koli} koli · di kardus: <b style={{ color: 'var(--ink)' }}>{u.label_marking || 'tidak ada'}</b></span>
      <span className="small muted">{dt(u.recorded_at)}{u.who ? ' · ' + u.who : ''}{u.note ? ' · ' + u.note : ''}</span>
      {u.resolved_at && <span className="small b" style={{ color: 'var(--green)' }}>{u.resolved_how === 'auto' ? 'Cocok otomatis' : 'Dicocokkan admin'} {dt(u.resolved_at)} → {u.resolved_marking}</span>}
    </>
  );
  const st = { borderRadius: 16, padding: '12px 14px', display: 'flex', flexDirection: 'column' as const, gap: 6, textAlign: 'left' as const, width: '100%', outline: sel ? '2px solid var(--ink)' : 'none' };
  return onClick ? <button className="glass lift press" style={st} onClick={onClick}>{inner}</button> : <div className="glass" style={st}>{inner}</div>;
}

export function TakDikenalGudang() {
  const [sp, setSp] = useSearchParams();
  const pre = sp.get('no') || '';
  const [form, setForm] = useState(!!pre);
  const r = useLoad(async () => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const [open, done] = await Promise.all([
      supabase.from('unknown_packages').select('*').is('resolved_at', null).order('recorded_at', { ascending: false }),
      supabase.from('unknown_packages').select('*').gte('resolved_at', start.toISOString()).order('resolved_at', { ascending: false }),
    ]);
    return { open: must(open) as Unknown[], done: must(done) as Unknown[] };
  });
  useLive(['unknown_packages'], r.reload);
  const close = () => { setForm(false); if (pre) { sp.delete('no'); setSp(sp, { replace: true }); } };
  return (
    <GudangShell>
      <div className="between rise"><h1 className="page-title">Tak dikenal</h1><span className="sm muted">{r.data?.open.length ?? 0} menunggu</span></div>
      <button className="btn btn-primary press" onClick={() => setForm(true)}><Icon name="plus" size={18} sw={2.6} />Catat paket</button>
      <span className="sm muted" style={{ lineHeight: 1.5 }}>Paket yang resinya belum diinput customer. Begitu customer menginput resi, paket pindah ke marking-nya sendiri.</span>
      {r.loading ? <Loading /> : <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>{r.data!.open.map((u) => <UnknownCard key={u.id} u={u} />)}</div>}
      {r.data?.open.length === 0 && <Empty>Tidak ada paket tak dikenal.</Empty>}
      {!!r.data?.done.length && <><h2 style={{ fontSize: 15 }}>Sudah cocok hari ini</h2><div className="list">{r.data.done.map((u) => <UnknownCard key={u.id} u={u} />)}</div></>}
      <Sheet open={form} onClose={close} label="Catat paket"><UnknownForm initialNo={pre} onDone={() => { close(); r.reload(); }} /></Sheet>
    </GudangShell>
  );
}

// ---------------- Repack ----------------
type Ready = Summary & { ship?: Shipment };
export function Repack() {
  const say = useToast();
  const [cur, setCur] = useState<Ready | null>(null);
  const r = useLoad(async () => {
    const [sum, ships] = await Promise.all([
      supabase.from('v_marking_summary').select('*').gt('received', 0).eq('waiting', 0).order('last_scan', { ascending: true }),
      supabase.from('shipments').select('*, shipment_boxes(*)').in('stage', ['proses', 'selesai']).order('started_at', { ascending: false }),
    ]);
    const S = must(sum) as Summary[]; const SH = must(ships) as (Shipment & { shipment_boxes: { length_cm: number; width_cm: number; height_cm: number; weight_kg: number }[] })[];
    const proses = SH.filter((s) => s.stage === 'proses');
    const ready: Ready[] = S.filter((s) => !s.packing).map((s) => ({ ...s }));
    const inProg: Ready[] = proses.map((sh) => ({ ...(S.find((s) => s.code === sh.marking_code) || { code: sh.marking_code, full_name: '', total: 0, received: 0 } as Summary), ship: sh }));
    const done = SH.filter((s) => s.stage === 'selesai').slice(0, 10);
    return { todo: [...inProg, ...ready], done };
  });
  useLive(['shipments', 'resi'], r.reload);

  if (cur) return <GudangShell><RepackForm item={cur} onBack={() => { setCur(null); r.reload(); }} /></GudangShell>;
  return (
    <GudangShell>
      <div className="between rise"><h1 className="page-title">Repack</h1><span className="sm muted">{r.data?.todo.length ?? 0} marking</span></div>
      <span className="sm muted" style={{ lineHeight: 1.5 }}>Marking yang semua resinya sudah tiba. Isi kardus, berat, dan ukuran setelah selesai dikemas. Hasilnya langsung tampil di akun customer.</span>
      {r.loading ? <Loading /> : (
        <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
          {r.data!.todo.map((t) => (
            <button key={t.code} className="glass lift press card stack" style={{ gap: 8, textAlign: 'left', borderRadius: 18 }} onClick={() => setCur(t)}>
              <span className="between" style={{ width: '100%' }}><span className="head" style={{ fontSize: 20, fontWeight: 800 }}>{t.code}</span>
                {t.ship ? <Pill fg="var(--orange-text)" bg="rgba(244,81,30,.12)">Sedang dikemas</Pill> : <Pill fg="var(--blue)" bg="rgba(29,78,216,.11)">Siap repack</Pill>}</span>
              <span className="sm muted">{t.full_name} · {t.ship ? 'mulai ' + dt(t.ship.started_at) : `${t.received} resi · lengkap`}</span>
              <span className="sm b">{t.ship ? 'Lanjutkan isi data' : 'Mulai repack'} ›</span>
            </button>
          ))}
        </div>
      )}
      {r.data?.todo.length === 0 && <Empty>Belum ada marking yang semua resinya lengkap.</Empty>}
      {!!r.data?.done.length && <>
        <h2 style={{ fontSize: 15 }}>Selesai, menunggu dikirim</h2>
        <div className="list">{r.data.done.map((s) => { const t = boxTotals(s.shipment_boxes as never[]); return (
          <button key={s.id} className="glass item lift press" onClick={() => setCur({ code: s.marking_code, full_name: '', received: 0, ship: s } as unknown as Ready)}><span className="stack" style={{ gap: 2 }}><span className="head" style={{ fontSize: 16, fontWeight: 800 }}>{s.marking_code} <span className="small muted">kiriman {s.seq}</span></span><span className="small muted">{t.n} kardus · {t.kgT} · {t.cbmT}</span></span><span className="small muted">{dt(s.packed_at)} · ubah/foto ›</span></button>); })}</div>
      </>}
          </GudangShell>
  );
}

type BoxIn = { l: string; w: string; h: string; kg: string };
export type RepackItem = Ready;
export function RepackForm({ item, onBack, embedded }: { item: Ready; onBack: () => void; embedded?: boolean }) {
  const say = useToast();
  const [ship, setShip] = useState<Shipment | null>(item.ship || null);
  const [boxes, setBoxes] = useState<BoxIn[]>([{ l: '', w: '', h: '', kg: '' }]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [resiN, setResiN] = useState<number>(item.received);

  useEffect(() => {
    if (!ship) return;
    supabase.from('shipment_boxes').select('*').eq('shipment_id', ship.id).order('idx').then(({ data }) => {
      if (data?.length) setBoxes(data.map((b) => ({ l: String(b.length_cm), w: String(b.width_cm), h: String(b.height_cm), kg: String(b.weight_kg) })));
    });
    supabase.from('resi').select('id', { count: 'exact', head: true }).eq('shipment_id', ship.id).then(({ count }) => setResiN(count || 0));
  }, [ship?.id]);

  async function start() {
    setBusy(true);
    const { data, error } = await supabase.rpc('start_repack', { p_marking: item.code, p_force: false });
    setBusy(false);
    if (error) return say(errText(error));
    const { data: s } = await supabase.from('shipments').select('*').eq('id', data as number).single();
    setShip(s as Shipment);
  }
  const val = (x: string) => Number(String(x).replace(',', '.')) || 0;
  const nums = boxes.map((b) => ({ length_cm: val(b.l), width_cm: val(b.w), height_cm: val(b.h), weight_kg: val(b.kg) }));
  const t = boxTotals(nums);
  const ready = boxes.length > 0 && nums.every((b) => b.length_cm > 0 && b.width_cm > 0 && b.height_cm > 0 && b.weight_kg > 0);
  async function save() {
    if (!ship) return;
    if (!ready) return say('Isi ukuran dan berat semua kardus dulu.');
    setBusy(true);
    const { error } = await supabase.rpc('save_repack', { p_shipment_id: ship.id, p_boxes: nums.map((b) => ({ l: b.length_cm, w: b.width_cm, h: b.height_cm, kg: b.weight_kg })), p_note: note });
    setBusy(false);
    if (error) return say(errText(error));
    setSaved(time(new Date().toISOString()));
  }
  const upd = (i: number, k: keyof BoxIn) => (e: { target: { value: string } }) => setBoxes(boxes.map((b, j) => j === i ? { ...b, [k]: e.target.value } : b));

  return (
    <>
      {!embedded && <button className="row press" onClick={onBack} style={{ border: 0, background: 'none', padding: '4px 0', fontWeight: 600, fontSize: 14, gap: 4, alignSelf: 'flex-start' }}><Icon name="back" size={18} />Daftar repack</button>}
      {!embedded && <section className="glass-dark card-lg between rise">
        <span className="stack" style={{ gap: 3 }}><span className="head" style={{ fontSize: 24, fontWeight: 800, color: 'var(--yellow)' }}>{item.code}</span><span className="sm" style={{ color: '#D4D4D4' }}>{[item.full_name, resiN ? resiN + ' resi' : '', ship ? 'kiriman ' + ship.seq : ''].filter(Boolean).join(' · ')}</span></span>
      </section>}
      {!ship && (
        <div className="glass card-lg stack">
          <span className="sm" style={{ lineHeight: 1.5 }}>Semua {item.received} resi marking ini sudah di gudang. Tekan <b>Mulai repack</b>, lalu isi ukuran dan berat tiap kardus dan ambil foto barangnya. Customer melihat status <b>Sedang dikemas</b> begitu repack dimulai.</span>
          <button className="btn btn-primary press" disabled={busy} onClick={start}>Mulai repack</button>
        </div>
      )}
      {ship && !saved && (
        <div className="stack" style={{ maxWidth: 640 }}>
          <div className="boxrow small b muted" style={{ padding: '0 2px' }}><span /><span className="center">P cm</span><span className="center">L cm</span><span className="center">T cm</span><span className="center">Berat kg</span><span /></div>
          {boxes.map((b, i) => (
            <div key={i} className="boxrow glass rise">
              <span className="head b">{i + 1}</span>
              <input inputMode="decimal" aria-label={`Panjang kardus ${i + 1}`} value={b.l} onChange={upd(i, 'l')} />
              <input inputMode="decimal" aria-label={`Lebar kardus ${i + 1}`} value={b.w} onChange={upd(i, 'w')} />
              <input inputMode="decimal" aria-label={`Tinggi kardus ${i + 1}`} value={b.h} onChange={upd(i, 'h')} />
              <input inputMode="decimal" aria-label={`Berat kardus ${i + 1}`} value={b.kg} onChange={upd(i, 'kg')} />
              <button className="iconbtn press" aria-label={`Hapus kardus ${i + 1}`} style={{ width: 28, height: 28, background: 'rgba(20,20,20,.07)' }} onClick={() => setBoxes(boxes.filter((_, j) => j !== i))}><Icon name="close" size={14} /></button>
            </div>
          ))}
          <button className="btn press" style={{ borderStyle: 'dashed' }} onClick={() => setBoxes([...boxes, { l: '', w: '', h: '', kg: '' }])}>+ Tambah kardus</button>
          <div className="glass card grid3">
            <span className="stack" style={{ gap: 2 }}><span className="small muted">Kardus</span><span className="head" style={{ fontSize: 18, fontWeight: 800 }}>{t.n}</span></span>
            <span className="stack" style={{ gap: 2 }}><span className="small muted">Berat total</span><span className="head" style={{ fontSize: 18, fontWeight: 800 }}>{t.kgT}</span></span>
            <span className="stack" style={{ gap: 2 }}><span className="small muted">Volume</span><span className="head" style={{ fontSize: 18, fontWeight: 800 }}>{t.cbmT}</span></span>
          </div>
          <div className="glass card"><PhotoGrid shipmentId={ship.id} editable /></div>
          <label className="field" style={{ fontWeight: 400 }}>Catatan untuk admin (opsional)<input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: 2 resi digabung ke kardus 1" /></label>
          <button className="btn btn-primary press" disabled={busy || !ready} onClick={save}>{busy ? 'Menyimpan…' : 'Simpan hasil repack'}</button>
        </div>
      )}
      {saved && (
        <section className="glass card-lg stack rise" style={{ borderLeft: '4px solid var(--green)', maxWidth: 640 }}>
          <span className="b" style={{ fontSize: 16, color: 'var(--green)' }}>Tersimpan {saved}</span>
          <span style={{ fontSize: 14 }}>{t.n} kardus · {t.kgT} · {num(t.cbm, 3)} CBM</span>
          <span className="sm muted" style={{ lineHeight: 1.5 }}>Data dan foto ini sudah tampil di akun customer {item.code} dan di menu Repack &amp; kirim admin.</span>
          <PhotoGrid shipmentId={ship!.id} editable />
          <button className="btn press" onClick={onBack}>{embedded ? 'Selesai' : 'Kembali ke daftar'}</button>
        </section>
      )}
    </>
  );
}

// ---------------- Akun ----------------
export function AkunStaf({ shell: S = GudangShell }: { shell?: (p: { children: ReactNode }) => ReactNode }) {
  const { profile, session } = useAuth();
  const roleLabel = { warehouse: 'Staf gudang', admin: 'Admin', super_admin: 'Super Admin', customer: 'Customer' }[profile?.role || 'customer'];
  return (
    <S>
      <h1 className="page-title rise">Akun</h1>
      <div className="stack" style={{ maxWidth: 560 }}>
        <section className="glass-dark sheen card-lg row rise" style={{ gap: 14 }}>
          <Avatar name={profile?.full_name} />
          <span className="stack" style={{ gap: 4 }}><span style={{ fontSize: 18, fontWeight: 700 }}>{profile?.full_name}</span><span className="sm" style={{ color: '#D4D4D4' }}>{roleLabel}</span></span>
        </section>
        <section className="glass rise" style={{ borderRadius: 20, padding: '6px 18px' }}>
          <div className="between" style={{ padding: '11px 0', fontSize: 14 }}><span className="muted">Login</span><span className="b">{session?.user.email?.endsWith('@hp.aplcargo.asia') ? prettyPhone(profile?.phone || '') : session?.user.email}</span></div>
          <div style={{ borderTop: '1px solid var(--line)' }}><PasswordForm /></div>
        </section>
        <LogoutButton />
      </div>
    </S>
  );
}
