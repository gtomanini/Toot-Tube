import type { SeatStats } from '@toot/shared';
import { t } from '../i18n.ts';
import { lookPreview } from '../render/looks.ts';

/** One line of the scoreboard: a player online, or an animal when one person plays them all. */
export interface ResultRow {
  name: string;
  look: number;
  /** Highlights this player's own line. */
  me: boolean;
  stats: SeatStats;
}

export interface ResultsState {
  timeText: string;
  isBest: boolean;
  pops: number;
  difficultyLabel: string;
  rows: ResultRow[];
  /** What to do next, e.g. "Press R to play again". */
  hint: string;
}

/** World units per meter on the scoreboard (the tube is about 1.2 m wide). */
const UNITS_PER_METER = 100;

type Award = 'gassiest' | 'engine' | 'bumper' | 'popper';
const AWARD_ICONS: Record<Award, string> = { gassiest: '💨', engine: '🚀', bumper: '🪨', popper: '💥' };

/** Awards for each row. An award needs a clear winner: nobody gets it on a tie. */
export function awards(rows: readonly ResultRow[]): Award[][] {
  const out: Award[][] = rows.map(() => []);
  if (rows.length < 2) return out;
  const give = (award: Award, value: (s: SeatStats) => number) => {
    const values = rows.map((r) => value(r.stats));
    const best = Math.max(...values);
    if (best > 0 && values.filter((v) => v === best).length === 1) out[values.indexOf(best)]!.push(award);
  };
  give('engine', (s) => Math.round(s.distance / UNITS_PER_METER));
  give('gassiest', (s) => Math.round(s.fartSeconds * 10));
  give('bumper', (s) => s.bumps);
  give('popper', (s) => s.pops);
  return out;
}

/** The scoreboard shown over the river at the end of a race. */
export class Results {
  private root = document.createElement('div');

  constructor() {
    this.root.id = 'results';
    this.root.hidden = true;
    document.body.append(this.root);
  }

  get visible() {
    return !this.root.hidden;
  }

  show(s: ResultsState) {
    const panel = div('results-panel');
    const summary = div('results-summary');
    summary.append(
      span('results-time', s.timeText),
      ...(s.isBest ? [span('results-best', `🏆 ${t().newBest}`)] : []),
      span('results-more', `${t().pops}: ${s.pops} · ${s.difficultyLabel}`),
    );

    const table = document.createElement('table');
    const head = table.createTHead().insertRow();
    for (const label of ['', t().statFart, t().statDistance, t().statBumps, t().pops]) {
      const th = document.createElement('th');
      th.textContent = label;
      head.append(th);
    }
    const body = table.createTBody();
    const won = awards(s.rows);
    s.rows.forEach((r, i) => {
      const row = body.insertRow();
      if (r.me) row.className = 'me';
      const who = row.insertCell();
      const badges = div('results-awards');
      badges.append(...won[i]!.map((a) => span('results-award', `${AWARD_ICONS[a]} ${t().awards[a]}`)));
      const text = div('results-who');
      text.append(span('results-name', r.name), badges);
      const cell = div('results-player');
      cell.append(lookPreview(r.look, 30), text);
      who.append(cell);
      const meters = Math.round(r.stats.distance / UNITS_PER_METER);
      for (const value of [`${t().decimal(r.stats.fartSeconds)} s`, `${meters} m`, `${r.stats.bumps}`, `${r.stats.pops}`]) {
        row.insertCell().textContent = value;
      }
    });

    const title = document.createElement('h2');
    title.textContent = t().youMadeIt;
    panel.append(title, summary, table, span('results-hint', s.hint));
    this.root.replaceChildren(panel);
    this.root.hidden = false;
  }

  hide() {
    this.root.hidden = true;
  }

  destroy() {
    this.root.remove();
  }
}

function div(className: string) {
  const d = document.createElement('div');
  d.className = className;
  return d;
}

function span(className: string, text: string) {
  const s = document.createElement('span');
  s.className = className;
  s.textContent = text;
  return s;
}
