export interface Vec2 {
  x: number;
  y: number;
}

export interface Rock {
  x: number;
  y: number;
  r: number;
}

/** Level format. The river runs from the bottom (start) to the top (negative y). */
export interface LevelData {
  name: string;
  start: Vec2;
  /** Left bank, bottom to top. */
  leftBank: Vec2[];
  /** Right bank, bottom to top. */
  rightBank: Vec2[];
  rocks: Rock[];
}

export interface Segment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

/** Every wall in the level: both banks plus the "caps" at the start and end of the river. */
export function levelSegments(level: LevelData): Segment[] {
  const segs: Segment[] = [];
  const addLine = (pts: Vec2[]) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      segs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y });
    }
  };
  addLine(level.leftBank);
  addLine(level.rightBank);
  const l0 = level.leftBank[0];
  const r0 = level.rightBank[0];
  const l1 = level.leftBank[level.leftBank.length - 1];
  const r1 = level.rightBank[level.rightBank.length - 1];
  if (l0 && r0) addLine([l0, r0]);
  if (l1 && r1) addLine([l1, r1]);
  return segs;
}
