-- Panel screenshots from the boiler book (S2), shown with the HMI pages and setting fields.
-- Book content: members read, publishers write. Never in the public code repository.
create table public.hmi_images (
  id text primary key,                                   -- 'S2-p018-1'
  source_document_id text not null references public.source_documents(id),
  printed_page int not null,
  pdf_page int not null,
  mime text not null check (mime in ('image/webp', 'image/jpeg', 'image/png')),
  width int not null,
  height int not null,
  data_base64 text not null,
  created_at timestamptz not null default now()
);
create index hmi_images_page on public.hmi_images (printed_page);
alter table public.hmi_images enable row level security;
create policy hmi_images_read on public.hmi_images for select to authenticated using (public.is_any_member());
create policy hmi_images_write on public.hmi_images for all to authenticated
  using (public.is_publisher()) with check (public.is_publisher());
