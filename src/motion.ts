// Ways to get from one place, or one picture, to the next. Everything is worked out from the time alone.
import { clamp } from './animation.ts';

const bounce = (p: number): number => {
  // Four arcs, each lower and shorter than the one before.
  for (const [until, middle, height] of [
    [1 / 2.75, 0, 0],
    [2 / 2.75, 1.5 / 2.75, 0.75],
    [2.5 / 2.75, 2.25 / 2.75, 0.9375],
  ])
    if (p < until) return 7.5625 * (p - middle) ** 2 + height;
  return 7.5625 * (p - 2.625 / 2.75) ** 2 + 0.984375;
};

/** How something gets from 0 to 1. Each takes how much of the time has passed, from 0 to 1. */
export const easings = {
  /** At one speed. */
  linear: (p: number) => p,
  /** Speeds up from a stand, like something falling. */
  in: (p: number) => p * p,
  /** Slows down to a stop, like something thrown up. */
  out: (p: number) => 1 - (1 - p) ** 2,
  /** Speeds up, then slows down. */
  both: (p: number) => (p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2),
  /** Goes a little too far, then comes back. */
  back: (p: number) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2,
  /** Goes too far and wobbles into place, like a spring. */
  elastic: (p: number) =>
    p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2 ** (-10 * p) * Math.sin(((p * 10 - 0.75) * Math.PI * 2) / 3),
  /** Drops, then bounces lower and lower. */
  bounce,
};
/** An easing's name, or your own: a function from 0 to 1 that gives back 0 at the start and 1 at the end. */
export type Easing = keyof typeof easings | ((p: number) => number);

/** Where to be `at` a time, in any numbers you like, and how to get there from the key before. */
export type Key = { at: number; ease?: Easing };

/**
 * Something that moves from key to key: `follow([{ at: 0, x: 10 }, { at: 2, x: 90, ease: 'both' }], t).x`. It works
 * on every number in the keys, waits at the first before it begins, and stays at the last. The numbers aren't
 * rounded, so round them for `ctx.translate`.
 */
export function follow<K extends Key>(keys: K[], t: number) {
  if (!keys.length) throw new Error('There are no keys to follow');
  let next = 0;
  for (const [i, { at }] of keys.entries()) {
    if (i && at < keys[i - 1].at) throw new Error(`Keys go in order of time, but ${at} is after ${keys[i - 1].at}`);
    if (at <= t) next = i + 1;
  }
  const b = keys[Math.min(next, keys.length - 1)] as K & Record<string, number>;
  const a = keys[Math.max(0, next - 1)] as typeof b;
  const { ease = 'linear' } = b as Key;
  const passed = a === b ? 1 : (t - a.at) / (b.at - a.at);
  const p = a === b ? 1 : (typeof ease === 'string' ? easings[ease] : ease)(passed);
  const place: Record<string, number> = {};
  for (const name in b) if (name !== 'at' && name !== 'ease') place[name] = a[name] + (b[name] - a[name]) * p;
  return place as { [Name in Exclude<keyof K, keyof Key>]: number };
}

/**
 * Which way it is from one point to another, in degrees: 0 is right and 90 is up, like `turn` for sprites. To face the
 * way something moves, pass where it is and where it will be a moment later.
 */
export const heading = (from: { x: number; y: number }, to: { x: number; y: number }) =>
  (Math.atan2(from.y - to.y, to.x - from.x) * 180) / Math.PI;

/** `n` kept from 0 up to `size` by starting over, for things that leave one side and come back on the other. */
export const wrap = (n: number, size: number) => ((n % size) + size) % size;

/** The picture to show at `t`, changing `perSecond` times a second. Without `loop`, it stays on the last one. */
export function frameAt<T>(frames: T[], t: number, perSecond: number, { loop = true }: { loop?: boolean } = {}): T {
  const frame = Math.floor(t * perSecond);
  return frames[loop ? wrap(frame, frames.length) : clamp(frame, 0, frames.length - 1)];
}
