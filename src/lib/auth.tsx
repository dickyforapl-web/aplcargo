import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { normPhone, phoneToEmail } from './format';
import type { Profile } from './types';

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  marking: string | null;
  /** false selama marking belum dikonfirmasi admin */
  markingApproved: boolean;
  loading: boolean;
  signIn: (id: string, password: string) => Promise<void>;
  signUp: (d: { full_name: string; phone: string; password: string; marking: string; address: string; city: string }) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [marking, setMarking] = useState<string | null>(null);
  const [markingApproved, setMarkingApproved] = useState(true);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); setMarking(null); return; }
    const [{ data: p }, { data: m }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', s.user.id).single(),
      supabase.from('markings').select('code, approved_at').eq('customer_id', s.user.id).maybeSingle(),
    ]);
    setProfile((p as Profile) ?? null);
    setMarking(m?.code ?? null);
    setMarkingApproved(!m || !!m.approved_at);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await load(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      // jangan await di dalam callback (anjuran Supabase), jalankan sesudahnya
      setTimeout(() => { load(s); }, 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const value: AuthState = {
    session, profile, marking, markingApproved, loading,
    async signIn(id, password) {
      const email = id.includes('@') ? id.trim().toLowerCase() : phoneToEmail(id);
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await load(data.session);
    },
    async signUp(d) {
      const { data, error } = await supabase.auth.signUp({
        email: phoneToEmail(d.phone),
        password: d.password,
        options: { data: { full_name: d.full_name.trim(), phone: normPhone(d.phone), marking: d.marking.toUpperCase().trim(), address: d.address.trim(), city: d.city.trim() } },
      });
      if (error) throw error;
      if (!data.session) throw new Error('Pendaftaran tersimpan, tetapi login otomatis gagal. Matikan "Confirm email" di Supabase lalu coba masuk.');
      await load(data.session);
    },
    async signOut() { await supabase.auth.signOut(); setProfile(null); setMarking(null); },
    async refresh() { await load(session); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth di luar AuthProvider');
  return c;
}

export const homeFor = (role?: string | null) =>
  role === 'warehouse' || role === 'admin' || role === 'super_admin' ? '/admin' : '/';
