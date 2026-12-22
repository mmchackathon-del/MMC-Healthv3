-- CareConnect Phase 3 Migration: Hospital Directory, Global Extensibility & Emergency Contacts
-- Reference source: Nepal National Health Facility Registry (NHFR) https://nhfr.mohp.gov.np/
-- Run after 0001_phase2_auth_profiles_rbac.sql (requires public.has_role and public.set_updated_at)

create type public.facility_verification_status as enum (
  'unverified',
  'registered',
  'verified',
  'disputed'
);

-- 1. Authorized data sources (NHFR, MoHP, provincial registries, partner imports)
create table if not exists public.facility_data_sources (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null default 'NP',
  source_key text not null unique,
  name text not null,
  official_url text,
  license_note text,
  coverage_note text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger facility_data_sources_updated_at
  before update on public.facility_data_sources
  for each row execute function public.set_updated_at();

-- 2. Healthcare facilities (country-extensible; Nepal priority)
create table if not exists public.healthcare_facilities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  country_code char(2) not null default 'NP',
  name text not null,
  facility_type text not null,
  ownership text,
  authority_level text,
  province text not null,
  district text not null,
  municipality text not null,
  ward text,
  address text,
  phone text,
  official_website text,
  latitude double precision check (latitude is null or (latitude >= -90 and latitude <= 90)),
  longitude double precision check (longitude is null or (longitude >= -180 and longitude <= 180)),
  emergency_services_verified boolean not null default false,
  bed_capacity integer check (bed_capacity is null or bed_capacity >= 0),
  departments text[] not null default '{}',
  specializations text[] not null default '{}',
  data_source_id uuid references public.facility_data_sources(id) on delete set null,
  verification_status public.facility_verification_status not null default 'unverified',
  last_verified_at timestamptz,
  is_active boolean not null default true,
  deactivated_reason text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger healthcare_facilities_updated_at
  before update on public.healthcare_facilities
  for each row execute function public.set_updated_at();

-- 3. Facility services (normalized service tags per facility)
create table if not exists public.facility_services (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.healthcare_facilities(id) on delete cascade,
  service_name text not null,
  service_category text,
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  unique (facility_id, service_name)
);

-- 4. External registry identifiers (preserves NHFR codes, HMIS codes, global IDs)
create table if not exists public.facility_identifiers (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.healthcare_facilities(id) on delete cascade,
  identifier_type text not null,
  identifier_value text not null,
  source_id uuid references public.facility_data_sources(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (identifier_type, identifier_value)
);

-- 5. Verification audit trail (admin-only writes)
create table if not exists public.facility_verifications (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.healthcare_facilities(id) on delete cascade,
  previous_status public.facility_verification_status,
  new_status public.facility_verification_status not null,
  notes text,
  verified_by uuid not null references auth.users(id) on delete restrict,
  verified_at timestamptz not null default now()
);

-- 6. Country-specific verified emergency numbers (never reuse Nepal numbers for other countries)
create table if not exists public.emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null,
  service_code text not null,
  service_name_en text not null,
  service_name_ne text,
  phone_number text not null,
  coverage_en text not null,
  coverage_ne text,
  description_en text not null,
  description_ne text,
  source_url text,
  verified_on date not null,
  is_primary_ambulance boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (country_code, service_code)
);

create trigger emergency_contacts_updated_at
  before update on public.emergency_contacts
  for each row execute function public.set_updated_at();

-- Indexes for fast regional filtering, geographic bounding-box scans & text search
create index if not exists idx_facilities_country_active_region
  on public.healthcare_facilities (country_code, is_active, province, district, municipality);

create index if not exists idx_facilities_type
  on public.healthcare_facilities (facility_type);

create index if not exists idx_facilities_geo
  on public.healthcare_facilities (latitude, longitude)
  where latitude is not null and longitude is not null and is_active = true;

create index if not exists idx_facilities_search_fts
  on public.healthcare_facilities
  using gin (to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(address, '') || ' ' || coalesce(municipality, '') || ' ' || coalesce(district, '') || ' ' || coalesce(province, '')));

create index if not exists idx_facility_services_name
  on public.facility_services (service_name);

create index if not exists idx_facility_identifiers_lookup
  on public.facility_identifiers (identifier_type, identifier_value);

create index if not exists idx_emergency_contacts_country
  on public.emergency_contacts (country_code, is_active, sort_order);

-- Row Level Security
alter table public.facility_data_sources enable row level security;
alter table public.healthcare_facilities enable row level security;
alter table public.facility_services enable row level security;
alter table public.facility_identifiers enable row level security;
alter table public.facility_verifications enable row level security;
alter table public.emergency_contacts enable row level security;

-- Public read policies (active directory records only; scoped by role so anon never calls has_role)
create policy "Public can read data sources"
  on public.facility_data_sources for select
  to anon, authenticated
  using (true);

create policy "Anon can read active facilities"
  on public.healthcare_facilities for select
  to anon
  using (is_active = true);

create policy "Authenticated can read active facilities"
  on public.healthcare_facilities for select
  to authenticated
  using (is_active = true or public.has_role(auth.uid(), 'admin'));

create policy "Anon can read services of active facilities"
  on public.facility_services for select
  to anon
  using (
    exists (
      select 1 from public.healthcare_facilities f
      where f.id = facility_id and f.is_active = true
    )
  );

create policy "Authenticated can read services of active facilities"
  on public.facility_services for select
  to authenticated
  using (
    exists (
      select 1 from public.healthcare_facilities f
      where f.id = facility_id and (f.is_active = true or public.has_role(auth.uid(), 'admin'))
    )
  );

create policy "Anon can read identifiers of active facilities"
  on public.facility_identifiers for select
  to anon
  using (
    exists (
      select 1 from public.healthcare_facilities f
      where f.id = facility_id and f.is_active = true
    )
  );

create policy "Authenticated can read identifiers of active facilities"
  on public.facility_identifiers for select
  to authenticated
  using (
    exists (
      select 1 from public.healthcare_facilities f
      where f.id = facility_id and (f.is_active = true or public.has_role(auth.uid(), 'admin'))
    )
  );

create policy "Admins can read verification logs"
  on public.facility_verifications for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create policy "Anon can read active emergency contacts"
  on public.emergency_contacts for select
  to anon
  using (is_active = true);

create policy "Authenticated can read active emergency contacts"
  on public.emergency_contacts for select
  to authenticated
  using (is_active = true or public.has_role(auth.uid(), 'admin'));

-- Admin-only write policies (scoped to authenticated so anon never executes has_role)
create policy "Admins manage data sources"
  on public.facility_data_sources for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

create policy "Admins manage healthcare facilities"
  on public.healthcare_facilities for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

create policy "Admins manage facility services"
  on public.facility_services for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

create policy "Admins manage facility identifiers"
  on public.facility_identifiers for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

create policy "Admins insert verification logs"
  on public.facility_verifications for insert
  to authenticated
  with check (public.has_role(auth.uid(), 'admin') and verified_by = auth.uid());

create policy "Admins manage emergency contacts"
  on public.emergency_contacts for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- Explicit least-privilege table grants (RLS policies still enforce row-level security)
grant select on public.facility_data_sources to anon, authenticated;
grant insert, update, delete on public.facility_data_sources to authenticated;

grant select on public.healthcare_facilities to anon, authenticated;
grant insert, update, delete on public.healthcare_facilities to authenticated;

grant select on public.facility_services to anon, authenticated;
grant insert, update, delete on public.facility_services to authenticated;

grant select on public.facility_identifiers to anon, authenticated;
grant insert, update, delete on public.facility_identifiers to authenticated;

revoke all on public.facility_verifications from anon, public;
grant select, insert on public.facility_verifications to authenticated;

grant select on public.emergency_contacts to anon, authenticated;
grant insert, update, delete on public.emergency_contacts to authenticated;

-- Seed ONLY authoritative data source metadata & verified public Nepal emergency numbers (NO fabricated hospitals)
insert into public.facility_data_sources (country_code, source_key, name, official_url, license_note, coverage_note)
values (
  'NP',
  'nhfr-mohp-nepal',
  'Nepal National Health Facility Registry (NHFR) — MoHP',
  'https://nhfr.mohp.gov.np/',
  'Official Ministry of Health and Population registry. Programmatic API access requires developer sign-up/authorization.',
  'No bulk records are auto-scraped. Administrators import authorized CSV exports or verified individual records.'
)
on conflict (source_key) do nothing;

insert into public.emergency_contacts (
  country_code, service_code, service_name_en, service_name_ne, phone_number,
  coverage_en, coverage_ne, description_en, description_ne,
  source_url, verified_on, is_primary_ambulance, sort_order
)
values
  ('NP', 'ambulance', 'Ambulance Dispatch (102)', 'एम्बुलेन्स सेवा (१०२)', '102', 'Nepal · Toll-free 24/7', 'नेपाल · निःशुल्क २४/७', 'Primary ambulance dispatch short code. Routes calls including Nepal Ambulance Service (NAS) in greater Kathmandu/Patan valleys.', 'मुख्य एम्बुलेन्स डिस्प्याच नम्बर। काठमाडौं/पाटन उपत्यकालगायत नेपाल एम्बुलेन्स सेवासमेत यसैमा जोडिन्छ।', 'https://www.nepalambulanceservice.org/content/index/call', '2026-12-22', true, 10),
  ('NP', 'police', 'Nepal Police', 'नेपाल प्रहरी', '100', 'Nepal · Toll-free', 'नेपाल · निःशुल्क', 'National police emergency response and immediate safety assistance.', 'राष्ट्रिय प्रहरी आकस्मिक सहयोग र सुरक्षा सेवा।', 'https://www.ncell.com.np/en/individual/emergency-services-information', '2026-12-22', false, 20),
  ('NP', 'fire', 'Fire Brigade', 'दमकल सेवा', '101', 'Nepal · Toll-free', 'नेपाल · निःशुल्क', 'Firefighting and fire rescue emergency line.', 'आगलागी नियन्त्रण तथा उद्धार आकस्मिक सेवा।', 'https://www.ncell.com.np/en/individual/emergency-services-information', '2026-12-22', false, 30),
  ('NP', 'traffic', 'Traffic Police', 'ट्राफिक प्रहरी', '103', 'Nepal · Toll-free', 'नेपाल · निःशुल्क', 'Road accident reporting and traffic emergency assistance.', 'सडक दुर्घटना सूचना तथा ट्राफिक आकस्मिक सहयोग।', 'https://www.ncell.com.np/en/individual/emergency-services-information', '2026-12-22', false, 40),
  ('NP', 'bipad', 'Bipad Disaster Helpline', 'विपद् आकस्मिक हेल्पलाइन', '1234', 'Nepal · MoHA NEOC/DEOC', 'नेपाल · गृह मन्त्रालय NEOC/DEOC', 'Disaster rescue and relief coordination for floods, landslides, and earthquakes.', 'बाढी, पहिरो र भूकम्पजस्ता विपद् उद्धार तथा राहत समन्वय सेवा।', 'https://www.ncell.com.np/en/individual/emergency-services-information', '2026-12-22', false, 50),
  ('NP', 'child', 'Child Helpline', 'बाल हेल्पलाइन', '1098', 'Nepal · Toll-free', 'नेपाल · निःशुल्क', 'Support and protection helpline for children in distress.', 'संकटमा परेका बालबालिकाको सहयोग र संरक्षण सेवा।', 'https://www.ncell.com.np/en/individual/emergency-services-information', '2026-12-22', false, 60),
  ('NP', 'women', 'Women Helpline', 'महिला हेल्पलाइन', '1145', 'Nepal · Toll-free', 'नेपाल · निःशुल्क', 'Support helpline for women facing violence or urgent distress.', 'हिंसा वा समस्यामा परेका महिलाका लागि सहयोग हेल्पलाइन।', 'https://www.ncell.com.np/en/individual/emergency-services-information', '2026-12-22', false, 70),
  ('NP', 'weather', 'Hydrology & Flood Warning', 'मौसम तथा बाढी पूर्वसूचना', '1155', 'Nepal · DHM', 'नेपाल · जल तथा मौसम विभाग', 'Flood early warning and disaster weather alerts.', 'बाढी पूर्वसूचना तथा विपद् मौसम जानकारी।', 'https://www.ncell.com.np/en/individual/emergency-services-information', '2026-12-22', false, 80),
  ('NP', 'mental_health', 'National Suicide Prevention Helpline', 'राष्ट्रिय आत्महत्या रोकथाम हेल्पलाइन', '1166', 'Nepal · Toll-free', 'नेपाल · निःशुल्क', 'Mental health crisis counseling helpline (Patan Hospital / national line).', 'मानसिक स्वास्थ्य संकट परामर्श हेल्पलाइन।', 'https://www.ncell.com.np/en/individual/emergency-services-information', '2026-12-22', false, 90)
on conflict (country_code, service_code) do nothing;
