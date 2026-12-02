import type { Difficulty } from '@toot/shared';

/** One key hint in the bottom bar, such as `R` Restart. */
export interface KeyHint {
  key: string;
  label: string;
  /** Drawn dimmed, e.g. sound or mic turned off. */
  off?: boolean;
}

export interface HudState {
  levelName: string;
  difficulty: Difficulty;
  difficultyLabel: string;
  timeText: string;
  /** Checkpoints reached so far and how many the level has. */
  checkpoint: number;
  checkpoints: number;
  pops: number;
  bestText: string | null;
  /** Online only. */
  room?: string;
  players?: number;
  /** Keys of the seats this player controls. */
  keys: string[];
  hints: KeyHint[];
  /** Before the first fart: show the "hold to fart" prompt. */
  ready: boolean;
}

/**
 * The race HUD, drawn in HTML over the game in the same style as the menu: a stats card at the
 * top left, the level card at the top right, key hints at the bottom and a start prompt.
 */
export class Hud {
  private root = document.createElement('div');
  private stats = document.createElement('div');
  private info = document.createElement('div');
  private hints = document.createElement('div');
  private prompt = document.createElement('div');
  private time = document.createElement('div');
  private flags = document.createElement('span');
  private pops = document.createElement('span');
  private best = document.createElement('span');
  private signature = '';
  private lastTime = '';

  /** `touch`: phone layout, the touch buttons replace the key hints. */
  constructor(private touch: boolean) {
    this.root.id = 'hud';
    if (touch) this.root.classList.add('touch');
    this.stats.className = 'hud-card hud-stats';
    this.info.className = 'hud-card hud-info';
    this.hints.className = 'hud-hints';
    this.prompt.className = 'hud-prompt';
    this.time.className = 'hud-time';
    this.pops.className = 'hud-chip';
    this.best.className = 'hud-chip hud-best';
    this.flags.className = 'hud-flags';
    const row = document.createElement('div');
    row.className = 'hud-row';
    row.append(this.flags, this.pops, this.best);
    this.stats.append(this.time, row);
    this.root.append(this.stats, this.info, this.hints, this.prompt);
    document.body.append(this.root);
  }

  update(s: HudState) {
    if (s.timeText !== this.lastTime) {
      this.lastTime = s.timeText;
      this.time.textContent = s.timeText;
    }
    const signature = JSON.stringify([s.levelName, s.difficulty, s.checkpoint, s.checkpoints, s.pops, s.bestText, s.room, s.players, s.keys, s.hints, s.ready]);
    if (signature === this.signature) return;
    this.signature = signature;

    this.flags.replaceChildren(...Array.from({ length: s.checkpoints }, (_, i) => {
      const f = document.createElement('i');
      f.className = i < s.checkpoint ? 'flag reached' : 'flag';
      return f;
    }));
    this.flags.title = `Checkpoints ${s.checkpoint}/${s.checkpoints}`;
    this.pops.replaceChildren(icon('💥'), text(`${s.pops}`));
    this.pops.title = 'Pops';
    this.pops.classList.toggle('bad', s.pops > 0);
    this.best.hidden = s.bestText === null;
    this.best.replaceChildren(icon('🏆'), text(s.bestText ?? ''));
    this.best.title = 'Best time';

    const badge = document.createElement('span');
    badge.className = `hud-badge ${s.difficulty}`;
    badge.textContent = s.difficultyLabel;
    const title = document.createElement('div');
    title.className = 'hud-level';
    title.append(text(s.levelName), badge);
    const infoChildren: Node[] = [title];
    if (s.room) {
      const room = document.createElement('div');
      room.className = 'hud-room';
      const code = document.createElement('strong');
      code.textContent = s.room;
      room.append(text('Room '), code, text(` · ${s.players} ${s.players === 1 ? 'player' : 'players'}`));
      infoChildren.push(room);
    }
    if (!this.touch) {
      const keys = document.createElement('div');
      keys.className = 'hud-room';
      keys.append(text(s.keys.length ? 'Your keys ' : 'No seats'), ...s.keys.map((k) => kbd(k)));
      infoChildren.push(keys);
    }
    this.info.replaceChildren(...infoChildren);

    this.hints.replaceChildren(...s.hints.map((h) => {
      const item = document.createElement('span');
      item.className = h.off ? 'hint off' : 'hint';
      item.append(kbd(h.key), text(h.label));
      return item;
    }));

    this.prompt.hidden = !s.ready;
    if (this.touch) this.prompt.replaceChildren(text('Hold your buttons to fart!'));
    else this.prompt.replaceChildren(text('Hold '), ...s.keys.map((k) => kbd(k)), text(' to fart! The timer starts with the first one.'));
  }

  destroy() {
    this.root.remove();
  }
}

function text(s: string) {
  return document.createTextNode(s);
}

function kbd(key: string) {
  const k = document.createElement('kbd');
  k.textContent = key;
  return k;
}

function icon(emoji: string) {
  const i = document.createElement('span');
  i.className = 'hud-icon';
  i.textContent = emoji;
  i.setAttribute('aria-hidden', 'true');
  return i;
}
