-- CareConnect Phase 5 of 8: Medical Records, Prescriptions, Medication Management, Reminders & Follow-Ups
-- Depends on: 0001_phase2_auth_profiles_rbac.sql, 0002_phase3_hospitals_emergency.sql, 0003_phase4_doctors_appointments.sql
--
-- Security & Architecture notes:
-- - Zero fabricated patient records, lab reports, or prescriptions are seeded.
-- - Reuses public.user_notifications (no duplicate notification table).
-- - Medical document storage bucket 'medical-records' is STRICTLY private (public = false).
-- - Doctor-issued prescriptions are immutable via trigger; edits occur ONLY via authorized
--   amendment/replacement RPC preserving the full history chain (replaces_prescription_id).
-- - Server-side scheduled push notifications require an external cron/Edge Function worker
--   with VAPID keys (see Section 15 comment below); this schema tracks delivery_status honestly
--   and enforces unique dedupe_key constraints so duplicate reminders cannot be created.

-- 1. Helper: check whether a doctor has an authorized clinical relationship with a patient
create or replace function public.doctor_has_patient_relationship(
  p_doctor_id uuid,
  p_patient_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.appointments a
    where a.doctor_id = p_doctor_id
      and a.patient_id = p_patient_id
      and a.status in ('pending', 'confirmed', 'rescheduled', 'completed')
  );
$$;

-- 2. Extend existing public.user_notifications (avoid duplicate notifications table)
alter table public.user_notifications
  drop constraint if exists user_notifications_category_check;

alter table public.user_notifications
  add constraint user_notifications_category_check
  check (category in ('appointment', 'verification', 'system', 'medication', 'prescription', 'follow_up', 'record'));

alter table public.user_notifications
  add column if not exists channel text not null default 'in_app'
    check (channel in ('in_app', 'web_push', 'email')),
  add column if not exists delivery_status text not null default 'pending'
    check (delivery_status in ('pending', 'sent', 'delivered', 'failed', 'suppressed')),
  add column if not exists dedupe_key text,
  add column if not exists scheduled_for timestamptz,
  add column if not exists delivered_at timestamptz,
  add column if not exists retry_count integer not null default 0 check (retry_count >= 0),
  add column if not exists last_error text,
  add column if not exists privacy_preview_redacted boolean not null default true;

create unique index if not exists idx_user_notifications_dedupe
  on public.user_notifications (dedupe_key)
  where dedupe_key is not null;

-- 3. Web Push subscriptions (strictly private per user; VAPID dispatch runs server-side)
create table if not exists public.web_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh_key text,
  auth_key text,
  user_agent text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

drop trigger if exists trg_web_push_subscriptions_updated_at on public.web_push_subscriptions;
create trigger trg_web_push_subscriptions_updated_at
  before update on public.web_push_subscriptions
  for each row execute function public.set_updated_at();

-- 4. Patient medical records
create table if not exists public.patient_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in (
    'history',
    'allergy',
    'prescription',
    'lab_report',
    'test_result',
    'document',
    'consultation_summary',
    'previous_visit',
    'follow_up'
  )),
  title text not null check (length(trim(title)) between 1 and 200),
  description text,
  record_date date not null default current_date,
  author_id uuid references auth.users(id) on delete set null,
  author_role text not null default 'patient' check (author_role in ('patient', 'doctor')),
  provider_name text,
  facility_name text,
  linked_appointment_id uuid references public.appointments(id) on delete set null,
  tags text[] not null default '{}',
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_patient_records_patient_date
  on public.patient_records (patient_id, record_date desc, created_at desc);
create index if not exists idx_patient_records_category
  on public.patient_records (patient_id, category);
create index if not exists idx_patient_records_appt
  on public.patient_records (linked_appointment_id);

drop trigger if exists trg_patient_records_updated_at on public.patient_records;
create trigger trg_patient_records_updated_at
  before update on public.patient_records
  for each row execute function public.set_updated_at();

-- 5. Private record files metadata (stored in private 'medical-records' bucket)
create table if not exists public.record_files (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.patient_records(id) on delete cascade,
  patient_id uuid not null references auth.users(id) on delete cascade,
  uploaded_by uuid references auth.users(id) on delete set null,
  file_name text not null,
  storage_path text not null unique,
  mime_type text not null check (mime_type in (
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp'
  )),
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 15728640),
  created_at timestamptz not null default now()
);

create index if not exists idx_record_files_record
  on public.record_files (record_id);
create index if not exists idx_record_files_patient
  on public.record_files (patient_id);

-- 6. Immutable medical data access & change audit log
create table if not exists public.record_audit_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  entity_type text not null check (entity_type in (
    'patient_record',
    'record_file',
    'prescription',
    'consultation_summary',
    'follow_up_task'
  )),
  entity_id uuid not null,
  action text not null check (action in (
    'created',
    'viewed',
    'downloaded',
    'updated',
    'amended',
    'replaced',
    'archived'
  )),
  detail text,
  created_at timestamptz not null default now()
);

create index if not exists idx_record_audit_logs_patient
  on public.record_audit_logs (patient_id, created_at desc);

-- 7. Doctor-issued prescriptions (immutable history chain via replaces_prescription_id)
create table if not exists public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  patient_id uuid not null references auth.users(id) on delete restrict,
  doctor_id uuid not null references public.doctor_profiles(user_id) on delete restrict,
  appointment_id uuid references public.appointments(id) on delete set null,
  prescription_date date not null default current_date,
  status text not null default 'active'
    check (status in ('active', 'amended', 'replaced', 'expired', 'cancelled')),
  replaces_prescription_id uuid references public.prescriptions(id) on delete restrict,
  amendment_reason text,
  general_notes text,
  valid_until date,
  refill_reminder_enabled boolean not null default false,
  refill_status text not null default 'not_due'
    check (refill_status in ('not_due', 'due_soon', 'requested', 'completed')),
  pharmacy_contact text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_prescriptions_patient
  on public.prescriptions (patient_id, prescription_date desc, created_at desc);
create index if not exists idx_prescriptions_doctor
  on public.prescriptions (doctor_id, created_at desc);
create index if not exists idx_prescriptions_appt
  on public.prescriptions (appointment_id);

drop trigger if exists trg_prescriptions_updated_at on public.prescriptions;
create trigger trg_prescriptions_updated_at
  before update on public.prescriptions
  for each row execute function public.set_updated_at();

create table if not exists public.prescription_items (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references public.prescriptions(id) on delete cascade,
  medicine_name text not null check (length(trim(medicine_name)) between 1 and 200),
  doctor_instructions text not null check (length(trim(doctor_instructions)) between 1 and 1500),
  frequency_label text not null check (length(trim(frequency_label)) between 1 and 160),
  duration_days integer check (duration_days is null or (duration_days between 1 and 3650)),
  start_date date not null,
  end_date date,
  time_of_day_slots text[] not null default '{"morning"}',
  custom_times text[] not null default '{}',
  refill_notes text,
  created_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);

create index if not exists idx_prescription_items_rx
  on public.prescription_items (prescription_id);

-- Prevent tampering with doctor-issued prescription contents outside authorized RPCs
create or replace function public.protect_prescription_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('app.via_rx_rpc', true) = '1' then
    return new;
  end if;

  if new.patient_id is distinct from old.patient_id
     or new.doctor_id is distinct from old.doctor_id
     or new.appointment_id is distinct from old.appointment_id
     or new.prescription_date is distinct from old.prescription_date
     or new.status is distinct from old.status
     or new.replaces_prescription_id is distinct from old.replaces_prescription_id
     or new.amendment_reason is distinct from old.amendment_reason
     or new.general_notes is distinct from old.general_notes
     or new.valid_until is distinct from old.valid_until
     or new.reference_code is distinct from old.reference_code then
    raise exception 'Prescription clinical fields are immutable and can only be changed through an authorized doctor amendment.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_prescription_fields on public.prescriptions;
create trigger trg_protect_prescription_fields
  before update on public.prescriptions
  for each row execute function public.protect_prescription_fields();

-- 8. Medication reminder preferences (per patient)
create table if not exists public.medication_reminder_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  in_app_enabled boolean not null default true,
  browser_push_enabled boolean not null default false,
  hide_medicine_in_preview boolean not null default true,
  morning_time text not null default '08:00',
  afternoon_time text not null default '13:00',
  evening_time text not null default '20:00',
  quiet_hours_start text,
  quiet_hours_end text,
  snooze_minutes integer not null default 15 check (snooze_minutes between 5 and 180),
  refill_lead_days integer not null default 5 check (refill_lead_days between 1 and 30),
  timezone text not null default 'Asia/Kathmandu',
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_med_reminder_prefs_updated_at on public.medication_reminder_preferences;
create trigger trg_med_reminder_prefs_updated_at
  before update on public.medication_reminder_preferences
  for each row execute function public.set_updated_at();

-- 9. Medication schedules (strictly derived from doctor-issued prescription_items)
create table if not exists public.medication_schedules (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users(id) on delete cascade,
  prescription_id uuid not null references public.prescriptions(id) on delete cascade,
  prescription_item_id uuid not null references public.prescription_items(id) on delete cascade,
  time_period text not null check (time_period in ('morning', 'afternoon', 'evening', 'custom')),
  scheduled_time text not null,
  start_date date not null,
  end_date date,
  timezone text not null default 'Asia/Kathmandu',
  is_active boolean not null default true,
  dedupe_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_med_schedules_patient
  on public.medication_schedules (patient_id, is_active);

drop trigger if exists trg_med_schedules_updated_at on public.medication_schedules;
create trigger trg_med_schedules_updated_at
  before update on public.medication_schedules
  for each row execute function public.set_updated_at();

-- 10. Medication reminder events (taken / skipped / snoozed / due / upcoming / expired)
create table if not exists public.medication_events (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users(id) on delete cascade,
  schedule_id uuid references public.medication_schedules(id) on delete set null,
  prescription_item_id uuid not null references public.prescription_items(id) on delete cascade,
  scheduled_for timestamptz not null,
  status text not null default 'upcoming'
    check (status in ('upcoming', 'due', 'taken', 'skipped', 'snoozed', 'expired')),
  snoozed_until timestamptz,
  acted_at timestamptz,
  delivery_status text not null default 'pending'
    check (delivery_status in ('pending', 'sent', 'delivered', 'failed', 'suppressed')),
  patient_note text,
  dedupe_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_med_events_patient_scheduled
  on public.medication_events (patient_id, scheduled_for desc);

drop trigger if exists trg_med_events_updated_at on public.medication_events;
create trigger trg_med_events_updated_at
  before update on public.medication_events
  for each row execute function public.set_updated_at();

-- 11. Consultation summaries & clearly separated consultation notes
create table if not exists public.consultation_summaries (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments(id) on delete cascade,
  patient_id uuid not null references auth.users(id) on delete restrict,
  doctor_id uuid not null references public.doctor_profiles(user_id) on delete restrict,
  consultation_date date not null default current_date,
  summary_text text not null check (length(trim(summary_text)) between 1 and 4000),
  recommendations text,
  attached_record_ids uuid[] not null default '{}',
  follow_up_recommended boolean not null default false,
  follow_up_date date,
  follow_up_instructions text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_consultation_summaries_patient
  on public.consultation_summaries (patient_id, consultation_date desc);

drop trigger if exists trg_consultation_summaries_updated_at on public.consultation_summaries;
create trigger trg_consultation_summaries_updated_at
  before update on public.consultation_summaries
  for each row execute function public.set_updated_at();

create table if not exists public.consultation_notes (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  patient_id uuid not null references auth.users(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete restrict,
  author_role text not null check (author_role in ('doctor', 'patient')),
  note_text text not null check (length(trim(note_text)) between 1 and 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_consultation_notes_appt
  on public.consultation_notes (appointment_id, created_at asc);

drop trigger if exists trg_consultation_notes_updated_at on public.consultation_notes;
create trigger trg_consultation_notes_updated_at
  before update on public.consultation_notes
  for each row execute function public.set_updated_at();

-- 12. Follow-up tasks linked to consultations
create table if not exists public.follow_up_tasks (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users(id) on delete cascade,
  doctor_id uuid not null references public.doctor_profiles(user_id) on delete restrict,
  source_appointment_id uuid references public.appointments(id) on delete set null,
  summary_id uuid references public.consultation_summaries(id) on delete set null,
  booked_appointment_id uuid references public.appointments(id) on delete set null,
  suggested_date date,
  instructions text,
  status text not null default 'pending'
    check (status in ('pending', 'scheduled', 'completed', 'dismissed')),
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_follow_up_tasks_patient
  on public.follow_up_tasks (patient_id, status, suggested_date asc);

drop trigger if exists trg_follow_up_tasks_updated_at on public.follow_up_tasks;
create trigger trg_follow_up_tasks_updated_at
  before update on public.follow_up_tasks
  for each row execute function public.set_updated_at();

-- 13. Transaction-safe SECURITY DEFINER RPCs
create or replace function public.issue_prescription(
  p_patient_id uuid,
  p_appointment_id uuid default null,
  p_general_notes text default null,
  p_valid_until date default null,
  p_refill_reminder_enabled boolean default false,
  p_pharmacy_contact text default null,
  p_replaces_prescription_id uuid default null,
  p_amendment_reason text default null,
  p_items jsonb default '[]'::jsonb
)
returns public.prescriptions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_is_admin boolean := public.has_role(v_caller, 'admin');
  v_doc public.doctor_profiles%rowtype;
  v_rx public.prescriptions%rowtype;
  v_item jsonb;
  v_item_row public.prescription_items%rowtype;
  v_ref text;
  v_slot text;
  v_custom text;
  v_prefs public.medication_reminder_preferences%rowtype;
  v_med_notif_enabled boolean := true;
  v_time_str text;
begin
  if v_caller is null then
    raise exception 'Authentication required to issue a prescription.';
  end if;

  if not v_is_admin then
    if not public.has_role(v_caller, 'doctor') then
      raise exception 'Only authorized verified doctors can issue prescriptions.';
    end if;
    select * into v_doc from public.doctor_profiles where user_id = v_caller;
    if v_doc.verification_status <> 'verified' then
      raise exception 'Your doctor account must be verified by an administrator before issuing prescriptions.';
    end if;
    if not public.doctor_has_patient_relationship(v_caller, p_patient_id) then
      raise exception 'No authorized appointment relationship exists with this patient.';
    end if;
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'At least one prescription medicine item is required.';
  end if;

  perform set_config('app.via_rx_rpc', '1', true);

  if p_replaces_prescription_id is not null then
    update public.prescriptions
       set status = case when coalesce(trim(p_amendment_reason), '') <> '' then 'amended' else 'replaced' end
     where id = p_replaces_prescription_id
       and patient_id = p_patient_id
       and (doctor_id = v_caller or v_is_admin);
    update public.medication_schedules
       set is_active = false
     where prescription_id = p_replaces_prescription_id;
  end if;

  v_ref := 'RX-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.prescriptions (
    reference_code,
    patient_id,
    doctor_id,
    appointment_id,
    prescription_date,
    status,
    replaces_prescription_id,
    amendment_reason,
    general_notes,
    valid_until,
    refill_reminder_enabled,
    pharmacy_contact
  ) values (
    v_ref,
    p_patient_id,
    v_caller,
    p_appointment_id,
    current_date,
    'active',
    p_replaces_prescription_id,
    nullif(trim(coalesce(p_amendment_reason, '')), ''),
    nullif(trim(coalesce(p_general_notes, '')), ''),
    p_valid_until,
    coalesce(p_refill_reminder_enabled, false),
    nullif(trim(coalesce(p_pharmacy_contact, '')), '')
  )
  returning * into v_rx;

  select * into v_prefs from public.medication_reminder_preferences where user_id = p_patient_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into public.prescription_items (
      prescription_id,
      medicine_name,
      doctor_instructions,
      frequency_label,
      duration_days,
      start_date,
      end_date,
      time_of_day_slots,
      custom_times,
      refill_notes
    ) values (
      v_rx.id,
      trim(v_item->>'medicine_name'),
      trim(v_item->>'doctor_instructions'),
      trim(v_item->>'frequency_label'),
      nullif(v_item->>'duration_days', '')::integer,
      coalesce((v_item->>'start_date')::date, current_date),
      nullif(v_item->>'end_date', '')::date,
      coalesce(
        array(select jsonb_array_elements_text(coalesce(v_item->'time_of_day_slots', '[]'::jsonb))),
        '{}'::text[]
      ),
      coalesce(
        array(select jsonb_array_elements_text(coalesce(v_item->'custom_times', '[]'::jsonb))),
        '{}'::text[]
      ),
      nullif(trim(coalesce(v_item->>'refill_notes', '')), '')
    )
    returning * into v_item_row;

    -- Auto-generate structured schedules strictly from doctor-provided periods & times
    foreach v_slot in array v_item_row.time_of_day_slots loop
      if v_slot in ('morning', 'afternoon', 'evening') then
        v_time_str := case v_slot
          when 'morning' then coalesce(v_prefs.morning_time, '08:00')
          when 'afternoon' then coalesce(v_prefs.afternoon_time, '13:00')
          else coalesce(v_prefs.evening_time, '20:00')
        end;
        insert into public.medication_schedules (
          patient_id, prescription_id, prescription_item_id,
          time_period, scheduled_time, start_date, end_date,
          timezone, is_active, dedupe_key
        ) values (
          p_patient_id, v_rx.id, v_item_row.id,
          v_slot, v_time_str, v_item_row.start_date, v_item_row.end_date,
          coalesce(v_prefs.timezone, 'Asia/Kathmandu'), true,
          v_item_row.id::text || ':' || v_slot || ':' || v_time_str
        )
        on conflict (dedupe_key) do nothing;
      end if;
    end loop;

    foreach v_custom in array v_item_row.custom_times loop
      if v_custom ~ '^\d{2}:\d{2}$' then
        insert into public.medication_schedules (
          patient_id, prescription_id, prescription_item_id,
          time_period, scheduled_time, start_date, end_date,
          timezone, is_active, dedupe_key
        ) values (
          p_patient_id, v_rx.id, v_item_row.id,
          'custom', v_custom, v_item_row.start_date, v_item_row.end_date,
          coalesce(v_prefs.timezone, 'Asia/Kathmandu'), true,
          v_item_row.id::text || ':custom:' || v_custom
        )
        on conflict (dedupe_key) do nothing;
      end if;
    end loop;
  end loop;

  -- Add audit log entry
  insert into public.record_audit_logs (patient_id, actor_id, entity_type, entity_id, action, detail)
  values (
    p_patient_id,
    v_caller,
    'prescription',
    v_rx.id,
    case when p_replaces_prescription_id is not null then 'amended' else 'created' end,
    case when p_replaces_prescription_id is not null then 'Replaced/amended previous prescription.' else 'Issued new prescription.' end
  );

  -- Create privacy-redacted patient notification respecting preference
  select coalesce(medication_reminders, true) into v_med_notif_enabled
  from public.user_notification_preferences
  where user_id = p_patient_id;

  if coalesce(v_med_notif_enabled, true) then
    insert into public.user_notifications (
      user_id, category, event_type, title, body, related_appointment_id,
      channel, delivery_status, dedupe_key, privacy_preview_redacted
    ) values (
      p_patient_id,
      'prescription',
      case when p_replaces_prescription_id is not null then 'prescription_amended' else 'prescription_issued' end,
      case when p_replaces_prescription_id is not null then 'Updated prescription available' else 'New prescription available' end,
      'Your doctor has added an authorized prescription in CareConnect. Open your account to review details privately.',
      p_appointment_id,
      'in_app',
      'delivered',
      'rx:' || v_rx.id::text,
      true
    )
    on conflict (dedupe_key) do nothing;
  end if;

  return v_rx;
end;
$$;

grant execute on function public.issue_prescription(uuid, uuid, text, date, boolean, text, uuid, text, jsonb) to authenticated;

create or replace function public.log_record_access(
  p_patient_id uuid,
  p_entity_type text,
  p_entity_id uuid,
  p_action text,
  p_detail text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
begin
  if v_caller is null then
    raise exception 'Authentication required.';
  end if;
  if v_caller <> p_patient_id
     and not public.doctor_has_patient_relationship(v_caller, p_patient_id)
     and not public.has_role(v_caller, 'admin') then
    raise exception 'Unauthorized access.';
  end if;
  insert into public.record_audit_logs (patient_id, actor_id, entity_type, entity_id, action, detail)
  values (p_patient_id, v_caller, p_entity_type, p_entity_id, p_action, p_detail);
end;
$$;

grant execute on function public.log_record_access(uuid, text, uuid, text, text) to authenticated;

-- 14. Row Level Security on all Phase 5 tables
alter table public.web_push_subscriptions enable row level security;
alter table public.patient_records enable row level security;
alter table public.record_files enable row level security;
alter table public.record_audit_logs enable row level security;
alter table public.prescriptions enable row level security;
alter table public.prescription_items enable row level security;
alter table public.medication_reminder_preferences enable row level security;
alter table public.medication_schedules enable row level security;
alter table public.medication_events enable row level security;
alter table public.consultation_summaries enable row level security;
alter table public.consultation_notes enable row level security;
alter table public.follow_up_tasks enable row level security;

create policy "push_subs_manage_own"
  on public.web_push_subscriptions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "patient_records_select_authorized"
  on public.patient_records for select
  using (
    auth.uid() = patient_id
    or public.doctor_has_patient_relationship(auth.uid(), patient_id)
    or public.has_role(auth.uid(), 'admin')
  );

create policy "patient_records_insert_authorized"
  on public.patient_records for insert
  with check (
    (auth.uid() = patient_id and author_role = 'patient')
    or (public.doctor_has_patient_relationship(auth.uid(), patient_id) and author_role = 'doctor')
  );

create policy "patient_records_update_owner_or_author"
  on public.patient_records for update
  using (
    (auth.uid() = patient_id and author_role = 'patient')
    or auth.uid() = author_id
    or public.has_role(auth.uid(), 'admin')
  );

create policy "record_files_select_authorized"
  on public.record_files for select
  using (
    auth.uid() = patient_id
    or public.doctor_has_patient_relationship(auth.uid(), patient_id)
    or public.has_role(auth.uid(), 'admin')
  );

create policy "record_files_insert_authorized"
  on public.record_files for insert
  with check (
    auth.uid() = uploaded_by
    and (
      auth.uid() = patient_id
      or public.doctor_has_patient_relationship(auth.uid(), patient_id)
    )
  );

create policy "record_audit_logs_select_authorized"
  on public.record_audit_logs for select
  using (auth.uid() = patient_id or public.has_role(auth.uid(), 'admin'));

create policy "prescriptions_select_authorized"
  on public.prescriptions for select
  using (
    auth.uid() = patient_id
    or auth.uid() = doctor_id
    or public.has_role(auth.uid(), 'admin')
  );

-- Patient may only update refill_status / refill_reminder_enabled / pharmacy_contact; trigger guards all clinical fields
create policy "prescriptions_update_patient_refill_prefs"
  on public.prescriptions for update
  using (auth.uid() = patient_id)
  with check (auth.uid() = patient_id);

create policy "prescription_items_select_authorized"
  on public.prescription_items for select
  using (
    exists (
      select 1 from public.prescriptions p
      where p.id = prescription_id
        and (p.patient_id = auth.uid() or p.doctor_id = auth.uid() or public.has_role(auth.uid(), 'admin'))
    )
  );

create policy "med_reminder_prefs_manage_own"
  on public.medication_reminder_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "med_schedules_select_authorized"
  on public.medication_schedules for select
  using (
    auth.uid() = patient_id
    or public.doctor_has_patient_relationship(auth.uid(), patient_id)
    or public.has_role(auth.uid(), 'admin')
  );

create policy "med_schedules_update_own_active"
  on public.medication_schedules for update
  using (auth.uid() = patient_id)
  with check (auth.uid() = patient_id);

create policy "med_events_manage_own"
  on public.medication_events for all
  using (auth.uid() = patient_id)
  with check (auth.uid() = patient_id);

create policy "consultation_summaries_select_authorized"
  on public.consultation_summaries for select
  using (
    auth.uid() = patient_id
    or auth.uid() = doctor_id
    or public.has_role(auth.uid(), 'admin')
  );

create policy "consultation_summaries_write_doctor"
  on public.consultation_summaries for all
  using (auth.uid() = doctor_id or public.has_role(auth.uid(), 'admin'))
  with check (auth.uid() = doctor_id or public.has_role(auth.uid(), 'admin'));

create policy "consultation_notes_select_authorized"
  on public.consultation_notes for select
  using (
    auth.uid() = patient_id
    or public.doctor_has_patient_relationship(auth.uid(), patient_id)
    or public.has_role(auth.uid(), 'admin')
  );

create policy "consultation_notes_insert_authorized"
  on public.consultation_notes for insert
  with check (
    auth.uid() = author_id
    and (
      (auth.uid() = patient_id and author_role = 'patient')
      or (public.doctor_has_patient_relationship(auth.uid(), patient_id) and author_role = 'doctor')
    )
  );

create policy "follow_up_tasks_select_authorized"
  on public.follow_up_tasks for select
  using (
    auth.uid() = patient_id
    or auth.uid() = doctor_id
    or public.has_role(auth.uid(), 'admin')
  );

create policy "follow_up_tasks_write_doctor"
  on public.follow_up_tasks for insert
  with check (auth.uid() = doctor_id or public.has_role(auth.uid(), 'admin'));

create policy "follow_up_tasks_update_participant"
  on public.follow_up_tasks for update
  using (auth.uid() = patient_id or auth.uid() = doctor_id or public.has_role(auth.uid(), 'admin'));

-- 15. Private Medical Records Storage Bucket (strictly public = false, 15 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'medical-records',
  'medical-records',
  false,
  15728640,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "medical_records_storage_select"
  on storage.objects for select
  using (
    bucket_id = 'medical-records'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.doctor_has_patient_relationship(auth.uid(), ((storage.foldername(name))[1])::uuid)
      or public.has_role(auth.uid(), 'admin')
    )
  );

create policy "medical_records_storage_insert"
  on storage.objects for insert
  with check (
    bucket_id = 'medical-records'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.doctor_has_patient_relationship(auth.uid(), ((storage.foldername(name))[1])::uuid)
    )
  );

create policy "medical_records_storage_delete"
  on storage.objects for delete
  using (
    bucket_id = 'medical-records'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_role(auth.uid(), 'admin')
    )
  );

-- 16. Least-privilege table grants (no anon grants on ANY private medical data!)
grant select, insert, update, delete on public.web_push_subscriptions to authenticated;
grant select, insert, update on public.patient_records to authenticated;
grant select, insert on public.record_files to authenticated;
grant select on public.record_audit_logs to authenticated;
grant select, update on public.prescriptions to authenticated;
grant select on public.prescription_items to authenticated;
grant select, insert, update on public.medication_reminder_preferences to authenticated;
grant select, update on public.medication_schedules to authenticated;
grant select, insert, update on public.medication_events to authenticated;
grant select, insert, update on public.consultation_summaries to authenticated;
grant select, insert on public.consultation_notes to authenticated;
grant select, insert, update on public.follow_up_tasks to authenticated;

-- Note for server-side scheduled push delivery (when deployed with VAPID secrets):
-- Configure a Supabase Edge Function + pg_cron job polling public.user_notifications
-- where delivery_status = 'pending' and scheduled_for <= now(), sending redacted web-push
-- payloads to public.web_push_subscriptions, incrementing retry_count on transient failure,
-- and setting delivery_status = 'sent' / 'delivered' ONLY upon confirmed transport response.
