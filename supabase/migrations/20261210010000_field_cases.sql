-- Field cases (Meni, 10.12.2026: "out of the box" directions for the technician, and a field-learning memory:
-- a year later the same symptoms find the earlier case, its checks and the fix). A separate layer from the
-- manufacturer books, always shown as "ניסיון שטח (לא מהספר)". Each case links to fault codes; checks are observe/
-- measure only. Written by the owner; members read published cases.
create table if not exists public.field_cases (
  id text primary key,                          -- 'FC-2026-12-10-B1-H009'
  codes text[] not null default '{}',           -- fault_codes.id, e.g. {'LAMTEC-ETA-009'}
  unit_label text not null,                     -- 'דוד 1'
  case_date date not null,
  author text not null,
  title_he text not null,
  seen_he text not null,
  book_he text not null,
  outside_he text not null,
  checks_he text not null,                      -- one check per line
  traps_he text not null,
  outcome_he text,                              -- what was found in the end (root cause); null = not known yet
  resolution_he text,                           -- what was done that solved it
  symptoms text[] not null default '{}',        -- short symptom words for search, e.g. {'רואים להבה'}
  status text not null default 'open' check (status in ('open', 'closed')),
  published boolean not null default false,
  sort int not null default 0,
  updated_at timestamptz not null default now()
);
-- What was checked on the case, when, by whom and what came out: the case's own log (documentation, not instructions).
create table if not exists public.field_case_checks (
  id bigint generated always as identity primary key,
  case_id text not null references public.field_cases(id) on delete cascade,
  done_on date not null,
  done_by text not null default '',
  check_he text not null check (length(trim(check_he)) > 0),
  result_he text not null default '',
  -- a site action on a safety item or a setting (bridging, safety time, gas pressure): shown with a red warning
  site_action boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists field_case_checks_case on public.field_case_checks(case_id);
alter table public.field_case_checks enable row level security;
drop policy if exists field_case_checks_read on public.field_case_checks;
create policy field_case_checks_read on public.field_case_checks for select to authenticated
  using (public.is_publisher() or (public.is_any_member() and exists (select 1 from public.field_cases c where c.id = case_id and c.published)));
drop policy if exists field_case_checks_write on public.field_case_checks;
create policy field_case_checks_write on public.field_case_checks for all to authenticated
  using (public.is_publisher()) with check (public.is_publisher());
grant select, insert, update, delete on public.field_case_checks to authenticated;
alter table public.field_cases enable row level security;
drop policy if exists field_cases_read on public.field_cases;
create policy field_cases_read on public.field_cases for select to authenticated
  using (public.is_publisher() or (public.is_any_member() and published));
drop policy if exists field_cases_write on public.field_cases;
create policy field_cases_write on public.field_cases for all to authenticated
  using (public.is_publisher()) with check (public.is_publisher());
grant select, insert, update, delete on public.field_cases to authenticated;
