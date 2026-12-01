import { defineRoom, defineServer } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { GAME_NAME, ROOM_NAME, SERVER_PORT } from '@toot/shared';
import { RaftRoom } from './RaftRoom.ts';

const server = defineServer({
  transport: new WebSocketTransport(),
  rooms: {
    [ROOM_NAME]: defineRoom(RaftRoom),
  },
});

await server.listen(SERVER_PORT);
console.log(`${GAME_NAME} · server listening on ws://localhost:${SERVER_PORT}`);
