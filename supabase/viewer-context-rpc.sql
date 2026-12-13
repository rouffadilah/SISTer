-- SISTer: satukan pembacaan konteks pengguna menjadi satu RPC.
-- SECURITY INVOKER mempertahankan kebijakan RLS yang berlaku.
-- Identitas diambil dari JWT sesi Supabase, bukan dari input browser.

create or replace function public.sister_viewer_context()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with active_memberships as (
    select m.id, m.school_id, m.created_at
    from public.school_memberships m
    where m.user_id = (select auth.uid())
      and m.status = 'active'
  ),
  selected_school as (
    select am.school_id
    from active_memberships am
    order by am.created_at desc nulls last, am.id desc
    limit 1
  ),
  role_data as (
    select distinct r.code, r.name
    from active_memberships am
    join public.membership_roles mr
      on mr.membership_id = am.id
     and mr.school_id = am.school_id
    join public.roles r on r.id = mr.role_id
  )
  select jsonb_build_object(
    'user_id', (select auth.uid()),
    'email', (select auth.jwt() ->> 'email'),
    'full_name', (
      select p.full_name
      from public.profiles p
      where p.id = (select auth.uid())
      limit 1
    ),
    'has_access', exists (select 1 from active_memberships),
    'school_id', (select ss.school_id from selected_school ss),
    'school_name', (
      select s.name
      from public.schools s
      join selected_school ss on ss.school_id = s.id
      limit 1
    ),
    'roles', coalesce((
      select jsonb_agg(
        jsonb_build_object('code', rd.code, 'name', rd.name)
        order by rd.code
      )
      from role_data rd
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.sister_viewer_context() from public, anon;
grant execute on function public.sister_viewer_context() to authenticated;
