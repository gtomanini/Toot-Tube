import {
  DIFFICULTIES,
  levelById,
  RACE_EVENT,
  SEAT_KEYS,
  seatLookIndices,
  type Difficulty,
  type RaceEventMessage,
  type RaftBody,
  type RoomStateView,
  type RunEvent,
  type RunPhase,
  type SeatStats,
} from '@toot/shared';
import { playerName, t } from '../i18n.ts';
import type { GameRoom } from '../net.ts';
import type { KeyHint } from '../ui/hud.ts';
import type { RaceDriver, SeatView } from './driver.ts';
import { seatLooks } from '../render/looks.ts';
import { LOOKS, type AnimalLook } from '../render/animals.ts';
import type { ResultRow } from '../ui/results.ts';
import type { VoiceChat } from '../voice/voice.ts';

/** How far behind the newest server state we draw, so we always have two states to blend. */
const INTERP_DELAY_MS = 100;
const MAX_SNAPSHOTS = 20;

interface Snapshot {
  t: number;
  timeMs: number;
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  va: number;
}

/**
 * Online race: the server runs the physics. We send only "hold/release" for our seats,
 * draw the tube slightly in the past (interpolated), and react to our own keys instantly.
 */
export class OnlineDriver implements RaceDriver {
  readonly mode = 'online' as const;
  private snapshots: Snapshot[] = [];
  private events: RunEvent[] = [];
  private sent = [false, false, false, false];
  private localHeld = [false, false, false, false];
  private poseTimeMs = 0;
  private pose: RaftBody = { x: 0, y: 0, angle: 0, vx: 0, vy: 0, va: 0 };
  private unsubscribeEvents: () => void;
  private readonly onState = () => this.pushSnapshot();

  constructor(private room: GameRoom, private voice: VoiceChat | null = null) {
    this.room.onStateChange(this.onState);
    this.unsubscribeEvents = this.room.onMessage(RACE_EVENT, (e: RaceEventMessage) => {
      // A respawn teleports the tube: do not blend across the jump.
      if (e.type === 'respawn') this.snapshots = [];
      this.events.push(e);
    });
    this.pushSnapshot();
  }

  private get state(): RoomStateView {
    return this.room.state as unknown as RoomStateView;
  }

  private pushSnapshot() {
    const r = this.state.raft;
    if (!r) return;
    this.snapshots.push({ t: performance.now(), timeMs: this.state.timeMs, x: r.x, y: r.y, angle: r.angle, vx: r.vx, vy: r.vy, va: r.va });
    if (this.snapshots.length > MAX_SNAPSHOTS) this.snapshots.shift();
  }

  private isMine(index: number) {
    return this.state.seats[index]?.owner === this.room.sessionId;
  }

  update(_dt: number, keys: readonly boolean[]): RunEvent[] {
    const racing = this.state.phase === 'playing' && (this.state.runPhase === 'ready' || this.state.runPhase === 'running');
    for (let i = 0; i < 4; i++) {
      const want = racing && this.isMine(i) && !!keys[i];
      this.localHeld[i] = want;
      if (want !== this.sent[i]) {
        this.sent[i] = want;
        this.room.send('hold', { seat: i, on: want });
      }
    }
    this.interpolate();
    const out = this.events;
    this.events = [];
    return out;
  }

  private interpolate() {
    const snaps = this.snapshots;
    if (snaps.length === 0) {
      const r = this.state.raft;
      this.poseTimeMs = this.state.timeMs;
      Object.assign(this.pose, { x: r.x, y: r.y, angle: r.angle, vx: r.vx, vy: r.vy, va: r.va });
      return;
    }
    const target = performance.now() - INTERP_DELAY_MS;
    let a = snaps[0]!;
    let b = a;
    for (let i = 0; i < snaps.length; i++) {
      if (snaps[i]!.t <= target) a = snaps[i]!;
      if (snaps[i]!.t >= target) {
        b = snaps[i]!;
        break;
      }
      b = snaps[i]!;
    }
    const span = b.t - a.t;
    const k = span > 0 ? Math.min(1, Math.max(0, (target - a.t) / span)) : 1;
    const lerp = (p: number, q: number) => p + (q - p) * k;
    this.poseTimeMs = lerp(a.timeMs, b.timeMs);
    this.pose.x = lerp(a.x, b.x);
    this.pose.y = lerp(a.y, b.y);
    this.pose.angle = lerp(a.angle, b.angle);
    this.pose.vx = lerp(a.vx, b.vx);
    this.pose.vy = lerp(a.vy, b.vy);
    this.pose.va = lerp(a.va, b.va);
  }

  body() { return this.pose; }
  phase() { return this.state.runPhase as RunPhase; }
  timeMs() { return this.state.timeMs; }
  drawTimeMs() { return this.poseTimeMs; }
  checkpoint() { return this.state.checkpoint; }
  pops() { return this.state.pops; }
  level() { return levelById(this.state.levelId); }
  difficulty() { return this.state.difficulty as Difficulty; }
  cfg() { return DIFFICULTIES[this.difficulty()] ?? DIFFICULTIES.normal; }

  seat(index: number): SeatView {
    const s = this.state.seats[index];
    const mine = this.isMine(index);
    const speaking = !!s?.owner && !!this.voice?.isSpeaking(s.owner);
    if (mine) return { mine, holding: !!this.localHeld[index], label: SEAT_KEYS[index] ?? '', speaking };
    const name = s?.owner ? this.state.players.get(s.owner)?.name ?? '' : '';
    return { mine, holding: !!s?.holding, label: playerName(name).slice(0, 10), speaking };
  }

  looks(): AnimalLook[] {
    const owners = Array.from(this.state.seats).map((s) => s.owner);
    return seatLooks(owners, (id) => this.state.players.get(id)?.look);
  }

  private get isHost() {
    return this.state.hostId === this.room.sessionId;
  }

  hudInfo() {
    const keys = [0, 1, 2, 3].filter((i) => this.isMine(i)).map((i) => SEAT_KEYS[i]!);
    const hints: KeyHint[] = this.isHost
      ? [{ key: 'R', label: t().restart }, { key: 'L', label: t().lobby }, { key: 'Esc', label: t().leave }]
      : [{ key: 'Esc', label: t().leave }];
    if (this.voice?.joined) hints.push({ key: 'V', label: this.voice.isMicMuted ? t().micOff : t().micOn, off: this.voice.isMicMuted });
    return { room: this.room.roomId, players: this.state.players.size, keys, hints };
  }

  results(stats: readonly SeatStats[]): ResultRow[] {
    const owners = Array.from(this.state.seats).map((s) => s.owner);
    const ids = [...new Set(owners.filter(Boolean))];
    if (ids.length < 2) {
      // One player holds all the seats: compare the animals instead.
      const looks = seatLookIndices(owners, (id) => this.state.players.get(id)?.look);
      return stats.map((s, i) => ({ name: LOOKS[looks[i]!]?.name ?? '', look: looks[i]!, me: false, stats: s }));
    }
    return ids.map((id) => {
      const total: SeatStats = { fartSeconds: 0, distance: 0, bumps: 0, pops: 0 };
      owners.forEach((owner, i) => {
        const s = stats[i];
        if (owner !== id || !s) return;
        total.fartSeconds += s.fartSeconds;
        total.distance += s.distance;
        total.bumps += s.bumps;
        total.pops += s.pops;
      });
      const player = this.state.players.get(id);
      return { name: playerName(player?.name ?? ''), look: player?.look ?? 0, me: id === this.room.sessionId, stats: total };
    });
  }

  victoryHint() {
    return this.isHost ? t().hostAgain : t().waitingHost;
  }

  canRestart() { return this.isHost; }
  canGoToLobby() { return this.isHost; }
  micState() {
    if (!this.voice?.joined) return 'none' as const;
    return this.voice.isMicMuted ? 'muted' as const : 'on' as const;
  }
  toggleMic() { this.voice?.toggleMic(); }

  restart() {
    if (this.isHost) this.room.send('restart', {});
  }

  toLobby() {
    if (this.isHost) this.room.send('lobby', {});
  }

  leave() {
    void this.room.leave();
  }

  destroy() {
    this.room.onStateChange.remove(this.onState);
    this.unsubscribeEvents();
    try {
      for (let i = 0; i < 4; i++) {
        if (this.sent[i]) this.room.send('hold', { seat: i, on: false });
      }
    } catch {
      // The connection is already closed: nothing to release.
    }
  }
}

