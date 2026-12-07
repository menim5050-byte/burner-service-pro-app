-- HMI module: boiler panel content (alarms, setting fields, panel pages) from S2. Same rules as fault_codes.
create table public.hmi_entries (
  id text primary key,                          -- 'HMI-AL-01'
  content_version text not null references public.content_versions(id),
  kind text not null check (kind in ('alarm', 'parameter', 'page')),
  title_en text not null,                       -- exactly as in the book
  title_he text not null default '',
  body_en text not null default '',
  body_he text not null default '',
  effect_en text,
  effect_he text,
  access text check (access in ('read', 'write')),
  section text,
  source_document_id text not null references public.source_documents(id),
  printed_page int not null,
  pdf_page int not null,
  status text not null check (status in ('draft', 'partially_verified', 'verified', 'superseded', 'withdrawn')),
  published boolean not null default false,
  verified_by text,
  verified_at date,
  check (status <> 'verified' or verified_by is not null),
  check ((kind = 'alarm') = (effect_en is not null)),
  check ((kind = 'parameter') = (access is not null))
);
alter table public.hmi_entries enable row level security;
create policy hmi_read on public.hmi_entries for select to authenticated
  using (public.is_publisher() or (public.is_any_member() and published and status in ('verified', 'partially_verified')));
create policy hmi_write on public.hmi_entries for all to authenticated
  using (public.is_publisher()) with check (public.is_publisher());
