-- Hardening after the double review (7.12.2026).
-- 1. A removed member is not re-added: claim only invites that were never claimed.
-- 2. Only an app owner (Meni) can set or change a 'verified' record from the app. verified_by is filled by the server.
--    Direct SQL by the project owner (no JWT, auth.uid() is null) stays allowed: that is how seeds are loaded.
-- 3. Security-definer helpers use an empty search_path with schema-qualified names.

-- ── 1. Invites ───────────────────────────────────────────────────────────────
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
  select count(*) into n from public.site_members where user_id = v_uid;
  return n;
end $$;
revoke execute on function public.claim_my_invites() from anon, public;
grant execute on function public.claim_my_invites() to authenticated;

-- ── 2. Verified only by an app owner ─────────────────────────────────────────
create table public.app_owners (
  user_id uuid primary key references auth.users(id) on delete cascade,
  label text not null,                       -- shown in verified_by, e.g. 'Meni'
  created_at timestamptz not null default now()
);
alter table public.app_owners enable row level security;   -- no client policies: managed by SQL only

create or replace function public.guard_verified()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_label text;
begin
  if v_uid is null then return new; end if;              -- direct SQL by the project owner
  select o.label into v_label from public.app_owners o where o.user_id = v_uid;
  if tg_op = 'UPDATE' and old.status = 'verified' and v_label is null then
    raise exception 'only an app owner may change a verified record';
  end if;
  if new.status = 'verified' then
    if v_label is null then
      raise exception 'only an app owner may mark a record verified';
    end if;
    if tg_op = 'INSERT' or old.status is distinct from 'verified' then
      new.verified_by := v_label;
      new.verified_at := current_date;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.guard_verified() from anon, public, authenticated;

create trigger fault_codes_guard_verified before insert or update on public.fault_codes
  for each row execute function public.guard_verified();
create trigger hmi_entries_guard_verified before insert or update on public.hmi_entries
  for each row execute function public.guard_verified();

-- ── 3. Helpers with an empty search_path ─────────────────────────────────────
create or replace function public.is_site_member(p_site uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.site_members where site_id = p_site and user_id = auth.uid());
$$;
create or replace function public.is_publisher()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.site_members where user_id = auth.uid() and role = 'publisher');
$$;
create or replace function public.is_any_member()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.site_members where user_id = auth.uid());
$$;
