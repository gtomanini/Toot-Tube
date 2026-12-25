import {
  DIFFICULTIES,
  FIXED_STEP,
  SEAT_KEYS,
  buildWorld,
  createRun,
  poopSeats,
  seatLookIndices,
  stepRun,
  type Difficulty,
  type LevelData,
  type LevelWorld,
  type PhysicsConfig,
  type RunEvent,
  type RunState,
  type SeatStats,
} from '@toot/shared';
import { t } from '../i18n.ts';
import type { RaceDriver, SeatView } from './driver.ts';
import { seatLooks } from '../render/looks.ts';
import type { ResultRow } from '../ui/results.ts';
import { loadLook } from '../ui/overlay.ts';
import type { AnimalLook } from '../render/animals.ts';

/** Offline race: one person controls all 4 seats and the simulation runs in the browser. */
export class SoloDriver implements RaceDriver {
  readonly mode = 'solo' as const;
  private world: LevelWorld;
  private run: RunState;
  private accumulator = 0;
  private held = [false, false, false, false];
  private diff: Difficulty = 'normal';
  /** Mutable copy so the tuning panel can edit it live. */
  config: PhysicsConfig = { ...DIFFICULTIES.normal };

  constructor(private readonly levelData: LevelData, private onLeave: () => void) {
    this.world = buildWorld(levelData);
    this.run = createRun(levelData);
  }

  update(dt: number, keys: readonly boolean[]): RunEvent[] {
    const canFart = this.run.phase === 'ready' || this.run.phase === 'running';
    for (let i = 0; i < 4; i++) this.held[i] = canFart && !!keys[i];
    const events: RunEvent[] = [];
    this.accumulator += dt;
    while (this.accumulator >= FIXED_STEP) {
      events.push(...stepRun(this.run, this.held, this.config, this.world, FIXED_STEP, this.poopers));
      this.accumulator -= FIXED_STEP;
    }
    return events;
  }

  body() { return this.run.body; }
  phase() { return this.run.phase; }
  timeMs() { return this.run.timeMs; }
  drawTimeMs() { return this.run.timeMs; }
  checkpoint() { return this.run.checkpoint; }
  pops() { return this.run.pops; }
  level() { return this.levelData; }
  difficulty() { return this.diff; }
  cfg() { return this.config; }

  seat(index: number): SeatView {
    return { mine: true, holding: !!this.held[index], label: SEAT_KEYS[index] ?? '' };
  }

  private myLooks = seatLooks(['me', 'me', 'me', 'me'], () => loadLook());
  /** Seats with Bruno's poop power (same rule as online). */
  private poopers = poopSeats(seatLookIndices(['me', 'me', 'me', 'me'], () => loadLook()));

  looks(): AnimalLook[] {
    return this.myLooks;
  }

  setDifficulty(d: Difficulty) {
    this.diff = d;
    this.config = { ...DIFFICULTIES[d] };
  }

  hudInfo() {
    return {
      keys: [...SEAT_KEYS],
      hints: [
        { key: '1-4', label: t().difficulty },
        { key: 'R', label: t().restart },
        { key: 'T', label: t().tuning },
        { key: 'Esc', label: t().menu },
      ],
    };
  }

  results(stats: readonly SeatStats[]): ResultRow[] {
    const looks = seatLookIndices(['me', 'me', 'me', 'me'], () => loadLook());
    return stats.map((s, i) => ({ name: this.myLooks[i]!.name, look: looks[i]!, me: false, stats: s }));
  }

  victoryHint() {
    return t().soloAgain;
  }

  canRestart() { return true; }
  canGoToLobby() { return false; }
  micState() { return 'none' as const; }
  toggleMic() {}

  /** Cycles Easy → Normal → Hard → Chaos (touch screens have no number keys). */
  cycleDifficulty() {
    const order: Difficulty[] = ['easy', 'normal', 'hard', 'chaos'];
    this.setDifficulty(order[(order.indexOf(this.diff) + 1) % order.length]!);
  }

  restart() {
    this.run = createRun(this.levelData);
    this.accumulator = 0;
  }

  toLobby() {}

  leave() {
    this.onLeave();
  }

  destroy() {}
}
