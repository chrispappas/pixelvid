// Runs against the built package, through the same entry points as everyone else.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import {
  animation,
  clamp,
  drawFrame,
  drawThumbnail,
  ease,
  every,
  HEIGHT,
  noise,
  Painter,
  rect,
  sceneAt,
  soundEvents,
  sprite,
  stack,
  Synth,
  WIDTH,
  WIPE_SECONDS,
  type Animation,
  type Ctx,
  type Scene,
  type SpriteOptions,
  type Transition,
} from 'pixelvid';
import { PixelCanvas } from 'pixelvid/canvas';
import { preview } from 'pixelvid/preview';
import { beam, blend, darkness, flicker, glow, gradient, mix, thin } from 'pixelvid/light';
import { easings, follow, frameAt, heading, wrap } from 'pixelvid/motion';
import { bubbles, confetti, embers, emit, fall, rain, smoke, snow, type Particle } from 'pixelvid/particles';
import { cloud, clouds, hills, mountains, pine, scatter, skyline, stars, tree, water } from 'pixelvid/scenery';
import * as sounds from 'pixelvid/sounds';
import {
  bake,
  bands,
  circle,
  curl,
  dither,
  fill,
  frame as box,
  joined,
  limb,
  line,
  outline,
  overlap,
  polygon,
  prism,
  ring,
  shadeSolid,
  sphere,
  type Shape,
} from 'pixelvid/shapes';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PixelPlayer as ReactPlayer } from 'pixelvid/react';
import { thumbnails } from 'pixelvid/vite';
import { PixelPlayer as VuePlayer } from 'pixelvid/vue';
import { createServer } from 'vite';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Playback, textAt } from '../dist/playback.js';
import frog from '../example/frog.ts';
import rocket from '../example/rocket.ts';
import airmail from '../example/airmail.ts';
import train from '../example/train.ts';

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

/** Stands in for a browser's canvas, and keeps the last picture put on it. */
function fakeCanvas() {
  Object.assign(globalThis, {
    ImageData: class {
      data: Uint8ClampedArray;
      width: number;
      height: number;
      constructor(width: number, height: number) {
        this.width = width;
        this.height = height;
        this.data = new Uint8ClampedArray(width * height * 4);
      }
    },
  });
  let image: ImageData;
  const canvas = { width: 0, height: 0, getContext: () => ({ putImageData: (shown: ImageData) => (image = shown) }) };
  const rows = () =>
    Array.from({ length: image.height }, (_, y) =>
      Array.from({ length: image.width }, (_, x) => {
        const at = (y * image.width + x) * 4;
        return `#${Buffer.from(image.data.subarray(at, at + 3)).toString('hex')}`;
      }),
    );
  return { canvas: canvas as unknown as HTMLCanvasElement, rows };
}

test('PixelCanvas goes back to the saved color, and enlarges and copies pictures exactly', () => {
  const canvas = new PixelCanvas(3, 2);
  canvas.fillStyle = '#ff0000';
  canvas.save();
  canvas.fillStyle = '#00ff00';
  canvas.fillRect(0, 0, 1, 1);
  canvas.restore();
  canvas.fillRect(1, 0, 2, 1);
  const [red, green, black] = ['#ff0000', '#00ff00', '#000000'];
  assert.deepEqual(pixels(canvas), [
    [green, red, red],
    [black, black, black],
  ]);

  const copy = new PixelCanvas(6, 4);
  copy.draw(canvas, 0, 0, 3, 2, 0, 0, 2);
  assert.ok(copy.png().equals(canvas.png(2)));
});

test('the dev server only runs files for thumbnails that are imported', async () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'pixelvid-')));
  const ran = globalThis as { thumbnailsRan?: string[] };
  ran.thumbnailsRan = [];
  const file = (name: string) =>
    `globalThis.thumbnailsRan.push('${name}');
     export default { width: 1, height: 1, thumbnail: 0, duration: 1, scenes: [{ seconds: 1, draw() {} }] };`;
  writeFileSync(join(root, 'package.json'), '{ "type": "module" }');
  writeFileSync(join(root, 'secret.js'), file('secret'));
  writeFileSync(join(root, 'video.js'), file('video'));
  writeFileSync(join(root, 'main.js'), "import url from './video.js?thumbnail'; console.log(url);");
  const server = await createServer({
    configFile: false,
    root,
    logLevel: 'silent',
    plugins: [thumbnails()],
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  try {
    const { client } = server.environments;
    for (const url of ['/secret.js?thumbnail', `/@fs${root}/secret.js?thumbnail`])
      await assert.rejects(client.transformRequest(url), /Nothing imports/);
    assert.deepEqual(ran.thumbnailsRan, []);
    await client.transformRequest('/main.js');
    const image = await client.transformRequest('/video.js?thumbnail');
    assert.match(image!.code, /data:image\/png/);
    assert.deepEqual(ran.thumbnailsRan, ['video']);
  } finally {
    await server.close();
    rmSync(root, { recursive: true });
    delete ran.thumbnailsRan;
  }
});

test('sprite draws neighbors of the same color as one rectangle', () => {
  const rects: unknown[] = [];
  const ctx = { fillStyle: '', fillRect: (...box: number[]) => rects.push([ctx.fillStyle, ...box]) };
  sprite(ctx as unknown as Ctx, ['AAB.', '.A.A'], { A: '#00ff00', B: '#0000ff' }, 2, 1);
  assert.deepEqual(rects, [
    ['#00ff00', 0, 0, 2, 1],
    ['#0000ff', 2, 0, 1, 1],
    ['#00ff00', 1, 1, 1, 1],
    ['#00ff00', 3, 1, 1, 1],
  ]);
});

test('sprite scales, flips and anchors, and stack lays sprites over one another', () => {
  const rects: unknown[] = [];
  const ctx = { fillStyle: '', fillRect: (...box: number[]) => rects.push([ctx.fillStyle, ...box]) };
  const drawn = (...args: Parameters<typeof sprite> extends [unknown, ...infer Rest] ? Rest : never) => {
    rects.length = 0;
    sprite(ctx as unknown as Ctx, ...args);
    return [...rects];
  };
  const colors = { A: '#00ff00', B: '#0000ff' };
  assert.deepEqual(drawn(['AAB'], colors, 10, 10, { scale: 2 }), [
    ['#00ff00', 7, 9, 4, 2],
    ['#0000ff', 11, 9, 2, 2],
  ]);
  assert.deepEqual(drawn(['AAB'], colors, 10, 10, { flip: true, anchor: 'topleft' }), [
    ['#00ff00', 11, 10, 2, 1],
    ['#0000ff', 10, 10, 1, 1],
  ]);
  assert.deepEqual(drawn(['A', 'B'], colors, 10, 10, { anchor: 'feet', scale: 3 }), [
    ['#00ff00', 9, 4, 3, 3],
    ['#0000ff', 9, 7, 3, 3],
  ]);
  assert.deepEqual(stack(['AA.', 'A..'], ['.B', 'BB', '.B']), ['AB.', 'BB.', '.B.']);
});

/** A picture turned a quarter counterclockwise. */
const quarter = <T>(rows: T[][]) => rows[0].map((_, x) => rows.map((row) => row[row.length - 1 - x]));

test('quarter turns copy a sprite exactly, whatever its size, scale, flip and anchor', () => {
  const colors = { A: '#ff0000', B: '#00ff00', C: '#0000ff' };
  const artwork = [['AB.', 'C.B'], ['ABCA', 'B..C', 'CC.A', 'A..B'], ['AAB', '.C.', 'B.C'], ['ABCAB']];
  const drawn = (art: string[], options: SpriteOptions) => {
    const canvas = new PixelCanvas(41, 41);
    sprite(canvas, art, colors, 20, 20, options);
    return pixels(canvas);
  };
  /** Only the part with something in it, since a turn can move a sprite with an odd side by half a pixel. */
  const trim = (rows: string[][]) => {
    const full = rows.filter((row) => row.some((color) => color !== '#000000'));
    const used = full[0].map((_, x) => full.some((row) => row[x] !== '#000000'));
    return full.map((row) => row.filter((_, x) => used[x]));
  };
  for (const art of artwork)
    for (const scale of [1, 3])
      for (const flip of [false, true])
        for (const anchor of ['center', 'feet', 'topleft'] as const) {
          const options = { scale, flip, anchor };
          let expected = trim(drawn(art, options));
          for (const turn of [90, 180, 270, 360]) {
            expected = quarter(expected);
            assert.deepEqual(
              trim(drawn(art, { ...options, turn })),
              expected,
              JSON.stringify({ art, ...options, turn }),
            );
            assert.deepEqual(drawn(art, { ...options, turn: turn - 720 }), drawn(art, { ...options, turn }));
          }
        }
  // Around its feet, a quarter turn lays it down to the left of them.
  const lying = drawn(['A', 'B', 'C'], { anchor: 'feet', turn: 90 });
  const row = lying.findIndex((colors) => colors.includes('#ff0000'));
  assert.ok(row === 19 || row === 20);
  assert.ok(lying[row].lastIndexOf('#0000ff') - lying[row].indexOf('#ff0000') === 2);
  assert.ok(lying[row].lastIndexOf('#0000ff') <= 20);
});

test('any other turn keeps the colors, about the same number of pixels, and no holes', () => {
  const colors = { K: '#111111', W: '#ffffff' };
  const art = Array.from({ length: 20 }, (_, y) => (y === 0 || y === 19 ? 'K'.repeat(20) : `K${'W'.repeat(18)}K`));
  for (const scale of [1, 2])
    for (let turn = 7; turn < 360; turn += 19) {
      const canvas = new PixelCanvas(80, 80);
      sprite(canvas, art, colors, 40, 40, { turn, scale });
      const rows = pixels(canvas);
      const used = rows.flat().filter((color) => color !== '#000000');
      assert.ok(used.every((color) => color === '#111111' || color === '#ffffff'));
      assert.ok(Math.abs(used.length / scale ** 2 - 400) < 24, `${used.length} at ${turn}`);
      for (const row of rows) {
        const runs = row
          .map((color) => (color === '#000000' ? ' ' : 'x'))
          .join('')
          .trim();
        assert.ok(!runs.includes(' '), `a hole at ${turn}`);
      }
    }
});

test('baked pictures turn around their 0, 0, and heading matches the way they turn', () => {
  const arrow = bake((ctx) => {
    rect(ctx, '#ff0000', 0, 0, 1, 1);
    rect(ctx, '#ffffff', 1, 0, 9, 1);
    rect(ctx, '#00ff00', 10, 0, 1, 1);
  });
  const tip = (turn: number, flip = false) => {
    const canvas = new PixelCanvas(41, 41);
    arrow.draw(canvas, 20, 20, { turn, flip, recolor: (color) => (color === '#ff0000' ? '#0000ff' : color) });
    const rows = pixels(canvas);
    assert.equal(rows[20][20], '#0000ff');
    const y = rows.findIndex((row) => row.includes('#00ff00'));
    return { x: rows[y].indexOf('#00ff00'), y };
  };
  assert.deepEqual(
    [0, 90, 180, 270].map((turn) => tip(turn)),
    [
      { x: 30, y: 20 },
      { x: 20, y: 10 },
      { x: 10, y: 20 },
      { x: 20, y: 30 },
    ],
  );
  assert.deepEqual(tip(0, true), { x: 10, y: 20 });
  assert.deepEqual(tip(90, true), { x: 20, y: 30 });
  for (const turn of [10, 45, 100, -60, 170]) {
    const off = Math.abs(heading({ x: 20, y: 20 }, tip(turn)) - turn);
    assert.ok(off < 6, `${off} degrees off at ${turn}`);
  }
  assert.doesNotThrow(() => bake(() => {}).draw(new PixelCanvas(4, 4), 1, 1, { turn: 30 }));
});

test('bands split a box into steps, and dither alternates two colors', () => {
  const canvas = new PixelCanvas(2, 5);
  bands(canvas, ['#ff0000', '#00ff00'], 0, 0, 1, 5);
  fill(canvas, dither('#0000ff', '#ffffff'), box(1, 0, 1, 2));
  assert.deepEqual(pixels(canvas), [
    ['#ff0000', '#ffffff'],
    ['#ff0000', '#0000ff'],
    ['#ff0000', '#000000'],
    ['#00ff00', '#000000'],
    ['#00ff00', '#000000'],
  ]);
});

test('Painter draws the same frames as PixelCanvas', () => {
  // Flips, enlarges, goes off every edge, uses part pixels and forgets a restore.
  const awkward = animation({
    width: 40,
    height: 30,
    scenes: [
      scene(1, {
        draw(ctx, t) {
          rect(ctx, '#102030', 0, 0, 40, 30);
          ctx.save();
          ctx.translate(20, 10);
          ctx.scale(-2, 3);
          sprite(ctx, ['AAB', 'B.A'], { A: '#ff8800', B: '#00ff88' }, t * 4, 1);
          ctx.restore();
          ctx.fillStyle = '#abcdef';
          ctx.fillRect(3.4, 20.6, 17.5, 2.5);
          rect(ctx, '#ffffff', -5, -5, 8, 8);
          rect(ctx, '#ff00ff', 35, 25, 50, 50);
          ctx.save();
          ctx.translate(1, 1);
        },
      }),
    ],
  });
  for (const video of [rocket, frog, train, airmail, awkward]) {
    const { canvas, rows } = fakeCanvas();
    const painter = new Painter(canvas, video);
    assert.deepEqual([canvas.width, canvas.height], [video.width, video.height]);
    for (let i = 0; i <= 12; i++) {
      const time = (video.duration * i) / 12;
      painter.draw(time);
      const expected = new PixelCanvas(video.width, video.height);
      drawFrame(expected, video, time);
      assert.deepEqual(rows(), pixels(expected), `at ${time}`);
    }
  }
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

test('captions get a bar, thumbnails do not, and blocks cover any size of screen', () => {
  const draw: Scene['draw'] = (ctx) => rect(ctx, '#ffffff', 0, 0, 40, 25);
  const video = animation({
    width: 40,
    height: 25,
    ink: '#112233',
    captionHeight: 5,
    thumbnail: 2,
    transition: 'blocks',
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

  const bare = { ...props, controls: false, skippable: true, loop: true };
  const reactBare = renderToStaticMarkup(createElement(ReactPlayer, bare));
  assert.doesNotMatch(reactBare, /pixelvid-controls/);
  assert.match(reactBare, /class="pixelvid-skip"/);
  assert.equal(tidy(await renderToString(createSSRApp(VuePlayer, bare))), tidy(reactBare));
});

test('text is typed out in place, and waits for the transition', () => {
  const video = animation({
    transition: 'wipe',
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
  assert.equal(textAt({ ...video, transition: 'cut' }, 2).labels[0].text, 'Hi');

  // Typing starts once the scene has opened.
  const late = animation({ scenes: [scene(2), scene(2, { caption: 'Hello', transition: 'blocks' })] });
  assert.equal(textAt(late, 2.39).lines[0].shown, '');
  assert.equal(textAt(late, 2.5).lines[0].shown, 'Hel');

  // A fade takes the text with it, and an iris hides it.
  const at = (transition: Transition) => textAt({ ...video, transition }, 1.8);
  assert.ok(Math.abs(at('fade').opacity - 0.5) < 1e-9);
  assert.equal(at('fade').lines.length, 2);
  assert.equal(at('iris').lines.length, 0);
});

/** Red for 1 second, then blue, on a screen of 40x24. */
function redThenBlue(transition?: Transition, first?: Transition) {
  const paint = (color: string) => (ctx: Ctx) => rect(ctx, color, -10, -10, 100, 100);
  return animation({
    width: 40,
    height: 24,
    ink: '#000000',
    transition,
    scenes: [scene(1, { draw: paint('#ff0000'), transition: first }), scene(1, { draw: paint('#0000ff') })],
  });
}
function shown(video: Animation, time: number) {
  const canvas = new PixelCanvas(video.width, video.height);
  drawFrame(canvas, video, time);
  return pixels(canvas);
}

test('scenes cut from one to the next unless asked for a transition', () => {
  for (const video of [redThenBlue(), redThenBlue('cut'), redThenBlue({ type: 'cut' })]) {
    assert.deepEqual(new Set(shown(video, 0.999).flat()), new Set(['#ff0000']));
    assert.deepEqual(new Set(shown(video, 1).flat()), new Set(['#0000ff']));
  }
  // A scene's own choice wins.
  const video = redThenBlue('blocks');
  video.scenes[1].transition = 'cut';
  assert.deepEqual(new Set(shown(video, 1).flat()), new Set(['#0000ff']));
});

test('fades and irises close on one scene and open on the next', () => {
  assert.equal(shown(redThenBlue({ type: 'fade', seconds: 1 }), 0.75)[5][5], '#7f0000');
  assert.equal(shown(redThenBlue({ type: 'fade', seconds: 1 }), 1)[5][5], '#000000');
  assert.equal(shown(redThenBlue({ type: 'fade', seconds: 1, color: '#ffffff' }), 1.25)[5][5], '#8080ff');
  assert.equal(shown(redThenBlue('fade'), 1.4)[5][5], '#0000ff');
  for (const [time, color] of [
    [0.8, '#ff0000'],
    [1.2, '#0000ff'],
  ] as const) {
    const rows = shown(redThenBlue('iris'), time);
    assert.deepEqual([rows[0][0], rows[12][20], rows[23][39]], ['#000000', color, '#000000']);
  }
  assert.deepEqual(new Set(shown(redThenBlue('iris'), 1).flat()), new Set(['#000000']));
  assert.throws(() => redThenBlue({ type: 'fade', color: 'white' }), /#1d2233/);
  assert.throws(() => animation({ scenes: [scene(1)], ink: 'navy', transition: 'fade' }), /#1d2233/);
});

test('wipes come from every side and corner', () => {
  const [red, blue] = ['#ff0000', '#0000ff'];
  // The colors of the top left, top right, bottom left and bottom right corners, early on.
  const corners = {
    left: [blue, red, blue, red],
    right: [red, blue, red, blue],
    top: [blue, blue, red, red],
    bottom: [red, red, blue, blue],
    topleft: [blue, red, red, red],
    topright: [red, blue, red, red],
    bottomleft: [red, red, blue, red],
    bottomright: [red, red, red, blue],
  };
  for (const [from, expected] of Object.entries(corners)) {
    const video = redThenBlue({ type: 'wipe', from: from as keyof typeof corners });
    const rows = shown(video, 1.08);
    assert.deepEqual([rows[0][0], rows[0][39], rows[23][0], rows[23][39]], expected, from);
    assert.deepEqual(new Set(shown(video, 1).flat()), new Set([red]), from);
    assert.deepEqual(new Set(shown(video, 1.4).flat()), new Set([blue]), from);
  }
});

test('a push moves both scenes, and keeps each inside its own part of the screen', () => {
  const mark = (color: string, dot: string) => (ctx: Ctx) => {
    ctx.save(); // never restored, which mustn't move the next scene
    ctx.translate(-10, 0);
    rect(ctx, color, -50, 0, 200, 24);
    rect(ctx, dot, 10, 0, 1, 24);
  };
  const video = animation({
    width: 40,
    height: 24,
    transition: { type: 'push', from: 'right' },
    scenes: [scene(1, { draw: mark('#ff0000', '#ffff00') }), scene(1, { draw: mark('#0000ff', '#00ffff') })],
  });
  const row = shown(video, 1.1)[0];
  // A quarter of the way: the last scene has moved 10 pixels left, so its mark is gone, and the next starts at 30.
  assert.deepEqual([row[0], row[29], row[30], row[31]], ['#ff0000', '#ff0000', '#00ffff', '#0000ff']);
});

test('the first scene opens with a transition only if it asks for one', () => {
  assert.equal(shown(redThenBlue('fade'), 0)[5][5], '#ff0000');
  for (const first of ['fade', 'iris', 'blocks', 'wipe', 'push'] as const) {
    assert.deepEqual(new Set(shown(redThenBlue('cut', first), 0).flat()), new Set(['#000000']), first);
    assert.equal(shown(redThenBlue('cut', first), 0.5)[5][5], '#ff0000', first);
  }
});

test('Painter and PixelCanvas agree all the way through every transition', () => {
  const types = ['fade', 'iris', 'blocks', 'wipe', 'push'] as const;
  const all: Transition[] = [...types, { type: 'wipe', from: 'bottomleft' }, { type: 'push', from: 'top' }];
  for (const transition of all) {
    const scenes = rocket.scenes.map((each) => ({ ...each, transition }));
    const video = animation({ ...rocket, scenes });
    const { canvas, rows } = fakeCanvas();
    const painter = new Painter(canvas, video);
    for (let time = 3.55; time < 4.5; time += 0.05) {
      painter.draw(time);
      assert.deepEqual(rows(), shown(video, time), `${JSON.stringify(transition)} at ${time}`);
    }
  }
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

test('playback loops without stopping, and skips to the end', () => {
  let frame: ((now: number) => void) | undefined;
  Object.assign(globalThis, {
    requestAnimationFrame: (callback: typeof frame) => {
      frame = callback;
      return 1;
    },
    cancelAnimationFrame: () => {
      frame = undefined;
    },
  });
  const audio = { currentTime: 0, state: 'suspended', resume() {} } as unknown as AudioContext;
  const playback = new Playback(animation({ scenes: [scene(0.15)] }), audio, true);
  playback.loop = true;
  let ends = 0;
  playback.onEnded = () => ends++;
  const stop = playback.subscribe(() => {});
  let now = performance.now();
  for (let i = 0; i < 10; i++) frame?.((now += 50));
  assert.equal(ends, 3);
  assert.ok(playback.state.playing && playback.state.time < 0.15);
  playback.loop = false;
  playback.skip();
  assert.deepEqual([ends, playback.state.time, playback.state.playing], [4, 0.15, false]);
  stop();
});

test('playback draws at most maxFps pictures a second, and keeps its time', () => {
  let frame: ((now: number) => void) | undefined;
  Object.assign(globalThis, {
    requestAnimationFrame: (callback: typeof frame) => {
      frame = callback;
      return 1;
    },
    cancelAnimationFrame: () => {},
  });
  const audio = { currentTime: 0, state: 'suspended', resume() {} } as unknown as AudioContext;
  /** How many pictures two seconds take on a 144 Hz screen, and the time it got to. */
  const run = (maxFps?: number) => {
    const playback = new Playback(animation({ scenes: [scene(9)] }), audio, true);
    playback.maxFps = maxFps;
    let drawn = 0;
    const stop = playback.subscribe(() => drawn++);
    const start = performance.now();
    for (let i = 1; i <= 288; i++) frame?.(start + (i * 1000) / 144);
    stop();
    return [drawn, playback.state.time];
  };
  for (const [maxFps, expected] of [
    [undefined, 288],
    [144, 288],
    [60, 120],
    [5, 10],
  ] as const) {
    const [drawn, time] = run(maxFps);
    assert.ok(Math.abs(drawn - expected) <= 2, `${drawn} pictures at ${maxFps}`);
    assert.ok(time > 1.75 && time < 2.05, `${time}s at ${maxFps}`);
  }
});

test('playback gives back the same text and position until they change', () => {
  const audio = { currentTime: 0, state: 'suspended', resume() {} } as unknown as AudioContext;
  const playback = new Playback(animation({ scenes: [scene(2.25, { caption: 'Hello' })] }), audio, true);
  playback.toggle(); // paused
  const at = (time: number) => {
    playback.seek(time);
    return playback.text;
  };
  assert.equal(at(1), at(1.5));
  assert.notEqual(at(0.1), at(1));
  for (let i = 0; i <= 22; i++) {
    playback.seek(i / 10);
    assert.equal(playback.position, i / 10);
  }
  playback.seek(1.99);
  assert.equal(playback.position, 1.9);
  playback.seek(2.25);
  assert.equal(playback.position, 2.25);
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
  for (const file of [
    'index',
    'animation',
    'painter',
    'audio',
    'synth',
    'soundtrack',
    'sounds',
    'shapes',
    'bake',
    'export',
    'mp4',
    'motion',
    'particles',
    'playback',
  ]) {
    const code = readFileSync(new URL(`../dist/${file}.js`, import.meta.url), 'utf8');
    for (const [, from] of code.matchAll(/from '([^']+)'/g)) assert.match(from, /^\.\//, `${file} imports ${from}`);
  }
});

/** The pixels a shape fills, as "x,y". */
function covered(shape: Shape) {
  const filled = new Set<string>();
  for (let y = shape.top; y <= shape.bottom; y++)
    for (const [from, to] of shape.row(y)) for (let x = from; x <= to; x++) filled.add(`${x},${y}`);
  return filled;
}

test('a circle is 2r + 1 pixels across and the same on every side', () => {
  const filled = covered(circle(10, 10, 4));
  const xs = [...filled].map((p) => Number(p.split(',')[0]));
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [6, 14]);
  for (const p of filled) {
    const [x, y] = p.split(',').map(Number);
    for (const mirror of [`${20 - x},${y}`, `${x},${20 - y}`, `${y},${x}`]) assert.ok(filled.has(mirror), mirror);
  }
});

test('rings and frames are hollow', () => {
  const round = covered(ring(10, 10, 5, 5, 2));
  assert.ok(round.has('10,5') && round.has('10,6') && !round.has('10,7') && !round.has('10,10'));
  const square = covered(box(0, 0, 6, 5));
  assert.equal(square.size, 6 * 5 - 4 * 3);
});

test('polygons that share an edge fill it once, with no gap', () => {
  const at = (x: number, y: number) => ({ x, y });
  const a = covered(polygon([at(0, 0), at(7, 0), at(0, 5)]));
  const b = covered(polygon([at(7, 0), at(7, 5), at(0, 5)]));
  assert.equal([...a].filter((p) => b.has(p)).length, 0);
  assert.equal(a.size + b.size, 7 * 5);
});

test('a line reaches both ends with no gaps at any slope', () => {
  for (const [x1, y1] of [
    [9, 2],
    [3, 9],
    [-6, 7],
    [0, 9],
    [8, 0],
  ]) {
    const filled = covered(line(0, 0, x1, y1));
    assert.ok(filled.has('0,0') && filled.has(`${x1},${y1}`), `to ${x1},${y1}`);
    for (const p of filled) {
      const [x, y] = p.split(',').map(Number);
      const touching = [-1, 0, 1].some((dx) =>
        [-1, 0, 1].some((dy) => (dx || dy) && filled.has(`${x + dx},${y + dy}`)),
      );
      assert.ok(touching, `${p} on the line to ${x1},${y1}`);
    }
  }
});

test('shaded shapes are lit from the top left, and draw runs of one color as one rectangle', () => {
  const canvas = new PixelCanvas(24, 24);
  sphere(canvas, ['#111111', '#555555', '#999999', '#dddddd'], 12, 12, 10);
  const rows = pixels(canvas);
  assert.ok(rows[8][8] > rows[16][16], `${rows[8][8]} should be lighter than ${rows[16][16]}`);
  let calls = 0;
  const counting = { fillRect: () => calls++ } as unknown as Ctx;
  fill(counting, () => '#ffffff', circle(5, 5, 4));
  assert.equal(calls, 9);
});

test('a prism has a front, a top and a side', () => {
  const canvas = new PixelCanvas(40, 30);
  prism(canvas, { front: '#ff0000', top: '#00ff00', side: '#0000ff' }, 5, 10, 20, 15, 10);
  const rows = pixels(canvas);
  assert.deepEqual([rows[17][15], rows[8][20], rows[17][30]], ['#ff0000', '#00ff00', '#0000ff']);
});

test('a limb is as thick as its joints, tapers, and has round ends', () => {
  const filled = covered(limb({ x: 0, y: 0, r: 4 }, { x: 20, y: 0, r: 1 }));
  const thick = (x: number) => [...filled].filter((p) => p.startsWith(`${x},`)).length;
  assert.deepEqual([thick(0), thick(20)], [9, 3]);
  for (let x = 1; x <= 20; x++) assert.ok(thick(x) <= thick(x - 1), `thicker at ${x}`);
  assert.ok(filled.has('-4,0') && filled.has('21,0') && !filled.has('-5,0') && !filled.has('22,0'));
  assert.ok(!filled.has('-4,-4'));
  const dot = covered(limb({ x: 3, y: 3, r: 0 }));
  assert.deepEqual([...dot], ['3,3']);
});

test('a limb fills every pixel nearer to it than its edge, and no others', () => {
  for (let n = 0; n < 60; n++) {
    const random = (i: number) => noise(n * 20 + i);
    const joints = Array.from({ length: 1 + (n % 4) }, (_, i) => ({
      x: random(i) * 30,
      y: random(i + 5) * 20,
      r: random(i + 10) * 6,
    }));
    const shape = limb(...joints);
    const inside: string[] = [];
    for (let y = shape.top; y <= shape.bottom; y++)
      for (let x = -10; x < 45; x++) {
        const at = shape.facing!(x, y);
        if (at.x * at.x + at.y * at.y < 1) inside.push(`${x},${y}`);
      }
    assert.deepEqual([...covered(shape)].sort(), inside.sort());
  }
});

test('a curl passes through its joints, on a bend instead of a corner', () => {
  const joints = [
    { x: 0, y: 0, r: 1 },
    { x: 12, y: 0, r: 1 },
    { x: 12, y: 12, r: 1 },
  ];
  const [bent, straight] = [covered(curl(...joints)), covered(limb(...joints))];
  for (const { x, y } of joints) assert.ok(bent.has(`${x},${y}`), `${x},${y}`);
  assert.notDeepEqual([...bent].sort(), [...straight].sort());
});

test('shapes join, overlap and get outlines', () => {
  const [a, b] = [circle(5, 5, 3), circle(9, 5, 3)];
  const [inA, inB, both] = [covered(a), covered(b), joined(a, b)];
  assert.deepEqual([...covered(both)].sort(), [...new Set([...inA, ...inB])].sort());
  for (let y = both.top; y <= both.bottom; y++)
    both.row(y).forEach(([from], i, row) => assert.ok(!i || from > row[i - 1][1] + 1, 'runs do not touch'));
  assert.deepEqual([...covered(overlap(a, b))].sort(), [...inA].filter((p) => inB.has(p)).sort());

  const all = covered(both);
  const beside = (p: string) => {
    const [x, y] = p.split(',').map(Number);
    return [`${x - 1},${y}`, `${x + 1},${y}`, `${x},${y - 1}`, `${x},${y + 1}`];
  };
  const around = new Set([...all].flatMap(beside).filter((p) => !all.has(p)));
  assert.deepEqual([...covered(outline(both))].sort(), [...around].sort());
  const edge = [...all].filter((p) => beside(p).some((q) => !all.has(q)));
  assert.deepEqual([...covered(outline(both, { inside: true }))].sort(), edge.sort());
});

test('limbs are lit along their whole length, and flat shapes get one color', () => {
  const body = joined(limb({ x: 0, y: 0, r: 5 }, { x: 30, y: 0, r: 5 }), circle(34, -4, 5));
  const shade = shadeSolid(body, ['#000000', '#888888', '#ffffff'], { x: 0, y: -1 });
  for (const x of [5, 15, 25]) assert.deepEqual([shade(x, -3), shade(x, 5)], ['#ffffff', '#000000']);
  const flat = polygon([
    { x: 0, y: 0 },
    { x: 9, y: 0 },
    { x: 9, y: 9 },
  ]);
  const colors = [...covered(flat)].map((p) =>
    shadeSolid(flat, ['#000000', '#ffffff'])(...(p.split(',').map(Number) as [number, number])),
  );
  assert.equal(new Set(colors).size, 1);
});

test('a baked picture is drawn once, and matches drawing it directly', () => {
  let drawn = 0;
  const art = (ctx: Ctx) => {
    drawn++;
    fill(ctx, '#ff0000', limb({ x: -6, y: -3, r: 3 }, { x: 5, y: -2, r: 1 }));
    ctx.save();
    ctx.translate(2, -8);
    ctx.scale(-2, 2);
    rect(ctx, '#00ff00', 0, 0, 3, 1);
    ctx.restore();
    fill(ctx, dither('#0000ff', '#ffffff'), circle(4, -9, 2));
  };
  const picture = bake(art);
  assert.equal(drawn, 0);
  const [direct, baked, flipped] = [0, 1, 2].map(() => new PixelCanvas(40, 30));
  direct.save();
  direct.translate(20, 20);
  art(direct);
  direct.restore();
  picture.draw(baked, 20.4, 19.6);
  picture.draw(flipped, 20, 20, { flip: true });
  assert.equal(drawn, 2);
  assert.deepEqual(pixels(baked), pixels(direct));
  const mirrored = pixels(direct).map((row) => row.map((_, x) => row[40 - x] ?? row[row.length - 1]));
  assert.deepEqual(
    pixels(flipped).map((row) => row.slice(1)),
    mirrored.map((row) => row.slice(1)),
  );

  const flashed = new PixelCanvas(40, 30);
  picture.draw(flashed, 20, 20, { recolor: () => '#ffffff' });
  assert.deepEqual([...new Set(pixels(flashed).flat())].sort(), ['#000000', '#ffffff']);
  assert.equal(
    covered(picture).size,
    pixels(flashed)
      .flat()
      .filter((color) => color === '#ffffff').length,
  );
});

test('an empty picture bakes to nothing', () => {
  const nothing = bake(() => {});
  assert.equal(covered(nothing).size + covered(outline(nothing)).size, 0);
  nothing.draw(new PixelCanvas(4, 4), 0, 0);
});

test('every easing starts at 0 and ends at 1', () => {
  for (const [name, ease] of Object.entries(easings))
    for (const end of [0, 1]) assert.ok(Math.abs(ease(end) - end) < 1e-9, `${name} at ${end}`);
  assert.ok(easings.back(0.6) > 1 && easings.elastic(0.15) > 1);
  for (let p = 0; p <= 1; p += 0.01) assert.ok(easings.bounce(p) >= 0 && easings.bounce(p) <= 1);
});

test('follow goes from key to key, and waits at both ends', () => {
  const keys = [
    { at: 1, x: 10, y: 0 },
    { at: 3, x: 30, y: 8 },
    { at: 3, x: 100, y: 8 },
    { at: 5, x: 200, y: 0, ease: 'in' as const },
  ];
  assert.deepEqual(follow(keys, 0), { x: 10, y: 0 });
  assert.deepEqual(follow(keys, 2), { x: 20, y: 4 });
  assert.deepEqual(follow(keys, 3), { x: 100, y: 8 }, 'two keys at the same time are a jump');
  assert.deepEqual(follow(keys, 4), { x: 125, y: 6 });
  assert.deepEqual(follow(keys, 9), { x: 200, y: 0 });
  assert.deepEqual(follow([{ at: 0, x: 5 }], 3), { x: 5 });
  const custom = [
    { at: 0, x: 0 },
    { at: 1, x: 10, ease: (p: number) => p ** 3 },
  ];
  assert.equal(follow(custom, 0.5).x, 1.25);
  assert.throws(() => follow([], 0), /no keys/);
  assert.throws(() => follow([...keys].reverse(), 0), /in order of time/);
});

test('wrap starts over on both sides, and frameAt loops or stays on the last picture', () => {
  assert.deepEqual([wrap(12, 10), wrap(-1, 10), wrap(10, 10)], [2, 9, 0]);
  const frames = ['a', 'b', 'c'];
  assert.deepEqual(
    [-0.1, 0, 0.5, 1.6].map((t) => frameAt(frames, t, 2)),
    ['c', 'a', 'b', 'a'],
  );
  assert.deepEqual(
    [-1, 0.5, 9].map((t) => frameAt(frames, t, 2, { loop: false })),
    ['a', 'b', 'c'],
  );
});

test('particles start, age and end, and a stream never runs out', () => {
  const ctx = new PixelCanvas(1, 1);
  const at = (emitter: Parameters<typeof emit>[1], t: number, from: Parameters<typeof emit>[2] = { x: 0, y: 0 }) => {
    const seen: Particle[] = [];
    emit(ctx, { ...emitter, draw: (_, particle) => seen.push(particle) }, from, t);
    return seen;
  };
  const burst = { colors: ['#ffffff', '#888888'], life: 1, count: 20, speed: 50 };
  assert.equal(at(burst, -0.1).length, 0);
  assert.equal(at(burst, 0).length, 20);
  assert.equal(at(burst, 1).length, 0);
  assert.ok(at(burst, 0.4).every(({ x, y, color }) => Math.abs(x) < 1e-9 && y === -20 && color === '#ffffff'));
  assert.ok(at(burst, 0.6).every(({ age, color }) => age === 0.6 && color === '#888888'));
  assert.ok(at({ ...burst, over: 2 }, 0.5).length < 15);

  const stream = { colors: ['#ffffff'], life: [0.5, 1] as [number, number], rate: 40 };
  for (const t of [5, 5000]) assert.ok(at(stream, t).length > 20 && at(stream, t).length < 40, `at ${t}`);
  assert.equal(at({ ...stream, over: 2 }, 3.1).length, 0);
  // The ones that are skipped as too old really are gone: every one started at most a lifetime ago.
  assert.deepEqual(
    at(stream, 7.3).map(({ index }) => index),
    at({ ...stream, over: 7.3 }, 7.3).map(({ index }) => index),
  );

  // Each stays where the emitter was when it started.
  for (const { x, age } of at({ colors: ['#ffffff'], life: 1, rate: 10 }, 3, (t) => ({ x: t * 100, y: 0 })))
    assert.ok(Math.abs(x - (3 - age) * 100) < 1e-6);

  const landed = at({ ...confetti, life: 9, ground: 10 }, 8);
  assert.ok(landed.length === confetti.count && landed.every(({ y }) => y === 10));
  assert.deepEqual(
    landed,
    at({ ...confetti, life: 9, ground: 10 }, 8.5).map((p, i) => ({ ...p, age: landed[i].age })),
  );
});

test('weather stays in its box, and particles draw the same frame in any order', () => {
  const draw = (t: number) => {
    const canvas = new PixelCanvas(60, 50);
    for (const weather of [snow, rain, { ...rain, wind: 0 }, embers, bubbles])
      fall(canvas, { ...weather, x: 10, y: 5, width: 40, height: 30 }, t);
    return pixels(canvas);
  };
  const times = [0, 0.3, 2, 77];
  const frames = times.map(draw);
  assert.deepEqual([...times].reverse().map(draw).reverse(), frames);
  for (const frame of frames) {
    const painted = frame.flatMap((row, y) => row.flatMap((color, x) => (color === '#000000' ? [] : [{ x, y }])));
    assert.ok(painted.length > 100);
    assert.ok(painted.every(({ x, y }) => x >= 10 && x < 50 && y >= 5 && y < 35));
  }
  const puffs = new PixelCanvas(60, 50);
  emit(puffs, smoke, { x: 30, y: 45 }, 10);
  assert.ok(new Set(pixels(puffs).flat()).size > 3);
});

test('weather with a speed below 0 goes up, and keeps coming', () => {
  const rows = (t: number, wind = 0, length?: number) => {
    const canvas = new PixelCanvas(40, 30);
    fall(canvas, { colors: ['#ffffff'], count: 1, speed: -10, wind, length, width: 40, height: 30 }, t);
    return pixels(canvas).flatMap((row, y) => row.flatMap((color, x) => (color === '#ffffff' ? [{ x, y }] : [])));
  };
  const heights = Array.from({ length: 63 }, (_, i) => rows(i / 10)[0]?.y);
  // Each step is up by at most a pixel, until it leaves the top and comes back at the bottom.
  heights.slice(1).forEach((y, i) => {
    const before = heights[i];
    if (y !== undefined && before !== undefined) assert.ok(y === before || y === before - 1, `${before} to ${y}`);
  });
  assert.ok(heights.includes(0) && heights.includes(29));
  // Going up and to the right, a streak leans like a slash.
  const streak = [1, 2, 3].map((t) => rows(t, 20, 6)).find((found) => found.length === 6 && found[0].x > found[5].x);
  assert.ok(streak);
});

/** How many pixels of a picture aren't black, in a box. */
const lit = (canvas: PixelCanvas, x = 0, y = 0, w = canvas.width, h = canvas.height) =>
  pixels(canvas)
    .slice(y, y + h)
    .flatMap((row) => row.slice(x, x + w))
    .filter((color) => color !== '#000000').length;
/** The pixels a shape fills. */
const filled = (shape: Shape) => {
  const found = new Set<string>();
  for (let y = shape.top; y <= shape.bottom; y++)
    for (const [from, to] of shape.row(y)) for (let x = from; x <= to; x++) found.add(`${x},${y}`);
  return found;
};

test('thin keeps the share of pixels asked for, and gradients melt from the first color to the last', () => {
  const square = { top: 0, bottom: 15, row: (): [number, number][] => [[0, 15]] };
  for (const amount of [0, 0.25, 0.5, 1]) assert.equal(filled(thin(square, amount)).size, 256 * amount);
  // Every pixel that's there at one amount is there at any greater one.
  const more = filled(thin(square, 0.7));
  for (const pixel of filled(thin(square, 0.3))) assert.ok(more.has(pixel));

  const canvas = new PixelCanvas(8, 32);
  gradient(canvas, ['#ff0000', '#0000ff'], 0, 0, 8, 32);
  const reds = pixels(canvas).map((row) => row.filter((color) => color === '#ff0000').length);
  assert.ok(
    pixels(canvas)
      .flat()
      .every((color) => color === '#ff0000' || color === '#0000ff'),
  );
  assert.equal(reds[0], 8);
  assert.equal(reds[31], 0);
  const half = (rows: number[]) => rows.reduce((sum, n) => sum + n, 0);
  assert.ok(Math.abs(half(reds) - 128) <= 8);
  assert.equal(blend(['#111111', '#222222'], () => 5)(0, 0), '#222222');
});

test('a glow is brightest in the middle and stays within its size', () => {
  const canvas = new PixelCanvas(60, 60);
  glow(canvas, ['#400000', '#800000', '#ff0000'], 30, 30, 20, 10);
  const found = pixels(canvas);
  assert.equal(found[30][30], '#ff0000');
  assert.equal(lit(canvas), lit(canvas, 10, 20, 41, 21));
  assert.ok(lit(canvas, 25, 25, 10, 10) > lit(canvas, 40, 25, 10, 10));
  const none = new PixelCanvas(10, 10);
  glow(none, ['#ffffff'], 5, 5, 0);
  assert.equal(lit(none), 0);
});

test('a beam widens and fades on its way, at any angle', () => {
  const count = (to: { x: number; y: number }, fade?: number) => {
    const canvas = new PixelCanvas(101, 101);
    beam(canvas, ['#ffffff'], { x: 50, y: 50, r: 2 }, { ...to, r: 12 }, { fade });
    return canvas;
  };
  const right = count({ x: 90, y: 50 });
  assert.equal(lit(right, 0, 0, 50, 101), 0);
  assert.equal(lit(right, 91, 0, 10, 101), 0);
  assert.ok(lit(count({ x: 90, y: 50 }, 0)) > lit(right) * 1.5);
  const down = count({ x: 50, y: 90 });
  assert.ok(Math.abs(lit(down) - lit(right)) < lit(right) * 0.1);
  assert.equal(lit(count({ x: 50, y: 50 })), 0);
});

test('darkness covers everything but the lights', () => {
  const canvas = new PixelCanvas(WIDTH, HEIGHT);
  rect(canvas, '#ffffff', 0, 0, WIDTH, HEIGHT);
  darkness(canvas, ['#00000080', '#000000'], [{ x: 60, y: 70, r: 30 }]);
  const found = pixels(canvas);
  for (const [x, y] of [
    [60, 70],
    [50, 70],
    [60, 80],
  ])
    assert.equal(found[y][x], '#ffffff');
  for (const [x, y] of [
    [0, 0],
    [100, 70],
    [WIDTH - 1, HEIGHT - 1],
  ])
    assert.equal(found[y][x], '#000000');
});

test('colors mix, with or without being see-through, and flames flicker a little', () => {
  assert.equal(mix('#000000', '#ffffff', 0), '#000000');
  assert.equal(mix('#000000', '#ffffff', 1), '#ffffff');
  assert.equal(mix('#102030', '#304050', 0.5), '#203040');
  assert.equal(mix('#ffffff00', '#ffffff', 0.5), '#ffffff80');
  assert.throws(() => mix('red', '#ffffff', 0.5), /not red/);
  for (let t = 0; t < 60; t += 0.05) assert.ok(flicker(t, 3) >= 0.75 && flicker(t, 3) <= 1);
});

test('land scrolls by whole pixels without changing shape, and says where its top is', () => {
  const kinds = {
    hills: (scroll: number) => hills({ y: 100, height: 30, scroll }),
    mountains: (scroll: number) => mountains({ y: 100, height: 30, scroll }),
    skyline: (scroll: number) => skyline({ y: 100, height: [10, 24], scroll }),
  };
  for (const [name, make] of Object.entries(kinds))
    for (const start of [0, -500, 12345]) {
      const [still, moved] = [make(start), make(start + 7.2)];
      const tops = Array.from({ length: WIDTH }, (_, x) => still.at(x));
      for (let x = 0; x < WIDTH - 7; x++) assert.equal(moved.at(x), tops[x + 7], name);
      assert.ok(Math.min(...tops) >= 68 && Math.max(...tops) <= 101, name);
      assert.ok(Math.max(...tops) - Math.min(...tops) > 8, name);
      // Filled from its top all the way down, with the crest along the top.
      const all = filled(still);
      const crest = filled(still.crest(4));
      for (let x = 0; x < WIDTH; x += 5) {
        assert.ok(all.has(`${x},${tops[x]}`) && !all.has(`${x},${tops[x] - 1}`) && all.has(`${x},${HEIGHT - 1}`), name);
        assert.ok(crest.has(`${x},${tops[x]}`) && !crest.has(`${x},${tops[x] + 7}`), name);
      }
    }
  const alps = mountains({ y: 100, height: 40 });
  const shade = filled(alps.shade);
  const all = filled(alps);
  assert.ok(shade.size > all.size * 0.2 && shade.size < all.size * 0.8);
  for (const pixel of shade) assert.ok(all.has(pixel));
});

test('more windows light up as more are asked for, all of them inside the buildings', () => {
  const town = skyline({ y: 100, height: [20, 50] });
  const all = filled(town);
  const [none, some, every] = [0, 0.4, 1].map((amount) => filled(town.windows(amount)));
  assert.equal(none.size, 0);
  assert.ok(some.size > every.size * 0.25 && some.size < every.size * 0.55);
  for (const pixel of every) assert.ok(all.has(pixel));
});

test('scattered things move with their layer and keep their numbers', () => {
  const at = (scroll: number, amount = 1) => {
    const found = new Map<number, number>();
    scatter({ every: 20, scroll, amount }, (x, index) => found.set(index, x));
    return found;
  };
  const [before, after] = [at(1000), at(1013)];
  assert.ok(before.size >= 15);
  for (const [index, x] of after) if (before.has(index)) assert.equal(x, before.get(index)! - 13);
  assert.ok(at(0, 0.5).size < at(0).size);
  assert.throws(() => scatter({ every: 0 }, () => {}), /0 pixels apart/);
});

test('clouds have flat bottoms, trees stand on their feet, and stars stay in their box', () => {
  for (const [width, seed] of [
    [12, 0],
    [40, 1],
    [90, 2],
  ]) {
    const xs = [...filled(cloud(100, 50, width, seed))].map((pixel) => pixel.split(',').map(Number));
    assert.equal(Math.max(...xs.map(([, y]) => y)), 49);
    assert.ok(Math.min(...xs.map(([x]) => x)) >= 100 - width / 2 - 2);
    assert.ok(Math.max(...xs.map(([x]) => x)) <= 100 + width / 2 + 2);
  }
  const colors = { trunk: '#663311', leaves: ['#114422', '#228844'], snow: '#ffffff' };
  for (const plant of [pine, tree])
    for (const height of [8, 25, 60]) {
      const canvas = new PixelCanvas(100, 100);
      plant(canvas, colors, 50, 90, height);
      const rows = pixels(canvas).map((row) => row.some((color) => color !== '#000000'));
      assert.equal(rows.lastIndexOf(true), 89);
      assert.ok(Math.abs(90 - rows.indexOf(true) - height) <= Math.max(2, height * 0.1), `${height} tall`);
      assert.equal(pixels(canvas)[89][50], '#663311');
    }
  const night = new PixelCanvas(80, 80);
  stars(night, { x: 20, y: 10, width: 30, height: 40, scroll: 999 }, 5);
  assert.ok(lit(night) > 30);
  assert.equal(lit(night), lit(night, 20, 10, 30, 40));
});

test('water shows what is above it upside down, and stays in its box', () => {
  const canvas = new PixelCanvas(60, 60);
  const above = (ctx: Ctx) => {
    ctx.save();
    ctx.translate(10, 20);
    rect(ctx, '#ff0000', 0, 0, 5, 4); // 6 to 9 pixels above the water
    ctx.restore();
    rect(ctx, '#00ff00', 0, 29, 60, 1);
  };
  water(canvas, { y: 30, height: 20, x: 5, width: 40, colors: ['#0000ff'], reflect: above, clear: 1, waves: 0 }, 1);
  const found = pixels(canvas);
  assert.equal(found[30][20], '#00ff00');
  for (const y of [36, 39]) assert.equal(found[y][12], '#ff0000');
  for (const y of [35, 40]) assert.equal(found[y][12], '#0000ff');
  assert.equal(lit(canvas), 40 * 20);
  assert.equal(lit(canvas, 5, 30, 40, 20), 40 * 20);

  const sea = { y: 30, height: 20, x: 5, width: 40, colors: ['#0000ff', '#000088'], glint: '#ffffff' };
  water(canvas, { ...sea, reflect: (ctx) => rect(ctx, '#ff0000', -50, 0, 200, 30) }, 3);
  assert.ok(pixels(canvas).flat().includes('#ffffff'));
  assert.equal(lit(canvas), 40 * 20);
});

test('scenery and light draw the same frame in any order, with nothing for the preview to report', () => {
  const draw = (t: number) => {
    const canvas = new PixelCanvas(WIDTH, HEIGHT);
    clouds(canvas, {}, t);
    drawFrame(canvas, train, t);
    return pixels(canvas).flat().join();
  };
  const times = [3, 9, 14, 20];
  const frames = times.map(draw);
  assert.deepEqual([...times].reverse().map(draw).reverse(), frames);
  assert.deepEqual(preview(train, { times }).problems, []);
});

test('preview warns about fast flashing, but not slow, small or faint flashes', () => {
  const strobe = (perSecond: number, color = '#ffffff', wide = WIDTH) =>
    preview(
      animation({
        scenes: [
          scene(1),
          scene(3, {
            draw(ctx, t) {
              rect(ctx, '#000000', 0, 0, WIDTH, HEIGHT);
              if (Math.floor(t * perSecond * 2) % 2) rect(ctx, color, 0, 0, wide, HEIGHT);
            },
          }),
        ],
      }),
      { times: [0] },
    ).problems.filter((problem) => /seizures/.test(problem));
  for (const fast of [4, 10, 15, 25]) {
    assert.equal(strobe(fast).length, 1, `${fast} a second`);
    assert.match(strobe(fast)[0], /^Scene 2/);
  }
  assert.deepEqual([strobe(1), strobe(2.5), strobe(10, '#202020'), strobe(10, '#ffffff', 50)].flat(), []);
});

test('playback cuts between scenes for people who asked for less motion, but keeps fades', () => {
  const video = animation({
    transition: 'push',
    scenes: [scene(1), scene(1, { caption: 'Hi' }), scene(1, { transition: 'fade', caption: 'Hi' })],
  });
  const audio = { currentTime: 0, state: 'suspended', resume() {} } as unknown as AudioContext;
  const shownAt = (time: number) => {
    const playback = new Playback(video, audio, true);
    playback.state = { ...playback.state, time };
    return playback.text.lines[0]?.shown;
  };
  const global = globalThis as { matchMedia?: unknown };
  assert.equal(shownAt(1.2), '');
  global.matchMedia = () => ({ matches: true });
  try {
    assert.equal(shownAt(1.2), 'Hi', 'typing starts at once after a cut');
    assert.equal(shownAt(2.2), '', 'and still waits for a fade');
  } finally {
    delete global.matchMedia;
  }
});

test('the noise in sounds is made once for each audio context', () => {
  let made = 0;
  const context = () =>
    ({
      sampleRate: 8,
      createBuffer: () => (made++, { getChannelData: () => new Float32Array(16) }),
    }) as unknown as BaseAudioContext;
  const ctx = context();
  for (const on of [ctx, ctx, context()]) new Synth(on, {} as AudioNode);
  assert.equal(made, 2);
});
