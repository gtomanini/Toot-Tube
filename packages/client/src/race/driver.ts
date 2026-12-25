import type { Difficulty, LevelData, PhysicsConfig, RaftBody, RunEvent, RunPhase, SeatStats } from '@toot/shared';
import type { AnimalLook } from '../render/animals.ts';
import type { KeyHint } from '../ui/hud.ts';
import type { ResultRow } from '../ui/results.ts';

export interface SeatView {
  /** Controlled by this player. */
  mine: boolean;
  holding: boolean;
  /** Key letter for my seats, player name for the others. */
  label: string;
  /** The seat's player is talking in the voice chat. */
  speaking?: boolean;
}

/**
 * What the game scene needs from a race, solo or online. The scene only draws and reads keys;
 * the driver owns the simulation (solo) or talks to the server (online).
 */
export interface RaceDriver {
  readonly mode: 'solo' | 'online';
  /** `keys` = which of W D S A are down, in seat order. Returns the race events since last call. */
  update(dt: number, keys: readonly boolean[]): RunEvent[];
  /** Pose to draw this frame (interpolated when online). */
  body(): RaftBody;
  /** The level being raced. */
  level(): LevelData;
  phase(): RunPhase;
  timeMs(): number;
  /** Race clock that matches the drawn pose (interpolated when online), for the moving obstacles. */
  drawTimeMs(): number;
  checkpoint(): number;
  pops(): number;
  difficulty(): Difficulty;
  cfg(): PhysicsConfig;
  seat(index: number): SeatView;
  /** Animal drawn on each seat. */
  looks(): AnimalLook[];
  /** HUD parts that depend on the mode: room, keys and key hints. */
  hudInfo(): { room?: string; players?: number; keys: string[]; hints: KeyHint[] };
  /** Lines of the final scoreboard, from the stats of each seat. */
  results(stats: readonly SeatStats[]): ResultRow[];
  /** Line shown on the victory screen under the results. */
  victoryHint(): string;
  /** Whether this player may restart the race (solo, or the online host). */
  canRestart(): boolean;
  /** Whether this player may send everyone back to the lobby (online host). */
  canGoToLobby(): boolean;
  /** Voice chat microphone: none = not in voice. */
  micState(): 'none' | 'on' | 'muted';
  toggleMic(): void;
  /** R key. */
  restart(): void;
  /** L key (online host only). */
  toLobby(): void;
  /** Esc key: leave the race (and the room). */
  leave(): void;
  destroy(): void;
}
