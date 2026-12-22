import type { RealtimeChannel } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './supabase';
import type { ServiceResult } from './authService';
import type {
  CallSessionRecord,
  CallSignalRecord,
  CallSignalType,
  CallStatus,
  CallType,
  ChatMessageRecord,
  ChatMessageType,
  ConnectionQuality,
  ConversationRecord,
  TurnCredentialsResponse,
} from '../types/database';
import {
  buildDefaultStunIceServers,
  normalizeTurnCredentialsResponse,
  validateChatAttachment,
  validateChatMessageBody,
  validateVoiceFile,
} from '../utils/chatUtils';
import { sanitizeSingleLine } from '../utils/validation';

const CHAT_BUCKET = 'chat-media';
const NOT_CONFIGURED_MSG =
  'Supabase database is not configured yet. Connect VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and run migration 0006_phase7_realtime_chat_webrtc.sql.';
const SCHEMA_PENDING_MSG =
  'Database migration 0006_phase7_realtime_chat_webrtc.sql has not been applied to the connected Supabase project yet.';

function isSchemaPendingError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (
    error.code === 'PGRST205' ||
    error.code === 'PGRST202' ||
    error.code === '42P01' ||
    error.code === '42703' ||
    error.code === '42883'
  ) {
    return true;
  }
  const msg = (error.message ?? '').toLowerCase();
  return msg.includes('schema cache') || msg.includes('does not exist');
}

function handleError<T>(error: { code?: string; message?: string }, fallback: T): ServiceResult<T> {
  if (isSchemaPendingError(error)) {
    return { ok: false, code: 'schema_pending', error: SCHEMA_PENDING_MSG, data: fallback };
  }
  return { ok: false, code: 'network', error: error.message ?? 'Database request failed.', data: fallback };
}

function safeFileSegment(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9._-]/g, '_').slice(0, 80) || 'file';
}

export async function fetchConversations(
  currentUserId: string
): Promise<ServiceResult<ConversationRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }

  const { data: convs, error } = await supabase
    .from('conversations')
    .select('*')
    .order('last_message_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });

  if (error) return handleError(error, []);
  const list = (convs ?? []) as ConversationRecord[];
  if (list.length === 0) return { ok: true, data: [] };

  const peerIds = Array.from(
    new Set(list.map((c) => (c.patient_id === currentUserId ? c.doctor_id : c.patient_id)))
  );

  const [profilesRes, membersRes] = await Promise.all([
    supabase.from('user_profiles').select('user_id, full_name').in('user_id', peerIds),
    supabase
      .from('conversation_members')
      .select('conversation_id, last_read_at')
      .eq('user_id', currentUserId),
  ]);

  const nameMap = new Map<string, string>();
  for (const p of (profilesRes.data ?? []) as Array<{ user_id: string; full_name: string | null }>) {
    if (p.full_name) nameMap.set(p.user_id, p.full_name);
  }
  const readMap = new Map<string, string | null>();
  for (const m of (membersRes.data ?? []) as Array<{ conversation_id: string; last_read_at: string | null }>) {
    readMap.set(m.conversation_id, m.last_read_at);
  }

  return {
    ok: true,
    data: list.map((c) => {
      const peerId = c.patient_id === currentUserId ? c.doctor_id : c.patient_id;
      const peerRole = c.patient_id === currentUserId ? 'doctor' : 'patient';
      return {
        ...c,
        peer_user_id: peerId,
        peer_role: peerRole,
        peer_name: nameMap.get(peerId) ?? (peerRole === 'doctor' ? 'Doctor' : 'Patient'),
        last_read_at: readMap.get(c.id) ?? null,
        unread_count: 0,
      };
    }),
  };
}

export async function ensureConversation(params: {
  patientId: string;
  doctorId: string;
  appointmentId?: string | null;
}): Promise<ServiceResult<ConversationRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase.rpc('ensure_patient_doctor_conversation', {
    p_patient_id: params.patientId,
    p_doctor_id: params.doctorId,
    p_appointment_id: params.appointmentId ?? null,
  });
  if (error) return handleError(error, null);
  return { ok: true, data: data as ConversationRecord };
}

export async function fetchConversationMessages(
  conversationId: string,
  limit = 100
): Promise<ServiceResult<ChatMessageRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(limit);
  if (error) return handleError(error, []);
  return { ok: true, data: (data ?? []) as ChatMessageRecord[] };
}

export async function sendChatMessage(params: {
  conversationId: string;
  messageType: ChatMessageType;
  body?: string | null;
  attachmentPath?: string | null;
  attachmentName?: string | null;
  attachmentMime?: string | null;
  attachmentSizeBytes?: number | null;
  voiceDurationSeconds?: number | null;
  clientTempId?: string | null;
}): Promise<ServiceResult<ChatMessageRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }

  let bodyToSend = params.body ?? null;
  if (params.messageType === 'text') {
    const check = validateChatMessageBody(params.body ?? '');
    if (!check.valid) {
      return { ok: false, code: 'validation', error: check.error, data: null };
    }
    bodyToSend = check.sanitized;
  }

  const { data, error } = await supabase.rpc('send_chat_message', {
    p_conversation_id: params.conversationId,
    p_message_type: params.messageType,
    p_body: bodyToSend,
    p_attachment_path: params.attachmentPath ?? null,
    p_attachment_name: params.attachmentName ?? null,
    p_attachment_mime: params.attachmentMime ?? null,
    p_attachment_size_bytes: params.attachmentSizeBytes ?? null,
    p_voice_duration_seconds: params.voiceDurationSeconds ?? null,
    p_client_temp_id: params.clientTempId ?? null,
  });

  if (error) return handleError(error, null);
  return { ok: true, data: data as ChatMessageRecord };
}

export async function markConversationRead(
  conversationId: string,
  currentUserId: string
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const nowIso = new Date().toISOString();
  await Promise.all([
    supabase
      .from('conversation_members')
      .update({ last_read_at: nowIso, last_delivered_at: nowIso })
      .eq('conversation_id', conversationId)
      .eq('user_id', currentUserId),
    supabase
      .from('messages')
      .update({ delivery_status: 'read', read_at: nowIso })
      .eq('conversation_id', conversationId)
      .neq('sender_id', currentUserId)
      .neq('delivery_status', 'read'),
  ]);
}

export async function uploadChatDocument(params: {
  conversationId: string;
  file: File;
  clientTempId?: string;
}): Promise<ServiceResult<ChatMessageRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const check = validateChatAttachment({
    name: params.file.name,
    type: params.file.type,
    size: params.file.size,
  });
  if (!check.valid) {
    return { ok: false, code: 'validation', error: check.error, data: null };
  }

  const normalizedMime = params.file.type.split(';')[0].trim().toLowerCase();
  const storagePath = `${params.conversationId}/docs/${Date.now()}-${safeFileSegment(params.file.name)}`;

  const uploadRes = await supabase.storage.from(CHAT_BUCKET).upload(storagePath, params.file, {
    cacheControl: '0',
    upsert: false,
    contentType: normalizedMime,
  });
  if (uploadRes.error) {
    return { ok: false, code: 'network', error: uploadRes.error.message, data: null };
  }

  const msgRes = await sendChatMessage({
    conversationId: params.conversationId,
    messageType: 'document',
    body: sanitizeSingleLine(params.file.name).slice(0, 180),
    attachmentPath: storagePath,
    attachmentName: sanitizeSingleLine(params.file.name).slice(0, 180),
    attachmentMime: normalizedMime,
    attachmentSizeBytes: params.file.size,
    clientTempId: params.clientTempId ?? null,
  });
  if (!msgRes.ok) {
    await supabase.storage.from(CHAT_BUCKET).remove([storagePath]);
  }
  return msgRes;
}

export async function uploadVoiceMessage(params: {
  conversationId: string;
  blob: Blob;
  durationSeconds: number;
  clientTempId?: string;
}): Promise<ServiceResult<ChatMessageRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const mime = (params.blob.type || 'audio/webm').split(';')[0].trim().toLowerCase();
  const ext = mime.includes('ogg') ? 'ogg' : mime.includes('mp4') ? 'm4a' : mime.includes('wav') ? 'wav' : 'webm';
  const fileName = `voice-${Date.now()}.${ext}`;

  const check = validateVoiceFile({
    name: fileName,
    type: mime,
    size: params.blob.size,
    durationSeconds: params.durationSeconds,
  });
  if (!check.valid) {
    return { ok: false, code: 'validation', error: check.error, data: null };
  }

  const storagePath = `${params.conversationId}/voice/${fileName}`;
  const uploadRes = await supabase.storage.from(CHAT_BUCKET).upload(storagePath, params.blob, {
    cacheControl: '0',
    upsert: false,
    contentType: mime,
  });
  if (uploadRes.error) {
    return { ok: false, code: 'network', error: uploadRes.error.message, data: null };
  }

  const msgRes = await sendChatMessage({
    conversationId: params.conversationId,
    messageType: 'voice',
    body: null,
    attachmentPath: storagePath,
    attachmentName: fileName,
    attachmentMime: mime,
    attachmentSizeBytes: params.blob.size,
    voiceDurationSeconds: Math.round(params.durationSeconds),
    clientTempId: params.clientTempId ?? null,
  });
  if (!msgRes.ok) {
    await supabase.storage.from(CHAT_BUCKET).remove([storagePath]);
  }
  return msgRes;
}

export async function createSignedChatMediaUrl(
  storagePath: string
): Promise<ServiceResult<string | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase.storage.from(CHAT_BUCKET).createSignedUrl(storagePath, 120);
  if (error || !data?.signedUrl) {
    return {
      ok: false,
      code: 'network',
      error: error?.message ?? 'Could not create private media link.',
      data: null,
    };
  }
  return { ok: true, data: data.signedUrl };
}

export async function fetchCallHistory(): Promise<ServiceResult<CallSessionRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase
    .from('call_sessions')
    .select('*')
    .order('started_at', { ascending: false })
    .limit(50);
  if (error) return handleError(error, []);
  return { ok: true, data: (data ?? []) as CallSessionRecord[] };
}

export async function startCallSession(params: {
  conversationId: string;
  callType: CallType;
  appointmentId?: string | null;
}): Promise<ServiceResult<CallSessionRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase.rpc('start_call_session', {
    p_conversation_id: params.conversationId,
    p_call_type: params.callType,
    p_appointment_id: params.appointmentId ?? null,
  });
  if (error) return handleError(error, null);
  return { ok: true, data: data as CallSessionRecord };
}

export async function updateCallSessionStatus(params: {
  callSessionId: string;
  newStatus: CallStatus;
  connectionQuality?: ConnectionQuality;
  endReason?: string;
}): Promise<ServiceResult<CallSessionRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase.rpc('update_call_session_status', {
    p_call_session_id: params.callSessionId,
    p_new_status: params.newStatus,
    p_connection_quality: params.connectionQuality ?? null,
    p_end_reason: params.endReason ?? null,
  });
  if (error) return handleError(error, null);
  return { ok: true, data: data as CallSessionRecord };
}

export async function sendCallSignal(params: {
  callSessionId: string;
  senderId: string;
  recipientId: string;
  signalType: CallSignalType;
  payload: Record<string, unknown>;
}): Promise<ServiceResult<CallSignalRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase
    .from('call_signals')
    .insert({
      call_session_id: params.callSessionId,
      sender_id: params.senderId,
      recipient_id: params.recipientId,
      signal_type: params.signalType,
      payload: params.payload,
    })
    .select('*')
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as CallSignalRecord };
}

export async function fetchTurnIceServers(
  accessToken: string | null | undefined
): Promise<TurnCredentialsResponse> {
  if (!accessToken) {
    return {
      configured: false,
      mode: 'stun_only',
      ttlSeconds: 0,
      iceServers: buildDefaultStunIceServers(),
      notice: 'Sign in required for TURN relay credentials.',
    };
  }
  try {
    const res = await fetch('/api/turn-credentials', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
    if (!res.ok) {
      return {
        configured: false,
        mode: 'stun_only',
        ttlSeconds: 0,
        iceServers: buildDefaultStunIceServers(),
        notice: 'TURN credential endpoint unavailable; using STUN fallback only.',
      };
    }
    const json = await res.json();
    return normalizeTurnCredentialsResponse(json);
  } catch {
    return {
      configured: false,
      mode: 'stun_only',
      ttlSeconds: 0,
      iceServers: buildDefaultStunIceServers(),
      notice: 'TURN relay server could not be reached; calls may fail on strict networks.',
    };
  }
}

export function subscribeToConversation(
  conversationId: string,
  currentUserId: string,
  handlers: {
    onMessage: (msg: ChatMessageRecord) => void;
    onMessageUpdate: (msg: ChatMessageRecord) => void;
    onTyping: (payload: { userId: string; isTyping: boolean }) => void;
    onPresenceSync: (onlineUserIds: string[]) => void;
  }
): RealtimeChannel | null {
  if (!isSupabaseConfigured || !supabase) return null;

  const channel = supabase.channel(`conv:${conversationId}`, {
    config: { presence: { key: currentUserId } },
  });

  channel
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => {
        if (payload.new) {
          handlers.onMessage(payload.new as ChatMessageRecord);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => {
        if (payload.new) {
          handlers.onMessageUpdate(payload.new as ChatMessageRecord);
        }
      }
    )
    .on('broadcast', { event: 'typing' }, (event) => {
      const p = event.payload as { userId?: string; isTyping?: boolean } | undefined;
      if (p?.userId && p.userId !== currentUserId) {
        handlers.onTyping({ userId: p.userId, isTyping: Boolean(p.isTyping) });
      }
    })
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      handlers.onPresenceSync(Object.keys(state));
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track({ online_at: new Date().toISOString() });
      }
    });

  return channel;
}

export function subscribeToCallSignals(
  callSessionId: string,
  currentUserId: string,
  onSignal: (signal: CallSignalRecord) => void
): RealtimeChannel | null {
  if (!isSupabaseConfigured || !supabase) return null;
  return supabase
    .channel(`call-sig:${callSessionId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'call_signals',
        filter: `call_session_id=eq.${callSessionId}`,
      },
      (payload) => {
        const sig = payload.new as CallSignalRecord | undefined;
        if (sig && sig.recipient_id === currentUserId) {
          onSignal(sig);
        }
      }
    )
    .subscribe();
}

export function subscribeToIncomingCalls(
  currentUserId: string,
  handlers: {
    onIncomingCall: (session: CallSessionRecord) => void;
    onCallUpdate: (session: CallSessionRecord) => void;
  }
): RealtimeChannel | null {
  if (!isSupabaseConfigured || !supabase) return null;
  return supabase
    .channel(`user-calls:${currentUserId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'call_sessions',
        filter: `recipient_id=eq.${currentUserId}`,
      },
      (payload) => {
        if (payload.new) {
          handlers.onIncomingCall(payload.new as CallSessionRecord);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'call_sessions',
      },
      (payload) => {
        const row = payload.new as CallSessionRecord | undefined;
        if (row && (row.initiated_by === currentUserId || row.recipient_id === currentUserId)) {
          handlers.onCallUpdate(row);
        }
      }
    )
    .subscribe();
}

export function removeRealtimeChannel(channel: RealtimeChannel | null): void {
  if (channel && supabase) {
    void supabase.removeChannel(channel);
  }
}
