import type {
  CallStatus,
  CallType,
  ChatMessageRecord,
  ConnectionQuality,
  ConversationRecord,
  IceServerConfig,
  TurnCredentialsResponse,
} from '../types/database';

export const ALLOWED_CHAT_DOC_MIMES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_VOICE_MIMES = [
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
] as const;

export const MAX_CHAT_DOC_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_VOICE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VOICE_SECONDS = 300; // 5 minutes
export const MAX_CHAT_MESSAGE_LENGTH = 4000;

export function validateChatMessageBody(raw: string): {
  valid: boolean;
  sanitized: string;
  error?: string;
} {
  const sanitized = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (!sanitized) {
    return { valid: false, sanitized: '', error: 'Message cannot be empty.' };
  }
  if (sanitized.length > MAX_CHAT_MESSAGE_LENGTH) {
    return {
      valid: false,
      sanitized: sanitized.slice(0, MAX_CHAT_MESSAGE_LENGTH),
      error: `Message must be ${MAX_CHAT_MESSAGE_LENGTH} characters or fewer.`,
    };
  }
  return { valid: true, sanitized };
}

export function validateChatAttachment(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string } {
  const normalizedMime = file.type.split(';')[0].trim().toLowerCase();
  if (
    !ALLOWED_CHAT_DOC_MIMES.includes(normalizedMime as (typeof ALLOWED_CHAT_DOC_MIMES)[number])
  ) {
    return {
      valid: false,
      error: 'Only PDF, JPEG, PNG, and WebP files are allowed in chat attachments.',
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Selected file is empty.' };
  }
  if (file.size > MAX_CHAT_DOC_BYTES) {
    return { valid: false, error: 'Attachment must be 15 MB or smaller.' };
  }
  return { valid: true };
}

export function validateVoiceFile(file: {
  name: string;
  type: string;
  size: number;
  durationSeconds?: number;
}): { valid: boolean; error?: string } {
  const normalizedMime = file.type.split(';')[0].trim().toLowerCase();
  if (!ALLOWED_VOICE_MIMES.includes(normalizedMime as (typeof ALLOWED_VOICE_MIMES)[number])) {
    return {
      valid: false,
      error: 'Unsupported audio format. Please use WebM, OGG, MP4, MP3, or WAV audio.',
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Recorded voice message is empty.' };
  }
  if (file.size > MAX_VOICE_BYTES) {
    return { valid: false, error: 'Voice message must be 10 MB or smaller.' };
  }
  if (
    typeof file.durationSeconds === 'number' &&
    (file.durationSeconds < 0 || file.durationSeconds > MAX_VOICE_SECONDS)
  ) {
    return {
      valid: false,
      error: `Voice message must be ${MAX_VOICE_SECONDS / 60} minutes or shorter.`,
    };
  }
  return { valid: true };
}

export function formatCallDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function formatVoiceDuration(totalSeconds: number | null | undefined): string {
  return formatCallDuration(totalSeconds ?? 0);
}

/**
 * Merges incoming realtime/RPC messages into the existing list idempotently
 * by `id` or `client_temp_id`, sorted chronologically ascending.
 */
export function mergeMessagesIdempotently(
  existing: ChatMessageRecord[],
  incoming: ChatMessageRecord[]
): ChatMessageRecord[] {
  const byId = new Map<string, ChatMessageRecord>();
  const tempToId = new Map<string, string>();

  const upsert = (msg: ChatMessageRecord) => {
    if (msg.client_temp_id && tempToId.has(msg.client_temp_id)) {
      const oldId = tempToId.get(msg.client_temp_id)!;
      if (oldId !== msg.id) {
        byId.delete(oldId);
      }
    }
    byId.set(msg.id, msg);
    if (msg.client_temp_id) {
      tempToId.set(msg.client_temp_id, msg.id);
    }
  };

  for (const m of existing) upsert(m);
  for (const m of incoming) upsert(m);

  return Array.from(byId.values()).sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export function filterConversations(
  conversations: ConversationRecord[],
  query: string
): ConversationRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return conversations;
  return conversations.filter((conv) => {
    const hay = `${conv.peer_name ?? ''} ${conv.last_message_preview ?? ''} ${conv.conversation_type}`.toLowerCase();
    return hay.includes(q);
  });
}

export function countUnreadMessages(
  messages: ChatMessageRecord[],
  currentUserId: string,
  lastReadAt: string | null | undefined
): number {
  const readMs = lastReadAt ? Date.parse(lastReadAt) : 0;
  return messages.filter((m) => {
    if (m.sender_id === currentUserId) return false;
    if (m.message_type === 'call_event') return false;
    if (m.delivery_status === 'read') return false;
    const msgMs = Date.parse(m.created_at);
    return Number.isNaN(readMs) ? true : msgMs > readMs;
  }).length;
}

const VALID_CALL_TRANSITIONS: Record<CallStatus, CallStatus[]> = {
  ringing: ['accepted', 'declined', 'missed', 'ended', 'failed'],
  accepted: ['connected', 'ended', 'failed'],
  connected: ['ended', 'failed'],
  declined: [],
  missed: [],
  ended: [],
  failed: [],
};

export function canTransitionCallStatus(from: CallStatus, to: CallStatus): boolean {
  return VALID_CALL_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getIceConnectionQuality(
  iceState: string | null | undefined,
  rttMs?: number | null
): ConnectionQuality {
  if (iceState === 'disconnected' || iceState === 'checking') {
    return 'reconnecting';
  }
  if (iceState === 'failed' || iceState === 'closed') {
    return 'poor';
  }
  if (iceState === 'connected' || iceState === 'completed') {
    if (typeof rttMs === 'number' && Number.isFinite(rttMs)) {
      if (rttMs <= 180) return 'good';
      if (rttMs <= 450) return 'fair';
      return 'poor';
    }
    return 'good';
  }
  return 'unknown';
}

export function buildPrivacySafeCallNotification(params: {
  callType: CallType;
  event: 'incoming' | 'missed' | 'accepted' | 'declined' | 'ended';
  callSessionId: string;
}): { title: string; body: string; tag: string; url: string } {
  const kind = params.callType === 'video' ? 'video' : 'audio';
  const titles: Record<typeof params.event, string> = {
    incoming: `Incoming SwasthyaSetu ${kind} call`,
    missed: `Missed SwasthyaSetu ${kind} call`,
    accepted: `SwasthyaSetu ${kind} call accepted`,
    declined: `SwasthyaSetu ${kind} call declined`,
    ended: `SwasthyaSetu ${kind} call ended`,
  };
  const bodies: Record<typeof params.event, string> = {
    incoming: 'Open SwasthyaSetu to answer or decline privately.',
    missed: 'Open Messages to review your call history.',
    accepted: 'Your consultation call is connecting.',
    declined: 'Open Messages to send a message or try again later.',
    ended: 'Open Messages to view consultation history.',
  };
  return {
    title: titles[params.event],
    body: bodies[params.event],
    tag: `careconnect-call-${params.callSessionId}`,
    url: '/messages',
  };
}

export function buildDefaultStunIceServers(): IceServerConfig[] {
  return [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
}

export function normalizeTurnCredentialsResponse(raw: unknown): TurnCredentialsResponse {
  if (!raw || typeof raw !== 'object') {
    return {
      configured: false,
      mode: 'stun_only',
      ttlSeconds: 0,
      iceServers: buildDefaultStunIceServers(),
      notice: 'TURN relay server is not configured. Calls may fail on restrictive networks.',
    };
  }
  const obj = raw as Partial<TurnCredentialsResponse>;
  const iceServers = Array.isArray(obj.iceServers) && obj.iceServers.length > 0
    ? obj.iceServers
    : buildDefaultStunIceServers();
  return {
    configured: Boolean(obj.configured),
    mode:
      obj.mode === 'ephemeral_hmac' || obj.mode === 'static_env' ? obj.mode : 'stun_only',
    ttlSeconds: typeof obj.ttlSeconds === 'number' ? obj.ttlSeconds : 0,
    iceServers,
    notice: typeof obj.notice === 'string' ? obj.notice : undefined,
  };
}

export function detectMediaCapabilities(): {
  hasWebRTC: boolean;
  hasGetUserMedia: boolean;
  hasMediaRecorder: boolean;
  hasSetSinkId: boolean;
} {
  const hasWindow = typeof window !== 'undefined';
  const hasNav = typeof navigator !== 'undefined';
  return {
    hasWebRTC: hasWindow && typeof window.RTCPeerConnection === 'function',
    hasGetUserMedia:
      hasNav && Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function'),
    hasMediaRecorder: hasWindow && typeof window.MediaRecorder === 'function',
    hasSetSinkId:
      hasWindow &&
      typeof HTMLMediaElement !== 'undefined' &&
      'setSinkId' in HTMLMediaElement.prototype,
  };
}

export function mapMediaErrorToFriendlyMessage(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Camera or microphone permission was denied. Please allow access in your browser settings and try again.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera or microphone was found on this device.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Your camera or microphone is already being used by another app.';
    case 'OverconstrainedError':
      return 'The selected camera is unavailable. Try switching cameras or using audio only.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Unable to access your microphone or camera right now.';
  }
}
