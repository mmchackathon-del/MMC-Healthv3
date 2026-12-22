-- =============================================================================
-- SwasthyaSetu — Migration 0010: Doctor Applications & Admin Verification Workflow
-- =============================================================================
-- Additive, idempotent migration (never resets/deletes existing data or
-- auto-promotes any existing patient).
--
-- Creates:
--   1. public.doctor_applications
--   2. public.doctor_application_documents
--   3. public.doctor_application_history (append-only audit trail)
--   4. Private Storage bucket: 'doctor-application-documents'
--   5. Atomic admin-only RPC: public.review_doctor_application(...)
--
-- Security guarantees:
--   * Duplicate active applications (pending / under_review / more_info_required)
--     are blocked via partial unique index.
--   * Patients can only read/create their own applications & documents and
--     resubmit when status = 'more_info_required'.
--   * Patients CANNOT change status to approved/rejected/under_review or assign
--     roles (enforced by RLS + trigger + admin-only RPC).
--   * Doctors CANNOT access other applicants' applications or documents.
--   * Private verification documents are strictly owner + admin only (signed URLs).
-- =============================================================================

-- 1. Doctor Applications
create table if not exists public.doctor_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  email text not null check (char_length(trim(email)) between 5 and 254),
  phone text not null check (char_length(trim(phone)) between 7 and 24),
  specialization text not null check (char_length(trim(specialization)) between 2 and 120),
  registration_number text not null check (char_length(trim(registration_number)) between 2 and 80),
  qualification text not null check (char_length(trim(qualification)) between 2 and 160),
  medical_institution text not null check (char_length(trim(medical_institution)) between 2 and 160),
  experience_years integer not null default 0 check (experience_years between 0 and 70),
  experience_summary text check (experience_summary is null or char_length(experience_summary) <= 2000),
  status text not null default 'pending' check (
    status in ('pending', 'under_review', 'more_info_required', 'approved', 'rejected')
  ),
  admin_note text check (admin_note is null or char_length(admin_note) <= 1500),
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason) <= 1000),
  credentials_confirmed boolean not null default false,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Prevent duplicate active applications per user (rejected applicants may reapply)
create unique index if not exists idx_doctor_applications_one_active
  on public.doctor_applications (applicant_user_id)
  where status in ('pending', 'under_review', 'more_info_required');

create index if not exists idx_doctor_applications_status_submitted
  on public.doctor_applications (status, submitted_at desc);

create index if not exists idx_doctor_applications_applicant
  on public.doctor_applications (applicant_user_id, submitted_at desc);

drop trigger if exists trg_doctor_applications_updated_at on public.doctor_applications;
create trigger trg_doctor_applications_updated_at
  before update on public.doctor_applications
  for each row execute function public.set_updated_at();

-- Trigger preventing non-admins from mutating review/approval columns or self-approving
create or replace function public.protect_doctor_application_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.has_role(auth.uid(), 'admin') then
    return new;
  end if;

  if new.applicant_user_id is distinct from old.applicant_user_id then
    raise exception 'Application ownership cannot be changed.';
  end if;

  if new.reviewed_by is distinct from old.reviewed_by
     or new.reviewed_at is distinct from old.reviewed_at
     or new.approved_by is distinct from old.approved_by
     or new.approved_at is distinct from old.approved_at
     or new.credentials_confirmed is distinct from old.credentials_confirmed
     or new.admin_note is distinct from old.admin_note
     or new.rejection_reason is distinct from old.rejection_reason then
    raise exception 'Only an authorized administrator may modify review fields.';
  end if;

  if old.status <> 'more_info_required' then
    raise exception 'Applications can only be edited when more information is requested.';
  end if;

  if new.status not in ('more_info_required', 'pending') then
    raise exception 'Applicants cannot approve, reject, or self-review applications.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_doctor_application_fields on public.doctor_applications;
create trigger trg_protect_doctor_application_fields
  before update on public.doctor_applications
  for each row execute function public.protect_doctor_application_fields();

-- 2. Private Verification Document Metadata
create table if not exists public.doctor_application_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.doctor_applications(id) on delete cascade,
  applicant_user_id uuid not null references auth.users(id) on delete cascade,
  document_type text not null check (
    document_type in ('license', 'degree', 'registration', 'id_proof', 'experience', 'other')
  ),
  file_name text not null check (char_length(trim(file_name)) between 1 and 200),
  storage_path text not null unique check (char_length(trim(storage_path)) between 5 and 500),
  mime_type text not null check (
    mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')
  ),
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 5242880),
  created_at timestamptz not null default now()
);

create index if not exists idx_doctor_app_docs_application
  on public.doctor_application_documents (application_id, created_at desc);

create index if not exists idx_doctor_app_docs_applicant
  on public.doctor_application_documents (applicant_user_id);

-- 3. Immutable Application Review & Audit History
create table if not exists public.doctor_application_history (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.doctor_applications(id) on delete cascade,
  previous_status text,
  new_status text not null check (
    new_status in ('pending', 'under_review', 'more_info_required', 'approved', 'rejected')
  ),
  action_type text not null check (
    action_type in ('submitted', 'resubmitted', 'under_review', 'more_info_required', 'approved', 'rejected')
  ),
  actor_id uuid references auth.users(id) on delete set null,
  notes text check (notes is null or char_length(notes) <= 1500),
  credentials_confirmed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_doctor_app_history_application
  on public.doctor_application_history (application_id, created_at desc);

create index if not exists idx_doctor_app_history_created
  on public.doctor_application_history (created_at desc);

-- 4. Enable Row Level Security
alter table public.doctor_applications enable row level security;
alter table public.doctor_application_documents enable row level security;
alter table public.doctor_application_history enable row level security;

-- doctor_applications policies (authenticated only; never anon)
drop policy if exists "doctor_apps_select_own_or_admin" on public.doctor_applications;
create policy "doctor_apps_select_own_or_admin"
  on public.doctor_applications for select
  to authenticated
  using (
    auth.uid() = applicant_user_id
    or public.has_role(auth.uid(), 'admin')
  );

drop policy if exists "doctor_apps_insert_own_pending" on public.doctor_applications;
create policy "doctor_apps_insert_own_pending"
  on public.doctor_applications for insert
  to authenticated
  with check (
    auth.uid() = applicant_user_id
    and status = 'pending'
    and credentials_confirmed = false
    and reviewed_by is null
    and reviewed_at is null
    and approved_by is null
    and approved_at is null
  );

drop policy if exists "doctor_apps_update_own_more_info_or_admin" on public.doctor_applications;
create policy "doctor_apps_update_own_more_info_or_admin"
  on public.doctor_applications for update
  to authenticated
  using (
    (auth.uid() = applicant_user_id and status = 'more_info_required')
    or public.has_role(auth.uid(), 'admin')
  )
  with check (
    (auth.uid() = applicant_user_id and status in ('more_info_required', 'pending'))
    or public.has_role(auth.uid(), 'admin')
  );

drop policy if exists "doctor_apps_delete_admin_only" on public.doctor_applications;
create policy "doctor_apps_delete_admin_only"
  on public.doctor_applications for delete
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- doctor_application_documents policies (owner & admin ONLY — doctors cannot read other applicants)
drop policy if exists "doctor_app_docs_select_own_or_admin" on public.doctor_application_documents;
create policy "doctor_app_docs_select_own_or_admin"
  on public.doctor_application_documents for select
  to authenticated
  using (
    auth.uid() = applicant_user_id
    or public.has_role(auth.uid(), 'admin')
  );

drop policy if exists "doctor_app_docs_insert_own_active" on public.doctor_application_documents;
create policy "doctor_app_docs_insert_own_active"
  on public.doctor_application_documents for insert
  to authenticated
  with check (
    auth.uid() = applicant_user_id
    and split_part(storage_path, '/', 1) = auth.uid()::text
    and exists (
      select 1 from public.doctor_applications a
      where a.id = application_id
        and a.applicant_user_id = auth.uid()
        and a.status in ('pending', 'more_info_required')
    )
  );

drop policy if exists "doctor_app_docs_delete_own_or_admin" on public.doctor_application_documents;
create policy "doctor_app_docs_delete_own_or_admin"
  on public.doctor_application_documents for delete
  to authenticated
  using (
    public.has_role(auth.uid(), 'admin')
    or (
      auth.uid() = applicant_user_id
      and exists (
        select 1 from public.doctor_applications a
        where a.id = application_id
          and a.applicant_user_id = auth.uid()
          and a.status in ('pending', 'more_info_required')
      )
    )
  );

-- doctor_application_history policies (append-only; owner sees own, admin sees all)
drop policy if exists "doctor_app_history_select_own_or_admin" on public.doctor_application_history;
create policy "doctor_app_history_select_own_or_admin"
  on public.doctor_application_history for select
  to authenticated
  using (
    public.has_role(auth.uid(), 'admin')
    or exists (
      select 1 from public.doctor_applications a
      where a.id = application_id
        and a.applicant_user_id = auth.uid()
    )
  );

drop policy if exists "doctor_app_history_insert_own_submit_or_admin" on public.doctor_application_history;
create policy "doctor_app_history_insert_own_submit_or_admin"
  on public.doctor_application_history for insert
  to authenticated
  with check (
    (
      public.has_role(auth.uid(), 'admin')
      and actor_id = auth.uid()
    )
    or (
      actor_id = auth.uid()
      and action_type in ('submitted', 'resubmitted')
      and new_status = 'pending'
      and credentials_confirmed = false
      and exists (
        select 1 from public.doctor_applications a
        where a.id = application_id
          and a.applicant_user_id = auth.uid()
      )
    )
  );

-- 5. Explicit Table Grants (authenticated only; never anon)
revoke all on public.doctor_applications from anon;
revoke all on public.doctor_application_documents from anon;
revoke all on public.doctor_application_history from anon;

grant select, insert, update, delete on public.doctor_applications to authenticated;
grant select, insert, delete on public.doctor_application_documents to authenticated;
grant select, insert on public.doctor_application_history to authenticated;

-- 6. Private Storage Bucket for Verification Documents (NEVER public)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'doctor-application-documents',
  'doctor-application-documents',
  false,
  5242880,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "doctor_app_docs_storage_select" on storage.objects;
create policy "doctor_app_docs_storage_select"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'doctor-application-documents'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_role(auth.uid(), 'admin')
    )
  );

drop policy if exists "doctor_app_docs_storage_insert" on storage.objects;
create policy "doctor_app_docs_storage_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'doctor-application-documents'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "doctor_app_docs_storage_delete" on storage.objects;
create policy "doctor_app_docs_storage_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'doctor-application-documents'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_role(auth.uid(), 'admin')
    )
  );

-- 7. Atomic Admin-Only Review & Role Assignment RPC
create or replace function public.review_doctor_application(
  p_application_id uuid,
  p_action text,
  p_notes text default null,
  p_rejection_reason text default null,
  p_credentials_confirmed boolean default false
)
returns public.doctor_applications
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
  v_app public.doctor_applications%rowtype;
  v_prev_status text;
  v_new_status text;
  v_clean_note text := nullif(trim(coalesce(p_notes, '')), '');
  v_clean_reason text := nullif(trim(coalesce(p_rejection_reason, '')), '');
  v_now timestamptz := now();
  v_slug text;
  v_notif_title text;
  v_notif_body text;
begin
  if v_admin_id is null or not public.has_role(v_admin_id, 'admin') then
    raise exception 'Administrator privileges required to review doctor applications.';
  end if;

  if p_action not in ('under_review', 'more_info_required', 'approve', 'reject') then
    raise exception 'Unsupported review action.';
  end if;

  select * into v_app
  from public.doctor_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Doctor application not found.';
  end if;

  if v_app.status in ('approved', 'rejected') then
    raise exception 'This application has already been finalized.';
  end if;

  v_prev_status := v_app.status;

  if p_action = 'approve' then
    if not coalesce(p_credentials_confirmed, false) then
      raise exception 'Confirm that professional credentials were reviewed before approving.';
    end if;
    v_new_status := 'approved';
  elsif p_action = 'reject' then
    if v_clean_reason is null or char_length(v_clean_reason) < 5 then
      raise exception 'A clear rejection reason (at least 5 characters) is required.';
    end if;
    v_new_status := 'rejected';
  elsif p_action = 'more_info_required' then
    if v_clean_note is null or char_length(v_clean_note) < 5 then
      raise exception 'Please explain what additional information or documents are required.';
    end if;
    v_new_status := 'more_info_required';
  else
    v_new_status := 'under_review';
  end if;

  update public.doctor_applications
  set status = v_new_status,
      admin_note = case when v_clean_note is not null then left(v_clean_note, 1500) else admin_note end,
      rejection_reason = case when v_new_status = 'rejected' then left(v_clean_reason, 1000) else rejection_reason end,
      credentials_confirmed = case when v_new_status = 'approved' then true else credentials_confirmed end,
      reviewed_by = v_admin_id,
      reviewed_at = v_now,
      approved_by = case when v_new_status = 'approved' then v_admin_id else approved_by end,
      approved_at = case when v_new_status = 'approved' then v_now else approved_at end
  where id = p_application_id
  returning * into v_app;

  -- ONLY explicit admin approval assigns the 'doctor' role and verified doctor profile
  if v_new_status = 'approved' then
    insert into public.user_roles (user_id, role)
    values (v_app.applicant_user_id, 'doctor'::public.app_role)
    on conflict (user_id, role) do nothing;

    v_slug := regexp_replace(lower(v_app.full_name), '[^a-z0-9]+', '-', 'g');
    v_slug := trim(both '-' from v_slug) || '-' || substr(replace(v_app.applicant_user_id::text, '-', ''), 1, 6);

    insert into public.doctor_profiles (
      user_id,
      full_name,
      slug,
      specialization,
      qualifications,
      registration_number,
      hospital_affiliation,
      verification_status,
      verified_by,
      verified_at,
      verification_note
    )
    values (
      v_app.applicant_user_id,
      v_app.full_name,
      v_slug,
      v_app.specialization,
      v_app.qualification,
      v_app.registration_number,
      v_app.medical_institution,
      'verified'::public.doctor_verification_status,
      v_admin_id,
      v_now,
      v_clean_note
    )
    on conflict (user_id) do update
    set full_name = excluded.full_name,
        specialization = excluded.specialization,
        qualifications = excluded.qualifications,
        registration_number = excluded.registration_number,
        hospital_affiliation = excluded.hospital_affiliation,
        verification_status = 'verified'::public.doctor_verification_status,
        verified_by = v_admin_id,
        verified_at = v_now,
        verification_note = excluded.verification_note;

    insert into public.doctor_verifications (
      doctor_id,
      previous_status,
      new_status,
      action_type,
      notes,
      reviewed_by,
      reviewed_at
    )
    values (
      v_app.applicant_user_id,
      null,
      'verified'::public.doctor_verification_status,
      'verified',
      coalesce(v_clean_note, 'Approved via Doctor Applications review workflow.'),
      v_admin_id,
      v_now
    );

    v_notif_title := 'Doctor application approved';
    v_notif_body := 'Your credentials have been verified and the Doctor role is now active on your account.';
  elsif v_new_status = 'rejected' then
    v_notif_title := 'Doctor application update';
    v_notif_body := 'Your doctor application was not approved. Reason: ' || left(v_clean_reason, 300);
  elsif v_new_status = 'more_info_required' then
    v_notif_title := 'Additional information requested';
    v_notif_body := left(coalesce(v_clean_note, 'Please upload the requested verification details.'), 300);
  else
    v_notif_title := 'Doctor application under review';
    v_notif_body := 'An administrator has started reviewing your submitted doctor credentials.';
  end if;

  insert into public.doctor_application_history (
    application_id,
    previous_status,
    new_status,
    action_type,
    actor_id,
    notes,
    credentials_confirmed
  )
  values (
    v_app.id,
    v_prev_status,
    v_new_status,
    case p_action
      when 'approve' then 'approved'
      when 'reject' then 'rejected'
      else p_action
    end,
    v_admin_id,
    coalesce(v_clean_reason, v_clean_note),
    v_new_status = 'approved'
  );

  insert into public.platform_audit_logs (
    actor_id,
    action_category,
    target_type,
    target_id,
    summary,
    metadata
  )
  values (
    v_admin_id,
    case when v_new_status = 'approved' then 'role_change' else 'doctor_verification' end,
    'doctor_application',
    v_app.id::text,
    left('Doctor application ' || v_new_status || ' for ' || v_app.full_name, 280),
    jsonb_build_object(
      'applicant_user_id', v_app.applicant_user_id,
      'previous_status', v_prev_status,
      'new_status', v_new_status,
      'credentials_confirmed', v_new_status = 'approved'
    )
  );

  insert into public.user_notifications (
    user_id,
    category,
    event_type,
    title,
    body
  )
  values (
    v_app.applicant_user_id,
    'verification',
    'doctor_application_' || v_new_status,
    v_notif_title,
    v_notif_body
  );

  return v_app;
end;
$$;

revoke all on function public.review_doctor_application(uuid, text, text, text, boolean) from public, anon;
grant execute on function public.review_doctor_application(uuid, text, text, text, boolean) to authenticated;
