-- SISTer: satu round-trip untuk daftar keanggotaan, profil, peran, dan statistik.
-- SECURITY INVOKER mempertahankan evaluasi RLS pada tabel sumber.
create or replace function public.sister_users_page(
  p_school_id uuid,
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  id uuid,
  user_id uuid,
  status text,
  requested_role text,
  created_at timestamptz,
  full_name text,
  email text,
  assigned_roles jsonb,
  total_count bigint,
  pending_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with totals as (
    select
      count(*)::bigint as total_count,
      count(*) filter (where m.status = 'pending')::bigint as pending_count
    from public.school_memberships m
    where m.school_id = p_school_id
  ),
  page_rows as (
    select m.id, m.user_id, m.status, m.requested_role, m.created_at
    from public.school_memberships m
    where m.school_id = p_school_id
    order by m.created_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 100))
    offset greatest(coalesce(p_offset, 0), 0)
  )
  select
    m.id, m.user_id, m.status, m.requested_role, m.created_at,
    p.full_name, p.email,
    coalesce(role_rows.items, '[]'::jsonb) as assigned_roles,
    totals.total_count, totals.pending_count
  from page_rows m
  cross join totals
  left join public.profiles p on p.id = m.user_id
  left join lateral (
    select jsonb_agg(
      jsonb_build_object('code', r.code, 'name', r.name)
      order by r.code
    ) as items
    from public.membership_roles mr
    join public.roles r on r.id = mr.role_id
    where mr.membership_id = m.id
      and mr.school_id = p_school_id
  ) role_rows on true
  order by m.created_at desc;
$$;

revoke all on function public.sister_users_page(uuid, integer, integer) from public, anon;
grant execute on function public.sister_users_page(uuid, integer, integer) to authenticated;
