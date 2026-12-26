import { sceneAt, type Animation } from './animation.ts';
import { PixelCanvas } from './canvas.ts';
import { drawFrame } from './frame.ts';

/** Moments checked each second. Not a round number, so that a steady strobe can't hide between them. */
const CHECKS = 29;
/** Looks at one pixel in every so many, across and down. */
const APART = 8;
/** A flash needs this much of the screen to change at once, */
const AREA = 0.25;
/** by this much of the brightness of white, */
const CHANGE = 0.1;
/** and to or from something darker than this. */
const DARK = 0.8;
/** More flashes than this in one second can cause seizures. */
const MOST = 3;

/** How bright each value of a color channel is on a screen, from 0 to 1. */
const light = Array.from({ length: 256 }, (_, n) => {
  const c = n / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/**
 * The scenes that flash more than three times in a second, and where each first does, by the general flash limit of
 * WCAG 2.3.1. It's a warning, not a medical test: it doesn't check for flashes of deep red, which have a limit of
 * their own.
 */
export function findFlashes(animation: Animation) {
  const { width, height, duration } = animation;
  const across = Math.ceil(width / APART);
  const points = across * Math.ceil(height / APART);
  /** For each point, how bright it last was at its brightest or darkest, and which way it has gone since. */
  const extreme = new Float32Array(points);
  const way = new Int8Array(points);
  let turns: { time: number; way: number }[] = [];
  const found = new Map<number, number>();
  for (let step = 0; step <= duration * CHECKS; step++) {
    const time = Math.min(duration, step / CHECKS);
    const canvas = new PixelCanvas(width, height);
    drawFrame(canvas, animation, time);
    const turned = { up: 0, down: 0 };
    for (let i = 0; i < points; i++) {
      const at = (Math.floor(i / across) * APART * width + (i % across) * APART) * 3;
      const [r, g, b] = [canvas['pixels'][at], canvas['pixels'][at + 1], canvas['pixels'][at + 2]];
      const now = 0.2126 * light[r] + 0.7152 * light[g] + 0.0722 * light[b];
      const change = now - extreme[i];
      // Still going the same way, so this is the new brightest or darkest.
      if (!step || change * way[i] > 0) extreme[i] = now;
      else if (Math.abs(change) >= CHANGE && Math.min(now, extreme[i]) < DARK) {
        way[i] = Math.sign(change);
        extreme[i] = now;
        if (change > 0) turned.up++;
        else turned.down++;
      }
    }
    for (const [count, direction] of [
      [turned.up, 1],
      [turned.down, -1],
    ])
      if (count >= points * AREA && turns.at(-1)?.way !== direction) turns.push({ time, way: direction });
    // A flash is a change and then the change back.
    turns = turns.filter((turn) => turn.time > time - 1);
    const { index } = sceneAt(animation, time);
    if (turns.length > MOST * 2 && !found.has(index)) found.set(index, turns[0].time);
  }
  return [...found].map(([index, time]) => ({ index, time }));
}
