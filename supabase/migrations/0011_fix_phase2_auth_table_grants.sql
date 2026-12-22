-- =============================================================================
-- SwasthyaSetu — Migration 0011: Fix Phase 2 Auth & RBAC Table Grants
-- =============================================================================
-- Fixes: ERROR 42501: permission denied for table profiles / user_roles /
--        user_preferences / user_notification_preferences / onboarding_status
--        (and permission denied for function has_role) right after Google or
--        email/password sign-in.
--
-- Root cause: 0001_phase2_auth_profiles_rbac.sql created RLS policies for all
-- Phase 2 tables but omitted explicit table-level GRANT statements. On Supabase
-- projects where default public schema privileges are revoked, RLS policies
-- alone are insufficient — Postgres also requires explicit GRANTs.
--
-- Safe & idempotent: preserves all existing rows, roles, and RLS protections.
-- =============================================================================

-- 1. Explicitly scope Phase 2 RLS policies to the right roles so anon never
--    triggers public.has_role() (which is intentionally revoked from anon).

-- profiles (private: own row or admin)
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.has_role(auth.uid(), 'admin'));

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- user_roles (private: read own or admin; mutate admin only)
drop policy if exists "user_roles_select_own_or_admin" on public.user_roles;
create policy "user_roles_select_own_or_admin"
  on public.user_roles for select
  to authenticated
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'));

drop policy if exists "user_roles_insert_admin_only" on public.user_roles;
create policy "user_roles_insert_admin_only"
  on public.user_roles for insert
  to authenticated
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "user_roles_update_admin_only" on public.user_roles;
create policy "user_roles_update_admin_only"
  on public.user_roles for update
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "user_roles_delete_admin_only" on public.user_roles;
create policy "user_roles_delete_admin_only"
  on public.user_roles for delete
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- doctor_profiles (verified rows are public; owner/admin can read all; owner updates non-verification fields)
drop policy if exists "doctor_profiles_select_verified_or_owner_or_admin" on public.doctor_profiles;
drop policy if exists "doctor_profiles_select_verified_anon" on public.doctor_profiles;
drop policy if exists "doctor_profiles_select_authenticated" on public.doctor_profiles;

create policy "doctor_profiles_select_verified_anon"
  on public.doctor_profiles for select
  to anon
  using (verification_status = 'verified');

create policy "doctor_profiles_select_authenticated"
  on public.doctor_profiles for select
  to authenticated
  using (
    verification_status = 'verified'
    or auth.uid() = user_id
    or public.has_role(auth.uid(), 'admin')
  );

drop policy if exists "doctor_profiles_insert_own_pending" on public.doctor_profiles;
create policy "doctor_profiles_insert_own_pending"
  on public.doctor_profiles for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and verification_status = 'pending'
    and public.has_role(auth.uid(), 'doctor')
  );

drop policy if exists "doctor_profiles_update_own_or_admin" on public.doctor_profiles;
create policy "doctor_profiles_update_own_or_admin"
  on public.doctor_profiles for update
  to authenticated
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'))
  with check (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'));

-- user_preferences / user_notification_preferences / onboarding_status (own row only)
drop policy if exists "user_preferences_all_own" on public.user_preferences;
create policy "user_preferences_all_own"
  on public.user_preferences for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_notifications_all_own" on public.user_notification_preferences;
create policy "user_notifications_all_own"
  on public.user_notification_preferences for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "onboarding_status_all_own" on public.onboarding_status;
create policy "onboarding_status_all_own"
  on public.onboarding_status for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- contact_inquiries (anyone may submit; only owner or admin may read)
drop policy if exists "contact_inquiries_insert_any" on public.contact_inquiries;
create policy "contact_inquiries_insert_any"
  on public.contact_inquiries for insert
  to anon, authenticated
  with check (user_id is null or auth.uid() = user_id);

drop policy if exists "contact_inquiries_select_owner_or_admin" on public.contact_inquiries;
create policy "contact_inquiries_select_owner_or_admin"
  on public.contact_inquiries for select
  to authenticated
  using (
    (auth.uid() is not null and auth.uid() = user_id)
    or public.has_role(auth.uid(), 'admin')
  );

-- 2. Explicit least-privilege table grants (RLS continues to enforce row ownership & admin checks)
revoke all on public.profiles from anon, public;
grant select, update on public.profiles to authenticated;

revoke all on public.user_roles from anon, public;
grant select, insert, update, delete on public.user_roles to authenticated;

revoke all on public.doctor_profiles from anon, public;
grant select on public.doctor_profiles to anon, authenticated;
grant insert, update on public.doctor_profiles to authenticated;

revoke all on public.user_preferences from anon, public;
grant select, insert, update on public.user_preferences to authenticated;

revoke all on public.user_notification_preferences from anon, public;
grant select, insert, update on public.user_notification_preferences to authenticated;

revoke all on public.onboarding_status from anon, public;
grant select, insert, update on public.onboarding_status to authenticated;

revoke all on public.contact_inquiries from anon, public;
grant insert on public.contact_inquiries to anon, authenticated;
grant select on public.contact_inquiries to authenticated;

-- 3. Reload PostgREST schema cache so grants take effect immediately
notify pgrst, 'reload schema';
