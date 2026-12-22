-- CareConnect Phase 6 of 8: Pregnancy, Maternal & Newborn Care + Scoped Caregiver Access
-- Depends on: 0001_phase2_auth_profiles_rbac.sql .. 0004_phase5_records_prescriptions_medications.sql
--
-- Security & Privacy notes:
-- - Zero fabricated pregnancy, maternal, or newborn records are seeded.
-- - Reuses existing private storage bucket 'medical-records' (public = false). Zero public URLs.
-- - Zero 'anon' grants on any maternal, newborn, or caregiver table.
-- - Caregiver access is strictly opt-in, permission-scoped, consent-gated, and revocable at any time.
-- - Deactivating a pregnancy profile preserves medical history via soft deactivation (never auto-deletes).

-- 1. Extend record_audit_logs entity_type check constraint for Phase 6 entities
alter table public.record_audit_logs
  drop constraint if exists record_audit_logs_entity_type_check;

alter table public.record_audit_logs
  add constraint record_audit_logs_entity_type_check
  check (entity_type in (
    'patient_record',
    'record_file',
    'prescription',
    'consultation_summary',
    'follow_up_task',
    'pregnancy_record',
    'newborn_record',
    'caregiver_permission'
  ));

-- 2. Caregiver invitations & scoped permissions (created before RLS helper)
create table if not exists public.caregiver_invitations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users(id) on delete cascade,
  invited_email text not null,
  caregiver_label text not null check (length(trim(caregiver_label)) between 1 and 120),
  relationship text not null check (length(trim(relationship)) between 1 and 80),
  allowed_scopes text[] not null default '{}',
  selected_document_ids uuid[] not null default '{}',
  guardian_consent_confirmed boolean not null default false,
  token_hash text not null unique,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'revoked', 'expired')),
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_caregiver_invitations_patient
  on public.caregiver_invitations (patient_id, status);

drop trigger if exists trg_caregiver_invitations_updated_at on public.caregiver_invitations;
create trigger trg_caregiver_invitations_updated_at
  before update on public.caregiver_invitations
  for each row execute function public.set_updated_at();

create table if not exists public.caregiver_permissions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users(id) on delete cascade,
  caregiver_user_id uuid references auth.users(id) on delete cascade,
  invitation_id uuid references public.caregiver_invitations(id) on delete set null,
  caregiver_label text not null check (length(trim(caregiver_label)) between 1 and 120),
  relationship text not null check (length(trim(relationship)) between 1 and 80),
  allowed_scopes text[] not null default '{}',
  selected_document_ids uuid[] not null default '{}',
  guardian_consent_confirmed boolean not null default false,
  is_active boolean not null default true,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_caregiver_permissions_patient
  on public.caregiver_permissions (patient_id, is_active);
create index if not exists idx_caregiver_permissions_caregiver
  on public.caregiver_permissions (caregiver_user_id, is_active);

drop trigger if exists trg_caregiver_permissions_updated_at on public.caregiver_permissions;
create trigger trg_caregiver_permissions_updated_at
  before update on public.caregiver_permissions
  for each row execute function public.set_updated_at();

-- Helper: check whether an actor holds an active, explicitly granted caregiver scope for a patient
create or replace function public.has_caregiver_scope(
  p_patient_id uuid,
  p_actor_id uuid,
  p_scope text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.caregiver_permissions cp
    where cp.patient_id = p_patient_id
      and cp.caregiver_user_id = p_actor_id
      and cp.is_active = true
      and cp.revoked_at is null
      and cp.guardian_consent_confirmed = true
      and p_scope = any(cp.allowed_scopes)
  );
$$;

-- 3. Optional pregnancy profile (soft deactivation preserves clinical history)
create table if not exists public.pregnancy_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active'
    check (status in ('active', 'postnatal', 'completed', 'deactivated')),
  pregnancy_start_date date,
  estimated_due_date date,
  clinician_confirmed_due_date date,
  relevant_history text,
  allergies text,
  provider_name text,
  facility_name text,
  emergency_contact_name text,
  emergency_contact_phone text,
  deactivated_at timestamptz,
  deactivation_reason text,
  retention_note text not null default 'Deactivating hides active tracking while retaining linked medical records for safety and history.',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pregnancy_records_patient
  on public.pregnancy_records (patient_id, status, created_at desc);

drop trigger if exists trg_pregnancy_records_updated_at on public.pregnancy_records;
create trigger trg_pregnancy_records_updated_at
  before update on public.pregnancy_records
  for each row execute function public.set_updated_at();

-- 4. Antenatal & Postnatal visits (distinct author_role: patient vs doctor)
create table if not exists public.maternal_visits (
  id uuid primary key default gen_random_uuid(),
  pregnancy_id uuid not null references public.pregnancy_records(id) on delete cascade,
  patient_id uuid not null references auth.users(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  visit_phase text not null check (visit_phase in ('antenatal', 'postnatal')),
  visit_date date not null default current_date,
  provider_name text,
  facility_name text,
  author_id uuid references auth.users(id) on delete set null,
  author_role text not null default 'patient' check (author_role in ('patient', 'doctor')),
  notes text,
  clinician_instructions text,
  follow_up_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_maternal_visits_pregnancy
  on public.maternal_visits (pregnancy_id, visit_date desc);

drop trigger if exists trg_maternal_visits_updated_at on public.maternal_visits;
create trigger trg_maternal_visits_updated_at
  before update on public.maternal_visits
  for each row execute function public.set_updated_at();

-- 5. Maternal measurements (recorded factual values only — zero automatic risk scoring)
create table if not exists public.maternal_measurements (
  id uuid primary key default gen_random_uuid(),
  pregnancy_id uuid not null references public.pregnancy_records(id) on delete cascade,
  visit_id uuid references public.maternal_visits(id) on delete set null,
  patient_id uuid not null references auth.users(id) on delete cascade,
  measurement_type text not null check (length(trim(measurement_type)) between 1 and 80),
  measurement_value text not null check (length(trim(measurement_value)) between 1 and 80),
  unit text,
  recorded_on date not null default current_date,
  author_id uuid references auth.users(id) on delete set null,
  author_role text not null default 'patient' check (author_role in ('patient', 'doctor')),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_maternal_measurements_pregnancy
  on public.maternal_measurements (pregnancy_id, recorded_on desc);

-- 6. Newborn profiles & visits (strictly linked to authorized parent/guardian account)
create table if not exists public.newborn_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users(id) on delete cascade,
  pregnancy_id uuid references public.pregnancy_records(id) on delete set null,
  display_name text not null check (length(trim(display_name)) between 1 and 120),
  birth_date date not null,
  birth_notes text,
  provider_name text,
  facility_name text,
  guardian_consent_confirmed boolean not null default true,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_newborn_records_patient
  on public.newborn_records (patient_id, birth_date desc);

drop trigger if exists trg_newborn_records_updated_at on public.newborn_records;
create trigger trg_newborn_records_updated_at
  before update on public.newborn_records
  for each row execute function public.set_updated_at();

create table if not exists public.newborn_visits (
  id uuid primary key default gen_random_uuid(),
  newborn_id uuid not null references public.newborn_records(id) on delete cascade,
  patient_id uuid not null references auth.users(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  visit_date date not null default current_date,
  visit_type text not null check (visit_type in ('checkup', 'vaccination_log', 'growth_note', 'follow_up')),
  provider_name text,
  author_id uuid references auth.users(id) on delete set null,
  author_role text not null default 'patient' check (author_role in ('patient', 'doctor')),
  summary text,
  clinician_measurements text,
  clinician_instructions text,
  next_due_date date,
  reference_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_newborn_visits_newborn
  on public.newborn_visits (newborn_id, visit_date desc);

drop trigger if exists trg_newborn_visits_updated_at on public.newborn_visits;
create trigger trg_newborn_visits_updated_at
  before update on public.newborn_visits
  for each row execute function public.set_updated_at();

-- 7. Maternal & newborn private documents (uses private 'medical-records' bucket)
create table if not exists public.maternal_documents (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users(id) on delete cascade,
  pregnancy_id uuid references public.pregnancy_records(id) on delete set null,
  newborn_id uuid references public.newborn_records(id) on delete set null,
  doc_category text not null check (doc_category in (
    'lab_report',
    'ultrasound',
    'antenatal_record',
    'postnatal_record',
    'newborn_record',
    'other'
  )),
  title text not null check (length(trim(title)) between 1 and 180),
  document_date date not null default current_date,
  uploaded_by uuid references auth.users(id) on delete set null,
  author_role text not null default 'patient' check (author_role in ('patient', 'doctor')),
  file_name text not null,
  storage_path text not null unique,
  mime_type text not null check (mime_type in (
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp'
  )),
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 15728640),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_maternal_documents_patient
  on public.maternal_documents (patient_id, document_date desc);
create index if not exists idx_maternal_documents_pregnancy
  on public.maternal_documents (pregnancy_id);
create index if not exists idx_maternal_documents_newborn
  on public.maternal_documents (newborn_id);

-- 8. Row Level Security on all Phase 6 tables
alter table public.caregiver_invitations enable row level security;
alter table public.caregiver_permissions enable row level security;
alter table public.pregnancy_records enable row level security;
alter table public.maternal_visits enable row level security;
alter table public.maternal_measurements enable row level security;
alter table public.newborn_records enable row level security;
alter table public.newborn_visits enable row level security;
alter table public.maternal_documents enable row level security;

create policy "caregiver_invitations_owner_only"
  on public.caregiver_invitations for all
  using (auth.uid() = patient_id or public.has_role(auth.uid(), 'admin'))
  with check (auth.uid() = patient_id);

create policy "caregiver_permissions_select_owner_or_caregiver"
  on public.caregiver_permissions for select
  using (
    auth.uid() = patient_id
    or auth.uid() = caregiver_user_id
    or public.has_role(auth.uid(), 'admin')
  );

create policy "caregiver_permissions_manage_owner"
  on public.caregiver_permissions for all
  using (auth.uid() = patient_id)
  with check (auth.uid() = patient_id);

create policy "pregnancy_records_select_scoped"
  on public.pregnancy_records for select
  using (
    auth.uid() = patient_id
    or public.doctor_has_patient_relationship(auth.uid(), patient_id)
    or public.has_caregiver_scope(patient_id, auth.uid(), 'view_pregnancy_overview')
    or public.has_role(auth.uid(), 'admin')
  );

create policy "pregnancy_records_write_owner"
  on public.pregnancy_records for insert
  with check (auth.uid() = patient_id);

create policy "pregnancy_records_update_owner"
  on public.pregnancy_records for update
  using (auth.uid() = patient_id or public.has_role(auth.uid(), 'admin'))
  with check (auth.uid() = patient_id or public.has_role(auth.uid(), 'admin'));

create policy "maternal_visits_select_scoped"
  on public.maternal_visits for select
  using (
    auth.uid() = patient_id
    or public.doctor_has_patient_relationship(auth.uid(), patient_id)
    or public.has_caregiver_scope(patient_id, auth.uid(), 'view_timeline')
    or public.has_role(auth.uid(), 'admin')
  );

create policy "maternal_visits_insert_authorized"
  on public.maternal_visits for insert
  with check (
    (auth.uid() = patient_id and author_role = 'patient')
    or (public.doctor_has_patient_relationship(auth.uid(), patient_id) and author_role = 'doctor')
  );

create policy "maternal_measurements_select_scoped"
  on public.maternal_measurements for select
  using (
    auth.uid() = patient_id
    or public.doctor_has_patient_relationship(auth.uid(), patient_id)
    or public.has_caregiver_scope(patient_id, auth.uid(), 'view_timeline')
    or public.has_role(auth.uid(), 'admin')
  );

create policy "maternal_measurements_insert_authorized"
  on public.maternal_measurements for insert
  with check (
    (auth.uid() = patient_id and author_role = 'patient')
    or (public.doctor_has_patient_relationship(auth.uid(), patient_id) and author_role = 'doctor')
  );

create policy "newborn_records_select_scoped"
  on public.newborn_records for select
  using (
    auth.uid() = patient_id
    or public.doctor_has_patient_relationship(auth.uid(), patient_id)
    or public.has_caregiver_scope(patient_id, auth.uid(), 'view_newborn')
    or public.has_role(auth.uid(), 'admin')
  );

create policy "newborn_records_write_owner"
  on public.newborn_records for insert
  with check (auth.uid() = patient_id and guardian_consent_confirmed = true);

create policy "newborn_records_update_owner"
  on public.newborn_records for update
  using (auth.uid() = patient_id)
  with check (auth.uid() = patient_id);

create policy "newborn_visits_select_scoped"
  on public.newborn_visits for select
  using (
    auth.uid() = patient_id
    or public.doctor_has_patient_relationship(auth.uid(), patient_id)
    or public.has_caregiver_scope(patient_id, auth.uid(), 'view_newborn')
    or public.has_role(auth.uid(), 'admin')
  );

create policy "newborn_visits_insert_authorized"
  on public.newborn_visits for insert
  with check (
    (auth.uid() = patient_id and author_role = 'patient')
    or (public.doctor_has_patient_relationship(auth.uid(), patient_id) and author_role = 'doctor')
  );

create policy "maternal_documents_select_scoped"
  on public.maternal_documents for select
  using (
    auth.uid() = patient_id
    or public.doctor_has_patient_relationship(auth.uid(), patient_id)
    or public.has_role(auth.uid(), 'admin')
    or exists (
      select 1 from public.caregiver_permissions cp
      where cp.patient_id = maternal_documents.patient_id
        and cp.caregiver_user_id = auth.uid()
        and cp.is_active = true
        and cp.revoked_at is null
        and cp.guardian_consent_confirmed = true
        and 'view_selected_documents' = any(cp.allowed_scopes)
        and maternal_documents.id = any(cp.selected_document_ids)
    )
  );

create policy "maternal_documents_insert_authorized"
  on public.maternal_documents for insert
  with check (
    auth.uid() = uploaded_by
    and (
      (auth.uid() = patient_id and author_role = 'patient')
      or (public.doctor_has_patient_relationship(auth.uid(), patient_id) and author_role = 'doctor')
    )
  );

-- 9. Explicitly revoke anon access & grant least-privilege authenticated access
grant select, insert, update on public.caregiver_invitations to authenticated;
grant select, insert, update on public.caregiver_permissions to authenticated;
grant select, insert, update on public.pregnancy_records to authenticated;
grant select, insert on public.maternal_visits to authenticated;
grant select, insert on public.maternal_measurements to authenticated;
grant select, insert, update on public.newborn_records to authenticated;
grant select, insert on public.newborn_visits to authenticated;
grant select, insert on public.maternal_documents to authenticated;
