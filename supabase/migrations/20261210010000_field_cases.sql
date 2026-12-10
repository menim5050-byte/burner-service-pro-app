-- Field cases (Meni, 10.12.2026: "out of the box" directions for the technician). A separate layer from the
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
  outcome_he text,                              -- null = still open
  published boolean not null default false,
  sort int not null default 0
);
alter table public.field_cases enable row level security;
drop policy if exists field_cases_read on public.field_cases;
create policy field_cases_read on public.field_cases for select to authenticated
  using (public.is_publisher() or (public.is_any_member() and published));
drop policy if exists field_cases_write on public.field_cases;
create policy field_cases_write on public.field_cases for all to authenticated
  using (public.is_publisher()) with check (public.is_publisher());
grant select, insert, update, delete on public.field_cases to authenticated;
