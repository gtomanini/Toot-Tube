import { defineRoom, defineServer } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { GAME_NAME, ROOM_NAME, SERVER_PORT } from '@toot/shared';
import { RaftRoom } from './RaftRoom.ts';

const server = defineServer({
  // The default 4 KB limit disconnects a player whose WebRTC offer (SDP) is larger than that.
  transport: new WebSocketTransport({ maxPayload: 32 * 1024 }),
  rooms: {
    [ROOM_NAME]: defineRoom(RaftRoom),
  },
});

// Not PORT: dev tools often set PORT for the web client, which would clash.
const port = Number(process.env.GAME_SERVER_PORT) || SERVER_PORT;
await server.listen(port);
console.log(`${GAME_NAME} · server listening on ws://localhost:${port}`);
if (process.env.COLYSEUS_LATENCY) console.log(`Simulating ${process.env.COLYSEUS_LATENCY} ms of round-trip latency`);
