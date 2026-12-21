// Draws frames into memory, then puts each on the canvas in one go. That's several times faster than a canvas
// call for every rectangle, with or without a graphics card.
import type { Animation, Ctx } from './animation.ts';
import { drawFrame } from './frame.ts';

/** Colors remembered before starting over, in case a scene makes up new ones all the time. */
const MAX_COLORS = 4096;

let swatch: OffscreenCanvasRenderingContext2D | undefined;

/** The bytes of any color a canvas understands as one number, alpha first. Undefined if it isn't a color. */
function readColor(color: string) {
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(color)) {
    const rgb = parseInt(color.slice(1, 7), 16);
    const alpha = parseInt(color.slice(7) || 'ff', 16);
    return ((alpha << 24) | ((rgb & 0xff) << 16) | (rgb & 0xff00) | (rgb >> 16)) >>> 0;
  }
  swatch ??= new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
  // A canvas ignores what it can't read, so a bad color leaves both of these as they were.
  swatch.fillStyle = '#000000';
  swatch.fillStyle = color;
  const first = swatch.fillStyle;
  swatch.fillStyle = '#ffffff';
  swatch.fillStyle = color;
  if (swatch.fillStyle !== first) return undefined;
  swatch.clearRect(0, 0, 1, 1);
  swatch.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = swatch.getImageData(0, 0, 1, 1).data;
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

/** One see-through pixel on top of another. */
function blend(over: number, under: number) {
  const alpha = (over >>> 24) / 255;
  const rest = ((under >>> 24) / 255) * (1 - alpha);
  const total = alpha + rest;
  if (!total) return 0;
  const mix = (shift: number) =>
    Math.round((((over >>> shift) & 0xff) * alpha + ((under >>> shift) & 0xff) * rest) / total) << shift;
  return ((Math.round(total * 255) << 24) | mix(16) | mix(8) | mix(0)) >>> 0;
}

/** A `Ctx` that fills in an array of pixels. Edges that aren't on whole pixels are rounded, as in `PixelCanvas`. */
class Memory implements Ctx {
  readonly image: ImageData;
  private pixels: Uint32Array;
  private colors = new Map<string, number | undefined>();
  private style = '#000000';
  private color = 0xff000000;
  private x = 0;
  private y = 0;
  private scaleX = 1;
  private scaleY = 1;
  private saved: [string, number, number, number, number, number][] = [];

  constructor(width: number, height: number) {
    this.image = new ImageData(width, height);
    this.pixels = new Uint32Array(this.image.data.buffer);
  }

  /** Back to how a new canvas starts, except for the picture. */
  reset() {
    this.fillStyle = '#000000';
    this.x = this.y = 0;
    this.scaleX = this.scaleY = 1;
    this.saved = [];
  }

  get fillStyle(): string {
    return this.style;
  }
  set fillStyle(style: Ctx['fillStyle']) {
    if (style === this.style) return;
    const name = String(style);
    let color = this.colors.get(name);
    if (color === undefined && !this.colors.has(name)) {
      if (this.colors.size >= MAX_COLORS) this.colors.clear();
      color = readColor(name);
      this.colors.set(name, color);
    }
    if (color === undefined) return;
    this.style = name;
    this.color = color;
  }

  save() {
    this.saved.push([this.style, this.color, this.x, this.y, this.scaleX, this.scaleY]);
  }
  restore() {
    const last = this.saved.pop();
    if (last) [this.style, this.color, this.x, this.y, this.scaleX, this.scaleY] = last;
  }
  translate(x: number, y: number) {
    this.x += x * this.scaleX;
    this.y += y * this.scaleY;
  }
  scale(x: number, y: number) {
    this.scaleX *= x;
    this.scaleY *= y;
  }

  fillRect(x: number, y: number, w: number, h: number) {
    const { pixels, color } = this;
    const { width, height } = this.image;
    const x1 = Math.round(this.x + x * this.scaleX);
    const y1 = Math.round(this.y + y * this.scaleY);
    const x2 = x1 + Math.round(w * this.scaleX);
    const y2 = y1 + Math.round(h * this.scaleY);
    // A negative scale flips the picture, so either side can come first.
    const left = Math.max(0, Math.min(x1, x2));
    const right = Math.min(width, Math.max(x1, x2));
    const bottom = Math.min(height, Math.max(y1, y2));
    if (!(left < right)) return;
    const solid = color >>> 24 === 255;
    for (let row = Math.max(0, Math.min(y1, y2)); row < bottom; row++) {
      const from = row * width + left;
      const to = row * width + right;
      if (!solid) for (let i = from; i < to; i++) pixels[i] = blend(color, pixels[i]);
      // Calling `fill` costs more than it saves on a few pixels.
      else if (to - from < 16) for (let i = from; i < to; i++) pixels[i] = color;
      else pixels.fill(color, from, to);
    }
  }
}

/** Draws an animation's frames on a canvas, which it sets to the animation's size. Faster than `drawFrame`. */
export class Painter {
  private animation: Animation;
  private ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  private memory: Memory;

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, animation: Animation) {
    const { width, height } = animation;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    this.animation = animation;
    this.ctx = canvas.getContext('2d') as typeof this.ctx;
    this.memory = new Memory(width, height);
  }

  /** Draws everything but the text at `time`, in seconds. */
  draw(time: number) {
    this.memory.reset();
    drawFrame(this.memory, this.animation, time);
    this.ctx.putImageData(this.memory.image, 0, 0);
  }
}
