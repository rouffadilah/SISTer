import Link from "next/link";
import AppShell from "@/components/sister/AppShell";
import { Badge, ButtonLink, Card, HeroBanner, IconTile, StatCard } from "@/components/sister/ui";
import { BookOpenIcon, ClockIcon, GraduationCapIcon, MegaphoneIcon, ShieldCheckIcon, UsersIcon } from "@/components/auth/icons";
import { createClient } from "@/lib/supabase/server";
import { currentAcademicYear, isMissingTable } from "@/lib/sister/school";
import { getViewer } from "@/lib/sister/viewer";

const upcomingModules = [
  { title: "Presensi", text: "Kehadiran harian siswa per kelas.", icon: <ClockIcon className="h-6 w-6" /> },
  { title: "Akademik & nilai", text: "Mata pelajaran, jadwal, dan hasil belajar siswa.", icon: <GraduationCapIcon className="h-6 w-6" /> },
  { title: "Komunikasi sekolah", text: "Pengumuman dan informasi untuk orang tua/wali.", icon: <MegaphoneIcon className="h-6 w-6" /> },
];

function formatCount(value: number | null | undefined) {
  return value == null ? "—" : value.toLocaleString("id-ID");
}

export default async function DashboardPage() {
  const viewerStartedAt = performance.now();
  const viewer = await getViewer();
  console.info(`[SISTer perf] dashboard.getViewer ${(performance.now() - viewerStartedAt).toFixed(1)}ms`);

  if (!viewer.hasAccess) {
    return (
      <AppShell viewer={viewer} active="dashboard">
        <Card className="mx-auto max-w-2xl" bodyClassName="py-8 sm:px-8">
          <div className="flex items-start gap-4">
            <IconTile><ShieldCheckIcon className="h-6 w-6" /></IconTile>
            <div>
              <Badge tone="gold">Menunggu persetujuan</Badge>
              <h1 className="mt-3 text-xl font-extrabold text-[#0b4a28]">Akses belum tersedia</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Akun Anda belum memiliki keanggotaan aktif. Jika baru mendaftar, tunggu persetujuan administrator sekolah.
              </p>
            </div>
          </div>
        </Card>
      </AppShell>
    );
  }

  const supabase = await createClient();
  const academicYear = currentAcademicYear();

  // Satu round-trip database untuk seluruh statistik dashboard.
  // Jika RPC belum dipasang, gunakan fallback query paralel agar halaman tetap kompatibel.
  const statsStartedAt = performance.now();
  const { data: dashboardStats, error: statsRpcError } = viewer.schoolId
    ? await supabase.rpc("sister_dashboard_stats", {
        p_school_id: viewer.schoolId,
        p_academic_year: academicYear,
        p_include_admin: viewer.isAdmin,
        p_include_staff: viewer.isStaff,
      })
    : { data: null, error: null };
  console.info(`[SISTer perf] dashboard.statsRpc ${(performance.now() - statsStartedAt).toFixed(1)}ms`);

  let stats: {
    membership_count: number | null;
    class_count: number | null;
    student_count: number | null;
    pending_count: number | null;
  } | null = dashboardStats?.[0] ?? null;
  let classTableMissing = false;
  let studentTableMissing = false;
  let hasStatsError = false;

  if (statsRpcError || !stats) {
    const studentQuery = viewer.isStaff && viewer.schoolId
      ? supabase.from("students").select("id", { count: "exact", head: true }).eq("school_id", viewer.schoolId).eq("status", "active")
      : Promise.resolve(null);
    const pendingQuery = viewer.isAdmin && viewer.schoolId
      ? supabase.from("school_memberships").select("id", { count: "exact", head: true }).eq("school_id", viewer.schoolId).eq("status", "pending")
      : Promise.resolve(null);
    const [membershipResult, classResult, studentResult, pendingResult] = viewer.schoolId
      ? await Promise.all([
          viewer.isAdmin ? supabase.from("school_memberships").select("id", { count: "exact", head: true }).eq("school_id", viewer.schoolId).eq("status", "active") : Promise.resolve(null),
          supabase.from("classes").select("id", { count: "exact", head: true }).eq("school_id", viewer.schoolId).eq("academic_year", academicYear),
          studentQuery,
          pendingQuery,
        ])
      : [null, null, null, null];
    stats = {
      membership_count: membershipResult?.count ?? null,
      class_count: classResult?.count ?? null,
      student_count: studentResult?.count ?? null,
      pending_count: pendingResult?.count ?? null,
    };
    classTableMissing = isMissingTable(classResult?.error ?? null);
    studentTableMissing = isMissingTable(studentResult?.error ?? null);
    hasStatsError = Boolean(membershipResult?.error || (classResult?.error && !classTableMissing) || (studentResult?.error && !studentTableMissing) || pendingResult?.error);
  }

  return (
    <AppShell viewer={viewer} active="dashboard">
      <HeroBanner
        eyebrow={viewer.schoolName}
        title={<>Selamat datang, {viewer.name}</>}
        description="Ringkasan layanan dan aktivitas digital sekolah dalam satu tempat."
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="gold" className="px-3 py-1.5 text-[13px]">Peran Anda: {viewer.roles.join(", ") || "Anggota"}</Badge>
          {viewer.isAdmin && (
            <ButtonLink href="/users" variant="gold" className="py-2">
              Tinjau pendaftaran <span aria-hidden="true">→</span>
            </ButtonLink>
          )}
        </div>
      </HeroBanner>

      <section aria-label="Statistik sekolah" className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        <StatCard label={viewer.isAdmin ? "Anggota aktif" : "Keanggotaan"} value={viewer.isAdmin ? formatCount(stats.membership_count) : "Aktif"} hint={viewer.isAdmin ? "Keanggotaan sekolah" : "Status akun Anda"} icon={<UsersIcon className="h-5 w-5" />} />
        {viewer.isStaff && (
          <StatCard label="Siswa aktif" value={formatCount(stats.student_count)} hint={studentTableMissing ? "Tabel siswa belum disiapkan" : "Data siswa terdaftar"} tone="gold" icon={<GraduationCapIcon className="h-5 w-5" />} />
        )}
        <StatCard label="Rombel berjalan" value={formatCount(stats.class_count)} hint={classTableMissing ? "Tabel kelas belum disiapkan" : `Tahun ajaran ${academicYear}`} tone="orange" icon={<BookOpenIcon className="h-5 w-5" />} />
        {viewer.isAdmin && (
          <StatCard label="Menunggu persetujuan" value={formatCount(stats.pending_count)} hint="Permintaan akses baru" tone="gold" icon={<ClockIcon className="h-5 w-5" />} />
        )}
      </section>

      {hasStatsError && (
        <p role="status" className="mt-3 rounded-xl border border-[#e0a516]/30 bg-[#fff9e7] px-4 py-3 text-sm text-[#765600]">
          Sebagian statistik belum dapat dimuat. Periksa koneksi Supabase dan kebijakan akses tabel terkait.
        </p>
      )}

      <div className="mt-6 grid items-start gap-6 lg:mt-8 lg:grid-cols-3">
        <Card title="Akses cepat" description="Modul ditampilkan sesuai hak akses akun Anda." className="lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            {viewer.isStaff && (
              <Link href="/kelas" className="group rounded-2xl border border-[#0b4a28]/10 bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#0b4a28]/25 hover:shadow-[0_16px_30px_-22px_rgba(12,58,32,0.6)]">
                <IconTile><BookOpenIcon className="h-6 w-6" /></IconTile>
                <h3 className="mt-4 font-extrabold text-[#123a25]">Kelas & Siswa</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">Kelola rombongan belajar, wali kelas, dan data siswa.</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#f26a0f] transition group-hover:translate-x-1">
                  Buka modul <span aria-hidden="true">→</span>
                </span>
              </Link>
            )}
            {viewer.isAdmin && (
              <Link href="/users" className="group rounded-2xl border border-[#0b4a28]/10 bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#0b4a28]/25 hover:shadow-[0_16px_30px_-22px_rgba(12,58,32,0.6)]">
                <IconTile><UsersIcon className="h-6 w-6" /></IconTile>
                <h3 className="mt-4 font-extrabold text-[#123a25]">Manajemen Pengguna</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">Periksa pendaftaran dan kelola akses civitas sekolah.</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#f26a0f] transition group-hover:translate-x-1">
                  Buka modul <span aria-hidden="true">→</span>
                </span>
              </Link>
            )}
            {upcomingModules.map((module) => (
              <div key={module.title} className="rounded-2xl border border-dashed border-[#0b4a28]/20 bg-[#fbfcf7] p-5">
                <div className="flex items-start justify-between gap-3">
                  <IconTile className="bg-[#eff7d2] text-[#5b7a64]">{module.icon}</IconTile>
                  <Badge tone="slate">Segera hadir</Badge>
                </div>
                <h3 className="mt-4 font-extrabold text-[#123a25]">{module.title}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">{module.text}</p>
              </div>
            ))}
          </div>
          {!viewer.isStaff && !viewer.isAdmin && (
            <p className="mt-4 text-xs text-slate-500">Menu pengelolaan data hanya tersedia untuk guru, staf, dan administrator sesuai peran akun.</p>
          )}
        </Card>

        <div className="space-y-6">
          <Card title="Akun Anda" description="Informasi sesi yang sedang digunakan.">
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Nama</dt>
                <dd className="text-right font-bold text-[#123a25]">{viewer.name}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Email</dt>
                <dd className="min-w-0 truncate text-right font-semibold text-slate-700">{viewer.email}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Peran</dt>
                <dd className="text-right font-semibold text-slate-700">{viewer.roles.join(", ") || "Anggota"}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Status</dt>
                <dd><Badge tone="green">Aktif</Badge></dd>
              </div>
            </dl>
          </Card>

          <Card title="Prinsip sekolah" description="Bersama Membangun Bangsa">
            <div className="space-y-3">
              {["Berkarakter", "Mandiri", "Peduli Sesama"].map((value, index) => (
                <div key={value} className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eff7d2] text-sm font-extrabold text-[#0b4a28]">{index + 1}</span>
                  <span aria-hidden="true" className="h-7 w-1 rounded-full bg-[#ffc80c]" />
                  <span className="font-extrabold text-[#0b4a28]">{value}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
