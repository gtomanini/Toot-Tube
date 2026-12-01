import Phaser from 'phaser';
import { drawRing } from '../render/ring.ts';
import { makeWaveTexture } from '../render/level.ts';

/** Calm water with a bobbing tube, shown behind the menu and the lobby. */
export class BackdropScene extends Phaser.Scene {
  private raft!: Phaser.GameObjects.Graphics;
  private waves!: Phaser.GameObjects.TileSprite;

  constructor() {
    super('backdrop');
  }

  create() {
    this.cameras.main.setBackgroundColor('#58b4e0');
    if (!this.textures.exists('waves')) makeWaveTexture(this, 'waves');
    this.waves = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'waves').setOrigin(0);
    this.raft = this.add.graphics();
    drawRing(this.raft);
    this.raft.setScale(5);
    const onResize = () => this.waves.setSize(this.scale.width, this.scale.height);
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => this.scale.off('resize', onResize));
  }

  override update(time: number) {
    const { width, height } = this.scale;
    this.raft.setPosition(width / 2, height * 0.82 + Math.sin(time / 600) * 6);
    this.raft.rotation = Math.sin(time / 900) * 0.15;
    this.waves.tilePositionY = -time * 0.01;
  }
}
