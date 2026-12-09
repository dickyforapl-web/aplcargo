# APL Cargo — sistem tracking resi (fase 1)

Aplikasi web (bisa dipasang di HP seperti aplikasi) untuk customer, staf gudang, admin, dan Super Admin APL Cargo.

- **Customer:** daftar dengan nomor HP + password + marking. Fiturnya: input resi manual atau dari screenshot (dibaca di HP, gambar tidak diunggah), pantau status, lihat hasil repack, panduan, profil.
- **Staf gudang:**
  - Scan barcode pakai kamera HP; ada juga baca teks dan ketik manual.
  - Riwayat scan, catat paket tak dikenal.
  - Repack: isi kardus, ukuran, berat. Hasilnya langsung tampil di akun customer.
- **Admin:** dashboard per marking, semua resi (tandai bermasalah), cocokkan paket tak dikenal, customer & marking (password sementara, ganti marking), repack & kirim, info gudang.
- **Super Admin:** semua fitur admin + akun staf dan peran.

Teknologi: Vite + React + TypeScript, Supabase (Postgres, Auth, Row Level Security, Realtime, Edge Function), di-hosting statis di Cloudflare Pages.

## 1. Supabase

1. Buat project di supabase.com, region **Southeast Asia (Singapore)**.
2. **Authentication → Sign In / Providers → Email**: matikan **Confirm email**. Login customer memakai nomor HP yang diubah menjadi alamat internal `62xxxx@hp.aplcargo.asia`, jadi tidak ada email yang dikirim.
3. **SQL Editor → New query**: jalankan berurutan semua file di `supabase/migrations/`, urut sesuai nama file.
4. Pasang Edge Function `admin-users` dan `cleanup-photos` (yang kedua dengan Verify JWT dimatikan), yang dipakai untuk password sementara dan akun staf. Pilih salah satu:
   - **Dashboard → Edge Functions → Deploy a new function → Via editor**: beri nama `admin-users`, tempel isi `supabase/functions/admin-users/index.ts`, lalu Deploy.
   - **Atau lewat CLI**: `npx supabase functions deploy admin-users --project-ref <ref>`.

   Kunci service role sudah tersedia otomatis di Edge Function. Jangan taruh kunci itu di kode atau di Cloudflare.
5. **Akun Super Admin pertama:**
   1. Daftar lewat aplikasi seperti customer biasa. Marking boleh diisi sembarang, misalnya `APL/ADMIN`.
   2. Di SQL Editor jalankan:
      ```sql
      update profiles set role = 'super_admin' where phone = '62812xxxxxxx';
      ```
   3. Setelah itu akun staf lain dibuat dari menu **Pengguna**.

## 2. Jalankan di komputer (opsional)

```bash
cp .env.example .env.local   # isi URL dan anon key dari Project Settings → API
npm install
npm run dev
```

## 3. Cloudflare Workers

**Workers & Pages → Create → Import a repository**, lalu pilih repo ini. Nama Worker: `aplcargo`, sama dengan `name` di `wrangler.jsonc`.

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Variabel build (**Settings → Build → Variables and secrets**): `VITE_ADMIN_WA` = nomor WhatsApp admin, format `62812…`. Alamat Supabase dan kunci publiknya sudah ada di `.env.production`.

`wrangler.jsonc` menyajikan folder `dist` dan mengarahkan semua alamat halaman ke aplikasi (`single-page-application`).

Kamera untuk scan hanya jalan di HTTPS. Alamat `*.workers.dev` dan domain sendiri di Cloudflare sudah HTTPS.

## Yang masih perlu diisi

- Tarif laut/udara, minimum, perkiraan hari, dan daftar barang terlarang: `src/pages/customer/Guide.tsx`, ditandai `[...]`.
- Pembagi berat volume udara: `VOL_DIVISOR` di `src/lib/format.ts`, sekarang 6000.
- Batas "lama belum tiba": `LATE_DAYS` di `src/lib/format.ts`, sekarang 7 hari.
- Notifikasi WhatsApp otomatis belum ada. Status sudah berubah langsung (realtime) di aplikasi.

## Catatan Supabase gratis

- Kuota: 500 MB database dan 50.000 pengguna aktif per bulan.
- Project dijeda setelah 7 hari tanpa aktivitas. Tidak ada backup otomatis, jadi ekspor database berkala dari Dashboard → Database → Backups / `pg_dump`.
