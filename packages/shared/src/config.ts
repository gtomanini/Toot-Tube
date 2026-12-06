/** Raft radius in world units (≈ pixels at zoom 1). */
export const RAFT_RADIUS = 60;

/** Fixed simulation step in seconds (60 Hz). Client and server use the same one. */
export const FIXED_STEP = 1 / 60;

export type Difficulty = 'easy' | 'normal' | 'hard' | 'chaos';

export interface PhysicsConfig {
  /** Acceleration each holding seat applies to the raft (units/s²). */
  thrust: number;
  /** Linear water drag (1/s). Higher = the raft stops sooner. */
  linearDrag: number;
  /** Spin drag (1/s). */
  angularDrag: number;
  /** Bounce off rocks and banks (0 = sticks, 1 = full bounce). */
  restitution: number;
  /** Contact friction; this is what spins the raft when it scrapes something. */
  friction: number;
  /** Fart angle in degrees. 0 = straight (no spin). */
  fartAngleDeg: number;
  /** Strength of the river currents (1 = as drawn in the level). */
  current: number;
}

export const DIFFICULTIES: Record<Difficulty, PhysicsConfig> = {
  easy: { thrust: 560, linearDrag: 1.6, angularDrag: 2.5, restitution: 0.3, friction: 0.25, fartAngleDeg: 0, current: 0.6 },
  normal: { thrust: 500, linearDrag: 1.0, angularDrag: 1.8, restitution: 0.5, friction: 0.35, fartAngleDeg: 0, current: 1 },
  hard: { thrust: 500, linearDrag: 1.0, angularDrag: 1.8, restitution: 0.5, friction: 0.35, fartAngleDeg: 12, current: 1 },
  chaos: { thrust: 450, linearDrag: 0.5, angularDrag: 1.0, restitution: 0.8, friction: 0.45, fartAngleDeg: 20, current: 1.2 },
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
  chaos: 'Chaos',
};
