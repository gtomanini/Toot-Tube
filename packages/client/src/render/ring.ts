import type Phaser from 'phaser';
import { OUTLINE } from './animals.ts';

const RED = 0xe8483f;
const WHITE = 0xf4f1ea;

/** Draws the striped raft in local units (outer radius 14, inner 8). */
export function drawRing(g: Phaser.GameObjects.Graphics, outer = 14, inner = 8, lineWidth = 0.7) {
  for (let k = 0; k < 8; k++) {
    const a0 = (k * Math.PI) / 4;
    const a1 = a0 + Math.PI / 4;
    g.fillStyle(k % 2 ? WHITE : RED);
    g.beginPath();
    g.arc(0, 0, outer, a0, a1);
    g.arc(0, 0, inner, a1, a0, true);
    g.closePath();
    g.fillPath();
  }
  g.lineStyle(lineWidth, OUTLINE);
  g.strokeCircle(0, 0, outer);
  g.strokeCircle(0, 0, inner);
}
