import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { getTurnEnvConfig } from './env.ts';
import { buildTurnCredentialsPayload } from './turnService.ts';

test('buildTurnCredentialsPayload returns stun_only notice when TURN is unset', () => {
  const res = buildTurnCredentialsPayload('user-123', getTurnEnvConfig({}));
  assert.equal(res.configured, false);
  assert.equal(res.mode, 'stun_only');
  assert.equal(res.ttlSeconds, 0);
  assert.ok(res.notice?.includes('TURN'));
});

test('buildTurnCredentialsPayload generates deterministic HMAC-SHA1 ephemeral credentials', () => {
  const cfg = getTurnEnvConfig({
    TURN_URLS: 'turns:relay.example.org:5349?transport=tcp',
    TURN_SHARED_SECRET: 'coturn-secret-key',
    TURN_TTL_SECONDS: '900',
  });
  const now = 1_700_000_000;
  const res = buildTurnCredentialsPayload('patient-abc', cfg, now);
  assert.equal(res.configured, true);
  assert.equal(res.mode, 'ephemeral_hmac');
  assert.equal(res.ttlSeconds, 900);
  const turnServer = res.iceServers[1];
  assert.equal(turnServer.username, '1700000900:patient-abc');
  const expectedDigest = crypto
    .createHmac('sha1', 'coturn-secret-key')
    .update('1700000900:patient-abc')
    .digest('base64');
  assert.equal(turnServer.credential, expectedDigest);
});

test('buildTurnCredentialsPayload falls back to static_env when shared secret is absent', () => {
  const cfg = getTurnEnvConfig({
    TURN_URLS: 'turn:relay.example.org:3478',
    TURN_USERNAME: 'turnuser',
    TURN_PASSWORD: 'turnpassword',
  });
  const res = buildTurnCredentialsPayload('doctor-1', cfg);
  assert.equal(res.configured, true);
  assert.equal(res.mode, 'static_env');
  assert.equal(res.iceServers[1]?.username, 'turnuser');
  assert.equal(res.iceServers[1]?.credential, 'turnpassword');
});
