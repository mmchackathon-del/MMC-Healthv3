import { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Send, Square, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  detectMediaCapabilities,
  formatVoiceDuration,
  mapMediaErrorToFriendlyMessage,
  MAX_VOICE_SECONDS,
} from '../../utils/chatUtils';
import { Button } from '../ui/Button';

interface VoiceRecorderProps {
  onSend: (blob: Blob, durationSeconds: number) => Promise<void>;
  onCancel: () => void;
  uploading?: boolean;
}

export function VoiceRecorder({ onSend, onCancel, uploading = false }: VoiceRecorderProps) {
  const { p7 } = useApp();
  const caps = detectMediaCapabilities();

  const [state, setState] = useState<'idle' | 'recording' | 'paused' | 'preview'>('idle');
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimer();
      stopTracks();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const startTimer = () => {
    clearTimer();
    timerRef.current = window.setInterval(() => {
      setDuration((prev) => {
        if (prev + 1 >= MAX_VOICE_SECONDS) {
          recorderRef.current?.stop();
          return MAX_VOICE_SECONDS;
        }
        return prev + 1;
      });
    }, 1000);
  };

  const handleStart = async () => {
    setError(null);
    if (!caps.hasMediaRecorder || !caps.hasGetUserMedia) {
      setError(p7.voice.unsupported);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      setDuration(0);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        clearTimer();
        stopTracks();
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setPreviewUrl(url);
        setState('preview');
      };

      recorder.start();
      setState('recording');
      startTimer();
    } catch (err) {
      setError(mapMediaErrorToFriendlyMessage(err) || p7.voice.permissionDenied);
    }
  };

  const handlePauseResume = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      clearTimer();
      setState('paused');
    } else if (rec.state === 'paused') {
      rec.resume();
      startTimer();
      setState('recording');
    }
  };

  const handleStop = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleDiscard = () => {
    clearTimer();
    stopTracks();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setAudioBlob(null);
    setDuration(0);
    setIsPlaying(false);
    setState('idle');
  };

  const togglePreviewPlay = () => {
    const el = audioElRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-surface-subtle p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Mic className="h-4 w-4 text-brand" aria-hidden="true" />
          <span>{p7.voice.recordTitle}</span>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close voice recorder"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface hover:text-ink cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {error && (
        <p className="mt-2 rounded-lg border border-emergency/30 bg-emergency-soft p-2.5 text-xs text-emergency">
          {error}
        </p>
      )}

      {!caps.hasMediaRecorder || !caps.hasGetUserMedia ? (
        <p className="mt-2 text-xs text-ink-muted">{p7.voice.unsupported}</p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-sm font-semibold tabular-nums text-ink">
              {formatVoiceDuration(duration)}
            </span>
            <span className="text-xs text-ink-muted">
              {state === 'recording'
                ? p7.voice.recording
                : state === 'paused'
                  ? p7.voice.paused
                  : p7.voice.maxDurationNote}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {state === 'idle' && (
              <Button size="sm" onClick={() => void handleStart()}>
                <Mic className="h-4 w-4" aria-hidden="true" />
                {p7.voice.startRecording}
              </Button>
            )}

            {(state === 'recording' || state === 'paused') && (
              <>
                <Button size="sm" variant="outline" onClick={handlePauseResume}>
                  {state === 'recording' ? (
                    <>
                      <Pause className="h-4 w-4" aria-hidden="true" />
                      {p7.voice.pause}
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" aria-hidden="true" />
                      {p7.voice.resume}
                    </>
                  )}
                </Button>
                <Button size="sm" variant="emergency" onClick={handleStop}>
                  <Square className="h-4 w-4" aria-hidden="true" />
                  {p7.voice.stopRecording}
                </Button>
              </>
            )}

            {state === 'preview' && previewUrl && audioBlob && (
              <>
                <audio
                  ref={audioElRef}
                  src={previewUrl}
                  onEnded={() => setIsPlaying(false)}
                  className="hidden"
                />
                <Button size="sm" variant="outline" onClick={togglePreviewPlay}>
                  {isPlaying ? (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden="true" />
                  )}
                  {p7.voice.playPreview}
                </Button>
                <Button size="sm" variant="ghost" onClick={handleDiscard} disabled={uploading}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {p7.voice.discard}
                </Button>
                <Button
                  size="sm"
                  disabled={uploading}
                  onClick={() => void onSend(audioBlob, duration)}
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {uploading ? p7.chat.uploading : p7.voice.sendVoice}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
