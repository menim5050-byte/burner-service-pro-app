-- Field cases: members read published cases only, never write; a publisher reads all and writes; anon reads nothing.
\set ON_ERROR_STOP on
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000f1'), ('00000000-0000-0000-0000-0000000000f2'), ('00000000-0000-0000-0000-0000000000f3');
insert into public.sites (id, name) values ('00000000-0000-0000-0000-00000000f001', 'FC site');
insert into public.site_members (site_id, user_id, role) values
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000f1', 'viewer_documenter'),
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000f2', 'publisher');
insert into public.field_cases (id, unit_label, case_date, author, title_he, seen_he, book_he, outside_he, checks_he, traps_he, published)
  values ('FC-DRAFT', 'x', '2026-12-10', 'x', 'x', 'x', 'x', 'x', 'x', 'x', false);
insert into public.field_case_checks (case_id, done_on, check_he) values ('FC-DRAFT', '2026-12-10', 'draft check');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false), set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1"}', false);
do $$ begin assert (select count(*) from public.field_cases) = 2, 'member sees the 2 published cases, not the draft'; end $$;
do $$ begin assert (select count(*) from public.field_case_checks) = 5, 'member sees the 5 checks of published cases only'; end $$;
do $$ begin insert into public.field_case_checks (case_id, done_on, check_he) values ('FC-2026-12-10-B2-H004', '2026-12-10', 'x');
  raise exception 'member logged a check'; exception when insufficient_privilege then null; end $$;
do $$ begin insert into public.field_cases (id, unit_label, case_date, author, title_he, seen_he, book_he, outside_he, checks_he, traps_he)
  values ('FC-X', 'x', '2026-12-10', 'x', 'x', 'x', 'x', 'x', 'x', 'x'); raise exception 'member wrote a case'; exception when insufficient_privilege then null; end $$;
update public.field_cases set outcome_he = 'hack';
do $$ begin assert (select count(*) from public.field_cases where outcome_he = 'hack') = 0, 'member updated a case'; end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f3', false), set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f3"}', false);
do $$ begin assert (select count(*) from public.field_cases) = 0, 'non-member sees nothing'; end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f2', false), set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f2"}', false);
do $$ begin assert (select count(*) from public.field_cases) = 3, 'publisher sees all incl. draft'; end $$;
update public.field_cases set outcome_he = 'נמצא', resolution_he = 'הוחלף', status = 'closed' where id = 'FC-DRAFT';
insert into public.field_case_checks (case_id, done_on, done_by, check_he, result_he) values ('FC-2026-12-10-B2-H004', '2026-12-10', 'מני', 'נוריות K2', 'K2 דולקת');
do $$ begin assert (select count(*) from public.field_case_checks) = 7, 'publisher sees all checks incl. the draft case'; end $$;
do $$ begin insert into public.field_case_checks (case_id, done_on, check_he) values ('FC-2026-12-10-B2-H004', '2026-12-10', '  ');
  raise exception 'empty check accepted'; exception when check_violation then null; end $$;
do $$ begin assert (select outcome_he from public.field_cases where id = 'FC-DRAFT') = 'נמצא', 'publisher updates'; end $$;
reset role;
set role anon;
do $$ begin perform count(*) from public.field_cases; raise exception 'anon read'; exception when insufficient_privilege then null; end $$;
do $$ begin perform count(*) from public.field_case_checks; raise exception 'anon read checks'; exception when insufficient_privilege then null; end $$;
reset role;
select 'FIELD CASES TESTS PASSED';
