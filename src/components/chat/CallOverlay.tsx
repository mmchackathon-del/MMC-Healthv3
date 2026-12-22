import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneOff,
  SwitchCamera,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useCall } from '../../context/CallContext';
import { formatCallDuration } from '../../utils/chatUtils';
import { AppLink, Button } from '../ui/Button';

export function CallOverlay() {
  const { p7 } = useApp();
  const {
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
    canSwitchCamera,
    canSelectSpeaker,
    acceptIncomingCall,
    declineIncomingCall,
    endActiveCall,
    toggleMute,
    toggleCamera,
    switchCamera,
    clearMediaError,
  } = useCall();

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const [speakerEnabled, setSpeakerEnabled] = useState(true);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const handleToggleSpeaker = () => {
    setSpeakerEnabled((prev) => {
      const next = !prev;
      const el = remoteAudioRef.current || remoteVideoRef.current;
      if (el) {
        el.volume = next ? 1 : 0.35;
      }
      return next;
    });
  };

  // Permission / media error dialog when no active call
  if (mediaError && !activeSession && !incomingSession) {
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      >
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-emergency">
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-ink">{p7.call.permissionHelpTitle}</h2>
            </div>
            <button
              type="button"
              onClick={clearMediaError}
              className="rounded-lg p-1 text-ink-muted hover:bg-surface-subtle cursor-pointer"
              aria-label={p7.call.dismiss}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{mediaError}</p>
          <div className="mt-5 flex justify-end">
            <Button onClick={clearMediaError}>{p7.call.dismiss}</Button>
          </div>
        </div>
      </div>
    );
  }

  // Incoming Call Screen (clean, large Accept/Decline controls, zero medical details)
  if (incomingSession && !activeSession) {
    const isVideo = incomingSession.call_type === 'video';
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isVideo ? p7.call.incomingVideo : p7.call.incomingAudio}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
      >
        <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-slate-900 p-8 text-center text-white shadow-2xl">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-teal/20 text-teal">
            {isVideo ? (
              <Video className="h-9 w-9" aria-hidden="true" />
            ) : (
              <PhoneCall className="h-9 w-9" aria-hidden="true" />
            )}
          </div>
          <h2 className="mt-5 text-2xl font-bold">
            {isVideo ? p7.call.incomingVideo : p7.call.incomingAudio}
          </h2>
          <p className="mt-2 text-sm text-slate-300">{p7.call.privacySubtitle}</p>

          <div className="mt-8 grid grid-cols-2 gap-4">
            <button
              type="button"
              disabled={callBusy}
              onClick={() => void declineIncomingCall()}
              className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer"
            >
              <PhoneOff className="h-6 w-6" aria-hidden="true" />
              <span>{p7.call.decline}</span>
            </button>
            <button
              type="button"
              disabled={callBusy}
              onClick={() => void acceptIncomingCall()}
              className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
            >
              <Phone className="h-6 w-6" aria-hidden="true" />
              <span>{p7.call.accept}</span>
            </button>
          </div>

          <div className="mt-6">
            <AppLink to="/emergency" className="text-xs text-red-300 underline hover:text-red-200">
              {p7.emergencyCta}
            </AppLink>
          </div>
        </div>
      </div>
    );
  }

  if (!activeSession) return null;

  const isVideo = activeSession.call_type === 'video';
  const qualityText =
    connectionQuality === 'good'
      ? p7.call.qualityGood
      : connectionQuality === 'fair'
        ? p7.call.qualityFair
        : connectionQuality === 'poor'
          ? p7.call.qualityPoor
          : connectionQuality === 'reconnecting'
            ? p7.call.qualityReconnecting
            : p7.call.qualityUnknown;

  const statusText =
    activeSession.status === 'ringing'
      ? isVideo
        ? p7.call.outgoingVideo
        : p7.call.outgoingAudio
      : activeSession.status === 'accepted'
        ? p7.call.connecting
        : p7.call.connected;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={peerLabel || statusText}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-slate-950 text-white"
    >
      {/* Hidden audio element for audio-only playback */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Top Bar */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-slate-950/90 to-transparent px-4 py-4 sm:px-6">
        <div>
          <h2 className="text-lg font-semibold leading-tight">{peerLabel || 'Consultation'}</h2>
          <p className="text-xs text-slate-300">
            {statusText} · {formatCallDuration(elapsedSeconds)} · {qualityText}
          </p>
        </div>
        <AppLink
          to="/emergency"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-red-600/90 px-3 text-xs font-semibold text-white hover:bg-red-700"
        >
          <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
          {p7.emergencyCta}
        </AppLink>
      </header>

      {/* Honest TURN / Privacy Notice */}
      {turnNotice && (
        <div className="relative z-10 mx-4 rounded-xl border border-amber-400/40 bg-amber-950/80 px-4 py-2 text-xs text-amber-100 sm:mx-auto sm:max-w-xl">
          {turnNotice}
        </div>
      )}

      {/* Center Media Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        {isVideo ? (
          <>
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="h-full w-full object-cover"
            />
            {!remoteStream && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-300">
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-slate-800 text-2xl font-bold text-white">
                  {(peerLabel || 'C').slice(0, 1).toUpperCase()}
                </div>
                <p className="text-sm">{statusText}</p>
              </div>
            )}
            {/* Local camera preview */}
            <div className="absolute bottom-4 right-4 h-36 w-28 overflow-hidden rounded-2xl border border-white/25 bg-slate-900 shadow-lg sm:h-44 sm:w-32">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className={`h-full w-full object-cover ${cameraEnabled ? '' : 'opacity-0'}`}
              />
              {!cameraEnabled && (
                <div className="absolute inset-0 flex items-center justify-center text-slate-400">
                  <VideoOff className="h-6 w-6" aria-hidden="true" />
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center gap-4 p-8 text-center">
            <div className="flex h-28 w-28 items-center justify-center rounded-full bg-teal/20 text-4xl font-bold text-teal">
              {(peerLabel || 'C').slice(0, 1).toUpperCase()}
            </div>
            <div>
              <p className="text-xl font-semibold">{peerLabel}</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                {formatCallDuration(elapsedSeconds)}
              </p>
              <p className="mt-1 text-xs text-slate-400">{p7.call.privacySubtitle}</p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Accessible Call Controls */}
      <footer className="relative z-10 bg-gradient-to-t from-slate-950/95 to-transparent px-4 pb-8 pt-4">
        <div className="mx-auto flex max-w-lg flex-wrap items-center justify-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={audioMuted ? p7.call.unmuteMic : p7.call.muteMic}
            className={`flex min-h-14 min-w-14 flex-col items-center justify-center rounded-full px-3 text-xs font-medium cursor-pointer transition ${
              audioMuted
                ? 'bg-white text-slate-950'
                : 'bg-slate-800 text-white hover:bg-slate-700'
            }`}
          >
            {audioMuted ? (
              <MicOff className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Mic className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          {isVideo && (
            <button
              type="button"
              onClick={toggleCamera}
              aria-label={cameraEnabled ? p7.call.turnOffCam : p7.call.turnOnCam}
              className={`flex min-h-14 min-w-14 flex-col items-center justify-center rounded-full px-3 text-xs font-medium cursor-pointer transition ${
                !cameraEnabled
                  ? 'bg-white text-slate-950'
                  : 'bg-slate-800 text-white hover:bg-slate-700'
              }`}
            >
              {cameraEnabled ? (
                <Video className="h-5 w-5" aria-hidden="true" />
              ) : (
                <VideoOff className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          )}

          {canSwitchCamera && (
            <button
              type="button"
              onClick={() => void switchCamera()}
              aria-label={p7.call.switchCamera}
              className="flex min-h-14 min-w-14 flex-col items-center justify-center rounded-full bg-slate-800 px-3 text-xs font-medium text-white hover:bg-slate-700 cursor-pointer"
            >
              <SwitchCamera className="h-5 w-5" aria-hidden="true" />
            </button>
          )}

          {canSelectSpeaker && (
            <button
              type="button"
              onClick={handleToggleSpeaker}
              aria-label={speakerEnabled ? p7.call.speakerOn : p7.call.speakerDefault}
              className={`flex min-h-14 min-w-14 flex-col items-center justify-center rounded-full px-3 text-xs font-medium cursor-pointer ${
                speakerEnabled
                  ? 'bg-slate-800 text-white hover:bg-slate-700'
                  : 'bg-white text-slate-950'
              }`}
            >
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => void endActiveCall()}
            aria-label={p7.call.endCall}
            className="flex min-h-14 items-center gap-2 rounded-full bg-red-600 px-6 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer"
          >
            <PhoneOff className="h-5 w-5" aria-hidden="true" />
            <span>{p7.call.endCall}</span>
          </button>
        </div>
        <p className="mt-3 text-center text-xs text-slate-400">{p7.noRecordingNotice}</p>
      </footer>
    </div>
  );
}
