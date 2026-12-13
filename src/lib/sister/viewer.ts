import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Nama peran yang ditampilkan ke pengguna, berdasarkan kode di tabel `roles`. */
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

/** Peran yang termasuk guru/staf sekolah (boleh melihat data siswa). */
export const STAFF_ROLE_CODES = ["school_admin", "principal", "vice_principal", "teacher", "homeroom_teacher", "counselor", "staff", "it_admin"];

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

/**
 * Data pengguna aktif. Query profil, keanggotaan, sekolah, dan peran
 * dikelompokkan secara paralel untuk menghindari pola N+1 query.
 */
export async function getViewer(): Promise<Viewer> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const [{ data: profile }, { data: memberships }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    supabase
      .from("school_memberships")
      .select("id, school_id, status")
      .eq("user_id", user.id)
      .eq("status", "active"),
  ]);

  const metaName = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "";
  const name = profile?.full_name || metaName || user.email || "Pengguna";
  const activeMemberships = memberships ?? [];
  const membershipIds = activeMemberships.map((membership) => membership.id);
  const schoolIds = [...new Set(activeMemberships.map((membership) => membership.school_id))];

  const [{ data: schools }, { data: assignments }] = membershipIds.length
    ? await Promise.all([
        supabase.from("schools").select("id, name").in("id", schoolIds),
        supabase.from("membership_roles").select("membership_id, school_id, role_id").in("membership_id", membershipIds),
      ])
    : [{ data: [] }, { data: [] }];

  const roleIds = [...new Set((assignments ?? []).map((assignment) => assignment.role_id))];
  const { data: roles } = roleIds.length
    ? await supabase.from("roles").select("code, name").in("id", roleIds)
    : { data: [] };

  const roleById = new Map((roles ?? []).map((role) => [role.code, role.name]));
  const roleCodes = new Set<string>();
  const roleNames = new Set<string>();
  const schoolById = new Map((schools ?? []).map((school) => [school.id, school.name]));
  for (const assignment of assignments ?? []) {
    const role = (roles ?? []).find((item) => item.code && item.code === assignment.role_id);
    void role;
  }

  const roleIdToRole = new Map<string, { code: string; name: string }>();
  for (const role of roles ?? []) {
    // role IDs are fetched in the same query as their codes below when available.
    roleById.set(role.code, role.name ?? role.code);
  }
  const { data: roleRows } = roleIds.length
    ? await supabase.from("roles").select("id, code, name").in("id", roleIds)
    : { data: [] };
  for (const role of roleRows ?? []) roleIdToRole.set(role.id, { code: role.code, name: role.name ?? role.code });
  for (const assignment of assignments ?? []) {
    const role = roleIdToRole.get(assignment.role_id);
    if (!role) continue;
    roleCodes.add(role.code);
    roleNames.add(roleLabels[role.code] ?? role.name);
  }

  const lastMembership = activeMemberships.at(-1);
  const schoolId = lastMembership?.school_id ?? null;

  return {
    id: user.id,
    email: user.email ?? "",
    name,
    roles: [...roleNames],
    roleCodes: [...roleCodes],
    isAdmin: roleCodes.has("school_admin"),
    isStaff: STAFF_ROLE_CODES.some((code) => roleCodes.has(code)),
    schoolId,
    schoolName: (schoolId && schoolById.get(schoolId)) || "SMA Islam Cikal Harapan 1",
    hasAccess: activeMemberships.length > 0,
  };
}
