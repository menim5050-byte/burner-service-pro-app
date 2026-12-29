-- HMI content access. Run after the auth stub, all migrations, seed.sql, seed_hmi.sql, seed_hmi_guides.sql, seed_rwf.sql and seed_mmt.sql.
\set ON_ERROR_STOP on
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000e1'), ('00000000-0000-0000-0000-0000000000e2');
insert into public.sites (id, name) values ('10000000-0000-0000-0000-0000000000e0', 'DEMO hmi site');
insert into public.site_members values ('10000000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-0000000000e1', 'viewer_documenter', now());
insert into public.hmi_entries (id, content_version, kind, title_en, source_document_id, printed_page, pdf_page, status, published)
  values ('DEMO-HMI-DRAFT', 'hmi-s2-0.1', 'page', 'DEMO draft', 'S2', 1, 1, 'draft', false);
grant select, insert, update, delete on all tables in schema public to authenticated;
set role authenticated;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', false);
do $$ declare n int; begin
  select count(*) into n from public.hmi_entries where source_document_id = 'S2'; assert n = 87, format('member sees %s HMI rows, expected 87 (draft hidden)', n);
  select count(*) into n from public.hmi_entries where source_document_id = 'S4'; assert n = 87, format('member sees %s RWF55 rows, expected 87 (run seed_rwf.sql first)', n);
  select count(*) into n from public.hmi_entries where source_document_id = 'S5'; assert n = 22, format('member sees %s MMT452 rows, expected 22 (run seed_mmt.sql first)', n);
  select count(*) into n from public.hmi_entries where source_document_id in ('S2', 'S4') and pdf_page <> printed_page; assert n = 0, 'S2/S4 printed page = PDF page';
  select count(*) into n from public.hmi_entries where source_document_id = 'S5' and pdf_page <> printed_page - 3; assert n = 0, 'S5 PDF page = printed page - 3';
  update public.hmi_entries set status = 'verified'; get diagnostics n = row_count; assert n = 0, 'non-publisher changed HMI content';
  delete from public.hmi_entries; get diagnostics n = row_count; assert n = 0, 'non-publisher deleted HMI content';
  select count(*) into n from public.hmi_guides where source_document_id = 'S2'; assert n = 11, format('member sees %s guides, expected 11', n);
  select count(*) into n from public.hmi_guides where source_document_id = 'S4'; assert n = 19, format('member sees %s RWF55 guides, expected 19', n);
  select count(*) into n from public.hmi_guides where source_document_id = 'S5'; assert n = 2, format('member sees %s MMT452 guides, expected 2', n);
  update public.hmi_guides set status = 'verified'; get diagnostics n = row_count; assert n = 0, 'non-publisher changed a guide';
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e2', false);
do $$ declare n int; begin
  select count(*) into n from public.hmi_entries; assert n = 0, 'non-member sees HMI content';
  select count(*) into n from public.hmi_guides; assert n = 0, 'non-member sees guides';
end $$;

reset role;
select 'HMI TESTS PASSED';
