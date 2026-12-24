-- Panel USB files: only the app owner, only on an own site; no change of a stored file; anon and customers nothing.
\set ON_ERROR_STOP on
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000a2');
insert into public.app_owners (user_id, label) values ('00000000-0000-0000-0000-0000000000a1', 'PF owner');
insert into public.sites (id, name) values ('00000000-0000-0000-0000-00000000a001', 'PF site'), ('00000000-0000-0000-0000-00000000a002', 'other site');
insert into public.site_members (site_id, user_id, role) values
  ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-0000000000a1', 'publisher'),
  ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-0000000000a2', 'viewer_documenter');
insert into public.units (id, site_id, tag) values
  ('00000000-0000-0000-0000-00000000a011', '00000000-0000-0000-0000-00000000a001', 'PF-1'),
  ('00000000-0000-0000-0000-00000000a012', '00000000-0000-0000-0000-00000000a002', 'PF-2');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false), set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1"}', false);
insert into public.panel_files (site_id, unit_id, kind, file_name, sha256, raw_bytes, row_count, date_from, date_to, content_gz_b64)
  values ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a011', 'events', 'a.csv', repeat('a', 64), 10, 2, '2026-09-01', '2026-09-02', 'x'),
         ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a011', 'burner_load', 'b.csv', repeat('a', 64), 10, 2, null, null, 'x');
do $$ begin assert (select count(*) from public.panel_files) = 2, 'owner reads own files'; end $$;
do $$ begin insert into public.panel_files (site_id, unit_id, kind, file_name, sha256, raw_bytes, row_count, content_gz_b64)
  values ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a011', 'events', 'again.csv', repeat('a', 64), 10, 2, 'x');
  raise exception 'duplicate accepted'; exception when unique_violation then null; end $$;
do $$ begin insert into public.panel_files (site_id, unit_id, kind, file_name, sha256, raw_bytes, row_count, content_gz_b64)
  values ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a011', 'flame', 'c.csv', repeat('c', 64), 10, 2, 'x');
  raise exception 'unknown kind accepted'; exception when check_violation then null; end $$;
do $$ begin insert into public.panel_files (site_id, unit_id, kind, file_name, sha256, raw_bytes, row_count, date_from, content_gz_b64)
  values ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a011', 'events', 'c.csv', repeat('c', 64), 10, 2, '2026-09-01', 'x');
  raise exception 'half a date range accepted'; exception when check_violation then null; end $$;
do $$ declare ok boolean := false; begin
  begin insert into public.panel_files (site_id, unit_id, kind, file_name, sha256, raw_bytes, row_count, content_gz_b64)
    values ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a012', 'events', 'c.csv', repeat('c', 64), 10, 2, 'x');
  exception when others then ok := true; end;
  assert ok, 'unit of another site accepted'; end $$;
do $$ begin insert into public.panel_files (site_id, unit_id, kind, file_name, sha256, raw_bytes, row_count, content_gz_b64)
  values ('00000000-0000-0000-0000-00000000a002', '00000000-0000-0000-0000-00000000a012', 'events', 'c.csv', repeat('c', 64), 10, 2, 'x');
  raise exception 'owner wrote on a site that is not theirs'; exception when insufficient_privilege or raise_exception then
  if sqlerrm like 'owner wrote%' then raise; end if; end $$;
do $$ begin update public.panel_files set file_name = 'z'; raise exception 'stored file changed'; exception when insufficient_privilege then null; end $$;
delete from public.panel_files where kind = 'burner_load';
do $$ begin assert (select count(*) from public.panel_files) = 1, 'owner deletes own file'; end $$;
-- A customer of the same site
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false), set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a2"}', false);
do $$ begin assert (select count(*) from public.panel_files) = 0, 'customer reads panel files'; end $$;
do $$ begin insert into public.panel_files (site_id, unit_id, kind, file_name, sha256, raw_bytes, row_count, content_gz_b64)
  values ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a011', 'events', 'd.csv', repeat('d', 64), 10, 2, 'x');
  raise exception 'customer wrote'; exception when insufficient_privilege then null; end $$;
delete from public.panel_files;
reset role;
do $$ begin assert (select count(*) from public.panel_files) = 1, 'customer deleted a file'; end $$;
set role anon;
do $$ begin perform count(*) from public.panel_files; raise exception 'anon read'; exception when insufficient_privilege then null; end $$;
reset role;
select 'PANEL FILES TESTS PASSED';
