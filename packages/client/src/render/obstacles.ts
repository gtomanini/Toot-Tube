import Phaser from 'phaser';
import {
  GATOR_HALF,
  GATOR_RADIUS,
  LOG_RADIUS,
  driftAt,
  type Gator,
  type LevelData,
  type Log,
  type Whirlpool,
} from '@toot/shared';
import { OUTLINE } from './animals.ts';
import { toPoints } from './points.ts';

const BARK = 0x9a6a3f;
const BARK_DARK = 0x6e4423;
const WOOD = 0xe3bd86;
const GATOR = 0x4f8f4a;
const GATOR_DARK = 0x35693a;

/** Draws the moving obstacles; the returned function places them for a race time in seconds. */
export function drawObstacles(scene: Phaser.Scene, level: LevelData): (dt: number, time: number) => void {
  const updates = [
    ...(level.whirlpools ?? []).map((p) => drawWhirlpool(scene, p)),
    ...(level.logs ?? []).map((l) => drawLog(scene, l)),
    ...(level.gators ?? []).map((g) => drawGator(scene, g)),
  ];
  return (dt, time) => updates.forEach((u) => u(dt, time));
}

function drawWhirlpool(scene: Phaser.Scene, p: Whirlpool) {
  const g = scene.add.graphics({ x: p.x, y: p.y }).setDepth(0.6);
  g.fillStyle(0x3f97c4, 0.35);
  g.fillCircle(0, 0, p.r);
  g.fillStyle(0x2f7fab, 0.45);
  g.fillCircle(0, 0, p.r * 0.62);
  g.fillStyle(0x1d5f86, 0.7);
  g.fillCircle(0, 0, p.r * 0.2);
  // Foam arms spiral into the center, trailing behind the way it turns.
  for (let arm = 0; arm < 3; arm++) {
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const k = i / 26;
      const a = (arm / 3) * Math.PI * 2 + p.spin * k * Math.PI * 1.7;
      const d = p.r * (0.95 - 0.8 * k);
      pts.push({ x: Math.cos(a) * d, y: Math.sin(a) * d });
    }
    g.lineStyle(6, 0xffffff, 0.75);
    g.strokePoints(toPoints(pts));
  }
  return (dt: number) => {
    g.rotation += p.spin * 1.6 * dt;
  };
}

function drawLog(scene: Phaser.Scene, log: Log) {
  const g = scene.add.graphics().setDepth(2.2).setRotation(log.angle);
  const w = log.half * 2;
  const r = LOG_RADIUS;
  g.fillStyle(BARK);
  g.fillRoundedRect(-log.half - r, -r, w + r * 2, r * 2, r);
  g.lineStyle(3, BARK_DARK);
  for (const [y, from, to] of [[-6, -0.8, 0.1], [-6, 0.35, 0.8], [3, -0.4, 0.75], [9, -0.75, -0.1]] as const) {
    g.lineBetween(from * log.half, y, to * log.half, y);
  }
  g.lineStyle(4, OUTLINE);
  g.strokeRoundedRect(-log.half - r, -r, w + r * 2, r * 2, r);
  // Cut end, with its rings.
  g.fillStyle(WOOD);
  g.fillEllipse(log.half + r - 7, 0, 13, r * 2 - 5);
  g.lineStyle(2.5, OUTLINE);
  g.strokeEllipse(log.half + r - 7, 0, 13, r * 2 - 5);
  g.lineStyle(2, BARK);
  g.strokeEllipse(log.half + r - 7, 0, 5, r - 4);
  return (_dt: number, time: number) => {
    const p = driftAt(log, time);
    g.setPosition(p.x, p.y);
  };
}

/** Seen from above, facing +x: a tail that sways, four paws, a long snout and eyes on top. */
function drawGator(scene: Phaser.Scene, gator: Gator) {
  const r = GATOR_RADIUS;
  const tail = scene.add.graphics({ x: -18, y: 0 });
  const tailShape = toPoints([{ x: 6, y: -11 }, { x: -46, y: 0 }, { x: 6, y: 11 }]);
  tail.fillStyle(GATOR);
  tail.fillPoints(tailShape, true);
  tail.lineStyle(3.5, OUTLINE);
  tail.strokePoints(tailShape, false);

  const g = scene.add.graphics();
  g.fillStyle(GATOR_DARK);
  g.lineStyle(3, OUTLINE);
  for (const x of [-12, 16]) {
    for (const s of [1, -1]) {
      g.fillEllipse(x, 17 * s, 13, 11);
      g.strokeEllipse(x, 17 * s, 13, 11);
    }
  }
  const snout = GATOR_HALF + r - 24;
  g.fillStyle(GATOR);
  g.lineStyle(3.5, OUTLINE);
  g.fillRoundedRect(24, -10, snout, 20, 9);
  g.strokeRoundedRect(24, -10, snout, 20, 9);
  g.fillEllipse(0, 0, 62, 32);
  g.strokeEllipse(0, 0, 62, 32);
  // Ridges on the back.
  g.fillStyle(GATOR_DARK);
  for (const x of [-20, -8, 4]) for (const s of [1, -1]) g.fillTriangle(x, 3 * s, x + 9, 3 * s, x + 4, 10 * s);
  // Teeth along the snout, nostrils and eyes.
  g.fillStyle(0xffffff);
  for (const x of [38, 46, 54]) for (const s of [1, -1]) g.fillTriangle(x, 9 * s, x + 6, 9 * s, x + 3, 14 * s);
  g.fillStyle(OUTLINE);
  for (const s of [1, -1]) g.fillCircle(24 + snout - 6, 4 * s, 1.8);
  for (const s of [1, -1]) {
    g.fillStyle(0xf2d14a);
    g.fillCircle(27, 8 * s, 5.5);
    g.lineStyle(2.5, OUTLINE);
    g.strokeCircle(27, 8 * s, 5.5);
    g.fillStyle(OUTLINE);
    g.fillEllipse(28, 8 * s, 5, 2.4);
  }

  const body = scene.add.container(0, 0, [tail, g]).setDepth(2.4);
  const heading = Math.atan2(gator.dy, gator.dx);
  const top = (Math.hypot(gator.dx, gator.dy) * Math.PI * 2) / gator.period;
  return (_dt: number, time: number) => {
    const p = driftAt(gator, time);
    body.setPosition(p.x, p.y);
    // It turns around smoothly while it slows down at each end of its patrol.
    const along = (p.vx * Math.cos(heading) + p.vy * Math.sin(heading)) / (top || 1);
    const turn = Math.max(-1, Math.min(1, along * 3));
    body.setRotation(heading + ((1 - turn) * Math.PI) / 2);
    tail.setRotation(Math.sin(time * 7) * 0.28);
  };
}
