-- Burner Service Pro – Gate 3 schema (v0.1).
-- Content (sources, fault codes) is readable by signed-in site members; only publishers change it.
-- Field data (events, evidence) is isolated per site. Events are append-only.

create extension if not exists pgcrypto;

-- ── Sites and roles ──────────────────────────────────────────────────────────
create table public.sites (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.site_members (
  site_id uuid not null references public.sites(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('viewer_documenter', 'content_reviewer', 'publisher')),
  created_at timestamptz not null default now(),
  primary key (site_id, user_id)
);

create or replace function public.is_site_member(p_site uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from site_members where site_id = p_site and user_id = auth.uid());
$$;

create or replace function public.is_publisher()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from site_members where user_id = auth.uid() and role = 'publisher');
$$;

create or replace function public.is_any_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from site_members where user_id = auth.uid());
$$;

-- ── Equipment ────────────────────────────────────────────────────────────────
-- NULL = unknown. The reason is kept in unknown_reasons, e.g. {"variant": "לא צולמה תווית"}.
create table public.units (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites(id) on delete cascade,
  tag text not null,
  manufacturer text,
  family text,
  variant text check (variant in ('OEM', 'S_OEM')),
  firmware text,
  fuel text check (fuel in ('gas', 'oil', 'dual')),
  pilot_burner boolean,
  identified_from text check (identified_from in ('type_plate', 'manual', 'site_doc', 'user_report')),
  unknown_reasons jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (site_id, tag)
);

-- ── Sources and content ──────────────────────────────────────────────────────
create table public.source_documents (
  id text primary key,                         -- 'S3'
  title text not null,
  publication_no text,                         -- 'DLT2008-16-aEN-067'
  edition_year int,
  pdf_pages int,
  pdf_page_offset int not null default 0,      -- pdf_page = printed_page + offset (S3: 1)
  storage_path text,                           -- private bucket path, never a public link
  usage_note text,
  verification_status text not null check (verification_status in ('verified', 'partially_verified', 'unverified'))
);

create table public.content_versions (
  id text primary key,                         -- 'lamtec-s3-0.1'
  created_at timestamptz not null default now(),
  published_by uuid references auth.users(id),
  note text
);

create table public.fault_codes (
  id text primary key,                         -- 'LAMTEC-ETA-009'
  content_version text not null references public.content_versions(id),
  code_space text not null check (code_space in ('main_controller', 'o2_trim', 'boiler_plc')),
  canonical_code text not null,                -- 'H009' – prefix and zeros kept
  approved_aliases text[] not null default '{}',
  original_text text not null,
  explanation_he text not null default '',
  applicability jsonb not null,                -- {"manufacturer":"LAMTEC","family":"ETAMATIC OEM","firmware":"all_confirmed"}
  status text not null check (status in ('draft', 'partially_verified', 'verified', 'superseded', 'withdrawn')),
  published boolean not null default false,
  conflict_note text,
  source_document_id text not null references public.source_documents(id),
  section text not null,
  printed_page int not null,
  pdf_page int not null,
  verified_by text,                            -- only Meni sets verified
  verified_at date,
  check (status <> 'verified' or verified_by is not null),
  unique (content_version, code_space, canonical_code)
);

-- ── Field data ───────────────────────────────────────────────────────────────
create table public.events (
  id uuid primary key default gen_random_uuid(),
  client_request_id uuid not null unique,      -- A12: a repeated save is one event, never a silent duplicate
  site_id uuid not null references public.sites(id),
  unit_id uuid not null references public.units(id),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  time_zone text not null default 'Asia/Jerusalem',
  raw_input text not null,                     -- exactly as typed
  decision_state text not null,
  rule_id text not null,
  logic_version text not null,
  content_version text not null,
  input jsonb not null,                        -- UserInput (field reports, stage, op hours counter...)
  summary jsonb not null                       -- TechnicianSummary at the time of saving (A10)
);

create or replace function public.event_unit_matches_site()
returns trigger language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from public.units u where u.id = new.unit_id and u.site_id = new.site_id) then
    raise exception 'unit does not belong to site';
  end if;
  return new;
end $$;
create trigger events_unit_site before insert on public.events
  for each row execute function public.event_unit_matches_site();

create table public.evidence (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  site_id uuid not null references public.sites(id),
  storage_path text not null,                  -- private bucket: <site_id>/<event_id>/<file>
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp', 'video/mp4')),
  bytes int not null check (bytes > 0 and bytes <= 50 * 1024 * 1024),
  share_with_technician boolean not null default false,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);

-- ── Row level security ───────────────────────────────────────────────────────
alter table public.sites enable row level security;
alter table public.site_members enable row level security;
alter table public.units enable row level security;
alter table public.source_documents enable row level security;
alter table public.content_versions enable row level security;
alter table public.fault_codes enable row level security;
alter table public.events enable row level security;
alter table public.evidence enable row level security;

create policy sites_read on public.sites for select to authenticated using (public.is_site_member(id));
create policy members_read_own on public.site_members for select to authenticated using (user_id = auth.uid());
create policy units_read on public.units for select to authenticated using (public.is_site_member(site_id));

-- Content: members read published, visible records (R5.3); publishers read and write everything.
create policy sources_read on public.source_documents for select to authenticated using (public.is_any_member());
create policy versions_read on public.content_versions for select to authenticated using (public.is_any_member());
create policy codes_read on public.fault_codes for select to authenticated
  using (public.is_publisher() or (public.is_any_member() and published and status in ('verified', 'partially_verified')));
create policy codes_write on public.fault_codes for all to authenticated
  using (public.is_publisher()) with check (public.is_publisher());
create policy sources_write on public.source_documents for all to authenticated
  using (public.is_publisher()) with check (public.is_publisher());
create policy versions_write on public.content_versions for all to authenticated
  using (public.is_publisher()) with check (public.is_publisher());

-- Events: site members read and add. No update or delete policy → append-only.
create policy events_read on public.events for select to authenticated using (public.is_site_member(site_id));
create policy events_insert on public.events for insert to authenticated
  with check (public.is_site_member(site_id) and created_by = auth.uid());

create policy evidence_read on public.evidence for select to authenticated using (public.is_site_member(site_id));
create policy evidence_insert on public.evidence for insert to authenticated
  with check (public.is_site_member(site_id) and created_by = auth.uid()
              and exists (select 1 from public.events e where e.id = event_id and e.site_id = evidence.site_id));

-- Helpers are for RLS only: not callable by anonymous clients.
revoke execute on function public.is_site_member(uuid), public.is_publisher(), public.is_any_member() from anon, public;
grant execute on function public.is_site_member(uuid), public.is_publisher(), public.is_any_member() to authenticated;
