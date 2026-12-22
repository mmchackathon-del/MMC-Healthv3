import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { useAuth } from './AuthContext';
import { useApp } from './AppContext';
import {
  fetchTurnIceServers,
  removeRealtimeChannel,
  sendCallSignal,
  startCallSession,
  subscribeToCallSignals,
  subscribeToIncomingCalls,
  updateCallSessionStatus,
} from '../lib/chatService';
import { CareConnectWebRtcManager } from '../lib/webrtcManager';
import type {
  CallSessionRecord,
  CallType,
  ConnectionQuality,
} from '../types/database';
import {
  buildPrivacySafeCallNotification,
  detectMediaCapabilities,
  mapMediaErrorToFriendlyMessage,
} from '../utils/chatUtils';
import {
  getBrowserNotificationPermission,
  isServiceWorkerSupported,
} from '../lib/notificationDelivery';

interface CallContextValue {
  activeSession: CallSessionRecord | null;
  incomingSession: CallSessionRecord | null;
  peerLabel: string;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  audioMuted: boolean;
  cameraEnabled: boolean;
  connectionQuality: ConnectionQuality;
  elapsedSeconds: number;
  mediaError: string | null;
  turnNotice: string | null;
  callBusy: boolean;
  canSwitchCamera: boolean;
  canSelectSpeaker: boolean;
  startCall: (params: {
    conversationId: string;
    callType: CallType;
    peerLabel: string;
    appointmentId?: string | null;
  }) => Promise<void>;
  acceptIncomingCall: () => Promise<void>;
  declineIncomingCall: () => Promise<void>;
  endActiveCall: () => Promise<void>;
  toggleMute: () => void;
  toggleCamera: () => void;
  switchCamera: () => Promise<void>;
  clearMediaError: () => void;
}

const CallContext = createContext<CallContextValue | null>(null);

async function pushCallBrowserNotice(session: CallSessionRecord, event: 'incoming' | 'missed' | 'ended') {
  if (getBrowserNotificationPermission() !== 'granted') return;
  const payload = buildPrivacySafeCallNotification({
    callType: session.call_type,
    event,
    callSessionId: session.id,
  });
  try {
    if (isServiceWorkerSupported()) {
      const reg = await navigator.serviceWorker.getRegistration('/');
      if (reg?.active) {
        reg.active.postMessage({ type: 'SHOW_CALL', payload });
        return;
      }
    }
    new Notification(payload.title, { body: payload.body, tag: payload.tag });
  } catch {
    // Non-blocking notification error
  }
}

export function CallProvider({ children }: { children: React.ReactNode }) {
  const { user, session, configured } = useAuth();
  const { pushToast, p7 } = useApp();

  const [activeSession, setActiveSession] = useState<CallSessionRecord | null>(null);
  const [incomingSession, setIncomingSession] = useState<CallSessionRecord | null>(null);
  const [peerLabel, setPeerLabel] = useState<string>('');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [audioMuted, setAudioMuted] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [connectionQuality, setConnectionQuality] = useState<ConnectionQuality>('unknown');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [turnNotice, setTurnNotice] = useState<string | null>(null);
  const [callBusy, setCallBusy] = useState(false);

  const rtcRef = useRef<CareConnectWebRtcManager | null>(null);
  const signalChanRef = useRef<RealtimeChannel | null>(null);
  const timerRef = useRef<number | null>(null);
  const activeSessionRef = useRef<CallSessionRecord | null>(null);

  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  const capabilities = useMemo(() => detectMediaCapabilities(), []);

  const cleanupCallMedia = useCallback(() => {
    if (timerRef.current !== null && typeof window !== 'undefined') {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    removeRealtimeChannel(signalChanRef.current);
    signalChanRef.current = null;
    if (rtcRef.current) {
      rtcRef.current.dispose();
      rtcRef.current = null;
    }
    setLocalStream(null);
    setRemoteStream(null);
    setAudioMuted(false);
    setCameraEnabled(true);
    setConnectionQuality('unknown');
    setElapsedSeconds(0);
    setTurnNotice(null);
  }, []);

  const startDurationTimer = useCallback(() => {
    if (timerRef.current !== null) return;
    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
  }, []);

  const setupPeerConnection = useCallback(
    async (callSession: CallSessionRecord, isInitiator: boolean) => {
      if (!user) return;
      if (!capabilities.hasWebRTC || !capabilities.hasGetUserMedia) {
        setMediaError('This browser does not support audio or video calling.');
        return;
      }

      const turn = await fetchTurnIceServers(session?.access_token);
      setTurnNotice(turn.configured ? null : turn.notice ?? p7.turnUnconfiguredNotice);

      const manager = new CareConnectWebRtcManager(callSession.call_type, {
        onLocalStream: (stream) => setLocalStream(stream),
        onRemoteStream: (stream) => setRemoteStream(stream),
        onIceCandidate: (candidate) => {
          const recipientId =
            callSession.initiated_by === user.id ? callSession.recipient_id : callSession.initiated_by;
          void sendCallSignal({
            callSessionId: callSession.id,
            senderId: user.id,
            recipientId,
            signalType: 'ice_candidate',
            payload: candidate as Record<string, unknown>,
          });
        },
        onConnectionStateChange: (state, quality) => {
          setConnectionQuality(quality);
          if (state === 'connected') {
            startDurationTimer();
            const current = activeSessionRef.current;
            if (current && current.status !== 'connected') {
              void updateCallSessionStatus({
                callSessionId: current.id,
                newStatus: 'connected',
                connectionQuality: quality,
              });
              setActiveSession((prev) => (prev ? { ...prev, status: 'connected' } : prev));
            }
          } else if (state === 'failed') {
            setMediaError(
              'Call connection failed. Check your internet connection or TURN server configuration.'
            );
          }
        },
      });
      rtcRef.current = manager;

      try {
        await manager.initialize(turn.iceServers);
      } catch (err) {
        const msg = mapMediaErrorToFriendlyMessage(err);
        setMediaError(msg);
        cleanupCallMedia();
        await updateCallSessionStatus({
          callSessionId: callSession.id,
          newStatus: 'failed',
          endReason: 'media_permission_error',
        });
        setActiveSession(null);
        return;
      }

      signalChanRef.current = subscribeToCallSignals(callSession.id, user.id, async (sig) => {
        if (sig.signal_type === 'hangup') {
          cleanupCallMedia();
          setActiveSession(null);
          pushToast({ title: p7.call.ended, tone: 'info' });
          return;
        }
        try {
          const responseSdp = await manager.handleSignal(sig.signal_type, sig.payload);
          if (responseSdp) {
            await sendCallSignal({
              callSessionId: callSession.id,
              senderId: user.id,
              recipientId: sig.sender_id,
              signalType: 'answer',
              payload: { type: responseSdp.type, sdp: responseSdp.sdp },
            });
          }
        } catch (err) {
          setMediaError(mapMediaErrorToFriendlyMessage(err));
        }
      });

      if (isInitiator) {
        const offer = await manager.createOffer();
        await sendCallSignal({
          callSessionId: callSession.id,
          senderId: user.id,
          recipientId: callSession.recipient_id,
          signalType: 'offer',
          payload: { type: offer.type, sdp: offer.sdp },
        });
      }
    },
    [user, session?.access_token, capabilities, p7.turnUnconfiguredNotice, p7.call.ended, startDurationTimer, cleanupCallMedia, pushToast]
  );

  // Global incoming call listener (strictly authenticated)
  useEffect(() => {
    if (!user || !configured) return;
    const channel = subscribeToIncomingCalls(user.id, {
      onIncomingCall: (incoming) => {
        if (incoming.status === 'ringing' && !activeSessionRef.current) {
          setIncomingSession(incoming);
          setPeerLabel(p7.call.incomingAudio);
          void pushCallBrowserNotice(incoming, 'incoming');
        }
      },
      onCallUpdate: (updated) => {
        setIncomingSession((prev) =>
          prev && prev.id === updated.id && updated.status !== 'ringing' ? null : prev
        );
        const cur = activeSessionRef.current;
        if (!cur || cur.id !== updated.id) return;
        setActiveSession(updated);
        if (['declined', 'missed', 'ended', 'failed'].includes(updated.status)) {
          cleanupCallMedia();
          setActiveSession(null);
          pushToast({
            title:
              updated.status === 'declined'
                ? p7.call.declined
                : updated.status === 'missed'
                  ? p7.call.missed
                  : updated.status === 'failed'
                    ? p7.call.failed
                    : p7.call.ended,
            tone: 'info',
          });
        }
      },
    });
    return () => removeRealtimeChannel(channel);
  }, [user, configured, cleanupCallMedia, pushToast, p7.call]);

  useEffect(() => () => cleanupCallMedia(), [cleanupCallMedia]);

  const startCall = useCallback<CallContextValue['startCall']>(
    async ({ conversationId, callType, peerLabel: label, appointmentId }) => {
      if (!user) return;
      setCallBusy(true);
      setMediaError(null);
      const res = await startCallSession({ conversationId, callType, appointmentId });
      setCallBusy(false);
      if (!res.ok || !res.data) {
        pushToast({ title: res.error ?? p7.call.failed, tone: 'error' });
        return;
      }
      setPeerLabel(label);
      setActiveSession(res.data);
      setCameraEnabled(callType === 'video');
      await setupPeerConnection(res.data, true);
    },
    [user, pushToast, p7.call.failed, setupPeerConnection]
  );

  const acceptIncomingCall = useCallback(async () => {
    if (!user || !incomingSession) return;
    setCallBusy(true);
    setMediaError(null);
    const res = await updateCallSessionStatus({
      callSessionId: incomingSession.id,
      newStatus: 'accepted',
    });
    setCallBusy(false);
    const accepted = res.data ?? { ...incomingSession, status: 'accepted' as const };
    setIncomingSession(null);
    setActiveSession(accepted);
    setCameraEnabled(accepted.call_type === 'video');
    await setupPeerConnection(accepted, false);
  }, [user, incomingSession, setupPeerConnection]);

  const declineIncomingCall = useCallback(async () => {
    if (!incomingSession) return;
    await updateCallSessionStatus({
      callSessionId: incomingSession.id,
      newStatus: 'declined',
      endReason: 'recipient_declined',
    });
    setIncomingSession(null);
  }, [incomingSession]);

  const endActiveCall = useCallback(async () => {
    const cur = activeSessionRef.current;
    if (!cur || !user) {
      cleanupCallMedia();
      setActiveSession(null);
      return;
    }
    const otherId = cur.initiated_by === user.id ? cur.recipient_id : cur.initiated_by;
    await sendCallSignal({
      callSessionId: cur.id,
      senderId: user.id,
      recipientId: otherId,
      signalType: 'hangup',
      payload: {},
    });
    await updateCallSessionStatus({
      callSessionId: cur.id,
      newStatus: 'ended',
      connectionQuality,
      endReason: 'participant_hangup',
    });
    cleanupCallMedia();
    setActiveSession(null);
  }, [user, connectionQuality, cleanupCallMedia]);

  const toggleMute = useCallback(() => {
    setAudioMuted((prev) => {
      const next = !prev;
      rtcRef.current?.setAudioMuted(next);
      return next;
    });
  }, []);

  const toggleCamera = useCallback(() => {
    setCameraEnabled((prev) => {
      const next = !prev;
      rtcRef.current?.setCameraEnabled(next);
      return next;
    });
  }, []);

  const switchCamera = useCallback(async () => {
    await rtcRef.current?.switchCamera();
  }, []);

  const value = useMemo<CallContextValue>(
    () => ({
      activeSession,
      incomingSession,
      peerLabel,
      localStream,
      remoteStream,
      audioMuted,
      cameraEnabled,
      connectionQuality,
      elapsedSeconds,
      mediaError,
      turnNotice,
      callBusy,
      canSwitchCamera: activeSession?.call_type === 'video' && capabilities.hasGetUserMedia,
      canSelectSpeaker: capabilities.hasSetSinkId,
      startCall,
      acceptIncomingCall,
      declineIncomingCall,
      endActiveCall,
      toggleMute,
      toggleCamera,
      switchCamera,
      clearMediaError: () => setMediaError(null),
    }),
    [
      activeSession,
      incomingSession,
      peerLabel,
      localStream,
      remoteStream,
      audioMuted,
      cameraEnabled,
      connectionQuality,
      elapsedSeconds,
      mediaError,
      turnNotice,
      callBusy,
      capabilities.hasGetUserMedia,
      capabilities.hasSetSinkId,
      startCall,
      acceptIncomingCall,
      declineIncomingCall,
      endActiveCall,
      toggleMute,
      toggleCamera,
      switchCamera,
    ]
  );

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
}

export function useCall() {
  const ctx = useContext(CallContext);
  if (!ctx) {
    throw new Error('useCall must be used inside CallProvider');
  }
  return ctx;
}
