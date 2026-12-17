// Scenes, frames and drawing helpers. The screen is tiny and the browser scales it up.
import type { Sound } from './synth.ts';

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
};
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
  /** The dark color behind captions, in the wipe between scenes and in the shadows of labels. */
  ink?: string;
  /** The color of captions, and the height of the bar behind them. */
  captionColor?: string;
  captionHeight?: number;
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
}: AnimationOptions): Animation {
  if (!scenes.length) throw new Error('An animation needs at least one scene');
  const duration = scenes.reduce((sum, scene) => sum + scene.seconds, 0);
  return { scenes, thumbnail, music, width, height, ink, captionColor, captionHeight, duration };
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

/** Draws pixel art written as text, centred on x, y. "." is empty. */
export function sprite(ctx: Ctx, art: string[], colors: Record<string, string>, x: number, y: number) {
  const left = Math.round(x - art[0].length / 2);
  const top = Math.round(y - art.length / 2);
  art.forEach((row, dy) => {
    // Neighbors of the same color are drawn as one rectangle.
    for (let from = 0, to = 0; from < row.length; from = to) {
      while (to < row.length && row[to] === row[from]) to++;
      if (row[from] !== '.') rect(ctx, colors[row[from]], left + from, top + dy, to - from, 1);
    }
  });
}

/** The scene playing at `time`, and how many seconds into it we are. */
export function sceneAt({ scenes }: Animation, time: number) {
  let start = 0;
  let index = 0;
  while (index < scenes.length - 1 && time >= start + scenes[index].seconds) start += scenes[index++].seconds;
  return { scene: scenes[index], index, t: time - start };
}

/** Blocks wipe away for this long at the start of every scene but the first. */
export const WIPE_SECONDS = 0.4;
const BLOCK = 16;

/** The art at the thumbnail's moment, without the caption bar or any text. */
export function drawThumbnail(ctx: Ctx, animation: Animation) {
  const { scene, t } = sceneAt(animation, animation.thumbnail);
  scene.draw(ctx, t);
}

/** Draws everything but the text, which the player puts on top. */
export function drawFrame(ctx: Ctx, animation: Animation, time: number) {
  const { scene, index, t } = sceneAt(animation, time);
  scene.draw(ctx, t);
  const { width, height, ink, captionHeight } = animation;
  if (scene.caption) rect(ctx, ink, 0, 0, width, captionHeight);

  if (index > 0 && t < WIPE_SECONDS) {
    const rows = Math.ceil(height / BLOCK);
    for (let x = 0; x < width / BLOCK; x++)
      for (let y = 0; y < rows; y++) {
        if (noise(x * rows + y) > t / WIPE_SECONDS) rect(ctx, ink, x * BLOCK, y * BLOCK, BLOCK, BLOCK);
      }
  }
}
