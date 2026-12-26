// Lots of small things: smoke, sparks, confetti and weather. Nothing is remembered from frame to frame. Where each
// one is comes from its number and the time, so jumping to any moment shows what playing up to it would.
import { HEIGHT, noise, rect, WIDTH, type Ctx } from './animation.ts';
import { wrap } from './motion.ts';
import { circle, fill, type Point } from './shapes.ts';

/** One number for all of them, or the least and the most, to pick from for each. */
export type Range = number | [least: number, most: number];

/** One particle, at the moment it's drawn. */
export type Particle = Point & {
  /** Which one it is, counting from 0. Use it with `noise` to make each one different. */
  index: number;
  /** How much of its life has passed, from 0 to 1. */
  age: number;
  color: string;
  size: number;
};

export type Emitter = {
  /** Each particle goes through these as it ages, or keeps one of them for life if `mixed`. */
  colors: string[];
  mixed?: boolean;
  /** How long each one lasts, in seconds. */
  life: Range;
  /** How many there are. They start all at once, or spread over `over` seconds. */
  count?: number;
  /** Instead of `count`, how many start each second. They keep coming, or stop after `over` seconds. */
  rate?: number;
  over?: number;
  /** Which way they fly off, in degrees: 0 is right, 90 is up, and up if left out. */
  angle?: number;
  /** How far apart they fan out around `angle`, in degrees. 360 is every way. */
  spread?: number;
  /** How fast they start, in pixels a second. */
  speed?: Range;
  /** How quickly they slow down. 0 is not at all, and 5 is almost at once. */
  drag?: number;
  /** Pulls them down, in pixels a second faster each second. Below 0, they rise. */
  gravity?: number;
  /** Blows them sideways, in pixels a second. */
  wind?: number;
  /** How far they flutter to each side, in pixels. */
  sway?: number;
  /** Pixels across: one size, or a list to go through smoothly as they age. From 3 up, they're round. */
  size?: number | number[];
  /** They start anywhere in a box this big around the point, instead of right on it. */
  width?: number;
  height?: number;
  /** The y they land on and stay at. */
  ground?: number;
  /** Any number. Another one gives another pattern. */
  seed?: number;
  /** Draws each one, such as a sprite, instead of a dot. Add `turn: age * 360 + index * 50` for ones that tumble. */
  draw?: (ctx: Ctx, particle: Particle) => void;
};

const between = (range: Range, p: number) => (typeof range === 'number' ? range : range[0] + (range[1] - range[0]) * p);
const pick = (colors: string[], p: number) => colors[Math.min(colors.length - 1, Math.floor(p * colors.length))];

/** The same random numbers every time for particle `i`, a different one for each `use`. */
const chance = (seed: number, i: number, use: number) => noise(i + use * 1000.37 + seed * 77.7);

/** A list of sizes gone through smoothly, `age` of the way along. */
function sizeAt(size: number | number[], age: number) {
  if (typeof size === 'number') return size;
  const along = age * (size.length - 1);
  const i = Math.floor(along);
  return size[i] + ((size[i + 1] ?? size[i]) - size[i]) * (along - i);
}

function dot(ctx: Ctx, { x, y, size, color }: Particle) {
  if (size >= 3) fill(ctx, color, circle(x, y, (size - 1) / 2));
  else if (size >= 0.5) rect(ctx, color, x - (size - 1) / 2, y - (size - 1) / 2, size, size);
}

/**
 * Draws the particles that come out of `from`, `t` seconds after they begin: `emit(ctx, sparks, { x, y }, t - HIT)`.
 * Before 0 there are none, so add a few seconds to `t` for smoke that has been rising for a while. If `from` moves,
 * pass a function that says where it is at any `t`, and it leaves a trail.
 */
export function emit(ctx: Ctx, emitter: Emitter, from: Point | ((t: number) => Point), t: number) {
  const { colors, life, count = 0, rate, mixed = false, angle = 90, spread = 0, speed = 0, drag = 0 } = emitter;
  const { gravity = 0, wind = 0, sway = 0, size = 1, width = 0, height = 0, ground = Infinity, seed = 0 } = emitter;
  const { over = rate ? Infinity : 0, draw = dot } = emitter;
  if (t < 0) return;
  // An endless stream only looks at the ones that can still be there.
  const first = rate ? Math.max(0, Math.floor((t - between(life, 1)) * rate) - 1) : 0;
  const last = rate ? Math.ceil(Math.min(t, over) * rate) : count;
  for (let index = first; index < last; index++) {
    const random = (use: number) => chance(seed, index, use);
    const born = rate ? (index + random(0)) / rate : random(0) * over;
    const lasts = between(life, random(1));
    const seconds = t - born;
    if (seconds < 0 || seconds >= lasts) continue;
    const start = typeof from === 'function' ? from(born) : from;
    const way = ((angle + (random(2) - 0.5) * spread) * Math.PI) / 180;
    const fast = between(speed, random(3));
    const place = (s: number) => {
      // How far a push of 1 has taken it, and a pull of 1, with the air slowing it down.
      const pushed = drag ? (1 - Math.exp(-drag * s)) / drag : s;
      const pulled = drag ? (s - pushed) / drag : (s * s) / 2;
      const flutter = Math.sin(s * 4 + random(4) * 7) * sway * Math.min(1, s * 2);
      return {
        x: start.x + (random(5) - 0.5) * width + Math.cos(way) * fast * pushed + wind * s + flutter,
        y: start.y + (random(6) - 0.5) * height - Math.sin(way) * fast * pushed + gravity * pulled,
      };
    };
    let at = place(seconds);
    if (at.y > ground) {
      // Find when it landed, and leave it there. Looking through its whole life gives the same answer every frame.
      let [before, after] = [0, lasts];
      for (let i = 0; i < 16; i++) {
        const middle = (before + after) / 2;
        if (place(middle).y > ground) after = middle;
        else before = middle;
      }
      at = { x: place(before).x, y: ground };
    }
    const age = seconds / lasts;
    draw(ctx, { ...at, index, age, color: pick(colors, mixed ? random(7) : age), size: sizeAt(size, age) });
  }
}

export type Weather = {
  /** From the far ones to the near ones. */
  colors: string[];
  /** How many there are in the box. */
  count: number;
  /** Pixels a second: the far ones, then the near ones. Below 0, they go up, like bubbles or embers. */
  speed: Range;
  /** Blows them sideways, in pixels a second. The far ones move less. */
  wind?: number;
  /** How far they flutter to each side, in pixels. */
  sway?: number;
  /** Pixels across: the far ones, then the near ones. */
  size?: Range;
  /** Draws the ones 3 pixels across and up as rings, for bubbles. */
  hollow?: boolean;
  /** How many pixels long they are, for rain. */
  length?: Range;
  /** The box they fall in. The whole of a screen of the default size if left out. */
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  /** Any number. Another one gives another pattern. */
  seed?: number;
};

/** Draws weather that is already falling at 0 and never stops: `fall(ctx, { ...snow, wind: 20 }, t)`. */
export function fall(ctx: Ctx, weather: Weather, t: number) {
  const { colors, count, speed, wind = 0, sway = 0, size = 1, hollow, length, seed = 0 } = weather;
  const { x: left = 0, y: top = 0, width = WIDTH, height = HEIGHT } = weather;
  for (let i = 0; i < count; i++) {
    const near = i / count; // so the near ones are drawn last, on top
    const fast = between(speed, near);
    const across = wind * (0.5 + near / 2);
    const wide = Math.max(1, Math.round(between(size, near)));
    const long = length === undefined ? wide : Math.round(between(length, near));
    // Out of sight for as long as it takes to leave the bottom before it's back at the top.
    const y = Math.round(wrap(chance(seed, i, 1) * height + fast * t, height + long) - long);
    const flutter = Math.sin(t * 1.5 + chance(seed, i, 2) * 7) * sway;
    const x = chance(seed, i, 3) * width + across * t + flutter;
    const color = pick(colors, near);
    /** Paints a box this far from the top left of this one, without leaving the area they fall in. */
    const paint = (dx: number, dy: number, w: number, h: number) => {
      const at = Math.floor(wrap(x, width)) + dx;
      const [from, to] = [Math.max(0, y + dy), Math.min(height, y + dy + h)];
      const [start, end] = [Math.max(0, at), Math.min(width, at + w)];
      if (from < to && start < end) rect(ctx, color, left + start, top + from, end - start, to - from);
    };
    if (length !== undefined && across)
      // Slanted ones are drawn a row at a time, each following the wind.
      for (let row = 0; row < long; row++) paint(Math.floor((across / fast) * row), row, wide, 1);
    else if (hollow && length === undefined && wide >= 3) {
      for (const row of [0, wide - 1]) paint(1, row, wide - 2, 1);
      for (const side of [0, wide - 1]) paint(side, 1, 1, wide - 2);
    } else paint(0, 0, wide, long);
  }
}

// ---------- Ready-made ----------
// Plain objects, to use as they are or with changes: `{ ...smoke, wind: 12 }`.

/** Puffs from a chimney or a pipe, that keep coming. */
export const smoke: Emitter = {
  colors: ['#d8d8e0', '#b4b6c4', '#8c90a4', '#6c7088'],
  life: [1.8, 3],
  rate: 6,
  spread: 30,
  speed: [10, 18],
  drag: 0.4,
  sway: 2,
  size: [2, 5, 7, 4, 1],
};
/** Hot bits flying off something struck or welded. */
export const sparks: Emitter = {
  colors: ['#ffffff', '#fff0a0', '#ffc040', '#ff7a30', '#a03020'],
  life: [0.3, 0.8],
  count: 24,
  spread: 160,
  speed: [40, 130],
  drag: 1,
  gravity: 220,
};
/** A cloud kicked up along the ground by a landing or a stop. */
export const dust: Emitter = {
  colors: ['#d8ccb4', '#b8a88c', '#94866e'],
  life: [0.4, 1],
  count: 14,
  spread: 180,
  speed: [10, 45],
  drag: 3,
  gravity: -6,
  size: [2, 5, 3, 1],
};
/** Bits of paper from a party popper. They flutter down, so give them a few seconds. */
export const confetti: Emitter = {
  colors: ['#ff5d5d', '#ffd84d', '#5cc46a', '#4fb3ff', '#c78aff', '#ffffff'],
  mixed: true,
  life: [2.5, 4.5],
  count: 70,
  spread: 70,
  speed: [80, 260],
  drag: 2.2,
  gravity: 80,
  sway: 4,
  size: 2,
};
export const snow: Weather = {
  colors: ['#7f8fc0', '#b4c0e4', '#ffffff'],
  count: 90,
  speed: [10, 28],
  wind: 5,
  sway: 3,
  size: [1, 2],
};
export const rain: Weather = {
  colors: ['#3a5a88', '#5a80b0', '#8ab0d8'],
  count: 110,
  speed: [160, 280],
  wind: -40,
  length: [3, 8],
};
/** Glowing bits rising from a fire that's below the screen. */
export const embers: Weather = {
  colors: ['#7a2a24', '#c8482a', '#ff8a3a', '#ffd070'],
  count: 45,
  speed: [-12, -38],
  wind: 6,
  sway: 5,
  size: [1, 2],
};
/** Bubbles rising through water. */
export const bubbles: Weather = {
  colors: ['#4a90c0', '#80c4e4', '#d8f4ff'],
  count: 35,
  speed: [-10, -30],
  sway: 3,
  size: [1, 6],
  hollow: true,
};
