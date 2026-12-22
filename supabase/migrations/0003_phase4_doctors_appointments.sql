-- CareConnect Phase 4 Migration: Doctor Management, Verification, Availability, Appointments & Notifications
-- Run after 0001_phase2_auth_profiles_rbac.sql and 0002_phase3_hospitals_emergency.sql
-- Safe for PostgreSQL / Supabase. Enables RLS on every table and uses transaction-safe booking + GiST exclusion.

create extension if not exists "btree_gist";

-- 1. Extend existing enums / create new Phase 4 enums
alter type public.doctor_verification_status add value if not exists 'suspended';

do $$ begin
  create type public.consultation_method as enum ('in_person', 'remote');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.appointment_status as enum (
    'pending',
    'confirmed',
    'rejected',
    'cancelled',
    'completed',
    'rescheduled'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.availability_entry_type as enum (
    'recurring',
    'one_time',
    'exception_unavailable',
    'break'
  );
exception
  when duplicate_object then null;
end $$;

-- 2. Extend existing public.doctor_profiles (do NOT duplicate table)
alter table public.doctor_profiles
  add column if not exists slug text unique,
  add column if not exists bio text check (bio is null or char_length(bio) <= 1500),
  add column if not exists province text check (province is null or char_length(province) <= 80),
  add column if not exists district text check (district is null or char_length(district) <= 80),
  add column if not exists municipality text check (municipality is null or char_length(municipality) <= 100),
  add column if not exists hospital_facility_id uuid references public.healthcare_facilities(id) on delete set null,
  add column if not exists consultation_methods public.consultation_method[] not null default array['in_person'::public.consultation_method],
  add column if not exists consultation_fee_npr integer check (consultation_fee_npr is null or consultation_fee_npr >= 0),
  add column if not exists languages_spoken text[] not null default array['en', 'ne'],
  add column if not exists slot_duration_minutes integer not null default 30 check (slot_duration_minutes between 10 and 120),
  add column if not exists booking_instructions text check (booking_instructions is null or char_length(booking_instructions) <= 1000),
  add column if not exists verification_note text check (verification_note is null or char_length(verification_note) <= 1000);

create index if not exists idx_doctor_profiles_location
  on public.doctor_profiles (province, district);
create index if not exists idx_doctor_profiles_facility
  on public.doctor_profiles (hospital_facility_id);
create index if not exists idx_doctor_profiles_slug
  on public.doctor_profiles (slug);

-- Protect new admin-only column verification_note in existing trigger
create or replace function public.protect_doctor_verification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.verification_status is distinct from old.verification_status
      or new.verified_by is distinct from old.verified_by
      or new.verified_at is distinct from old.verified_at
      or new.verification_note is distinct from old.verification_note)
     and not public.has_role(auth.uid(), 'admin') then
    raise exception 'Only an authorized administrator may change doctor verification status.';
  end if;
  return new;
end;
$$;

-- 3. Doctor Credentials (private supporting documents & licensing details)
create table if not exists public.doctor_credentials (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctor_profiles(user_id) on delete cascade,
  credential_type text not null check (credential_type in ('license', 'degree', 'registration', 'affiliation', 'other')),
  title text not null check (char_length(title) between 2 and 160),
  issuing_authority text check (issuing_authority is null or char_length(issuing_authority) <= 160),
  credential_number text check (credential_number is null or char_length(credential_number) <= 100),
  issued_on date,
  expires_on date,
  storage_path text,
  file_name text,
  mime_type text,
  file_size_bytes integer check (file_size_bytes is null or (file_size_bytes > 0 and file_size_bytes <= 5242880)),
  review_status text not null default 'pending' check (review_status in ('pending', 'verified', 'rejected', 'info_requested')),
  review_note text check (review_note is null or char_length(review_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_doctor_credentials_doctor
  on public.doctor_credentials (doctor_id);

drop trigger if exists trg_doctor_credentials_updated_at on public.doctor_credentials;
create trigger trg_doctor_credentials_updated_at
  before update on public.doctor_credentials
  for each row execute function public.set_updated_at();

-- 4. Doctor Verification Audit Log (admin-only writes)
create table if not exists public.doctor_verifications (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctor_profiles(user_id) on delete cascade,
  previous_status public.doctor_verification_status,
  new_status public.doctor_verification_status not null,
  action_type text not null check (action_type in ('under_review', 'verified', 'rejected', 'suspended', 'info_requested', 'reinstated')),
  notes text check (notes is null or char_length(notes) <= 1500),
  reviewed_by uuid not null references auth.users(id) on delete restrict,
  reviewed_at timestamptz not null default now()
);

create index if not exists idx_doctor_verifications_doctor
  on public.doctor_verifications (doctor_id, reviewed_at desc);

-- 5. Doctor Availability (Nepal timezone Asia/Kathmandu local schedule rules)
create table if not exists public.doctor_availability (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctor_profiles(user_id) on delete cascade,
  entry_type public.availability_entry_type not null default 'recurring',
  day_of_week smallint check (day_of_week is null or day_of_week between 0 and 6),
  specific_date date,
  start_time time,
  end_time time,
  slot_duration_minutes integer not null default 30 check (slot_duration_minutes between 10 and 120),
  consultation_methods public.consultation_method[] not null default array['in_person'::public.consultation_method],
  timezone text not null default 'Asia/Kathmandu',
  note text check (note is null or char_length(note) <= 240),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_availability_date_or_day check (
    (entry_type = 'recurring' and day_of_week is not null and start_time is not null and end_time is not null and start_time < end_time)
    or (entry_type = 'one_time' and specific_date is not null and start_time is not null and end_time is not null and start_time < end_time)
    or (entry_type = 'exception_unavailable' and specific_date is not null)
    or (entry_type = 'break' and (day_of_week is not null or specific_date is not null) and start_time is not null and end_time is not null and start_time < end_time)
  )
);

create index if not exists idx_doctor_availability_doctor
  on public.doctor_availability (doctor_id, is_active, entry_type);

drop trigger if exists trg_doctor_availability_updated_at on public.doctor_availability;
create trigger trg_doctor_availability_updated_at
  before update on public.doctor_availability
  for each row execute function public.set_updated_at();

-- 6. Appointments (UTC timestamptz storage + explicit Asia/Kathmandu presentation timezone)
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  patient_id uuid not null references auth.users(id) on delete cascade,
  doctor_id uuid not null references public.doctor_profiles(user_id) on delete restrict,
  hospital_facility_id uuid references public.healthcare_facilities(id) on delete set null,
  appointment_type public.consultation_method not null,
  status public.appointment_status not null default 'pending',
  scheduled_start timestamptz not null,
  scheduled_end timestamptz not null,
  timezone text not null default 'Asia/Kathmandu',
  reason_for_visit text check (reason_for_visit is null or char_length(reason_for_visit) <= 500),
  patient_questions text check (patient_questions is null or char_length(patient_questions) <= 2000),
  consultation_instructions text check (consultation_instructions is null or char_length(consultation_instructions) <= 1500),
  cancellation_reason text check (cancellation_reason is null or char_length(cancellation_reason) <= 500),
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason) <= 500),
  rescheduled_from_id uuid references public.appointments(id) on delete set null,
  follow_up_required boolean not null default false,
  follow_up_date date,
  follow_up_instructions text check (follow_up_instructions is null or char_length(follow_up_instructions) <= 1500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_appointments_time_order check (scheduled_end > scheduled_start),
  constraint excl_doctor_no_double_booking exclude using gist (
    doctor_id with =,
    tstzrange(scheduled_start, scheduled_end, '[)') with &&
  ) where (status in ('pending', 'confirmed', 'rescheduled'))
);

create index if not exists idx_appointments_patient on public.appointments (patient_id, scheduled_start desc);
create index if not exists idx_appointments_doctor on public.appointments (doctor_id, scheduled_start asc);
create index if not exists idx_appointments_status on public.appointments (status);

drop trigger if exists trg_appointments_updated_at on public.appointments;
create trigger trg_appointments_updated_at
  before update on public.appointments
  for each row execute function public.set_updated_at();

-- 7. Appointment Participants (explicit authorization mapping)
create table if not exists public.appointment_participants (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  participant_role text not null check (participant_role in ('patient', 'doctor')),
  joined_at timestamptz not null default now(),
  unique (appointment_id, user_id)
);

create index if not exists idx_appointment_participants_user
  on public.appointment_participants (user_id, appointment_id);

-- 8. Appointment Status History (immutable audit log)
create table if not exists public.appointment_status_history (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  previous_status public.appointment_status,
  new_status public.appointment_status not null,
  changed_by uuid references auth.users(id) on delete set null,
  note text check (note is null or char_length(note) <= 1000),
  changed_at timestamptz not null default now()
);

create index if not exists idx_appointment_history_appt
  on public.appointment_status_history (appointment_id, changed_at desc);

-- 9. Appointment Documents (authorized private supporting files)
create table if not exists public.appointment_documents (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id) on delete cascade,
  file_name text not null check (char_length(file_name) between 1 and 200),
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 10485760),
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists idx_appointment_documents_appt
  on public.appointment_documents (appointment_id);

-- 10. User Notifications (Phase 4 initial appointment notification integration)
create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('appointment', 'verification', 'system')),
  event_type text not null,
  title text not null check (char_length(title) <= 160),
  body text not null check (char_length(body) <= 500),
  related_appointment_id uuid references public.appointments(id) on delete set null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_notifications_user
  on public.user_notifications (user_id, read_at, created_at desc);

-- Helper: check if caller is participant on an appointment
create or replace function public.is_appointment_participant(target_appointment_id uuid, target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.appointment_participants p
    where p.appointment_id = target_appointment_id
      and p.user_id = target_user_id
  );
$$;

revoke all on function public.is_appointment_participant(uuid, uuid) from public;
grant execute on function public.is_appointment_participant(uuid, uuid) to authenticated;

-- Helper: insert notification honoring user_notification_preferences.appointment_reminders
create or replace function public.notify_user_appointment_event(
  target_user_id uuid,
  p_event_type text,
  p_title text,
  p_body text,
  p_appointment_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  prefs_enabled boolean := true;
begin
  select coalesce(appointment_reminders, true)
    into prefs_enabled
  from public.user_notification_preferences
  where user_id = target_user_id;

  if coalesce(prefs_enabled, true) then
    insert into public.user_notifications (
      user_id, category, event_type, title, body, related_appointment_id
    )
    values (
      target_user_id, 'appointment', p_event_type, left(p_title, 160), left(p_body, 500), p_appointment_id
    );
  end if;
end;
$$;

-- Helper: validate that a requested slot falls inside doctor's Asia/Kathmandu availability & not in break/exception
create or replace function public.is_slot_within_doctor_availability(
  p_doctor_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_method public.consultation_method
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  local_start timestamp;
  local_end timestamp;
  slot_date date;
  slot_dow smallint;
  slot_start_time time;
  slot_end_time time;
  has_window boolean := false;
  has_block boolean := false;
begin
  local_start := p_start at time zone 'Asia/Kathmandu';
  local_end := p_end at time zone 'Asia/Kathmandu';

  -- Slots must stay within the same Asia/Kathmandu calendar day
  if local_start::date <> local_end::date then
    return false;
  end if;

  slot_date := local_start::date;
  slot_dow := extract(dow from local_start)::smallint;
  slot_start_time := local_start::time;
  slot_end_time := local_end::time;

  -- Check full-day unavailable exception
  select exists (
    select 1 from public.doctor_availability a
    where a.doctor_id = p_doctor_id
      and a.is_active = true
      and a.entry_type = 'exception_unavailable'
      and a.specific_date = slot_date
      and (a.start_time is null or (a.start_time < slot_end_time and a.end_time > slot_start_time))
  ) into has_block;

  if has_block then
    return false;
  end if;

  -- Check overlapping breaks
  select exists (
    select 1 from public.doctor_availability a
    where a.doctor_id = p_doctor_id
      and a.is_active = true
      and a.entry_type = 'break'
      and (
        (a.specific_date = slot_date)
        or (a.specific_date is null and a.day_of_week = slot_dow)
      )
      and a.start_time < slot_end_time
      and a.end_time > slot_start_time
  ) into has_block;

  if has_block then
    return false;
  end if;

  -- Check covering working window (one_time or recurring) supporting requested method
  select exists (
    select 1 from public.doctor_availability a
    where a.doctor_id = p_doctor_id
      and a.is_active = true
      and (
        (a.entry_type = 'one_time' and a.specific_date = slot_date)
        or (a.entry_type = 'recurring' and a.day_of_week = slot_dow)
      )
      and a.start_time <= slot_start_time
      and a.end_time >= slot_end_time
      and p_method = any(a.consultation_methods)
  ) into has_window;

  return has_window;
end;
$$;

-- 11. Transaction-safe RPC: Book Appointment
create or replace function public.book_appointment(
  p_doctor_id uuid,
  p_scheduled_start timestamptz,
  p_scheduled_end timestamptz,
  p_appointment_type public.consultation_method,
  p_reason_for_visit text default null,
  p_patient_questions text default null
)
returns public.appointments
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  doc_row public.doctor_profiles%rowtype;
  created_appt public.appointments%rowtype;
  ref_code text;
begin
  if caller_id is null then
    raise exception 'Authentication required to book an appointment.';
  end if;

  if caller_id = p_doctor_id then
    raise exception 'Doctors cannot book an appointment with themselves.';
  end if;

  if p_scheduled_start <= now() or p_scheduled_end <= p_scheduled_start then
    raise exception 'Please choose a valid future appointment time slot.';
  end if;

  select * into doc_row
  from public.doctor_profiles
  where user_id = p_doctor_id;

  if not found or doc_row.verification_status <> 'verified' then
    raise exception 'Only verified doctors can accept appointments.';
  end if;

  if not (p_appointment_type = any(doc_row.consultation_methods)) then
    raise exception 'Selected consultation method is not supported by this doctor.';
  end if;

  if not public.is_slot_within_doctor_availability(p_doctor_id, p_scheduled_start, p_scheduled_end, p_appointment_type) then
    raise exception 'Selected slot is outside the doctor''s available working hours or overlaps a break.';
  end if;

  ref_code := 'APT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  insert into public.appointments (
    reference_code,
    patient_id,
    doctor_id,
    hospital_facility_id,
    appointment_type,
    status,
    scheduled_start,
    scheduled_end,
    timezone,
    reason_for_visit,
    patient_questions,
    consultation_instructions
  )
  values (
    ref_code,
    caller_id,
    p_doctor_id,
    doc_row.hospital_facility_id,
    p_appointment_type,
    'pending',
    p_scheduled_start,
    p_scheduled_end,
    'Asia/Kathmandu',
    nullif(left(trim(coalesce(p_reason_for_visit, '')), 500), ''),
    nullif(left(trim(coalesce(p_patient_questions, '')), 2000), ''),
    doc_row.booking_instructions
  )
  returning * into created_appt;

  insert into public.appointment_participants (appointment_id, user_id, participant_role)
  values
    (created_appt.id, caller_id, 'patient'),
    (created_appt.id, p_doctor_id, 'doctor')
  on conflict (appointment_id, user_id) do nothing;

  insert into public.appointment_status_history (appointment_id, previous_status, new_status, changed_by, note)
  values (created_appt.id, null, 'pending', caller_id, 'Appointment requested by patient.');

  perform public.notify_user_appointment_event(
    p_doctor_id,
    'new_request',
    'New appointment request',
    'Reference ' || ref_code || ' requested for ' || to_char(p_scheduled_start at time zone 'Asia/Kathmandu', 'YYYY-MM-DD HH24:MI') || ' NPT.',
    created_appt.id
  );

  return created_appt;
exception
  when exclusion_violation then
    raise exception 'This time slot has just been booked. Please select another available slot.';
end;
$$;

revoke all on function public.book_appointment(uuid, timestamptz, timestamptz, public.consultation_method, text, text) from public;
grant execute on function public.book_appointment(uuid, timestamptz, timestamptz, public.consultation_method, text, text) to authenticated;

-- 12. Transaction-safe RPC: Transition Status / Reschedule / Follow-up
create or replace function public.transition_appointment_status(
  p_appointment_id uuid,
  p_new_status public.appointment_status,
  p_note text default null,
  p_new_start timestamptz default null,
  p_new_end timestamptz default null,
  p_follow_up_required boolean default null,
  p_follow_up_date date default null,
  p_follow_up_instructions text default null
)
returns public.appointments
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  appt public.appointments%rowtype;
  updated_appt public.appointments%rowtype;
  is_patient boolean;
  is_doctor boolean;
  is_admin boolean;
  allowed boolean := false;
  target_notify_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required.';
  end if;

  select * into appt from public.appointments where id = p_appointment_id for update;
  if not found then
    raise exception 'Appointment not found.';
  end if;

  is_patient := caller_id = appt.patient_id;
  is_doctor := caller_id = appt.doctor_id;
  is_admin := public.has_role(caller_id, 'admin');

  if not (is_patient or is_doctor or is_admin) then
    raise exception 'Not authorized to modify this appointment.';
  end if;

  -- Enforce strict state transitions by role
  if is_patient then
    allowed := (p_new_status = 'cancelled' and appt.status in ('pending', 'confirmed', 'rescheduled'))
               or (p_new_status = 'rescheduled' and appt.status in ('pending', 'confirmed', 'rescheduled'));
  end if;

  if is_doctor then
    allowed := allowed
      or (p_new_status = 'confirmed' and appt.status in ('pending', 'rescheduled'))
      or (p_new_status = 'rejected' and appt.status in ('pending', 'rescheduled'))
      or (p_new_status = 'cancelled' and appt.status in ('pending', 'confirmed', 'rescheduled'))
      or (p_new_status = 'rescheduled' and appt.status in ('pending', 'confirmed', 'rescheduled'))
      or (p_new_status = 'completed' and appt.status in ('confirmed', 'rescheduled', 'completed'));
  end if;

  if is_admin and p_new_status = 'cancelled' and appt.status in ('pending', 'confirmed', 'rescheduled') then
    allowed := true;
  end if;

  if not allowed then
    raise exception 'Status transition from % to % is not permitted for your role.', appt.status, p_new_status;
  end if;

  if p_new_status = 'rescheduled' then
    if p_new_start is null or p_new_end is null or p_new_start <= now() or p_new_end <= p_new_start then
      raise exception 'Valid future start and end times are required to reschedule.';
    end if;
    if not public.is_slot_within_doctor_availability(appt.doctor_id, p_new_start, p_new_end, appt.appointment_type) then
      raise exception 'Requested reschedule time is outside available working hours.';
    end if;
  end if;

  perform set_config('app.via_appt_rpc', '1', true);

  update public.appointments
  set
    status = p_new_status,
    scheduled_start = case when p_new_status = 'rescheduled' then p_new_start else scheduled_start end,
    scheduled_end = case when p_new_status = 'rescheduled' then p_new_end else scheduled_end end,
    cancellation_reason = case when p_new_status = 'cancelled' then left(coalesce(p_note, ''), 500) else cancellation_reason end,
    rejection_reason = case when p_new_status = 'rejected' then left(coalesce(p_note, ''), 500) else rejection_reason end,
    follow_up_required = case when is_doctor and p_follow_up_required is not null then p_follow_up_required else follow_up_required end,
    follow_up_date = case when is_doctor and p_follow_up_date is not null then p_follow_up_date else follow_up_date end,
    follow_up_instructions = case when is_doctor and p_follow_up_instructions is not null then left(p_follow_up_instructions, 1500) else follow_up_instructions end
  where id = p_appointment_id
  returning * into updated_appt;

  insert into public.appointment_status_history (appointment_id, previous_status, new_status, changed_by, note)
  values (p_appointment_id, appt.status, p_new_status, caller_id, left(coalesce(p_note, ''), 1000));

  target_notify_id := case when caller_id = appt.patient_id then appt.doctor_id else appt.patient_id end;
  perform public.notify_user_appointment_event(
    target_notify_id,
    'status_' || p_new_status::text,
    'Appointment ' || initcap(p_new_status::text),
    'Appointment ' || appt.reference_code || ' is now ' || p_new_status::text || coalesce(' · ' || left(p_note, 180), ''),
    p_appointment_id
  );

  return updated_appt;
exception
  when exclusion_violation then
    raise exception 'The requested reschedule slot is already occupied.';
end;
$$;

revoke all on function public.transition_appointment_status(uuid, public.appointment_status, text, timestamptz, timestamptz, boolean, date, text) from public;
grant execute on function public.transition_appointment_status(uuid, public.appointment_status, text, timestamptz, timestamptz, boolean, date, text) to authenticated;

-- 13. Admin-only RPC: Review Doctor Verification
create or replace function public.review_doctor_verification(
  p_doctor_id uuid,
  p_new_status public.doctor_verification_status,
  p_action_type text,
  p_notes text default null
)
returns public.doctor_profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  prev_status public.doctor_verification_status;
  updated_doc public.doctor_profiles%rowtype;
begin
  if caller_id is null or not public.has_role(caller_id, 'admin') then
    raise exception 'Only authorized administrators may verify or suspend doctors.';
  end if;

  select verification_status into prev_status
  from public.doctor_profiles
  where user_id = p_doctor_id;

  if not found then
    raise exception 'Doctor profile not found.';
  end if;

  update public.doctor_profiles
  set
    verification_status = p_new_status,
    verification_note = left(coalesce(p_notes, ''), 1000),
    verified_by = case when p_new_status = 'verified' then caller_id else verified_by end,
    verified_at = case when p_new_status = 'verified' then now() else verified_at end
  where user_id = p_doctor_id
  returning * into updated_doc;

  insert into public.doctor_verifications (doctor_id, previous_status, new_status, action_type, notes, reviewed_by)
  values (p_doctor_id, prev_status, p_new_status, p_action_type, left(coalesce(p_notes, ''), 1500), caller_id);

  insert into public.user_notifications (user_id, category, event_type, title, body)
  values (
    p_doctor_id,
    'verification',
    'verification_' || p_action_type,
    'Verification status updated: ' || replace(initcap(p_new_status::text), '_', ' '),
    left(coalesce(nullif(trim(p_notes), ''), 'Your CareConnect doctor verification submission has been reviewed.'), 500)
  );

  return updated_doc;
end;
$$;

revoke all on function public.review_doctor_verification(uuid, public.doctor_verification_status, text, text) from public;
grant execute on function public.review_doctor_verification(uuid, public.doctor_verification_status, text, text) to authenticated;

-- 14. Public RPC helper for non-PII occupied slot intervals (never exposes patient details!)
create or replace function public.get_doctor_booked_slots(
  p_doctor_id uuid,
  p_range_start timestamptz,
  p_range_end timestamptz
)
returns table (scheduled_start timestamptz, scheduled_end timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select a.scheduled_start, a.scheduled_end
  from public.appointments a
  where a.doctor_id = p_doctor_id
    and a.status in ('pending', 'confirmed', 'rescheduled')
    and a.scheduled_end > p_range_start
    and a.scheduled_start < p_range_end;
$$;

grant execute on function public.get_doctor_booked_slots(uuid, timestamptz, timestamptz) to anon, authenticated;

-- 15. Row Level Security on new Phase 4 tables
alter table public.doctor_credentials enable row level security;
alter table public.doctor_verifications enable row level security;
alter table public.doctor_availability enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_participants enable row level security;
alter table public.appointment_status_history enable row level security;
alter table public.appointment_documents enable row level security;
alter table public.user_notifications enable row level security;

-- doctor_credentials (owner & admin only — NEVER public)
create policy "doctor_credentials_select_owner_or_admin"
  on public.doctor_credentials for select
  using (auth.uid() = doctor_id or public.has_role(auth.uid(), 'admin'));

create policy "doctor_credentials_insert_owner"
  on public.doctor_credentials for insert
  with check (auth.uid() = doctor_id and public.has_role(auth.uid(), 'doctor'));

create policy "doctor_credentials_update_owner_or_admin"
  on public.doctor_credentials for update
  using (auth.uid() = doctor_id or public.has_role(auth.uid(), 'admin'))
  with check (auth.uid() = doctor_id or public.has_role(auth.uid(), 'admin'));

create policy "doctor_credentials_delete_owner_pending_or_admin"
  on public.doctor_credentials for delete
  using (
    (auth.uid() = doctor_id and review_status <> 'verified')
    or public.has_role(auth.uid(), 'admin')
  );

-- doctor_verifications (doctor sees own audit log; admin sees/writes all)
create policy "doctor_verifications_select_owner_or_admin"
  on public.doctor_verifications for select
  using (auth.uid() = doctor_id or public.has_role(auth.uid(), 'admin'));

create policy "doctor_verifications_insert_admin_only"
  on public.doctor_verifications for insert
  with check (public.has_role(auth.uid(), 'admin') and reviewed_by = auth.uid());

-- doctor_availability (public reads verified doctors' schedules; owning doctor & admin manage)
create policy "doctor_availability_select_verified_or_owner_or_admin"
  on public.doctor_availability for select
  using (
    auth.uid() = doctor_id
    or public.has_role(auth.uid(), 'admin')
    or exists (
      select 1 from public.doctor_profiles d
      where d.user_id = doctor_id and d.verification_status = 'verified'
    )
  );

create policy "doctor_availability_manage_owner_or_admin"
  on public.doctor_availability for all
  using (auth.uid() = doctor_id or public.has_role(auth.uid(), 'admin'))
  with check (auth.uid() = doctor_id or public.has_role(auth.uid(), 'admin'));

-- appointments (strictly patient/doctor participant or admin — prevents IDOR)
create policy "appointments_select_participant_or_admin"
  on public.appointments for select
  using (
    auth.uid() = patient_id
    or auth.uid() = doctor_id
    or public.has_role(auth.uid(), 'admin')
  );

create policy "appointments_update_patient_questions"
  on public.appointments for update
  using (auth.uid() = patient_id or auth.uid() = doctor_id)
  with check (auth.uid() = patient_id or auth.uid() = doctor_id);

-- Guard direct UPDATEs so status, schedule, participants, and follow-up fields cannot bypass RPC rules
create or replace function public.protect_appointment_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('app.via_appt_rpc', true) = '1' then
    return new;
  end if;

  if new.patient_id is distinct from old.patient_id
     or new.doctor_id is distinct from old.doctor_id
     or new.status is distinct from old.status
     or new.scheduled_start is distinct from old.scheduled_start
     or new.scheduled_end is distinct from old.scheduled_end
     or new.appointment_type is distinct from old.appointment_type
     or new.reference_code is distinct from old.reference_code
     or new.follow_up_required is distinct from old.follow_up_required
     or new.follow_up_date is distinct from old.follow_up_date
     or new.follow_up_instructions is distinct from old.follow_up_instructions then
    raise exception 'Appointment status, schedule, and follow-up fields must be updated through the authorized appointment workflow.';
  end if;

  if auth.uid() = old.patient_id and new.consultation_instructions is distinct from old.consultation_instructions then
    raise exception 'Patients cannot edit doctor consultation instructions.';
  end if;

  if auth.uid() = old.doctor_id and (
    new.patient_questions is distinct from old.patient_questions
    or new.reason_for_visit is distinct from old.reason_for_visit
  ) then
    raise exception 'Doctors cannot edit patient visit notes or questions.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_appointment_fields on public.appointments;
create trigger trg_protect_appointment_fields
  before update on public.appointments
  for each row execute function public.protect_appointment_fields();

-- appointment_participants
create policy "appointment_participants_select_own_or_admin"
  on public.appointment_participants for select
  using (
    public.is_appointment_participant(appointment_id, auth.uid())
    or public.has_role(auth.uid(), 'admin')
  );

-- appointment_status_history
create policy "appointment_history_select_participant_or_admin"
  on public.appointment_status_history for select
  using (
    public.is_appointment_participant(appointment_id, auth.uid())
    or public.has_role(auth.uid(), 'admin')
  );

-- appointment_documents (strictly participants only)
create policy "appointment_documents_select_participant"
  on public.appointment_documents for select
  using (
    public.is_appointment_participant(appointment_id, auth.uid())
    or public.has_role(auth.uid(), 'admin')
  );

create policy "appointment_documents_insert_participant"
  on public.appointment_documents for insert
  with check (
    auth.uid() = uploaded_by
    and public.is_appointment_participant(appointment_id, auth.uid())
  );

create policy "appointment_documents_delete_uploader"
  on public.appointment_documents for delete
  using (auth.uid() = uploaded_by or public.has_role(auth.uid(), 'admin'));

-- user_notifications (strictly own notifications)
create policy "user_notifications_select_own"
  on public.user_notifications for select
  using (auth.uid() = user_id);

create policy "user_notifications_update_own"
  on public.user_notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 16. Private Storage Buckets (NEVER public)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'doctor-credentials',
    'doctor-credentials',
    false,
    5242880,
    array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'appointment-documents',
    'appointment-documents',
    false,
    10485760,
    array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Private doctor-credentials storage policies (folder = doctor auth.uid())
create policy "doctor_creds_storage_select"
  on storage.objects for select
  using (
    bucket_id = 'doctor-credentials'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_role(auth.uid(), 'admin')
    )
  );

create policy "doctor_creds_storage_insert"
  on storage.objects for insert
  with check (
    bucket_id = 'doctor-credentials'
    and public.has_role(auth.uid(), 'doctor')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "doctor_creds_storage_delete"
  on storage.objects for delete
  using (
    bucket_id = 'doctor-credentials'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_role(auth.uid(), 'admin')
    )
  );

-- Private appointment-documents storage policies (folder = appointment uuid)
create policy "appt_docs_storage_select"
  on storage.objects for select
  using (
    bucket_id = 'appointment-documents'
    and (
      public.is_appointment_participant(((storage.foldername(name))[1])::uuid, auth.uid())
      or public.has_role(auth.uid(), 'admin')
    )
  );

create policy "appt_docs_storage_insert"
  on storage.objects for insert
  with check (
    bucket_id = 'appointment-documents'
    and public.is_appointment_participant(((storage.foldername(name))[1])::uuid, auth.uid())
  );

create policy "appt_docs_storage_delete"
  on storage.objects for delete
  using (
    bucket_id = 'appointment-documents'
    and (
      public.is_appointment_participant(((storage.foldername(name))[1])::uuid, auth.uid())
      or public.has_role(auth.uid(), 'admin')
    )
  );

-- 17. Explicit least-privilege table grants (RLS policies still enforce row-level security)
grant select on public.doctor_profiles to anon, authenticated;
grant select on public.doctor_availability to anon, authenticated;
grant insert, update, delete on public.doctor_availability to authenticated;
grant select, insert, update, delete on public.doctor_credentials to authenticated;
grant select, insert on public.doctor_verifications to authenticated;
grant select, update on public.appointments to authenticated;
grant select on public.appointment_participants to authenticated;
grant select on public.appointment_status_history to authenticated;
grant select, insert, delete on public.appointment_documents to authenticated;
grant select, update on public.user_notifications to authenticated;

