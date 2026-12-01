import Phaser from 'phaser';
import { GAME_NAME } from '@toot/shared';
import { joinRaft } from '../net.ts';

const OUTLINE = 0x2b2d42;
const RED = 0xe8483f;
const WHITE = 0xf4f1ea;

/** Stage 0 title screen: shows the name, a bobbing raft and the connection status. Kept for Stage 3. */
export class TitleScene extends Phaser.Scene {
  private raft!: Phaser.GameObjects.Graphics;
  private status!: Phaser.GameObjects.Text;

  constructor() {
    super('title');
  }

  create() {
    this.raft = this.add.graphics();
    this.drawRaft(this.raft, 70);

    this.add.text(0, 0, GAME_NAME, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '64px',
      fontStyle: 'bold',
      color: '#f4f1ea',
      stroke: '#2b2d42',
      strokeThickness: 10,
    }).setOrigin(0.5).setName('title');

    this.status = this.add.text(0, 0, 'Connecting to server...', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '20px',
      color: '#f4f1ea',
      stroke: '#2b2d42',
      strokeThickness: 5,
    }).setOrigin(0.5);

    this.layout();
    this.scale.on('resize', () => this.layout());
    this.connect();
  }

  override update(time: number) {
    this.raft.rotation = Math.sin(time / 900) * 0.15;
    this.raft.y = this.scale.height / 2 + Math.sin(time / 600) * 6;
  }

  private layout() {
    const { width, height } = this.scale;
    this.raft.setPosition(width / 2, height / 2);
    (this.children.getByName('title') as Phaser.GameObjects.Text | null)?.setPosition(width / 2, height / 2 - 140);
    this.status.setPosition(width / 2, height / 2 + 130);
  }

  private drawRaft(g: Phaser.GameObjects.Graphics, outer: number) {
    const inner = outer * 0.57;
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
    g.lineStyle(5, OUTLINE);
    g.strokeCircle(0, 0, outer);
    g.strokeCircle(0, 0, inner);
  }

  private async connect() {
    try {
      const room = await joinRaft();
      const refresh = () => {
        const count = (room.state as { players?: { size: number } }).players?.size ?? 0;
        this.status.setText(`Connected · room ${room.roomId} · ${count} player(s)`);
      };
      room.onStateChange(refresh);
      room.onLeave(() => this.status.setText('Disconnected from server'));
      refresh();
    } catch (err) {
      console.error(err);
      this.status.setText('Could not connect. Is the server running?');
    }
  }
}
