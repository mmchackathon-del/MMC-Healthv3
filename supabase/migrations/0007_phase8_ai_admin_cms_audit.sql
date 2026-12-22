-- CareConnect Phase 8 Migration: AI Assistants, Admin CMS, Support Tickets, Analytics & Audit Logs
-- Preserves all Phase 2-7 tables and enforces strict least-privilege RLS.

-- 1. Account status support on profiles (admin-controlled, tamper-protected)
alter table public.profiles
  add column if not exists account_status text not null default 'active'
    check (account_status in ('active', 'suspended')),
  add column if not exists status_reason text
    check (status_reason is null or char_length(status_reason) <= 300);

create or replace function public.protect_profile_account_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.account_status is distinct from old.account_status
      or new.status_reason is distinct from old.status_reason)
     and not public.has_role(auth.uid(), 'admin') then
    raise exception 'Only an authorized administrator may change account status.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_account_status on public.profiles;
create trigger trg_protect_profile_account_status
  before update on public.profiles
  for each row execute function public.protect_profile_account_status();

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles for update
  using (auth.uid() = id or public.has_role(auth.uid(), 'admin'))
  with check (auth.uid() = id or public.has_role(auth.uid(), 'admin'));

-- 2. Extend contact_inquiries into full support ticket management
alter table public.contact_inquiries
  add column if not exists status text not null default 'open'
    check (status in ('open', 'in_progress', 'resolved', 'closed')),
  add column if not exists priority text not null default 'normal'
    check (priority in ('low', 'normal', 'high')),
  add column if not exists assigned_to uuid references auth.users(id) on delete set null,
  add column if not exists admin_reply text check (admin_reply is null or char_length(admin_reply) <= 2000),
  add column if not exists replied_by uuid references auth.users(id) on delete set null,
  add column if not exists replied_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists trg_contact_inquiries_updated_at on public.contact_inquiries;
create trigger trg_contact_inquiries_updated_at
  before update on public.contact_inquiries
  for each row execute function public.set_updated_at();

create index if not exists idx_contact_inquiries_status
  on public.contact_inquiries (status, created_at desc);

drop policy if exists "contact_inquiries_update_admin_only" on public.contact_inquiries;
create policy "contact_inquiries_update_admin_only"
  on public.contact_inquiries for update
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- 3. Platform Announcements (connected to Homepage)
create table if not exists public.platform_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 180),
  summary text not null check (char_length(trim(summary)) between 10 and 400),
  body text check (body is null or char_length(body) <= 4000),
  category text not null default 'update'
    check (category in ('update', 'feature', 'service', 'maintenance')),
  is_published boolean not null default false,
  published_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_platform_announcements_pub
  on public.platform_announcements (is_published, published_at desc, created_at desc);

drop trigger if exists trg_platform_announcements_updated_at on public.platform_announcements;
create trigger trg_platform_announcements_updated_at
  before update on public.platform_announcements
  for each row execute function public.set_updated_at();

alter table public.platform_announcements enable row level security;

create policy "platform_announcements_select_published_or_admin"
  on public.platform_announcements for select
  using (is_published = true or public.has_role(auth.uid(), 'admin'));

create policy "platform_announcements_admin_all"
  on public.platform_announcements for all
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- 4. CMS FAQs & Help Articles (bilingual EN/NE, published publicly when approved)
create table if not exists public.cms_faqs (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('general', 'appointments', 'privacy', 'emergency', 'roadmap')),
  question_en text not null check (char_length(trim(question_en)) between 5 and 240),
  answer_en text not null check (char_length(trim(answer_en)) between 10 and 2000),
  question_ne text not null check (char_length(trim(question_ne)) between 3 and 300),
  answer_ne text not null check (char_length(trim(answer_ne)) between 5 and 2400),
  related_route text default '/help',
  related_label_en text default 'Learn more',
  related_label_ne text default 'थप जान्नुहोस्',
  sort_order integer not null default 100,
  is_published boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cms_faqs_pub on public.cms_faqs (is_published, sort_order asc, created_at desc);

drop trigger if exists trg_cms_faqs_updated_at on public.cms_faqs;
create trigger trg_cms_faqs_updated_at
  before update on public.cms_faqs
  for each row execute function public.set_updated_at();

alter table public.cms_faqs enable row level security;

create policy "cms_faqs_select_published_or_admin"
  on public.cms_faqs for select
  using (is_published = true or public.has_role(auth.uid(), 'admin'));

create policy "cms_faqs_admin_all"
  on public.cms_faqs for all
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

create table if not exists public.cms_help_articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,100}$'),
  title_en text not null check (char_length(trim(title_en)) between 3 and 180),
  body_en text not null check (char_length(trim(body_en)) between 10 and 4000),
  title_ne text not null check (char_length(trim(title_ne)) between 3 and 220),
  body_ne text not null check (char_length(trim(body_ne)) between 5 and 5000),
  is_published boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_cms_help_articles_updated_at on public.cms_help_articles;
create trigger trg_cms_help_articles_updated_at
  before update on public.cms_help_articles
  for each row execute function public.set_updated_at();

alter table public.cms_help_articles enable row level security;

create policy "cms_help_articles_select_published_or_admin"
  on public.cms_help_articles for select
  using (is_published = true or public.has_role(auth.uid(), 'admin'));

create policy "cms_help_articles_admin_all"
  on public.cms_help_articles for all
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- 5. Server-Managed AI Provider Configuration (Encrypted API Key, STRICTLY ZERO anonymous or non-admin access)
create table if not exists public.ai_provider_configs (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('gemini', 'openai', 'anthropic', 'openai_compatible')),
  label text not null check (char_length(trim(label)) between 2 and 120),
  model text not null check (char_length(trim(model)) between 2 and 120),
  endpoint_url text check (endpoint_url is null or endpoint_url ~* '^https://'),
  encrypted_api_key text,
  key_hint text check (key_hint is null or char_length(key_hint) <= 24),
  is_enabled boolean not null default false,
  is_active boolean not null default true,
  last_tested_at timestamptz,
  last_test_status text check (last_test_status is null or last_test_status in ('passed', 'failed', 'untested')),
  last_error text check (last_error is null or char_length(last_error) <= 400),
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_ai_provider_configs_updated_at on public.ai_provider_configs;
create trigger trg_ai_provider_configs_updated_at
  before update on public.ai_provider_configs
  for each row execute function public.set_updated_at();

alter table public.ai_provider_configs enable row level security;

-- Only admins may inspect metadata; backend Express server uses service-role key and never returns encrypted_api_key to browser
create policy "ai_provider_configs_admin_only"
  on public.ai_provider_configs for all
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- 6. AI Health Assistant Conversations & Messages (Strict User Ownership Only)
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 140),
  language text not null default 'en' check (language in ('en', 'ne')),
  disclaimer_accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ai_conversations_user
  on public.ai_conversations (user_id, updated_at desc);

drop trigger if exists trg_ai_conversations_updated_at on public.ai_conversations;
create trigger trg_ai_conversations_updated_at
  before update on public.ai_conversations
  for each row execute function public.set_updated_at();

alter table public.ai_conversations enable row level security;

create policy "ai_conversations_owner_only"
  on public.ai_conversations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(trim(content)) between 1 and 8000),
  classification text not null default 'general_health_info'
    check (classification in ('general_health_info', 'doctor_provided_info', 'uncertain_or_unavailable', 'emergency_referral')),
  sources jsonb not null default '[]'::jsonb,
  shared_context_consent boolean not null default false,
  shared_context_summary text,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_messages_conv
  on public.ai_messages (conversation_id, created_at asc);

alter table public.ai_messages enable row level security;

create policy "ai_messages_owner_only"
  on public.ai_messages for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 7. Unified Platform Audit Logs (zero secrets, zero clinical details)
create table if not exists public.platform_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action_category text not null check (action_category in (
    'role_change',
    'doctor_verification',
    'record_access',
    'prescription_change',
    'appointment_change',
    'caregiver_permission',
    'ai_config_change',
    'user_status_change',
    'cms_change',
    'support_change',
    'admin_action'
  )),
  target_type text not null,
  target_id text,
  summary text not null check (char_length(summary) <= 280),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_platform_audit_logs_created
  on public.platform_audit_logs (created_at desc);
create index if not exists idx_platform_audit_logs_category
  on public.platform_audit_logs (action_category, created_at desc);

alter table public.platform_audit_logs enable row level security;

create policy "platform_audit_logs_admin_read"
  on public.platform_audit_logs for select
  using (public.has_role(auth.uid(), 'admin'));

create policy "platform_audit_logs_admin_insert"
  on public.platform_audit_logs for insert
  with check (public.has_role(auth.uid(), 'admin'));

-- Audit triggers for key clinical/governance tables (never storing secrets or medical notes)
create or replace function public.audit_role_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.platform_audit_logs (actor_id, action_category, target_type, target_id, summary)
    values (coalesce(new.assigned_by, auth.uid()), 'role_change', 'user_roles', new.user_id::text, 'Assigned role: ' || new.role::text);
  elsif tg_op = 'DELETE' then
    insert into public.platform_audit_logs (actor_id, action_category, target_type, target_id, summary)
    values (auth.uid(), 'role_change', 'user_roles', old.user_id::text, 'Revoked role: ' || old.role::text);
  end if;
  return null;
end;
$$;

drop trigger if exists trg_audit_role_changes on public.user_roles;
create trigger trg_audit_role_changes
  after insert or delete on public.user_roles
  for each row execute function public.audit_role_changes();

create or replace function public.audit_doctor_verif_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.platform_audit_logs (actor_id, action_category, target_type, target_id, summary)
  values (
    coalesce(new.reviewed_by, auth.uid()),
    'doctor_verification',
    'doctor_profiles',
    new.doctor_id::text,
    'Doctor verification ' || new.action_type || ' -> ' || new.new_status::text
  );
  return new;
end;
$$;

drop trigger if exists trg_audit_doctor_verif_changes on public.doctor_verifications;
create trigger trg_audit_doctor_verif_changes
  after insert on public.doctor_verifications
  for each row execute function public.audit_doctor_verif_changes();

create or replace function public.audit_record_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.platform_audit_logs (actor_id, action_category, target_type, target_id, summary)
  values (
    coalesce(new.actor_id, auth.uid()),
    case when new.entity_type = 'prescription' then 'prescription_change'
         when new.entity_type = 'caregiver_permission' then 'caregiver_permission'
         else 'record_access' end,
    new.entity_type,
    new.entity_id::text,
    new.entity_type || ' action: ' || new.action
  );
  return new;
end;
$$;

drop trigger if exists trg_audit_record_events on public.record_audit_logs;
create trigger trg_audit_record_events
  after insert on public.record_audit_logs
  for each row execute function public.audit_record_events();

create or replace function public.audit_appointment_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.platform_audit_logs (actor_id, action_category, target_type, target_id, summary)
  values (
    coalesce(new.changed_by, auth.uid()),
    'appointment_change',
    'appointments',
    new.appointment_id::text,
    'Appointment status changed to ' || new.new_status::text
  );
  return new;
end;
$$;

drop trigger if exists trg_audit_appointment_events on public.appointment_status_history;
create trigger trg_audit_appointment_events
  after insert on public.appointment_status_history
  for each row execute function public.audit_appointment_events();

-- 8. Privacy-Respecting Aggregate Analytics RPCs (Admin + Non-PII Public Totals)
create or replace function public.get_public_platform_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  patient_count bigint;
  doctor_count bigint;
  hospital_count bigint;
  completed_consultations bigint;
begin
  select count(distinct user_id) into patient_count from public.user_roles where role = 'patient';
  select count(*) into doctor_count from public.doctor_profiles where verification_status = 'verified';
  select count(*) into hospital_count from public.healthcare_facilities where is_active = true;
  select count(*) into completed_consultations from public.appointments where status = 'completed';

  return jsonb_build_object(
    'registered_patients', coalesce(patient_count, 0),
    'verified_doctors', coalesce(doctor_count, 0),
    'listed_hospitals', coalesce(hospital_count, 0),
    'completed_consultations', coalesce(completed_consultations, 0)
  );
end;
$$;

revoke all on function public.get_public_platform_stats() from public;
grant execute on function public.get_public_platform_stats() to anon, authenticated;

create or replace function public.admin_get_platform_analytics()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  total_users bigint;
  total_patients bigint;
  verified_doctors bigint;
  pending_doctors bigint;
  listed_hospitals bigint;
  verified_hospitals bigint;
  total_appointments bigint;
  completed_consultations bigint;
  cancelled_appointments bigint;
  active_reminders bigint;
  open_support bigint;
  total_support bigint;
  published_announcements bigint;
  published_faqs bigint;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Only authorized administrators may read platform analytics.';
  end if;

  select count(*) into total_users from public.profiles;
  select count(distinct user_id) into total_patients from public.user_roles where role = 'patient';
  select count(*) into verified_doctors from public.doctor_profiles where verification_status = 'verified';
  select count(*) into pending_doctors from public.doctor_profiles where verification_status in ('pending', 'under_review');
  select count(*) into listed_hospitals from public.healthcare_facilities where is_active = true;
  select count(*) into verified_hospitals from public.healthcare_facilities where is_active = true and verification_status = 'verified';
  select count(*) into total_appointments from public.appointments;
  select count(*) into completed_consultations from public.appointments where status = 'completed';
  select count(*) into cancelled_appointments from public.appointments where status in ('cancelled', 'rejected');
  select count(*) into active_reminders from public.medication_schedules where is_active = true;
  select count(*) into open_support from public.contact_inquiries where status in ('open', 'in_progress');
  select count(*) into total_support from public.contact_inquiries;
  select count(*) into published_announcements from public.platform_announcements where is_published = true;
  select count(*) into published_faqs from public.cms_faqs where is_published = true;

  return jsonb_build_object(
    'total_users', coalesce(total_users, 0),
    'total_patients', coalesce(total_patients, 0),
    'verified_doctors', coalesce(verified_doctors, 0),
    'pending_doctors', coalesce(pending_doctors, 0),
    'listed_hospitals', coalesce(listed_hospitals, 0),
    'verified_hospitals', coalesce(verified_hospitals, 0),
    'total_appointments', coalesce(total_appointments, 0),
    'completed_consultations', coalesce(completed_consultations, 0),
    'cancelled_appointments', coalesce(cancelled_appointments, 0),
    'active_reminders', coalesce(active_reminders, 0),
    'open_support', coalesce(open_support, 0),
    'total_support', coalesce(total_support, 0),
    'published_announcements', coalesce(published_announcements, 0),
    'published_faqs', coalesce(published_faqs, 0)
  );
end;
$$;

revoke all on function public.admin_get_platform_analytics() from public;
grant execute on function public.admin_get_platform_analytics() to authenticated;

-- 9. Grants
revoke all on public.ai_provider_configs from anon, public;
grant select, insert, update, delete on public.ai_provider_configs to authenticated;

grant select on public.platform_announcements to anon, authenticated;
grant insert, update, delete on public.platform_announcements to authenticated;

grant select on public.cms_faqs to anon, authenticated;
grant insert, update, delete on public.cms_faqs to authenticated;

grant select on public.cms_help_articles to anon, authenticated;
grant insert, update, delete on public.cms_help_articles to authenticated;

grant select, insert, update, delete on public.ai_conversations to authenticated;
grant select, insert, update, delete on public.ai_messages to authenticated;
grant select, insert on public.platform_audit_logs to authenticated;
