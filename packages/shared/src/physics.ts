import { RAFT_RADIUS, type PhysicsConfig } from './config.ts';
import { currentAt, type Current, type Rock, type Segment } from './level.ts';
import { LOG_RADIUS, logAt, whirlAt, type Log, type Whirlpool } from './obstacles.ts';
import type { Shares } from './stats.ts';

export interface RaftBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Raft rotation in radians. */
  angle: number;
  /** Angular velocity in rad/s. */
  va: number;
}

/** Which seats are holding their fart, in order top, right, bottom, left. */
export type SeatInputs = readonly boolean[];

/** Angle of each seat on an unrotated raft: 0 = top, 1 = right, 2 = bottom, 3 = left. */
export const SEAT_ANGLES = [-Math.PI / 2, 0, Math.PI / 2, Math.PI] as const;

/** Moment of inertia of a disc with mass 1. */
const INERTIA = 0.5 * RAFT_RADIUS * RAFT_RADIUS;

export function createRaft(x: number, y: number): RaftBody {
  return { x, y, vx: 0, vy: 0, angle: 0, va: 0 };
}

/** Unit direction from the seat out of the raft, including the raft rotation. */
export function seatOutward(body: RaftBody, seat: number): { x: number; y: number } {
  const a = (SEAT_ANGLES[seat] ?? 0) + body.angle;
  return { x: Math.cos(a), y: Math.sin(a) };
}

/** Direction the gas comes out. The raft is pushed the opposite way. */
export function fartDirection(body: RaftBody, seat: number, cfg: PhysicsConfig): { x: number; y: number } {
  const a = (SEAT_ANGLES[seat] ?? 0) + body.angle + (cfg.fartAngleDeg * Math.PI) / 180;
  return { x: Math.cos(a), y: Math.sin(a) };
}

export interface StepWorld {
  segments: readonly Segment[];
  rocks: readonly Rock[];
  currents?: readonly Current[];
  whirlpools?: readonly Whirlpool[];
  logs?: readonly Log[];
}

/** One hit: its speed, and the direction from the obstacle to the tube. */
export interface Impact {
  speed: number;
  nx: number;
  ny: number;
}

export interface StepResult {
  impacts: Impact[];
}

/**
 * Advances the raft simulation by `dt` seconds. Mutates `body`. `time` is the race clock in
 * seconds (moving obstacles depend on it); `shares`, if given, tracks the speed each seat gave
 * the tube (see stats.ts).
 */
export function stepRaft(
  body: RaftBody,
  inputs: SeatInputs,
  cfg: PhysicsConfig,
  world: StepWorld,
  dt: number,
  time = 0,
  shares: Shares = [],
): StepResult {
  const R = RAFT_RADIUS;

  for (let seat = 0; seat < 4; seat++) {
    if (!inputs[seat]) continue;
    const gas = fartDirection(body, seat, cfg);
    const fx = -gas.x * cfg.thrust;
    const fy = -gas.y * cfg.thrust;
    body.vx += fx * dt;
    body.vy += fy * dt;
    const share = shares[seat];
    if (share) {
      share.x += fx * dt;
      share.y += fy * dt;
    }
    // Torque: the force is applied at the rim, at the seat position.
    const o = seatOutward(body, seat);
    const torque = o.x * R * fy - o.y * R * fx;
    body.va += (torque / INERTIA) * dt;
  }

  const lin = Math.exp(-cfg.linearDrag * dt);
  const ang = Math.exp(-cfg.angularDrag * dt);
  // Drag works against the water, so in a current the tube drifts along with the flow.
  const water = currentAt(world.currents, body.x, body.y);
  const whirl = whirlAt(world.whirlpools, body.x, body.y);
  const wx = (water.x + whirl.x) * cfg.current;
  const wy = (water.y + whirl.y) * cfg.current;
  const turn = whirl.turn * cfg.current;
  body.vx = wx + (body.vx - wx) * lin;
  body.vy = wy + (body.vy - wy) * lin;
  body.va = turn + (body.va - turn) * ang;
  for (const s of shares) {
    s.x *= lin;
    s.y *= lin;
  }

  body.x += body.vx * dt;
  body.y += body.vy * dt;
  body.angle += body.va * dt;

  const impacts: Impact[] = [];
  const logs = (world.logs ?? []).map((l) => logAt(l, time));
  const hit = (nx: number, ny: number, pen: number, vx = 0, vy = 0) => resolveContact(body, nx, ny, pen, cfg, impacts, shares, vx, vy);
  for (let iter = 0; iter < 2; iter++) {
    for (const s of world.segments) {
      const n = awayFromSegment(body, s);
      if (n.d < R && n.d > 1e-6) hit(n.x, n.y, R - n.d);
    }
    for (const s of logs) {
      const n = awayFromSegment(body, s);
      const min = R + LOG_RADIUS;
      if (n.d < min && n.d > 1e-6) hit(n.x, n.y, min - n.d, s.vx, s.vy);
    }
    for (const rock of world.rocks) {
      const ox = body.x - rock.x;
      const oy = body.y - rock.y;
      const d = Math.hypot(ox, oy);
      const min = R + rock.r;
      if (d < min && d > 1e-6) hit(ox / d, oy / d, min - d);
    }
  }
  return { impacts };
}

/** Distance from a segment to the raft center, and the unit direction from one to the other. */
export function awayFromSegment(p: { x: number; y: number }, s: Segment): { x: number; y: number; d: number } {
  const dx = s.bx - s.ax;
  const dy = s.by - s.ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - s.ax) * dx + (p.y - s.ay) * dy) / len2));
  const ox = p.x - (s.ax + dx * t);
  const oy = p.y - (s.ay + dy * t);
  const d = Math.hypot(ox, oy);
  return { x: ox / (d || 1), y: oy / (d || 1), d };
}

/**
 * Resolves one contact. (nx, ny) points from the obstacle to the raft center, and (ovx, ovy) is
 * the obstacle's velocity. The normal impulse bounces; the tangential one (friction) spins.
 */
function resolveContact(
  body: RaftBody,
  nx: number,
  ny: number,
  pen: number,
  cfg: PhysicsConfig,
  impacts: Impact[],
  shares: Shares,
  ovx: number,
  ovy: number,
) {
  const R = RAFT_RADIUS;
  body.x += nx * pen;
  body.y += ny * pen;

  // Contact point relative to the center.
  const rx = -nx * R;
  const ry = -ny * R;
  // Velocity of the contact point (linear + spin), as seen from the obstacle.
  const vcx = body.vx - body.va * ry - ovx;
  const vcy = body.vy + body.va * rx - ovy;
  const vn = vcx * nx + vcy * ny;
  if (vn >= 0) return;

  const jn = -(1 + cfg.restitution) * vn;
  const tx = -ny;
  const ty = nx;
  const vt = vcx * tx + vcy * ty;
  // Effective tangential mass of a disc: 1/m + R²/I = 3.
  let jt = -vt / 3;
  const maxJt = cfg.friction * jn;
  jt = Math.max(-maxJt, Math.min(maxJt, jt));

  body.vx += jn * nx + jt * tx;
  body.vy += jn * ny + jt * ty;
  body.va += (rx * (jt * ty) - ry * (jt * tx)) / INERTIA;
  impacts.push({ speed: -vn, nx, ny });
}
