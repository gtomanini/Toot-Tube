import type { Gator, Log, Whirlpool } from './obstacles.ts';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rock {
  x: number;
  y: number;
  r: number;
}

export interface Segment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export interface Checkpoint {
  /** The checkpoint is reached when the tube center goes above this y. */
  y: number;
  /** Where the tube respawns after popping. */
  spawn: Vec2;
}

/**
 * A stretch of river where the water flows: it carries the tube along at (vx, vy) units/s.
 * Covers the river between y0 (bottom) and y1 (top), and optionally only xMin..xMax.
 * The flow fades in and out near the edges.
 */
export interface Current {
  y0: number;
  y1: number;
  vx: number;
  vy: number;
  xMin?: number;
  xMax?: number;
}

/** Distance over which a current fades in at its ends (and sides, when it has them). */
export const CURRENT_FADE = 120;

/** Level format. The river runs from the bottom (start) to the top (negative y). */
export interface LevelData {
  id: string;
  name: string;
  start: Vec2;
  /** Left bank, bottom to top. */
  leftBank: Vec2[];
  /** Right bank, bottom to top. */
  rightBank: Vec2[];
  /** Solid rocks: the tube bounces off them. */
  rocks: Rock[];
  /** Thorn balls: touching one pops the tube. */
  thorns: Rock[];
  /** Thorny branches: touching one pops the tube. */
  branches: Segment[];
  checkpoints: Checkpoint[];
  /** Flowing water. Optional: without it the river is still. */
  currents?: Current[];
  /** Moving obstacles, all optional (see obstacles.ts). */
  whirlpools?: Whirlpool[];
  logs?: Log[];
  gators?: Gator[];
  /** The race ends when the tube center goes above this y. */
  finishY: number;
}

/** Half thickness of a branch used for the pop test. */
export const BRANCH_RADIUS = 8;
/** Extra reach of the thorn spikes beyond the ball radius, used for the pop test. */
export const THORN_REACH = 6;

/** Every wall in the level: both banks plus the "caps" at the start and end of the river. */
export function levelSegments(level: LevelData): Segment[] {
  const segs: Segment[] = [];
  const addLine = (pts: Vec2[]) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      segs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y });
    }
  };
  addLine(level.leftBank);
  addLine(level.rightBank);
  const l0 = level.leftBank[0];
  const r0 = level.rightBank[0];
  const l1 = level.leftBank[level.leftBank.length - 1];
  const r1 = level.rightBank[level.rightBank.length - 1];
  if (l0 && r0) addLine([l0, r0]);
  if (l1 && r1) addLine([l1, r1]);
  return segs;
}

/** x of a bank at a given y (linear interpolation between its points). */
export function bankXAt(bank: readonly Vec2[], y: number): number {
  for (let i = 0; i + 1 < bank.length; i++) {
    const a = bank[i]!;
    const b = bank[i + 1]!;
    if ((y <= a.y && y >= b.y) || (y >= a.y && y <= b.y)) {
      const t = a.y === b.y ? 0 : (y - a.y) / (b.y - a.y);
      return a.x + (b.x - a.x) * t;
    }
  }
  return (y > bank[0]!.y ? bank[0]! : bank[bank.length - 1]!).x;
}

/** Water velocity at a point (zero where the river is still). */
export function currentAt(currents: readonly Current[] | undefined, x: number, y: number): Vec2 {
  let vx = 0;
  let vy = 0;
  if (!currents) return { x: vx, y: vy };
  for (const c of currents) {
    const lo = Math.min(c.y0, c.y1);
    const hi = Math.max(c.y0, c.y1);
    if (y < lo || y > hi) continue;
    let k = Math.min(1, (y - lo) / CURRENT_FADE, (hi - y) / CURRENT_FADE);
    if (c.xMin !== undefined) k = Math.min(k, (x - c.xMin) / (CURRENT_FADE / 2));
    if (c.xMax !== undefined) k = Math.min(k, (c.xMax - x) / (CURRENT_FADE / 2));
    if (k <= 0) continue;
    vx += c.vx * k;
    vy += c.vy * k;
  }
  return { x: vx, y: vy };
}

/** Distance from point (px, py) to a segment. */
export function distanceToSegment(px: number, py: number, s: Segment): number {
  const dx = s.bx - s.ax;
  const dy = s.by - s.ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - s.ax) * dx + (py - s.ay) * dy) / len2));
  return Math.hypot(px - (s.ax + dx * t), py - (s.ay + dy * t));
}
