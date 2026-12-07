-- Only an app owner can set or change 'verified' (review finding 2). Run after the stub, all migrations and both seeds.
\set ON_ERROR_STOP on
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000f1'), ('00000000-0000-0000-0000-0000000000f2');
insert into public.sites (id, name) values ('10000000-0000-0000-0000-0000000000f0', 'DEMO guard site');
insert into public.site_members values
  ('10000000-0000-0000-0000-0000000000f0', '00000000-0000-0000-0000-0000000000f1', 'publisher', now()),
  ('10000000-0000-0000-0000-0000000000f0', '00000000-0000-0000-0000-0000000000f2', 'publisher', now());
insert into public.app_owners (user_id, label) values ('00000000-0000-0000-0000-0000000000f2', 'DEMO-OWNER');
-- Since Meni marked everything verified (7.12.2026) the seeds have no unverified rows: make two test rows unverified first (local test DB only).
update public.fault_codes set status = 'partially_verified', verified_by = null, verified_at = null where canonical_code = 'H010';
update public.hmi_entries set status = 'partially_verified', verified_by = null, verified_at = null where id = 'HMI-AL-01';
grant select, insert, update, delete on all tables in schema public to authenticated;
set role authenticated;

-- A publisher who is not an owner.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
do $$ declare blocked boolean; begin
  select count(*) = 0 from public.app_owners into blocked; assert blocked, 'clients must not read app_owners';
  blocked := false;
  begin update public.fault_codes set status = 'verified', verified_by = 'anyone' where canonical_code = 'H010';
  exception when others then blocked := true; end;
  assert blocked, 'publisher set verified on a fault code';
  blocked := false;
  begin update public.fault_codes set explanation_he = 'x' where canonical_code = 'H009';
  exception when others then blocked := true; end;
  assert blocked, 'publisher changed a verified fault code';
  blocked := false;
  begin update public.hmi_entries set status = 'verified', verified_by = 'anyone' where id = 'HMI-AL-01';
  exception when others then blocked := true; end;
  assert blocked, 'publisher set verified on an HMI entry';
end $$;
-- Non-verified edits by a publisher still work.
do $$ declare n int; begin
  update public.hmi_entries set title_he = title_he where id = 'HMI-AL-01'; get diagnostics n = row_count;
  assert n = 1, 'publisher can still edit a partially verified row';
end $$;

-- The owner: verified_by is filled by the server, whatever the client sends.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f2', false);
do $$ declare v text; begin
  update public.hmi_entries set status = 'verified', verified_by = 'spoofed' where id = 'HMI-AL-01';
  select verified_by into v from public.hmi_entries where id = 'HMI-AL-01';
  assert v = 'DEMO-OWNER', format('verified_by = %s, expected DEMO-OWNER', v);
end $$;

reset role;
select 'VERIFIED GUARD TESTS PASSED';
