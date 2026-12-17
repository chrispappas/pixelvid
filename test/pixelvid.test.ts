// Runs against the built package, through the same entry points as everyone else.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import {
  animation,
  clamp,
  drawFrame,
  drawThumbnail,
  ease,
  every,
  noise,
  rect,
  sceneAt,
  soundEvents,
  sprite,
  WIPE_SECONDS,
  type Animation,
  type Scene,
  type Synth,
} from 'pixelvid';
import { PixelCanvas } from 'pixelvid/canvas';
import { preview } from 'pixelvid/preview';
import * as sounds from 'pixelvid/sounds';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PixelPlayer as ReactPlayer } from 'pixelvid/react';
import { PixelPlayer as VuePlayer } from 'pixelvid/vue';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Playback, textAt } from '../dist/playback.js';
import rocket from '../example/rocket.ts';

const scene = (seconds: number, extra: Partial<Scene> = {}): Scene => ({ seconds, draw() {}, ...extra });

/** The colors of a canvas, row by row, read back from its PNG. */
function pixels(canvas: PixelCanvas, size = 1) {
  const png = canvas.png(size);
  assert.equal(png.toString('latin1', 1, 4), 'PNG');
  const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)];
  const raw = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const at = y * (1 + width * 3) + 1 + x * 3;
      return `#${raw.toString('hex', at, at + 3)}`;
    }),
  );
}
function frame(video: Animation, time: number) {
  const canvas = new PixelCanvas(video.width, video.height);
  drawFrame(canvas, video, time);
  return canvas.png();
}
/** What a sound asks the synthesizer for. */
function played(sound: (synth: Synth, when: number) => void) {
  const calls: { kind: string; when: number; freq: number; seconds: number }[] = [];
  const log = (kind: string) => (when: number, options: { freq: number; seconds: number }) =>
    calls.push({ kind, when, ...options });
  sound({ tone: log('tone'), hiss: log('hiss') } as unknown as Synth, 0);
  return calls;
}

test('animation adds up its scenes and fills in the defaults', () => {
  const video = animation({ scenes: [scene(2), scene(3)] });
  assert.deepEqual(
    [video.duration, video.width, video.height, video.thumbnail, video.captionHeight],
    [5, 256, 144, 0, 34],
  );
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
  const at = (time: number) => {
    const { index, t } = sceneAt(video, time);
    return [index, t];
  };
  assert.deepEqual(
    [at(0), at(1.5), at(2), at(4), at(5)],
    [
      [0, 0],
      [0, 1.5],
      [1, 0],
      [1, 2],
      [1, 3],
    ],
  );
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
  assert.deepEqual(pixels(canvas), [
    ['#ffffff', '#000000', '#0000ff', '#0000ff'],
    ['#000000', '#000000', '#0000ff', '#0000ff'],
  ]);
  const flipped = new PixelCanvas(4, 1);
  flipped.translate(4, 0);
  flipped.scale(-1, 1);
  rect(flipped, '#ff0000', 0, 0, 1, 1);
  assert.deepEqual(pixels(flipped), [['#000000', '#000000', '#000000', '#ff0000']]);
  assert.equal(pixels(canvas, 3).length, 6);
  assert.throws(() => canvas.png(1.5), /whole number/);
  assert.throws(() => rect(canvas, 'red', 0, 0, 1, 1), /#1d2233/);
});

test('the same moment always draws the same frame, in any order', () => {
  const times = [0, 1.9, 4, 4.1, 6.5, 9];
  const forwards = times.map((time) => frame(rocket, time));
  const backwards = times
    .toReversed()
    .map((time) => frame(rocket, time))
    .toReversed();
  assert.deepEqual(forwards, backwards);
  assert.notDeepEqual(forwards[1], forwards[4]);
});

test('captions get a bar, thumbnails do not, and the wipe covers any size of screen', () => {
  const draw: Scene['draw'] = (ctx) => rect(ctx, '#ffffff', 0, 0, 40, 25);
  const video = animation({
    width: 40,
    height: 25,
    ink: '#112233',
    captionHeight: 5,
    thumbnail: 2,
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
  assert.deepEqual(
    every(0.5, 1, 2.5, { sound: sounds.tick }).map(({ at }) => at),
    [1, 1.5, 2],
  );
  assert.deepEqual(every(1, 3, 2, { sound: sounds.tick }), []);
});

test('sound events are in order, with effects offset by their scene', () => {
  const video = animation({
    scenes: [
      scene(2),
      scene(2, {
        sounds: [
          { at: 1, sound: sounds.ding, pitch: 2 },
          { at: 0.5, sound: sounds.plop },
        ],
      }),
    ],
  });
  assert.deepEqual(
    soundEvents(video).map(({ at, pitch }) => [at, pitch]),
    [
      [2.5, undefined],
      [3, 2],
    ],
  );
});

test('music parts hold notes, rest and loop', () => {
  // 60 beats a minute is half a second a step, so 8 steps.
  const tune = (lead: string, drums = '.') =>
    soundEvents(animation({ scenes: [scene(4)], music: { bpm: 60, lead, bass: '.', drums } }));
  const lead = tune('A4 - . A5');
  assert.deepEqual(
    lead.map(({ at }) => at),
    [0, 1.5, 2, 3.5],
  );
  const notes = lead.map(({ sound }) => played(sound)[0]);
  assert.deepEqual(
    notes.map(({ freq }) => freq),
    [440, 880, 440, 880],
  );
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

test('both players show text as real text, and the same markup', async () => {
  // The players are only for browsers, so stand in for the one thing they look at while rendering.
  Object.assign(globalThis, { document: { fullscreenEnabled: true } });
  const props = { animation: rocket, title: 'Moon', audio: {} as AudioContext, defaultMuted: true };
  const react = renderToStaticMarkup(createElement(ReactPlayer, props));
  const vue = await renderToString(createSSRApp(VuePlayer, props));
  assert.match(react, /aria-label="Moon\. A rocket is only a few rectangles\. Next stop, the moon!"/);
  assert.match(react, /<svg class="pixelvid-text" viewBox="0 0 256 144"/);
  assert.match(react, /<tspan fill-opacity="0">A rocket is only<\/tspan>/);
  // Attributes in any order, without the differences that don't matter to a browser.
  const tidy = (html: string) =>
    html
      .replace(/<!--.*?-->/g, '')
      .replaceAll('/>', `>`)
      .replace(/<\/(path|input)>/g, '')
      .replace(/<(\w+)([^>]*)>/g, (_, tag, rest) => {
        const attributes = [...rest.matchAll(/([\w-]+)(?:="([^"]*)")?/gi)].map(
          ([, name, value = '']) => `${name.toLowerCase()}=${name === 'style' ? value.replace(/[ ;]/g, '') : value}`,
        );
        return `<${[tag, ...attributes.filter((attribute) => attribute !== 'autofocus=').sort()].join(' ')}>`;
      });
  assert.equal(tidy(vue), tidy(react));
});

test('text is typed out in place, and labels wait for the wipe', () => {
  const video = animation({
    scenes: [scene(2, { caption: 'Hello\nyou' }), scene(2, { labels: () => [{ text: 'Hi', y: 50 }] })],
  });
  const typed = (time: number) => textAt(video, time).lines.map(({ shown, hidden }) => [shown, hidden]);
  assert.deepEqual(typed(0), [
    ['', 'Hello'],
    ['', 'you'],
  ]);
  assert.deepEqual(typed(7 / 32), [
    ['Hello', ''],
    ['yo', 'u'],
  ]);
  assert.deepEqual(textAt(video, 2.1).labels, []);
  assert.equal(textAt(video, 2.5).labels[0].text, 'Hi');
});

test('playback runs only while something is subscribed, and can pause, seek and replay', () => {
  let frame: ((now: number) => void) | undefined;
  let now = performance.now();
  Object.assign(globalThis, {
    requestAnimationFrame: (callback: typeof frame) => {
      frame = callback;
      return 1;
    },
    cancelAnimationFrame: () => {
      frame = undefined;
    },
  });
  const pass = (ms: number) => {
    now += ms;
    frame?.(now);
  };
  // Not running, so the soundtrack stays quiet.
  const audio = { currentTime: 0, state: 'suspended', resume() {} } as unknown as AudioContext;
  const playback = new Playback(animation({ scenes: [scene(1)] }), audio, false);
  assert.equal(frame, undefined);

  let ends = 0;
  playback.onEnded = () => ends++;
  let changes = 0;
  const unsubscribe = playback.subscribe(() => changes++);
  now = performance.now();
  pass(50);
  assert.ok(playback.state.time > 0.04 && playback.state.time < 0.06 && changes === 1);
  const before = playback.state.time;
  pass(5000); // the tab was in the background
  assert.ok(Math.abs(playback.state.time - before - 0.1) < 1e-9);

  playback.toggle();
  assert.deepEqual([playback.state.playing, frame], [false, undefined]);
  playback.seek(0.95);
  playback.toggle();
  now = performance.now();
  pass(90);
  pass(90);
  assert.deepEqual([playback.state.time, playback.state.playing, frame], [1, false, undefined]);
  assert.equal(ends, 1);
  playback.toggle();
  playback.seek(1); // to the end while playing counts again
  assert.equal(ends, 2);
  playback.toggle(); // replays from the start
  playback.toggle(); // pauses
  playback.seek(1); // to the end while paused doesn't count
  assert.equal(ends, 2);
  playback.toggle();
  assert.deepEqual([playback.state.time, playback.state.playing], [0, true]);
  assert.equal(playback.toggleSound(), true);

  unsubscribe();
  assert.equal(frame, undefined);
});

test('preview draws the moments asked for and finds mistakes', () => {
  assert.deepEqual(preview(rocket).problems, []);
  const size = preview(rocket, { times: [1, 2], columns: 2, scale: 1 }).png;
  assert.deepEqual([size.readUInt32BE(16), size.readUInt32BE(20)], [256 * 2 + 4, 144]);

  let frames = 0;
  const { problems } = preview(
    animation({
      thumbnail: 9,
      scenes: [
        scene(1, {
          caption: `one\ntwo\n${'long '.repeat(10)}`,
          sounds: [{ at: 1.5, sound: sounds.tick }],
          labels: () => [{ text: 'Edge', x: 2, y: 60 }],
        }),
        scene(1, {
          draw(ctx) {
            ctx.save();
            ctx.scale(1.5, 1);
            ctx.translate(0.5, 0);
            rect(ctx, '#ffffff', frames++, 0, 1, 1);
            ctx.restore();
          },
        }),
      ],
    }),
    { times: [0.5, 1.6] },
  );
  for (const expected of [
    /thumbnail/,
    /too many lines/,
    /too wide/,
    /finish typing/,
    /a sound is at 1.5s/,
    /"Edge" runs off/,
    /scale\(1.5, 1\)/,
    /round first/,
    /two different frames/,
  ]) {
    assert.ok(
      problems.some((problem) => expected.test(problem)),
      `${expected} in ${problems.join('; ')}`,
    );
  }
  assert.throws(
    () => preview(animation({ scenes: [scene(1, { draw: (ctx) => sprite(ctx, ['X'], {}, 1, 1) })] })),
    /missing from a palette/,
  );
});

test('the core needs nothing else', () => {
  for (const file of ['index', 'animation', 'audio', 'synth', 'soundtrack', 'sounds', 'playback']) {
    const code = readFileSync(new URL(`../dist/${file}.js`, import.meta.url), 'utf8');
    for (const [, from] of code.matchAll(/from '([^']+)'/g)) assert.match(from, /^\.\//, `${file} imports ${from}`);
  }
});
