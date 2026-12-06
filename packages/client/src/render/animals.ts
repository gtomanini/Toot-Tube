export const OUTLINE = 0x2b2d42;

/**
 * The drawing calls drawAnimal needs. A Phaser Graphics object fits it as is, and CanvasPen
 * implements it on a plain 2D canvas (used for the look picker in the menu).
 */
export interface Pen {
  clear(): unknown;
  lineStyle(width: number, color: number, alpha?: number): unknown;
  fillStyle(color: number, alpha?: number): unknown;
  fillCircle(x: number, y: number, radius: number): unknown;
  strokeCircle(x: number, y: number, radius: number): unknown;
  fillEllipse(x: number, y: number, width: number, height: number): unknown;
  strokeEllipse(x: number, y: number, width: number, height: number): unknown;
  fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number): unknown;
  strokeTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number): unknown;
  lineBetween(x1: number, y1: number, x2: number, y2: number): unknown;
  strokePoints(points: { x: number; y: number }[]): unknown;
}

export interface AnimalLook {
  /** Character name shown to players. */
  name: string;
  /** Short description, e.g. "black cat". */
  description: string;
  kind: 'cat' | 'dog';
  fur: number;
  acc: number;
  stripes?: boolean;
  patch?: boolean;
  /** A second patch color (tricolor coats). */
  patch2?: number;
  bib?: boolean;
  /** Muzzle in a different color (dark dog). */
  muzzle?: number;
  /** Cat without ears. */
  noEars?: boolean;
  /** Colored eyes, needed on dark fur where plain dark eyes would not show. */
  eyes?: number;
  /** Whisker color (light whiskers on dark fur). */
  whiskers?: number;
  /** Moves around in a little wheelchair (cat whose back legs are paralyzed). */
  wheels?: boolean;
  /** Upright pointy ears (dogs like the pinscher). */
  pointyEars?: boolean;
  /** Small, narrow body and head with a long snout. */
  slim?: boolean;
  /** Tan spots above the eyes (black and tan dogs). */
  brows?: boolean;
}

/** The 11 characters players can pick from (index = PlayerView.look). */
export const LOOKS: AnimalLook[] = [
  { name: 'Bilu', description: 'black cat', kind: 'cat', fur: 0x2f2f38, acc: 0x2f2f38, eyes: 0xf2d14a, whiskers: 0xc9c9d1 },
  { name: 'Biscuit', description: 'golden dog', kind: 'dog', fur: 0xe0b46a, acc: 0xb8843e },
  { name: 'Cotoco', description: 'white cat with no ears', kind: 'cat', fur: 0xf4f1ea, acc: 0xd8d2c4, noEars: true },
  { name: 'Patches', description: 'spotted dog', kind: 'dog', fur: 0xf4efe6, acc: 0x8a5a3b, patch: true },
  { name: 'Emily', description: 'tabby cat', kind: 'cat', fur: 0x9aa3ad, acc: 0x5f6670, stripes: true },
  { name: 'Mocha', description: 'brown dog', kind: 'dog', fur: 0x6b4a35, acc: 0x3d281b },
  { name: 'Nora', description: 'calico cat (white, orange and black)', kind: 'cat', fur: 0xf4efe6, acc: 0xf2a03d, patch: true, patch2: 0x2f2f38 },
  { name: 'Bandit', description: 'gray and white dog', kind: 'dog', fur: 0x8d939c, acc: 0x5d636b, muzzle: 0xf4efe6 },
  { name: 'Bruno', description: 'brown tabby cat on wheels (his back legs are paralyzed)', kind: 'cat', fur: 0xa5835f, acc: 0x5e4630, stripes: true, wheels: true },
  { name: 'Foguete', description: 'brown miniature pinscher', kind: 'dog', fur: 0xa3653d, acc: 0x6f3f24, muzzle: 0xbb835a, pointyEars: true, slim: true },
  { name: 'Jojo', description: 'white cat with black markings', kind: 'cat', fur: 0xf4f1ea, acc: 0x2f2f38, patch: true, patch2: 0x2f2f38 },
];

/** open: normal eyes · blink: closed for a moment · strain: squinting while farting. */
export type Face = 'open' | 'blink' | 'strain';

const PINK = 0xe86a86;
const EAR_PINK = 0xf2a5b4;
const SNOUT = 0xf7e6cf;
const WHITE = 0xffffff;

function bezier(p: number[][], steps: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let pts = p;
    while (pts.length > 1) {
      const next: number[][] = [];
      for (let k = 0; k + 1 < pts.length; k++) {
        const a = pts[k]!;
        const b = pts[k + 1]!;
        next.push([a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t]);
      }
      pts = next;
    }
    out.push({ x: pts[0]![0]!, y: pts[0]![1]! });
  }
  return out;
}

/**
 * Eyes at (x, ±y). Straining eyes are little ">" "<" marks, blinking ones a short line.
 * `color` gives colored eyes with a pupil (for dark fur, where plain dark eyes would vanish).
 */
function drawEyes(g: Pen, x: number, y: number, face: Face, color?: number) {
  const line = color ?? OUTLINE;
  for (const s of [1, -1]) {
    if (face === 'open') {
      if (color !== undefined) {
        g.fillStyle(color);
        g.fillCircle(x, y * s, 0.62);
        g.fillStyle(OUTLINE);
        g.fillCircle(x + 0.08, y * s, 0.3);
      } else {
        g.fillStyle(OUTLINE);
        g.fillCircle(x, y * s, 0.5);
      }
      g.fillStyle(WHITE);
      g.fillCircle(x + 0.15, (y - 0.15) * s, 0.15);
    } else if (face === 'blink') {
      g.lineStyle(0.3, line);
      g.lineBetween(x, (y - 0.45) * s, x, (y + 0.45) * s);
    } else {
      g.lineStyle(0.32, line);
      g.lineBetween(x - 0.4, (y - 0.5) * s, x + 0.25, y * s);
      g.lineBetween(x + 0.25, y * s, x - 0.4, (y + 0.5) * s);
    }
  }
}

/**
 * Draws a top-down animal in raft-local coordinates:
 * +x points to the raft center (where it looks), the tail is at -x.
 * `lift` (0..1) raises the tail while the fart is coming out.
 */
export function drawAnimal(g: Pen, a: AnimalLook, lift: number, wiggle: number, face: Face = 'open') {
  g.clear();
  const lw = 0.55;
  const l = lift + wiggle;

  const tailPts = a.kind === 'cat'
    ? bezier([[-3.2, 0], [-5.5, 0.5], [-6.5, 2.8 - l * 3.2], [-5.2, 4 - l * 5]], 10)
    : bezier([[-3.2, 0], [-5, 0.3], [-5.8, 1.2 - l * 2.5]], 8);
  g.lineStyle(a.kind === 'cat' ? 1.9 : 2.2, OUTLINE);
  g.strokePoints(tailPts);
  g.lineStyle(a.kind === 'cat' ? 1.0 : 1.3, a.fur);
  g.strokePoints(tailPts);

  // Slim dogs (the pinscher) have a narrower body and head.
  const slim = a.slim ? 1 : 0;
  const pawY = 1.9 - slim * 0.4;
  for (const s of [1, -1]) {
    g.fillStyle(a.bib ? 0xf4efe6 : a.fur);
    g.fillCircle(2.1, pawY * s, 0.95 - slim * 0.15);
    g.lineStyle(lw, OUTLINE);
    g.strokeCircle(2.1, pawY * s, 0.95 - slim * 0.15);
  }

  // A cat cart: the back of the body rests on a little wheelchair (axle drawn under the body).
  if (a.wheels) {
    g.lineStyle(0.8, OUTLINE);
    g.lineBetween(-2.4, -4.0, -2.4, 4.0);
  }

  // Straining makes the body puff up a little.
  const puff = face === 'strain' ? 0.35 : 0;
  const bodyW = 7.4 - slim * 0.4 + puff;
  const bodyH = 6.2 - slim * 1.4 + puff;
  g.fillStyle(a.fur);
  g.fillEllipse(-0.6, 0, bodyW, bodyH);
  g.lineStyle(lw, OUTLINE);
  g.strokeEllipse(-0.6, 0, bodyW, bodyH);

  if (a.stripes) {
    g.lineStyle(0.45, a.acc);
    for (const x of [-2.2, -0.9, 0.4]) g.strokePoints(bezier([[x, -2.5], [x + 0.5, 0], [x, 2.5]], 6));
  }
  if (a.patch) {
    g.fillStyle(a.acc);
    g.fillEllipse(-1.4, -1, 3.2, 2.6);
  }
  if (a.patch2 !== undefined) {
    g.fillStyle(a.patch2);
    g.fillEllipse(0.3, 1.3, 2.6, 2.0);
    g.fillEllipse(-2.6, 0.9, 1.4, 1.2);
  }
  if (a.bib) {
    g.fillStyle(a.acc);
    g.fillEllipse(1.6, 0, 2.2, 3.2);
  }

  if (a.wheels) {
    // Harness strap over the back, and the two wheels at the sides of the hips.
    g.lineStyle(0.85, 0xe8483f);
    g.lineBetween(-1.6, -2.9, -1.6, 2.9);
    for (const s of [1, -1]) {
      // Frame bar from the strap to the wheel.
      g.lineStyle(0.5, 0x8c9199);
      g.lineBetween(-1.6, 2.7 * s, -2.4, 4.0 * s);
      // Wheel seen from above: a dark tire with a light rim and a hub.
      g.fillStyle(OUTLINE);
      g.fillEllipse(-2.4, 4.1 * s, 3.8, 1.5);
      g.fillStyle(0xd3d6db);
      g.fillEllipse(-2.4, 4.1 * s, 2.6, 0.7);
      g.fillStyle(OUTLINE);
      g.fillCircle(-2.4, 4.1 * s, 0.35);
    }
  }

  if (a.kind === 'cat') {
    for (const s of a.noEars ? [] : [1, -1]) {
      g.fillStyle(a.fur);
      g.fillTriangle(1.6, 1.4 * s, 2.0, 3.9 * s, 3.7, 1.9 * s);
      g.lineStyle(lw, OUTLINE);
      g.strokeTriangle(1.6, 1.4 * s, 2.0, 3.9 * s, 3.7, 1.9 * s);
      g.fillStyle(EAR_PINK);
      g.fillTriangle(2.1, 1.9 * s, 2.3, 3.1 * s, 3.1, 2.1 * s);
    }
    g.fillStyle(a.fur);
    g.fillCircle(3.2, 0, 2.7);
    g.lineStyle(lw, OUTLINE);
    g.strokeCircle(3.2, 0, 2.7);
    if (a.patch) {
      g.fillStyle(a.acc);
      g.fillEllipse(2.6, -1.2, 2.2, 1.8);
    }
    if (a.patch2 !== undefined) {
      g.fillStyle(a.patch2);
      g.fillEllipse(3.7, 1.3, 1.7, 1.4);
    }
    drawEyes(g, 4.3, 1.05, face, a.eyes);
    for (const s of [1, -1]) {
      g.lineStyle(0.25, a.whiskers ?? OUTLINE);
      g.lineBetween(5.3, 0.6 * s, 6.6, 1.4 * s);
      g.lineBetween(5.3, 0.6 * s, 6.7, 0.7 * s);
    }
    g.fillStyle(PINK);
    g.fillCircle(5.6, 0, 0.38);
  } else {
    // Pointy ears stand up from behind the head (pinscher); floppy ones are drawn on top later.
    if (a.pointyEars) {
      for (const s of [1, -1]) {
        g.fillStyle(a.fur);
        g.fillTriangle(1.3, 1.0 * s, 0.4, 4.9 * s, 3.4, 1.8 * s);
        g.lineStyle(lw, OUTLINE);
        g.strokeTriangle(1.3, 1.0 * s, 0.4, 4.9 * s, 3.4, 1.8 * s);
        g.fillStyle(a.acc);
        g.fillTriangle(1.7, 1.6 * s, 1.0, 3.9 * s, 2.8, 2.0 * s);
      }
    }
    const headR = 2.8 - slim * 0.35;
    g.fillStyle(a.fur);
    g.fillCircle(3.0, 0, headR);
    g.lineStyle(lw, OUTLINE);
    g.strokeCircle(3.0, 0, headR);
    if (a.patch) {
      g.fillStyle(a.acc);
      g.fillEllipse(2.4, 1.3, 2.4, 2.0);
    }
    // A slim dog has a longer, narrower snout.
    const snoutX = 5.1 + slim * 0.3;
    const snoutW = 3.0 + slim * 0.6;
    const snoutH = 2.5 - slim * 0.6;
    g.fillStyle(a.muzzle ?? SNOUT);
    g.fillEllipse(snoutX, 0, snoutW, snoutH);
    g.lineStyle(lw, OUTLINE);
    g.strokeEllipse(snoutX, 0, snoutW, snoutH);
    g.fillStyle(OUTLINE);
    g.fillCircle(snoutX + snoutW / 2 - 0.3, 0, 0.5);
    if (a.brows) {
      // Tan "eyebrow" spots, typical of black and tan dogs.
      g.fillStyle(a.acc);
      for (const s of [1, -1]) g.fillCircle(3.2, 1.55 * s, 0.32);
    }
    drawEyes(g, 3.9, 1.15 - slim * 0.15, face, a.eyes);
    for (const s of a.pointyEars ? [] : [1, -1]) {
      g.fillStyle(a.acc);
      g.fillEllipse(2.0, 2.9 * s, 3.8, 2.0);
      g.lineStyle(lw, OUTLINE);
      g.strokeEllipse(2.0, 2.9 * s, 3.8, 2.0);
    }
  }
}
