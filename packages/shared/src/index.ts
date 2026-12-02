export const GAME_NAME = 'Toot Tube';

/** Port of the Colyseus server. */
export const SERVER_PORT = 2567;

/** Name of the room registered on the server. */
export const ROOM_NAME = 'raft';

export const MAX_PLAYERS = 4;

/** Seats: 0 = top, 1 = right, 2 = bottom, 3 = left. */
export type SeatIndex = 0 | 1 | 2 | 3;

/** Fixed key for each seat (the key belongs to the seat, not to a screen direction). */
export const SEAT_KEYS = ['W', 'D', 'S', 'A'] as const satisfies readonly string[];

export * from './config.ts';
export * from './level.ts';
export * from './physics.ts';
export * from './run.ts';
export * from './seats.ts';
export * from './protocol.ts';
export * from './characters.ts';

import type { LevelData } from './level.ts';
import river01 from '../levels/river-01.json' with { type: 'json' };

export const LEVELS: readonly LevelData[] = [river01];
