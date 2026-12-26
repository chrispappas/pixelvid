// Light and dark without smooth edges. Where one color gives way to the next, their pixels are mixed in a pattern
// that belongs to the screen, so it stays put when the light moves.
import { clamp, HEIGHT, WIDTH, type Ctx } from './animation.ts';
import { fill, type Joint, type Shade, type Shape } from './shapes.ts';

/** How strong something is at each pixel, from 0 to 1. */
export type Strength = (x: number, y: number) => number;

// A 4x4 Bayer pattern. A strength of 0.5 beats half of these, spread out evenly.
const PATTERN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const threshold = (x: number, y: number) => PATTERN[(y & 3) * 4 + (x & 3)];

/** Much faster than `Math.hypot`, which matters for every pixel. */
const length = (x: number, y: number) => Math.sqrt(x * x + y * y);

/** Some of a shape's pixels, spread out evenly: `amount` is 0 for none and 1 for all, or a function of `x, y`. */
export function thin(shape: Shape, amount: number | Strength): Shape {
  const at = typeof amount === 'number' ? () => amount : amount;
  return {
    ...shape,
    top: shape.top,
    bottom: shape.bottom,
    row: (y) =>
      shape.row(y).flatMap(([from, to]) => {
        const spans: [number, number][] = [];
        for (let x = from; x <= to; x++) {
          if (at(x, y) <= threshold(x, y)) continue;
          const last = spans[spans.length - 1];
          if (last && last[1] === x - 1) last[1] = x;
          else spans.push([x, x]);
        }
        return spans;
      }),
  };
}

/** Colors that melt into each other, to pass to `fill`: the first where `at` gives 0, and the last where it's 1. */
export function blend(colors: string[], at: Strength): Shade {
  return (x, y) => {
    const place = clamp(at(x, y)) * (colors.length - 1);
    const i = Math.floor(place);
    return place - i > threshold(x, y) ? colors[i + 1] : colors[i];
  };
}

const box = (x: number, y: number, w: number, h: number): Shape => ({
  top: Math.round(y),
  bottom: Math.round(y) + Math.round(h) - 1,
  row: () => (Math.round(w) > 0 ? [[Math.round(x), Math.round(x) + Math.round(w) - 1]] : []),
});

/** A sky, from `colors[0]` at the top to the last at the bottom. Like `bands`, with edges that melt together. */
export function gradient(ctx: Ctx, colors: string[], x: number, y: number, w: number, h: number) {
  const top = Math.round(y);
  fill(
    ctx,
    blend(colors, (_, at) => (at - top + 0.5) / h),
    box(x, y, w, h),
  );
}

/** Paints a box: nothing where the strength is 0, then through the colors to the last one at 1. */
function shine(ctx: Ctx, colors: string[], [left, top, right, bottom]: number[], strength: Strength) {
  const level = (x: number, y: number) => {
    const place = clamp(strength(x, y)) * colors.length;
    const i = Math.floor(place);
    return place - i > threshold(x, y) ? i + 1 : i;
  };
  for (let y = Math.round(top); y <= bottom; y++)
    for (let x = Math.round(left); x <= right;) {
      const here = level(x, y);
      const from = x++;
      while (x <= right && level(x, y) === here) x++;
      if (!here) continue;
      ctx.fillStyle = colors[here - 1];
      ctx.fillRect(from, y, x - from, 1);
    }
}

/**
 * Light around a lamp, a window or the moon, thinning out to nothing `rx` pixels away. `colors` go from the edge to
 * the middle. See-through ones, such as `#ffd07040`, light up what's already drawn. Give `ry` for a pool of light on
 * the ground.
 */
export function glow(ctx: Ctx, colors: string[], cx: number, cy: number, rx: number, ry = rx) {
  if (rx <= 0 || ry <= 0) return;
  shine(ctx, colors, [cx - rx, cy - ry, cx + rx, cy + ry], (x, y) => 1 - length((x - cx) / rx, (y - cy) / ry));
}

/**
 * A spotlight, a headlight or a sunbeam, from one point to another and as wide as each one's radius. `colors` go from
 * its edges to its middle, as in `glow`. It fades out on the way unless `fade` is less than 1, and 0 is not at all.
 */
export function beam(ctx: Ctx, colors: string[], from: Joint, to: Joint, { fade = 1 }: { fade?: number } = {}) {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const long = length(dx, dy);
  if (!long) return;
  const reach = Math.max(from.r, to.r);
  const edges = [
    Math.min(from.x, to.x) - reach,
    Math.min(from.y, to.y) - reach,
    Math.max(from.x, to.x) + reach,
    Math.max(from.y, to.y) + reach,
  ];
  shine(ctx, colors, edges, (x, y) => {
    const along = ((x - from.x) * dx + (y - from.y) * dy) / long ** 2;
    if (along < 0 || along > 1) return 0;
    const across = ((x - from.x) * dy - (y - from.y) * dx) / long / (from.r + (to.r - from.r) * along + 0.5);
    return Math.max(0, 1 - across * across) * (1 - fade * along);
  });
}

export type DarknessOptions = { x?: number; y?: number; width?: number; height?: number };

/**
 * Night, or a cave, with a hole for each light. Draw it over the scene, in a see-through color such as `#060818d0`,
 * or a few of them from the edge of the light to the darkest. It covers a screen of the default size unless you say.
 */
export function darkness(
  ctx: Ctx,
  color: string | string[],
  lights: Joint[],
  { x: left = 0, y: top = 0, width = WIDTH, height = HEIGHT }: DarknessOptions = {},
) {
  const colors = typeof color === 'string' ? [color] : color;
  shine(ctx, colors, [left, top, left + width - 1, top + height - 1], (x, y) => {
    let dark = 1;
    // Clear in the inner half of each light, then darker and darker.
    for (const { x: cx, y: cy, r } of lights)
      if (r > 0 && Math.abs(x - cx) < r && Math.abs(y - cy) < r)
        dark = Math.min(dark, Math.max(0, (length(x - cx, y - cy) / r) * 2 - 1));
    return dark;
  });
}

/** How bright a flame is at `t`, from 0.75 to 1. Multiply the size of a glow by it. Each `seed` flickers its own way. */
export const flicker = (t: number, seed = 0) =>
  0.875 + (Math.sin(t * 9 + seed * 5) + Math.sin(t * 15.7 + seed * 3) * 0.6 + Math.sin(t * 4.3 + seed) * 0.4) / 16;

/** The color part of the way from `a` to `b`: 0 is `a`, 1 is `b`. For dusk, fog, or `recolor` in `bake`. */
export function mix(a: string, b: string, amount: number) {
  for (const color of [a, b])
    if (!/^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(color)) throw new Error(`Only colors like #1d2233 can mix, not ${color}`);
  const [from, to] = [a, b].map((color) => parseInt(color.slice(1).padEnd(8, 'f'), 16));
  const part = (shift: number) => {
    const [p, q] = [(from >>> shift) & 0xff, (to >>> shift) & 0xff];
    return Math.round(p + (q - p) * clamp(amount))
      .toString(16)
      .padStart(2, '0');
  };
  const alpha = part(0);
  return `#${part(24)}${part(16)}${part(8)}${alpha === 'ff' ? '' : alpha}`;
}
