import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAdminIntegrationsStatus } from './integrationsService.ts';

test('buildAdminIntegrationsStatus accurately reports pending migrations vs applied relations', async () => {
  const mockPendingClient = {
    from(table: string) {
      return {
        async select() {
          if (table === 'profiles') return { error: null };
          return { error: { code: '42P01', message: `relation "public.${table}" does not exist` } };
        },
      };
    },
  };

  const report = await buildAdminIntegrationsStatus(mockPendingClient);
  assert.equal(report.storageBuckets.length, 5);
  assert.equal(report.migrationChecks.length, 7);

  const smsItem = report.items.find((i) => i.id === 'sms_gateway');
  assert.equal(smsItem?.status, 'not_implemented');

  const portalItem = report.items.find((i) => i.id === 'portal_guide');
  assert.equal(portalItem?.status, 'configured');

  const smtpItem = report.items.find((i) => i.id === 'smtp_auth');
  assert.equal(smtpItem?.status, 'unverified');
});
