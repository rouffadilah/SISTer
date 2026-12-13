-- SISTer: indeks tambahan untuk pola query halaman utama.
-- Jalankan sekali melalui Supabase SQL Editor pada project yang digunakan SISTer.
-- Aman dijalankan ulang. Tidak mengubah data, policy RLS, atau hak akses.
--
-- Indeks ini mengikuti filter dan pengurutan yang dipakai:
-- getViewer(), dashboard, manajemen pengguna, kelas, dan daftar siswa.

-- Pencarian keanggotaan pengguna saat membangun konteks sesi.
create index if not exists school_memberships_user_status_idx
  on public.school_memberships (user_id, status);

-- Daftar anggota sekolah dan antrean persetujuan admin.
create index if not exists school_memberships_school_status_created_idx
  on public.school_memberships (school_id, status, created_at desc);

-- Join peran ke keanggotaan dari getViewer() dan halaman manajemen pengguna.
create index if not exists membership_roles_membership_school_idx
  on public.membership_roles (membership_id, school_id);

-- Filter kelas per sekolah/tahun ajaran, sekaligus mendukung urutan tampilan.
create index if not exists classes_school_year_grade_name_idx
  on public.classes (school_id, academic_year, grade, name);

-- Daftar siswa aktif per sekolah yang diurutkan berdasarkan nama.
create index if not exists students_school_status_name_idx
  on public.students (school_id, status, full_name);

-- Daftar siswa aktif per kelas.
create index if not exists students_class_status_name_idx
  on public.students (class_id, status, full_name);

-- Setelah indeks dibuat, perbarui statistik planner PostgreSQL.
analyze public.school_memberships;
analyze public.membership_roles;
analyze public.classes;
analyze public.students;
