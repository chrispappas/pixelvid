// Puts a whole frame together: the scene, the bar behind its caption, and the transition from the scene before.
import { noise, rect, sceneAt, type Animation, type Corner, type Ctx, type Side } from './animation.ts';

/** How long blocks, wipes and pushes last, and each half of a fade or an iris, unless `seconds` says otherwise. */
export const WIPE_SECONDS = 0.4;
const BLOCK = 16;
/** The height of each step in the edge of a diagonal wipe. */
const STEP = 8;

/** Which way each side or corner is from the middle of the screen. */
const TOWARD: Record<Side | Corner, [x: number, y: number]> = {
  left: [-1, 0],
  right: [1, 0],
  top: [0, -1],
  bottom: [0, 1],
  topleft: [-1, -1],
  topright: [1, -1],
  bottomleft: [-1, 1],
  bottomright: [1, 1],
};

/** How a scene opens, with the defaults filled in. It takes up `before` seconds of the last scene and `after` of this one. */
function opening({ scenes, transition, ink }: Animation, index: number) {
  // The first scene has nothing to change from, so it only has a transition if it asks for one itself.
  const chosen = scenes[index]?.transition ?? (index > 0 && index < scenes.length ? transition : 'cut');
  const options = typeof chosen === 'string' ? { type: chosen } : chosen;
  const { type, seconds, from, color }: { type: string; seconds?: number; from?: Side | Corner; color?: string } =
    options;
  const halves = type === 'fade' || type === 'iris';
  const total = type === 'cut' ? 0 : (seconds ?? WIPE_SECONDS * (halves ? 2 : 1));
  const before = halves && index > 0 ? total / 2 : 0;
  return { type, from: from ?? 'right', color: color ?? ink, before, after: halves ? total / 2 : total };
}

/** The transitions at each end of the scene playing at `time`, and how far along they are. */
export function transitionsAt(animation: Animation, time: number) {
  const { scene, index, t } = sceneAt(animation, time);
  const start = opening(animation, index);
  const end = opening(animation, index + 1);
  const left = scene.seconds - t;
  return {
    start,
    end,
    /** From 0 to 1 while the scene opens, then 1. */
    opened: t < start.after ? t / start.after : 1,
    /** 0, then up to 1 while the scene closes. */
    closed: left < end.before ? 1 - left / end.before : 0,
  };
}

type Box = [left: number, top: number, right: number, bottom: number];

/** A `Ctx` that moves what's drawn by x, y and shows it only inside some boxes, which can't overlap. */
class Window implements Ctx {
  private ctx: Ctx;
  private boxes: Box[];
  private view: { x: number; y: number; scaleX: number; scaleY: number };
  private saved: [Ctx['fillStyle'], typeof this.view][] = [];

  constructor(ctx: Ctx, boxes: Box[], x = 0, y = 0) {
    this.ctx = ctx;
    this.boxes = boxes;
    this.view = { x, y, scaleX: 1, scaleY: 1 };
  }

  get fillStyle(): Ctx['fillStyle'] {
    return this.ctx.fillStyle;
  }
  set fillStyle(style: Ctx['fillStyle']) {
    this.ctx.fillStyle = style;
  }
  save() {
    this.saved.push([this.fillStyle, { ...this.view }]);
  }
  restore() {
    const last = this.saved.pop();
    if (last) [this.fillStyle, this.view] = last;
  }
  translate(x: number, y: number) {
    this.view.x += x * this.view.scaleX;
    this.view.y += y * this.view.scaleY;
  }
  scale(x: number, y: number) {
    this.view.scaleX *= x;
    this.view.scaleY *= y;
  }
  fillRect(x: number, y: number, w: number, h: number) {
    const { x: dx, y: dy, scaleX, scaleY } = this.view;
    const x1 = Math.round(dx + x * scaleX);
    const y1 = Math.round(dy + y * scaleY);
    const x2 = x1 + Math.round(w * scaleX);
    const y2 = y1 + Math.round(h * scaleY);
    for (const box of this.boxes) {
      const left = Math.max(box[0], Math.min(x1, x2));
      const top = Math.max(box[1], Math.min(y1, y2));
      const right = Math.min(box[2], Math.max(x1, x2));
      const bottom = Math.min(box[3], Math.max(y1, y2));
      if (left < right && top < bottom) this.ctx.fillRect(left, top, right - left, bottom - top);
    }
  }
}

/** The part of the screen a wipe has uncovered: one box, or a staircase of them from a corner. */
function uncovered(width: number, height: number, from: Side | Corner, progress: number): Box[] {
  const [dx, dy] = TOWARD[from];
  if (!dx || !dy) {
    const x = Math.round(dx * (1 - progress) * width);
    const y = Math.round(dy * (1 - progress) * height);
    return [[Math.max(0, x), Math.max(0, y), Math.min(width, width + x), Math.min(height, height + y)]];
  }
  const steps = Math.ceil(height / STEP);
  return Array.from({ length: steps }, (_, i) => {
    const wide = Math.min(width, Math.max(0, Math.round(progress * (width + steps * STEP)) - i * STEP));
    const [near, far] = [i * STEP, Math.min(height, (i + 1) * STEP)];
    const [left, right] = dx < 0 ? [0, wide] : [width - wide, width];
    return dy < 0 ? [left, near, right, far] : [left, height - far, right, height - near];
  });
}

/** Hides part of the picture behind a color: none of it when `cover` is 0, and all of it when it's 1. */
function hide(ctx: Ctx, { width, height }: Animation, type: string, color: string, cover: number) {
  if (cover <= 0) return;
  if (type === 'fade') {
    const alpha = Math.round(cover * 255);
    rect(ctx, color + alpha.toString(16).padStart(2, '0'), 0, 0, width, height);
  } else if (type === 'iris') {
    const radius = (1 - cover) * Math.hypot(width / 2, height / 2);
    for (let y = 0; y < height; y++) {
      const half = Math.sqrt(Math.max(0, radius ** 2 - (y + 0.5 - height / 2) ** 2));
      const side = Math.round(width / 2 - half);
      if (side <= 0) continue;
      rect(ctx, color, 0, y, side, 1);
      rect(ctx, color, width - side, y, side, 1);
    }
  } else if (type === 'blocks') {
    const rows = Math.ceil(height / BLOCK);
    for (let x = 0; x < width / BLOCK; x++)
      for (let y = 0; y < rows; y++) {
        if (noise(x * rows + y) > 1 - cover) rect(ctx, color, x * BLOCK, y * BLOCK, BLOCK, BLOCK);
      }
  }
}

/** The art at the thumbnail's moment, without the caption bar, a transition or any text. */
export function drawThumbnail(ctx: Ctx, animation: Animation) {
  const { scene, t } = sceneAt(animation, animation.thumbnail);
  scene.draw(ctx, t);
}

/** Draws everything but the text, which the player puts on top. */
export function drawFrame(ctx: Ctx, animation: Animation, time: number) {
  const { scenes, width, height, ink, captionHeight } = animation;
  const { index, t } = sceneAt(animation, time);
  const { start, end, opened, closed } = transitionsAt(animation, time);
  const drawScene = (on: Ctx, i: number, at: number) => {
    // Before the first scene there's only the dark.
    if (i < 0) return rect(on, ink, 0, 0, width, height);
    scenes[i].draw(on, at);
    if (scenes[i].caption) rect(on, ink, 0, 0, width, captionHeight);
  };

  if (opened < 1 && (start.type === 'wipe' || start.type === 'push')) {
    const shown = uncovered(width, height, start.from, opened);
    const [dx, dy] = start.type === 'push' ? TOWARD[start.from] : [0, 0];
    const [x, y] = [Math.round(dx * (1 - opened) * width), Math.round(dy * (1 - opened) * height)];
    // The last scene stays on its final frame while this one comes in over it.
    drawScene(
      new Window(ctx, [[0, 0, width, height]], x - dx * width, y - dy * height),
      index - 1,
      index > 0 ? scenes[index - 1].seconds : 0,
    );
    drawScene(new Window(ctx, shown, x, y), index, t);
  } else {
    drawScene(ctx, index, t);
    hide(ctx, animation, start.type, start.color, 1 - opened);
  }
  hide(ctx, animation, end.type, end.color, closed);
}
