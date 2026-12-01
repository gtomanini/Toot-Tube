import type { Pen } from './animals.ts';

const css = (color: number, alpha = 1) =>
  `rgba(${(color >> 16) & 255}, ${(color >> 8) & 255}, ${color & 255}, ${alpha})`;

/** Implements the Pen drawing calls on a plain canvas, for small previews outside Phaser. */
export class CanvasPen implements Pen {
  constructor(private ctx: CanvasRenderingContext2D) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }

  clear() {
    const { canvas } = this.ctx;
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.ctx.restore();
  }

  lineStyle(width: number, color: number, alpha = 1) {
    this.ctx.lineWidth = width;
    this.ctx.strokeStyle = css(color, alpha);
  }

  fillStyle(color: number, alpha = 1) {
    this.ctx.fillStyle = css(color, alpha);
  }

  fillCircle(x: number, y: number, r: number) {
    this.ctx.beginPath();
    this.ctx.arc(x, y, r, 0, Math.PI * 2);
    this.ctx.fill();
  }

  strokeCircle(x: number, y: number, r: number) {
    this.ctx.beginPath();
    this.ctx.arc(x, y, r, 0, Math.PI * 2);
    this.ctx.stroke();
  }

  fillEllipse(x: number, y: number, w: number, h: number) {
    this.ctx.beginPath();
    this.ctx.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
    this.ctx.fill();
  }

  strokeEllipse(x: number, y: number, w: number, h: number) {
    this.ctx.beginPath();
    this.ctx.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
    this.ctx.stroke();
  }

  private triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number) {
    this.ctx.beginPath();
    this.ctx.moveTo(x0, y0);
    this.ctx.lineTo(x1, y1);
    this.ctx.lineTo(x2, y2);
    this.ctx.closePath();
  }

  fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number) {
    this.triangle(x0, y0, x1, y1, x2, y2);
    this.ctx.fill();
  }

  strokeTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number) {
    this.triangle(x0, y0, x1, y1, x2, y2);
    this.ctx.stroke();
  }

  lineBetween(x1: number, y1: number, x2: number, y2: number) {
    this.ctx.beginPath();
    this.ctx.moveTo(x1, y1);
    this.ctx.lineTo(x2, y2);
    this.ctx.stroke();
  }

  strokePoints(points: { x: number; y: number }[]) {
    if (points.length === 0) return;
    this.ctx.beginPath();
    this.ctx.moveTo(points[0]!.x, points[0]!.y);
    for (const p of points.slice(1)) this.ctx.lineTo(p.x, p.y);
    this.ctx.stroke();
  }
}
