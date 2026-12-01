import Phaser from 'phaser';
import { CloseCode } from '@colyseus/sdk';
import { LEVELS, type RoomStateView } from '@toot/shared';
import { createRoom, describeJoinError, joinRoom, type GameRoom } from './net.ts';
import { Overlay } from './ui/overlay.ts';
import { SoloDriver } from './race/solo.ts';
import { OnlineDriver } from './race/online.ts';
import type { RaceDriver } from './race/driver.ts';

/** Moves between menu, lobby and race, and owns the connection to the room. */
export class App {
  private overlay = new Overlay();
  private room: GameRoom | null = null;
  private racing = false;
  private lobbySignature = '';

  constructor(private game: Phaser.Game) {}

  start() {
    this.showMenu();
  }

  private showMenu(error = '') {
    this.endRace();
    this.lobbySignature = '';
    this.overlay.showMenu({
      solo: () => {
        this.overlay.hide();
        this.startRace(new SoloDriver(LEVELS[0]!, () => this.showMenu()));
      },
      create: (name, look) => this.connect(() => createRoom({ name, look })),
      join: (code, name, look) => this.connect(() => joinRoom(code, { name, look })),
    }, error);
  }

  private async connect(open: () => Promise<GameRoom>) {
    try {
      this.attachRoom(await open());
    } catch (err) {
      console.error(err);
      this.showMenu(describeJoinError(err));
    }
  }

  private attachRoom(room: GameRoom) {
    this.room = room;
    room.onStateChange(() => this.onRoomState());
    room.onLeave((code: number) => {
      if (this.room !== room) return;
      this.room = null;
      this.showMenu(code === CloseCode.CONSENTED ? '' : 'You were disconnected from the room.');
    });
    this.onRoomState();
  }

  private onRoomState() {
    const room = this.room;
    if (!room) return;
    const state = room.state as unknown as RoomStateView;
    if (!state.players) return;

    if (state.phase === 'lobby') {
      if (this.racing) this.endRace();
      // Only rebuild the lobby when something it shows has changed.
      const seats = Array.from(state.seats).map((s) => s.owner).join();
      const names: string[] = [];
      state.players.forEach((p, id) => names.push(`${id}:${p.name}:${p.look}`));
      const signature = `${state.hostId}|${state.difficulty}|${seats}|${names.join()}`;
      if (signature === this.lobbySignature) return;
      this.lobbySignature = signature;
      this.overlay.showLobby(state, room.sessionId, room.roomId, {
        setLook: (look) => room.send('setLook', { look }),
        setDifficulty: (difficulty) => room.send('setDifficulty', { difficulty }),
        start: () => room.send('start', {}),
        leave: () => void room.leave(),
      });
    } else if (!this.racing) {
      this.lobbySignature = '';
      this.overlay.hide();
      this.startRace(new OnlineDriver(room));
    }
  }

  private startRace(driver: RaceDriver) {
    this.racing = true;
    this.game.scene.stop('backdrop');
    this.game.scene.start('game', { driver });
  }

  private endRace() {
    if (this.racing) this.game.scene.stop('game');
    this.racing = false;
    if (!this.game.scene.isActive('backdrop')) this.game.scene.start('backdrop');
  }
}
