import { schema, t } from '@colyseus/schema';
import { LEVELS } from '@toot/shared';

export const Player = schema({
  name: t.string(),
  /** Animal look index (see LOOK_COUNT in shared). */
  look: t.uint8().default(0),
  voice: t.boolean().default(false),
  micMuted: t.boolean().default(false),
}, 'Player');

export const Seat = schema({
  /** sessionId of the player controlling this seat, '' = nobody. */
  owner: t.string().default(''),
  holding: t.boolean().default(false),
}, 'Seat');

export const Raft = schema({
  x: t.float32(),
  y: t.float32(),
  angle: t.float32(),
  vx: t.float32(),
  vy: t.float32(),
  va: t.float32(),
}, 'Raft');

export const RaftState = schema({
  /** 'lobby' | 'playing' | 'finished' */
  phase: t.string().default('lobby'),
  hostId: t.string().default(''),
  /** 'easy' | 'normal' | 'hard' | 'chaos' */
  difficulty: t.string().default('normal'),
  levelId: t.string().default(LEVELS[0]!.id),
  /** RunPhase from shared: 'ready' | 'running' | 'popped' | 'finished' */
  runPhase: t.string().default('ready'),
  timeMs: t.float64().default(0),
  checkpoint: t.int8().default(-1),
  pops: t.uint16().default(0),
  raft: t.ref(Raft),
  seats: t.array(Seat),
  players: t.map(Player),
}, 'RaftState');

export type RaftStateType = InstanceType<typeof RaftState>;
