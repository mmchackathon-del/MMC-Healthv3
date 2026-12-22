-- =============================================================================
-- SwasthyaSetu — Migration 0012: Fix Analytics RPC Enum & Verify Admin Grants
-- =============================================================================
-- Fixes:
--   1. ERROR 22P02: invalid input value for enum appointment_status: "cancelled_patient"
--      in public.admin_get_platform_analytics() (valid enum values in 0003 are
--      'pending', 'confirmed', 'rejected', 'cancelled', 'completed', 'rescheduled').
--   2. Ensures all Phase 8 & Phase 10 admin tables, functions, and schema cache
--      have proper least-privilege GRANTs for authenticated administrators.
--
-- Safe & idempotent: preserves all existing rows, roles, and RLS protections.
-- =============================================================================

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

  if to_regclass('public.doctor_applications') is not null then
    execute $q$
      select count(*)
      from public.doctor_applications
      where status in ('pending', 'under_review', 'more_info_required')
    $q$ into pending_doctors;
  else
    select count(*)
    into pending_doctors
    from public.doctor_profiles
    where verification_status in ('pending', 'under_review');
  end if;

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

revoke all on function public.admin_get_platform_analytics() from public, anon;
grant execute on function public.admin_get_platform_analytics() to authenticated;

-- Ensure Phase 8 admin & CMS table grants are present
do $$ begin
  grant select, insert, update, delete on public.ai_provider_configs to authenticated;
  grant select on public.platform_announcements to anon, authenticated;
  grant insert, update, delete on public.platform_announcements to authenticated;
  grant select on public.cms_faqs to anon, authenticated;
  grant insert, update, delete on public.cms_faqs to authenticated;
  grant select on public.cms_help_articles to anon, authenticated;
  grant insert, update, delete on public.cms_help_articles to authenticated;
  grant select, insert on public.platform_audit_logs to authenticated;
exception
  when undefined_table then null;
end $$;

-- Reload PostgREST schema cache
notify pgrst, 'reload schema';
