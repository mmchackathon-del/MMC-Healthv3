import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  ExternalLink,
  FileText,
  Info,
  Lock,
  MessageSquare,
  Mic,
  Paperclip,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Search,
  Send,
  ShieldAlert,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import {
  createSignedChatMediaUrl,
  fetchCallHistory,
  fetchConversationMessages,
  fetchConversations,
  markConversationRead,
  removeRealtimeChannel,
  sendChatMessage,
  subscribeToConversation,
  uploadChatDocument,
  uploadVoiceMessage,
} from '../lib/chatService';
import type {
  CallSessionRecord,
  ChatMessageRecord,
  ConversationRecord,
} from '../types/database';
import {
  filterConversations,
  formatCallDuration,
  formatVoiceDuration,
  mergeMessagesIdempotently,
} from '../utils/chatUtils';
import { AppLink, Button } from '../components/ui/Button';
import { EmptyState, LoadingState } from '../components/ui/Feedback';
import { VoiceRecorder } from '../components/chat/VoiceRecorder';

export function MessagesPage() {
  const { p7, navigate, pushToast } = useApp();
  const { user, configured } = useAuth();
  const { startCall, callBusy } = useCall();

  const [sidebarTab, setSidebarTab] = useState<'chats' | 'history'>('chats');
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [callHistory, setCallHistory] = useState<CallSessionRecord[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('c');
  });
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [showVoiceRecorder, setShowVoiceRecorder] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [peerTyping, setPeerTyping] = useState(false);
  const [loading, setLoading] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [schemaPending, setSchemaPending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [mediaLinks, setMediaLinks] = useState<Record<string, string>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const selectedConv = useMemo(
    () => conversations.find((c) => c.id === selectedConvId) ?? null,
    [conversations, selectedConvId]
  );

  const filteredConvs = useMemo(
    () => filterConversations(conversations, searchQuery),
    [conversations, searchQuery]
  );

  const loadSidebar = useCallback(async () => {
    if (!user || !configured) return;
    setLoading(true);
    const [convRes, histRes] = await Promise.all([
      fetchConversations(user.id),
      fetchCallHistory(),
    ]);
    if (convRes.code === 'schema_pending' || histRes.code === 'schema_pending') {
      setSchemaPending(true);
      setConversations([]);
      setCallHistory([]);
    } else {
      setSchemaPending(false);
      if (convRes.ok && convRes.data) setConversations(convRes.data);
      if (histRes.ok && histRes.data) setCallHistory(histRes.data);
    }
    setLoading(false);
  }, [user, configured]);

  useEffect(() => {
    if (user) {
      void loadSidebar();
    }
  }, [user, loadSidebar]);

  // Load selected conversation messages + subscribe to Realtime channel
  useEffect(() => {
    if (!user || !configured || !selectedConvId) {
      setMessages([]);
      setPeerTyping(false);
      return;
    }

    let cancelled = false;
    setMessagesLoading(true);
    void fetchConversationMessages(selectedConvId).then((res) => {
      if (cancelled) return;
      if (res.ok && res.data) {
        setMessages(res.data);
        void markConversationRead(selectedConvId, user.id);
      }
      setMessagesLoading(false);
    });

    removeRealtimeChannel(channelRef.current);
    channelRef.current = subscribeToConversation(selectedConvId, user.id, {
      onMessage: (msg) => {
        setMessages((prev) => mergeMessagesIdempotently(prev, [msg]));
        if (msg.sender_id !== user.id) {
          void markConversationRead(selectedConvId, user.id);
        }
      },
      onMessageUpdate: (msg) => {
        setMessages((prev) => mergeMessagesIdempotently(prev, [msg]));
      },
      onTyping: ({ isTyping }) => {
        setPeerTyping(isTyping);
      },
      onPresenceSync: (ids) => {
        setOnlineUserIds(ids);
      },
    });

    return () => {
      cancelled = true;
      removeRealtimeChannel(channelRef.current);
      channelRef.current = null;
    };
  }, [user, configured, selectedConvId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const emitTyping = (isTyping: boolean) => {
    if (!channelRef.current || !user) return;
    void channelRef.current.send({
      type: 'broadcast',
      event: 'typing',
      payload: { userId: user.id, isTyping },
    });
  };

  const handleInputChange = (val: string) => {
    setMessageInput(val);
    emitTyping(val.trim().length > 0);
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = window.setTimeout(() => emitTyping(false), 2000);
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedConvId || !messageInput.trim() || sending) return;
    const body = messageInput.trim();
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setSending(true);
    setMessageInput('');
    emitTyping(false);

    const res = await sendChatMessage({
      conversationId: selectedConvId,
      messageType: 'text',
      body,
      clientTempId: tempId,
    });
    setSending(false);
    if (!res.ok || !res.data) {
      setMessageInput(body);
      pushToast({ title: res.error ?? 'Message failed to send.', tone: 'error' });
      return;
    }
    setMessages((prev) => mergeMessagesIdempotently(prev, [res.data!]));
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedConvId) return;
    setUploading(true);
    const res = await uploadChatDocument({ conversationId: selectedConvId, file });
    setUploading(false);
    if (!res.ok || !res.data) {
      pushToast({ title: res.error ?? 'Attachment upload failed.', tone: 'error' });
      return;
    }
    setMessages((prev) => mergeMessagesIdempotently(prev, [res.data!]));
  };

  const handleSendVoice = async (blob: Blob, durationSeconds: number) => {
    if (!selectedConvId) return;
    setUploading(true);
    const res = await uploadVoiceMessage({
      conversationId: selectedConvId,
      blob,
      durationSeconds,
    });
    setUploading(false);
    if (!res.ok || !res.data) {
      pushToast({ title: res.error ?? 'Voice upload failed.', tone: 'error' });
      return;
    }
    setShowVoiceRecorder(false);
    setMessages((prev) => mergeMessagesIdempotently(prev, [res.data!]));
  };

  const handleLoadMediaUrl = async (msg: ChatMessageRecord) => {
    if (!msg.attachment_path || mediaLinks[msg.id]) return;
    const res = await createSignedChatMediaUrl(msg.attachment_path);
    if (res.ok && res.data) {
      setMediaLinks((prev) => ({ ...prev, [msg.id]: res.data! }));
    } else {
      pushToast({ title: res.error ?? 'Unable to open private file.', tone: 'error' });
    }
  };

  const isPeerOnline = Boolean(
    selectedConv?.peer_user_id && onlineUserIds.includes(selectedConv.peer_user_id)
  );

  // Unauthenticated gate
  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <header className="mb-6">
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {p7.pageTitle}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-ink-secondary">{p7.pageSubtitle}</p>
        </header>

        <section className="mb-6 flex flex-col gap-3 rounded-xl border border-emergency/30 bg-emergency-soft p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-emergency" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-emergency">{p7.emergencyNoticeTitle}</h2>
              <p className="mt-0.5 text-sm text-ink">{p7.emergencyNoticeBody}</p>
            </div>
          </div>
          <AppLink to="/emergency" variant="emergency" size="sm">
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            {p7.emergencyCta}
          </AppLink>
        </section>

        <EmptyState
          icon={<Lock className="h-5 w-5" aria-hidden="true" />}
          title={p7.signInTitle}
          description={p7.signInBody}
          action={
            <div className="flex flex-wrap gap-3">
              <AppLink to="/signin" variant="primary" size="md">
                {p7.signInCta}
              </AppLink>
              <AppLink to="/register" variant="outline" size="md">
                {p7.registerCta}
              </AppLink>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Compact Emergency Notice Strip */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emergency/30 bg-emergency-soft px-4 py-2.5 text-xs sm:text-sm">
        <span className="flex items-center gap-2 font-medium text-ink">
          <ShieldAlert className="h-4 w-4 shrink-0 text-emergency" aria-hidden="true" />
          <span>{p7.emergencyNoticeTitle} · {p7.noRecordingNotice}</span>
        </span>
        <AppLink to="/emergency" className="font-semibold text-emergency hover:underline">
          {p7.emergencyCta}
        </AppLink>
      </div>

      {!configured && (
        <div className="mb-4 rounded-xl border border-border bg-surface-subtle p-4 text-sm text-ink-secondary">
          {p7.notConfiguredBody}
        </div>
      )}

      {schemaPending && (
        <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <h2 className="text-sm font-semibold text-ink">{p7.schemaPendingTitle}</h2>
          <p className="mt-1 text-sm text-ink-secondary">{p7.schemaPendingBody}</p>
        </div>
      )}

      {/* Main Split-Pane Workspace (full-screen mobile conversation when selected) */}
      <div className="grid min-h-[580px] overflow-hidden rounded-2xl border border-border bg-surface lg:grid-cols-[340px_1fr]">
        {/* Left Sidebar: Conversations / Call History */}
        <aside
          className={`flex flex-col border-b border-border lg:border-b-0 lg:border-r ${
            selectedConvId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="border-b border-border p-4">
            <h1 className="font-display text-xl font-bold text-ink">{p7.navLabel}</h1>
            <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg bg-surface-subtle p-1">
              <button
                type="button"
                onClick={() => setSidebarTab('chats')}
                className={`min-h-9 rounded-md text-xs font-semibold cursor-pointer ${
                  sidebarTab === 'chats'
                    ? 'bg-surface text-ink shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {p7.tabs.chats}
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('history')}
                className={`min-h-9 rounded-md text-xs font-semibold cursor-pointer ${
                  sidebarTab === 'history'
                    ? 'bg-surface text-ink shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {p7.tabs.history}
              </button>
            </div>

            {sidebarTab === 'chats' && (
              <label className="relative mt-3 block">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={p7.sidebar.searchPlaceholder}
                  className="w-full rounded-lg border border-border bg-canvas py-2 pl-9 pr-3 text-sm text-ink focus:border-brand focus:outline-none"
                />
              </label>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {loading ? (
              <div className="p-4">
                <LoadingState label="Loading..." />
              </div>
            ) : sidebarTab === 'chats' ? (
              filteredConvs.length === 0 ? (
                <div className="p-4 text-center">
                  <MessageSquare className="mx-auto h-8 w-8 text-ink-muted" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-ink">{p7.sidebar.emptyChats}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    {p7.sidebar.emptyChatsBody}
                  </p>
                  <div className="mt-4 flex flex-col gap-2">
                    <AppLink to="/doctors" variant="primary" size="sm">
                      {p7.sidebar.findDoctorsCta}
                    </AppLink>
                    <AppLink to="/appointments" variant="outline" size="sm">
                      {p7.sidebar.myAppointmentsCta}
                    </AppLink>
                  </div>
                </div>
              ) : (
                <ul className="space-y-1">
                  {filteredConvs.map((conv) => {
                    const active = conv.id === selectedConvId;
                    const peerOnline = Boolean(
                      conv.peer_user_id && onlineUserIds.includes(conv.peer_user_id)
                    );
                    return (
                      <li key={conv.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedConvId(conv.id);
                            setShowInfo(false);
                          }}
                          className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left cursor-pointer cc-transition ${
                            active ? 'bg-brand-soft' : 'hover:bg-surface-subtle'
                          }`}
                        >
                          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-soft text-sm font-bold text-teal">
                            {(conv.peer_name ?? 'C').slice(0, 1).toUpperCase()}
                            <span
                              aria-hidden="true"
                              className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-surface ${
                                peerOnline ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-semibold text-ink">
                                {conv.peer_name}
                              </span>
                              {(conv.unread_count ?? 0) > 0 && (
                                <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-on-brand">
                                  {conv.unread_count}
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-ink-muted">
                              {conv.last_message_preview ??
                                (conv.appointment_id ? p7.chat.appointmentLinked : p7.chat.directChat)}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : callHistory.length === 0 ? (
              <p className="p-4 text-center text-sm text-ink-muted">{p7.history.empty}</p>
            ) : (
              <ul className="space-y-2 p-2">
                {callHistory.map((item) => {
                  const isMissed = item.status === 'missed' || item.status === 'declined';
                  const isOutgoing = item.initiated_by === user.id;
                  return (
                    <li
                      key={item.id}
                      className="rounded-xl border border-border bg-surface-subtle p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                          {isMissed ? (
                            <PhoneMissed className="h-3.5 w-3.5 text-emergency" aria-hidden="true" />
                          ) : isOutgoing ? (
                            <PhoneOutgoing className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                          ) : (
                            <PhoneIncoming className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                          )}
                          {item.call_type === 'video' ? p7.history.videoLabel : p7.history.audioLabel}
                        </span>
                        <span className="text-ink-muted">{item.status}</span>
                      </div>
                      <p className="mt-1 text-ink-muted">
                        {p7.history.durationLabel}: {formatCallDuration(item.duration_seconds)} ·{' '}
                        {new Date(item.started_at).toLocaleString()}
                      </p>
                      {item.appointment_id && (
                        <button
                          type="button"
                          onClick={() => navigate(`/appointments/${item.appointment_id}`)}
                          className="mt-1 font-medium text-brand hover:underline cursor-pointer"
                        >
                          {p7.history.appointmentBadge}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Right Active Conversation Panel */}
        <section
          className={`flex flex-col ${selectedConvId ? 'flex' : 'hidden lg:flex'}`}
        >
          {!selectedConv ? (
            <div className="flex flex-1 items-center justify-center p-8 text-center">
              <div className="max-w-sm">
                <MessageSquare className="mx-auto h-10 w-10 text-brand" aria-hidden="true" />
                <h2 className="mt-3 text-lg font-semibold text-ink">
                  {p7.chat.selectConversation}
                </h2>
                <p className="mt-1 text-sm text-ink-muted">{p7.chat.selectConversationBody}</p>
              </div>
            </div>
          ) : (
            <>
              {/* Chat Header with Clear Audio & Video Call Buttons */}
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedConvId(null)}
                    aria-label={p7.chat.backToList}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border text-ink hover:bg-surface-subtle lg:hidden cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold text-ink">
                      {selectedConv.peer_name}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      {peerTyping
                        ? p7.sidebar.typing
                        : isPeerOnline
                          ? p7.sidebar.online
                          : p7.sidebar.offline}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={callBusy || schemaPending}
                    onClick={() =>
                      void startCall({
                        conversationId: selectedConv.id,
                        callType: 'audio',
                        peerLabel: selectedConv.peer_name ?? 'Consultation',
                        appointmentId: selectedConv.appointment_id,
                      })
                    }
                  >
                    <Phone className="h-4 w-4 text-teal" aria-hidden="true" />
                    <span className="hidden sm:inline">{p7.chat.audioCall}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={callBusy || schemaPending}
                    onClick={() =>
                      void startCall({
                        conversationId: selectedConv.id,
                        callType: 'video',
                        peerLabel: selectedConv.peer_name ?? 'Consultation',
                        appointmentId: selectedConv.appointment_id,
                      })
                    }
                  >
                    <Video className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">{p7.chat.videoCall}</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => setShowInfo((prev) => !prev)}
                    aria-label={p7.chat.info}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-ink-secondary hover:bg-surface-subtle cursor-pointer"
                  >
                    <Info className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </header>

              {/* Conversation Info Drawer */}
              {showInfo && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-subtle px-4 py-3 text-xs">
                  <div>
                    <p className="font-semibold text-ink">{p7.chat.infoHeading}</p>
                    <p className="mt-0.5 text-ink-muted">{p7.chat.encryptionNote}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedConv.appointment_id && (
                      <AppLink
                        to={`/appointments/${selectedConv.appointment_id}`}
                        variant="outline"
                        size="sm"
                      >
                        {p7.chat.viewAppointment}
                      </AppLink>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowInfo(false)}
                      className="rounded p-1 text-ink-muted hover:text-ink cursor-pointer"
                      aria-label="Close info"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {/* Messages List */}
              <div className="flex-1 space-y-3 overflow-y-auto bg-canvas/50 p-4 sm:p-5">
                {messagesLoading ? (
                  <LoadingState label="Loading messages..." />
                ) : messages.length === 0 ? (
                  <p className="py-12 text-center text-sm text-ink-muted">{p7.chat.noMessages}</p>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.sender_id === user.id;
                    if (msg.message_type === 'call_event') {
                      return (
                        <div key={msg.id} className="flex justify-center">
                          <span className="rounded-full border border-border bg-surface px-3 py-1 text-xs text-ink-muted">
                            {msg.body ?? 'Call update'} ·{' '}
                            {new Date(msg.created_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      );
                    }

                    const signedUrl = mediaLinks[msg.id];
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm sm:max-w-[70%] ${
                            isMine
                              ? 'bg-brand text-on-brand'
                              : 'border border-border bg-surface text-ink'
                          }`}
                        >
                          {msg.message_type === 'text' && (
                            <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                          )}

                          {msg.message_type === 'voice' && (
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2 text-xs font-medium">
                                <Mic className="h-4 w-4" aria-hidden="true" />
                                <span>
                                  {p7.chat.recordVoice} ·{' '}
                                  {formatVoiceDuration(msg.voice_duration_seconds)}
                                </span>
                              </div>
                              {signedUrl ? (
                                <audio controls src={signedUrl} className="h-9 max-w-[240px]" />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void handleLoadMediaUrl(msg)}
                                  className="text-xs font-semibold underline cursor-pointer"
                                >
                                  {p7.chat.playVoice}
                                </button>
                              )}
                            </div>
                          )}

                          {msg.message_type === 'document' && (
                            <div className="space-y-1.5">
                              <p className="flex items-center gap-1.5 font-medium">
                                <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span className="truncate">{msg.attachment_name ?? 'Document'}</span>
                              </p>
                              {signedUrl ? (
                                <a
                                  href={signedUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-semibold underline"
                                >
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  {p7.chat.openAttachment}
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void handleLoadMediaUrl(msg)}
                                  className="text-xs font-semibold underline cursor-pointer"
                                >
                                  {p7.chat.openAttachment}
                                </button>
                              )}
                            </div>
                          )}

                          <div
                            className={`mt-1 flex items-center justify-end gap-1 text-[11px] ${
                              isMine ? 'text-white/80 dark:text-slate-900/80' : 'text-ink-muted'
                            }`}
                          >
                            <span>
                              {new Date(msg.created_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {isMine &&
                              (msg.delivery_status === 'read' ? (
                                <CheckCheck className="h-3.5 w-3.5" aria-label={p7.chat.statusRead} />
                              ) : msg.delivery_status === 'delivered' ? (
                                <CheckCheck
                                  className="h-3.5 w-3.5 opacity-60"
                                  aria-label={p7.chat.statusDelivered}
                                />
                              ) : (
                                <Check className="h-3.5 w-3.5 opacity-70" aria-label={p7.chat.statusSent} />
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer Area */}
              <footer className="border-t border-border bg-surface p-3 sm:p-4">
                {showVoiceRecorder ? (
                  <VoiceRecorder
                    uploading={uploading}
                    onSend={handleSendVoice}
                    onCancel={() => setShowVoiceRecorder(false)}
                  />
                ) : (
                  <form onSubmit={(e) => void handleSendText(e)} className="flex items-end gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => void handleFileSelected(e)}
                    />
                    <button
                      type="button"
                      disabled={uploading || schemaPending}
                      onClick={() => fileInputRef.current?.click()}
                      aria-label={p7.chat.attachFile}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border text-ink-secondary hover:bg-surface-subtle hover:text-ink cursor-pointer"
                    >
                      <Paperclip className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={uploading || schemaPending}
                      onClick={() => setShowVoiceRecorder(true)}
                      aria-label={p7.chat.recordVoice}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border text-ink-secondary hover:bg-surface-subtle hover:text-ink cursor-pointer"
                    >
                      <Mic className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <textarea
                      rows={1}
                      value={messageInput}
                      onChange={(e) => handleInputChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          void handleSendText(e);
                        }
                      }}
                      placeholder={p7.chat.inputPlaceholder}
                      className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                    />
                    <Button
                      type="submit"
                      disabled={sending || uploading || !messageInput.trim() || schemaPending}
                      aria-label={p7.chat.send}
                      className="h-11"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span className="hidden sm:inline">{p7.chat.send}</span>
                    </Button>
                  </form>
                )}
              </footer>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
