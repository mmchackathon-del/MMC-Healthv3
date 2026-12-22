-- CareConnect Phase 2 Migration: Authentication, Accounts, RBAC, Preferences & Onboarding
-- Safe for PostgreSQL / Supabase. Enables Row Level Security on every table.

create extension if not exists "pgcrypto";

-- 1. Enums
do $$ begin
  create type public.app_role as enum ('patient', 'doctor', 'admin');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.doctor_verification_status as enum ('pending', 'under_review', 'verified', 'rejected');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.theme_preference as enum ('light', 'dark', 'system');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.accent_preference as enum ('blue', 'teal', 'slate');
exception
  when duplicate_object then null;
end $$;

-- 2. Shared updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 3. Profiles (linked 1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null check (char_length(display_name) between 2 and 100),
  avatar_url text check (avatar_url is null or avatar_url ~* '^https://'),
  phone text check (phone is null or char_length(phone) between 7 and 20),
  address text check (address is null or char_length(address) <= 200),
  province text check (province is null or char_length(province) <= 80),
  district text check (district is null or char_length(district) <= 80),
  municipality text check (municipality is null or char_length(municipality) <= 100),
  date_of_birth date check (date_of_birth is null or (date_of_birth >= date '1900-01-01' and date_of_birth <= current_date)),
  emergency_contact_name text check (emergency_contact_name is null or char_length(emergency_contact_name) <= 100),
  emergency_contact_phone text check (emergency_contact_phone is null or char_length(emergency_contact_phone) <= 20),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'ne')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_email on public.profiles (lower(email));
create index if not exists idx_profiles_location on public.profiles (province, district);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 4. User Roles (strictly separated from editable profile data)
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  assigned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create index if not exists idx_user_roles_user_id on public.user_roles (user_id);
create index if not exists idx_user_roles_role on public.user_roles (role);

-- Security-definer helper for RLS role checks without recursive policy evaluation
create or replace function public.has_role(target_user_id uuid, target_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = target_user_id
      and role = target_role
  );
$$;

revoke all on function public.has_role(uuid, public.app_role) from public;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;

-- 5. Doctor Profiles (verification_status can ONLY be approved by an admin)
create table if not exists public.doctor_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 120),
  photo_url text check (photo_url is null or photo_url ~* '^https://'),
  specialization text check (specialization is null or char_length(specialization) <= 120),
  qualifications text check (qualifications is null or char_length(qualifications) <= 240),
  registration_number text check (registration_number is null or char_length(registration_number) <= 80),
  hospital_affiliation text check (hospital_affiliation is null or char_length(hospital_affiliation) <= 160),
  consultation_info text check (consultation_info is null or char_length(consultation_info) <= 500),
  availability_status text not null default 'unavailable' check (availability_status in ('available', 'busy', 'unavailable')),
  verification_status public.doctor_verification_status not null default 'pending',
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_doctor_profiles_verification on public.doctor_profiles (verification_status);
create index if not exists idx_doctor_profiles_specialty on public.doctor_profiles (specialization);

drop trigger if exists trg_doctor_profiles_updated_at on public.doctor_profiles;
create trigger trg_doctor_profiles_updated_at
  before update on public.doctor_profiles
  for each row execute function public.set_updated_at();

-- Prevent doctors from self-verifying via UPDATE
create or replace function public.protect_doctor_verification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.verification_status is distinct from old.verification_status
      or new.verified_by is distinct from old.verified_by
      or new.verified_at is distinct from old.verified_at)
     and not public.has_role(auth.uid(), 'admin') then
    raise exception 'Only an authorized administrator may change doctor verification status.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_doctor_verification on public.doctor_profiles;
create trigger trg_protect_doctor_verification
  before update on public.doctor_profiles
  for each row execute function public.protect_doctor_verification();

-- 6. User Preferences
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme public.theme_preference not null default 'system',
  accent_color public.accent_preference not null default 'blue',
  easy_mode boolean not null default false,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'ne')),
  read_aloud_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- 7. User Notification Preferences
create table if not exists public.user_notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email_updates boolean not null default true,
  appointment_reminders boolean not null default true,
  medication_reminders boolean not null default true,
  maternal_updates boolean not null default false,
  platform_announcements boolean not null default true,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_notifications_updated_at on public.user_notification_preferences;
create trigger trg_user_notifications_updated_at
  before update on public.user_notification_preferences
  for each row execute function public.set_updated_at();

-- 8. Onboarding Status
create table if not exists public.onboarding_status (
  user_id uuid primary key references auth.users(id) on delete cascade,
  completed boolean not null default false,
  skipped boolean not null default false,
  current_step integer not null default 1 check (current_step between 1 and 11),
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_onboarding_status_updated_at on public.onboarding_status;
create trigger trg_onboarding_status_updated_at
  before update on public.onboarding_status
  for each row execute function public.set_updated_at();

-- 9. Contact Inquiries (server-persisted once Supabase is configured)
create table if not exists public.contact_inquiries (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  name text not null check (char_length(name) between 2 and 100),
  email text not null check (char_length(email) between 5 and 254),
  subject text not null check (char_length(subject) between 3 and 140),
  message text not null check (char_length(message) between 15 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_contact_inquiries_created_at on public.contact_inquiries (created_at desc);

-- 10. Automatic provisioning on new Auth signup (NEVER permits admin self-assignment)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  safe_role public.app_role;
  safe_name text;
  safe_lang text;
begin
  requested_role := lower(coalesce(new.raw_user_meta_data->>'requested_role', 'patient'));
  -- Admin can NEVER be self-assigned during signup
  if requested_role = 'doctor' then
    safe_role := 'doctor';
  else
    safe_role := 'patient';
  end if;

  safe_name := coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1));
  safe_name := left(safe_name, 100);
  if char_length(safe_name) < 2 then
    safe_name := 'User';
  end if;

  safe_lang := case when (new.raw_user_meta_data->>'preferred_language') = 'ne' then 'ne' else 'en' end;

  insert into public.profiles (id, email, display_name, preferred_language)
  values (new.id, new.email, safe_name, safe_lang)
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, safe_role)
  on conflict (user_id, role) do nothing;

  if safe_role = 'doctor' then
    insert into public.doctor_profiles (user_id, full_name, verification_status)
    values (new.id, safe_name, 'pending')
    on conflict (user_id) do nothing;
  end if;

  insert into public.user_preferences (user_id, preferred_language)
  values (new.id, safe_lang)
  on conflict (user_id) do nothing;

  insert into public.user_notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.onboarding_status (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 11. Row Level Security Policies
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.doctor_profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_notification_preferences enable row level security;
alter table public.onboarding_status enable row level security;
alter table public.contact_inquiries enable row level security;

-- profiles
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (auth.uid() = id or public.has_role(auth.uid(), 'admin'));

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- user_roles (read own or admin; mutate ONLY admin)
create policy "user_roles_select_own_or_admin"
  on public.user_roles for select
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'));

create policy "user_roles_insert_admin_only"
  on public.user_roles for insert
  with check (public.has_role(auth.uid(), 'admin'));

create policy "user_roles_update_admin_only"
  on public.user_roles for update
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

create policy "user_roles_delete_admin_only"
  on public.user_roles for delete
  using (public.has_role(auth.uid(), 'admin'));

-- doctor_profiles (verified public; owner & admin read all; owner updates own non-verification fields)
create policy "doctor_profiles_select_verified_or_owner_or_admin"
  on public.doctor_profiles for select
  using (
    verification_status = 'verified'
    or auth.uid() = user_id
    or public.has_role(auth.uid(), 'admin')
  );

create policy "doctor_profiles_insert_own_pending"
  on public.doctor_profiles for insert
  with check (
    auth.uid() = user_id
    and verification_status = 'pending'
    and public.has_role(auth.uid(), 'doctor')
  );

create policy "doctor_profiles_update_own_or_admin"
  on public.doctor_profiles for update
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'))
  with check (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'));

-- user_preferences
create policy "user_preferences_all_own"
  on public.user_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- user_notification_preferences
create policy "user_notifications_all_own"
  on public.user_notification_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- onboarding_status
create policy "onboarding_status_all_own"
  on public.onboarding_status for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- contact_inquiries (anyone can submit; only admin or submitter can read)
create policy "contact_inquiries_insert_any"
  on public.contact_inquiries for insert
  with check (user_id is null or auth.uid() = user_id);

create policy "contact_inquiries_select_owner_or_admin"
  on public.contact_inquiries for select
  using (
    (auth.uid() is not null and auth.uid() = user_id)
    or public.has_role(auth.uid(), 'admin')
  );

-- 12. Storage Bucket for Avatars (2 MB max, JPEG/PNG/WebP only, user folder isolation)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "avatars_public_read"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "avatars_owner_insert"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_owner_update"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_owner_delete"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );
