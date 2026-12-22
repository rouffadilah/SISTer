# Audit Awal SISTer

Tanggal: 23 Desember 2026  
Cakupan: pemeriksaan statis awal terhadap `AGENTS.md`, `package.json`, `README-ID.md`, panduan tema, panduan deployment, blueprint, dan SQL yang tersedia di branch kerja.  
Status: **temuan awal; belum merupakan audit keamanan menyeluruh**.

## Ringkasan

- Produk tetap bernama **SISTer**.
- Branch pemeriksaan: `nextgen/rebuild-foundation`. Branch `main` dan database tidak diubah.
- Stack terdeteksi: Next.js 16.4.3, React 19.3.0, TypeScript 5, Tailwind CSS 4, Supabase SSR dan Supabase JS.
- Skrip package yang tersedia hanya `dev`, `build`, `start`, dan `lint`. Belum terlihat skrip typecheck, unit test, integration test, atau E2E pada `package.json`.
- Panduan lama mengandalkan `NEXT_PUBLIC_SCHOOL_SLUG` untuk konteks satu sekolah. Pola ini tidak boleh menjadi otoritas tenant pada SaaS multi-sekolah.

## Temuan yang perlu ditangani

### 1. Model data lama belum membuktikan isolasi tenant yang kuat

Pada SQL `kelas-siswa.sql`, tabel `classes` dan `students` memiliki `school_id`, tetapi beberapa relasi menggunakan foreign key satu kolom saja. Contohnya:
- `classes.homeroom_membership_id` mengarah ke membership tanpa constraint yang memastikan `school_id` sama.
- `students.class_id` dan `students.membership_id` belum seluruhnya dibatasi dengan foreign key komposit yang mengikat relasi pada sekolah yang sama.

Risiko: integritas lintas-tenant belum ditegakkan sepenuhnya pada level constraint database. RLS tetap penting, tetapi tidak menggantikan constraint relasional. Sebelum pilot multi-sekolah, relasi tersebut perlu dirancang ulang dan diuji dengan skenario lintas sekolah.

### 2. SQL lama belum boleh dijalankan ulang di database yang belum diidentifikasi

Dokumentasi SQL sendiri menyatakan bahwa tabel prasyarat harus tersedia. Status proyek Supabase yang sedang dipakai—produksi, staging, atau gabungan—belum terkonfirmasi. Karena itu, tidak ada SQL yang dijalankan dan tidak ada perubahan database yang dilakukan.

### 3. Belum ada bukti pengujian otomatis yang memadai

Dari `package.json`, skrip yang terdaftar belum mencakup typecheck atau test. Ini bukan bukti bahwa tidak ada test sama sekali, tetapi pipeline kualitas belum dapat diverifikasi dari file tersebut. Perlu inventarisasi konfigurasi CI dan test yang ada sebelum menambah fitur.

### 4. Panduan deployment mengingatkan batas paket hosting

Dokumentasi repo menyebut Vercel Hobby ditujukan untuk penggunaan personal/non-komersial. Sebelum SISTer dijual atau digunakan resmi oleh sekolah, biaya dan ketentuan hosting perlu diverifikasi kembali berdasarkan paket yang benar-benar digunakan.

## Keputusan teknis sementara

1. Jangan ubah `main`, database Supabase, environment variables, atau deployment produksi.
2. Pertahankan brand dan identitas visual SISTer yang sudah ada.
3. Lanjutkan implementasi hanya pada branch kerja.
4. Jadikan staging Supabase terpisah sebagai prasyarat migrasi dan uji RLS.
5. Prioritaskan model tenant, constraint komposit, RLS, dan pengujian isolasi dua sekolah sebelum membangun modul akademik.

## Belum diperiksa

- Status aktual Supabase dan isi database live.
- Seluruh source code aplikasi dan konfigurasi CI.
- Hasil `npm run lint`, typecheck, build, dan test.
- Kebijakan RLS aktual di database.
- Environment variables Vercel. Secret tidak dibaca atau ditampilkan.

## Gerbang sebelum implementasi

Implementasi skema multi-tenant baru dimulai setelah:
- proyek staging Supabase teridentifikasi dan dapat digunakan;
- struktur database aktual telah dicocokkan dengan migrasi;
- daftar tabel dan kebijakan RLS terinventarisasi;
- tersedia pengujian yang membuktikan Sekolah A tidak dapat membaca atau mengubah data Sekolah B.
