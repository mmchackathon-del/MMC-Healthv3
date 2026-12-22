import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPrivacySafeCallNotification,
  canTransitionCallStatus,
  countUnreadMessages,
  filterConversations,
  formatCallDuration,
  getIceConnectionQuality,
  mergeMessagesIdempotently,
  normalizeTurnCredentialsResponse,
  validateChatAttachment,
  validateChatMessageBody,
  validateVoiceFile,
} from './chatUtils';
import type { ChatMessageRecord, ConversationRecord } from '../types/database';

function makeMsg(overrides: Partial<ChatMessageRecord> = {}): ChatMessageRecord {
  return {
    id: 'msg-1',
    conversation_id: 'conv-1',
    sender_id: 'user-a',
    message_type: 'text',
    body: 'Hello',
    attachment_path: null,
    attachment_name: null,
    attachment_mime: null,
    attachment_size_bytes: null,
    voice_duration_seconds: null,
    delivery_status: 'sent',
    read_at: null,
    client_temp_id: null,
    created_at: '2026-12-22T10:00:00Z',
    ...overrides,
  };
}

test('validateChatMessageBody trims control chars and blocks empty or oversized input', () => {
  assert.equal(validateChatMessageBody('   ').valid, false);
  assert.equal(validateChatMessageBody('a'.repeat(4001)).valid, false);
  const ok = validateChatMessageBody('  Hello\u0000 doctor  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.sanitized, 'Hello doctor');
});

test('validateChatAttachment allows safe docs/images and rejects SVG/HTML/oversized files', () => {
  assert.equal(validateChatAttachment({ name: 'report.pdf', type: 'application/pdf', size: 1000 }).valid, true);
  assert.equal(validateChatAttachment({ name: 'scan.png', type: 'image/png', size: 5000 }).valid, true);
  assert.equal(validateChatAttachment({ name: 'xss.svg', type: 'image/svg+xml', size: 500 }).valid, false);
  assert.equal(validateChatAttachment({ name: 'page.html', type: 'text/html', size: 500 }).valid, false);
  assert.equal(validateChatAttachment({ name: 'huge.pdf', type: 'application/pdf', size: 16 * 1024 * 1024 }).valid, false);
  assert.equal(validateChatAttachment({ name: 'empty.pdf', type: 'application/pdf', size: 0 }).valid, false);
});

test('validateVoiceFile enforces audio MIME types, 10MB limit, and 5min max duration', () => {
  assert.equal(validateVoiceFile({ name: 'v.webm', type: 'audio/webm;codecs=opus', size: 5000, durationSeconds: 12 }).valid, true);
  assert.equal(validateVoiceFile({ name: 'v.mp3', type: 'audio/mpeg', size: 5000, durationSeconds: 300 }).valid, true);
  assert.equal(validateVoiceFile({ name: 'bad.exe', type: 'application/octet-stream', size: 5000, durationSeconds: 5 }).valid, false);
  assert.equal(validateVoiceFile({ name: 'long.webm', type: 'audio/webm', size: 5000, durationSeconds: 301 }).valid, false);
  assert.equal(validateVoiceFile({ name: 'big.webm', type: 'audio/webm', size: 11 * 1024 * 1024, durationSeconds: 50 }).valid, false);
});

test('mergeMessagesIdempotently deduplicates by id and client_temp_id and sorts ascending', () => {
  const existing = [
    makeMsg({ id: 'tmp-1', client_temp_id: 'c1', created_at: '2026-12-22T10:02:00Z', body: 'second' }),
    makeMsg({ id: 'm0', created_at: '2026-12-22T10:01:00Z', body: 'first' }),
  ];
  const incoming = [
    makeMsg({ id: 'm-real', client_temp_id: 'c1', created_at: '2026-12-22T10:02:00Z', body: 'second', delivery_status: 'delivered' }),
    makeMsg({ id: 'm0', created_at: '2026-12-22T10:01:00Z', body: 'first', delivery_status: 'read' }),
  ];
  const merged = mergeMessagesIdempotently(existing, incoming);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'm0');
  assert.equal(merged[0].delivery_status, 'read');
  assert.equal(merged[1].id, 'm-real');
  assert.equal(merged[1].delivery_status, 'delivered');
});

test('filterConversations and countUnreadMessages work accurately', () => {
  const convs: ConversationRecord[] = [
    {
      id: 'c1',
      conversation_type: 'appointment',
      patient_id: 'p1',
      doctor_id: 'd1',
      appointment_id: 'a1',
      last_message_at: '2026-12-22T10:00:00Z',
      last_message_preview: 'New message',
      created_at: '2026-12-22T09:00:00Z',
      updated_at: '2026-12-22T10:00:00Z',
      peer_name: 'Dr. Sharma',
    },
    {
      id: 'c2',
      conversation_type: 'direct_patient_doctor',
      patient_id: 'p1',
      doctor_id: 'd2',
      appointment_id: null,
      last_message_at: null,
      last_message_preview: null,
      created_at: '2026-12-22T08:00:00Z',
      updated_at: '2026-12-22T08:00:00Z',
      peer_name: 'Dr. Gurung',
    },
  ];
  assert.equal(filterConversations(convs, 'sharma').length, 1);
  assert.equal(filterConversations(convs, '').length, 2);

  const msgs = [
    makeMsg({ id: '1', sender_id: 'd1', created_at: '2026-12-22T10:00:00Z', delivery_status: 'sent' }),
    makeMsg({ id: '2', sender_id: 'p1', created_at: '2026-12-22T10:01:00Z', delivery_status: 'sent' }),
    makeMsg({ id: '3', sender_id: 'd1', created_at: '2026-12-22T10:02:00Z', message_type: 'call_event' }),
    makeMsg({ id: '4', sender_id: 'd1', created_at: '2026-12-22T10:05:00Z', delivery_status: 'delivered' }),
  ];
  assert.equal(countUnreadMessages(msgs, 'p1', '2026-12-22T10:01:00Z'), 1);
});

test('call lifecycle transitions, duration formatting, and ICE quality mapping work properly', () => {
  assert.equal(canTransitionCallStatus('ringing', 'accepted'), true);
  assert.equal(canTransitionCallStatus('ringing', 'declined'), true);
  assert.equal(canTransitionCallStatus('accepted', 'connected'), true);
  assert.equal(canTransitionCallStatus('ended', 'connected'), false);
  assert.equal(formatCallDuration(65), '01:05');
  assert.equal(formatCallDuration(3661), '01:01:01');
  assert.equal(getIceConnectionQuality('connected', 120), 'good');
  assert.equal(getIceConnectionQuality('connected', 300), 'fair');
  assert.equal(getIceConnectionQuality('connected', 700), 'poor');
  assert.equal(getIceConnectionQuality('disconnected'), 'reconnecting');
});

test('privacy-safe call notifications and TURN credential normalization protect sensitive data', () => {
  const notice = buildPrivacySafeCallNotification({
    callType: 'video',
    event: 'incoming',
    callSessionId: 'sess-123',
  });
  assert.equal(notice.url, '/messages');
  assert.equal(notice.title, 'Incoming SwasthyaSetu video call');
  assert.ok(!notice.body.toLowerCase().includes('diagnosis'));

  const unconfigured = normalizeTurnCredentialsResponse(null);
  assert.equal(unconfigured.configured, false);
  assert.equal(unconfigured.mode, 'stun_only');
  assert.ok(unconfigured.iceServers.length >= 1);

  const configured = normalizeTurnCredentialsResponse({
    configured: true,
    mode: 'ephemeral_hmac',
    ttlSeconds: 900,
    iceServers: [{ urls: 'turn:relay.example.org:3478', username: 'u', credential: 'c' }],
  });
  assert.equal(configured.configured, true);
  assert.equal(configured.mode, 'ephemeral_hmac');
});
