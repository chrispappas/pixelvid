import { rect, type Ctx } from './animation.ts';
import type { Shape, Span } from './shapes.ts';

export type BakedOptions = {
  /** Mirrors the picture around the pixel at 0, 0, so one that faces right faces left. */
  flip?: boolean;
  /** Called with each color in the picture, to draw it in another: a flash, a shadow, a different coat. */
  recolor?: (color: string) => string;
};

/** A picture kept as runs of color. It's also a `Shape`, of every pixel painted, for `outline` and `overlap`. */
export type Baked = Shape & {
  /** Draws the picture with its 0, 0 at x, y, rounded to whole pixels. */
  draw: (ctx: Ctx, x: number, y: number, options?: BakedOptions) => void;
};

/** A `Ctx` that remembers the color of every pixel, in rows that can start anywhere. */
class Recorder implements Ctx {
  readonly rows = new Map<number, Map<number, string>>();
  fillStyle: Ctx['fillStyle'] = '#000000';
  private at = { x: 0, y: 0, scaleX: 1, scaleY: 1 };
  private saved: [Ctx['fillStyle'], Recorder['at']][] = [];

  save() {
    this.saved.push([this.fillStyle, { ...this.at }]);
  }
  restore() {
    const last = this.saved.pop();
    if (last) [this.fillStyle, this.at] = last;
  }
  translate(x: number, y: number) {
    this.at.x += x * this.at.scaleX;
    this.at.y += y * this.at.scaleY;
  }
  scale(x: number, y: number) {
    this.at.scaleX *= x;
    this.at.scaleY *= y;
  }
  fillRect(x: number, y: number, w: number, h: number) {
    const { at } = this;
    const x1 = Math.round(at.x + x * at.scaleX);
    const y1 = Math.round(at.y + y * at.scaleY);
    const x2 = x1 + Math.round(w * at.scaleX);
    const y2 = y1 + Math.round(h * at.scaleY);
    for (let py = Math.min(y1, y2); py < Math.max(y1, y2); py++) {
      let row = this.rows.get(py);
      if (!row) this.rows.set(py, (row = new Map()));
      for (let px = Math.min(x1, x2); px < Math.max(x1, x2); px++) row.set(px, String(this.fillStyle));
    }
  }
}

type Run = { from: number; to: number; color: string };

/**
 * Draws something once and keeps the pixels, for a picture that takes work to draw and is needed again and again,
 * such as a frame of a character made of limbs. `draw` runs when the picture is first needed. Put 0, 0 where the
 * picture should be held, such as between the feet. Use solid colors: a see-through one replaces what's under it.
 */
export function bake(draw: (ctx: Ctx) => void): Baked {
  let kept: { top: number; bottom: number; rows: Map<number, Run[]> } | undefined;
  const picture = () => {
    if (kept) return kept;
    const recorder = new Recorder();
    draw(recorder);
    const rows = new Map<number, Run[]>();
    for (const [y, pixels] of recorder.rows) {
      const runs: Run[] = [];
      for (const [x, color] of [...pixels].sort(([a], [b]) => a - b)) {
        const last = runs[runs.length - 1];
        if (last && last.to === x - 1 && last.color === color) last.to = x;
        else runs.push({ from: x, to: x, color });
      }
      if (runs.length) rows.set(y, runs);
    }
    // With nothing painted, the bottom is above the top, so there are no rows.
    const [top, bottom] = [...rows.keys()].reduce(
      ([a, b], y) => [Math.min(a, y), Math.max(b, y)],
      [Infinity, -Infinity],
    );
    return (kept = { top, bottom, rows });
  };
  return {
    get top() {
      return picture().top;
    },
    get bottom() {
      return picture().bottom;
    },
    row(y) {
      const spans: Span[] = [];
      for (const { from, to } of picture().rows.get(y) ?? []) {
        const last = spans[spans.length - 1];
        if (last && last[1] === from - 1) last[1] = to;
        else spans.push([from, to]);
      }
      return spans;
    },
    draw(ctx, x, y, { flip = false, recolor } = {}) {
      const [left, top] = [Math.round(x), Math.round(y)];
      const colors = new Map<string, string>();
      for (const [row, runs] of picture().rows)
        for (const { from, to, color } of runs) {
          if (recolor && !colors.has(color)) colors.set(color, recolor(color));
          rect(ctx, colors.get(color) ?? color, left + (flip ? -to : from), top + row, to - from + 1, 1);
        }
    },
  };
}
