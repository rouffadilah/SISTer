-- SISTer: satukan pencarian opsi wali kelas untuk halaman admin.
-- Menggantikan beberapa round-trip PostgREST dengan satu query PostgreSQL.
-- Jalankan melalui Supabase SQL Editor sebelum menguji perubahan aplikasi.

create or replace function public.sister_teacher_options(p_school_id uuid)
returns table (membership_id uuid, full_name text)
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct m.id,
    coalesce(nullif(btrim(p.full_name), ''), nullif(p.email, ''), 'Tanpa nama') as full_name
  from public.school_memberships m
  join public.membership_roles mr
    on mr.membership_id = m.id
   and mr.school_id = m.school_id
  join public.roles r on r.id = mr.role_id
  left join public.profiles p on p.id = m.user_id
  where m.school_id = p_school_id
    and m.status = 'active'
    and r.code = any (array[
      'school_admin', 'principal', 'vice_principal', 'teacher',
      'homeroom_teacher', 'counselor', 'staff', 'it_admin'
    ]::text[])
  order by m.id, full_name;
$$;

revoke all on function public.sister_teacher_options(uuid) from public, anon;
grant execute on function public.sister_teacher_options(uuid) to authenticated;
