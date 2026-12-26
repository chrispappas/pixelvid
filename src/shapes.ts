import { rect, type Ctx } from './animation.ts';

export { bake, type Baked, type BakedOptions } from './bake.ts';

/** A pair of x values: the first and the last pixel of one run along a row, both filled. */
export type Span = [from: number, to: number];

/**
 * Any shape, as the pixels it fills: for each row from `top` to `bottom`, the runs of pixels it covers. Write your
 * own to draw a shape this module doesn't have, and `fill` will draw it like the rest.
 */
export type Shape = {
  top: number;
  bottom: number;
  row: (y: number) => Span[];
  /**
   * For rounded shapes, which way the surface faces at a pixel, for `shadeSolid`: from 0, 0 in the middle, toward
   * the viewer, to a length of about 1 at the edge.
   */
  facing?: (x: number, y: number) => Point;
};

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
    facing: (px, py) => ({ x: (px - x) / (rx + 0.5), y: (py - y) / (ry + 0.5) }),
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

/** A point with the radius of the limb there. */
export type Joint = Point & { r: number };

/** The length of an arrow, squared: enough to compare two, and much faster than `Math.hypot`. */
const squared = ({ x, y }: Point) => x * x + y * y;

/** Which way a pixel is from the middle of a limb between two joints, and how far: a length of 1 is the edge. */
function fromMiddle(a: Joint, b: Joint, x: number, y: number): Point {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const along = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  const r = a.r + (b.r - a.r) * along + 0.5;
  return { x: (x - a.x - dx * along) / r, y: (y - a.y - dy * along) / r };
}

/**
 * An arm, leg, neck or body: a round-ended line through the joints, as thick as each one's radius and tapering
 * between them. A radius of `r` is `2 * r + 1` pixels across, as in `circle`. Joints can be between pixels, so a
 * limb that moves slowly moves smoothly.
 */
export function limb(...joints: Joint[]): Shape {
  const left = Math.floor(Math.min(...joints.map((j) => j.x - j.r)));
  const right = Math.ceil(Math.max(...joints.map((j) => j.x + j.r)));
  const parts = joints.length > 1 ? joints.slice(1).map((b, i) => [joints[i], b]) : joints.map((only) => [only, only]);
  /** How far a pixel is from the middle of the limb, and which way: a length of 1 is the edge. */
  const facing = (x: number, y: number) => {
    let best = { x: Infinity, y: Infinity };
    for (const [a, b] of parts) {
      const at = fromMiddle(a, b, x, y);
      if (squared(at) < squared(best)) best = at;
    }
    return best;
  };
  return {
    top: Math.floor(Math.min(...joints.map((j) => j.y - j.r))),
    bottom: Math.ceil(Math.max(...joints.map((j) => j.y + j.r))),
    row(y) {
      const filled = new Uint8Array(right - left + 1);
      for (const [a, b] of parts) {
        // Only the pixels this part could reach, which makes long limbs many times faster.
        const reach = Math.max(a.r, b.r) + 0.5;
        if (y < Math.min(a.y, b.y) - reach || y > Math.max(a.y, b.y) + reach) continue;
        const to = Math.min(right, Math.ceil(Math.max(a.x, b.x) + reach));
        for (let x = Math.max(left, Math.floor(Math.min(a.x, b.x) - reach)); x <= to; x++)
          if (!filled[x - left] && squared(fromMiddle(a, b, x, y)) < 1) filled[x - left] = 1;
      }
      return runs(left, right, (x) => filled[x - left] === 1);
    },
    facing,
  };
}

/** A tail or a tentacle: a limb that bends smoothly through its joints instead of turning at each one. */
export function curl(...joints: Joint[]): Shape {
  const steps = 6;
  const at = (i: number) => joints[Math.min(joints.length - 1, Math.max(0, i))];
  const smooth = joints.slice(1).flatMap((_, i) => {
    const [before, from, to, after] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    // A Catmull-Rom curve, which passes through every joint.
    const between = (key: keyof Joint, t: number) => {
      const [a, b, c, d] = [before[key], from[key], to[key], after[key]];
      return b + (t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))) / 2;
    };
    return Array.from({ length: steps }, (_, step) => {
      const t = step / steps;
      return { x: between('x', t), y: between('y', t), r: Math.max(0, between('r', t)) };
    });
  });
  return limb(...smooth, joints[joints.length - 1]);
}

/** The runs of pixels from `left` to `right` that `inside` says yes to. */
function runs(left: number, right: number, inside: (x: number) => boolean) {
  const spans: Span[] = [];
  for (let x = left; x <= right; x++) {
    if (!inside(x)) continue;
    const last = spans[spans.length - 1];
    if (last && last[1] === x - 1) last[1] = x;
    else spans.push([x, x]);
  }
  return spans;
}

const rowOf = (shape: Shape, y: number) => (y < shape.top || y > shape.bottom ? [] : shape.row(y));
const covers = (spans: Span[], x: number) => spans.some(([from, to]) => x >= from && x <= to);

/** Several shapes as one, so that a body and its neck share their shading and their outline. */
export function joined(...shapes: Shape[]): Shape {
  const solid = shapes.filter((shape) => shape.facing);
  return {
    top: Math.min(...shapes.map((shape) => shape.top)),
    bottom: Math.max(...shapes.map((shape) => shape.bottom)),
    row(y) {
      const spans: Span[] = [];
      for (const [from, to] of shapes.flatMap((shape) => rowOf(shape, y)).sort((a, b) => a[0] - b[0])) {
        const last = spans[spans.length - 1];
        if (last && from <= last[1] + 1) last[1] = Math.max(last[1], to);
        else spans.push([from, to]);
      }
      return spans;
    },
    // Whichever shape the pixel is deepest inside.
    facing: solid.length
      ? (x, y) =>
          solid.map((shape) => shape.facing!(x, y)).reduce((best, at) => (squared(at) < squared(best) ? at : best))
      : undefined,
  };
}

/** Only the part of `shape` that is inside `other`, to keep a belly or a stripe within its body. */
export function overlap(shape: Shape, other: Shape): Shape {
  return {
    ...shape,
    top: Math.max(shape.top, other.top),
    bottom: Math.min(shape.bottom, other.bottom),
    row: (y) =>
      shape
        .row(y)
        .flatMap(([a, b]) => other.row(y).map(([c, d]): Span => [Math.max(a, c), Math.min(b, d)]))
        .filter(([from, to]) => from <= to)
        .sort((a, b) => a[0] - b[0]),
  };
}

/** The pixels just outside a shape, or with `inside`, the ones just within its edge. Corners are left open. */
export function outline(shape: Shape, { inside = false }: { inside?: boolean } = {}): Shape {
  const grow = inside ? 0 : 1;
  return {
    top: shape.top - grow,
    bottom: shape.bottom + grow,
    row(y) {
      const [above, here, below] = [y - 1, y, y + 1].map((at) => rowOf(shape, at));
      const all = [...above, ...here, ...below];
      if (!all.length) return [];
      const left = Math.min(...all.map(([from]) => from)) - grow;
      const right = Math.max(...all.map(([, to]) => to)) + grow;
      return runs(left, right, (x) => {
        if (covers(here, x) !== inside) return false;
        const around = [covers(here, x - 1), covers(here, x + 1), covers(above, x), covers(below, x)];
        return inside ? around.includes(false) : around.includes(true);
      });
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
  return shadeSolid(ellipse(cx, cy, rx, ry), colors, light);
}

/**
 * Shading for a rounded shape, lit like `shadeRound`: an `ellipse`, a `limb`, a `curl`, or several of them `joined`.
 * Shapes with straight edges are flat, so they get one color all over.
 */
export function shadeSolid(shape: Shape, colors: string[], light: Point = { x: -1, y: -1 }): Shade {
  const length = Math.hypot(light.x, light.y, 1);
  const [lx, ly, lz] = [light.x / length, light.y / length, 1 / length];
  return (x, y) => {
    const { x: nx, y: ny } = shape.facing?.(x, y) ?? { x: 0, y: 0 };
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
