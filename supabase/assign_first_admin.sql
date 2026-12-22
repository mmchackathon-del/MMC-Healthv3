-- =============================================================================
-- SwasthyaSetu — Manual First Administrator Assignment
-- =============================================================================
-- PURPOSE:
--   Grants the 'admin' role to ONE existing, verified account in auth.users.
--
-- LOCATION NOTE:
--   Intentionally stored in /supabase/ (NOT /supabase/migrations/) so it is
--   never executed automatically by migration pipelines or new environments.
--
-- HOW TO USE:
--   1. Register the target account in SwasthyaSetu (or Supabase Auth).
--   2. Replace 'your-admin-email@example.com' below with that user's email.
--   3. Run this script manually in Supabase Dashboard -> SQL Editor.
--   4. Sign out and sign back in to refresh role-based navigation.
-- =============================================================================

insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role
from auth.users
where lower(email) = lower('your-admin-email@example.com')
on conflict (user_id, role) do nothing;

-- Verify the assigned role (uncomment after running if desired):
-- select u.email, ur.role, ur.created_at
-- from public.user_roles ur
-- join auth.users u on u.id = ur.user_id
-- where lower(u.email) = lower('your-admin-email@example.com');
