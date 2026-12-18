-- Super password (Meni, 18.12.2026): "anyone who got a link cannot use the app without my super password; I set and change it".
-- Chosen way: once per NEW phone. A customer's first phone (or the next one after "שחרר מכשיר") is bound only after the super
-- password is typed on it. Phones already bound keep working. Trial links do not ask for it (they close by themselves).
-- The old shared password (no device lock) stops working while a super password is set.
-- The super password is kept only as a bcrypt hash, readable by no client (RLS on, no policies). Until Meni sets one, nothing changes.

create table if not exists public.app_master (
  id boolean primary key default true check (id),
  master_hash text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_master enable row level security;   -- no client policies: only the functions below
revoke all on table public.app_master from public, anon, authenticated;   -- Supabase grants new tables to the API roles by default

alter table public.customers
  add column if not exists master_fails int not null default 0,
  add column if not exists master_locked_until timestamptz;

create or replace function public.master_is_set()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_master)
$$;

-- True when p matches the stored super password (bcrypt compare in pgcrypto, wherever that extension lives).
create or replace function public.master_matches(p text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare v_ns text; v_hash text; v_ok boolean;
begin
  select master_hash into v_hash from public.app_master;
  if v_hash is null or p is null or length(p) = 0 or octet_length(p) > 72 then return false; end if;
  select n.nspname into v_ns from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pgcrypto';
  execute format('select %I.crypt($1, $2) = $2', v_ns) into v_ok using p, v_hash;
  return coalesce(v_ok, false);
end $$;

-- Same rules as before, plus: without device lock (the old shared password) no access while a super password is set.
create or replace function public.access_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select not c.blocked and c.removed_at is null
           and (not c.device_lock or (c.bound_session is not null and c.bound_session = public.jwt_session()))
           and (c.device_lock or not public.master_is_set())
           and (c.trial_minutes is null or (c.trial_started_at is not null and now() < public.trial_end(c.trial_minutes, c.trial_started_at)))
    from public.customers c where c.user_id = auth.uid()), true)
$$;

-- Same as the trials version, plus: a NEW phone of a regular customer answers 'needs_master' while a super password is set
-- (nothing is bound), and the old shared password answers 'blocked'.
create or replace function public.claim_device(p_token text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  c public.customers%rowtype;
  v_hash text;
  v_sess text := public.jwt_session();
begin
  select * into c from public.customers where user_id = auth.uid() for update;
  if not found then return 'not_customer'; end if;
  if c.blocked or c.removed_at is not null then return 'blocked'; end if;
  if c.trial_minutes is not null and c.trial_started_at is not null
     and now() >= public.trial_end(c.trial_minutes, c.trial_started_at) then return 'trial_expired'; end if;
  if not c.device_lock then return case when public.master_is_set() then 'blocked' else 'ok' end; end if;
  if p_token is null or length(p_token) < 16 or v_sess is null then return 'other_device'; end if;
  v_hash := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if c.device_hash is null then
    if c.trial_minutes is null and public.master_is_set() then return 'needs_master'; end if;
    update public.customers set device_hash = v_hash, bound_session = v_sess, device_bound_at = now(),
                                trial_started_at = case when c.trial_minutes is not null then coalesce(c.trial_started_at, now()) end
      where user_id = c.user_id;
    return 'ok';
  elsif c.device_hash = v_hash then
    update public.customers set bound_session = v_sess where user_id = c.user_id;   -- same phone, new sign-in
    return 'ok';
  end if;
  return 'other_device';
end $$;

-- A new phone typed the super password. 5 wrong tries lock this customer's attempts for 15 minutes.
-- Returns 'ok' | 'master_wrong' | 'master_locked' | 'other_device' | 'blocked' | 'not_customer' (and claim_device's answers).
create or replace function public.claim_device_master(p_token text, p_master text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  c public.customers%rowtype;
  v_hash text;
  v_sess text := public.jwt_session();
begin
  select * into c from public.customers where user_id = auth.uid() for update;
  if not found then return 'not_customer'; end if;
  if c.blocked or c.removed_at is not null then return 'blocked'; end if;
  if c.trial_minutes is not null or not c.device_lock or c.device_hash is not null or not public.master_is_set() then
    return public.claim_device(p_token);
  end if;
  if p_token is null or length(p_token) < 16 or v_sess is null then return 'other_device'; end if;
  if c.master_locked_until is not null and now() < c.master_locked_until then return 'master_locked'; end if;
  if not public.master_matches(p_master) then
    update public.customers
      set master_fails = case when c.master_fails + 1 >= 5 then 0 else c.master_fails + 1 end,
          master_locked_until = case when c.master_fails + 1 >= 5 then now() + interval '15 minutes' else c.master_locked_until end
      where user_id = c.user_id;
    return case when c.master_fails + 1 >= 5 then 'master_locked' else 'master_wrong' end;
  end if;
  v_hash := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  update public.customers set device_hash = v_hash, bound_session = v_sess, device_bound_at = now(),
                              master_fails = 0, master_locked_until = null
    where user_id = c.user_id;
  return 'ok';
end $$;

-- Owner: set or change the super password (8 to 72 characters). Phones already bound are not affected.
create or replace function public.admin_set_master_password(p_password text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.owner_guard();
  if p_password is null or length(p_password) < 8 or octet_length(p_password) > 72 then
    raise exception 'super password must be 8 to 72 characters' using errcode = '22023';
  end if;
  insert into public.app_master (id, master_hash, updated_at) values (true, public.hash_password(p_password), now())
    on conflict (id) do update set master_hash = excluded.master_hash, updated_at = now();
end $$;

-- Owner: when the super password was last set (null = not set yet).
create or replace function public.admin_master_status()
returns timestamptz language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.owner_guard();
  return (select updated_at from public.app_master);
end $$;

-- "שחרר מכשיר" also clears a lock left by wrong super-password tries, so the customer can try again at once.
create or replace function public.admin_release_device(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.owner_guard();
  update public.customers set device_hash = null, bound_session = null, device_bound_at = null, master_fails = 0, master_locked_until = null
    where user_id = p_user and removed_at is null;
  if not found then raise exception 'customer not found'; end if;
  perform public.end_sessions(p_user);
end $$;

revoke execute on function public.master_is_set(), public.master_matches(text) from public, anon, authenticated;
revoke execute on function public.claim_device_master(text, text), public.admin_set_master_password(text), public.admin_master_status() from public, anon;
grant execute on function public.claim_device_master(text, text), public.admin_set_master_password(text), public.admin_master_status() to authenticated;
