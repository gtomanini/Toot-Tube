import Phaser from 'phaser';
import {
  DIFFICULTY_LABELS,
  GAME_NAME,
  LEVELS,
  RAFT_RADIUS,
  SEAT_KEYS,
  fartDirection,
  formatTime,
  seatOutward,
  type Difficulty,
  type LevelData,
  type RunEvent,
} from '@toot/shared';
import { LOOKS, drawAnimal, type AnimalLook, type Face } from '../render/animals.ts';
import { TouchControls } from '../ui/touch.ts';
import { sfx, type FartVoice } from '../audio/sfx.ts';
import { drawRing } from '../render/ring.ts';
import { drawLevel, makeWaveTexture, type LevelView } from '../render/level.ts';
import { TuningPanel } from '../tuning.ts';
import type { RaceDriver } from '../race/driver.ts';
import { SoloDriver } from '../race/solo.ts';

/** Raft drawing units (radius 14) → world units. */
const RAFT_SCALE = RAFT_RADIUS / 14;
/** Distance from the center to each animal, in drawing units. */
const SEAT_DRAW_RADIUS = 11.2;
const PUFFS_PER_SECOND = 35;
const PUFF_LIFE = 0.9;
const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard', 'chaos'];
const TEXT_FONT = 'system-ui, sans-serif';
/** Seconds between wake rings while the tube moves. */
const RIPPLE_INTERVAL = 0.14;
const RIPPLE_MIN_SPEED = 70;
const RIPPLE_LIFE = 1.1;
/**
 * The camera zooms out on small screens so about this much of the world stays visible.
 * Big screens keep zoom 1.
 */
const VIEW_WIDTH = 900;
const VIEW_HEIGHT = 650;
/** Extra water drawn around the view so its edges never show while the camera moves. */
const WAVES_MARGIN = 300;

/** Fart pitch in Hz: cats are higher, dogs lower, and each coat a bit different. */
function fartPitch(look: AnimalLook, seat: number) {
  const variation = ((look.fur >> 4) % 7) * 4 + seat * 3;
  if (look.kind === 'cat') return 150 + variation;
  // Small dogs (the pinscher) have a higher-pitched toot.
  return look.slim ? 120 + variation * 0.6 : 78 + variation * 0.6;
}

/** A poop flying out of Bruno, then floating on the river until it sinks. */
interface Poop {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  age: number;
  landed: boolean;
  spin: number;
}

/** Flight time before a poop lands in the water, and how long it floats after that. */
const POOP_FLIGHT = 0.3;
const POOP_FLOAT = 5;

interface Ripple {
  img: Phaser.GameObjects.Image;
  life: number;
}

interface Puff {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  grow: number;
}

export interface GameSceneData {
  driver: RaceDriver;
}

/**
 * Draws a race and reads the keys. The race itself (solo simulation or online room) lives in
 * the RaceDriver, so this scene is the same for both modes.
 */
export class GameScene extends Phaser.Scene {
  private driver!: RaceDriver;
  private level: LevelData = LEVELS[0]!;

  private levelView!: LevelView;
  private raft!: Phaser.GameObjects.Container;
  private animals: Phaser.GameObjects.Graphics[] = [];
  private labels: Phaser.GameObjects.Text[] = [];
  private lift = [0, 0, 0, 0];
  private seatKeys: Phaser.Input.Keyboard.Key[] = [];
  private keysDown = [false, false, false, false];

  private puffs: Puff[] = [];
  private puffCarry = [0, 0, 0, 0];
  private waves!: Phaser.GameObjects.TileSprite;
  private hud!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private victory!: Phaser.GameObjects.Container;
  private victoryText!: Phaser.GameObjects.Text;
  private shownCheckpoint = -1;
  private panel: TuningPanel | null = null;

  private voices: (FartVoice | null)[] = [null, null, null, null];
  /** time.now until which each animal keeps its eyes closed, and when it blinks next. */
  private blinkUntil = [0, 0, 0, 0];
  private nextBlink = [0, 0, 0, 0];
  private ripples: Ripple[] = [];
  private poops: Poop[] = [];
  private rippleCarry = 0;
  /** Short squash of the tube after a hit (0 = none). */
  private squash = 0;
  /** On-screen buttons on touch devices (null with a keyboard and mouse). */
  private touch: TouchControls | null = null;
  /** Second camera that draws only the HUD, so the HUD does not shrink with the world zoom. */
  private uiCam!: Phaser.Cameras.Scene2D.Camera;
  /** Victory panel scale that fits the screen width. */
  private victoryFit = 1;

  constructor() {
    super('game');
  }

  /** Phaser reuses the scene object between races, so every per-race field is reset here. */
  init(data: GameSceneData) {
    this.driver = data.driver;
    this.animals = [];
    this.labels = [];
    this.lift = [0, 0, 0, 0];
    this.puffs = [];
    this.puffCarry = [0, 0, 0, 0];
    this.keysDown = [false, false, false, false];
    this.shownCheckpoint = -1;
    this.panel = null;
    this.voices = [null, null, null, null];
    this.blinkUntil = [0, 0, 0, 0];
    this.nextBlink = [0, 0, 0, 0].map(() => 1000 + Math.random() * 3000);
    this.ripples = [];
    this.poops = [];
    this.rippleCarry = 0;
    this.squash = 0;
  }

  create() {
    const body = this.driver.body();

    if (!this.textures.exists('waves')) makeWaveTexture(this, 'waves');
    if (!this.textures.exists('puff')) this.makePuffTextures();
    // Water ripples live in the world and follow the camera view (see update).
    this.waves = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'waves')
      .setOrigin(0).setDepth(0);
    this.levelView = drawLevel(this, this.level);

    const ring = this.add.graphics();
    drawRing(ring);
    this.raft = this.add.container(body.x, body.y, [ring]).setScale(RAFT_SCALE).setDepth(4);
    for (let seat = 0; seat < 4; seat++) {
      const g = this.add.graphics();
      const a = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][seat]!;
      g.setPosition(Math.cos(a) * SEAT_DRAW_RADIUS, Math.sin(a) * SEAT_DRAW_RADIUS);
      g.setRotation(a + Math.PI);
      this.raft.add(g);
      this.animals.push(g);

      this.labels.push(this.add.text(0, 0, '', {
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
    kb.on('keydown-R', () => {
      this.driver.restart();
      if (this.driver.mode === 'solo') this.afterRestart();
    });
    kb.on('keydown-L', () => this.driver.toLobby());
    kb.on('keydown-ESC', () => this.driver.leave());
    kb.on('keydown-M', () => sfx.toggleMute());

    const solo = this.driver instanceof SoloDriver ? this.driver : null;
    if (solo) {
      this.panel = new TuningPanel(() => solo.config);
      kb.on('keydown-T', () => this.panel?.toggle());
      DIFFICULTY_ORDER.forEach((d, i) => kb.on(`keydown-${['ONE', 'TWO', 'THREE', 'FOUR'][i]}`, () => {
        solo.setDifficulty(d);
        this.panel?.refresh();
      }));
    }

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

    const cam = this.cameras.main;
    cam.setBackgroundColor('#58b4e0');
    cam.startFollow(this.raft, true, 0.08, 0.08);
    cam.centerOn(body.x, body.y);

    // The main camera draws the world (and zooms); the UI camera draws only the HUD.
    const ui = [this.hud, this.banner, this.victory];
    this.uiCam = this.cameras.add(0, 0, this.scale.width, this.scale.height, false, 'ui');
    cam.ignore(ui);
    this.uiCam.ignore(this.children.list.filter((o) => !ui.includes(o as never)));

    if (TouchControls.enabled) {
      this.touch = new TouchControls({
        leave: () => this.driver.leave(),
        restart: () => {
          this.driver.restart();
          if (this.driver.mode === 'solo') this.afterRestart();
        },
        lobby: () => this.driver.toLobby(),
        toggleSound: () => sfx.toggleMute(),
        toggleMic: () => this.driver.toggleMic(),
        cycleDifficulty: () => solo?.cycleDifficulty(),
      });
    }

    const onResize = () => this.layout();
    this.layout();
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
      document.getElementById('tuning')?.remove();
      this.touch?.destroy();
      this.touch = null;
      this.stopVoices();
      this.driver.destroy();
    });

    // Dev-only hook for debugging from the browser console: window.__toot.driver, etc.
    if (import.meta.env.DEV) (window as unknown as { __toot: GameScene }).__toot = this;
  }

  override update(_time: number, deltaMs: number) {
    const dt = Math.min(deltaMs / 1000, 0.1);
    for (let i = 0; i < 4; i++) this.keysDown[i] = this.seatKeys[i]!.isDown || !!this.touch?.held[i];
    this.updateTouch();

    for (const e of this.driver.update(dt, this.keysDown)) this.onRunEvent(e);

    // Online, a restart comes from the host: notice it by the checkpoint/phase going back.
    if (this.driver.checkpoint() < this.shownCheckpoint || (this.victory.visible && this.driver.phase() !== 'finished')) {
      this.afterRestart();
    }
    if (this.driver.checkpoint() > this.shownCheckpoint) {
      this.shownCheckpoint = this.driver.checkpoint();
      this.levelView.setCheckpointReached(this.shownCheckpoint);
    }

    this.renderRaft(dt);
    this.updatePuffs(dt);
    this.updateRipples(dt);
    this.updatePoops(dt);

    const view = this.cameras.main.worldView;
    this.waves.setPosition(view.x - WAVES_MARGIN, view.y - WAVES_MARGIN);
    this.waves.setSize(view.width + WAVES_MARGIN * 2, view.height + WAVES_MARGIN * 2);
    this.waves.setTilePosition(this.waves.x, this.waves.y);
    this.updateHud();
  }

  /** Keeps the touch buttons in sync with the seats this player controls. */
  private updateTouch() {
    const touch = this.touch;
    if (!touch) return;
    const looks = this.driver.looks();
    const seats = [];
    for (let i = 0; i < 4; i++) {
      if (this.driver.seat(i).mine) seats.push({ index: i, key: SEAT_KEYS[i]!, look: Math.max(0, LOOKS.indexOf(looks[i]!)) });
    }
    touch.setSeats(seats);
    touch.setBar({
      leaveLabel: this.driver.mode === 'solo' ? 'Menu' : 'Leave',
      canRestart: this.driver.canRestart(),
      canLobby: this.driver.canGoToLobby(),
      soundOn: !sfx.isMuted,
      mic: this.driver.micState(),
      difficulty: this.driver.mode === 'solo' ? DIFFICULTY_LABELS[this.driver.difficulty()] : null,
    });
  }

  private onRunEvent(e: RunEvent) {
    switch (e.type) {
      case 'impact':
        sfx.thump(e.speed / 450);
        this.squash = Math.max(this.squash, Math.min(0.14, e.speed / 2500));
        break;
      case 'pop':
        this.stopVoices();
        sfx.pop();
        this.popBurst(e.x, e.y);
        this.showBanner('POP!', '#f2a5b4');
        this.cameras.main.shake(220, 0.008);
        break;
      case 'respawn': {
        const b = this.driver.body();
        this.cameras.main.centerOn(b.x, b.y);
        this.lift = [0, 0, 0, 0];
        break;
      }
      case 'poop':
        this.spawnPoop(e.seat);
        break;
      case 'checkpoint':
        sfx.checkpoint();
        this.showBanner('Checkpoint!', '#8fe3b0');
        break;
      case 'finish':
        this.stopVoices();
        sfx.victory();
        this.showVictory(e.timeMs);
        break;
      default:
        break;
    }
  }

  private afterRestart() {
    this.shownCheckpoint = -1;
    this.levelView.setCheckpointReached(-1);
    this.victory.setVisible(false);
    const b = this.driver.body();
    this.cameras.main.centerOn(b.x, b.y);
  }

  private renderRaft(dt: number) {
    const body = this.driver.body();
    const phase = this.driver.phase();
    this.raft.setPosition(body.x, body.y);

    if (phase === 'popped') {
      // Deflating: shrink and wobble until the respawn.
      this.raft.setScale(RAFT_SCALE * 0.6).setAlpha(0.55);
      this.raft.setRotation(body.angle + Math.sin(this.time.now / 25) * 0.08);
    } else {
      // After a hit the tube squashes for a moment, then springs back.
      this.squash *= Math.exp(-10 * dt);
      const wobble = this.squash * Math.cos(this.time.now / 30);
      this.raft.setScale(RAFT_SCALE * (1 + wobble), RAFT_SCALE * (1 - wobble)).setAlpha(1).setRotation(body.angle);
      this.spawnRipples(dt);
    }

    const looks = this.driver.looks();
    const now = this.time.now;
    for (let seat = 0; seat < 4; seat++) {
      const info = this.driver.seat(seat);
      const look = looks[seat]!;
      const farting = info.holding && phase !== 'popped';
      const target = info.holding ? 1 : 0;
      this.lift[seat]! += (target - this.lift[seat]!) * Math.min(1, dt * 12);
      const wiggle = info.holding ? Math.sin(now / 33) * 0.25 : 0;

      if (now > this.nextBlink[seat]!) {
        this.blinkUntil[seat] = now + 120;
        this.nextBlink[seat] = now + 2000 + Math.random() * 3500;
      }
      const face: Face = farting ? 'strain' : now < this.blinkUntil[seat]! ? 'blink' : 'open';
      drawAnimal(this.animals[seat]!, look, this.lift[seat]!, wiggle, face);

      if (farting && !this.voices[seat]) this.voices[seat] = sfx.fart(fartPitch(look, seat));
      if (!farting && this.voices[seat]) {
        this.voices[seat]!.stop();
        this.voices[seat] = null;
      }

      const o = seatOutward(body, seat);
      const label = this.labels[seat]!;
      const dist = RAFT_RADIUS + (info.mine ? 26 : 34);
      label.setPosition(body.x + o.x * dist, body.y + o.y * dist);
      label.setText(info.label);
      label.setFontSize(info.mine ? 22 : 15);
      // Talking players glow green; your own keys turn yellow while you hold them.
      label.setColor(info.speaking && !info.mine ? '#8fe3b0' : info.mine ? (info.holding ? '#e8d84a' : '#f4f1ea') : '#cfe8f7');
      label.setScale(info.speaking && !info.mine ? 1.15 : 1);
      label.setVisible(phase !== 'popped' && info.label !== '');

      if (info.holding && phase !== 'popped') this.emitPuffs(seat, dt);
    }
  }

  private updateHud() {
    const d = this.driver;
    const total = this.level.checkpoints.length;
    const status = `Time ${formatTime(d.timeMs())}   Checkpoint ${d.checkpoint() + 1}/${total}   Pops ${d.pops()}`;
    const best = this.loadBest();
    if (this.touch) {
      // Small screens: just the race status; the buttons replace the key hints.
      const lines = [status];
      if (d.phase() === 'ready') lines.push('Hold your buttons to fart.');
      if (best !== null) lines.push(`Best: ${formatTime(best)}`);
      this.hud.setText(lines);
      return;
    }
    const lines = [
      `${GAME_NAME} · ${this.level.name} · ${DIFFICULTY_LABELS[d.difficulty()]}`,
      status,
      ...d.hudLines(),
    ];
    lines.push(`M sound: ${sfx.isMuted ? 'off' : 'on'}`);
    if (d.phase() === 'ready') lines.push('Hold your keys to fart. The timer starts with the first fart.');
    if (best !== null) lines.push(`Best: ${formatTime(best)}`);
    this.hud.setText(lines);
  }

  private layout() {
    const { width, height } = this.scale;
    // Zoom out on small screens so enough of the river is visible; never zoom in.
    this.cameras.main.setZoom(Math.min(1, width / VIEW_WIDTH, height / VIEW_HEIGHT));
    this.uiCam.setSize(width, height);
    const small = width < 700 || height < 500;
    this.hud.setFontSize(small ? 13 : 15);
    this.hud.setPosition(small ? 10 : 16, small ? (this.touch ? 52 : 10) : this.touch ? 60 : 16);
    this.banner.setFontSize(small ? 32 : 44);
    this.banner.setPosition(width / 2, height * 0.3);
    this.victoryFit = Math.min(1, width / 480);
    this.victory.setPosition(width / 2, height / 2).setScale(this.victoryFit);
  }

  private showBanner(text: string, color: string) {
    this.tweens.killTweensOf(this.banner);
    this.banner.setText(text).setColor(color).setAlpha(1).setScale(0.6);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 180, ease: 'Back.Out' });
    this.tweens.add({ targets: this.banner, alpha: 0, delay: 700, duration: 400 });
  }

  private createVictory() {
    const bg = this.add.rectangle(0, 0, 440, 230, 0x2b2d42, 0.92).setStrokeStyle(4, 0xf4f1ea);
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
      `Pops: ${this.driver.pops()}   Difficulty: ${DIFFICULTY_LABELS[this.driver.difficulty()]}`,
      '',
      this.touch
        ? this.driver.canRestart() ? 'Tap Restart to race again' : 'Waiting for the host...'
        : this.driver.victoryHint(),
    ]);
    this.victory.setVisible(true).setScale(0.8 * this.victoryFit);
    this.tweens.add({ targets: this.victory, scale: this.victoryFit, duration: 250, ease: 'Back.Out' });
  }

  private bestKey() {
    return `toot-tube:best:${this.level.id}:${this.driver.difficulty()}`;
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

  private stopVoices() {
    for (let i = 0; i < 4; i++) {
      this.voices[i]?.stop();
      this.voices[i] = null;
    }
  }

  /** Wake rings left behind on the water while the tube is moving. */
  private spawnRipples(dt: number) {
    const body = this.driver.body();
    const speed = Math.hypot(body.vx, body.vy);
    if (speed < RIPPLE_MIN_SPEED) {
      this.rippleCarry = 0;
      return;
    }
    this.rippleCarry += dt;
    if (this.rippleCarry < RIPPLE_INTERVAL) return;
    this.rippleCarry = 0;
    const img = this.add.image(body.x, body.y, 'ring').setDepth(2.5).setScale(0.95);
    this.uiCam.ignore(img);
    this.ripples.push({ img, life: RIPPLE_LIFE });
  }

  private updateRipples(dt: number) {
    for (const r of this.ripples) {
      r.life -= dt;
      const age = 1 - r.life / RIPPLE_LIFE;
      r.img.setScale(0.95 + age * 0.7);
      r.img.setAlpha(0.55 * (1 - age));
    }
    this.ripples = this.ripples.filter((r) => {
      if (r.life > 0) return true;
      r.img.destroy();
      return false;
    });
  }

  /** Bruno's power: a poop shoots out behind his seat, along his fart. */
  private spawnPoop(seat: number) {
    const body = this.driver.body();
    const o = seatOutward(body, seat);
    const gas = fartDirection(body, seat, this.driver.cfg());
    const img = this.add.image(body.x + o.x * RAFT_RADIUS * 1.05, body.y + o.y * RAFT_RADIUS * 1.05, 'poop')
      .setDepth(3.5).setScale(0.6).setRotation(Math.random() * Math.PI * 2);
    this.uiCam.ignore(img);
    this.poops.push({
      img,
      vx: gas.x * 260 + body.vx * 0.3,
      vy: gas.y * 260 + body.vy * 0.3,
      age: 0,
      landed: false,
      spin: (Math.random() - 0.5) * 10,
    });
  }

  private updatePoops(dt: number) {
    for (const p of this.poops) {
      p.age += dt;
      const drag = Math.exp((p.landed ? -2.5 : -1.5) * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.img.x += p.vx * dt;
      p.img.y += p.vy * dt;
      if (!p.landed) {
        // In the air: a little arc (bigger in the middle of the flight), spinning.
        const t = Math.min(1, p.age / POOP_FLIGHT);
        p.img.setScale(0.6 + Math.sin(t * Math.PI) * 0.35);
        p.img.rotation += p.spin * dt;
        if (t >= 1) {
          p.landed = true;
          p.img.setDepth(2.6).setScale(0.6);
          sfx.plop();
          const splash = this.add.image(p.img.x, p.img.y, 'ring').setDepth(2.5).setScale(0.18);
          this.uiCam.ignore(splash);
          this.ripples.push({ img: splash, life: RIPPLE_LIFE * 0.6 });
        }
      } else {
        // Floating: bob gently, then sink (fade) at the end.
        const floatAge = p.age - POOP_FLIGHT;
        p.img.rotation += Math.sin(floatAge * 2) * 0.2 * dt;
        p.img.setScale(0.6 + Math.sin(floatAge * 3) * 0.02);
        p.img.setAlpha(Math.min(1, (POOP_FLOAT - floatAge) / 1.2));
      }
    }
    this.poops = this.poops.filter((p) => {
      if (p.age < POOP_FLIGHT + POOP_FLOAT) return true;
      p.img.destroy();
      return false;
    });
  }

  private makePuffTextures() {
    // Poop: three stacked swirls seen from above, with an outline and a shine.
    const poop = this.make.graphics({}, false);
    poop.fillStyle(0x6e4423);
    poop.lineStyle(2.5, 0x2b2d42);
    for (const [r, dx] of [[14, 0], [10, 2], [6, 3]] as const) {
      poop.fillCircle(20 + dx, 20 - dx, r);
      poop.strokeCircle(20 + dx, 20 - dx, r);
    }
    poop.fillStyle(0x9a6a3f);
    poop.fillCircle(18, 14, 3);
    poop.generateTexture('poop', 40, 40);
    poop.destroy();

    const ring = this.make.graphics({}, false);
    ring.lineStyle(5, 0xd6f0fb);
    ring.strokeCircle(RAFT_RADIUS + 8, RAFT_RADIUS + 8, RAFT_RADIUS + 2);
    ring.generateTexture('ring', (RAFT_RADIUS + 8) * 2, (RAFT_RADIUS + 8) * 2);
    ring.destroy();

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
    this.uiCam.ignore(img);
    this.puffs.push({ img, vx, vy, life, maxLife: life, grow });
  }

  private emitPuffs(seat: number, dt: number) {
    const body = this.driver.body();
    this.puffCarry[seat]! += dt * PUFFS_PER_SECOND;
    const o = seatOutward(body, seat);
    const gas = fartDirection(body, seat, this.driver.cfg());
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

