import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useLive, type NavItem } from './ui';
import { useAuth } from '../lib/auth';

export const CUST_NAV: NavItem[] = [
  { to: '/', label: 'Beranda', icon: 'home', end: true },
  { to: '/resi', label: 'Resi', icon: 'box', end: true },
  { to: '/resi/tambah', label: 'Tambah resi', icon: 'plus', center: true },
  { to: '/panduan', label: 'Panduan', icon: 'pin' },
  { to: '/profil', label: 'Profil', icon: 'user' },
];

export function useUnknownCount() {
  const [n, setN] = useState(0);
  const load = () => supabase.from('unknown_packages').select('id', { count: 'exact', head: true }).is('resolved_at', null).then(({ count }) => setN(count || 0));
  useEffect(() => { load(); }, []);
  useLive(['unknown_packages'], load);
  return n;
}

/** Marking customer yang belum dikonfirmasi admin. */
export function usePendingMarkingCount() {
  const [n, setN] = useState(0);
  const load = () => supabase.from('markings').select('code', { count: 'exact', head: true }).is('approved_at', null).then(({ count }) => setN(count || 0));
  useEffect(() => { load(); }, []);
  useLive(['markings'], load);
  return n;
}

/** Kiriman yang sudah direpack dan menunggu ditandai dikirim. */
export function useReadyToShipCount() {
  const [n, setN] = useState(0);
  const load = () => supabase.from('shipments').select('id', { count: 'exact', head: true }).eq('stage', 'selesai').then(({ count }) => setN(count || 0));
  useEffect(() => { load(); }, []);
  useLive(['shipments'], load);
  return n;
}

export function useAdminNav(): NavItem[] {
  const n = useUnknownCount();
  const r = useReadyToShipCount();
  const pm = usePendingMarkingCount();
  const { profile } = useAuth();
  const sa = profile?.role === 'super_admin';
  return [
    { to: '/admin', label: 'Dashboard', icon: 'grid', end: true },
    { to: '/admin/resi', label: 'Semua resi', icon: 'box' },
    { to: '/admin/scan', label: 'Scan', icon: 'scan', center: true, desktop: false },
    { to: '/admin/repack', label: 'Repack', icon: 'truck', badge: r },
    { to: '/admin/customer', label: 'Customer & marking', icon: 'users', badge: pm, mobile: false },
    { to: '/admin/tak-dikenal', label: 'Tak dikenal', icon: 'alert', badge: n, mobile: false },
    { to: '/admin/riwayat', label: 'Riwayat scan', icon: 'list', mobile: false },
    { to: '/admin/info', label: 'Info gudang', icon: 'mega', mobile: false },
    ...(sa ? [{ to: '/admin/pengguna', label: 'Pengguna', icon: 'shield', mobile: false }] : []),
    { to: '/admin/lainnya', label: 'Lainnya', icon: 'menu', desktop: false, badge: n + pm },
  ];
}
