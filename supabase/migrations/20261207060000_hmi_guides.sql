-- HMI step-by-step guides (Meni 7.12.2026: explain to the technician, step by step with a picture, how to set, operate and
-- check, as in the UV app). Content only from the boiler book (S2); every step carries its printed page.
create table public.hmi_guides (
  id text primary key,                          -- 'HMI-G-72H'
  content_version text not null references public.content_versions(id),
  title_he text not null,
  title_en text not null,                       -- the book's own heading
  intro_he text not null default '',
  warning_he text not null default '',
  steps jsonb not null check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) > 0),  -- [{page, image, he}]
  section text not null,
  source_document_id text not null references public.source_documents(id),
  printed_page int not null,
  pdf_page int not null,
  sort int not null default 0,
  status text not null check (status in ('draft', 'partially_verified', 'verified', 'superseded', 'withdrawn')),
  published boolean not null default false,
  verified_by text,
  verified_at date,
  check (status <> 'verified' or verified_by is not null)
);
alter table public.hmi_guides enable row level security;
create policy hmi_guides_read on public.hmi_guides for select to authenticated
  using (public.is_publisher() or (public.is_any_member() and published and status in ('verified', 'partially_verified')));
create policy hmi_guides_write on public.hmi_guides for all to authenticated
  using (public.is_publisher()) with check (public.is_publisher());
create trigger hmi_guides_guard_verified before insert or update on public.hmi_guides
  for each row execute function public.guard_verified();
