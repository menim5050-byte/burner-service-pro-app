-- RLS and integrity checks (A07, A08, A12). Run after the auth stub, the migration and the seed.
\set ON_ERROR_STOP on
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-0000000000cc');
insert into public.sites (id, name) values ('10000000-0000-0000-0000-00000000000a', 'DEMO site A'), ('10000000-0000-0000-0000-00000000000b', 'DEMO site B');
insert into public.site_members values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'viewer_documenter', now()),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'viewer_documenter', now());
insert into public.units (id, site_id, tag, manufacturer, family) values
  ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'DEMO-UNIT-A', 'LAMTEC', 'ETAMATIC OEM'),
  ('20000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b', 'DEMO-UNIT-B', 'LAMTEC', 'ETAMATIC OEM');
insert into public.fault_codes (id, content_version, code_space, canonical_code, original_text, applicability, status, published, source_document_id, section, printed_page, pdf_page)
  values ('DEMO-DRAFT', 'lamtec-s3-0.1', 'main_controller', 'X001', 'DEMO draft', '{}'::jsonb, 'draft', false, 'S3', 'DEMO', 1, 2);

grant select, insert, update, delete on all tables in schema public to authenticated;
set role authenticated;

-- user A
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
do $$ declare n int; begin
  select count(*) into n from public.fault_codes; assert n = 256, format('A sees %s codes, expected 256 (draft hidden)', n);
  select count(*) into n from public.fault_codes where status = 'verified'; assert n = 256, '256 verified codes (Meni: everything in the book is verified)';
  select count(*) into n from public.units; assert n = 1, 'A sees only its own unit';
end $$;
insert into public.events (client_request_id, site_id, unit_id, raw_input, decision_state, rule_id, logic_version, content_version, input, summary)
  values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', 'h009', 'matched', 'R5.1', 'logic-0.1', 'lamtec-s3-0.1', '{}', '{}');
do $$ begin  -- A12: the same logical save twice is rejected, never duplicated
  begin
    insert into public.events (client_request_id, site_id, unit_id, raw_input, decision_state, rule_id, logic_version, content_version, input, summary)
      values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', 'h009', 'matched', 'R5.1', 'logic-0.1', 'lamtec-s3-0.1', '{}', '{}');
    assert false, 'duplicate save was accepted';
  exception when unique_violation then null; end;
end $$;
do $$ begin  -- A08: A cannot write into site B
  begin
    insert into public.events (client_request_id, site_id, unit_id, raw_input, decision_state, rule_id, logic_version, content_version, input, summary)
      values (gen_random_uuid(), '10000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-00000000000b', 'H009', 'matched', 'R5.1', 'logic-0.1', 'lamtec-s3-0.1', '{}', '{}');
    assert false, 'A wrote an event into site B';
  exception when insufficient_privilege or raise_exception then null; end;
end $$;
do $$ declare n int; begin  -- events are append-only
  update public.events set raw_input = 'changed'; get diagnostics n = row_count; assert n = 0, 'event was updated';
  delete from public.events; get diagnostics n = row_count; assert n = 0, 'event was deleted';
  update public.fault_codes set status = 'verified'; get diagnostics n = row_count; assert n = 0, 'non-publisher changed content';
end $$;

-- user B
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
do $$ declare n int; begin
  select count(*) into n from public.events; assert n = 0, 'B can read events of site A';
end $$;

-- signed in but not a member of any site
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000cc', false);
do $$ declare n int; begin
  select count(*) into n from public.fault_codes; assert n = 0, 'non-member can read content';
  select count(*) into n from public.sites; assert n = 0, 'non-member can read sites';
end $$;
reset role;
select 'RLS TESTS PASSED' as result;
