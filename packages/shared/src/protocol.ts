import type { Difficulty } from './config.ts';
import type { RunEvent, RunPhase } from './run.ts';

/** Room flow: lobby → playing → finished → (restart → playing) or (lobby). */
export type RoomPhase = 'lobby' | 'playing' | 'finished';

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
  players: { get(id: string): { name: string } | undefined; forEach(cb: (p: { name: string }, id: string) => void): void; size: number };
}

/** Client → server messages. */
export interface ClientMessages {
  /** Start or stop farting on one of your seats. */
  hold: { seat: number; on: boolean };
  /** Host only. */
  setDifficulty: { difficulty: Difficulty };
  /** Host only: lobby → race. */
  start: Record<string, never>;
  /** Host only: race again from the start. */
  restart: Record<string, never>;
  /** Host only: back to the lobby. */
  lobby: Record<string, never>;
}

/** Server → client: race events (pop, checkpoint, finish...). Impacts are not sent. */
export const RACE_EVENT = 'race';
export type RaceEventMessage = Exclude<RunEvent, { type: 'impact' }>;

export interface JoinOptions {
  name?: string;
}

export const MAX_NAME_LENGTH = 16;
