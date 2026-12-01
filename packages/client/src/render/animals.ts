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
  name: string;
  kind: 'cat' | 'dog';
  fur: number;
  acc: number;
  stripes?: boolean;
  patch?: boolean;
  bib?: boolean;
  /** Muzzle in a different color (dark dog). */
  muzzle?: number;
}

/** The 8 looks players can pick from (index = PlayerView.look). */
export const LOOKS: AnimalLook[] = [
  { name: 'Ginger cat', kind: 'cat', fur: 0xf2a03d, acc: 0xc9721c, stripes: true },
  { name: 'Golden dog', kind: 'dog', fur: 0xe0b46a, acc: 0xb8843e },
  { name: 'Gray cat', kind: 'cat', fur: 0x9aa3ad, acc: 0x6f7781, stripes: true },
  { name: 'Spotted dog', kind: 'dog', fur: 0xf4efe6, acc: 0x8a5a3b, patch: true },
  { name: 'Tuxedo cat', kind: 'cat', fur: 0x3a3a46, acc: 0xf4efe6, bib: true },
  { name: 'Brown dog', kind: 'dog', fur: 0x6b4a35, acc: 0x3d281b },
  { name: 'Calico cat', kind: 'cat', fur: 0xf4efe6, acc: 0xf2a03d, patch: true },
  { name: 'Black dog', kind: 'dog', fur: 0x2f2f38, acc: 0xc9844a, muzzle: 0xc9844a },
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

/** Eyes at (x, ±y). Straining eyes are little ">" "<" marks, blinking ones a short line. */
function drawEyes(g: Pen, x: number, y: number, face: Face) {
  for (const s of [1, -1]) {
    if (face === 'open') {
      g.fillStyle(OUTLINE);
      g.fillCircle(x, y * s, 0.5);
      g.fillStyle(WHITE);
      g.fillCircle(x + 0.15, (y - 0.15) * s, 0.15);
    } else if (face === 'blink') {
      g.lineStyle(0.3, OUTLINE);
      g.lineBetween(x, (y - 0.45) * s, x, (y + 0.45) * s);
    } else {
      g.lineStyle(0.32, OUTLINE);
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

  for (const s of [1, -1]) {
    g.fillStyle(a.bib ? 0xf4efe6 : a.fur);
    g.fillCircle(2.1, 1.9 * s, 0.95);
    g.lineStyle(lw, OUTLINE);
    g.strokeCircle(2.1, 1.9 * s, 0.95);
  }

  // Straining makes the body puff up a little.
  const puff = face === 'strain' ? 0.35 : 0;
  g.fillStyle(a.fur);
  g.fillEllipse(-0.6, 0, 7.4 + puff, 6.2 + puff);
  g.lineStyle(lw, OUTLINE);
  g.strokeEllipse(-0.6, 0, 7.4 + puff, 6.2 + puff);

  if (a.stripes) {
    g.lineStyle(0.45, a.acc);
    for (const x of [-2.2, -0.9, 0.4]) g.strokePoints(bezier([[x, -2.5], [x + 0.5, 0], [x, 2.5]], 6));
  }
  if (a.patch) {
    g.fillStyle(a.acc);
    g.fillEllipse(-1.4, -1, 3.2, 2.6);
  }
  if (a.bib) {
    g.fillStyle(a.acc);
    g.fillEllipse(1.6, 0, 2.2, 3.2);
  }

  if (a.kind === 'cat') {
    for (const s of [1, -1]) {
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
    drawEyes(g, 4.3, 1.05, face);
    for (const s of [1, -1]) {
      g.lineStyle(0.25, OUTLINE);
      g.lineBetween(5.3, 0.6 * s, 6.6, 1.4 * s);
      g.lineBetween(5.3, 0.6 * s, 6.7, 0.7 * s);
    }
    g.fillStyle(PINK);
    g.fillCircle(5.6, 0, 0.38);
  } else {
    g.fillStyle(a.fur);
    g.fillCircle(3.0, 0, 2.8);
    g.lineStyle(lw, OUTLINE);
    g.strokeCircle(3.0, 0, 2.8);
    if (a.patch) {
      g.fillStyle(a.acc);
      g.fillEllipse(2.4, 1.3, 2.4, 2.0);
    }
    g.fillStyle(a.muzzle ?? SNOUT);
    g.fillEllipse(5.1, 0, 3.0, 2.5);
    g.lineStyle(lw, OUTLINE);
    g.strokeEllipse(5.1, 0, 3.0, 2.5);
    g.fillStyle(OUTLINE);
    g.fillCircle(6.3, 0, 0.55);
    drawEyes(g, 3.9, 1.15, face);
    for (const s of [1, -1]) {
      g.fillStyle(a.acc);
      g.fillEllipse(2.0, 2.9 * s, 3.8, 2.0);
      g.lineStyle(lw, OUTLINE);
      g.strokeEllipse(2.0, 2.9 * s, 3.8, 2.0);
    }
  }
}
