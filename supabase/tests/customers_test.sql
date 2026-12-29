-- Customers: owner-only management, one device per customer, block/remove/release, shared account unlocked.
\set ON_ERROR_STOP on
alter table auth.users add column if not exists encrypted_password text, add column if not exists updated_at timestamptz,
  add column if not exists instance_id uuid, add column if not exists aud text, add column if not exists role text,
  add column if not exists raw_app_meta_data jsonb, add column if not exists raw_user_meta_data jsonb, add column if not exists created_at timestamptz,
  add column if not exists confirmation_token text, add column if not exists recovery_token text, add column if not exists email_change_token_new text,
  add column if not exists email_change text, add column if not exists phone text, add column if not exists phone_change text, add column if not exists last_sign_in_at timestamptz;
create table if not exists auth.identities (id uuid primary key, provider_id text, user_id uuid, identity_data jsonb, provider text, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
create table if not exists auth.sessions (id uuid primary key, user_id uuid);
create table if not exists auth.refresh_tokens (id bigserial primary key, user_id varchar, session_id uuid);
grant usage on schema auth to authenticated;
insert into auth.users (id, email, encrypted_password) values
  ('00000000-0000-0000-0000-0000000000e1', 'field.technician@example.com', crypt('Old123', gen_salt('bf'))),
  ('00000000-0000-0000-0000-0000000000e2', 'owner@example.org', 'x'),
  ('00000000-0000-0000-0000-0000000000e3', 'other@example.org', 'x');
-- re-run the migration's last insert: the shared account existed before (live) → becomes an unlocked customer
insert into public.customers (user_id, name, username, device_lock)
  select id, 'סיסמה משותפת (כל הטכנאים)', '', false from auth.users where email = 'field.technician@example.com' on conflict (user_id) do nothing;
insert into public.app_owners (user_id, label) values ('00000000-0000-0000-0000-0000000000e2', 'Meni');
insert into public.sites (id, name) values ('00000000-0000-0000-0000-00000000c001', 'S');
insert into public.site_members (site_id, user_id, role) values ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000e2', 'publisher'),
  ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000e1', 'viewer_documenter');
create function pg_temp.as_user(u text, sess text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, false), set_config('request.jwt.claims', json_build_object('sub', u, 'session_id', sess)::text, false) $$;

set role authenticated;
-- not owner → refused
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3', 's0');
do $$ begin perform public.admin_add_customer('x', 'xx', 'Pass123'); raise exception 'non-owner added'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.admin_list_customers(); raise exception 'non-owner listed'; exception when insufficient_privilege then null; end $$;
-- owner adds Shahar
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner');
do $$ begin perform public.admin_add_customer('שחר', 'Bad Name', 'Pass123'); raise exception 'bad username'; exception when invalid_parameter_value then null; end $$;
do $$ begin perform public.admin_add_customer('שחר', 'shahar', '123'); raise exception 'short password'; exception when invalid_parameter_value then null; end $$;
select public.admin_add_customer('ישראל ישראלי', 'shahar', 'Pass123') as shahar \gset
do $$ begin perform public.admin_add_customer('שחר 2', 'shahar', 'Pass123'); raise exception 'dup username'; exception when unique_violation then null; end $$;
do $$ begin assert (select count(*) from public.admin_list_customers()) = 2, 'list = shared + shahar'; end $$;
do $$ begin assert public.claim_device('owner-device-token-123456') = 'not_customer'; assert public.is_any_member(), 'owner not affected'; end $$;
reset role;
do $$ begin
  assert (select encrypted_password = crypt('Pass123', encrypted_password) from auth.users where email = 'shahar@customers.example.com'), 'password hashed';
  assert exists (select 1 from auth.identities where provider = 'email' and identity_data->>'email' = 'shahar@customers.example.com'), 'identity';
  assert exists (select 1 from public.site_members where user_id = (select id from auth.users where email = 'shahar@customers.example.com') and role = 'viewer_documenter'), 'site access';
end $$;
set role authenticated;
-- Shahar on phone A: before claim no data; claim binds; data opens
select pg_temp.as_user(:'shahar', 'sess-A1');
do $$ begin assert not public.is_any_member(), 'no data before device claim'; end $$;
do $$ begin assert public.claim_device('phone-A-token-0000000001') = 'ok'; assert public.is_any_member(), 'data after claim'; end $$;
-- phone B with same password: refused, no data
select pg_temp.as_user(:'shahar', 'sess-B1');
do $$ begin assert public.claim_device('phone-B-token-0000000002') = 'other_device'; assert not public.is_any_member(), 'phone B must see nothing';
  assert not public.is_site_member('00000000-0000-0000-0000-00000000c001'); end $$;
-- phone A signs in again (new session) → ok; old session B still nothing
select pg_temp.as_user(:'shahar', 'sess-A2');
do $$ begin assert public.claim_device('phone-A-token-0000000001') = 'ok'; assert public.is_any_member(); end $$;
-- shared account: no lock, many phones
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', 'shared-1');
do $$ begin assert public.claim_device('any-phone-token-00000001') = 'ok'; assert public.is_any_member(), 'shared works'; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', 'shared-2');
do $$ begin assert public.claim_device(null) = 'ok'; assert public.is_any_member(), 'shared works on a 2nd phone'; end $$;
-- owner releases Shahar's device → phone B can claim
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner');
select public.admin_release_device(:'shahar');
do $$ begin assert not (select has_device from public.admin_list_customers() where username = 'shahar'), 'released'; end $$;
select pg_temp.as_user(:'shahar', 'sess-B2');
do $$ begin assert public.claim_device('phone-B-token-0000000002') = 'ok'; assert public.is_any_member(); end $$;
-- block → nothing; unblock → back
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner'); select public.admin_block_customer(:'shahar', true);
select pg_temp.as_user(:'shahar', 'sess-B2');
do $$ begin assert public.claim_device('phone-B-token-0000000002') = 'blocked'; assert not public.is_any_member(), 'blocked sees nothing'; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner'); select public.admin_block_customer(:'shahar', false);
select pg_temp.as_user(:'shahar', 'sess-B2');
do $$ begin assert public.claim_device('phone-B-token-0000000002') = 'ok'; assert public.is_any_member(), 'unblocked'; end $$;
-- customer cannot manage
do $$ begin perform public.admin_release_device(current_setting('request.jwt.claim.sub')::uuid); raise exception 'customer released'; exception when insufficient_privilege then null; end $$;
-- owner changes the shared password → old stops, sessions end
reset role; insert into auth.sessions values ('00000000-0000-0000-0000-00000000aaa1', '00000000-0000-0000-0000-0000000000e1');
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner');
select public.admin_set_customer_password('00000000-0000-0000-0000-0000000000e1', 'New456');
-- remove Shahar
select public.admin_remove_customer(:'shahar');
do $$ begin assert (select count(*) from public.admin_list_customers()) = 1, 'removed from list'; end $$;
-- password change cuts off the signed-in phone at once
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner');
select public.admin_add_customer('לקוח 3', 'third', 'Pass123') as third \gset
select pg_temp.as_user(:'third', 'sess-T1');
do $$ begin assert public.claim_device('phone-T-token-0000000003') = 'ok'; assert public.is_any_member(); end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner'); select public.admin_set_customer_password(:'third', 'Other99');
select pg_temp.as_user(:'third', 'sess-T1');
do $$ begin assert not public.is_any_member(), 'old session must lose access after password change';
  assert not exists (select 1 from public.site_members), 'own membership hidden too'; end $$;
select pg_temp.as_user(:'third', 'sess-T2');
do $$ begin assert public.claim_device('phone-T-token-0000000003') = 'ok'; assert public.is_any_member(), 'same phone signs in again'; end $$;
reset role;
do $$ declare h text; begin
  select encrypted_password into h from auth.users where id = '00000000-0000-0000-0000-0000000000e1';
  assert h = crypt('New456', h) and h <> crypt('Old123', h), 'shared password changed';
  assert not exists (select 1 from auth.sessions where user_id = '00000000-0000-0000-0000-0000000000e1'), 'sessions ended';
  assert (select encrypted_password <> crypt('Pass123', encrypted_password) from auth.users where email = 'shahar@customers.example.com'), 'removed: old password dead';
  assert not exists (select 1 from public.site_members m join auth.users u on u.id = m.user_id where u.email = 'shahar@customers.example.com'), 'removed: no site';
end $$;
-- anon cannot call anything
set role anon;
do $$ begin perform public.claim_device('x'); raise exception 'anon called'; exception when insufficient_privilege then null; end $$;
reset role;
select 'CUSTOMERS TESTS PASSED' as result;
