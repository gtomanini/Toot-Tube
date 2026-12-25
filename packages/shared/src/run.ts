import { RAFT_RADIUS, type PhysicsConfig } from './config.ts';
import { BRANCH_RADIUS, THORN_REACH, levelSegments, type LevelData, type Vec2 } from './level.ts';
import { GATOR_RADIUS, gatorAt } from './obstacles.ts';
import { awayFromSegment, createRaft, fartDirection, stepRaft, type RaftBody, type SeatInputs, type StepWorld } from './physics.ts';
import { blame, createShares, createStats, type SeatStats, type Shares } from './stats.ts';

/**
 * ready: waiting for the first fart (the timer has not started).
 * running: racing.
 * popped: the tube just popped; it respawns at the checkpoint after POP_DURATION.
 * finished: crossed the finish line.
 */
export type RunPhase = 'ready' | 'running' | 'popped' | 'finished';

/** How long the tube stays popped before respawning, in seconds. */
export const POP_DURATION = 1.2;
/** Hits slower than this do not produce an impact event. */
const MIN_IMPACT_SPEED = 60;
/** A hit counts on the scoreboard from this speed, and at most once per BUMP_GAP_MS. */
const MIN_BUMP_SPEED = 110;
const BUMP_GAP_MS = 300;

/** Bruno's power: while he farts, a poop drops out this many times per second on average. */
export const POOP_RATE = 0.7;
/** Extra push (units/s, along his fart) each poop gives the tube. */
export const POOP_BOOST = 120;

export interface RunState {
  body: RaftBody;
  phase: RunPhase;
  timeMs: number;
  /** Index of the last checkpoint reached, -1 = none (respawn at the start). */
  checkpoint: number;
  pops: number;
  /** Seconds left in the popped state. */
  popTimer: number;
  /** Per seat, for the scoreboard. */
  stats: SeatStats[];
  /** Speed each seat gave the tube (to know who to blame for a hit). */
  shares: Shares;
  /** Race time of the last hit counted in the stats. */
  lastBumpMs: number;
}

/** What popped the tube. */
export type PopCause = 'thorn' | 'gator';

export type RunEvent =
  | { type: 'start' }
  | { type: 'impact'; speed: number }
  | { type: 'pop'; x: number; y: number; cause: PopCause }
  | { type: 'respawn' }
  | { type: 'checkpoint'; index: number }
  /** Bruno dropped a poop from `seat` (it also gave the tube a little boost). */
  | { type: 'poop'; seat: number }
  | { type: 'finish'; timeMs: number; stats: SeatStats[] };

export interface LevelWorld extends StepWorld {
  level: LevelData;
}

export function buildWorld(level: LevelData): LevelWorld {
  return { level, segments: levelSegments(level), rocks: level.rocks, currents: level.currents, whirlpools: level.whirlpools, logs: level.logs };
}

export function createRun(level: LevelData): RunState {
  return {
    body: createRaft(level.start.x, level.start.y),
    phase: 'ready',
    timeMs: 0,
    checkpoint: -1,
    pops: 0,
    popTimer: 0,
    stats: createStats(),
    shares: createShares(),
    lastBumpMs: -Infinity,
  };
}

export function respawnPoint(level: LevelData, checkpoint: number): Vec2 {
  return level.checkpoints[checkpoint]?.spawn ?? level.start;
}

/** What the tube touches that pops it (a thorn ball, a thorny branch or an alligator), if anything. */
export function hazardAt(body: RaftBody, level: LevelData, time: number): { cause: PopCause; nx: number; ny: number } | null {
  for (const t of level.thorns) {
    const ox = body.x - t.x;
    const oy = body.y - t.y;
    const d = Math.hypot(ox, oy);
    if (d < RAFT_RADIUS + t.r + THORN_REACH) return { cause: 'thorn', nx: ox / (d || 1), ny: oy / (d || 1) };
  }
  for (const b of level.branches) {
    const n = awayFromSegment(body, b);
    if (n.d < RAFT_RADIUS + BRANCH_RADIUS) return { cause: 'thorn', nx: n.x, ny: n.y };
  }
  for (const g of level.gators ?? []) {
    const n = awayFromSegment(body, gatorAt(g, time));
    if (n.d < RAFT_RADIUS + GATOR_RADIUS) return { cause: 'gator', nx: n.x, ny: n.y };
  }
  return null;
}

/**
 * Advances the race by `dt` seconds. Mutates `run` and returns what happened.
 * `poopers` marks the seats with Bruno's poop power (see characters.ts); `random` is
 * injectable so tests can be deterministic.
 */
export function stepRun(
  run: RunState,
  inputs: SeatInputs,
  cfg: PhysicsConfig,
  world: LevelWorld,
  dt: number,
  poopers: readonly boolean[] = [],
  random: () => number = Math.random,
): RunEvent[] {
  const events: RunEvent[] = [];
  const level = world.level;
  const idle: SeatInputs = [false, false, false, false];

  if (run.phase === 'ready') {
    if (!inputs.some(Boolean)) return events;
    run.phase = 'running';
    events.push({ type: 'start' });
  }

  if (run.phase === 'finished') {
    stepRaft(run.body, idle, cfg, world, dt, run.timeMs / 1000);
    return events;
  }

  run.timeMs += dt * 1000;

  if (run.phase === 'popped') {
    // The deflating tube quickly loses speed and ignores the farts.
    const damp = Math.exp(-6 * dt);
    run.body.vx *= damp;
    run.body.vy *= damp;
    run.body.va *= damp;
    run.body.x += run.body.vx * dt;
    run.body.y += run.body.vy * dt;
    run.body.angle += run.body.va * dt;
    run.popTimer -= dt;
    if (run.popTimer <= 0) {
      const p = respawnPoint(level, run.checkpoint);
      run.body = createRaft(p.x, p.y);
      run.shares = createShares();
      run.phase = 'running';
      events.push({ type: 'respawn' });
    }
    return events;
  }

  // Bruno's power: now and then a poop drops out while he farts, with a little extra push.
  for (let seat = 0; seat < 4; seat++) {
    if (!poopers[seat] || !inputs[seat] || random() >= POOP_RATE * dt) continue;
    const gas = fartDirection(run.body, seat, cfg);
    run.body.vx -= gas.x * POOP_BOOST;
    run.body.vy -= gas.y * POOP_BOOST;
    run.shares[seat]!.x -= gas.x * POOP_BOOST;
    run.shares[seat]!.y -= gas.y * POOP_BOOST;
    events.push({ type: 'poop', seat });
  }

  const { impacts } = stepRaft(run.body, inputs, cfg, world, dt, run.timeMs / 1000, run.shares);
  for (const hit of impacts) {
    if (hit.speed >= MIN_IMPACT_SPEED) events.push({ type: 'impact', speed: hit.speed });
    if (hit.speed >= MIN_BUMP_SPEED && run.timeMs - run.lastBumpMs >= BUMP_GAP_MS) {
      run.lastBumpMs = run.timeMs;
      const guilty = run.stats[blame(run.shares, hit.nx, hit.ny)];
      if (guilty) guilty.bumps += 1;
    }
    // The bounce takes away each seat's speed into the obstacle, as it does for the tube.
    for (const s of run.shares) {
      const into = s.x * hit.nx + s.y * hit.ny;
      s.x -= (1 + cfg.restitution) * into * hit.nx;
      s.y -= (1 + cfg.restitution) * into * hit.ny;
    }
  }
  run.stats.forEach((s, seat) => {
    if (inputs[seat]) s.fartSeconds += dt;
    s.distance -= run.shares[seat]!.y * dt;
  });

  const hazard = hazardAt(run.body, level, run.timeMs / 1000);
  if (hazard) {
    const guilty = run.stats[blame(run.shares, hazard.nx, hazard.ny)];
    if (guilty) guilty.pops += 1;
    run.phase = 'popped';
    run.popTimer = POP_DURATION;
    run.pops += 1;
    events.push({ type: 'pop', x: run.body.x, y: run.body.y, cause: hazard.cause });
    return events;
  }

  while (run.checkpoint + 1 < level.checkpoints.length && run.body.y < level.checkpoints[run.checkpoint + 1]!.y) {
    run.checkpoint += 1;
    events.push({ type: 'checkpoint', index: run.checkpoint });
  }

  if (run.body.y < level.finishY) {
    run.phase = 'finished';
    events.push({ type: 'finish', timeMs: run.timeMs, stats: run.stats });
  }
  return events;
}

/** Formats a time as m:ss.t */
export function formatTime(ms: number): string {
  const total = Math.max(0, ms) / 1000;
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  const t = Math.floor((total * 10) % 10);
  return `${m}:${String(s).padStart(2, '0')}.${t}`;
}
