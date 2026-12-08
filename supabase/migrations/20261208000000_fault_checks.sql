-- Book text under each LAMTEC fault code (S3 §10.4): causes, explanations and the manufacturer's checks, with a Hebrew
-- translation (Meni, 8.12.2026: a technician under pressure needs a clear direction without searching the book).
-- One row per distinct book text; fault_codes points to it. checks_see = the book only says "See S121".
create table if not exists public.fault_code_checks (
  id text primary key,                                   -- 'LAMTEC-CHK-001' (first code that carries this text)
  content_version text not null references public.content_versions(id),
  source_document_id text not null references public.source_documents(id),
  text_en text not null,
  text_he text not null,
  status text not null check (status in ('draft', 'partially_verified', 'verified', 'superseded', 'withdrawn')),
  published boolean not null default false,
  verified_by text,
  verified_at date,
  check (status <> 'verified' or verified_by is not null)
);
alter table public.fault_code_checks enable row level security;
create policy checks_read on public.fault_code_checks for select to authenticated
  using (public.is_publisher() or (public.is_any_member() and published and status in ('verified', 'partially_verified')));
create policy checks_write on public.fault_code_checks for all to authenticated
  using (public.is_publisher()) with check (public.is_publisher());
create trigger fault_code_checks_guard_verified before insert or update on public.fault_code_checks
  for each row execute function public.guard_verified();
alter table public.fault_codes add column if not exists checks_id text references public.fault_code_checks(id);
alter table public.fault_codes add column if not exists checks_see text;
