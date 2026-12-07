-- An app owner (Meni) is named by e-mail before his first sign-in. claim_my_invites() turns a
-- confirmed e-mail on this list into an app_owners row. No client policies: managed by SQL only.
create table public.app_owner_invites (
  email text primary key check (email = lower(email)),
  label text not null,
  created_at timestamptz not null default now()
);
alter table public.app_owner_invites enable row level security;

create or replace function public.claim_my_invites()
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  n int;
begin
  if v_uid is null then return 0; end if;
  select lower(u.email) into v_email from auth.users u where u.id = v_uid and u.email_confirmed_at is not null;
  if v_email is null then return 0; end if;
  insert into public.site_members (site_id, user_id, role)
    select i.site_id, v_uid, i.role from public.site_invites i
    where i.email = v_email and i.claimed_at is null
  on conflict (site_id, user_id) do nothing;
  update public.site_invites set claimed_at = now() where email = v_email and claimed_at is null;
  insert into public.app_owners (user_id, label)
    select v_uid, o.label from public.app_owner_invites o where o.email = v_email
  on conflict (user_id) do nothing;
  select count(*) into n from public.site_members where user_id = v_uid;
  return n;
end $$;
revoke execute on function public.claim_my_invites() from anon, public;
grant execute on function public.claim_my_invites() to authenticated;
