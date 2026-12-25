import type { Segment, Vec2 } from './level.ts';

/**
 * Obstacles that move. Where they are depends only on the race clock, so the server and every
 * client agree on it without sending anything over the network.
 */

/** A whirlpool: drags the tube around and towards its center, and makes it spin. */
export interface Whirlpool {
  x: number;
  y: number;
  /** Reach of the whirlpool. */
  r: number;
  /** 1 = clockwise on screen, -1 = counterclockwise. */
  spin: number;
}

/** Back-and-forth movement around (x, y): up to (dx, dy) to each side, once per `period` seconds. */
export interface Drift {
  x: number;
  y: number;
  dx: number;
  dy: number;
  period: number;
  /** Where in the cycle it starts, 0..1. */
  phase: number;
}

/** A drifting log: solid, it bounces and shoves the tube. */
export interface Log extends Drift {
  /** Half of the length, without the rounded ends. */
  half: number;
  /** Direction it lies in, in radians (0 = across the river). */
  angle: number;
}

/** An alligator swimming back and forth: touching it pops the tube. */
export type Gator = Drift;

export const LOG_RADIUS = 17;
/** Alligator body used for the pop test: half length (without the ends) and half thickness. */
export const GATOR_HALF = 48;
export const GATOR_RADIUS = 17;

/** Speed of the water at the strongest ring of a whirlpool: around it, and towards its center. */
const WHIRL_SWIRL = 240;
const WHIRL_PULL = 190;
/** How fast the center of a whirlpool turns the tube, in rad/s. */
const WHIRL_TURN = 3;

/** Position and velocity of a drifting obstacle at race time `t` (seconds). */
export function driftAt(d: Drift, t: number): Vec2 & { vx: number; vy: number } {
  const w = (Math.PI * 2) / d.period;
  const a = w * t + d.phase * Math.PI * 2;
  const s = Math.sin(a);
  const v = Math.cos(a) * w;
  return { x: d.x + d.dx * s, y: d.y + d.dy * s, vx: d.dx * v, vy: d.dy * v };
}

export interface MovingSegment extends Segment {
  vx: number;
  vy: number;
}

export function logAt(log: Log, t: number): MovingSegment {
  return bar(driftAt(log, t), Math.cos(log.angle) * log.half, Math.sin(log.angle) * log.half);
}

/** An alligator lies along the direction it swims in. */
export function gatorAt(g: Gator, t: number): MovingSegment {
  const len = Math.hypot(g.dx, g.dy) || 1;
  return bar(driftAt(g, t), (g.dx / len) * GATOR_HALF, (g.dy / len) * GATOR_HALF);
}

function bar(p: ReturnType<typeof driftAt>, hx: number, hy: number): MovingSegment {
  return { ax: p.x - hx, ay: p.y - hy, bx: p.x + hx, by: p.y + hy, vx: p.vx, vy: p.vy };
}

/** Water velocity and turning speed that the whirlpools add at a point. */
export function whirlAt(pools: readonly Whirlpool[] | undefined, x: number, y: number): { x: number; y: number; turn: number } {
  const out = { x: 0, y: 0, turn: 0 };
  for (const p of pools ?? []) {
    const ox = x - p.x;
    const oy = y - p.y;
    const d = Math.hypot(ox, oy);
    if (d >= p.r) continue;
    // Calm at the edge and in the middle, strongest halfway.
    const k = Math.sin((Math.PI * d) / p.r) / (d || 1);
    out.x += k * (-oy * WHIRL_SWIRL * p.spin - ox * WHIRL_PULL);
    out.y += k * (ox * WHIRL_SWIRL * p.spin - oy * WHIRL_PULL);
    out.turn += (1 - d / p.r) * WHIRL_TURN * p.spin;
  }
  return out;
}
