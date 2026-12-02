import { LOOK_COUNT } from '@toot/shared';
import { LOOKS, drawAnimal, type AnimalLook } from './animals.ts';
import { CanvasPen } from './canvasPen.ts';

/**
 * Which look each seat shows. A player's first seat uses the look they picked; any extra
 * seats they control get looks nobody picked, so a solo player is not four identical cats.
 */
export function seatLooks(owners: readonly string[], lookOf: (id: string) => number | undefined): AnimalLook[] {
  const used = new Set<number>();
  for (const id of owners) {
    const look = id ? lookOf(id) : undefined;
    if (look !== undefined) used.add(look);
  }
  const seen = new Set<string>();
  let spare = 0;
  const nextSpare = () => {
    for (let k = 0; k < LOOK_COUNT; k++) {
      const candidate = (spare + k) % LOOK_COUNT;
      if (!used.has(candidate)) {
        used.add(candidate);
        spare = candidate + 1;
        return candidate;
      }
    }
    return spare++ % LOOK_COUNT;
  };
  return owners.map((id, seat) => {
    if (!id) return LOOKS[seat % LOOKS.length]!;
    if (!seen.has(id)) {
      seen.add(id);
      return LOOKS[lookOf(id) ?? seat]!;
    }
    return LOOKS[nextSpare()]!;
  });
}

/** A small canvas with the animal facing up, for the menu and lobby. */
export function lookPreview(index: number, size = 56): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.height = Math.round(size * dpr);
  canvas.style.width = canvas.style.height = `${size}px`;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const pen = new CanvasPen(ctx);
    pen.clear();
    // Animal coordinates use +x as "forward"; rotate so it faces up.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(canvas.width / 15, canvas.width / 15);
    ctx.rotate(-Math.PI / 2);
    // Head reaches about +6.5 and the tail about -7: nudge it so both fit.
    ctx.translate(0.3, 0);
    drawAnimal(pen, LOOKS[index] ?? LOOKS[0]!, 0, 0);
  }
  const look = LOOKS[index];
  canvas.title = look ? `${look.name}, ${look.description}` : '';
  return canvas;
}
