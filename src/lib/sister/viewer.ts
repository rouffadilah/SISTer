import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Nama peran yang ditampilkan ke pengguna, berdasarkan kode di tabel roles. */
export const roleLabels: Record<string, string> = {
  school_admin: "Admin Sekolah",
  principal: "Kepala Sekolah",
  vice_principal: "Wakil Kepala Sekolah",
  teacher: "Guru",
  homeroom_teacher: "Wali Kelas",
  counselor: "Guru BK",
  student: "Siswa",
  parent: "Orang Tua/Wali",
  staff: "Staf Sekolah",
  finance: "Keuangan",
  it_admin: "Admin IT",
};

export const STAFF_ROLE_CODES = [
  "school_admin", "principal", "vice_principal", "teacher",
  "homeroom_teacher", "counselor", "staff", "it_admin",
];

export type Viewer = {
  id: string;
  email: string;
  name: string;
  roles: string[];
  roleCodes: string[];
  isAdmin: boolean;
  isStaff: boolean;
  schoolId: string | null;
  schoolName: string;
  hasAccess: boolean;
};

type ViewerContext = {
  full_name: string | null;
  has_access: boolean;
  school_id: string | null;
  school_name: string | null;
  roles: { code: string; name: string | null }[];
};

/**
 * Satu RPC mengambil profil, keanggotaan aktif, sekolah, dan peran.
 * RLS tetap diterapkan karena RPC menggunakan SECURITY INVOKER.
 */
export async function getViewer(): Promise<Viewer> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) redirect("/");

  const { data, error } = await supabase.rpc("sister_viewer_context");

  if (error || !data) {
    // Gagal tertutup: jangan memberikan hak akses jika konteks dari database
    // tidak dapat diverifikasi. Ini juga mencegah role lama/parsial digunakan.
    throw new Error("Gagal memuat konteks akun SISTer. Silakan muat ulang halaman.");
  }

  const context = data as unknown as ViewerContext;
  const roleCodes = [...new Set((context.roles ?? []).map((role) => role.code))];
  const roleNames = [...new Set((context.roles ?? []).map(
    (role) => roleLabels[role.code] ?? role.name ?? role.code
  ))];

  const metaName = typeof user.user_metadata?.full_name === "string"
    ? user.user_metadata.full_name
    : "";

  return {
    id: user.id,
    email: user.email ?? "",
    name: context.full_name || metaName || user.email || "Pengguna",
    roles: roleNames,
    roleCodes,
    isAdmin: roleCodes.includes("school_admin"),
    isStaff: STAFF_ROLE_CODES.some((code) => roleCodes.includes(code)),
    schoolId: context.school_id,
    schoolName: context.school_name || "SMA Islam Cikal Harapan 1",
    hasAccess: Boolean(context.has_access),
  };
}
