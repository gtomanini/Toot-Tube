import { RAFT_RADIUS, type PhysicsConfig } from './config.ts';
import { BRANCH_RADIUS, THORN_REACH, distanceToSegment, levelSegments, type LevelData, type Vec2 } from './level.ts';
import { createRaft, fartDirection, stepRaft, type RaftBody, type SeatInputs, type StepWorld } from './physics.ts';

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
}

export type RunEvent =
  | { type: 'start' }
  | { type: 'impact'; speed: number }
  | { type: 'pop'; x: number; y: number }
  | { type: 'respawn' }
  | { type: 'checkpoint'; index: number }
  /** Bruno dropped a poop from `seat` (it also gave the tube a little boost). */
  | { type: 'poop'; seat: number }
  | { type: 'finish'; timeMs: number };

export interface LevelWorld extends StepWorld {
  level: LevelData;
}

export function buildWorld(level: LevelData): LevelWorld {
  return { level, segments: levelSegments(level), rocks: level.rocks, currents: level.currents };
}

export function createRun(level: LevelData): RunState {
  return {
    body: createRaft(level.start.x, level.start.y),
    phase: 'ready',
    timeMs: 0,
    checkpoint: -1,
    pops: 0,
    popTimer: 0,
  };
}

export function respawnPoint(level: LevelData, checkpoint: number): Vec2 {
  return level.checkpoints[checkpoint]?.spawn ?? level.start;
}

/** True when the tube touches a thorn ball or a thorny branch. */
export function touchesHazard(body: RaftBody, level: LevelData): boolean {
  for (const t of level.thorns) {
    if (Math.hypot(body.x - t.x, body.y - t.y) < RAFT_RADIUS + t.r + THORN_REACH) return true;
  }
  for (const b of level.branches) {
    if (distanceToSegment(body.x, body.y, b) < RAFT_RADIUS + BRANCH_RADIUS) return true;
  }
  return false;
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
    stepRaft(run.body, idle, cfg, world, dt);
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
    events.push({ type: 'poop', seat });
  }

  const { impacts } = stepRaft(run.body, inputs, cfg, world, dt);
  for (const speed of impacts) if (speed >= MIN_IMPACT_SPEED) events.push({ type: 'impact', speed });

  if (touchesHazard(run.body, level)) {
    run.phase = 'popped';
    run.popTimer = POP_DURATION;
    run.pops += 1;
    events.push({ type: 'pop', x: run.body.x, y: run.body.y });
    return events;
  }

  while (run.checkpoint + 1 < level.checkpoints.length && run.body.y < level.checkpoints[run.checkpoint + 1]!.y) {
    run.checkpoint += 1;
    events.push({ type: 'checkpoint', index: run.checkpoint });
  }

  if (run.body.y < level.finishY) {
    run.phase = 'finished';
    events.push({ type: 'finish', timeMs: run.timeMs });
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
