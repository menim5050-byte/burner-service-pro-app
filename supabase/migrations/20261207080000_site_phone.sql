-- Company phone shown in the unit pill (Meni, 7.12.2026). Applied live with SQL; members already read sites (sites_read).
alter table public.sites add column if not exists phone text;
