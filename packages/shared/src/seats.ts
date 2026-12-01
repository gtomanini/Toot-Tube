/**
 * Seat rules. Seats are 0 = top, 1 = right, 2 = bottom, 3 = left; the owner is a player id
 * ('' = empty). Players are given in join order.
 */

/** Fresh assignment, used in the lobby (and whenever no race is running). */
export function assignSeats(players: readonly string[]): string[] {
  const [a = '', b = '', c = '', d = ''] = players;
  switch (players.length) {
    case 0:
      return ['', '', '', ''];
    case 1:
      return [a, a, a, a];
    case 2:
      // Neighbors, so each player can go diagonally.
      return [a, a, b, b];
    case 3:
      // The first to join gets two seats.
      return [a, a, b, c];
    default:
      return [a, b, c, d];
  }
}

/**
 * Someone left mid-race: their seats go to a neighboring seat's owner (clockwise first),
 * so nobody else's keys change.
 */
export function handOverSeats(seats: readonly string[], leaver: string): string[] {
  const next = [...seats];
  for (let i = 0; i < 4; i++) {
    if (seats[i] !== leaver) continue;
    let heir = '';
    for (let step = 1; step <= 2 && !heir; step++) {
      for (const j of [(i + step) % 4, (i - step + 4) % 4]) {
        const owner = seats[j];
        if (owner && owner !== leaver) {
          heir = owner;
          break;
        }
      }
    }
    next[i] = heir;
  }
  return next;
}

/** Room codes avoid look-alike letters (no I, O, 0, 1). */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 4;

export function randomRoomCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(random() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, ROOM_CODE_LENGTH);
}
