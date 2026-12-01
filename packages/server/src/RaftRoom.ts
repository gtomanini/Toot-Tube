import { Room, type Client } from '@colyseus/core';
import { MAX_PLAYERS } from '@toot/shared';
import { Player, RaftState, type RaftStateType } from './schema.ts';

interface JoinOptions {
  name?: string;
}

export class RaftRoom extends Room<{ state: RaftStateType }> {
  override maxClients = MAX_PLAYERS;
  override state = new RaftState();

  override onJoin(client: Client, options?: JoinOptions) {
    const name = (options?.name ?? '').trim().slice(0, 16) || `Player ${this.state.players.size + 1}`;
    this.state.players.set(client.sessionId, new Player({ name }));
    console.log(`[${this.roomId}] joined: ${name} (${this.state.players.size}/${MAX_PLAYERS})`);
  }

  override onLeave(client: Client) {
    this.state.players.delete(client.sessionId);
    console.log(`[${this.roomId}] left: ${client.sessionId} (${this.state.players.size}/${MAX_PLAYERS})`);
  }
}
