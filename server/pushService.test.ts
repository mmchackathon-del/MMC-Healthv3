import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPrivacySafeServerPushPayload,
  isHhMmDueWithinWindow,
  validatePushSubscriptionInput,
} from './pushService.ts';

test('validatePushSubscriptionInput enforces HTTPS endpoints and required crypto keys', () => {
  const badHttp = validatePushSubscriptionInput({
    endpoint: 'http://push.example.com/sub',
    keys: { p256dh: 'A'.repeat(40), auth: 'B'.repeat(16) },
  });
  assert.equal(badHttp.ok, false);

  const badLocal = validatePushSubscriptionInput({
    endpoint: 'https://localhost:8443/sub',
    keys: { p256dh: 'A'.repeat(40), auth: 'B'.repeat(16) },
  });
  assert.equal(badLocal.ok, false);

  const valid = validatePushSubscriptionInput({
    endpoint: 'https://fcm.googleapis.com/fcm/send/sample-endpoint-id',
    keys: { p256dh: 'B'.repeat(65), auth: 'A'.repeat(22) },
    userAgent: 'Chromium/130',
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.data?.endpoint, 'https://fcm.googleapis.com/fcm/send/sample-endpoint-id');
});

test('isHhMmDueWithinWindow respects scheduled lookback and lookahead windows', () => {
  assert.equal(isHhMmDueWithinWindow('08:00', '08:05'), true);
  assert.equal(isHhMmDueWithinWindow('08:00', '08:15'), true);
  assert.equal(isHhMmDueWithinWindow('08:00', '07:56'), true);
  assert.equal(isHhMmDueWithinWindow('08:00', '08:25'), false);
  assert.equal(isHhMmDueWithinWindow('08:00', '07:45'), false);
});

test('buildPrivacySafeServerPushPayload redacts medicine names by default', () => {
  const redacted = buildPrivacySafeServerPushPayload({
    category: 'medication',
    scheduledTime: '08:00',
    medicineName: 'Metformin 500mg',
    hideSensitiveDetails: true,
    dedupeKey: 'med-1',
  });
  assert.equal(redacted.body.includes('Metformin'), false);
  assert.equal(redacted.url, '/medicines');

  const revealed = buildPrivacySafeServerPushPayload({
    category: 'medication',
    scheduledTime: '08:00',
    medicineName: 'Metformin 500mg',
    hideSensitiveDetails: false,
    dedupeKey: 'med-1',
  });
  assert.equal(revealed.body.includes('Metformin 500mg'), true);
});
