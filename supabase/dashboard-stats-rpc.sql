-- SISTer: statistik dashboard dalam satu round-trip database.
-- SECURITY INVOKER memastikan hak akses tetap mengikuti RLS tabel sumber.
create or replace function public.sister_dashboard_stats(
  p_school_id uuid,
  p_academic_year text,
  p_include_admin boolean default false,
  p_include_staff boolean default false
)
returns table (
  membership_count bigint,
  class_count bigint,
  student_count bigint,
  pending_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    case when p_include_admin then (
      select count(*) from public.school_memberships m
      where m.school_id = p_school_id and m.status = 'active'
    ) else null end,
    (
      select count(*) from public.classes c
      where c.school_id = p_school_id and c.academic_year = p_academic_year
    ),
    case when p_include_staff then (
      select count(*) from public.students s
      where s.school_id = p_school_id and s.status = 'active'
    ) else null end,
    case when p_include_admin then (
      select count(*) from public.school_memberships m
      where m.school_id = p_school_id and m.status = 'pending'
    ) else null end;
$$;

revoke all on function public.sister_dashboard_stats(uuid, text, boolean, boolean) from public, anon;
grant execute on function public.sister_dashboard_stats(uuid, text, boolean, boolean) to authenticated;
