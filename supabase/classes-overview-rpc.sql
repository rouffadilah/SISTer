-- SISTer: gabungkan data kelas, jumlah siswa aktif, dan nama wali kelas.
-- SECURITY INVOKER mempertahankan kebijakan RLS tabel sumber.
create or replace function public.sister_classes_overview(
  p_school_id uuid,
  p_academic_year text
)
returns table (
  id uuid,
  name text,
  grade integer,
  program text,
  academic_year text,
  homeroom_membership_id uuid,
  homeroom_name text,
  student_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    c.id,
    c.name,
    c.grade,
    c.program,
    c.academic_year,
    c.homeroom_membership_id,
    coalesce(nullif(p.full_name, ''), p.email, '') as homeroom_name,
    count(s.id) filter (where s.status = 'active')::bigint as student_count
  from public.classes c
  left join public.school_memberships hm
    on hm.id = c.homeroom_membership_id
   and hm.school_id = c.school_id
  left join public.profiles p on p.id = hm.user_id
  left join public.students s on s.class_id = c.id
  where c.school_id = p_school_id
    and c.academic_year = p_academic_year
  group by c.id, p.full_name, p.email
  order by c.grade, c.name;
$$;

revoke all on function public.sister_classes_overview(uuid, text) from public, anon;
grant execute on function public.sister_classes_overview(uuid, text) to authenticated;
