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
export * from './obstacles.ts';
export * from './stats.ts';
export * from './physics.ts';
export * from './run.ts';
export * from './seats.ts';
export * from './protocol.ts';
export * from './characters.ts';

import type { LevelData } from './level.ts';
import river01 from '../levels/river-01.json' with { type: 'json' };
import river02 from '../levels/river-02.json' with { type: 'json' };
import river03 from '../levels/river-03.json' with { type: 'json' };
import river04 from '../levels/river-04.json' with { type: 'json' };
import river05 from '../levels/river-05.json' with { type: 'json' };
import river06 from '../levels/river-06.json' with { type: 'json' };
import river07 from '../levels/river-07.json' with { type: 'json' };
import river08 from '../levels/river-08.json' with { type: 'json' };
import river09 from '../levels/river-09.json' with { type: 'json' };
import river10 from '../levels/river-10.json' with { type: 'json' };
import river11 from '../levels/river-11.json' with { type: 'json' };

/** Every level, in play order (roughly easiest first). */
export const LEVELS: readonly LevelData[] = [river01, river02, river03, river04, river05, river06,
  river07, river08, river09, river10, river11];

/** The level with this id, or the first one. */
export function levelById(id: string): LevelData {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0]!;
}
