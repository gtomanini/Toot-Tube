/** `npm run check:levels`: every level needs a free path and an autopilot finish on Normal. */
import { DIFFICULTY_LABELS, LEVELS, formatTime, type Difficulty } from '../src/index.ts';
import { autopilot, findPath } from './levelcheck.ts';

const DIFFS: Difficulty[] = ['easy', 'normal', 'hard', 'chaos'];
let failed = false;
for (const level of LEVELS) {
  const path = findPath(level);
  const runs = DIFFS.map((d) => ({ d, r: autopilot(level, d) }));
  const summary = runs.map(({ d, r }) => `${DIFFICULTY_LABELS[d]} ${r.finished ? formatTime(r.timeMs) : 'DNF'}${r.pops ? ` (${r.pops} pops)` : ''}`).join(' · ');
  const ok = !!path && runs.find((x) => x.d === 'normal')!.r.finished;
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${level.id} ${level.name}: ${path ? 'free path' : 'NO FREE PATH'} · ${summary}`);
}
process.exit(failed ? 1 : 0);
