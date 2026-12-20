import { defineRoom, defineServer } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { GAME_NAME, ROOM_NAME, SERVER_PORT } from '@toot/shared';
import { RaftRoom } from './RaftRoom.ts';
import { iceProvider } from './ice.ts';

const server = defineServer({
  // The default 4 KB limit disconnects a player whose WebRTC offer (SDP) is larger than that.
  transport: new WebSocketTransport({ maxPayload: 32 * 1024 }),
  rooms: {
    [ROOM_NAME]: defineRoom(RaftRoom),
  },
});

// In development PORT is ignored: dev tools often set it for the web client, which would clash.
// In production (NODE_ENV=production, e.g. on Render) the host's PORT is used.
const hostPort = process.env.NODE_ENV === 'production' ? Number(process.env.PORT) : 0;
const port = Number(process.env.GAME_SERVER_PORT) || hostPort || SERVER_PORT;
await server.listen(port);
console.log(`${GAME_NAME} · server listening on ws://localhost:${port}`);
console.log(`Voice chat ICE servers: ${iceProvider.describe()}`);
if (process.env.COLYSEUS_LATENCY) console.log(`Simulating ${process.env.COLYSEUS_LATENCY} ms of round-trip latency`);
