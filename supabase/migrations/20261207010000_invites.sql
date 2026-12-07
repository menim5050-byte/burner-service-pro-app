-- Gate 4: site invitations by e-mail. A signed-in user claims their own invitations once.
-- The e-mail addresses themselves are added by the owner through SQL, never committed here.

create table public.site_invites (
  site_id uuid not null references public.sites(id) on delete cascade,
  email text not null check (email = lower(email)),
  role text not null check (role in ('viewer_documenter', 'content_reviewer', 'publisher')),
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  primary key (site_id, email)
);
alter table public.site_invites enable row level security;
-- No policies: clients never read or write invitations directly.

-- Adds memberships for the caller's own confirmed e-mail. Returns how many sites the caller belongs to.
create or replace function public.claim_my_invites()
returns int language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  n int;
begin
  if v_uid is null then return 0; end if;
  select lower(u.email) into v_email from auth.users u where u.id = v_uid and u.email_confirmed_at is not null;
  if v_email is null then return 0; end if;
  insert into site_members (site_id, user_id, role)
    select i.site_id, v_uid, i.role from site_invites i where i.email = v_email
  on conflict (site_id, user_id) do nothing;
  update site_invites set claimed_at = now() where email = v_email and claimed_at is null;
  select count(*) into n from site_members where user_id = v_uid;
  return n;
end $$;
revoke execute on function public.claim_my_invites() from anon, public;
grant execute on function public.claim_my_invites() to authenticated;
