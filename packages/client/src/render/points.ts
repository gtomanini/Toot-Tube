import Phaser from 'phaser';

/** Converts plain points into the type Phaser drawing functions expect. */
export function toPoints(list: readonly { x: number; y: number }[]): Phaser.Math.Vector2[] {
  return list.map((p) => new Phaser.Math.Vector2(p.x, p.y));
}
