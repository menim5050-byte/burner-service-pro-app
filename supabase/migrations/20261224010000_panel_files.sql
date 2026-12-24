-- History files that the boiler panel writes to a USB stick (S2 §3.6: DATA BACKUP, five SAVE DATA rows, CSV).
-- Each file is kept unchanged (gzip + base64). Only the app owner reads or writes: customers of different
-- plants still share one site, so they must not see each other's boiler history.
create table if not exists public.panel_files (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites(id),
  unit_id uuid not null references public.units(id),
  kind text not null check (kind in ('events', 'steam_pressure', 'burner_load', 'conductivity', 'level_pump')),
  file_name text not null check (length(file_name) between 1 and 200),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),           -- of the original bytes
  raw_bytes int not null check (raw_bytes between 1 and 41943040),  -- 40 MB
  row_count int not null check (row_count >= 1),
  date_from date,                                                    -- null = the file does not prove its date order
  date_to date,
  content_gz_b64 text not null check (length(content_gz_b64) between 1 and 6000000),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  check ((date_from is null) = (date_to is null) and date_from <= date_to),
  unique (unit_id, kind, sha256)                                     -- the same file saved twice is one file
);
create index if not exists panel_files_site_idx on public.panel_files (site_id);

drop trigger if exists panel_files_unit_site on public.panel_files;
create trigger panel_files_unit_site before insert on public.panel_files
  for each row execute function public.event_unit_matches_site();

alter table public.panel_files enable row level security;
drop policy if exists panel_files_read on public.panel_files;
create policy panel_files_read on public.panel_files for select to authenticated
  using (public.is_app_owner() and public.is_site_member(site_id));
drop policy if exists panel_files_insert on public.panel_files;
create policy panel_files_insert on public.panel_files for insert to authenticated
  with check (public.is_app_owner() and public.is_site_member(site_id) and created_by = auth.uid());
drop policy if exists panel_files_delete on public.panel_files;
create policy panel_files_delete on public.panel_files for delete to authenticated
  using (public.is_app_owner() and public.is_site_member(site_id));

-- No update: a stored file never changes.
revoke all on public.panel_files from public, anon, authenticated;
grant select, insert, delete on public.panel_files to authenticated;
