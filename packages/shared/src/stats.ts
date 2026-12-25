/**
 * Who did what during a race, per seat, for the scoreboard at the end.
 *
 * To know who is to blame for a hit, we split the tube's speed into the part each seat gave it:
 * every push adds to that seat's share, and drag and bounces act on all the shares alike. The
 * seat with the largest share going into the obstacle gets the blame.
 */
export interface SeatStats {
  /** Seconds spent farting. */
  fartSeconds: number;
  /** How far this seat pushed the tube up the river (negative = down the river). */
  distance: number;
  /** Hits against rocks, banks and logs this seat caused. */
  bumps: number;
  /** Pops this seat caused. */
  pops: number;
}

/** A seat needs at least this speed into the obstacle to be blamed; otherwise it was the river. */
const MIN_BLAME_SPEED = 25;

export function createStats(): SeatStats[] {
  return [0, 1, 2, 3].map(emptyStats);
}

export function emptyStats(): SeatStats {
  return { fartSeconds: 0, distance: 0, bumps: 0, pops: 0 };
}

/** Speed each seat gave the tube. */
export type Shares = { x: number; y: number }[];

export function createShares(): Shares {
  return [0, 1, 2, 3].map(() => ({ x: 0, y: 0 }));
}

/** Seat that pushed the tube the most against the normal (nx, ny) of an obstacle, or -1. */
export function blame(shares: Shares, nx: number, ny: number): number {
  let seat = -1;
  let most = MIN_BLAME_SPEED;
  shares.forEach((s, i) => {
    const into = -(s.x * nx + s.y * ny);
    if (into > most) {
      most = into;
      seat = i;
    }
  });
  return seat;
}
