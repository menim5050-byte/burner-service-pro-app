-- The shared account cannot change its password or e-mail through the sign-in service; postgres can.
\set ON_ERROR_STOP on
alter table auth.users add column if not exists encrypted_password text, add column if not exists email_change text,
  add column if not exists phone text, add column if not exists phone_change text, add column if not exists last_sign_in_at timestamptz;
do $$ begin if not exists (select 1 from pg_roles where rolname = 'auth_service_test') then create role auth_service_test nologin; end if; end $$;
grant usage on schema auth to auth_service_test; grant select, update on auth.users to auth_service_test;
insert into auth.users (id, email, encrypted_password) values
  ('00000000-0000-0000-0000-0000000000d1', 'field.technician@example.com', 'old-hash'),
  ('00000000-0000-0000-0000-0000000000d2', 'owner@example.org', 'owner-old');
set role auth_service_test;   -- stands for the sign-in service
update auth.users set encrypted_password = 'attacker', email = 'x@evil.test', email_change = 'x@evil.test', last_sign_in_at = now()
  where id = '00000000-0000-0000-0000-0000000000d1';
update auth.users set encrypted_password = 'owner-new' where id = '00000000-0000-0000-0000-0000000000d2';
reset role;
do $$ declare u record; begin
  select * into u from auth.users where id = '00000000-0000-0000-0000-0000000000d1';
  assert u.encrypted_password = 'old-hash', 'shared password was changed through the service';
  assert u.email = 'field.technician@example.com' and u.email_change is null, 'shared e-mail was changed';
  assert u.last_sign_in_at is not null, 'sign-in bookkeeping must still be saved';
  select * into u from auth.users where id = '00000000-0000-0000-0000-0000000000d2';
  assert u.encrypted_password = 'owner-new', 'other accounts must still change their password';
end $$;
-- As postgres (the owner's SQL) the shared password can be changed.
update auth.users set encrypted_password = 'new-by-owner' where id = '00000000-0000-0000-0000-0000000000d1';
do $$ begin
  assert (select encrypted_password from auth.users where id = '00000000-0000-0000-0000-0000000000d1') = 'new-by-owner', 'owner could not change the shared password';
end $$;
select 'SHARED LOGIN TESTS PASSED' as result;
