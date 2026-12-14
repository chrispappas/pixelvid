// Runs against the built package, through the same entry points as everyone else.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import {
  animation, clamp, drawFrame, drawThumbnail, ease, every, noise, rect, sceneAt, soundEvents, sprite, WIPE_SECONDS,
  type Animation, type Scene, type Synth,
} from 'pixelvid';
import { PixelCanvas } from 'pixelvid/canvas';
import * as sounds from 'pixelvid/sounds';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PixelPlayer } from 'pixelvid/react';
import rocket from '../example/rocket.ts';

const scene = (seconds: number, extra: Partial<Scene> = {}): Scene => ({ seconds, draw() {}, ...extra });

/** The colors of a canvas, row by row, read back from its PNG. */
function pixels(canvas: PixelCanvas, size = 1) {
  const png = canvas.png(size);
  assert.equal(png.toString('latin1', 1, 4), 'PNG');
  const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)];
  const raw = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
  return Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    const at = y * (1 + width * 3) + 1 + x * 3;
    return `#${raw.toString('hex', at, at + 3)}`;
  }));
}
function frame(video: Animation, time: number) {
  const canvas = new PixelCanvas(video.width, video.height);
  drawFrame(canvas, video, time);
  return canvas.png();
}
/** What a sound asks the synthesizer for. */
function played(sound: (synth: Synth, when: number) => void) {
  const calls: { kind: string; when: number; freq: number; seconds: number }[] = [];
  const log = (kind: string) => (when: number, options: { freq: number; seconds: number }) => calls.push({ kind, when, ...options });
  sound({ tone: log('tone'), hiss: log('hiss') } as unknown as Synth, 0);
  return calls;
}

test('animation adds up its scenes and fills in the defaults', () => {
  const video = animation({ scenes: [scene(2), scene(3)] });
  assert.deepEqual([video.duration, video.width, video.height, video.thumbnail, video.captionHeight], [5, 256, 144, 0, 34]);
  assert.throws(() => animation({ scenes: [] }), /at least one scene/);
});

test('clamp, ease and noise', () => {
  assert.deepEqual([clamp(-1), clamp(0.5), clamp(9), clamp(9, 0, 5)], [0, 0.5, 1, 5]);
  assert.deepEqual([ease(0, 1, 2), ease(1, 1, 2), ease(2, 1, 2), ease(5, 1, 2)], [0, 0, 0.875, 1]);
  for (let i = 0; i < 1000; i++) {
    assert.equal(noise(i), noise(i));
    assert.ok(noise(i) >= 0 && noise(i) < 1);
  }
});

test('sceneAt finds the scene and stays on the last one at the end', () => {
  const video = animation({ scenes: [scene(2), scene(3)] });
  const at = (time: number) => { const { index, t } = sceneAt(video, time); return [index, t]; };
  assert.deepEqual([at(0), at(1.5), at(2), at(4), at(5)], [[0, 0], [0, 1.5], [1, 0], [1, 2], [1, 3]]);
});

test('rect rounds to whole pixels and sprite leaves dots empty', () => {
  const canvas = new PixelCanvas(4, 3);
  rect(canvas, '#ff0000', 0.4, -0.4, 1.2, 1);
  sprite(canvas, ['A.', '.A'], { A: '#00ff00' }, 3, 2);
  assert.deepEqual(pixels(canvas), [
    ['#ff0000', '#000000', '#000000', '#000000'],
    ['#000000', '#000000', '#00ff00', '#000000'],
    ['#000000', '#000000', '#000000', '#00ff00'],
  ]);
});

test('PixelCanvas moves, scales, flips and clips like a real canvas', () => {
  const canvas = new PixelCanvas(4, 2);
  canvas.save();
  canvas.translate(2, 0);
  canvas.scale(2, 2);
  rect(canvas, '#0000ff', 0, 0, 5, 5);
  canvas.restore();
  rect(canvas, '#ffffff', 0, 0, 1, 1);
  assert.deepEqual(pixels(canvas), [['#ffffff', '#000000', '#0000ff', '#0000ff'], ['#000000', '#000000', '#0000ff', '#0000ff']]);
  assert.equal(pixels(canvas, 3).length, 6);
  assert.throws(() => canvas.png(1.5), /whole number/);
  assert.throws(() => rect(canvas, 'red', 0, 0, 1, 1), /#1d2233/);
});

test('the same moment always draws the same frame, in any order', () => {
  const times = [0, 1.9, 4, 4.1, 6.5, 9];
  const forwards = times.map((time) => frame(rocket, time));
  const backwards = times.toReversed().map((time) => frame(rocket, time)).toReversed();
  assert.deepEqual(forwards, backwards);
  assert.notDeepEqual(forwards[1], forwards[4]);
});

test('captions get a bar, thumbnails do not, and the wipe covers any size of screen', () => {
  const draw: Scene['draw'] = (ctx) => rect(ctx, '#ffffff', 0, 0, 40, 25);
  const video = animation({
    width: 40, height: 25, ink: '#112233', captionHeight: 5, thumbnail: 2,
    scenes: [scene(1, { draw, caption: 'Hi' }), scene(2, { draw })],
  });
  const colorsAt = (time: number) => {
    const canvas = new PixelCanvas(40, 25);
    drawFrame(canvas, video, time);
    return pixels(canvas);
  };
  const first = colorsAt(0.5);
  assert.deepEqual([first[4][39], first[5][39]], ['#112233', '#ffffff']);
  assert.deepEqual(new Set(colorsAt(1).flat()), new Set(['#112233']));
  assert.deepEqual(new Set(colorsAt(1 + WIPE_SECONDS).flat()), new Set(['#ffffff']));

  const thumbnail = new PixelCanvas(40, 25);
  drawThumbnail(thumbnail, { ...video, thumbnail: 0.5 });
  assert.deepEqual(new Set(pixels(thumbnail).flat()), new Set(['#ffffff']));
});

test('every repeats a cue until the end time', () => {
  assert.deepEqual(every(0.5, 1, 2.5, { sound: sounds.tick }).map(({ at }) => at), [1, 1.5, 2]);
  assert.deepEqual(every(1, 3, 2, { sound: sounds.tick }), []);
});

test('sound events are in order, with effects offset by their scene', () => {
  const video = animation({
    scenes: [scene(2), scene(2, { sounds: [{ at: 1, sound: sounds.ding, pitch: 2 }, { at: 0.5, sound: sounds.plop }] })],
  });
  assert.deepEqual(soundEvents(video).map(({ at, pitch }) => [at, pitch]), [[2.5, undefined], [3, 2]]);
});

test('music parts hold notes, rest and loop', () => {
  // 60 beats a minute is half a second a step, so 8 steps.
  const tune = (lead: string, drums = '.') => soundEvents(animation({ scenes: [scene(4)], music: { bpm: 60, lead, bass: '.', drums } }));
  const lead = tune('A4 - . A5');
  assert.deepEqual(lead.map(({ at }) => at), [0, 1.5, 2, 3.5]);
  const notes = lead.map(({ sound }) => played(sound)[0]);
  assert.deepEqual(notes.map(({ freq }) => freq), [440, 880, 440, 880]);
  assert.ok(Math.abs(notes[0].seconds - 0.9) < 1e-9 && Math.abs(notes[1].seconds - 0.45) < 1e-9);
  assert.equal(tune('.', 'k h s h').length, 8);
  assert.throws(() => tune('H4'), /Not a note: H4/);
  assert.throws(() => tune('.', 'x'), /Not a drum: x/);
});

test('every ready-made sound makes a sound the synthesizer accepts', () => {
  for (const [name, sound] of Object.entries(sounds)) {
    const calls = played(sound);
    assert.ok(calls.length, name);
    for (const { when, freq, seconds } of calls) assert.ok(when >= 0 && freq > 0 && seconds > 0, name);
  }
});

test('the player shows text as real text, and describes the video', () => {
  // The player is only for browsers, so stand in for the one thing it looks at while rendering.
  Object.assign(globalThis, { document: { fullscreenEnabled: false } });
  const html = renderToStaticMarkup(createElement(PixelPlayer, { animation: rocket, title: 'Moon', audio: {} as AudioContext }));
  assert.match(html, /aria-label="Moon\. A rocket is only a few rectangles\. Next stop, the moon!"/);
  assert.match(html, /<svg class="pixelvid-text" viewBox="0 0 256 144"/);
  assert.match(html, /<tspan fill-opacity="0">A rocket is only<\/tspan>/);
});

test('the core needs nothing else', () => {
  for (const file of ['index', 'animation', 'audio', 'synth', 'soundtrack', 'sounds']) {
    const code = readFileSync(new URL(`../dist/${file}.js`, import.meta.url), 'utf8');
    for (const [, from] of code.matchAll(/from '([^']+)'/g)) assert.match(from, /^\.\//, `${file} imports ${from}`);
  }
});
