import Phaser from 'phaser';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  FIXED_STEP,
  GAME_NAME,
  LEVELS,
  POP_DURATION,
  RAFT_RADIUS,
  SEAT_KEYS,
  buildWorld,
  createRun,
  fartDirection,
  formatTime,
  seatOutward,
  stepRun,
  type Difficulty,
  type LevelData,
  type LevelWorld,
  type PhysicsConfig,
  type RunEvent,
  type RunState,
} from '@toot/shared';
import { DEFAULT_LOOKS, drawAnimal } from '../render/animals.ts';
import { drawRing } from '../render/ring.ts';
import { drawLevel, makeWaveTexture, type LevelView } from '../render/level.ts';
import { TuningPanel } from '../tuning.ts';

/** Raft drawing units (radius 14) → world units. */
const RAFT_SCALE = RAFT_RADIUS / 14;
/** Distance from the center to each animal, in drawing units. */
const SEAT_DRAW_RADIUS = 11.2;
const PUFFS_PER_SECOND = 35;
const PUFF_LIFE = 0.9;
const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard', 'chaos'];
const TEXT_FONT = 'system-ui, sans-serif';

interface Puff {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  grow: number;
}

/** Stage 2: a full offline level. One person controls all 4 seats with W D S A. */
export class GameScene extends Phaser.Scene {
  private level: LevelData = LEVELS[0]!;
  private world!: LevelWorld;
  private run!: RunState;
  private difficulty: Difficulty = 'normal';
  private cfg: PhysicsConfig = { ...DIFFICULTIES.normal };
  private accumulator = 0;

  private levelView!: LevelView;
  private raft!: Phaser.GameObjects.Container;
  private animals: Phaser.GameObjects.Graphics[] = [];
  private labels: Phaser.GameObjects.Text[] = [];
  private lift = [0, 0, 0, 0];
  private seatKeys: Phaser.Input.Keyboard.Key[] = [];
  private held = [false, false, false, false];

  private puffs: Puff[] = [];
  private puffCarry = [0, 0, 0, 0];
  private waves!: Phaser.GameObjects.TileSprite;
  private hud!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private victory!: Phaser.GameObjects.Container;
  private victoryText!: Phaser.GameObjects.Text;
  private panel!: TuningPanel;

  constructor() {
    super('game');
  }

  create() {
    this.world = buildWorld(this.level);
    this.run = createRun(this.level);

    makeWaveTexture(this, 'waves');
    this.makePuffTexture();
    this.waves = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'waves')
      .setOrigin(0).setScrollFactor(0).setDepth(0);
    this.levelView = drawLevel(this, this.level);

    const ring = this.add.graphics();
    drawRing(ring);
    this.raft = this.add.container(this.run.body.x, this.run.body.y, [ring]).setScale(RAFT_SCALE).setDepth(4);
    for (let seat = 0; seat < 4; seat++) {
      const g = this.add.graphics();
      const a = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][seat]!;
      g.setPosition(Math.cos(a) * SEAT_DRAW_RADIUS, Math.sin(a) * SEAT_DRAW_RADIUS);
      g.setRotation(a + Math.PI);
      this.raft.add(g);
      this.animals.push(g);

      this.labels.push(this.add.text(0, 0, SEAT_KEYS[seat]!, {
        fontFamily: TEXT_FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#f4f1ea',
        stroke: '#2b2d42',
        strokeThickness: 6,
      }).setOrigin(0.5).setDepth(5));
    }

    const kb = this.input.keyboard!;
    this.seatKeys = SEAT_KEYS.map((k) => kb.addKey(k));
    kb.on('keydown-R', () => this.restart());
    kb.on('keydown-T', () => this.panel.toggle());
    DIFFICULTY_ORDER.forEach((d, i) => kb.on(`keydown-${['ONE', 'TWO', 'THREE', 'FOUR'][i]}`, () => this.setDifficulty(d)));

    this.hud = this.add.text(16, 16, '', {
      fontFamily: TEXT_FONT,
      fontSize: '15px',
      color: '#f4f1ea',
      stroke: '#2b2d42',
      strokeThickness: 4,
      lineSpacing: 4,
    }).setScrollFactor(0).setDepth(10);

    this.banner = this.add.text(0, 0, '', {
      fontFamily: TEXT_FONT,
      fontSize: '44px',
      fontStyle: 'bold',
      color: '#f4f1ea',
      stroke: '#2b2d42',
      strokeThickness: 10,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(11).setAlpha(0);

    this.createVictory();
    this.panel = new TuningPanel(() => this.cfg);

    const cam = this.cameras.main;
    cam.setBackgroundColor('#58b4e0');
    cam.startFollow(this.raft, true, 0.08, 0.08);
    this.layout();
    this.scale.on('resize', () => this.layout());
    this.events.once('shutdown', () => document.getElementById('tuning')?.remove());

    // Dev-only hook for debugging from the browser console: window.__toot.run, etc.
    if (import.meta.env.DEV) (window as unknown as { __toot: GameScene }).__toot = this;
  }

  override update(_time: number, deltaMs: number) {
    const dt = Math.min(deltaMs / 1000, 0.1);
    const canFart = this.run.phase === 'ready' || this.run.phase === 'running';
    for (let i = 0; i < 4; i++) this.held[i] = canFart && this.seatKeys[i]!.isDown;

    this.accumulator += dt;
    while (this.accumulator >= FIXED_STEP) {
      for (const e of stepRun(this.run, this.held, this.cfg, this.world, FIXED_STEP)) this.onRunEvent(e);
      this.accumulator -= FIXED_STEP;
    }

    this.renderRaft(dt);
    this.updatePuffs(dt);

    const cam = this.cameras.main;
    this.waves.tilePositionX = cam.scrollX;
    this.waves.tilePositionY = cam.scrollY;
    this.updateHud();
  }

  private onRunEvent(e: RunEvent) {
    switch (e.type) {
      case 'pop':
        this.popBurst(e.x, e.y);
        this.showBanner('POP!', '#f2a5b4');
        this.cameras.main.shake(220, 0.008);
        break;
      case 'respawn':
        this.cameras.main.centerOn(this.run.body.x, this.run.body.y);
        this.lift = [0, 0, 0, 0];
        break;
      case 'checkpoint':
        this.levelView.setCheckpointReached(e.index);
        this.showBanner('Checkpoint!', '#8fe3b0');
        break;
      case 'finish':
        this.showVictory(e.timeMs);
        break;
      default:
        break;
    }
  }

  private renderRaft(dt: number) {
    const body = this.run.body;
    this.raft.setPosition(body.x, body.y);

    if (this.run.phase === 'popped') {
      // Deflating: shrink, fade and wobble until the respawn.
      const t = 1 - this.run.popTimer / POP_DURATION;
      this.raft.setScale(RAFT_SCALE * (1 - 0.45 * Math.min(1, t * 1.6)));
      this.raft.setAlpha(1 - 0.6 * t);
      this.raft.setRotation(body.angle + Math.sin(t * 40) * 0.12 * (1 - t));
    } else {
      this.raft.setScale(RAFT_SCALE).setAlpha(1).setRotation(body.angle);
    }

    for (let seat = 0; seat < 4; seat++) {
      const target = this.held[seat] ? 1 : 0;
      this.lift[seat]! += (target - this.lift[seat]!) * Math.min(1, dt * 12);
      const wiggle = this.held[seat] ? Math.sin(this.time.now / 33) * 0.25 : 0;
      drawAnimal(this.animals[seat]!, DEFAULT_LOOKS[seat]!, this.lift[seat]!, wiggle);

      const o = seatOutward(body, seat);
      const label = this.labels[seat]!;
      label.setPosition(body.x + o.x * (RAFT_RADIUS + 26), body.y + o.y * (RAFT_RADIUS + 26));
      label.setColor(this.held[seat] ? '#e8d84a' : '#f4f1ea');
      label.setVisible(this.run.phase !== 'popped');

      if (this.held[seat]) this.emitPuffs(seat, dt);
    }
  }

  private updateHud() {
    const run = this.run;
    const total = this.level.checkpoints.length;
    const lines = [
      `${GAME_NAME} · ${this.level.name}`,
      `Time ${formatTime(run.timeMs)}   Checkpoint ${run.checkpoint + 1}/${total}   Pops ${run.pops}`,
      `Difficulty (1-4): ${DIFFICULTY_LABELS[this.difficulty]}   R restart · T tuning`,
    ];
    if (run.phase === 'ready') lines.push('Hold W D S A to fart. The timer starts with the first fart.');
    const best = this.loadBest();
    if (best !== null) lines.push(`Best: ${formatTime(best)}`);
    this.hud.setText(lines);
  }

  private setDifficulty(d: Difficulty) {
    this.difficulty = d;
    this.cfg = { ...DIFFICULTIES[d] };
    this.panel.refresh();
  }

  private restart() {
    this.run = createRun(this.level);
    this.levelView.setCheckpointReached(-1);
    this.victory.setVisible(false);
    this.cameras.main.centerOn(this.run.body.x, this.run.body.y);
  }

  private layout() {
    const { width, height } = this.scale;
    this.waves.setSize(width, height);
    this.banner.setPosition(width / 2, height * 0.28);
    this.victory.setPosition(width / 2, height / 2);
  }

  private showBanner(text: string, color: string) {
    this.tweens.killTweensOf(this.banner);
    this.banner.setText(text).setColor(color).setAlpha(1).setScale(0.6);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 180, ease: 'Back.Out' });
    this.tweens.add({ targets: this.banner, alpha: 0, delay: 700, duration: 400 });
  }

  private createVictory() {
    const bg = this.add.rectangle(0, 0, 420, 230, 0x2b2d42, 0.92).setStrokeStyle(4, 0xf4f1ea);
    const title = this.add.text(0, -70, 'You made it!', {
      fontFamily: TEXT_FONT,
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#8fe3b0',
    }).setOrigin(0.5);
    this.victoryText = this.add.text(0, 20, '', {
      fontFamily: TEXT_FONT,
      fontSize: '18px',
      color: '#f4f1ea',
      align: 'center',
      lineSpacing: 6,
    }).setOrigin(0.5);
    this.victory = this.add.container(0, 0, [bg, title, this.victoryText])
      .setScrollFactor(0).setDepth(12).setVisible(false);
  }

  private showVictory(timeMs: number) {
    const previous = this.loadBest();
    const isBest = previous === null || timeMs < previous;
    if (isBest) this.saveBest(timeMs);
    this.victoryText.setText([
      `Time: ${formatTime(timeMs)}${isBest ? '   New best!' : ''}`,
      `Pops: ${this.run.pops}   Difficulty: ${DIFFICULTY_LABELS[this.difficulty]}`,
      '',
      'Press R to play again',
    ]);
    this.victory.setVisible(true).setScale(0.8);
    this.tweens.add({ targets: this.victory, scale: 1, duration: 250, ease: 'Back.Out' });
  }

  private bestKey() {
    return `toot-tube:best:${this.level.id}:${this.difficulty}`;
  }

  private loadBest(): number | null {
    try {
      const v = window.localStorage.getItem(this.bestKey());
      return v === null ? null : Number(v);
    } catch {
      return null;
    }
  }

  private saveBest(ms: number) {
    try {
      window.localStorage.setItem(this.bestKey(), String(Math.round(ms)));
    } catch {
      // Storage can be blocked (private window); the best time is just not kept.
    }
  }

  private makePuffTexture() {
    const g = this.make.graphics({}, false);
    g.fillStyle(0xc8d86a);
    g.fillCircle(16, 16, 14);
    g.lineStyle(2.5, 0x7d9230);
    g.strokeCircle(16, 16, 14);
    g.generateTexture('puff', 32, 32);
    g.clear();
    g.fillStyle(0xf4f1ea);
    g.fillCircle(16, 16, 14);
    g.lineStyle(2.5, 0x2b2d42);
    g.strokeCircle(16, 16, 14);
    g.generateTexture('pop', 32, 32);
    g.destroy();
  }

  private addPuff(texture: string, x: number, y: number, vx: number, vy: number, life: number, grow: number) {
    const img = this.add.image(x, y, texture).setDepth(3).setScale(0.35);
    this.puffs.push({ img, vx, vy, life, maxLife: life, grow });
  }

  private emitPuffs(seat: number, dt: number) {
    const body = this.run.body;
    this.puffCarry[seat]! += dt * PUFFS_PER_SECOND;
    const o = seatOutward(body, seat);
    const gas = fartDirection(body, seat, this.cfg);
    while (this.puffCarry[seat]! >= 1) {
      this.puffCarry[seat]! -= 1;
      const speed = 220 + Math.random() * 120;
      const jitter = (Math.random() - 0.5) * 160;
      this.addPuff(
        'puff',
        body.x + o.x * RAFT_RADIUS * 1.05,
        body.y + o.y * RAFT_RADIUS * 1.05,
        gas.x * speed - gas.y * jitter + body.vx * 0.5,
        gas.y * speed + gas.x * jitter + body.vy * 0.5,
        PUFF_LIFE,
        1.3,
      );
    }
  }

  /** Ring of white puffs flying out when the tube pops. */
  private popBurst(x: number, y: number) {
    const n = 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
      const speed = 260 + Math.random() * 160;
      this.addPuff('pop', x + Math.cos(a) * RAFT_RADIUS * 0.8, y + Math.sin(a) * RAFT_RADIUS * 0.8,
        Math.cos(a) * speed, Math.sin(a) * speed, 0.6, 0.9);
    }
  }

  private updatePuffs(dt: number) {
    const drag = Math.exp(-3 * dt);
    for (const p of this.puffs) {
      p.life -= dt;
      p.vx *= drag;
      p.vy *= drag;
      p.img.x += p.vx * dt;
      p.img.y += p.vy * dt;
      const age = 1 - p.life / p.maxLife;
      p.img.setScale(0.35 + age * p.grow);
      p.img.setAlpha(Math.min(1, (p.life / p.maxLife) * 1.6));
    }
    this.puffs = this.puffs.filter((p) => {
      if (p.life > 0) return true;
      p.img.destroy();
      return false;
    });
  }
}
