import type Phaser from 'phaser';
import type { LevelData, Vec2 } from '@toot/shared';
import { OUTLINE } from './animals.ts';
import { toPoints } from './points.ts';

const GRASS = 0x7cc66b;
const GRASS_EDGE = 0x3f7d3a;
const ROCK = 0x9aa0a8;
const ROCK_LIGHT = 0xc3c7cc;
const FAR = 4000;

/** Draws the level banks and rocks (static). */
export function drawLevel(scene: Phaser.Scene, level: LevelData) {
  const land = scene.add.graphics().setDepth(1);
  const L = level.leftBank;
  const R = level.rightBank;
  const first = (pts: Vec2[]) => pts[0]!;
  const last = (pts: Vec2[]) => pts[pts.length - 1]!;

  land.fillStyle(GRASS);
  land.fillPoints(toPoints([...L, { x: last(L).x - FAR, y: last(L).y - FAR }, { x: first(L).x - FAR, y: first(L).y + FAR }]), true);
  land.fillPoints(toPoints([...R, { x: last(R).x + FAR, y: last(R).y - FAR }, { x: first(R).x + FAR, y: first(R).y + FAR }]), true);
  // Land before the start and past the end of the river.
  land.fillPoints(toPoints([first(L), first(R), { x: first(R).x + FAR, y: first(R).y + FAR }, { x: first(L).x - FAR, y: first(L).y + FAR }]), true);
  land.fillPoints(toPoints([last(L), last(R), { x: last(R).x + FAR, y: last(R).y - FAR }, { x: last(L).x - FAR, y: last(L).y - FAR }]), true);

  land.lineStyle(5, GRASS_EDGE);
  land.strokePoints(toPoints(L));
  land.strokePoints(toPoints(R));
  land.lineBetween(first(L).x, first(L).y, first(R).x, first(R).y);
  land.lineBetween(last(L).x, last(L).y, last(R).x, last(R).y);

  // Grass tufts on the banks, to give a sense of motion.
  land.lineStyle(3, GRASS_EDGE);
  for (const [bank, dir] of [[L, -1], [R, 1]] as const) {
    for (let i = 0; i + 1 < bank.length; i++) {
      const a = bank[i]!;
      const b = bank[i + 1]!;
      for (let k = 1; k < 4; k++) {
        const x = a.x + ((b.x - a.x) * k) / 4 + dir * (40 + ((i * 7 + k * 13) % 5) * 25);
        const y = a.y + ((b.y - a.y) * k) / 4;
        land.lineBetween(x - 6, y + 6, x, y - 6);
        land.lineBetween(x, y - 6, x + 6, y + 6);
      }
    }
  }

  const rocks = scene.add.graphics().setDepth(2);
  for (const r of level.rocks) {
    rocks.fillStyle(ROCK);
    rocks.fillCircle(r.x, r.y, r.r);
    rocks.lineStyle(4, OUTLINE);
    rocks.strokeCircle(r.x, r.y, r.r);
    rocks.fillStyle(ROCK_LIGHT);
    rocks.fillCircle(r.x - r.r * 0.35, r.y - r.r * 0.35, r.r * 0.3);
  }
}

/** Creates the water ripple texture, used by a TileSprite that follows the camera. */
export function makeWaveTexture(scene: Phaser.Scene, key: string) {
  const size = 256;
  const g = scene.make.graphics({}, false);
  g.lineStyle(3, 0x9ad6f0);
  const waves = [[20, 30], [150, 60], [70, 120], [190, 170], [30, 210], [120, 235]];
  for (const [x, y] of waves) {
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i <= 12; i++) pts.push({ x: x! + i * 4, y: y! + Math.sin(i / 2) * 4 });
    g.strokePoints(toPoints(pts));
  }
  g.generateTexture(key, size, size);
  g.destroy();
}
