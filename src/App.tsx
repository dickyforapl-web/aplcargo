import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { homeFor, useAuth } from './lib/auth';
import { configured } from './lib/supabase';
import type { Role } from './lib/types';
import { Spinner } from './components/ui';
import { Login, NotConfigured } from './pages/auth/Auth';
import Home from './pages/customer/Home';
import ResiPage from './pages/customer/ResiPage';
import AddResi from './pages/customer/AddResi';
import Guide from './pages/customer/Guide';
import Profile from './pages/customer/Profile';
import Scan from './pages/gudang/Scan';
import { Riwayat } from './pages/gudang/Gudang';
import { AdminShell, CustomerAdmin, Dashboard, InfoAdmin, Lainnya, MarkingDetail, Pengguna, RepackAdmin, SemuaResi, TakDikenalAdmin } from './pages/admin/Admin';
import { useAdminNav } from './components/navs';

function AdminScan() { return <Scan nav={useAdminNav()} unknownPath="/admin/tak-dikenal" />; }

function Guard({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { session, profile, loading } = useAuth();
  const loc = useLocation();
  if (loading || (session && !profile)) return <div className="loading-screen bg"><Spinner /></div>;
  if (!session) return <Navigate to="/masuk" replace state={{ from: loc.pathname }} />;
  if (!profile!.active) return <div className="loading-screen bg"><div className="glass card-lg">Akun ini dinonaktifkan. Hubungi admin.</div></div>;
  if (!roles.includes(profile!.role)) return <Navigate to={homeFor(profile!.role)} replace />;
  return <>{children}</>;
}
const C: Role[] = ['customer'];
// 'warehouse' lama diperlakukan sama dengan admin
const A: Role[] = ['warehouse', 'admin', 'super_admin'];
const SA: Role[] = ['super_admin'];

export default function App() {
  if (!configured) return <NotConfigured />;
  return (
    <Routes>
      <Route path="/masuk" element={<Login />} />
      <Route path="/daftar" element={<Navigate to="/masuk" replace />} />
      <Route path="/" element={<Guard roles={C}><Home /></Guard>} />
      <Route path="/resi" element={<Guard roles={C}><ResiPage /></Guard>} />
      <Route path="/resi/tambah" element={<Guard roles={C}><AddResi /></Guard>} />
      <Route path="/panduan/:topic?" element={<Guard roles={C}><Guide /></Guard>} />
      <Route path="/profil" element={<Guard roles={C}><Profile /></Guard>} />
      {/* staf gudang digabung ke admin; alamat lama diarahkan */}
      <Route path="/gudang" element={<Navigate to="/admin/scan" replace />} />
      <Route path="/gudang/repack" element={<Navigate to="/admin/repack" replace />} />
      <Route path="/gudang/tak-dikenal" element={<Navigate to="/admin/tak-dikenal" replace />} />
      <Route path="/gudang/*" element={<Navigate to="/admin" replace />} />
      <Route path="/admin" element={<Guard roles={A}><Dashboard /></Guard>} />
      <Route path="/admin/riwayat" element={<Guard roles={A}><Riwayat shell={AdminShell} /></Guard>} />
      <Route path="/admin/scan" element={<Guard roles={A}><AdminScan /></Guard>} />
      <Route path="/admin/marking/:code" element={<Guard roles={A}><MarkingDetail /></Guard>} />
      <Route path="/admin/resi" element={<Guard roles={A}><SemuaResi /></Guard>} />
      <Route path="/admin/tak-dikenal" element={<Guard roles={A}><TakDikenalAdmin /></Guard>} />
      <Route path="/admin/customer" element={<Guard roles={A}><CustomerAdmin /></Guard>} />
      <Route path="/admin/repack" element={<Guard roles={A}><RepackAdmin /></Guard>} />
      <Route path="/admin/info" element={<Guard roles={A}><InfoAdmin /></Guard>} />
      <Route path="/admin/lainnya" element={<Guard roles={A}><Lainnya /></Guard>} />
      <Route path="/admin/pengguna" element={<Guard roles={SA}><Pengguna /></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
