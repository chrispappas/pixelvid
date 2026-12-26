/// <reference types="node" />
import { rect, sceneAt, type Animation } from './animation.ts';
import { PixelCanvas } from './canvas.ts';
import { findFlashes } from './flashes.ts';
import { drawFrame, transitionsAt } from './frame.ts';
import { textAt } from './playback.ts';
import { soundEvents } from './soundtrack.ts';

export type PreviewOptions = {
  /** The moments to draw, in seconds. 12 spread over the whole video if left out. */
  times?: number[];
  columns?: number;
  /** How wide each pixel of the art is in the picture. A whole number. */
  scale?: number;
};

const GAP = 4;

/** Complains about enlarging or moving by part of a pixel, which a browser would blur. */
class StrictCanvas extends PixelCanvas {
  problems = new Set<string>();
  override scale(x: number, y: number) {
    if (!Number.isInteger(x) || !Number.isInteger(y)) this.problems.add(`scale(${x}, ${y}) isn't by whole numbers`);
    super.scale(x, y);
  }
  override translate(x: number, y: number) {
    if (!Number.isInteger(x) || !Number.isInteger(y))
      this.problems.add("translate isn't by whole pixels, so round first");
    super.translate(x, y);
  }
}

function outline(canvas: PixelCanvas, color: string, x: number, y: number, w: number, h: number) {
  rect(canvas, color, x, y, w, 1);
  rect(canvas, color, x, y + h - 1, w, 1);
  rect(canvas, color, x, y, 1, h);
  rect(canvas, color, x + w - 1, y, 1, h);
}

/**
 * Draws moments of a video side by side in one PNG, for checking it without a browser, and lists likely mistakes.
 * Text shows as outlines of about the right size. It throws if a tune or a color can't be read.
 */
export function preview(animation: Animation, { times, columns = 3, scale = 2 }: PreviewOptions = {}) {
  const { width, height, duration, scenes, captionHeight } = animation;
  const problems = new Set<string>();
  const at = (time: number) => {
    const { index, t } = sceneAt(animation, time);
    return `Scene ${index + 1} at ${Number(t.toFixed(2))}s`;
  };
  soundEvents(animation);
  if (animation.thumbnail < 0 || animation.thumbnail > duration)
    problems.add(`The thumbnail is at ${animation.thumbnail}s, but the video lasts ${duration}s`);
  let begins = 0;
  scenes.forEach(({ seconds, caption = '', sounds = [] }, i) => {
    const { start, end } = transitionsAt(animation, begins);
    begins += seconds;
    if (start.after + end.before > seconds) problems.add(`Scene ${i + 1}: it's shorter than its transitions`);
    const lines = caption.split('\n');
    if (caption && 8 + lines.length * 13 > captionHeight)
      problems.add(`Scene ${i + 1}: the caption has too many lines for its bar`);
    for (const line of lines)
      if (line.length * 6 > width) problems.add(`Scene ${i + 1}: "${line}" is too wide for the screen`);
    if (start.after + caption.length / 32 > seconds) problems.add(`Scene ${i + 1}: the caption doesn't finish typing`);
    for (const cue of sounds)
      if (cue.at < 0 || cue.at >= seconds)
        problems.add(`Scene ${i + 1}: a sound is at ${cue.at}s, but the scene lasts ${seconds}s`);
  });

  const frame = (time: number) => {
    const canvas = new StrictCanvas(width, height);
    drawFrame(canvas, animation, time);
    for (const problem of canvas.problems) problems.add(`${at(time)}: ${problem}`);
    return canvas;
  };
  const moments = times ?? Array.from({ length: 12 }, (_, i) => (duration * (i + 0.5)) / 12);
  const frames = moments.map(frame);
  // Backwards, so anything remembered from the frame before shows up.
  for (let i = moments.length - 1; i >= 0; i--) {
    // The pixels themselves, because making a PNG takes far longer than drawing the frame.
    if (!frame(moments[i])['pixels'].equals(frames[i]['pixels']))
      problems.add(`${at(moments[i])}: the same moment drew two different frames`);
  }

  for (const { index, time } of findFlashes(animation))
    problems.add(
      `Scene ${index + 1}: it flashes more than 3 times in a second, from ${time.toFixed(1)}s into the video, which can cause seizures. Make the flashes slower, smaller or fainter`,
    );

  const rows = Math.ceil(moments.length / columns);
  const sheet = new PixelCanvas(columns * (width + GAP) - GAP, rows * (height + GAP) - GAP);
  rect(sheet, '#808080', 0, 0, sheet.width, sheet.height);
  frames.forEach((canvas, i) => {
    const { lines, labels } = textAt(animation, moments[i]);
    for (const { x, y, shown, hidden } of lines) {
      const wide = (shown + hidden).length * 6;
      if (shown) outline(canvas, animation.captionColor, x - wide / 2, y - 7, shown.length * 6, 9);
    }
    for (const { text, x, y, size, color } of labels) {
      const dot = size / 9;
      const [left, top, wide] = [x - text.length * 3 * dot, y - 7 * dot, text.length * 6 * dot];
      if (left < 0 || left + wide > width || top < 0 || y > height)
        problems.add(`${at(moments[i])}: the label "${text}" runs off the screen`);
      outline(canvas, color, left, top, wide, 9 * dot);
    }
    sheet.draw(canvas, 0, 0, width, height, (i % columns) * (width + GAP), Math.floor(i / columns) * (height + GAP), 1);
  });
  return { png: sheet.png(scale), problems: [...problems] };
}
