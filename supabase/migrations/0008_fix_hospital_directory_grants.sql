-- SwasthyaSetu Fix Migration: Phase 3 Hospital Directory & Emergency Contacts Table Grants
-- Fixes: ERROR 42501: permission denied for table healthcare_facilities (and related Phase 3 tables)
-- Safe & idempotent: Run this directly in the Supabase SQL Editor after 0002_phase3_hospitals_emergency.sql.
-- Least privilege:
--   - anon: SELECT only on active public directory records (never invokes public.has_role, zero write access)
--   - authenticated: SELECT active records; admin-only writes strictly enforced by RLS policies

-- 1. Replace Phase 3 RLS policies so anon never evaluates public.has_role()
drop policy if exists "Public can read active facilities" on public.healthcare_facilities;
drop policy if exists "Anon can read active facilities" on public.healthcare_facilities;
drop policy if exists "Authenticated can read active facilities" on public.healthcare_facilities;

create policy "Anon can read active facilities"
  on public.healthcare_facilities for select
  to anon
  using (is_active = true);

create policy "Authenticated can read active facilities"
  on public.healthcare_facilities for select
  to authenticated
  using (is_active = true or public.has_role(auth.uid(), 'admin'));

drop policy if exists "Public can read services of active facilities" on public.facility_services;
drop policy if exists "Anon can read services of active facilities" on public.facility_services;
drop policy if exists "Authenticated can read services of active facilities" on public.facility_services;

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

drop policy if exists "Public can read identifiers of active facilities" on public.facility_identifiers;
drop policy if exists "Anon can read identifiers of active facilities" on public.facility_identifiers;
drop policy if exists "Authenticated can read identifiers of active facilities" on public.facility_identifiers;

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

drop policy if exists "Admins can read verification logs" on public.facility_verifications;
create policy "Admins can read verification logs"
  on public.facility_verifications for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Public can read active emergency contacts" on public.emergency_contacts;
drop policy if exists "Anon can read active emergency contacts" on public.emergency_contacts;
drop policy if exists "Authenticated can read active emergency contacts" on public.emergency_contacts;

create policy "Anon can read active emergency contacts"
  on public.emergency_contacts for select
  to anon
  using (is_active = true);

create policy "Authenticated can read active emergency contacts"
  on public.emergency_contacts for select
  to authenticated
  using (is_active = true or public.has_role(auth.uid(), 'admin'));

-- Scope admin-only mutation policies strictly to authenticated so anon never executes public.has_role()
drop policy if exists "Admins manage data sources" on public.facility_data_sources;
create policy "Admins manage data sources"
  on public.facility_data_sources for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins manage healthcare facilities" on public.healthcare_facilities;
create policy "Admins manage healthcare facilities"
  on public.healthcare_facilities for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins manage facility services" on public.facility_services;
create policy "Admins manage facility services"
  on public.facility_services for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins manage facility identifiers" on public.facility_identifiers;
create policy "Admins manage facility identifiers"
  on public.facility_identifiers for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins insert verification logs" on public.facility_verifications;
create policy "Admins insert verification logs"
  on public.facility_verifications for insert
  to authenticated
  with check (public.has_role(auth.uid(), 'admin') and verified_by = auth.uid());

drop policy if exists "Admins manage emergency contacts" on public.emergency_contacts;
create policy "Admins manage emergency contacts"
  on public.emergency_contacts for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- 2. Explicit least-privilege table grants (required when default public schema privileges are revoked)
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

-- Notify PostgREST to reload schema cache
notify pgrst, 'reload schema';
