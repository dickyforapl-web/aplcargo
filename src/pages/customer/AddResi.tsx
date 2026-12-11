import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { errText, supabase } from '../../lib/supabase';
import { FREE_RESI, MAX_RESI, RESI_FEE_RMB, TRACKING_RE, extraResi, normTracking } from '../../lib/format';
import { guessCourier } from '../../lib/tracking';
import { Icon, useToast } from '../../components/ui';
import { CustShell } from './Home';
import { useAuth } from '../../lib/auth';
import { PendingMarking } from '../../components/PendingMarking';

export default function AddResi() {
  const { markingApproved } = useAuth();
  const nav = useNavigate();
  const say = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<string[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => { supabase.from('resi').select('id', { count: 'exact', head: true }).is('shipment_id', null).then(({ count }) => setOpen(count ?? 0)); }, []);

  const all = [...new Set(text.split(/[\s,;]+/).map(normTracking).filter(Boolean))];
  const bad = all.filter((x) => !TRACKING_RE.test(x));
  const list = all.filter((x) => TRACKING_RE.test(x));
  const cur = open ?? 0;
  const room = Math.max(0, MAX_RESI - cur);
  const after = cur + Math.min(list.length, room);
  const paidNew = extraResi(after) - extraResi(cur);

  async function paste() {
    try { const t = await navigator.clipboard.readText(); setText(text ? text.trimEnd() + '\n' + t : t); }
    catch { say('Tidak bisa membaca clipboard. Tekan lama di kolom lalu pilih Tempel.'); }
  }

  async function save() {
    if (!list.length) return;
    if (list.length > room) return say(room ? `Trip ini tinggal ${room} resi lagi (maksimal ${MAX_RESI}). Kurangi nomor resinya.` : `Trip ini sudah ${MAX_RESI} resi, batas maksimal. Resi berikutnya masuk trip selanjutnya setelah repack.`);
    setBusy(true); setErrs([]);
    const fails: string[] = []; let ok = 0;
    for (const no of list) {
      const { error } = await supabase.from('resi').insert({ tracking_no: no, courier: guessCourier(no) || null } as never);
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
      <div className="stack" style={{ maxWidth: 640 }}>
        <label className="glass card field rise">
          <span className="between">Nomor resi<button type="button" className="btn press" style={{ height: 34, fontSize: 13 }} onClick={paste}><Icon name="copy" size={16} />Tempel</button></span>
          <textarea className="input head" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={'SF1402955512037\n75391200348812'} style={{ fontWeight: 600, fontSize: 16 }} autoCapitalize="characters" spellCheck={false} />
          <span className="hint" style={{ color: bad.length ? 'var(--red)' : list.length ? 'var(--green)' : undefined }}>
            {bad.length ? `${bad.length} nomor formatnya tidak dikenali: ${bad.slice(0, 3).join(', ')}` : list.length ? `${list.length} nomor siap disimpan` : 'Salin nomor resi dari aplikasi belanja lalu tempel di sini, atau ketik. Lebih dari satu: pisahkan dengan baris baru.'}
          </span>
        </label>
        {open !== null && <TripInfo cur={cur} adding={list.length} room={room} paidNew={paidNew} />}
        {errs.length > 0 && <div className="note-red">{errs.map((e) => <div key={e}>{e}</div>)}</div>}
        <button className="btn btn-primary btn-block press" disabled={!list.length || busy || list.length > room} onClick={save}>{busy ? 'Menyimpan…' : list.length ? `Simpan ${list.length} resi` : 'Simpan'}</button>
      </div>
    </CustShell>
  );
}

/** Kuota resi trip berjalan: 10 gratis, ke-11 dst berbayar, maksimal 25. */
function TripInfo({ cur, adding, room, paidNew }: { cur: number; adding: number; room: number; paidNew: number }) {
  const pct = Math.min(100, (cur / MAX_RESI) * 100);
  const addPct = Math.min(100 - pct, (Math.min(adding, room) / MAX_RESI) * 100);
  const over = adding > room;
  return (
    <div className="glass card stack rise" style={{ gap: 8 }}>
      <div className="between sm"><span className="b">Trip ini: {cur} dari {MAX_RESI} resi</span><span className="muted">{FREE_RESI} gratis</span></div>
      <div className="bar" style={{ position: 'relative' }}>
        <span style={{ width: pct + '%' }} />
        <span style={{ position: 'absolute', left: pct + '%', top: 0, bottom: 0, width: addPct + '%', background: 'rgba(245,158,11,.45)', borderRadius: 0 }} />
        <i style={{ position: 'absolute', left: (FREE_RESI / MAX_RESI) * 100 + '%', top: -3, bottom: -3, width: 2, background: 'var(--ink)', opacity: .35 }} />
      </div>
      {over ? <span className="small" style={{ color: 'var(--red)', lineHeight: 1.5 }}>{room ? `Tinggal ${room} resi lagi untuk trip ini. Kurangi ${adding - room} nomor.` : `Trip ini sudah penuh. Resi berikutnya bisa diinput setelah repack.`}</span>
        : paidNew > 0 ? <span className="small" style={{ color: 'var(--orange-text)', lineHeight: 1.5 }}>{paidNew} resi ini melewati {FREE_RESI} resi gratis, dikenakan {RESI_FEE_RMB} RMB per resi ({paidNew * RESI_FEE_RMB} RMB).</span>
        : <span className="small muted" style={{ lineHeight: 1.5 }}>Resi ke-{FREE_RESI + 1} dan seterusnya {RESI_FEE_RMB} RMB per resi. Maksimal {MAX_RESI} resi per trip.</span>}
    </div>
  );
}
