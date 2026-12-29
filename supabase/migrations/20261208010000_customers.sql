-- Customer entry (Meni, 8.12.2026): one password per named customer (e.g. "ישראל ישראלי"), managed by the owner
-- from the admin window: add, remove, change password, block, see last login, release device.
-- Each customer is locked to ONE device (browser): on first entry the app sends a random device token, the server
-- keeps its hash and binds the customer to that sign-in session. Data is readable only from the bound session,
-- so the same password on a second phone opens nothing until the owner presses "שחרר מכשיר".
-- The old shared password account (field.technician@example.com) becomes a customer row WITHOUT device lock,
-- so it keeps working until Meni moves people to their own passwords.
-- Owner = a row in public.app_owners. Passwords are hashed by the server (bcrypt); never stored or logged in clear.

create table if not exists public.customers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  username text not null unique check (username = '' or username ~ '^[a-z0-9][a-z0-9._-]{1,29}$'),
  device_lock boolean not null default true,
  device_hash text,
  bound_session text,
  device_bound_at timestamptz,
  blocked boolean not null default false,
  removed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.customers enable row level security;   -- no client policies: only the functions below

create or replace function public.is_app_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_owners o where o.user_id = auth.uid())
$$;

-- Session id of the caller's JWT (null without one).
create or replace function public.jwt_session()
returns text language sql stable set search_path = '' as $$
  select nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'session_id'
$$;

-- False for a customer that is blocked, removed, or (when locked) not on its bound device session. True for everyone else.
create or replace function public.access_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select not c.blocked and c.removed_at is null
           and (not c.device_lock or (c.bound_session is not null and c.bound_session = public.jwt_session()))
    from public.customers c where c.user_id = auth.uid()), true)
$$;

-- Every read and write policy goes through these three helpers, so the device lock applies everywhere.
create or replace function public.is_site_member(p_site uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.access_ok() and exists (select 1 from public.site_members where site_id = p_site and user_id = auth.uid());
$$;
create or replace function public.is_publisher()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.access_ok() and exists (select 1 from public.site_members where user_id = auth.uid() and role = 'publisher');
$$;
create or replace function public.is_any_member()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.access_ok() and exists (select 1 from public.site_members where user_id = auth.uid());
$$;

-- Called by the app right after sign-in and on every start. p_token = random id kept in this browser.
-- Returns 'ok' | 'other_device' | 'blocked' | 'not_customer'.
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
  if not c.device_lock then return 'ok'; end if;
  if p_token is null or length(p_token) < 16 or v_sess is null then return 'other_device'; end if;
  v_hash := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if c.device_hash is null then
    update public.customers set device_hash = v_hash, bound_session = v_sess, device_bound_at = now() where user_id = c.user_id;
    return 'ok';
  elsif c.device_hash = v_hash then
    update public.customers set bound_session = v_sess where user_id = c.user_id;   -- same phone, new sign-in
    return 'ok';
  end if;
  return 'other_device';
end $$;

-- ── Owner functions ──────────────────────────────────────────────────────────
create or replace function public.owner_guard()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_app_owner() then raise exception 'only the app owner may manage customers' using errcode = '42501'; end if;
end $$;

create or replace function public.hash_password(p text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_ns text; v_hash text;
begin
  if p is null or length(p) < 6 or octet_length(p) > 72 then raise exception 'password must be 6 to 72 characters' using errcode = '22023'; end if;
  select n.nspname into v_ns from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pgcrypto';
  execute format('select %I.crypt($1, %I.gen_salt(''bf''))', v_ns, v_ns) into v_hash using p;
  return v_hash;
end $$;

create or replace function public.end_sessions(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if to_regclass('auth.refresh_tokens') is not null then execute 'delete from auth.refresh_tokens where user_id = $1' using p_user::text; end if;
  if to_regclass('auth.sessions') is not null then execute 'delete from auth.sessions where user_id = $1' using p_user; end if;
end $$;

create or replace function public.admin_list_customers()
returns table (user_id uuid, name text, username text, device_lock boolean, has_device boolean, device_bound_at timestamptz,
               blocked boolean, last_sign_in_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.owner_guard();
  return query select c.user_id, c.name, c.username, c.device_lock, c.device_hash is not null, c.device_bound_at, c.blocked,
                      u.last_sign_in_at, c.created_at
    from public.customers c join auth.users u on u.id = c.user_id
    where c.removed_at is null order by c.created_at;
end $$;

create or replace function public.admin_add_customer(p_name text, p_username text, p_password text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid := gen_random_uuid(); v_user text := lower(btrim(p_username)); v_email text; v_hash text;
begin
  perform public.owner_guard();
  if v_user !~ '^[a-z0-9][a-z0-9._-]{1,29}$' then raise exception 'username: 2-30 English letters or digits' using errcode = '22023'; end if;
  if exists (select 1 from public.customers where username = v_user) then raise exception 'username already used' using errcode = '23505'; end if;
  v_email := v_user || '@customers.example.com';
  if exists (select 1 from auth.users where email = v_email) then raise exception 'username already used' using errcode = '23505'; end if;
  v_hash := public.hash_password(p_password);
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                          created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email, v_hash, now(),
            '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('name', btrim(p_name)), now(), now(), '', '', '', '');
  insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id::text, v_id, jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), 'email', null, now(), now());
  insert into public.customers (user_id, name, username) values (v_id, btrim(p_name), v_user);
  -- Same sites as the owner, as a field user (view + document).
  insert into public.site_members (site_id, user_id, role)
    select m.site_id, v_id, 'viewer_documenter' from public.site_members m where m.user_id = auth.uid() and m.role = 'publisher'
    on conflict do nothing;
  return v_id;
end $$;

create or replace function public.admin_set_customer_password(p_user uuid, p_password text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.owner_guard();
  if not exists (select 1 from public.customers where user_id = p_user and removed_at is null) then raise exception 'customer not found'; end if;
  update auth.users set encrypted_password = public.hash_password(p_password), updated_at = now() where id = p_user;
  update public.customers set bound_session = null where user_id = p_user;   -- the phone that is signed in loses access now
  perform public.end_sessions(p_user);
end $$;

create or replace function public.admin_block_customer(p_user uuid, p_blocked boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.owner_guard();
  update public.customers set blocked = p_blocked where user_id = p_user and removed_at is null;
  if not found then raise exception 'customer not found'; end if;
  if p_blocked then update public.customers set bound_session = null where user_id = p_user; perform public.end_sessions(p_user); end if;
end $$;

create or replace function public.admin_release_device(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.owner_guard();
  update public.customers set device_hash = null, bound_session = null, device_bound_at = null where user_id = p_user and removed_at is null;
  if not found then raise exception 'customer not found'; end if;
  perform public.end_sessions(p_user);
end $$;

-- Remove: the customer can no longer enter (random password, sessions ended, site access removed).
-- The account itself stays, so journal entries keep their author.
create or replace function public.admin_remove_customer(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.owner_guard();
  update public.customers set removed_at = now(), device_hash = null, bound_session = null where user_id = p_user and removed_at is null;
  if not found then raise exception 'customer not found'; end if;
  update auth.users set encrypted_password = public.hash_password(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')), updated_at = now() where id = p_user;
  delete from public.site_members where user_id = p_user;
  perform public.end_sessions(p_user);
end $$;

-- A device that is not allowed does not even see its own membership rows.
drop policy if exists members_read_own on public.site_members;
create policy members_read_own on public.site_members for select to authenticated using (user_id = auth.uid() and public.access_ok());

-- The existing shared account becomes the first customer, without device lock (many phones use it today).
insert into public.customers (user_id, name, username, device_lock)
  select id, 'סיסמה משותפת (כל הטכנאים)', '', false from auth.users where email = 'field.technician@example.com'
  on conflict (user_id) do nothing;

revoke execute on function public.jwt_session(), public.access_ok(), public.owner_guard(), public.hash_password(text), public.end_sessions(uuid) from public, anon, authenticated;
revoke execute on function public.is_app_owner(), public.claim_device(text), public.admin_list_customers(), public.admin_add_customer(text, text, text),
  public.admin_set_customer_password(uuid, text), public.admin_block_customer(uuid, boolean), public.admin_release_device(uuid),
  public.admin_remove_customer(uuid) from public, anon;
grant execute on function public.is_app_owner(), public.claim_device(text), public.admin_list_customers(), public.admin_add_customer(text, text, text),
  public.admin_set_customer_password(uuid, text), public.admin_block_customer(uuid, boolean), public.admin_release_device(uuid),
  public.admin_remove_customer(uuid) to authenticated;
grant execute on function public.access_ok() to authenticated;   -- used directly by the members_read_own policy; tells only the caller's own state
