import type Phaser from 'phaser';
import { toPoints } from './points.ts';

export const OUTLINE = 0x2b2d42;

export interface AnimalLook {
  kind: 'cat' | 'dog';
  fur: number;
  acc: number;
  stripes?: boolean;
  patch?: boolean;
  bib?: boolean;
  /** Muzzle in a different color (dark dog). */
  muzzle?: number;
}

export const DEFAULT_LOOKS: AnimalLook[] = [
  { kind: 'cat', fur: 0xf2a03d, acc: 0xc9721c, stripes: true },
  { kind: 'dog', fur: 0xe0b46a, acc: 0xb8843e },
  { kind: 'cat', fur: 0x9aa3ad, acc: 0x6f7781, stripes: true },
  { kind: 'dog', fur: 0xf4efe6, acc: 0x8a5a3b, patch: true },
];

const PINK = 0xe86a86;
const EAR_PINK = 0xf2a5b4;
const SNOUT = 0xf7e6cf;
const WHITE = 0xffffff;

function bezier(p: number[][], steps: number): Phaser.Types.Math.Vector2Like[] {
  const out: Phaser.Types.Math.Vector2Like[] = [];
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
 * Draws a top-down animal in raft-local coordinates:
 * +x points to the raft center (where it looks), the tail is at -x.
 * `lift` (0..1) raises the tail while the fart is coming out.
 */
export function drawAnimal(g: Phaser.GameObjects.Graphics, a: AnimalLook, lift: number, wiggle: number) {
  g.clear();
  const lw = 0.55;
  const l = lift + wiggle;

  const tailPts = a.kind === 'cat'
    ? bezier([[-3.2, 0], [-5.5, 0.5], [-6.5, 2.8 - l * 3.2], [-5.2, 4 - l * 5]], 10)
    : bezier([[-3.2, 0], [-5, 0.3], [-5.8, 1.2 - l * 2.5]], 8);
  g.lineStyle(a.kind === 'cat' ? 1.9 : 2.2, OUTLINE);
  g.strokePoints(toPoints(tailPts));
  g.lineStyle(a.kind === 'cat' ? 1.0 : 1.3, a.fur);
  g.strokePoints(toPoints(tailPts));

  for (const s of [1, -1]) {
    g.fillStyle(a.bib ? 0xf4efe6 : a.fur);
    g.fillCircle(2.1, 1.9 * s, 0.95);
    g.lineStyle(lw, OUTLINE);
    g.strokeCircle(2.1, 1.9 * s, 0.95);
  }

  g.fillStyle(a.fur);
  g.fillEllipse(-0.6, 0, 7.4, 6.2);
  g.lineStyle(lw, OUTLINE);
  g.strokeEllipse(-0.6, 0, 7.4, 6.2);

  if (a.stripes) {
    g.lineStyle(0.45, a.acc);
    for (const x of [-2.2, -0.9, 0.4]) {
      g.strokePoints(toPoints(bezier([[x, -2.5], [x + 0.5, 0], [x, 2.5]], 6)));
    }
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
    for (const s of [1, -1]) {
      g.fillStyle(OUTLINE);
      g.fillCircle(4.3, 1.05 * s, 0.5);
      g.fillStyle(WHITE);
      g.fillCircle(4.45, 0.9 * s, 0.15);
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
    for (const s of [1, -1]) {
      g.fillStyle(OUTLINE);
      g.fillCircle(3.9, 1.15 * s, 0.5);
      g.fillStyle(WHITE);
      g.fillCircle(4.05, 1.0 * s, 0.15);
      g.fillStyle(a.acc);
      g.fillEllipse(2.0, 2.9 * s, 3.8, 2.0);
      g.lineStyle(lw, OUTLINE);
      g.strokeEllipse(2.0, 2.9 * s, 3.8, 2.0);
    }
  }
}
