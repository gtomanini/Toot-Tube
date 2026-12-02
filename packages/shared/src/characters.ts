import { LOOK_COUNT } from './protocol.ts';

/**
 * Character (look) indices with gameplay meaning. The visuals live in the client
 * (packages/client/src/render/animals.ts, LOOKS) and must keep this order.
 */
export const CHARACTER = {
  BRUNO: 8,
} as const;

/**
 * Which character each seat shows. A player's first seat uses the character they picked;
 * any extra seats they control get characters nobody picked, so a solo player is not four
 * copies of the same animal. Shared so the server knows where Bruno sits.
 */
export function seatLookIndices(owners: readonly string[], lookOf: (id: string) => number | undefined): number[] {
  const used = new Set<number>();
  for (const id of owners) {
    const look = id ? lookOf(id) : undefined;
    if (look !== undefined) used.add(look);
  }
  const seen = new Set<string>();
  let spare = 0;
  const nextSpare = () => {
    for (let k = 0; k < LOOK_COUNT; k++) {
      const candidate = (spare + k) % LOOK_COUNT;
      if (!used.has(candidate)) {
        used.add(candidate);
        spare = candidate + 1;
        return candidate;
      }
    }
    return spare++ % LOOK_COUNT;
  };
  return owners.map((id, seat) => {
    if (!id) return seat % LOOK_COUNT;
    if (!seen.has(id)) {
      seen.add(id);
      return lookOf(id) ?? seat % LOOK_COUNT;
    }
    return nextSpare();
  });
}

/** Seats whose character has the poop power (Bruno). */
export function poopSeats(lookIndices: readonly number[]): boolean[] {
  return lookIndices.map((i) => i === CHARACTER.BRUNO);
}
