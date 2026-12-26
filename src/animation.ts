// Scenes, frames and drawing helpers. The screen is tiny and the browser scales it up.
import type { Sound } from './synth.ts';
import { turned, type Grid } from './turn.ts';

/** The size of the screen, unless an animation sets its own. */
export const WIDTH = 256;
export const HEIGHT = 144;

/**
 * The only parts of a canvas that scenes may use. Paths, arcs, rotation and gradients get smoothed edges, and text
 * gets blurry. Only use `scale` with whole numbers (negative ones flip the picture), and `translate` by whole pixels.
 */
export type Ctx = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect' | 'save' | 'restore' | 'translate' | 'scale'>;
export type Scene = {
  seconds: number;
  /** Typed out at the top of the screen. By default there's room for 2 lines of about 40 characters. */
  caption?: string;
  /** Draws one frame. `t` is seconds since the scene began; the same `t` must always draw the same frame. */
  draw: (ctx: Ctx, t: number) => void;
  /** Any other text on the screen at `t`. */
  labels?: (t: number) => Label[];
  sounds?: Cue[];
  /** How this scene takes over from the one before, instead of the animation's `transition`. */
  transition?: Transition;
};
export type Side = 'left' | 'right' | 'top' | 'bottom';
export type Corner = 'topleft' | 'topright' | 'bottomleft' | 'bottomright';
/**
 * How one scene changes to the next. By name:
 * - `cut`: at once, with nothing in between.
 * - `fade`: the last scene fades out to a color, then the next fades in.
 * - `iris`: a circle closes on the last scene, then opens on the next.
 * - `blocks`: the next scene appears from behind blocks of color.
 * - `wipe`: the next scene uncovers itself over the last, from a side or a corner.
 * - `push`: the next scene slides in from a side and pushes the last one out.
 *
 * Or with options. `seconds` is 0.8 for a fade or an iris, half on each side of the change, and 0.4 for the rest,
 * all of it at the start of the next scene. `color` is the animation's `ink` if left out, and `from` is `right`.
 */
export type Transition =
  | 'cut'
  | 'fade'
  | 'iris'
  | 'blocks'
  | 'wipe'
  | 'push'
  | { type: 'cut' }
  | { type: 'fade' | 'iris' | 'blocks'; seconds?: number; color?: string }
  | { type: 'wipe'; seconds?: number; from?: Side | Corner }
  | { type: 'push'; seconds?: number; from?: Side };
/**
 * Centred on x (the middle of the screen if left out), with its baseline at y. `size` defaults to 9.
 * The shadow is the animation's `ink`, so give dark text a light `shadow`.
 */
export type Label = { text: string; y: number; x?: number; size?: number; color?: string; shadow?: string };
/** A sound effect, `at` seconds into its scene. `pitch` 2 is twice as high, `volume` 0.5 is quieter. */
export type Cue = { at: number; sound: Sound; pitch?: number; volume?: number };
/**
 * A chiptune loop. Each part is a list of steps, two to a beat, and repeats when it runs out:
 * a note like C#4, "-" to hold the last note, "." for silence. Drums are k(ick), s(nare) and h(i-hat).
 */
export type Music = { bpm: number; lead: string; bass: string; drums: string; wave?: OscillatorType };
export type AnimationOptions = {
  scenes: Scene[];
  /** The moment, in seconds, that the thumbnail shows. The start if left out. */
  thumbnail?: number;
  music?: Music;
  /** The size of the screen in pixels. 256x144 if left out. */
  width?: number;
  height?: number;
  /** The dark color behind captions, in transitions and in the shadows of labels. */
  ink?: string;
  /** The color of captions, and the height of the bar behind them. */
  captionColor?: string;
  captionHeight?: number;
  /** How every scene but the first takes over from the one before, unless it has its own. `cut` if left out. */
  transition?: Transition;
};
export type Animation = Required<Omit<AnimationOptions, 'music'>> & { music?: Music; duration: number };

export function animation({
  scenes,
  thumbnail = 0,
  music,
  width = WIDTH,
  height = HEIGHT,
  ink = '#14162a',
  captionColor = '#ffffff',
  captionHeight = 34,
  transition = 'cut',
}: AnimationOptions): Animation {
  if (!scenes.length) throw new Error('An animation needs at least one scene');
  for (const chosen of [transition, ...scenes.map((scene) => scene.transition)]) {
    const { type, color = ink } = typeof chosen === 'object' ? { color: undefined, ...chosen } : { type: chosen };
    // The fade adds how see-through it is to the end of the color.
    if (type === 'fade' && !/^#[0-9a-f]{6}$/i.test(color))
      throw new Error(`Fades need colors like #1d2233, not ${color}`);
  }
  const duration = scenes.reduce((sum, scene) => sum + scene.seconds, 0);
  return { scenes, thumbnail, music, width, height, ink, captionColor, captionHeight, transition, duration };
}

export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

/** 0 before `start`, 1 after `start + seconds`, easing out in between. */
export const ease = (t: number, start: number, seconds: number) => 1 - (1 - clamp((t - start) / seconds)) ** 3;

/** Looks random, but is always the same for the same n. Between 0 and 1. */
export const noise = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

export function rect(ctx: Ctx, color: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export type SpriteOptions = {
  /** Each pixel of the art becomes this many pixels across and down. A whole number; 1 if left out. */
  scale?: number;
  /** Mirrors the art left to right, so one sprite can face either way. */
  flip?: boolean;
  /**
   * How far to turn it around the point at x, y, in degrees counterclockwise: 90 points something that faced right
   * up. It's flipped first. Quarter turns are exact, and the rest redraw the art as neatly as its pixels allow.
   */
  turn?: number;
  /** Which point of the sprite goes at x, y: its middle (the default), its top left corner, or the middle of its bottom edge. */
  anchor?: 'center' | 'topleft' | 'feet';
};

/** Art that has been turned, as numbers. The art itself is the key, so that it's only read once. */
const grids = new WeakMap<string[], { grid: Grid; letters: string[] }>();
function readArt(art: string[]) {
  let read = grids.get(art);
  if (!read) {
    const [width, height] = [art[0].length, art.length];
    const letters = ['.'];
    const pixels = new Int32Array(width * height);
    art.forEach((row, y) => {
      for (let x = 0; x < Math.min(width, row.length); x++) {
        let color = letters.indexOf(row[x]);
        if (color < 0) color = letters.push(row[x]) - 1;
        pixels[y * width + x] = color;
      }
    });
    grids.set(art, (read = { grid: { width, height, pixels }, letters }));
  }
  return read;
}

/** Draws pixel art written as text, centred on x, y unless `anchor` says otherwise. "." is empty. */
export function sprite(
  ctx: Ctx,
  art: string[],
  colors: Record<string, string>,
  x: number,
  y: number,
  { scale = 1, flip = false, turn = 0, anchor = 'center' }: SpriteOptions = {},
) {
  const columns = art[0].length;
  const width = columns * scale;
  const height = art.length * scale;
  const left = Math.round(anchor === 'topleft' ? x : x - width / 2);
  const top = Math.round(anchor === 'topleft' ? y : anchor === 'feet' ? y - height : y - height / 2);
  if (turn % 360) {
    const { grid, letters } = readArt(art);
    const around =
      anchor === 'topleft' ? { x: 0, y: 0 } : { x: columns / 2, y: art.length / (anchor === 'feet' ? 1 : 2) };
    turned(grid, turn, around, flip ? columns / 2 : undefined, (color, dx, dy, long) =>
      rect(ctx, colors[letters[color]], left + dx * scale, top + dy * scale, long * scale, scale),
    );
    return;
  }
  art.forEach((row, dy) => {
    // Neighbors of the same color are drawn as one rectangle.
    for (let from = 0, to = 0; from < row.length; from = to) {
      while (to < row.length && row[to] === row[from]) to++;
      if (row[from] === '.') continue;
      const start = flip ? columns - to : from;
      rect(ctx, colors[row[from]], left + start * scale, top + dy * scale, (to - from) * scale, scale);
    }
  });
}

/** Lays sprites over one another by their top left corners, later ones on top. "." lets the ones below show. */
export function stack(...layers: string[][]) {
  const rows = Math.max(...layers.map((art) => art.length));
  const columns = Math.max(...layers.map((art) => Math.max(...art.map((row) => row.length))));
  return Array.from({ length: rows }, (_, y) =>
    Array.from({ length: columns }, (_, x) =>
      layers.reduce((below, art) => {
        const pixel = art[y]?.[x] ?? '.';
        return pixel === '.' ? below : pixel;
      }, '.'),
    ).join(''),
  );
}

/** The scene playing at `time`, and how many seconds into it we are. */
export function sceneAt({ scenes }: Animation, time: number) {
  let start = 0;
  let index = 0;
  while (index < scenes.length - 1 && time >= start + scenes[index].seconds) start += scenes[index++].seconds;
  return { scene: scenes[index], index, t: time - start };
}
