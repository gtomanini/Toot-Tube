import { schema, t } from '@colyseus/schema';

export const Player = schema({
  name: t.string(),
}, 'Player');

export const RaftState = schema({
  phase: t.string().default('lobby'),
  players: t.map(Player),
}, 'RaftState');

export type RaftStateType = InstanceType<typeof RaftState>;
