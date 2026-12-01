import { Client, type Room } from '@colyseus/sdk';
import { ROOM_NAME, SERVER_PORT, normalizeRoomCode, type JoinOptions } from '@toot/shared';

/**
 * Where the game server is. In production it is set at build time with VITE_SERVER_URL
 * (e.g. wss://toot-tube-server.onrender.com). In development it is the same host, port 2567.
 */
const configured = (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim();
const endpoint = configured || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.hostname}:${SERVER_PORT}`;

/** Free hosting puts an idle server to sleep; the first connection can take up to a minute. */
export const SERVER_MAY_BE_ASLEEP = Boolean(configured);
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
