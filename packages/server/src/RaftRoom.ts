import { Room, type Client } from '@colyseus/core';
import {
  DIFFICULTIES,
  FIXED_STEP,
  ICE,
  LEVELS,
  levelById,
  LOOK_COUNT,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MIN_BROADCAST_IMPACT,
  MAX_SIGNAL_BYTES,
  RACE_EVENT,
  SIGNAL,
  assignSeats,
  buildWorld,
  createRun,
  emptyStats,
  handOverSeats,
  poopSeats,
  randomRoomCode,
  sanitizeLook,
  seatLookIndices,
  stepRun,
  type Difficulty,
  type IceMessage,
  type JoinOptions,
  type LevelWorld,
  type RaceEventMessage,
  type RunState,
} from '@toot/shared';
import { Player, Raft, RaftState, Seat, type RaftStateType } from './schema.ts';
import { iceProvider } from './ice.ts';

/** A player may ask for the ICE servers at most this often. */
const ICE_REQUEST_GAP_MS = 5000;

const DIFFICULTY_IDS = Object.keys(DIFFICULTIES) as Difficulty[];

export class RaftRoom extends Room<{ state: RaftStateType }> {
  override maxClients = MAX_PLAYERS;
  override state = new RaftState();

  /** Player ids in join order (seat assignment depends on it). */
  private joinOrder: string[] = [];
  private world: LevelWorld = buildWorld(LEVELS[0]!);
  private run: RunState | null = null;
  /** Time of the last broadcast impact, to avoid flooding clients while scraping a bank. */
  private lastImpactMs = 0;
  /** When each player last asked for the ICE servers. */
  private iceRequests = new Map<string, number>();

  override messages = {
    hold: (client: Client, msg: unknown) => {
      const { seat, on } = (msg ?? {}) as { seat?: unknown; on?: unknown };
      if (typeof seat !== 'number' || !Number.isInteger(seat) || seat < 0 || seat > 3) return;
      const s = this.state.seats[seat];
      if (!s || s.owner !== client.sessionId) return;
      s.holding = this.state.phase === 'playing' && on === true;
    },
    setLook: (client: Client, msg: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (player) player.look = sanitizeLook((msg as { look?: unknown } | null)?.look, player.look);
    },
    voiceJoin: (client: Client) => {
      const player = this.state.players.get(client.sessionId);
      if (player) player.voice = true;
    },
    voiceLeave: (client: Client) => {
      const player = this.state.players.get(client.sessionId);
      if (player) {
        player.voice = false;
        player.micMuted = false;
      }
    },
    voiceMute: (client: Client, msg: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (player) player.micMuted = (msg as { muted?: unknown } | null)?.muted === true;
    },
    // Voice chat: TURN credentials go only to players in a room, never into the public page.
    getIce: (client: Client) => {
      const now = Date.now();
      if (now - (this.iceRequests.get(client.sessionId) ?? -Infinity) < ICE_REQUEST_GAP_MS) return;
      this.iceRequests.set(client.sessionId, now);
      void iceProvider.get().then((iceServers) => {
        if (this.clients.some((c) => c.sessionId === client.sessionId)) client.send(ICE, { iceServers } satisfies IceMessage);
      });
    },
    // WebRTC signaling (offers, answers, ICE candidates) between two players of this room.
    signal: (client: Client, msg: unknown) => {
      const { to, data } = (msg ?? {}) as { to?: unknown; data?: unknown };
      if (typeof to !== 'string' || to === client.sessionId || data === undefined) return;
      if (JSON.stringify(data).length > MAX_SIGNAL_BYTES) return;
      const target = this.clients.find((c) => c.sessionId === to);
      target?.send(SIGNAL, { from: client.sessionId, data });
    },
    setDifficulty: (client: Client, msg: unknown) => {
      const difficulty = (msg as { difficulty?: unknown } | null)?.difficulty;
      if (!this.isHost(client) || this.state.phase !== 'lobby') return;
      if (typeof difficulty === 'string' && DIFFICULTY_IDS.includes(difficulty as Difficulty)) {
        this.state.difficulty = difficulty;
      }
    },
    setLevel: (client: Client, msg: unknown) => {
      const levelId = (msg as { levelId?: unknown } | null)?.levelId;
      if (!this.isHost(client) || this.state.phase !== 'lobby') return;
      if (typeof levelId === 'string' && LEVELS.some((l) => l.id === levelId)) {
        this.state.levelId = levelId;
        this.resetRaft();
      }
    },
    start: (client: Client) => {
      if (this.isHost(client) && this.state.phase === 'lobby') this.startRace();
    },
    restart: (client: Client) => {
      if (this.isHost(client) && this.state.phase !== 'lobby') this.startRace();
    },
    lobby: (client: Client) => {
      if (!this.isHost(client) || this.state.phase === 'lobby') return;
      this.run = null;
      this.state.phase = 'lobby';
      this.reassignSeats();
      void this.unlock();
    },
  };

  override onCreate() {
    this.roomId = randomRoomCode();
    this.state.raft = new Raft();
    for (let i = 0; i < 4; i++) this.state.seats.push(new Seat());
    this.resetRaft();
    this.setFixedTimestep((ctx) => this.tick(ctx.dt), Math.round(1 / FIXED_STEP));
    console.log(`[${this.roomId}] room created`);
  }

  override onJoin(client: Client, options?: JoinOptions) {
    const raw = typeof options?.name === 'string' ? options.name : '';
    const name = raw.trim().slice(0, MAX_NAME_LENGTH) || `Player ${this.joinOrder.length + 1}`;
    const look = sanitizeLook(options?.look, this.joinOrder.length % LOOK_COUNT);
    this.state.players.set(client.sessionId, new Player({ name, look }));
    this.joinOrder.push(client.sessionId);
    if (!this.state.hostId) this.state.hostId = client.sessionId;
    if (this.state.phase === 'lobby') this.reassignSeats();
    console.log(`[${this.roomId}] joined: ${name} (${this.joinOrder.length}/${MAX_PLAYERS})`);
  }

  override onLeave(client: Client) {
    const id = client.sessionId;
    const name = this.state.players.get(id)?.name ?? id;
    this.state.players.delete(id);
    this.iceRequests.delete(id);
    this.joinOrder = this.joinOrder.filter((p) => p !== id);
    if (this.state.hostId === id) this.state.hostId = this.joinOrder[0] ?? '';

    if (this.state.phase === 'lobby') {
      this.reassignSeats();
    } else {
      // Mid-race: the leaver's seats go to a neighbor, nobody else's keys change.
      const owners = handOverSeats(this.state.seats.map((s) => s.owner), id);
      owners.forEach((owner, i) => {
        const seat = this.state.seats[i]!;
        if (seat.owner !== owner) {
          seat.holding = false;
          // The new owner starts from zero on the scoreboard.
          if (this.run) this.run.stats[i] = emptyStats();
        }
        seat.owner = owner;
      });
    }
    console.log(`[${this.roomId}] left: ${name} (${this.joinOrder.length}/${MAX_PLAYERS})`);
  }

  private isHost(client: Client) {
    return client.sessionId === this.state.hostId;
  }

  private reassignSeats() {
    assignSeats(this.joinOrder).forEach((owner, i) => {
      const seat = this.state.seats[i]!;
      seat.owner = owner;
      seat.holding = false;
    });
  }

  private startRace() {
    const level = levelById(this.state.levelId);
    this.world = buildWorld(level);
    this.run = createRun(level);
    for (const seat of this.state.seats) seat.holding = false;
    this.state.phase = 'playing';
    this.syncRun();
    void this.lock();
  }

  private tick(dt: number) {
    const run = this.run;
    if (!run || this.state.phase === 'lobby') return;
    const inputs = this.state.seats.map((s) => s.holding);
    const cfg = DIFFICULTIES[this.state.difficulty as Difficulty] ?? DIFFICULTIES.normal;
    // Same rule as the client: which seat shows which character (Bruno has the poop power).
    const looks = seatLookIndices(this.state.seats.map((s) => s.owner), (id) => this.state.players.get(id)?.look);
    for (const e of stepRun(run, inputs, cfg, this.world, dt, poopSeats(looks))) {
      if (e.type === 'impact') {
        const now = Date.now();
        if (e.speed < MIN_BROADCAST_IMPACT || now - this.lastImpactMs < 120) continue;
        this.lastImpactMs = now;
      }
      this.broadcast(RACE_EVENT, e satisfies RaceEventMessage);
      if (e.type === 'finish') {
        this.state.phase = 'finished';
        for (const seat of this.state.seats) seat.holding = false;
      }
    }
    this.syncRun();
  }

  private syncRun() {
    const run = this.run;
    if (!run) return;
    const r = this.state.raft;
    const b = run.body;
    r.x = b.x;
    r.y = b.y;
    r.angle = b.angle;
    r.vx = b.vx;
    r.vy = b.vy;
    r.va = b.va;
    this.state.runPhase = run.phase;
    this.state.timeMs = run.timeMs;
    this.state.checkpoint = run.checkpoint;
    this.state.pops = run.pops;
  }

  private resetRaft() {
    const start = levelById(this.state.levelId).start;
    Object.assign(this.state.raft, { x: start.x, y: start.y, angle: 0, vx: 0, vy: 0, va: 0 });
  }
}
