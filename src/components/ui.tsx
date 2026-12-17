import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { STATUS, asset, PARTIAL } from '../lib/format';
import type { ResiStatus } from '../lib/types';
import { supabase } from '../lib/supabase';

// ---------------- ikon ----------------
const P: Record<string, ReactNode> = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  box: <><path d="M21 8l-9-5-9 5v8l9 5 9-5z" /><path d="M3 8l9 5 9-5M12 13v8" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  pin: <><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>,
  grid: <><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>,
  scan: <path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3M7 12h10" />,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  list: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2.4.6 4 2.3 4 5.2" /></>,
  truck: <><path d="M1 5h14v11H1zM15 9h4l3 3v4h-7" /><circle cx="5.5" cy="18.5" r="2" /><circle cx="18.5" cy="18.5" r="2" /></>,
  mega: <path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1zM17 8a5 5 0 0 1 0 8" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>,
  back: <path d="M15 6l-6 6 6 6" />,
  chev: <path d="M9 6l6 6-6 6" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  bolt: <path d="M9 2h6l-1 7h4l-8 13 1-9H7z" />,
  text: <path d="M4 7V4h16v3M9 20h6M12 4v16" />,
  key: <><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M7 14h10" /></>,
  image: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="M21 17l-5-5-8 7" /></>,
  wa: <path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.2-4.5A9 9 0 1 1 21 12z" />,
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  copy: <><rect x="8" y="8" width="13" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
};
export function Icon({ name, size = 22, color = 'currentColor', sw = 2 }: { name: string; size?: number; color?: string; sw?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[name]}
    </svg>
  );
}

export const Pill = ({ fg, bg, children }: { fg: string; bg: string; children: ReactNode }) => (
  <span className="pill" style={{ color: fg, background: bg }}>{children}</span>
);
export const StatusPill = ({ s, partial }: { s: ResiStatus; partial?: boolean }) => partial ? <Pill fg={PARTIAL.fg} bg={PARTIAL.bg}>{PARTIAL.label}</Pill> : <Pill fg={STATUS[s].fg} bg={STATUS[s].bg}>{STATUS[s].label}</Pill>;
export const Spinner = () => <span className="spinner" role="status" aria-label="Memuat" />;
export const Empty = ({ children }: { children: ReactNode }) => <div className="empty glass">{children}</div>;
export const Loading = () => <div className="row" style={{ justifyContent: 'center', padding: 30 }}><Spinner /></div>;

// ---------------- toast ----------------
const ToastCtx = createContext<(m: string) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const t = useRef<number>(undefined);
  const say = useCallback((m: string) => {
    setMsg(m); window.clearTimeout(t.current); t.current = window.setTimeout(() => setMsg(null), 2800);
  }, []);
  return (
    <ToastCtx.Provider value={say}>
      {children}
      {msg && <div className="toast glass-dark up" role="status">{msg}</div>}
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ---------------- sheet (bawah di HP, kanan di desktop) ----------------
export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <section className="sheet up" role="dialog" aria-modal="true" aria-label={label}>
        <div className="between">
          <span style={{ width: 32 }} />
          <span className="sheet-handle" />
          <button className="iconbtn press" onClick={onClose} aria-label="Tutup" style={{ width: 32, height: 32, background: 'rgba(20,20,20,.07)' }}><Icon name="close" size={16} /></button>
        </div>
        {children}
      </section>
    </>
  );
}

// ---------------- shell ----------------
export interface NavItem { to: string; label: string; icon: string; center?: boolean; badge?: number; end?: boolean; mobile?: boolean; desktop?: boolean }
export function Shell({ nav, right, children, dark }: { nav: NavItem[]; right?: ReactNode; children: ReactNode; dark?: boolean }) {
  return (
    <div className={dark ? 'app' : 'app bg'}>
      {!dark && (
        <header className="topbar glass">
          <Link to={nav[0]?.to || '/'} aria-label="Beranda"><img className="logo" src={asset('logo.png')} alt="APL Trading and Logistics" /></Link>
          <nav className="topnav" aria-label="Menu">
            {nav.filter((n) => n.desktop !== false).map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => 'navpill press' + (isActive ? ' active' : '')}>
                {n.label}{n.badge ? <span className="pill" style={{ background: 'var(--orange)', padding: '1px 7px', fontSize: 11 }}>{n.badge}</span> : null}
              </NavLink>
            ))}
          </nav>
          <div className="topright">{right}</div>
        </header>
      )}
      {children}
      <nav className="bottomnav glass" aria-label="Menu utama">
        {nav.filter((n) => n.mobile !== false).map((n) =>
          n.center ? (
            <NavLink key={n.to} to={n.to} className="bn-center press" aria-label={n.label}><Icon name={n.icon} size={24} sw={2.6} /></NavLink>
          ) : (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => 'bn-item press' + (isActive ? ' active' : '')}>
              <span className="ic"><Icon name={n.icon} />{n.badge ? <span className="badge">{n.badge}</span> : null}</span>
              {n.label}
            </NavLink>
          ),
        )}
      </nav>
    </div>
  );
}
export const Content = ({ children }: { children: ReactNode }) => <main className="content stack">{children}</main>;
export const Avatar = ({ name }: { name?: string | null }) => {
  const t = (name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return <span style={{ width: 38, height: 38, borderRadius: 19, background: 'var(--ink)', color: 'var(--yellow)', fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{t}</span>;
};
export const BackLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="row press" style={{ textDecoration: 'none', fontWeight: 600, fontSize: 14, gap: 4 }}><Icon name="back" size={18} />{children}</Link>
);

// ---------------- data ----------------
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn); fnRef.current = fn;
  const reload = useCallback(async () => {
    try { setError(null); setData(await fnRef.current()); } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setLoading(true); reload(); }, deps);
  return { data, error, loading, reload, setData };
}

/** Muat ulang saat ada perubahan di tabel (Supabase Realtime). */
export function useLive(tables: string[], onChange: () => void, filter?: string) {
  const cb = useRef(onChange); cb.current = onChange;
  useEffect(() => {
    let ch = supabase.channel('live-' + tables.join('-') + (filter || '') + Math.random().toString(36).slice(2));
    for (const t of tables) ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: t, ...(filter ? { filter } : {}) }, () => cb.current());
    ch.subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [tables.join(','), filter]);
}

export function must<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

export function Timeline({ steps }: { steps: { t: string; d?: string; done: boolean }[] }) {
  return (
    <div className="timeline">
      {steps.map((s, i) => (
        <div key={i} className={'tl' + (s.done ? ' done' : '') + (steps[i + 1]?.done ? ' next-done' : '')}>
          <div className="dotcol"><span className="dot" />{i < steps.length - 1 && <span className="line" />}</div>
          <div className="txt"><span style={{ fontSize: 14, fontWeight: 600, color: s.done ? 'var(--ink)' : 'var(--muted)' }}>{s.t}</span>{s.d && <span className="small muted">{s.d}</span>}</div>
        </div>
      ))}
    </div>
  );
}

/** Pengatur angka kecil: [-] n [+] */
export function Stepper({ value, min = 1, max = 99, onChange, disabled, label, live }: { value: number; min?: number; max?: number; onChange: (n: number) => void; disabled?: boolean; label: string; live?: boolean }) {
  // angka di tengah bisa diketik langsung, misalnya 12 koli tanpa tekan + berkali-kali
  const [txt, setTxt] = useState(String(value));
  useEffect(() => { setTxt(String(value)); }, [value]);
  const commit = () => {
    const n = Math.round(Number(txt));
    if (!Number.isFinite(n) || txt.trim() === '') return setTxt(String(value));
    const c = Math.min(max, Math.max(min, n));
    setTxt(String(c));
    if (c !== value) onChange(c);
  };
  const dirty = !live && txt !== String(value);
  return (
    <span className="row" style={{ gap: 6 }} role="group" aria-label={label}>
      <button type="button" className="btn btn-sm press" style={{ width: 36, padding: 0 }} disabled={disabled || value <= min} onClick={() => onChange(value - 1)} aria-label="Kurangi">−</button>
      <input className="head" type="text" inputMode="numeric" pattern="[0-9]*" enterKeyHint="done" aria-label={label} value={txt} disabled={disabled}
        onChange={(e) => { const t = e.target.value.replace(/\D/g, '').slice(0, 2); setTxt(t); if (live && t) onChange(Math.min(max, Math.max(min, Number(t)))); }} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
        onFocus={(e) => e.target.select()}
        style={{ width: 44, height: 36, textAlign: 'center', fontWeight: 800, fontSize: 17, border: '1px solid var(--line, rgba(20,20,20,.12))', borderRadius: 10, background: 'rgba(255,255,255,.8)', padding: 0 }} />
      {dirty
        ? <button type="button" className="btn btn-sm btn-primary press" style={{ padding: '0 12px', height: 36 }} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={commit}>Simpan</button>
        : <button type="button" className="btn btn-sm press" style={{ width: 36, padding: 0 }} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} aria-label="Tambah">+</button>}
    </span>
  );
}

// isi koli tiba dan jumlah seharusnya, lalu tekan Simpan
export function KoliEditor({ koliIn, koli, onSave, inLabel = 'Ketik jumlah kardus yang masuk' }: { koliIn: number; koli: number; onSave: (koliIn: number, koli: number) => Promise<boolean>; inLabel?: string }) {
  const [dIn, setDIn] = useState(Math.max(1, koliIn));
  const [dTot, setDTot] = useState(Math.max(koli, koliIn, 1));
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => { setDIn(Math.max(1, koliIn)); setDTot(Math.max(koli, koliIn, 1)); }, [koliIn, koli]);
  const dirty = dIn !== Math.max(1, koliIn) || dTot !== Math.max(koli, koliIn, 1);
  const setIn = (n: number) => { setSaved(false); setDIn(n); if (n > dTot) setDTot(n); };
  const setTot = (n: number) => { setSaved(false); setDTot(Math.max(n, dIn)); };
  async function save() {
    (document.activeElement as HTMLElement | null)?.blur?.();
    setBusy(true); const ok = await onSave(dIn, Math.max(dTot, dIn)); setBusy(false);
    if (ok) setSaved(true);
  }
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="between" style={{ gap: 10 }}><span className="stack" style={{ gap: 0 }}><span className="sm b">Koli tiba</span><span className="small muted">{inLabel}</span></span><Stepper live value={dIn} min={1} disabled={busy} onChange={setIn} label="Koli tiba" /></div>
      <div className="between" style={{ gap: 10 }}><span className="sm b">Jumlah seharusnya</span><Stepper live value={dTot} min={dIn} disabled={busy} onChange={setTot} label="Jumlah koli seharusnya" /></div>
      <button type="button" className={'btn press ' + (dirty ? 'btn-primary' : '')} disabled={busy} onMouseDown={(e) => e.preventDefault()} onClick={save}>
        {busy ? 'Menyimpan…' : dirty ? `Simpan: ${dIn} dari ${Math.max(dTot, dIn)} koli` : saved ? '✓ Tersimpan' : `Simpan koli (${dIn} dari ${Math.max(dTot, dIn)})`}
      </button>
    </div>
  );
}
