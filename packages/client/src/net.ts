import { Client, type Room } from '@colyseus/sdk';
import { ROOM_NAME, SERVER_PORT } from '@toot/shared';

const endpoint = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.hostname}:${SERVER_PORT}`;
const client = new Client(endpoint);

export function joinRaft(name?: string): Promise<Room> {
  return client.joinOrCreate(ROOM_NAME, { name });
}
