import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  loadAccountBundleWithClient,
  type AccountBundleClient,
  type AccountProvisionPhase,
} from './authService.ts';
import {
  getDashboardRouteForRoles,
  isDuplicateKeyError,
  isMissingRpcError,
  isPermissionDeniedError,
} from '../utils/authValidation.ts';

function makeProfile(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-1',
    email: 'patient@example.com',
    display_name: 'Sita Sharma',
    avatar_url: 'https://lh3.googleusercontent.com/a/example',
    phone: null,
    address: null,
    province: null,
    district: null,
    municipality: null,
    date_of_birth: null,
    emergency_contact_name: null,
    emergency_contact_phone: null,
    preferred_language: 'en',
    created_at: '2026-12-22T00:00:00Z',
    updated_at: '2026-12-22T00:00:00Z',
    ...overrides,
  };
}

function emptyRows() {
  return {
    profile: { data: null, error: null },
    roles: { data: [], error: null },
    doctorProfile: { data: null, error: null },
    preferences: { data: null, error: null },
    notifications: { data: null, error: null },
    onboarding: { data: null, error: null },
  };
}

test('existing Google and email accounts load immediately with zero provisioning calls and keep their roles', async () => {
  for (const existingRole of ['patient', 'doctor', 'admin'] as const) {
    let provisionCalls = 0;
    const phases: AccountProvisionPhase[] = [];

    const client: AccountBundleClient = {
      async fetchRows(userId) {
        return {
          ...emptyRows(),
          profile: { data: makeProfile({ id: userId }), error: null },
          roles: { data: [{ role: existingRole }], error: null },
        };
      },
      async ensureOwnProfile() {
        provisionCalls += 1;
        return { error: null };
      },
    };

    const res = await loadAccountBundleWithClient('existing-user', client, {
      onPhase: (p) => phases.push(p),
    });

    assert.equal(res.ok, true);
    assert.equal(provisionCalls, 0);
    assert.deepEqual(res.data?.roles, [existingRole]);
    assert.deepEqual(phases, ['loading_account', 'loading_dashboard']);
  }
});

test('brand-new Google account triggers ensure_own_profile, gets patient role, and routes to /dashboard', async () => {
  let profileCreated = false;
  let fetchCalls = 0;
  let provisionCalls = 0;
  const phases: AccountProvisionPhase[] = [];

  const client: AccountBundleClient = {
    async fetchRows(userId) {
      fetchCalls += 1;
      if (!profileCreated) return emptyRows();
      return {
        ...emptyRows(),
        profile: { data: makeProfile({ id: userId, email: 'newgoogle@gmail.com' }), error: null },
        roles: { data: [{ role: 'patient' }], error: null },
      };
    },
    async ensureOwnProfile() {
      provisionCalls += 1;
      profileCreated = true;
      return { error: null };
    },
  };

  const first = await loadAccountBundleWithClient('new-google-1', client, {
    onPhase: (p) => phases.push(p),
  });

  assert.equal(first.ok, true);
  assert.equal(fetchCalls, 2);
  assert.equal(provisionCalls, 1);
  assert.deepEqual(first.data?.roles, ['patient']);
  assert.equal(getDashboardRouteForRoles(first.data!.roles), '/dashboard');
  assert.deepEqual(phases, ['loading_account', 'creating_profile', 'loading_dashboard']);

  // Repeated login reuses existing profile without provisioning again
  const repeat = await loadAccountBundleWithClient('new-google-1', client);
  assert.equal(repeat.ok, true);
  assert.equal(provisionCalls, 1);
});

test('concurrent first-login attempts coalesce provisioning RPC and handle duplicate-key races safely', async () => {
  let provisionCalls = 0;
  let created = false;

  const client: AccountBundleClient = {
    async fetchRows(userId) {
      if (!created) return emptyRows();
      return {
        ...emptyRows(),
        profile: { data: makeProfile({ id: userId }), error: null },
        roles: { data: [{ role: 'patient' }], error: null },
      };
    },
    async ensureOwnProfile() {
      provisionCalls += 1;
      await new Promise((r) => setTimeout(r, 25));
      created = true;
      // Simulate a benign duplicate-key race from the trigger firing at the same instant
      return { error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
    },
  };

  const [a, b] = await Promise.all([
    loadAccountBundleWithClient('race-user', client),
    loadAccountBundleWithClient('race-user', client),
  ]);

  assert.equal(provisionCalls, 1);
  assert.equal(a.ok, true);
  assert.equal(b.ok, true);
  assert.deepEqual(a.data?.roles, ['patient']);
  assert.deepEqual(b.data?.roles, ['patient']);
});

test('missing RPC, permission denied, and suspended accounts return explicit recoverable errors without faking roles', async () => {
  // Missing migration 0013 RPC
  const missingRpcClient: AccountBundleClient = {
    async fetchRows() {
      return emptyRows();
    },
    async ensureOwnProfile() {
      return { error: { code: 'PGRST202', message: 'Could not find the function public.ensure_own_profile' } };
    },
  };
  const missingRpcRes = await loadAccountBundleWithClient('u-rpc', missingRpcClient);
  assert.equal(missingRpcRes.ok, false);
  assert.equal(missingRpcRes.code, 'missing_profile');
  assert.match(missingRpcRes.error ?? '', /0013_fix_google_oauth_profile_provisioning\.sql/);

  // Permission denied on profiles SELECT
  const deniedClient: AccountBundleClient = {
    async fetchRows() {
      return {
        ...emptyRows(),
        profile: { data: null, error: { code: '42501', message: 'permission denied for table profiles' } },
      };
    },
    async ensureOwnProfile() {
      return { error: null };
    },
  };
  const deniedRes = await loadAccountBundleWithClient('u-denied', deniedClient);
  assert.equal(deniedRes.ok, false);
  assert.match(deniedRes.error ?? '', /0011/);

  // Suspended profile with no roles must NOT auto-provision a role
  let suspendedProvisionCalls = 0;
  const suspendedClient: AccountBundleClient = {
    async fetchRows(userId) {
      return {
        ...emptyRows(),
        profile: { data: makeProfile({ id: userId, account_status: 'suspended' }), error: null },
        roles: { data: [], error: null },
      };
    },
    async ensureOwnProfile() {
      suspendedProvisionCalls += 1;
      return { error: null };
    },
  };
  const suspendedRes = await loadAccountBundleWithClient('u-susp', suspendedClient);
  assert.equal(suspendedRes.ok, false);
  assert.equal(suspendedRes.code, 'missing_role');
  assert.equal(suspendedProvisionCalls, 0);
  assert.match(suspendedRes.error ?? '', /suspended/i);
});

test('error detection helpers classify RPC, duplicate-key, and permission errors accurately', () => {
  assert.equal(isMissingRpcError({ code: 'PGRST202', message: '' }), true);
  assert.equal(isMissingRpcError({ code: '42883', message: 'function public.foo() does not exist' }), true);
  assert.equal(isMissingRpcError({ code: '23505', message: '' }), false);
  assert.equal(isDuplicateKeyError({ code: '23505', message: '' }), true);
  assert.equal(isPermissionDeniedError({ code: '42501', message: '' }), true);
  assert.equal(isPermissionDeniedError({ code: '22P02', message: '' }), false);
});

test('migration 0013 enforces strict security invariants, re-attaches trigger, and stays forward-only', () => {
  const sql = readFileSync(
    new URL('../../supabase/migrations/0013_fix_google_oauth_profile_provisioning.sql', import.meta.url),
    'utf8'
  ).toLowerCase();

  assert.match(sql, /create trigger on_auth_user_created/);
  assert.match(sql, /after insert on auth\.users/);
  assert.match(sql, /v_provider = 'email' and v_requested_role = 'doctor'/);
  assert.match(sql, /create or replace function public\.ensure_own_profile\(\)/);
  assert.match(sql, /pg_advisory_xact_lock/);
  assert.match(sql, /revoke all on function public\.ensure_own_profile\(\) from public, anon;/);
  assert.match(sql, /grant execute on function public\.ensure_own_profile\(\) to authenticated;/);
  assert.match(sql, /alter table public\.profiles enable row level security;/);
  assert.match(sql, /alter table public\.user_roles enable row level security;/);
  assert.match(sql, /notify pgrst, 'reload schema';/);

  // Must NEVER perform destructive database actions or weaken security
  assert.equal(/drop table/.test(sql), false);
  assert.equal(/truncate /.test(sql), false);
  assert.equal(/delete from /.test(sql), false);
  assert.equal(/disable row level security/.test(sql), false);
});
