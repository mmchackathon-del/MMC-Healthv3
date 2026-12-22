-- =============================================================================
-- SwasthyaSetu — Migration 0009: Google OAuth Profile Metadata Support
-- =============================================================================
-- Safely updates public.handle_new_user() so new Google OAuth sign-ins receive
-- their verified Google display name and HTTPS avatar URL while strictly
-- preserving least-privilege defaults:
--   * New Google users ALWAYS receive the safe default 'patient' role
--     (requested_role is absent for OAuth sign-ins).
--   * 'admin' can NEVER be self-assigned or granted by email matching.
--   * Existing users keep all existing roles and profile data untouched.
-- =============================================================================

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
  raw_avatar text;
  safe_avatar text;
begin
  requested_role := lower(coalesce(new.raw_user_meta_data->>'requested_role', 'patient'));
  -- Admin can NEVER be self-assigned or granted via OAuth metadata/email matching
  if requested_role = 'doctor' then
    safe_role := 'doctor';
  else
    safe_role := 'patient';
  end if;

  safe_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(new.email, '@', 1)
  );
  safe_name := left(safe_name, 100);
  if char_length(safe_name) < 2 then
    safe_name := 'User';
  end if;

  safe_lang := case when (new.raw_user_meta_data->>'preferred_language') = 'ne' then 'ne' else 'en' end;

  raw_avatar := nullif(trim(coalesce(
    new.raw_user_meta_data->>'avatar_url',
    new.raw_user_meta_data->>'picture',
    ''
  )), '');
  if raw_avatar is not null and raw_avatar ~* '^https://' then
    safe_avatar := left(raw_avatar, 512);
  else
    safe_avatar := null;
  end if;

  insert into public.profiles (id, email, display_name, preferred_language, avatar_url)
  values (new.id, new.email, safe_name, safe_lang, safe_avatar)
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
