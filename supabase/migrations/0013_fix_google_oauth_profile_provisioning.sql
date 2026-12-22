-- =============================================================================
-- SwasthyaSetu — Migration 0013: Reliable Google OAuth First-Login Provisioning
-- =============================================================================
-- Forward-only, idempotent migration (never resets DB, never deletes records,
-- never weakens RLS, and preserves all existing profiles and roles).
--
-- Fixes:
--   "No profile record was found for this authenticated account. Confirm
--    migration 0001 and 0009 are applied or ask an administrator to review
--    your account."
--
-- Root causes addressed:
--   1. Migration 0009 replaced public.handle_new_user() without ensuring the
--      on_auth_user_created trigger on auth.users actually exists.
--   2. Users created in auth.users before/without the trigger had no row in
--      public.profiles (and/or public.user_roles) and no trusted self-healing
--      RPC existed (clients rightly have NO INSERT grant on profiles/user_roles).
--   3. Hardens handle_new_user() so OAuth providers (including Google) ALWAYS
--      receive the default 'patient' role and can NEVER self-assign 'doctor'
--      or 'admin' from user metadata.
--   4. Adds a zero-parameter SECURITY DEFINER RPC public.ensure_own_profile()
--      that reads auth.uid() and auth.users server-side, serializes concurrent
--      first-login calls with a transaction advisory lock, preserves existing
--      profiles/roles untouched, and skips role creation for suspended accounts.
--   5. Backfills ONLY existing auth.users rows missing a profile or role row
--      (with default 'patient' role only).
-- =============================================================================

-- 1. Hardened trigger function (keeps existing email/password signup compatible)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_provider text;
  v_requested_role text;
  v_safe_role public.app_role;
  v_safe_email text;
  v_safe_name text;
  v_safe_lang text;
  v_raw_avatar text;
  v_safe_avatar text;
begin
  v_provider := lower(coalesce(new.raw_app_meta_data->>'provider', 'email'));
  v_requested_role := lower(coalesce(new.raw_user_meta_data->>'requested_role', 'patient'));

  -- Security rule:
  --   * 'admin' can NEVER be self-assigned by any provider or metadata.
  --   * OAuth providers (Google, etc.) ALWAYS receive the safe default 'patient' role.
  --     Doctor privileges are granted solely via the admin-approved doctor_applications workflow.
  --   * Existing email/password registration flow remains compatible with 'doctor' (pending verification).
  if v_provider = 'email' and v_requested_role = 'doctor' then
    v_safe_role := 'doctor'::public.app_role;
  else
    v_safe_role := 'patient'::public.app_role;
  end if;

  v_safe_email := coalesce(
    nullif(trim(coalesce(new.email, '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data->>'email', '')), ''),
    ''
  );

  v_safe_name := coalesce(
    nullif(trim(coalesce(new.raw_user_meta_data->>'display_name', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data->>'name', '')), ''),
    nullif(trim(split_part(v_safe_email, '@', 1)), ''),
    'User'
  );
  v_safe_name := trim(left(v_safe_name, 100));
  if char_length(v_safe_name) < 2 then
    v_safe_name := 'User';
  end if;

  v_safe_lang := case
    when (new.raw_user_meta_data->>'preferred_language') = 'ne' then 'ne'
    else 'en'
  end;

  v_raw_avatar := nullif(trim(coalesce(
    new.raw_user_meta_data->>'avatar_url',
    new.raw_user_meta_data->>'picture',
    ''
  )), '');
  if v_raw_avatar is not null and v_raw_avatar ~* '^https://' then
    v_safe_avatar := left(v_raw_avatar, 512);
  else
    v_safe_avatar := null;
  end if;

  insert into public.profiles (id, email, display_name, preferred_language, avatar_url)
  values (new.id, v_safe_email, v_safe_name, v_safe_lang, v_safe_avatar)
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, v_safe_role)
  on conflict (user_id, role) do nothing;

  if v_safe_role = 'doctor'::public.app_role then
    insert into public.doctor_profiles (user_id, full_name, verification_status)
    values (new.id, v_safe_name, 'pending')
    on conflict (user_id) do nothing;
  end if;

  insert into public.user_preferences (user_id, preferred_language)
  values (new.id, v_safe_lang)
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

-- 2. Guarantee the trigger on auth.users is attached (0009 omitted this step)
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Trusted, zero-parameter, idempotent self-provisioning RPC for authenticated users
--    Used when an already-authenticated user (e.g. first-time Google OAuth) arrives
--    without a profile or role row yet.
create or replace function public.ensure_own_profile()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_user record;
  v_existing_profile public.profiles%rowtype;
  v_profile_found boolean := false;
  v_is_suspended boolean := false;
  v_role_count integer := 0;
  v_created_profile boolean := false;
  v_created_role boolean := false;
  v_safe_email text;
  v_safe_name text;
  v_safe_lang text;
  v_raw_avatar text;
  v_safe_avatar text;
begin
  if v_uid is null then
    raise exception 'Authentication required to provision your profile.';
  end if;

  -- Serialize concurrent first-login requests for the same user safely
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));

  select id, email, raw_user_meta_data
    into v_user
  from auth.users
  where id = v_uid;

  if not found then
    raise exception 'Authenticated user record was not found.';
  end if;

  v_safe_email := coalesce(
    nullif(trim(coalesce(v_user.email, '')), ''),
    nullif(trim(coalesce(v_user.raw_user_meta_data->>'email', '')), ''),
    ''
  );

  v_safe_name := coalesce(
    nullif(trim(coalesce(v_user.raw_user_meta_data->>'display_name', '')), ''),
    nullif(trim(coalesce(v_user.raw_user_meta_data->>'full_name', '')), ''),
    nullif(trim(coalesce(v_user.raw_user_meta_data->>'name', '')), ''),
    nullif(trim(split_part(v_safe_email, '@', 1)), ''),
    'User'
  );
  v_safe_name := trim(left(v_safe_name, 100));
  if char_length(v_safe_name) < 2 then
    v_safe_name := 'User';
  end if;

  v_safe_lang := case
    when (v_user.raw_user_meta_data->>'preferred_language') = 'ne' then 'ne'
    else 'en'
  end;

  v_raw_avatar := nullif(trim(coalesce(
    v_user.raw_user_meta_data->>'avatar_url',
    v_user.raw_user_meta_data->>'picture',
    ''
  )), '');
  if v_raw_avatar is not null and v_raw_avatar ~* '^https://' then
    v_safe_avatar := left(v_raw_avatar, 512);
  else
    v_safe_avatar := null;
  end if;

  select * into v_existing_profile
  from public.profiles
  where id = v_uid;

  v_profile_found := found;

  if not v_profile_found then
    insert into public.profiles (id, email, display_name, preferred_language, avatar_url)
    values (v_uid, v_safe_email, v_safe_name, v_safe_lang, v_safe_avatar)
    on conflict (id) do nothing;

    v_created_profile := true;
  else
    -- Check suspension safely even if migration 0007 has not been applied
    v_is_suspended := coalesce(to_jsonb(v_existing_profile)->>'account_status', 'active') = 'suspended';
  end if;

  -- Strictly NEVER assign 'doctor' or 'admin' here, and NEVER touch existing roles
  select count(*)::integer into v_role_count
  from public.user_roles
  where user_id = v_uid;

  if v_role_count = 0 and not v_is_suspended then
    insert into public.user_roles (user_id, role)
    values (v_uid, 'patient'::public.app_role)
    on conflict (user_id, role) do nothing;

    v_created_role := true;
  end if;

  -- Ensure supporting preference/onboarding rows exist without overwriting existing values
  insert into public.user_preferences (user_id, preferred_language)
  values (v_uid, v_safe_lang)
  on conflict (user_id) do nothing;

  insert into public.user_notification_preferences (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  insert into public.onboarding_status (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  select count(*)::integer into v_role_count
  from public.user_roles
  where user_id = v_uid;

  return jsonb_build_object(
    'provisioned', v_created_profile or v_created_role,
    'created_profile', v_created_profile,
    'created_role', v_created_role,
    'role_count', v_role_count
  );
end;
$$;

revoke all on function public.ensure_own_profile() from public, anon;
grant execute on function public.ensure_own_profile() to authenticated;

-- 4. One-time safe backfill for any existing auth.users rows missing profiles/roles
--    Preserves every existing profile row and every existing role untouched.
insert into public.profiles (id, email, display_name, preferred_language, avatar_url)
select
  u.id,
  coalesce(
    nullif(trim(coalesce(u.email, '')), ''),
    nullif(trim(coalesce(u.raw_user_meta_data->>'email', '')), ''),
    ''
  ),
  case
    when char_length(trim(left(coalesce(
      nullif(trim(coalesce(u.raw_user_meta_data->>'display_name', '')), ''),
      nullif(trim(coalesce(u.raw_user_meta_data->>'full_name', '')), ''),
      nullif(trim(coalesce(u.raw_user_meta_data->>'name', '')), ''),
      nullif(trim(split_part(coalesce(u.email, ''), '@', 1)), ''),
      'User'
    ), 100))) < 2 then 'User'
    else trim(left(coalesce(
      nullif(trim(coalesce(u.raw_user_meta_data->>'display_name', '')), ''),
      nullif(trim(coalesce(u.raw_user_meta_data->>'full_name', '')), ''),
      nullif(trim(coalesce(u.raw_user_meta_data->>'name', '')), ''),
      nullif(trim(split_part(coalesce(u.email, ''), '@', 1)), ''),
      'User'
    ), 100))
  end,
  case when (u.raw_user_meta_data->>'preferred_language') = 'ne' then 'ne' else 'en' end,
  case
    when nullif(trim(coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture', '')), '') ~* '^https://'
      then left(trim(coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture', '')), 512)
    else null
  end
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
on conflict (id) do nothing;

insert into public.user_roles (user_id, role)
select u.id, 'patient'::public.app_role
from auth.users u
left join public.profiles p on p.id = u.id
where not exists (
  select 1 from public.user_roles ur where ur.user_id = u.id
)
and coalesce(to_jsonb(p)->>'account_status', 'active') <> 'suspended'
on conflict (user_id, role) do nothing;

insert into public.user_preferences (user_id, preferred_language)
select u.id, case when (u.raw_user_meta_data->>'preferred_language') = 'ne' then 'ne' else 'en' end
from auth.users u
left join public.user_preferences up on up.user_id = u.id
where up.user_id is null
on conflict (user_id) do nothing;

insert into public.user_notification_preferences (user_id)
select u.id
from auth.users u
left join public.user_notification_preferences np on np.user_id = u.id
where np.user_id is null
on conflict (user_id) do nothing;

insert into public.onboarding_status (user_id)
select u.id
from auth.users u
left join public.onboarding_status os on os.user_id = u.id
where os.user_id is null
on conflict (user_id) do nothing;

-- 5. Confirm RLS remains strictly enabled on every auth/profile table
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.doctor_profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_notification_preferences enable row level security;
alter table public.onboarding_status enable row level security;

-- 6. Reload PostgREST schema cache so the new RPC is immediately callable
notify pgrst, 'reload schema';
