import { Client, type Room } from '@colyseus/sdk';
import { ROOM_NAME, SERVER_PORT, normalizeRoomCode, type JoinOptions } from '@toot/shared';

const endpoint = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.hostname}:${SERVER_PORT}`;
const client = new Client(endpoint);

export type GameRoom = Room;

export function createRoom(options: JoinOptions): Promise<GameRoom> {
  return client.create(ROOM_NAME, options);
}

export function joinRoom(code: string, options: JoinOptions): Promise<GameRoom> {
  return client.joinById(normalizeRoomCode(code), options);
}

/** Turns SDK/matchmaking errors into short, friendly text. */
export function describeJoinError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/locked/i.test(msg)) return 'That room is already racing. Wait for it to go back to the lobby.';
  if (/not found|invalid/i.test(msg)) return 'No room with that code.';
  if (/full|maxClients/i.test(msg)) return 'That room is full (4 players).';
  if (/fetch|network|ECONNREFUSED|websocket/i.test(msg)) return 'Could not reach the game server. Is it running?';
  return msg;
}
