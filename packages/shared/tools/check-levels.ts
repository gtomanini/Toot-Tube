/** `npm run check:levels`: every level needs a free path, fair moving obstacles and an autopilot finish on every difficulty. */
import { DIFFICULTY_LABELS, LEVELS, formatTime, type Difficulty } from '../src/index.ts';
import { autopilot, findPath, obstacleProblems } from './levelcheck.ts';

const DIFFS: Difficulty[] = ['easy', 'normal', 'hard', 'chaos'];
let failed = false;
for (const level of LEVELS) {
  const path = findPath(level);
  const runs = DIFFS.map((d) => ({ d, r: autopilot(level, d) }));
  const summary = runs.map(({ d, r }) => `${DIFFICULTY_LABELS[d]} ${r.finished ? formatTime(r.timeMs) : 'DNF'}${r.pops ? ` (${r.pops} pops)` : ''}`).join(' · ');
  const problems = obstacleProblems(level);
  const ok = !!path && !problems.length && runs.every((x) => x.r.finished);
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${level.id} ${level.name}: ${path ? 'free path' : 'NO FREE PATH'} · ${summary}`);
  for (const p of problems) console.log(`       ${p}`);
}
process.exit(failed ? 1 : 0);
