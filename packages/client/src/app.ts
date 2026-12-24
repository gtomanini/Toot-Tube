import Phaser from 'phaser';
import { CloseCode } from '@colyseus/sdk';
import { levelById, type RoomStateView } from '@toot/shared';
import { createRoom, describeJoinError, joinRoom, type GameRoom } from './net.ts';
import { t } from './i18n.ts';
import { Overlay, type VoiceView } from './ui/overlay.ts';
import { SoloDriver } from './race/solo.ts';
import { OnlineDriver } from './race/online.ts';
import type { RaceDriver } from './race/driver.ts';
import { VoiceChat } from './voice/voice.ts';

/** How often the lobby refreshes the "who is talking" highlight. */
const SPEAKING_REFRESH_MS = 120;

/** Moves between menu, lobby and race, and owns the connection to the room (and its voice chat). */
export class App {
  private overlay = new Overlay();
  private room: GameRoom | null = null;
  private voice: VoiceChat | null = null;
  private racing = false;
  private lobbySignature = '';

  constructor(private game: Phaser.Game) {
    // V mutes your microphone anywhere (lobby or race), except while typing in a text field.
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyV' || e.repeat || e.target instanceof HTMLInputElement) return;
      this.voice?.toggleMic();
    });
    window.setInterval(() => {
      const voice = this.voice;
      if (voice && !this.racing) this.overlay.updateSpeaking((id) => voice.isSpeaking(id));
    }, SPEAKING_REFRESH_MS);
  }

  start() {
    this.showMenu();
  }

  /** `error` is a function so that it is translated again if the language changes. */
  private showMenu(error: () => string = () => '') {
    this.endRace();
    this.lobbySignature = '';
    this.overlay.showMenu({
      solo: (levelId) => {
        this.overlay.hide();
        this.startRace(new SoloDriver(levelById(levelId), () => this.showMenu()));
      },
      create: (name, look) => this.connect(() => createRoom({ name, look })),
      join: (code, name, look) => this.connect(() => joinRoom(code, { name, look })),
      languageChanged: () => this.showMenu(error),
    }, error());
  }

  private async connect(open: () => Promise<GameRoom>) {
    try {
      this.attachRoom(await open());
    } catch (err) {
      console.error(err);
      this.showMenu(() => describeJoinError(err));
    }
  }

  private attachRoom(room: GameRoom) {
    this.room = room;
    this.voice = new VoiceChat(room, () => this.onRoomState(true));
    room.onStateChange(() => this.onRoomState());
    room.onLeave((code: number) => {
      if (this.room !== room) return;
      this.voice?.destroy();
      this.voice = null;
      this.room = null;
      this.showMenu(() => (code === CloseCode.CONSENTED ? '' : t().disconnected));
    });
    this.onRoomState();
  }

  private voiceView(): VoiceView {
    const v = this.voice;
    return {
      supported: VoiceChat.supported,
      joined: v?.joined ?? false,
      micMuted: v?.isMicMuted ?? false,
      error: v?.error ? t()[v.error] : '',
      isPeerMuted: (id) => v?.isPeerMuted(id) ?? false,
    };
  }

  /** `force` rebuilds the lobby even if the room state did not change (voice changes). */
  private onRoomState(force = false) {
    const room = this.room;
    if (!room) return;
    const state = room.state as unknown as RoomStateView;
    if (!state.players) return;
    this.voice?.sync();

    if (state.phase === 'lobby') {
      if (this.racing) this.endRace();
      // Only rebuild the lobby when something it shows has changed.
      const seats = Array.from(state.seats).map((s) => s.owner).join();
      const names: string[] = [];
      state.players.forEach((p, id) => names.push(`${id}:${p.name}:${p.look}:${p.voice}:${p.micMuted}`));
      const signature = `${state.hostId}|${state.difficulty}|${state.levelId}|${seats}|${names.join()}`;
      if (!force && signature === this.lobbySignature) return;
      this.lobbySignature = signature;
      const voice = this.voice;
      this.overlay.showLobby(state, room.sessionId, room.roomId, this.voiceView(), {
        setLook: (look) => room.send('setLook', { look }),
        setDifficulty: (difficulty) => room.send('setDifficulty', { difficulty }),
        setLevel: (levelId) => room.send('setLevel', { levelId }),
        start: () => room.send('start', {}),
        leave: () => void room.leave(),
        joinVoice: () => void voice?.join(),
        leaveVoice: () => voice?.leave(),
        toggleMic: () => voice?.toggleMic(),
        togglePeer: (id) => voice?.togglePeer(id),
        languageChanged: () => this.onRoomState(true),
      });
    } else if (!this.racing) {
      this.lobbySignature = '';
      this.overlay.hide();
      this.startRace(new OnlineDriver(room, this.voice));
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
