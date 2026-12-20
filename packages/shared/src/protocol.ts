import type { Difficulty } from './config.ts';
import type { RunEvent, RunPhase } from './run.ts';

/** Room flow: lobby → playing → finished → (restart → playing) or (lobby). */
export type RoomPhase = 'lobby' | 'playing' | 'finished';

export interface PlayerView {
  name: string;
  /** Index into the client's animal looks (0 .. LOOK_COUNT - 1). */
  look: number;
  /** Joined the voice chat. */
  voice: boolean;
  /** Muted their own microphone. */
  micMuted: boolean;
}

/** Plain shape of the synced room state, as the client reads it. */
export interface RoomStateView {
  phase: RoomPhase;
  hostId: string;
  difficulty: Difficulty;
  levelId: string;
  runPhase: RunPhase;
  timeMs: number;
  checkpoint: number;
  pops: number;
  raft: { x: number; y: number; angle: number; vx: number; vy: number; va: number };
  seats: ArrayLike<{ owner: string; holding: boolean }> & Iterable<{ owner: string; holding: boolean }>;
  players: { get(id: string): PlayerView | undefined; forEach(cb: (p: PlayerView, id: string) => void): void; size: number };
}

/** Client → server messages. */
export interface ClientMessages {
  /** Start or stop farting on one of your seats. */
  hold: { seat: number; on: boolean };
  /** Pick your animal and coat. */
  setLook: { look: number };
  /** Voice chat: join, leave, mute your microphone. */
  voiceJoin: Record<string, never>;
  voiceLeave: Record<string, never>;
  voiceMute: { muted: boolean };
  /** WebRTC signaling for another player, relayed by the server as-is. */
  signal: { to: string; data: unknown };
  /** Voice chat: ask the server for the ICE servers (STUN/TURN) to use. */
  getIce: Record<string, never>;
  /** Host only. */
  setDifficulty: { difficulty: Difficulty };
  /** Host only, in the lobby: pick the level (an id from LEVELS). */
  setLevel: { levelId: string };
  /** Host only: lobby → race. */
  start: Record<string, never>;
  /** Host only: race again from the start. */
  restart: Record<string, never>;
  /** Host only: back to the lobby. */
  lobby: Record<string, never>;
}

/** Server → client: race events (pop, checkpoint, finish, hard impacts...). */
export const RACE_EVENT = 'race';
export type RaceEventMessage = RunEvent;

/** Server → client: a WebRTC signaling message from another player. */
export const SIGNAL = 'signal';
export interface SignalMessage {
  from: string;
  data: unknown;
}
/** Server → client: the ICE servers (STUN, and TURN with short-lived credentials) for voice. */
export const ICE = 'ice';
/** Same shape as the browser's RTCIceServer (the server has no DOM types). */
export interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}
export interface IceMessage {
  iceServers: IceServer[];
}

/** Largest signaling payload the server relays (SDP offers are a few KB). */
export const MAX_SIGNAL_BYTES = 16_000;

/** Impacts slower than this are not broadcast (they are too soft to hear). */
export const MIN_BROADCAST_IMPACT = 120;

/** Number of characters (animal looks). The visuals live in the client. */
export const LOOK_COUNT = 11;

export interface JoinOptions {
  name?: string;
  look?: number;
}

export function sanitizeLook(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < LOOK_COUNT ? value : fallback;
}

export const MAX_NAME_LENGTH = 16;
