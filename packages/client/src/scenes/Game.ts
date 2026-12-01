import Phaser from 'phaser';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  FIXED_STEP,
  GAME_NAME,
  RAFT_RADIUS,
  SEAT_KEYS,
  TEST_LEVEL,
  createRaft,
  fartDirection,
  levelSegments,
  seatOutward,
  stepRaft,
  type Difficulty,
  type LevelData,
  type PhysicsConfig,
  type RaftBody,
  type StepWorld,
} from '@toot/shared';
import { DEFAULT_LOOKS, drawAnimal } from '../render/animals.ts';
import { drawRing } from '../render/ring.ts';
import { drawLevel, makeWaveTexture } from '../render/level.ts';
import { TuningPanel } from '../tuning.ts';

/** Raft drawing units (radius 14) → world units. */
const RAFT_SCALE = RAFT_RADIUS / 14;
/** Distance from the center to each animal, in drawing units. */
const SEAT_DRAW_RADIUS = 11.2;
const PUFFS_PER_SECOND = 35;
const PUFF_LIFE = 0.9;
const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard', 'chaos'];

interface Puff {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
}

/** Stage 1: offline prototype. One person controls all 4 seats with W D S A. */
export class GameScene extends Phaser.Scene {
  private level: LevelData = TEST_LEVEL;
  private world!: StepWorld;
  private body!: RaftBody;
  private difficulty: Difficulty = 'normal';
  private cfg: PhysicsConfig = { ...DIFFICULTIES.normal };
  private accumulator = 0;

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
  private panel!: TuningPanel;

  constructor() {
    super('game');
  }

  create() {
    this.world = { segments: levelSegments(this.level), rocks: this.level.rocks };
    this.body = createRaft(this.level.start.x, this.level.start.y);

    makeWaveTexture(this, 'waves');
    this.makePuffTexture();
    this.waves = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'waves')
      .setOrigin(0).setScrollFactor(0).setDepth(0);
    drawLevel(this, this.level);

    const ring = this.add.graphics();
    drawRing(ring);
    this.raft = this.add.container(this.body.x, this.body.y, [ring]).setScale(RAFT_SCALE).setDepth(4);
    for (let seat = 0; seat < 4; seat++) {
      const g = this.add.graphics();
      const a = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][seat]!;
      g.setPosition(Math.cos(a) * SEAT_DRAW_RADIUS, Math.sin(a) * SEAT_DRAW_RADIUS);
      g.setRotation(a + Math.PI);
      this.raft.add(g);
      this.animals.push(g);

      this.labels.push(this.add.text(0, 0, SEAT_KEYS[seat]!, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#f4f1ea',
        stroke: '#2b2d42',
        strokeThickness: 6,
      }).setOrigin(0.5).setDepth(5));
    }

    const kb = this.input.keyboard!;
    this.seatKeys = SEAT_KEYS.map((k) => kb.addKey(k));
    kb.on('keydown-R', () => this.resetRaft());
    kb.on('keydown-T', () => this.panel.toggle());
    DIFFICULTY_ORDER.forEach((d, i) => kb.on(`keydown-${['ONE', 'TWO', 'THREE', 'FOUR'][i]}`, () => this.setDifficulty(d)));

    this.hud = this.add.text(16, 16, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '15px',
      color: '#f4f1ea',
      stroke: '#2b2d42',
      strokeThickness: 4,
      lineSpacing: 4,
    }).setScrollFactor(0).setDepth(10);

    this.panel = new TuningPanel(() => this.cfg);

    const cam = this.cameras.main;
    cam.setBackgroundColor('#58b4e0');
    cam.startFollow(this.raft, true, 0.08, 0.08);
    this.scale.on('resize', (size: Phaser.Structs.Size) => this.waves.setSize(size.width, size.height));
    this.events.once('shutdown', () => document.getElementById('tuning')?.remove());
  }

  override update(_time: number, deltaMs: number) {
    const dt = Math.min(deltaMs / 1000, 0.1);
    for (let i = 0; i < 4; i++) this.held[i] = this.seatKeys[i]!.isDown;

    this.accumulator += dt;
    while (this.accumulator >= FIXED_STEP) {
      stepRaft(this.body, this.held, this.cfg, this.world, FIXED_STEP);
      this.accumulator -= FIXED_STEP;
    }

    this.raft.setPosition(this.body.x, this.body.y);
    this.raft.setRotation(this.body.angle);

    for (let seat = 0; seat < 4; seat++) {
      const target = this.held[seat] ? 1 : 0;
      this.lift[seat]! += (target - this.lift[seat]!) * Math.min(1, dt * 12);
      const wiggle = this.held[seat] ? Math.sin(this.time.now / 33) * 0.25 : 0;
      drawAnimal(this.animals[seat]!, DEFAULT_LOOKS[seat]!, this.lift[seat]!, wiggle);

      const o = seatOutward(this.body, seat);
      const label = this.labels[seat]!;
      label.setPosition(this.body.x + o.x * (RAFT_RADIUS + 26), this.body.y + o.y * (RAFT_RADIUS + 26));
      label.setColor(this.held[seat] ? '#e8d84a' : '#f4f1ea');

      if (this.held[seat]) this.emitPuffs(seat, dt);
    }
    this.updatePuffs(dt);

    const cam = this.cameras.main;
    this.waves.tilePositionX = cam.scrollX;
    this.waves.tilePositionY = cam.scrollY;

    const speed = Math.hypot(this.body.vx, this.body.vy);
    this.hud.setText([
      `${GAME_NAME} · offline prototype`,
      'Hold W D S A to fart · R restart · T tuning panel',
      `Difficulty (1-4): ${DIFFICULTY_LABELS[this.difficulty]}`,
      `Speed: ${Math.round(speed)} · Spin: ${this.body.va.toFixed(2)} rad/s · Distance: ${Math.max(0, Math.round(this.level.start.y - this.body.y))}`,
    ]);
  }

  private setDifficulty(d: Difficulty) {
    this.difficulty = d;
    this.cfg = { ...DIFFICULTIES[d] };
    this.panel.refresh();
  }

  private resetRaft() {
    this.body = createRaft(this.level.start.x, this.level.start.y);
    this.cameras.main.centerOn(this.body.x, this.body.y);
  }

  private makePuffTexture() {
    const g = this.make.graphics({}, false);
    g.fillStyle(0xc8d86a);
    g.fillCircle(16, 16, 14);
    g.lineStyle(2.5, 0x7d9230);
    g.strokeCircle(16, 16, 14);
    g.generateTexture('puff', 32, 32);
    g.destroy();
  }

  private emitPuffs(seat: number, dt: number) {
    this.puffCarry[seat]! += dt * PUFFS_PER_SECOND;
    const o = seatOutward(this.body, seat);
    const gas = fartDirection(this.body, seat, this.cfg);
    while (this.puffCarry[seat]! >= 1) {
      this.puffCarry[seat]! -= 1;
      const speed = 220 + Math.random() * 120;
      const jitter = (Math.random() - 0.5) * 160;
      const img = this.add.image(
        this.body.x + o.x * RAFT_RADIUS * 1.05,
        this.body.y + o.y * RAFT_RADIUS * 1.05,
        'puff',
      ).setDepth(3).setScale(0.35);
      this.puffs.push({
        img,
        vx: gas.x * speed - gas.y * jitter + this.body.vx * 0.5,
        vy: gas.y * speed + gas.x * jitter + this.body.vy * 0.5,
        life: PUFF_LIFE,
      });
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
      const age = 1 - p.life / PUFF_LIFE;
      p.img.setScale(0.35 + age * 1.3);
      p.img.setAlpha(Math.min(1, (p.life / PUFF_LIFE) * 1.6));
    }
    this.puffs = this.puffs.filter((p) => {
      if (p.life > 0) return true;
      p.img.destroy();
      return false;
    });
  }
}
