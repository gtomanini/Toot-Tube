import { SIGNAL, type RoomStateView, type SignalMessage } from '@toot/shared';
import type { GameRoom } from '../net.ts';

/**
 * Voice chat between the players of a room, peer to peer with WebRTC (a full mesh: with 4
 * players that is 6 connections). The game server only relays the signaling messages that
 * let two browsers find each other; the audio itself goes directly between players.
 *
 * Open mic: once you join, your microphone is live until you mute it (V).
 */

type Signal =
  | { type: 'offer' | 'answer'; sdp: string }
  | { type: 'ice'; candidate: RTCIceCandidateInit };

interface Peer {
  pc: RTCPeerConnection;
  audio: HTMLAudioElement;
  analyser: AnalyserNode | null;
  pendingIce: RTCIceCandidateInit[];
}

/** STUN finds a public route through most home routers. Stage 6 can add a TURN server here. */
function iceServers(): RTCIceServer[] {
  const custom = import.meta.env.VITE_ICE_SERVERS as string | undefined;
  if (custom) {
    try {
      return JSON.parse(custom) as RTCIceServer[];
    } catch {
      console.warn('VITE_ICE_SERVERS is not valid JSON; using the default STUN server.');
    }
  }
  return [{ urls: 'stun:stun.l.google.com:19302' }];
}

/** Microphone level (RMS) above which someone counts as speaking. */
const SPEAKING_LEVEL = 0.025;
/** Keep the speaking indicator on for a moment between words. */
const SPEAKING_HOLD_MS = 300;

export class VoiceChat {
  private local: MediaStream | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private peers = new Map<string, Peer>();
  private mutedPeers = new Set<string>();
  private lastLoud = new Map<string, number>();
  private ctx: AudioContext | null = null;
  private buffer = new Float32Array(512);
  private unsubscribe: () => void;
  private joining = false;
  private micMuted = false;

  joined = false;
  error = '';

  constructor(private room: GameRoom, private onChange: () => void) {
    this.unsubscribe = this.room.onMessage(SIGNAL, (m: SignalMessage) => {
      void this.onSignal(m.from, m.data as Signal);
    });
  }

  /** Browsers only give microphone access on HTTPS pages or localhost. */
  static get supported(): boolean {
    return Boolean(window.isSecureContext && typeof navigator.mediaDevices?.getUserMedia === 'function' && 'RTCPeerConnection' in window);
  }

  get isMicMuted() {
    return this.micMuted;
  }

  private get state(): RoomStateView {
    return this.room.state as unknown as RoomStateView;
  }

  async join() {
    if (this.joined || this.joining) return;
    this.joining = true;
    try {
      this.local = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
    } catch (err) {
      console.warn(err);
      this.error = err instanceof DOMException && err.name === 'NotAllowedError'
        ? 'Microphone access was blocked. Allow it in the browser to use voice chat.'
        : 'Could not open the microphone.';
      this.joining = false;
      this.onChange();
      return;
    }
    this.joining = false;
    this.joined = true;
    this.error = '';
    this.micMuted = false;
    this.localAnalyser = this.analyse(this.local);
    this.room.send('voiceJoin', {});
    this.sync();
    this.onChange();
  }

  leave(notify = true) {
    for (const id of [...this.peers.keys()]) this.closePeer(id);
    this.local?.getTracks().forEach((t) => t.stop());
    this.local = null;
    this.localAnalyser = null;
    const wasJoined = this.joined;
    this.joined = false;
    this.micMuted = false;
    if (notify && wasJoined) {
      try {
        this.room.send('voiceLeave', {});
      } catch {
        // Already disconnected.
      }
    }
    this.onChange();
  }

  toggleMic() {
    if (!this.local) return;
    this.micMuted = !this.micMuted;
    this.local.getAudioTracks().forEach((t) => { t.enabled = !this.micMuted; });
    this.room.send('voiceMute', { muted: this.micMuted });
    this.onChange();
  }

  /** Mute one other player, for you only. */
  togglePeer(id: string) {
    if (this.mutedPeers.has(id)) this.mutedPeers.delete(id);
    else this.mutedPeers.add(id);
    const peer = this.peers.get(id);
    if (peer) peer.audio.muted = this.mutedPeers.has(id);
    this.onChange();
  }

  isPeerMuted(id: string) {
    return this.mutedPeers.has(id);
  }

  /** Whether a player (you included) is talking right now, from the audio level. */
  isSpeaking(id: string): boolean {
    const me = id === this.room.sessionId;
    if (me && (this.micMuted || !this.joined)) return false;
    const analyser = me ? this.localAnalyser : this.peers.get(id)?.analyser;
    if (!analyser) return false;
    analyser.getFloatTimeDomainData(this.buffer);
    let sum = 0;
    for (const v of this.buffer) sum += v * v;
    const now = performance.now();
    if (Math.sqrt(sum / this.buffer.length) > SPEAKING_LEVEL) this.lastLoud.set(id, now);
    return now - (this.lastLoud.get(id) ?? -Infinity) < SPEAKING_HOLD_MS;
  }

  /**
   * Opens a connection to every other player in voice, and closes the ones that left.
   * To avoid both sides calling at once, the player with the smaller id makes the offer.
   */
  sync() {
    const me = this.room.sessionId;
    const wanted = new Set<string>();
    if (this.joined && this.state.players) {
      this.state.players.forEach((p, id) => {
        if (id !== me && p.voice) wanted.add(id);
      });
    }
    for (const id of [...this.peers.keys()]) if (!wanted.has(id)) this.closePeer(id);
    for (const id of wanted) {
      if (!this.peers.has(id) && me < id) void this.call(id);
    }
  }

  destroy() {
    this.leave(false);
    this.unsubscribe();
    void this.ctx?.close();
    this.ctx = null;
  }

  private send(to: string, data: Signal) {
    this.room.send('signal', { to, data });
  }

  private createPeer(id: string): Peer {
    const pc = new RTCPeerConnection({ iceServers: iceServers() });
    const audio = new Audio();
    audio.autoplay = true;
    audio.muted = this.mutedPeers.has(id);
    const peer: Peer = { pc, audio, analyser: null, pendingIce: [] };
    this.local?.getTracks().forEach((t) => pc.addTrack(t, this.local!));
    pc.ontrack = (e) => {
      const stream = e.streams[0] ?? new MediaStream([e.track]);
      audio.srcObject = stream;
      void audio.play().catch(() => {});
      peer.analyser = this.analyse(stream);
      this.onChange();
    };
    pc.onicecandidate = (e) => {
      if (e.candidate) this.send(id, { type: 'ice', candidate: e.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') console.warn(`Voice connection to ${id} failed (a TURN server may be needed).`);
      this.onChange();
    };
    this.peers.set(id, peer);
    return peer;
  }

  private async call(id: string) {
    const peer = this.createPeer(id);
    const offer = await peer.pc.createOffer();
    await peer.pc.setLocalDescription(offer);
    this.send(id, { type: 'offer', sdp: offer.sdp ?? '' });
  }

  private async onSignal(from: string, data: Signal) {
    if (!this.joined || !data || typeof data !== 'object') return;
    try {
      if (data.type === 'offer') {
        const peer = this.peers.get(from) ?? this.createPeer(from);
        await peer.pc.setRemoteDescription({ type: 'offer', sdp: data.sdp });
        await this.flushIce(peer);
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        this.send(from, { type: 'answer', sdp: answer.sdp ?? '' });
      } else if (data.type === 'answer') {
        const peer = this.peers.get(from);
        if (!peer) return;
        await peer.pc.setRemoteDescription({ type: 'answer', sdp: data.sdp });
        await this.flushIce(peer);
      } else if (data.type === 'ice') {
        const peer = this.peers.get(from);
        if (!peer) return;
        if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(data.candidate);
        else peer.pendingIce.push(data.candidate);
      }
    } catch (err) {
      console.warn('Voice signaling error', err);
    }
  }

  private async flushIce(peer: Peer) {
    for (const c of peer.pendingIce.splice(0)) await peer.pc.addIceCandidate(c);
  }

  private closePeer(id: string) {
    const peer = this.peers.get(id);
    if (!peer) return;
    peer.pc.close();
    peer.audio.srcObject = null;
    this.peers.delete(id);
    this.lastLoud.delete(id);
  }

  /** Taps a stream for its volume level (not connected to the speakers). */
  private analyse(stream: MediaStream): AnalyserNode | null {
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = this.buffer.length;
      this.ctx.createMediaStreamSource(stream).connect(analyser);
      return analyser;
    } catch {
      return null;
    }
  }
}
