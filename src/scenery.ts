// Places to put things: skies, land, cities, trees and water. All of it scrolls, for layers that move at different
// speeds, and is worked out from numbers alone, so a hill looks the same whenever it comes back.
import { HEIGHT, noise, rect, WIDTH, type Ctx } from './animation.ts';
import { bake, type Baked } from './bake.ts';
import { gradient, mix } from './light.ts';
import { wrap } from './motion.ts';
import type { Range } from './particles.ts';
import { ellipse, fill, joined, overlap, shadeSolid, type Shape, type Span } from './shapes.ts';

const between = (range: Range, p: number) => (typeof range === 'number' ? range : range[0] + (range[1] - range[0]) * p);
const chance = (seed: number, i: number, use: number) => noise(i + use * 1000.37 + seed * 77.7);

// ---------- Land ----------

/** Land seen from the side, to paint with `fill`. */
export type Land = Shape & {
  /** The y of its top at x, to stand things on. */
  at: (x: number) => number;
  /** The top of it, about this many pixels deep with a ragged edge, for snow or grass. */
  crest: (depth: number) => Shape;
};
export type LandOptions = {
  /** The lowest its top gets. */
  y: number;
  /** How far it rises above that. */
  height: number;
  /** How far it has moved to the left, in pixels: `t * 10`. Give nearer land a faster one. */
  scroll?: number;
  /** Where it starts and how wide it is. The whole of a screen of the default size if left out. */
  x?: number;
  width?: number;
  /** The y it's filled down to. */
  bottom?: number;
  /** Any number. Another one gives another shape. */
  seed?: number;
};

/** The runs of pixels from `left` to `right` that `inside` says yes to. */
function runs(left: number, right: number, inside: (x: number) => boolean) {
  const spans: Span[] = [];
  for (let x = left; x <= right; x++) {
    if (!inside(x)) continue;
    const from = x;
    while (x < right && inside(x + 1)) x++;
    spans.push([from, x]);
  }
  return spans;
}

/** Land from the y of its top at each place along the ground, counted from where it was before scrolling. */
function land(top: (place: number) => number, { scroll = 0, x = 0, width = WIDTH, bottom = HEIGHT }: LandOptions) {
  const moved = Math.round(scroll); // whole pixels, so its outline doesn't shimmer
  const left = Math.round(x);
  const right = left + Math.round(width) - 1;
  const at = (at: number) => top(Math.round(at) + moved);
  const tops = Array.from({ length: Math.max(0, right - left + 1) }, (_, i) => at(left + i));
  const highest = Math.min(...tops);
  const lowest = Math.max(...tops);
  const down = Math.round(bottom) - 1;
  const crest = (depth: number): Shape => {
    const depths = tops.map((_, i) =>
      Math.max(1, Math.round(depth * (0.5 + noise(Math.floor((left + i + moved) / 2) + 0.5)))),
    );
    return {
      top: highest,
      bottom: Math.min(down, lowest + Math.ceil(depth * 1.5)),
      row: (y) => runs(left, right, (px) => y >= tops[px - left] && y < tops[px - left] + depths[px - left]),
    };
  };
  const row = (y: number): Span[] =>
    y >= lowest && tops.length ? [[left, right]] : runs(left, right, (px) => y >= tops[px - left]);
  return { top: highest, bottom: down, row, at, crest, left, right, moved };
}

/** Rolling hills. `length` is about how far apart they are, 60 pixels if left out. */
export function hills({ length = 60, ...options }: LandOptions & { length?: number }): Land {
  const { y, height, seed = 0 } = options;
  const wave = (n: number, use: number) => {
    const i = Math.floor(n);
    const p = n - i;
    const a = chance(seed, i, use);
    return a + (chance(seed, i + 1, use) - a) * p * p * (3 - 2 * p);
  };
  return land(
    (n) => Math.round(y - height * (wave((n / length) * 2, 1) * 0.8 + wave((n / length) * 5, 2) * 0.2)),
    options,
  );
}

/** Mountains, with a peak about every `length` pixels, 70 if left out. `shade` is the side of each that's in shadow. */
export function mountains({ length = 70, ...options }: LandOptions & { length?: number }): Land & { shade: Shape } {
  const { y, height, seed = 0 } = options;
  /** Peaks and valleys take turns, half a `length` apart, each moved a little. */
  const corner = (i: number) => ({
    at: (i + (chance(seed, i, 1) - 0.5) * 0.6) * (length / 2),
    up: i & 1 ? chance(seed, i, 2) * 0.35 : 0.6 + chance(seed, i, 2) * 0.4,
  });
  const slope = (n: number) => {
    let i = Math.floor(n / (length / 2)) - 1;
    while (corner(i + 1).at <= n) i++;
    const [a, b] = [corner(i), corner(i + 1)];
    return { up: a.up + ((b.up - a.up) * (n - a.at)) / (b.at - a.at), falling: !(i & 1) };
  };
  const rough = (n: number) => (chance(seed, Math.floor(n / 3), 3) - 0.5) * 0.06;
  const made = land((n) => Math.round(y - height * (slope(n).up + rough(n))), options);
  const { left, right, moved } = made;
  const falling = Array.from({ length: Math.max(0, right - left + 9) }, (_, i) => slope(left + moved + i - 4).falling);
  return {
    ...made,
    shade: overlap(
      // The line down from each peak wanders a little.
      {
        ...made,
        row: (row) => {
          const wander = Math.round((noise(Math.floor(row / 3) + seed) - 0.5) * 6);
          return runs(left, right, (px) => falling[px - left + 4 + wander]);
        },
      },
      made,
    ),
  };
}

export type SkylineOptions = Omit<LandOptions, 'height'> & {
  /** How tall the buildings are, above `y`. */
  height: Range;
  /** About how wide each one is, 22 pixels if left out. */
  length?: number;
};

/** A row of buildings. `windows(0.4)` is the windows with their lights on, 4 in 10 of them. */
export function skyline({ length = 22, ...options }: SkylineOptions): Land & { windows: (lit: number) => Shape } {
  const { y, height, seed = 0 } = options;
  const start = (i: number) => Math.round((i + chance(seed, i, 1) * 0.5) * length);
  const building = (n: number) => {
    let i = Math.floor(n / length) - 1;
    while (start(i + 1) <= n) i++;
    return { i, from: start(i), to: start(i + 1) - 1, top: Math.round(y - between(height, chance(seed, i, 2))) };
  };
  const made = land(
    (n) => {
      const { i, from, to, top } = building(n);
      // Some have a mast, or a smaller floor on top.
      const middle = Math.round((from + to) / 2);
      const kind = chance(seed, i, 3);
      if (kind > 0.8 && n === middle) return top - 6;
      if (kind < 0.35 && n > from + 2 && n < to - 2) return top - 3;
      return top;
    },
    { ...options, height: 0 },
  );
  const { left, right, moved } = made;
  const homes = Array.from({ length: Math.max(0, right - left + 1) }, (_, i) => building(left + i + moved));
  return {
    ...made,
    windows: (lit) => ({
      top: made.top,
      bottom: made.bottom,
      row: (row) =>
        runs(left, right, (px) => {
          const { i, from, to, top } = homes[px - left];
          const [across, down] = [px + moved - from - 2, row - top - 3];
          if (across < 0 || px + moved > to - 2 || across % 3 || down < 0 || down % 4 > 1) return false;
          return chance(seed, i * 31 + across + Math.floor(down / 4) * 7.3, 4) < lit;
        }),
    }),
  };
}

export type ScatterOptions = {
  /** About how far apart they are, in pixels. */
  every: number;
  /** How many of them there are, from 0 to 1. The rest are gaps. 1 if left out. */
  amount?: number;
  /** The same as the land they stand on. */
  scroll?: number;
  x?: number;
  width?: number;
  /** How far past the edges to keep going, so wide things don't pop in. 40 if left out. */
  margin?: number;
  seed?: number;
};

/**
 * Calls `draw` with the x of each thing along a layer, such as trees, that scrolls with it. `index` is always the
 * same for the same one, so use it with `noise` to make each different.
 */
export function scatter(options: ScatterOptions, draw: (x: number, index: number) => void) {
  const { every, amount = 1, scroll = 0, x = 0, width = WIDTH, margin = 40, seed = 0 } = options;
  if (!(every > 0)) throw new Error(`Things can't be ${every} pixels apart`);
  const moved = Math.round(scroll);
  const last = Math.ceil((x + width + margin + moved) / every);
  for (let index = Math.floor((x - margin + moved) / every) - 1; index <= last; index++) {
    if (chance(seed, index, 2) >= amount) continue;
    const at = Math.round((index + chance(seed, index, 1) * 0.7) * every) - moved;
    if (at >= x - margin && at < x + width + margin) draw(at, index);
  }
}

// ---------- Sky ----------

export type StarsOptions = {
  /** From the faint ones to the bright ones. */
  colors?: string[];
  count?: number;
  /** How many of them twinkle, from 0 to 1. 0.3 if left out. */
  twinkle?: number;
  /** How far the bright ones have moved to the left, in pixels. The faint ones move less. */
  scroll?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  seed?: number;
};

/** A sky full of stars. They keep still unless you scroll them, and some twinkle. */
export function stars(ctx: Ctx, options: StarsOptions, t: number) {
  const { colors = ['#4a5488', '#8f9cd8', '#ffffff'], count = 90, twinkle = 0.3, scroll = 0, seed = 0 } = options;
  const { x = 0, y = 0, width = WIDTH, height = HEIGHT } = options;
  for (let i = 0; i < count; i++) {
    const bright = (i / count) ** 1.5; // more faint ones than bright ones
    let color = Math.min(colors.length - 1, Math.floor(bright * colors.length));
    if (chance(seed, i, 3) < twinkle && Math.sin(t * (1 + chance(seed, i, 4) * 2) + i) > 0.6)
      color += color < colors.length - 1 ? 1 : -1;
    const at = wrap(chance(seed, i, 1) * width - scroll * (0.2 + 0.8 * bright), width);
    rect(ctx, colors[Math.max(0, color)], x + Math.floor(at), y + Math.floor(chance(seed, i, 2) * height), 1, 1);
  }
}

/** Pictures already drawn, because clouds and trees are the same in every frame. */
const kept = new Map<string, Baked>();
function keep(key: unknown[], draw: (ctx: Ctx) => void) {
  const name = JSON.stringify(key);
  let picture = kept.get(name);
  if (!picture) {
    if (kept.size >= 500) kept.clear();
    kept.set(name, (picture = bake(draw)));
  }
  return picture;
}

/** One cloud, with the middle of its flat bottom at x, y. Shade it with `shadeSolid`. */
export function cloud(x: number, y: number, width: number, seed = 0): Shape {
  const puffs = Math.max(3, Math.round(width / 9));
  const round = Array.from({ length: puffs }, (_, i) => {
    const along = (i + 0.5) / puffs;
    // Bigger in the middle, with none sticking out past the ends.
    const r = Math.max(1, (width / puffs) * (0.45 + Math.sin(along * Math.PI) * (0.35 + chance(seed, i, 1) * 0.5)));
    const lift = Math.sin(along * Math.PI) * width * 0.1 * chance(seed, i, 2);
    const reach = Math.max(0, width / 2 - r);
    return ellipse(x + Math.min(reach, Math.max(-reach, (along - 0.5) * width)), y - r * 0.6 - lift, r, r * 0.85);
  });
  const base = ellipse(x, y - 1, width / 2 - 1, Math.max(1, width * 0.05));
  const sky: Shape = { top: -Infinity, bottom: Math.round(y) - 1, row: () => [[-Infinity, Infinity]] };
  return overlap(joined(base, ...round), sky);
}

export type CloudsOptions = {
  /** From the shadow underneath to the lightest. */
  colors?: string[];
  count?: number;
  /** How wide they are: the far ones, then the near ones. */
  size?: Range;
  /** How fast they drift to the right, in pixels a second: the far ones, then the near ones. Below 0, to the left. */
  speed?: Range;
  /** The highest and the lowest their bottoms can be. */
  y?: Range;
  width?: number;
  seed?: number;
};

/** Clouds drifting across the sky, small ones behind and big ones in front. */
export function clouds(ctx: Ctx, options: CloudsOptions, t: number) {
  const { colors = ['#a8bcdc', '#d4e0f4', '#ffffff'], count = 5, size = [22, 54], speed = [2, 6] } = options;
  const { y = [44, 74], width = WIDTH, seed = 0 } = options;
  for (let i = 0; i < count; i++) {
    const near = count > 1 ? i / (count - 1) : 1;
    const wide = Math.round(between(size, near));
    const picture = keep(['cloud', colors, wide, seed, i], (inner) => {
      const shape = cloud(0, 0, wide, seed + i * 7);
      fill(inner, shadeSolid(shape, colors, { x: -0.5, y: -1.2 }), shape);
    });
    // Spread out evenly to start with, give or take, so they don't bunch up.
    const start = ((i * 0.618 + chance(seed, i, 5) * 0.2) % 1) * (width + wide);
    const at = wrap(start + between(speed, near) * t, width + wide) - wide / 2;
    picture.draw(ctx, at, between(y, chance(seed, i, 6)));
  }
}

// ---------- Trees ----------

export type TreeColors = {
  trunk: string;
  /** From the darkest to the lightest. */
  leaves: string[];
  /** The color of the snow on it, if there is any. */
  snow?: string;
};

/** A pine or a fir, `height` pixels tall, with the middle of its foot at x, y. */
export function pine(ctx: Ctx, { trunk, leaves, snow }: TreeColors, x: number, y: number, height: number) {
  const tall = Math.round(height);
  const picture = keep(['pine', trunk, leaves, snow, tall], (inner) => {
    const foot = Math.max(1, Math.round(tall * 0.12));
    const thick = tall > 24 ? 1 : 0;
    rect(inner, trunk, -thick, -foot - 1, thick * 2 + 1, foot + 1);
    const rows = tall - foot;
    const tiers = Math.max(2, Math.round(rows / 7));
    for (let row = 0; row < rows; row++) {
      const tier = Math.floor((row / rows) * tiers);
      const down = (row / rows) * tiers - tier; // how far down its branches
      const half = Math.round(tall * 0.27 * ((tier + 1) / tiers) * (0.25 + down * 0.75));
      for (let px = -half; px <= half; px++) {
        const bright = 1 - (px + half) / (half * 2 + 1);
        const icy = snow && down < 0.45 && px <= half * 0.4 - down * 3;
        const color = icy ? snow : leaves[Math.floor(bright * leaves.length)];
        rect(inner, color ?? leaves[0], px, row - tall, 1, 1);
      }
    }
  });
  picture.draw(ctx, x, y);
}

/** A round, leafy tree, `height` pixels tall, with the middle of its foot at x, y. Each `seed` is another tree. */
export function tree(ctx: Ctx, { trunk, leaves, snow }: TreeColors, x: number, y: number, height: number, seed = 0) {
  const tall = Math.round(height);
  const picture = keep(['tree', trunk, leaves, snow, tall, seed], (inner) => {
    const thick = Math.max(1, Math.round(tall * 0.09));
    const stem = Math.round(tall * 0.5);
    rect(inner, trunk, -Math.floor(thick / 2), -stem, thick, stem);
    const r = tall * 0.21;
    const crown = joined(
      ellipse(0, -tall + r * 1.25, r * 1.2, r * 1.2),
      ...[0, 1, 2, 3].map((i) => {
        const side = i % 2 ? 1 : -1;
        const out = r * (0.7 + chance(seed, i, 1) * 0.5) * (i < 2 ? 1 : 0.6);
        return ellipse(side * out, -tall * (i < 2 ? 0.5 : 0.66) - chance(seed, i, 2) * r * 0.5, r, r * 0.9);
      }),
    );
    fill(inner, shadeSolid(crown, leaves, { x: -0.8, y: -1 }), crown);
    if (snow) fill(inner, snow, { ...crown, bottom: Math.round(crown.top + r * 0.8) });
  });
  picture.draw(ctx, x, y);
}

// ---------- Water ----------

/** Draws upside down below `surface`, a row at a time, each moved sideways by the waves. */
class Reflection implements Ctx {
  fillStyle: Ctx['fillStyle'] = '#000000';
  private at = { x: 0, y: 0, scaleX: 1, scaleY: 1 };
  private saved: [Ctx['fillStyle'], Reflection['at']][] = [];
  private ctx: Ctx;
  private box: { left: number; right: number; surface: number; depth: number };
  private shift: number[];
  private tint: (color: string, down: number) => string;

  constructor(ctx: Ctx, box: Reflection['box'], shift: number[], tint: Reflection['tint']) {
    this.ctx = ctx;
    this.box = box;
    this.shift = shift;
    this.tint = tint;
  }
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
    const { left, right, surface, depth } = this.box;
    const { at } = this;
    const [x1, y1] = [Math.round(at.x + x * at.scaleX), Math.round(at.y + y * at.scaleY)];
    const [x2, y2] = [x1 + Math.round(w * at.scaleX), y1 + Math.round(h * at.scaleY)];
    const [from, to] = [Math.min(x1, x2), Math.max(x1, x2)];
    const last = Math.min(depth, surface - Math.min(y1, y2));
    for (let down = Math.max(0, surface - Math.max(y1, y2)); down < last; down++) {
      // Things that reach the sides still do, however far the waves move them.
      const start = from <= left ? left : Math.max(left, from + this.shift[down]);
      const end = to >= right ? right : Math.min(right, to + this.shift[down]);
      if (start >= end) continue;
      this.ctx.fillStyle = this.tint(String(this.fillStyle), down);
      this.ctx.fillRect(start, surface + down, end - start, 1);
    }
  }
}

export type WaterOptions = {
  /** Its surface. */
  y: number;
  /** Down to the bottom of a screen of the default size if left out. */
  height?: number;
  x?: number;
  width?: number;
  /** From the far side to the near side. */
  colors: string[];
  /** The color of the light on the waves, and how many there are at most. */
  glint?: string;
  count?: number;
  /** Draws what's above the water again, to show in it: the same function that draws your sky and land. */
  reflect?: (ctx: Ctx) => void;
  /** How clear the reflection is, from 0 to 1. 0.5 if left out. */
  clear?: number;
  /** How rough it is. 0 is a mirror, and 1 if left out. */
  waves?: number;
  seed?: number;
};

/** A lake or the sea, with moving light on it. It can reflect what's above it, which needs `#rrggbb` colors. */
export function water(ctx: Ctx, options: WaterOptions, t: number) {
  const { colors, glint, count = 40, reflect, clear = 0.5, waves = 1, seed = 0 } = options;
  const [surface, left, width] = [
    Math.round(options.y),
    Math.round(options.x ?? 0),
    Math.round(options.width ?? WIDTH),
  ];
  const depth = Math.round(options.height ?? HEIGHT - surface);
  if (depth <= 0) return;
  gradient(ctx, colors, left, surface, width, depth);
  if (reflect) {
    const shift = Array.from({ length: depth }, (_, down) =>
      Math.round(Math.sin(down * 0.9 - t * 2.4) * Math.min(3, 0.6 + down * 0.05) * waves),
    );
    const bands = colors.map(() => new Map<string, string>());
    const band = Array.from({ length: depth }, (_, down) => Math.floor((down / depth) * colors.length));
    const tint = (color: string, down: number) => {
      const mixed = bands[band[down]];
      let made = mixed.get(color);
      if (!made) mixed.set(color, (made = mix(colors[band[down]], color, clear)));
      return made;
    };
    ctx.save();
    reflect(new Reflection(ctx, { left, right: left + width, surface, depth }, shift, tint));
    ctx.restore();
  }
  if (!glint) return;
  for (let i = 0; i < count; i++) {
    // Each comes and goes in its own time, longest in the middle. They're smaller and closer together far away.
    const strength = Math.sin(t * (0.8 + chance(seed, i, 1)) + chance(seed, i, 2) * 7);
    if (strength < 0.2) continue;
    const near = chance(seed, i, 3) ** 1.4;
    const long = Math.max(1, Math.round((2 + near * 12) * strength));
    const middle = left + wrap(chance(seed, i, 4) * width + t * (1 + near * 3) * waves, width);
    const from = Math.max(left, Math.round(middle - long / 2));
    const to = Math.min(left + width, Math.round(middle - long / 2) + long);
    if (from < to) rect(ctx, glint, from, surface + Math.floor(near * depth), to - from, 1);
  }
}
