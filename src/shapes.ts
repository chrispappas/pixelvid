import { rect, type Ctx } from './animation.ts';

/** A pair of x values: the first and the last pixel of one run along a row, both filled. */
export type Span = [from: number, to: number];

/**
 * Any shape, as the pixels it fills: for each row from `top` to `bottom`, the runs of pixels it covers. Write your
 * own to draw a shape this module doesn't have, and `fill` will draw it like the rest.
 */
export type Shape = { top: number; bottom: number; row: (y: number) => Span[] };

/** The color of each pixel, for shading. Neighbors that get the same color are drawn as one rectangle. */
export type Shade = (x: number, y: number) => string;

/** Paints a shape in one color, or in the colors a `Shade` picks. */
export function fill(ctx: Ctx, paint: string | Shade, shape: Shape) {
  for (let y = shape.top; y <= shape.bottom; y++)
    for (const [from, to] of shape.row(y)) {
      if (typeof paint === 'string') {
        rect(ctx, paint, from, y, to - from + 1, 1);
        continue;
      }
      for (let start = from; start <= to;) {
        const color = paint(start, y);
        let end = start + 1;
        while (end <= to && paint(end, y) === color) end++;
        rect(ctx, color, start, y, end - start, 1);
        start = end;
      }
    }
}

/**
 * An ellipse around cx, cy, rounded to the nearest pixel. It is `2 * rx + 1` pixels across and `2 * ry + 1` down,
 * so a radius of 0 is a single pixel.
 */
export function ellipse(cx: number, cy: number, rx: number, ry: number): Shape {
  const x = Math.round(cx);
  const y = Math.round(cy);
  const rows = Math.max(0, Math.round(ry));
  return {
    top: y - rows,
    bottom: y + rows,
    row(at) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((at - y) / (rows + 0.5)) ** 2)));
      return [[x - w, x + w]];
    },
  };
}

export const circle = (cx: number, cy: number, r: number) => ellipse(cx, cy, r, r);

/** An ellipse with a hole: what is left of it after taking away the ellipse `thickness` pixels inside it. */
export function ring(cx: number, cy: number, rx: number, ry: number, thickness = 1): Shape {
  const outer = ellipse(cx, cy, rx, ry);
  const inner = ellipse(cx, cy, rx - thickness, ry - thickness);
  const hollow = rx - thickness >= 0 && ry - thickness >= 0;
  return {
    ...outer,
    row(y) {
      const [[from, to]] = outer.row(y);
      if (!hollow || y < inner.top || y > inner.bottom) return [[from, to]];
      const [[left, right]] = inner.row(y);
      if (left - 1 < from && right + 1 > to) return [];
      return [
        [from, left - 1],
        [right + 1, to],
      ].filter(([a, b]) => a <= b) as Span[];
    },
  };
}

/** The edge of a rectangle, `thickness` pixels wide, placed like `rect`. */
export function frame(x: number, y: number, w: number, h: number, thickness = 1): Shape {
  const left = Math.round(x);
  const top = Math.round(y);
  const right = left + Math.round(w) - 1;
  const bottom = top + Math.round(h) - 1;
  return {
    top,
    bottom,
    row(at) {
      if (at < top + thickness || at > bottom - thickness) return [[left, right]];
      if (left + thickness > right - thickness) return [[left, right]];
      return [
        [left, left + thickness - 1],
        [right - thickness + 1, right],
      ];
    },
  };
}

export type Point = { x: number; y: number };

/**
 * Any polygon, with its corners in order. Corners sit on the lines between pixels, like `rect`'s: a pixel is
 * filled when its middle is inside, so polygons that share an edge don't overlap. Polygons that fold in on
 * themselves get a run for each part a row crosses.
 */
export function polygon(corners: Point[]): Shape {
  const ys = corners.map((p) => p.y);
  return {
    top: Math.round(Math.min(...ys)),
    bottom: Math.round(Math.max(...ys)) - 1,
    row(y) {
      const middle = y + 0.5;
      const crossings: number[] = [];
      corners.forEach((a, i) => {
        const b = corners[(i + 1) % corners.length];
        if (a.y <= middle === b.y <= middle) return;
        crossings.push(a.x + ((middle - a.y) / (b.y - a.y)) * (b.x - a.x));
      });
      crossings.sort((a, b) => a - b);
      const spans: Span[] = [];
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        const from = Math.ceil(crossings[i] - 0.5);
        const to = Math.ceil(crossings[i + 1] - 0.5) - 1; // a middle exactly on an edge belongs to the shape on its right
        if (from <= to) spans.push([from, to]);
      }
      return spans;
    },
  };
}

export const triangle = (a: Point, b: Point, c: Point) => polygon([a, b, c]);

/** A line one pixel thick from the pixel at x0, y0 to the pixel at x1, y1, with no gaps at any slope. */
export function line(x0: number, y0: number, x1: number, y1: number): Shape {
  const [a, b] = [
    { x: Math.round(x0), y: Math.round(y0) },
    { x: Math.round(x1), y: Math.round(y1) },
  ].sort((p, q) => p.y - q.y);
  return {
    top: a.y,
    bottom: b.y,
    row(y) {
      if (a.y === b.y) return [[Math.min(a.x, b.x), Math.max(a.x, b.x)]];
      // The part of the line inside this row, from half a pixel above its middle to half a pixel below.
      const at = (row: number) => a.x + ((Math.min(b.y, Math.max(a.y, row)) - a.y) / (b.y - a.y)) * (b.x - a.x);
      const [p, q] = [Math.round(at(y - 0.5)), Math.round(at(y + 0.5))];
      return [[Math.min(p, q), Math.max(p, q)]];
    },
  };
}

/**
 * Shading for a round thing, as if it were a ball lit from `light`: from `colors[0]` where it faces away to the
 * last color where it faces the light. `light` is a direction across and down the screen, toward the viewer.
 */
export function shadeRound(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  colors: string[],
  light: Point = { x: -1, y: -1 },
): Shade {
  const x0 = Math.round(cx);
  const y0 = Math.round(cy);
  const length = Math.hypot(light.x, light.y, 1);
  const [lx, ly, lz] = [light.x / length, light.y / length, 1 / length];
  return (x, y) => {
    const nx = (x - x0) / (rx + 0.5);
    const ny = (y - y0) / (ry + 0.5);
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const bright = Math.max(0, nx * lx + ny * ly + nz * lz);
    return colors[Math.min(colors.length - 1, Math.floor(bright * colors.length))];
  };
}

/** A shaded ball. `colors` go from the darkest to the lightest. */
export function sphere(ctx: Ctx, colors: string[], cx: number, cy: number, r: number, light?: Point) {
  fill(ctx, shadeRound(cx, cy, r, r, colors, light), circle(cx, cy, r));
}

/** A shaded egg or lozenge shape: a sphere stretched to `rx` across and `ry` down. */
export function ovoid(ctx: Ctx, colors: string[], cx: number, cy: number, rx: number, ry: number, light?: Point) {
  fill(ctx, shadeRound(cx, cy, rx, ry, colors, light), ellipse(cx, cy, rx, ry));
}

/**
 * A box seen from the front and a little above and to the left: its front is placed like `rect`, and it reaches
 * `depth` pixels back, up and to the right at half that slope. Give each face its own color, the top lightest.
 */
export function prism(
  ctx: Ctx,
  faces: { front: string; top: string; side: string },
  x: number,
  y: number,
  w: number,
  h: number,
  depth: number,
) {
  const [left, top, d] = [Math.round(x), Math.round(y), Math.round(depth)];
  const [right, bottom, up] = [left + Math.round(w), top + Math.round(h), Math.round(d / 2)];
  rect(ctx, faces.front, left, top, right - left, bottom - top);
  const at = (x: number, y: number) => ({ x, y });
  fill(ctx, faces.top, polygon([at(left, top), at(left + d, top - up), at(right + d, top - up), at(right, top)]));
  fill(
    ctx,
    faces.side,
    polygon([at(right, top), at(right + d, top - up), at(right + d, bottom - up), at(right, bottom)]),
  );
}

/** A sky or a glow in steps: `colors` from top to bottom, in bands of the same height. Placed like `rect`. */
export function bands(ctx: Ctx, colors: string[], x: number, y: number, w: number, h: number) {
  colors.forEach((color, i) => {
    const top = Math.round(y + (h * i) / colors.length);
    rect(ctx, color, x, top, w, Math.round(y + (h * (i + 1)) / colors.length) - top);
  });
}

/** A checkerboard of two colors, to pass to `fill`: what pixel art uses for a color between them. */
export const dither =
  (a: string, b: string): Shade =>
  (x, y) =>
    (x + y) % 2 ? b : a;
