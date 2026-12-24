import { t } from '../i18n.ts';
import { seatLookIndices } from '@toot/shared';
import { LOOKS, drawAnimal, type AnimalLook } from './animals.ts';
import { CanvasPen } from './canvasPen.ts';

/**
 * Which character each seat shows (rule in shared/characters.ts, so the server agrees on
 * where Bruno sits).
 */
export function seatLooks(owners: readonly string[], lookOf: (id: string) => number | undefined): AnimalLook[] {
  return seatLookIndices(owners, lookOf).map((i) => LOOKS[i] ?? LOOKS[0]!);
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
  canvas.title = look ? `${look.name}, ${t().animals[look.name] ?? ''}` : '';
  return canvas;
}
