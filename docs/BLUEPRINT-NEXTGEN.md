# SISTer NextGen — Blueprint Teknis

Status: rancangan fondasi, belum diterapkan ke database produksi.
Branch kerja: `nextgen/rebuild-foundation`
Baseline produksi yang dilindungi: `main`

## 1. Tujuan produk

SISTer NextGen adalah platform manajemen sekolah multi-tenant. Satu aplikasi melayani banyak sekolah, tetapi setiap sekolah hanya dapat mengakses data miliknya sendiri. Platform harus dapat dikonfigurasi per sekolah tanpa membuat salinan aplikasi untuk setiap pelanggan.

Prinsip:
- Tenant isolation ditegakkan di PostgreSQL melalui Row Level Security (RLS), bukan hanya filter di UI.
- Semua tabel operasional tenant memiliki `school_id`.
- Hak akses platform dipisahkan dari hak akses di dalam sekolah.
- Fitur dikembangkan sebagai modul domain dengan batas yang jelas.
- Perubahan database bersifat versioned, dapat diaudit, dan tidak merusak data lama.
- Tidak ada data siswa/guru nyata di lingkungan demo.

## 2. Arsitektur aplikasi

| Lapisan | Pilihan | Tanggung jawab |
|---|---|---|
| Web app | Next.js App Router + React + TypeScript | UI, routing, server components/actions |
| UI system | Tailwind CSS + komponen SISTer | Design system responsif dan aksesibel |
| Identity | Supabase Auth | Login, verifikasi, pemulihan akun |
| Data | Supabase PostgreSQL | Data transaksi, relasi, constraint |
| Authorization | PostgreSQL RLS + role checks | Isolasi tenant dan izin operasi |
| Files | Supabase Storage | Dokumen dengan policy berbasis tenant |
| Hosting | Vercel | Preview per branch dan production |
| Source control | GitHub | Branch, review, CI, release |

Alur request:
1. Pengguna login melalui Supabase Auth.
2. Server memvalidasi identitas dan sesi.
3. Server menyelesaikan keanggotaan sekolah aktif.
4. Role dan izin diperiksa di server.
5. Query ke tabel tenant dilindungi RLS menggunakan `auth.uid()` dan membership aktif.
6. UI hanya menampilkan tindakan yang diizinkan; UI bukan batas keamanan.

## 3. Model multi-tenant

Entitas inti yang direncanakan:

- `schools`: identitas tenant, slug, status, zona waktu, konfigurasi dasar.
- `school_domains`: domain/subdomain khusus sekolah (opsional).
- `profiles`: profil global pengguna, tidak menyimpan role sekolah.
- `school_memberships`: hubungan pengguna dengan sekolah, status pending/active/suspended.
- `platform_roles`: peran operator platform (mis. platform_owner/support), terpisah dari sekolah.
- `roles`: katalog role dalam sekolah.
- `membership_roles`: satu atau lebih role yang dimiliki membership.
- `permissions` dan `role_permissions`: izin granular untuk pengembangan bertahap.
- `school_settings`: pengaturan per tenant.
- `audit_logs`: catatan aktivitas sensitif, termasuk aktor, tenant, tindakan, target, waktu, dan metadata terbatas.
- `subscription_plans`, `school_subscriptions`, `feature_entitlements`: paket dan akses modul bila monetisasi SaaS diaktifkan.

Aturan data:
- Gunakan UUID sebagai primary key.
- Tabel domain tenant menyertakan `school_id NOT NULL`.
- Foreign key antar-entitas tenant sebaiknya memakai constraint komposit yang memastikan relasi tidak lintas sekolah.
- Indeks dimulai dari `school_id` untuk query tenant, lalu kolom filter/sort yang sering digunakan.
- Unique constraint data sekolah harus berbentuk per-tenant, misalnya `UNIQUE (school_id, nis)`, bukan unik global.
- Soft delete hanya untuk data yang perlu dipulihkan; data sensitif memiliki kebijakan retensi yang jelas.
- Jangan mengandalkan `NEXT_PUBLIC_SCHOOL_SLUG` sebagai identitas tenant tunggal. Tenant diselesaikan dari host/domain atau konteks membership yang tervalidasi.

## 4. Isolasi dan keamanan

Wajib sebelum pilot multi-sekolah:
- RLS aktif pada seluruh tabel tenant.
- Policy SELECT/INSERT/UPDATE/DELETE memeriksa membership aktif dan role yang sesuai.
- Uji negatif: pengguna Sekolah A tidak dapat membaca, mengubah, menghapus, atau menebak data Sekolah B melalui API langsung.
- Jangan pernah mengirim Supabase service-role key ke browser atau variabel `NEXT_PUBLIC_*`.
- Server action/API memvalidasi input, autentikasi, tenant, dan otorisasi ulang.
- Perubahan role, approval membership, ekspor data, dan akses dukungan tercatat di audit log.
- Akses dukungan platform bersifat eksplisit, terbatas, beralasan, dan tercatat; bukan akses diam-diam lintas tenant.
- Storage path mengikuti pola tenant dan dilindungi policy.
- Rate limit untuk login, undangan, dan endpoint sensitif.
- Rahasia disimpan di environment Vercel/Supabase, bukan Git.

## 5. Peta modul produk

### Platform & administrasi
1. Identitas sekolah dan konfigurasi tenant.
2. Pengguna, undangan, membership, role, dan permission.
3. Tahun ajaran, semester, jenjang, jurusan/program, rombel.
4. Audit log, notifikasi, pengaturan, dan pusat bantuan.

### Data induk
5. Siswa dan wali/orang tua.
6. Guru dan tenaga kependidikan.
7. Mata pelajaran, kurikulum, kelas, dan penugasan.

### Akademik
8. Jadwal pelajaran dan kalender akademik.
9. Presensi siswa dan pegawai.
10. Penilaian, asesmen, leger, dan rapor.
11. Kenaikan kelas, kelulusan, dan riwayat akademik.

### Operasional sekolah
12. Tata usaha dan surat-menyurat.
13. Keuangan sekolah (tagihan, pembayaran, rekonsiliasi, laporan).
14. Sarana-prasarana dan inventaris.
15. Perpustakaan dan peminjaman.

### Pembelajaran & komunikasi
16. LMS: kelas digital, materi, tugas, dan pengumpulan.
17. CBT: bank soal, jadwal ujian, pelaksanaan, penilaian.
18. Portal orang tua/siswa.
19. Pengumuman, pesan, dan notifikasi.

### Insight
20. Dashboard pimpinan.
21. Laporan operasional dan akademik.
22. Analitik tren dan peringatan dini (setelah kualitas data memadai).

Setiap modul harus memiliki definisi pengguna, alur kerja, tabel, izin, validasi, laporan, dan kriteria penerimaan. Modul tidak dianggap selesai hanya karena halaman UI tersedia.

## 6. Struktur kode target

```text
src/
  app/
    (public)/
    (auth)/
    (school)/
      [schoolSlug]/
        dashboard/
        master-data/
        akademik/
        presensi/
        keuangan/
        pembelajaran/
        laporan/
    platform/
  components/
    ui/
    layout/
    navigation/
  features/
    identity/
    tenancy/
    users/
    students/
    staff/
    academic/
    attendance/
    finance/
    learning/
    cbt/
    reports/
  lib/
    supabase/
      client.ts
      server.ts
      middleware.ts
    auth/
    tenancy/
    permissions/
    validation/
  types/
supabase/
  migrations/
  seed/
  tests/
docs/
  architecture/
  modules/
  runbooks/
```

Struktur ini adalah target organisasi kode, bukan instruksi untuk memindahkan semua file sekaligus. Migrasi dilakukan per domain agar perubahan bisa diuji dan ditinjau.

## 7. Tahapan delivery

| Tahap | Hasil | Gerbang selesai |
|---|---|---|
| 0. Safety & discovery | Branch terpisah, inventaris sistem, baseline build, peta data | Main tidak berubah; konfigurasi produksi diketahui tanpa membocorkan secret |
| 1. Foundation | Design tokens, app shell, auth, tenant resolver, permission service | Login dan resolusi tenant teruji |
| 2. Multi-tenant core | Skema sekolah, membership, role, RLS, audit | Uji isolasi dua tenant lulus |
| 3. Master data | Tahun ajaran, kelas, siswa, guru, mapel | CRUD dan impor tervalidasi |
| 4. Academic operations | Jadwal, presensi, asesmen, rapor | Alur kerja dan laporan konsisten |
| 5. Business operations | Keuangan, surat, inventaris, perpustakaan | Rekonsiliasi dan audit dasar lulus |
| 6. Learning | LMS dan CBT | Alur guru-siswa dan hasil ujian tervalidasi |
| 7. Insights | Dashboard dan laporan | Angka cocok dengan data sumber |
| 8. Commercial readiness | Paket, onboarding, backup/restore, dokumentasi | Pilot sekolah terisolasi dan siap dievaluasi |

## 8. Strategi database dan migrasi

- Tahap awal memakai database Supabase non-produksi/staging yang terpisah.
- Inventarisasi schema aktual sebelum menulis migration.
- Migration diberi nomor dan hanya menambah/mengubah secara terkontrol.
- Untuk perubahan besar gunakan pola expand → backfill → validate → switch → contract.
- Tidak menjalankan DROP, truncate, reset, atau perubahan destruktif di produksi sebagai bagian dari tahap awal.
- Siapkan backup dan prosedur restore sebelum pilot.
- Seed hanya berisi data sintetis.
- Jangan menganggap SQL lama sebagai schema lengkap; cocokkan setiap objek dengan database aktual.

## 9. Kualitas dan observabilitas

CI minimal:
- TypeScript check.
- ESLint.
- Build Next.js.
- Unit test untuk tenant resolver, permission checks, dan validasi.
- Integration tests untuk RLS dan operasi data.
- E2E untuk login, onboarding sekolah, CRUD master data, dan alur utama.
- Uji responsive sekitar 390 px dan 1366 px.
- Pantau error server, latency query, kegagalan auth, dan penggunaan storage.

## 10. Keputusan yang belum boleh diasumsikan

Sebelum migrasi database atau aktivasi tenant baru, konfirmasi:
- Proyek Supabase mana yang production dan mana yang staging.
- Apakah data sekolah aktif saat ini harus dimigrasikan.
- Domain tenant yang dipilih: subdomain, custom domain, atau path.
- Daftar role dan izin final tiap jenis sekolah.
- Modul mana yang masuk paket komersial pertama.
- Kebijakan retensi, ekspor, dan penghapusan data.

## 11. Batas tahap pertama

Tahap pertama hanya menetapkan blueprint, branch kerja, inventaris awal, dan rencana pemeriksaan baseline. Belum mengubah branch `main`, database Supabase, atau deployment production. Implementasi kode dimulai setelah environment staging dan kondisi build terverifikasi.
