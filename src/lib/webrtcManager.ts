import type { CallSignalType, CallType, ConnectionQuality, IceServerConfig } from '../types/database';
import { getIceConnectionQuality } from '../utils/chatUtils';

export interface WebRtcCallbacks {
  onRemoteStream: (stream: MediaStream) => void;
  onLocalStream: (stream: MediaStream) => void;
  onIceCandidate: (candidate: RTCIceCandidateInit) => void;
  onConnectionStateChange: (state: RTCPeerConnectionState, quality: ConnectionQuality) => void;
  onSignalError?: (message: string) => void;
}

/**
 * Real WebRTC peer connection wrapper with:
 * - ICE candidate buffering until remoteDescription is set
 * - Automatic ICE restart attempt on temporary disconnect
 * - Mute/unmute, camera toggle, facingMode switch, speaker sink support
 * - Zero recording enabled
 */
export class CareConnectWebRtcManager {
  private pc: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private facingMode: 'user' | 'environment' = 'user';
  private statsTimer: number | null = null;
  private callbacks: WebRtcCallbacks;
  private callType: CallType;

  constructor(callType: CallType, callbacks: WebRtcCallbacks) {
    this.callType = callType;
    this.callbacks = callbacks;
  }

  async initialize(iceServers: IceServerConfig[]): Promise<MediaStream> {
    this.localStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: this.callType === 'video' ? { facingMode: this.facingMode } : false,
    });
    this.callbacks.onLocalStream(this.localStream);

    this.pc = new RTCPeerConnection({ iceServers, iceCandidatePoolSize: 4 });
    this.remoteStream = new MediaStream();

    for (const track of this.localStream.getTracks()) {
      this.pc.addTrack(track, this.localStream);
    }

    this.pc.ontrack = (event) => {
      for (const track of event.streams[0]?.getTracks() ?? [event.track]) {
        if (this.remoteStream && !this.remoteStream.getTracks().some((t) => t.id === track.id)) {
          this.remoteStream.addTrack(track);
        }
      }
      if (this.remoteStream) {
        this.callbacks.onRemoteStream(this.remoteStream);
      }
    };

    this.pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.callbacks.onIceCandidate(event.candidate.toJSON());
      }
    };

    this.pc.onconnectionstatechange = () => {
      if (!this.pc) return;
      const state = this.pc.connectionState;
      const quality = getIceConnectionQuality(this.pc.iceConnectionState);
      this.callbacks.onConnectionStateChange(state, quality);
      if (state === 'disconnected') {
        try {
          this.pc.restartIce();
        } catch {
          // Ignore if browser rejects restart while closing
        }
      }
    };

    this.pc.oniceconnectionstatechange = () => {
      if (!this.pc) return;
      const quality = getIceConnectionQuality(this.pc.iceConnectionState);
      this.callbacks.onConnectionStateChange(this.pc.connectionState, quality);
    };

    this.startStatsMonitor();
    return this.localStream;
  }

  private startStatsMonitor(): void {
    if (typeof window === 'undefined') return;
    this.statsTimer = window.setInterval(async () => {
      if (!this.pc || this.pc.connectionState !== 'connected') return;
      try {
        const stats = await this.pc.getStats();
        let rttMs: number | null = null;
        stats.forEach((report) => {
          if (report.type === 'candidate-pair' && report.state === 'succeeded' && typeof report.currentRoundTripTime === 'number') {
            rttMs = report.currentRoundTripTime * 1000;
          }
        });
        this.callbacks.onConnectionStateChange(
          this.pc.connectionState,
          getIceConnectionQuality(this.pc.iceConnectionState, rttMs)
        );
      } catch {
        // Ignore transient stats errors
      }
    }, 4000);
  }

  async createOffer(): Promise<RTCSessionDescriptionInit> {
    if (!this.pc) throw new Error('Peer connection not initialized.');
    const offer = await this.pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: this.callType === 'video',
    });
    await this.pc.setLocalDescription(offer);
    return offer;
  }

  async handleSignal(type: CallSignalType, payload: Record<string, unknown>): Promise<RTCSessionDescriptionInit | null> {
    if (!this.pc) return null;

    if (type === 'offer' && typeof payload.sdp === 'string') {
      await this.pc.setRemoteDescription(new RTCSessionDescription(payload as unknown as RTCSessionDescriptionInit));
      await this.flushCandidates();
      const answer = await this.pc.createAnswer();
      await this.pc.setLocalDescription(answer);
      return answer;
    }

    if (type === 'answer' && typeof payload.sdp === 'string') {
      await this.pc.setRemoteDescription(new RTCSessionDescription(payload as unknown as RTCSessionDescriptionInit));
      await this.flushCandidates();
      return null;
    }

    if (type === 'ice_candidate' && payload.candidate) {
      const candidate = payload as RTCIceCandidateInit;
      if (this.pc.remoteDescription) {
        await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
      } else {
        this.pendingCandidates.push(candidate);
      }
    }

    return null;
  }

  private async flushCandidates(): Promise<void> {
    if (!this.pc) return;
    while (this.pendingCandidates.length > 0) {
      const next = this.pendingCandidates.shift();
      if (next) {
        try {
          await this.pc.addIceCandidate(new RTCIceCandidate(next));
        } catch {
          // Ignore stale ICE candidate
        }
      }
    }
  }

  setAudioMuted(muted: boolean): void {
    this.localStream?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
  }

  setCameraEnabled(enabled: boolean): void {
    this.localStream?.getVideoTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }

  async switchCamera(): Promise<boolean> {
    if (this.callType !== 'video' || !this.pc || !this.localStream) return false;
    const nextFacing = this.facingMode === 'user' ? 'environment' : 'user';
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { exact: nextFacing } },
      });
      const newTrack = nextStream.getVideoTracks()[0];
      if (!newTrack) return false;
      const sender = this.pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(newTrack);
      }
      this.localStream.getVideoTracks().forEach((t) => {
        t.stop();
        this.localStream?.removeTrack(t);
      });
      this.localStream.addTrack(newTrack);
      this.facingMode = nextFacing;
      this.callbacks.onLocalStream(this.localStream);
      return true;
    } catch {
      return false;
    }
  }

  dispose(): void {
    if (this.statsTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.statsTimer);
      this.statsTimer = null;
    }
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.remoteStream?.getTracks().forEach((t) => t.stop());
    this.localStream = null;
    this.remoteStream = null;
    this.pendingCandidates = [];
    if (this.pc) {
      this.pc.ontrack = null;
      this.pc.onicecandidate = null;
      this.pc.onconnectionstatechange = null;
      this.pc.oniceconnectionstatechange = null;
      this.pc.close();
      this.pc = null;
    }
  }
}
