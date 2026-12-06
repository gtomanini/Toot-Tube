import { RAFT_RADIUS, type PhysicsConfig } from './config.ts';
import { currentAt, type Current, type Rock, type Segment } from './level.ts';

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
}

export interface StepResult {
  /** Speed of each hit during this step (for sound and effects). */
  impacts: number[];
}

/** Advances the raft simulation by `dt` seconds. Mutates `body`. */
export function stepRaft(body: RaftBody, inputs: SeatInputs, cfg: PhysicsConfig, world: StepWorld, dt: number): StepResult {
  const R = RAFT_RADIUS;

  for (let seat = 0; seat < 4; seat++) {
    if (!inputs[seat]) continue;
    const gas = fartDirection(body, seat, cfg);
    const fx = -gas.x * cfg.thrust;
    const fy = -gas.y * cfg.thrust;
    body.vx += fx * dt;
    body.vy += fy * dt;
    // Torque: the force is applied at the rim, at the seat position.
    const o = seatOutward(body, seat);
    const torque = o.x * R * fy - o.y * R * fx;
    body.va += (torque / INERTIA) * dt;
  }

  const lin = Math.exp(-cfg.linearDrag * dt);
  const ang = Math.exp(-cfg.angularDrag * dt);
  // Drag works against the water, so in a current the tube drifts along with the flow.
  const water = currentAt(world.currents, body.x, body.y);
  const wx = water.x * cfg.current;
  const wy = water.y * cfg.current;
  body.vx = wx + (body.vx - wx) * lin;
  body.vy = wy + (body.vy - wy) * lin;
  body.va *= ang;

  body.x += body.vx * dt;
  body.y += body.vy * dt;
  body.angle += body.va * dt;

  const impacts: number[] = [];
  for (let iter = 0; iter < 2; iter++) {
    for (const s of world.segments) {
      const dx = s.bx - s.ax;
      const dy = s.by - s.ay;
      const len2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((body.x - s.ax) * dx + (body.y - s.ay) * dy) / len2));
      const px = s.ax + dx * t;
      const py = s.ay + dy * t;
      const ox = body.x - px;
      const oy = body.y - py;
      const d = Math.hypot(ox, oy);
      if (d < R && d > 1e-6) resolveContact(body, ox / d, oy / d, R - d, cfg, impacts);
    }
    for (const rock of world.rocks) {
      const ox = body.x - rock.x;
      const oy = body.y - rock.y;
      const d = Math.hypot(ox, oy);
      const min = R + rock.r;
      if (d < min && d > 1e-6) resolveContact(body, ox / d, oy / d, min - d, cfg, impacts);
    }
  }
  return { impacts };
}

/**
 * Resolves one contact. (nx, ny) points from the obstacle to the raft center.
 * The normal impulse bounces; the tangential one (friction) spins.
 */
function resolveContact(body: RaftBody, nx: number, ny: number, pen: number, cfg: PhysicsConfig, impacts: number[]) {
  const R = RAFT_RADIUS;
  body.x += nx * pen;
  body.y += ny * pen;

  // Contact point relative to the center.
  const rx = -nx * R;
  const ry = -ny * R;
  // Velocity of the contact point (linear + spin).
  const vcx = body.vx - body.va * ry;
  const vcy = body.vy + body.va * rx;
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
  impacts.push(-vn);
}
