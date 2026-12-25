import Phaser from 'phaser';
import { bankXAt, currentAt, type LevelData, type Segment, type Vec2 } from '@toot/shared';
import { OUTLINE } from './animals.ts';
import { drawObstacles } from './obstacles.ts';
import { toPoints } from './points.ts';

const GRASS = 0x7cc66b;
const GRASS_EDGE = 0x3f7d3a;
const ROCK = 0x9aa0a8;
const ROCK_LIGHT = 0xc3c7cc;
const THORN_BALL = 0x7a3b2e;
const THORN_SPIKE = 0xe9dfc4;
const BRANCH = 0x8a5a36;
const FLAG_TODO = 0xf2c94c;
const FLAG_DONE = 0x3fbf7f;
const FAR = 4000;

export interface LevelView {
  /** Paints the checkpoint flags: reached ones turn green. */
  setCheckpointReached(lastReached: number): void;
  /** Moves the streaks that show the currents, and the obstacles (`time` = race clock, in seconds). */
  update(dt: number, time: number): void;
}

/** Draws the whole level (static) and returns handles for the parts that change. */
export function drawLevel(scene: Phaser.Scene, level: LevelData): LevelView {
  drawLand(scene, level);
  drawFinish(scene, level);
  drawCheckpointLines(scene, level);
  drawRocks(scene, level);
  drawBranches(scene, level.branches);
  drawThorns(scene, level);

  const flags = scene.add.graphics().setDepth(2);
  const currents = drawCurrents(scene, level);
  const obstacles = drawObstacles(scene, level);
  const view: LevelView = {
    update(dt, time) {
      currents(dt);
      obstacles(dt, time);
    },
    setCheckpointReached(lastReached) {
      flags.clear();
      level.checkpoints.forEach((cp, i) => {
        const color = i <= lastReached ? FLAG_DONE : FLAG_TODO;
        drawFlag(flags, bankXAt(level.leftBank, cp.y) - 18, cp.y, color, -1);
        drawFlag(flags, bankXAt(level.rightBank, cp.y) + 18, cp.y, color, 1);
      });
    },
  };
  view.setCheckpointReached(-1);
  return view;
}

/** One white streak drifting with the water. */
interface Streak {
  img: Phaser.GameObjects.Image;
  zone: number;
  age: number;
  life: number;
}

/** Water units per streak: lower = more streaks. */
const STREAK_AREA = 20000;

/**
 * Currents are shown as short white streaks that drift with the water and fade in and out.
 * Returns the per-frame update.
 */
function drawCurrents(scene: Phaser.Scene, level: LevelData): (dt: number) => void {
  const zones = level.currents ?? [];
  if (!zones.length) return () => {};
  if (!scene.textures.exists('streak')) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(0xffffff, 1);
    // Thin tail, round head: points the way the water flows (+x, rotated per current).
    g.fillTriangle(0, 3, 42, 0.5, 42, 5.5);
    g.fillCircle(42, 3, 3);
    g.generateTexture('streak', 46, 6);
    g.destroy();
  }
  const place = (s: Streak) => {
    const z = zones[s.zone]!;
    const lo = Math.min(z.y0, z.y1);
    const hi = Math.max(z.y0, z.y1);
    const y = lo + Math.random() * (hi - lo);
    const left = Math.max(bankXAt(level.leftBank, y) + 20, z.xMin ?? -Infinity);
    const right = Math.min(bankXAt(level.rightBank, y) - 20, z.xMax ?? Infinity);
    s.img.setPosition(left + Math.random() * Math.max(0, right - left), y);
    s.img.setRotation(Math.atan2(z.vy, z.vx));
    s.age = 0;
    s.life = 1.2 + Math.random() * 1.6;
  };
  const streaks: Streak[] = [];
  zones.forEach((z, zone) => {
    const midY = (z.y0 + z.y1) / 2;
    const width = Math.min(bankXAt(level.rightBank, midY), z.xMax ?? Infinity) - Math.max(bankXAt(level.leftBank, midY), z.xMin ?? -Infinity);
    const count = Math.round((Math.abs(z.y0 - z.y1) * Math.max(100, width)) / STREAK_AREA);
    for (let i = 0; i < count; i++) {
      const s: Streak = { img: scene.add.image(0, 0, 'streak').setDepth(0.5).setAlpha(0), zone, age: 0, life: 1 };
      place(s);
      s.age = Math.random() * s.life;
      streaks.push(s);
    }
  });
  return (dt) => {
    for (const s of streaks) {
      s.age += dt;
      if (s.age >= s.life) place(s);
      const w = currentAt(zones, s.img.x, s.img.y);
      s.img.x += w.x * dt;
      s.img.y += w.y * dt;
      const speed = Math.hypot(w.x, w.y);
      s.img.setAlpha(Math.sin((Math.PI * s.age) / s.life) * Math.min(0.85, speed / 90));
    }
  };
}

function drawLand(scene: Phaser.Scene, level: LevelData) {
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
}

function drawRocks(scene: Phaser.Scene, level: LevelData) {
  const g = scene.add.graphics().setDepth(2);
  for (const r of level.rocks) {
    g.fillStyle(ROCK);
    g.fillCircle(r.x, r.y, r.r);
    g.lineStyle(4, OUTLINE);
    g.strokeCircle(r.x, r.y, r.r);
    g.fillStyle(ROCK_LIGHT);
    g.fillCircle(r.x - r.r * 0.35, r.y - r.r * 0.35, r.r * 0.3);
  }
}

/** Thorn balls: a dark ball with pale spikes all around, so they read as "dangerous". */
function drawThorns(scene: Phaser.Scene, level: LevelData) {
  const g = scene.add.graphics().setDepth(2);
  for (const t of level.thorns) {
    const spikes = 12;
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * Math.PI * 2;
      const tip = t.r + 12;
      const half = 0.17;
      const pts = [
        { x: t.x + Math.cos(a - half) * (t.r - 2), y: t.y + Math.sin(a - half) * (t.r - 2) },
        { x: t.x + Math.cos(a) * tip, y: t.y + Math.sin(a) * tip },
        { x: t.x + Math.cos(a + half) * (t.r - 2), y: t.y + Math.sin(a + half) * (t.r - 2) },
      ];
      g.fillStyle(THORN_SPIKE);
      g.fillPoints(toPoints(pts), true);
      g.lineStyle(3, OUTLINE);
      g.strokePoints(toPoints(pts), false);
    }
    g.fillStyle(THORN_BALL);
    g.fillCircle(t.x, t.y, t.r);
    g.lineStyle(4, OUTLINE);
    g.strokeCircle(t.x, t.y, t.r);
    g.fillStyle(0x9c5443);
    g.fillCircle(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.28);
  }
}

/** Thorny branches: a thick brown stick with small spikes along both sides. */
function drawBranches(scene: Phaser.Scene, branches: readonly Segment[]) {
  const g = scene.add.graphics().setDepth(2);
  for (const b of branches) {
    const len = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1;
    const ux = (b.bx - b.ax) / len;
    const uy = (b.by - b.ay) / len;
    const nx = -uy;
    const ny = ux;
    for (let d = 18; d < len - 8; d += 24) {
      for (const side of [1, -1]) {
        const cx = b.ax + ux * d;
        const cy = b.ay + uy * d;
        const pts = [
          { x: cx - ux * 6 + nx * side * 5, y: cy - uy * 6 + ny * side * 5 },
          { x: cx + ux * 3 + nx * side * 18, y: cy + uy * 3 + ny * side * 18 },
          { x: cx + ux * 6 + nx * side * 5, y: cy + uy * 6 + ny * side * 5 },
        ];
        g.fillStyle(THORN_SPIKE);
        g.fillPoints(toPoints(pts), true);
        g.lineStyle(2.5, OUTLINE);
        g.strokePoints(toPoints(pts), false);
      }
    }
    g.lineStyle(20, OUTLINE);
    g.lineBetween(b.ax, b.ay, b.bx, b.by);
    g.lineStyle(13, BRANCH);
    g.lineBetween(b.ax, b.ay, b.bx, b.by);
    g.fillStyle(OUTLINE);
    g.fillCircle(b.bx, b.by, 10);
    g.fillStyle(BRANCH);
    g.fillCircle(b.bx, b.by, 6.5);
  }
}

function drawCheckpointLines(scene: Phaser.Scene, level: LevelData) {
  const g = scene.add.graphics().setDepth(1);
  g.lineStyle(4, 0xffffff, 0.55);
  for (const cp of level.checkpoints) {
    const l = bankXAt(level.leftBank, cp.y);
    const r = bankXAt(level.rightBank, cp.y);
    for (let x = l + 10; x < r - 10; x += 36) g.lineBetween(x, cp.y, Math.min(x + 20, r - 10), cp.y);
  }
}

function drawFlag(g: Phaser.GameObjects.Graphics, x: number, y: number, color: number, dir: number) {
  g.lineStyle(5, OUTLINE);
  g.lineBetween(x, y + 10, x, y - 60);
  g.fillStyle(color);
  g.fillTriangle(x, y - 60, x, y - 30, x - dir * 34, y - 45);
  g.lineStyle(3, OUTLINE);
  g.strokeTriangle(x, y - 60, x, y - 30, x - dir * 34, y - 45);
}

/** Checkered band across the river, just past the finish line. */
function drawFinish(scene: Phaser.Scene, level: LevelData) {
  const g = scene.add.graphics().setDepth(1);
  const y = level.finishY;
  const size = 30;
  const l = Math.max(bankXAt(level.leftBank, y), bankXAt(level.leftBank, y - size * 2));
  const r = Math.min(bankXAt(level.rightBank, y), bankXAt(level.rightBank, y - size * 2));
  for (let row = 0; row < 2; row++) {
    for (let i = 0; l + i * size < r; i++) {
      const x = l + i * size;
      g.fillStyle((i + row) % 2 ? 0xffffff : OUTLINE);
      g.fillRect(x, y - (row + 1) * size, Math.min(size, r - x), size);
    }
  }
  g.lineStyle(4, OUTLINE);
  g.strokeRect(l, y - size * 2, r - l, size * 2);
}

/** Creates the water ripple texture, used by a TileSprite that follows the camera. */
export function makeWaveTexture(scene: Phaser.Scene, key: string) {
  const size = 256;
  const g = scene.make.graphics({}, false);
  g.lineStyle(3, 0x9ad6f0);
  const waves = [[20, 30], [150, 60], [70, 120], [190, 170], [30, 210], [120, 235]];
  for (const [x, y] of waves) {
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 12; i++) pts.push({ x: x! + i * 4, y: y! + Math.sin(i / 2) * 4 });
    g.strokePoints(toPoints(pts));
  }
  g.generateTexture(key, size, size);
  g.destroy();
}
