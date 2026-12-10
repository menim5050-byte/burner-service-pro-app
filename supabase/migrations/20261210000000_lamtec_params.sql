-- Parameters named in the book text under a LAMTEC fault code (S3), each explained from the book with its page
-- (Meni, 10.12.2026: "I want an extra explanation in the app for every code number"). Only parameters the book
-- describes on their own get a row; the app shows the others as a book gap. fault_code_checks.param_refs lists the
-- parameter numbers each book text names, in the book's order.
create table if not exists public.lamtec_parameters (
  id text primary key,                                   -- 'LAMTEC-P-774'
  param_no text not null unique,
  content_version text not null references public.content_versions(id),
  source_document_id text not null references public.source_documents(id),
  section text not null,
  printed_page int not null,
  pdf_page int not null,
  title_en text,
  title_he text,
  min_value text,
  max_value text,
  default_value text,
  text_en text not null,
  text_he text not null,
  status text not null check (status in ('draft', 'partially_verified', 'verified', 'superseded', 'withdrawn')),
  published boolean not null default false,
  verified_by text,
  verified_at date,
  check (status <> 'verified' or verified_by is not null)
);
alter table public.lamtec_parameters enable row level security;
drop policy if exists params_read on public.lamtec_parameters;
create policy params_read on public.lamtec_parameters for select to authenticated
  using (public.is_publisher() or (public.is_any_member() and published and status in ('verified', 'partially_verified')));
drop policy if exists params_write on public.lamtec_parameters;
create policy params_write on public.lamtec_parameters for all to authenticated
  using (public.is_publisher()) with check (public.is_publisher());
drop trigger if exists lamtec_parameters_guard_verified on public.lamtec_parameters;
create trigger lamtec_parameters_guard_verified before insert or update on public.lamtec_parameters
  for each row execute function public.guard_verified();
alter table public.fault_code_checks add column if not exists param_refs text[] not null default '{}';
