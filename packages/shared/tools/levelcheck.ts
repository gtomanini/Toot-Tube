/**
 * Level checks used by `npm run check:levels`: is there a free path from the start to the
 * finish, and can a simple autopilot farting along that path finish the race without popping?
 */
import {
  BRANCH_RADIUS,
  DIFFICULTIES,
  FIXED_STEP,
  GATOR_RADIUS,
  LOG_RADIUS,
  RAFT_RADIUS,
  THORN_REACH,
  awayFromSegment,
  bankXAt,
  buildWorld,
  createRun,
  distanceToSegment,
  fartDirection,
  gatorAt,
  levelSegments,
  logAt,
  stepRun,
  type Difficulty,
  type LevelData,
  type RunEvent,
  type Segment,
  type Vec2,
} from '../src/index.ts';

const CELL = 20;

/** How many moments of a moving obstacle's cycle the checks look at. */
const SAMPLES = 24;

/** Everywhere the logs and alligators of a level can be. */
function sweeps(level: LevelData) {
  const at = <T extends { period: number }>(list: readonly T[] | undefined, pose: (o: T, t: number) => Segment) =>
    (list ?? []).map((o) => Array.from({ length: SAMPLES }, (_, i) => pose(o, (o.period * i) / SAMPLES)));
  return { logs: at(level.logs, logAt), gators: at(level.gators, gatorAt) };
}

/** Shortest distance between two segments (sampled along the first one, which is short). */
function segmentGap(a: Segment, b: Segment): number {
  let min = Infinity;
  for (let i = 0; i <= 8; i++) min = Math.min(min, distanceToSegment(a.ax + ((a.bx - a.ax) * i) / 8, a.ay + ((a.by - a.ay) * i) / 8, b));
  return min;
}

/** Placement rules for the moving obstacles; returns what is wrong (empty = all good). */
export function obstacleProblems(level: LevelData): string[] {
  const out: string[] = [];
  const banks = levelSegments(level);
  const spawns = [level.start, ...level.checkpoints.map((c) => c.spawn)];
  const { logs, gators } = sweeps(level);
  const spawnGap = (s: Segment) => Math.min(...spawns.map((p) => distanceToSegment(p.x, p.y, s))) - RAFT_RADIUS;
  logs.forEach((poses, i) => {
    const solid = Math.min(...poses.flatMap((s) => [
      ...banks.map((b) => segmentGap(s, b)),
      ...level.rocks.map((r) => distanceToSegment(r.x, r.y, s) - r.r),
    ])) - LOG_RADIUS;
    // A log must never be able to squeeze the tube against something.
    if (solid < RAFT_RADIUS * 2 + 10) out.push(`log ${i} can squeeze the tube (gap ${Math.round(solid)})`);
    const thorns = Math.min(Infinity, ...poses.flatMap((s) => [
      ...level.thorns.map((t) => distanceToSegment(t.x, t.y, s) - t.r),
      ...level.branches.map((b) => segmentGap(s, b)),
    ])) - LOG_RADIUS;
    if (thorns < RAFT_RADIUS * 2 + 30) out.push(`log ${i} can shove the tube into thorns (gap ${Math.round(thorns)})`);
    if (Math.min(...poses.map(spawnGap)) - LOG_RADIUS < 60) out.push(`log ${i} reaches a respawn point`);
  });
  gators.forEach((poses, i) => {
    const solid = Math.min(...poses.flatMap((s) => [
      ...banks.map((b) => segmentGap(s, b)),
      ...level.rocks.map((r) => distanceToSegment(r.x, r.y, s) - r.r),
      ...level.thorns.map((t) => distanceToSegment(t.x, t.y, s) - t.r),
      ...level.branches.map((b) => segmentGap(s, b)),
    ])) - GATOR_RADIUS;
    if (solid < 12) out.push(`alligator ${i} runs into something (gap ${Math.round(solid)})`);
    if (Math.min(...poses.map(spawnGap)) - GATOR_RADIUS < 110) out.push(`alligator ${i} reaches a respawn point`);
  });
  (level.whirlpools ?? []).forEach((p, i) => {
    const near = (d: number) => d < p.r + RAFT_RADIUS;
    if (level.thorns.some((t) => near(Math.hypot(t.x - p.x, t.y - p.y) - t.r)) || level.branches.some((b) => near(distanceToSegment(p.x, p.y, b)))) out.push(`whirlpool ${i} drags the tube into thorns`);
    if (spawns.some((s) => near(Math.hypot(s.x - p.x, s.y - p.y)))) out.push(`whirlpool ${i} reaches a respawn point`);
    if (level.rocks.some((r) => Math.hypot(r.x - p.x, r.y - p.y) < p.r * 0.6 + r.r) || banks.some((b) => distanceToSegment(p.x, p.y, b) < p.r * 0.6)) out.push(`whirlpool ${i} overlaps the land or a rock`);
  });
  return out;
}

/** Extra room the free path keeps from walls/rocks and from things that pop the tube. */
export interface Margins {
  solid: number;
  hazard: number;
}

export const DEFAULT_MARGINS: Margins = { solid: 12, hazard: 30 };

/**
 * Grid of tube-center positions that keep the margins. `around` also stays out of everywhere
 * the moving obstacles can be.
 */
function freeGrid(level: LevelData, m: Margins, around: boolean) {
  const moving = around ? sweeps(level) : { logs: [], gators: [] };
  const logs = moving.logs.flat();
  const gators = moving.gators.flat();
  const xs = [...level.leftBank, ...level.rightBank].map((p) => p.x);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const maxY = level.start.y + 60;
  const minY = level.finishY - 60;
  const cols = Math.ceil((maxX - minX) / CELL) + 1;
  const rows = Math.ceil((maxY - minY) / CELL) + 1;
  const segs = levelSegments(level);
  const free = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const y = maxY - r * CELL;
    const lx = bankXAt(level.leftBank, y);
    const rx = bankXAt(level.rightBank, y);
    for (let c = 0; c < cols; c++) {
      const x = minX + c * CELL;
      if (x < lx || x > rx) continue;
      let ok = true;
      for (const s of segs) if (distanceToSegment(x, y, s) < RAFT_RADIUS + m.solid) { ok = false; break; }
      if (ok) for (const k of level.rocks) if (Math.hypot(x - k.x, y - k.y) < RAFT_RADIUS + k.r + m.solid) { ok = false; break; }
      if (ok) for (const t of level.thorns) if (Math.hypot(x - t.x, y - t.y) < RAFT_RADIUS + t.r + THORN_REACH + m.hazard) { ok = false; break; }
      if (ok) for (const b of level.branches) if (distanceToSegment(x, y, b) < RAFT_RADIUS + BRANCH_RADIUS + m.hazard) { ok = false; break; }
      if (ok) for (const s of logs) if (distanceToSegment(x, y, s) < RAFT_RADIUS + LOG_RADIUS + m.solid) { ok = false; break; }
      if (ok) for (const s of gators) if (distanceToSegment(x, y, s) < RAFT_RADIUS + GATOR_RADIUS + m.solid) { ok = false; break; }
      if (ok) for (const p of around ? level.whirlpools ?? [] : []) if (Math.hypot(x - p.x, y - p.y) < p.r * 0.8) { ok = false; break; }
      if (ok) free[r * cols + c] = 1;
    }
  }
  const toCell = (p: Vec2) => ({ c: Math.round((p.x - minX) / CELL), r: Math.round((maxY - p.y) / CELL) });
  const toPoint = (c: number, r: number): Vec2 => ({ x: minX + c * CELL, y: maxY - r * CELL });
  return { free, cols, rows, toCell, toPoint };
}

/**
 * Shortest free path for the tube center from `from` to the finish line, or null.
 * Breadth-first on the grid, then thinned to one point every ~60 units.
 */
export function findPath(level: LevelData, m: Margins = DEFAULT_MARGINS, from: Vec2 = level.start, around = false): Vec2[] | null {
  const g = freeGrid(level, m, around);
  const start = g.toCell(from);
  // Snap the start to the nearest free cell (spawns can sit a bit inside a margin).
  let best = -1;
  let bestD = Infinity;
  for (let r = Math.max(0, start.r - 6); r <= Math.min(g.rows - 1, start.r + 6); r++) {
    for (let c = Math.max(0, start.c - 6); c <= Math.min(g.cols - 1, start.c + 6); c++) {
      const d = (r - start.r) ** 2 + (c - start.c) ** 2;
      if (g.free[r * g.cols + c] && d < bestD) { bestD = d; best = r * g.cols + c; }
    }
  }
  if (best < 0) return null;
  const prev = new Int32Array(g.cols * g.rows).fill(-1);
  prev[best] = best;
  const queue = [best];
  let goal = -1;
  for (let qi = 0; qi < queue.length && goal < 0; qi++) {
    const cur = queue[qi]!;
    const r = Math.floor(cur / g.cols);
    const c = cur % g.cols;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= g.rows || nc >= g.cols) continue;
      const n = nr * g.cols + nc;
      if (!g.free[n] || prev[n]! >= 0) continue;
      prev[n] = cur;
      if (g.toPoint(nc, nr).y < level.finishY - 20) { goal = n; break; }
      queue.push(n);
    }
  }
  if (goal < 0) return null;
  const cells: Vec2[] = [];
  for (let n = goal; ; n = prev[n]!) {
    cells.push(g.toPoint(n % g.cols, Math.floor(n / g.cols)));
    if (prev[n] === n) break;
  }
  cells.reverse();
  return smooth(cells);
}

/** Averages the stair-step grid path and keeps a point every ~60 units. */
function smooth(cells: Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < cells.length; i += 3) {
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (let k = Math.max(0, i - 3); k <= Math.min(cells.length - 1, i + 3); k++) {
      sx += cells[k]!.x;
      sy += cells[k]!.y;
      n++;
    }
    out.push({ x: sx / n, y: sy / n });
  }
  out.push(cells[cells.length - 1]!);
  return out;
}

/** The free path that keeps the most room from hazards, around the moving ones if possible (the autopilot's line). */
export function safestPath(level: LevelData, from: Vec2 = level.start): Vec2[] | null {
  const moving = !!(level.logs?.length || level.gators?.length || level.whirlpools?.length);
  for (const around of moving ? [true, false] : [false]) {
    for (const hazard of [110, 90, 70, 50]) {
      const path = findPath(level, { solid: 20, hazard }, from, around);
      if (path) return path;
    }
  }
  return findPath(level, DEFAULT_MARGINS, from);
}

/** Extra speed the autopilot wants, away from alligators it is about to meet. */
function dodgeGators(level: LevelData, b: { x: number; y: number; vx: number; vy: number }, time: number): Vec2 {
  const out = { x: 0, y: 0 };
  const room = 70;
  for (const g of level.gators ?? []) {
    let closest = room;
    let away: Vec2 = { x: 0, y: 0 };
    for (let ahead = 0; ahead <= 1.2; ahead += 0.15) {
      const n = awayFromSegment({ x: b.x + b.vx * ahead, y: b.y + b.vy * ahead }, gatorAt(g, time + ahead));
      const gap = n.d - RAFT_RADIUS - GATOR_RADIUS;
      if (gap < closest) {
        closest = gap;
        away = n;
      }
    }
    const push = 260 * (1 - Math.max(0, closest) / room);
    out.x += away.x * push;
    out.y += away.y * push;
  }
  return out;
}

export interface AutopilotResult {
  finished: boolean;
  timeMs: number;
  pops: number;
}

/**
 * Plays the level with a simple autopilot: aims at a point a bit ahead on the free path and
 * holds the seats whose push points the way it wants to accelerate. After a pop, it plans a
 * new path from the respawn point.
 */
export function autopilot(level: LevelData, difficulty: Difficulty, limitSeconds = 300, onEvent?: (e: RunEvent) => void): AutopilotResult {
  const cfg = DIFFICULTIES[difficulty];
  const world = buildWorld(level);
  const run = createRun(level);
  let path = safestPath(level);
  if (!path) return { finished: false, timeMs: 0, pops: 0 };
  let idx = 0;
  const inputs = [false, false, false, false];
  const steps = Math.round(limitSeconds / FIXED_STEP);
  for (let s = 0; s < steps; s++) {
    const b = run.body;
    if (run.phase === 'running' || run.phase === 'ready') {
      // Closest path point ahead of the current one, then look ~3 points further.
      while (idx + 1 < path.length && Math.hypot(path[idx + 1]!.x - b.x, path[idx + 1]!.y - b.y) <= Math.hypot(path[idx]!.x - b.x, path[idx]!.y - b.y)) idx++;
      const target = path[Math.min(path.length - 1, idx + 2)]!;
      const dx = target.x - b.x;
      const dy = target.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      const cruise = 150;
      const dodge = dodgeGators(level, b, run.timeMs / 1000);
      const ax = (dx / d) * cruise + dodge.x - b.vx;
      const ay = (dy / d) * cruise + dodge.y - b.vy;
      const a = Math.hypot(ax, ay) || 1;
      for (let i = 0; i < 4; i++) {
        const gas = fartDirection(b, i, cfg);
        inputs[i] = a > 25 && (-gas.x * ax - gas.y * ay) / a > 0.38;
      }
    } else {
      inputs.fill(false);
    }
    const events = stepRun(run, inputs, cfg, world, FIXED_STEP, [], () => 1);
    for (const e of events) {
      onEvent?.(e);
      if (e.type === 'respawn') {
        path = safestPath(level, run.body) ?? path;
        idx = 0;
      }
    }
    if (run.phase === 'finished') return { finished: true, timeMs: run.timeMs, pops: run.pops };
  }
  return { finished: false, timeMs: run.timeMs, pops: run.pops };
}
