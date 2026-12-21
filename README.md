# pixelvid

```text
░▒▓▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▓▒░

  █████ ███ █   █ █████ █    █   █ ███ ████
  █░░░█░ █░░ █ █ ░█░░░░░█░   █░  █░ █░░█░░░█
  █████░ █░   █ ░ ████  █░   █░  █░ █░ █░  █░
  █░░░░░ █░  █ █  █░░░░ █░    █ █ ░ █░ █░  █░
  █░    ███ █ ░ █ █████ █████  █ ░ ███ ████ ░
   ░     ░░░ ░   ░ ░░░░░ ░░░░░  ░   ░░░ ░░░░

          · drawn and scored by code ·
░▒▓▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▓▒░
```

Tiny pixel-art videos, drawn and scored by code. There are no media files: the browser draws every frame on a small canvas and makes every sound with Web Audio.

**[See the demo and how it works](https://chrispappas.github.io/pixelvid/)**, or [get it on npm](https://www.npmjs.com/package/pixelvid).

- **Small.** An animation with its own music and sound effects is usually a few kilobytes.
- **Seekable.** A frame is a function of time, so you can jump anywhere.
- **Sharp.** Captions and labels are real text laid over the art, not enlarged pixels.
- **Usable in pieces.** The core has no dependencies. The players for React and Vue and the Vite thumbnail plugin are separate.

## Install

    npm install pixelvid

The players need React 19 or Vue 3.5, and the thumbnail plugin needs Vite 8. Install only what you use: none of them is needed for the rest. Preact apps use the React player, as [below](#preact).

| Import                                                        | What's in it                                                               |
| ------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `pixelvid`                                                    | Scenes, drawing helpers, frames, the synthesizer and soundtracks           |
| `pixelvid/sounds`                                             | Ready-made sound effects                                                   |
| `pixelvid/shapes`                                             | Circles, polygons, lines, shaded spheres and boxes, built from rectangles  |
| `pixelvid/react` or `pixelvid/vue`, and `pixelvid/player.css` | The player                                                                 |
| `pixelvid/vite`, `pixelvid/thumbnail`                         | The plugin that draws thumbnails during the build, and its types           |
| `pixelvid/canvas`                                             | A small canvas for Node that saves PNG files                               |
| `pixelvid/preview`                                            | Draws moments of a video in one picture and lists likely mistakes, in Node |

## Make a video

```ts
// rocket.ts
import { animation, HEIGHT, noise, rect, sprite, WIDTH } from 'pixelvid';
import { whoosh } from 'pixelvid/sounds';

// Each letter is a color and each dot is empty.
// prettier-ignore
const rocket = [
  '...R...',
  '..RRR..',
  '..WWW..',
  '..WBW..',
  '..WWW..',
  '.RWWWR.',
  'RRWWWRR',
];
const colors = { R: '#ff5d5d', W: '#ffffff', B: '#4fb3ff' };

export default animation({
  thumbnail: 1,
  scenes: [
    {
      seconds: 4,
      caption: 'A rocket is only\na few rectangles.',
      draw(ctx, t) {
        rect(ctx, '#1b1745', 0, 0, WIDTH, HEIGHT);
        for (let i = 0; i < 50; i++) rect(ctx, '#8f88d8', noise(i) * WIDTH, noise(i + 50) * HEIGHT, 1, 1);
        sprite(ctx, rocket, colors, 128, 120 - Math.max(0, t - 1.5) ** 3 * 14);
      },
      sounds: [{ at: 1.5, sound: whoosh, pitch: 0.6 }],
    },
  ],
  music: {
    bpm: 120,
    lead: 'C5 . E5 . G5 - E5 .',
    bass: 'C3 - G2 - C3 - G2 -',
    drums: 'k . h . s . h .',
  },
});
```

`animation` also takes:

| Option            | Default   |                                                                                                                                      |
| ----------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `width`, `height` | 256, 144  | The size of the screen in pixels. `WIDTH` and `HEIGHT` are only the defaults, so use your own numbers in `draw` if you change these. |
| `ink`             | `#14162a` | The color behind captions, in transitions and in the shadows of labels                                                               |
| `transition`      | `'cut'`   | How each scene takes over from the one before. See [below](#transitions).                                                            |
| `captionColor`    | `#ffffff` |                                                                                                                                      |
| `captionHeight`   | 34        | The height of the bar behind captions. Each line of a caption is 13 pixels.                                                          |

A wider title screen, with no caption, a stepped sky and a cat built from parts, drawn 3 times bigger:

```ts
// title.ts
import { animation, sprite, stack } from 'pixelvid';
import { bands } from 'pixelvid/shapes';

const [W, H] = [320, 150];
// prettier-ignore
const body = [
  'C...C',
  'CCCCC',
  'CECEC',
  'CCCCC',
];
// prettier-ignore
const legs = [
  [
    '.....',
    '.....',
    '.....',
    '.....',
    'C.C.C',
  ],
  [
    '.....',
    '.....',
    '.....',
    '.....',
    '.C.C.',
  ],
];
const colors = { C: '#f0a040', E: '#14162a' };

export default animation({
  width: W,
  height: H,
  scenes: [
    {
      seconds: 4,
      draw(ctx, t) {
        bands(ctx, ['#1b1745', '#3a2a70', '#7a3a80', '#d0606a'], 0, 0, W, H);
        const cat = stack(body, legs[Math.floor(t * 4) % 2]);
        sprite(ctx, cat, colors, 40 + t * 60, 130, { scale: 3, anchor: 'feet' });
        sprite(ctx, cat, colors, 280 - t * 60, 130, { scale: 3, anchor: 'feet', flip: true });
      },
    },
  ],
});
```

### Transitions

Scenes cut straight from one to the next. For something softer, set `transition` on the whole animation, on one scene, or both. A scene's own choice wins, and says how that scene _opens_.

| Transition | Looks like                                                                         |
| ---------- | ---------------------------------------------------------------------------------- |
| `'cut'`    | A smash cut: the next scene is just there. The default.                            |
| `'fade'`   | The last scene fades out to `ink`, then the next fades in. In white, it's a flash. |
| `'iris'`   | A circle closes on the last scene, then opens on the next, like an old cartoon.    |
| `'blocks'` | The next scene appears from behind big blocks of `ink`.                            |
| `'wipe'`   | The next scene uncovers itself over the last, from any side or corner.             |
| `'push'`   | The next scene slides in from a side and pushes the last one out.                  |

Write an object to change the details:

```ts
// transitions.ts
import { animation, rect, type Scene } from 'pixelvid';

const plain = (color: string): Scene => ({ seconds: 2, draw: (ctx) => rect(ctx, color, 0, 0, 256, 144) });

export default animation({
  transition: 'fade',
  scenes: [
    plain('#ff5d5d'),
    plain('#4fb3ff'), // fades, like every scene that doesn't choose
    { ...plain('#5cc46a'), transition: { type: 'wipe', from: 'topleft', seconds: 0.6 } },
    { ...plain('#ffe066'), transition: { type: 'fade', color: '#ffffff', seconds: 0.3 } },
    { ...plain('#8f88d8'), transition: 'cut' },
  ],
});
```

- `seconds` is 0.8 for a fade or an iris, half before the change and half after. It's 0.4 for the rest, all of it after. The length of the video stays the same.
- `from` is for a wipe or a push: `left`, `right` (the default), `top` or `bottom`. A wipe can also start from `topleft`, `topright`, `bottomleft` or `bottomright`.
- `color` is for a fade, an iris or blocks. It's the animation's `ink` if left out. A fade needs it written as `#rrggbb`.
- Text waits until its scene has opened.
- The first scene has nothing before it, so it opens from `ink`, and only if it has a `transition` of its own.

Before version 0.7, every scene opened with blocks. Add `transition: 'blocks'` to keep that.

### Rules that keep it working

- **The same `t` must always draw the same frame.** Work out every position from `t`. Don't remember anything between frames, and use `noise(n)` instead of `Math.random()`.
- **Put text in `caption` or `labels`**, never on the canvas, where it would be enlarged and blurry.
- **Draw with `rect` and `sprite`**, which round to whole pixels, or with the [shapes](#shapes) built from them. Scenes get only the parts of a canvas that keep edges sharp.
- **Only enlarge art by whole numbers.**

## Play it

Load the player and the animation when someone presses play, so nobody downloads them before that.

### React

```tsx
import { startAudio } from 'pixelvid';
import 'pixelvid/player.css';

async function play() {
  // Browsers only allow sound that starts from a click, so call this before waiting for anything.
  const audio = startAudio();
  const [{ PixelPlayer }, { default: rocket }] = await Promise.all([import('pixelvid/react'), import('./rocket')]);
  show(<PixelPlayer animation={rocket} title="A rocket" audio={audio} />);
}
```

### Preact

Preact uses the React player through `preact/compat`. Alias `react` and `react-dom` to it, as Preact's Vite preset already does:

```ts
// vite.config.ts
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [preact()] });
```

Then play it as in React, with `import('pixelvid/react')`. Preact is far smaller than React, so the page loads about 60 KB less.

### Vue

```vue
<script setup lang="ts">
import { startAudio, type Animation } from 'pixelvid';
import 'pixelvid/player.css';
import { shallowRef, type Component } from 'vue';

const video = shallowRef<{ player: Component; animation: Animation; audio: AudioContext }>();

async function play() {
  // Browsers only allow sound that starts from a click, so call this before waiting for anything.
  const audio = startAudio();
  const [{ PixelPlayer }, { default: animation }] = await Promise.all([import('pixelvid/vue'), import('./rocket')]);
  video.value = { player: PixelPlayer, animation, audio };
}
</script>

<template>
  <component :is="video.player" v-if="video" :animation="video.animation" :audio="video.audio" title="A rocket" />
  <button v-else @click="play">Play</button>
</template>
```

### In both

The player starts right away. To remember whether someone muted it, use `defaultMuted` and `onMutedChange` in React, or `default-muted` and `@muted-change` in Vue. To do something when it plays to the end, such as starting the next video, use `onEnded` in React or `@ended` in Vue. To save power on fast screens, `maxFps={60}` in React or `:max-fps="60"` in Vue limits how many pictures are drawn a second. To switch to another animation, give the player a new `key`.

### In a game

A few more props suit a title screen or a cutscene. In Vue, write them in kebab case, such as `unmute-on-gesture`.

| Prop              | Does                                                                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `controls`        | `false` hides the control bar, and a click on the picture no longer pauses it, so the player can sit behind a menu.                                              |
| `loop`            | Starts again from the beginning at the end, with a plain cut. `onEnded` is called on each pass.                                                                  |
| `skippable`       | Shows a button in the top right corner that jumps to the end. `onEnded` is called then too.                                                                      |
| `unmuteOnGesture` | Starts muted, then turns the sound on at the first click or key press anywhere on the page. Browsers keep a page quiet until then, so `startAudio` can wait too. |

To wait for a cutscene in story code, wrap the player in a promise that `onEnded` resolves:

```tsx
// cutscene.tsx
import { createRoot } from 'react-dom/client';
import type { Animation } from 'pixelvid';
import { PixelPlayer } from 'pixelvid/react';

/** Plays a cutscene over `element`, and resolves when it ends or is skipped. */
export function play(animation: Animation, element: HTMLElement, audio: AudioContext) {
  const root = createRoot(element);
  return new Promise<void>((resolve) =>
    root.render(
      <PixelPlayer animation={animation} title="Cutscene" audio={audio} controls={false} skippable onEnded={resolve} />,
    ),
  ).finally(() => root.unmount());
}
```

Story code then does `await play(intro, screen, audio)`. In tests, pass the story a `play` that resolves at once instead, so nothing is drawn.

### Font

No font is included. Text is drawn at multiples of 9 pixels, which suits pixel fonts made on a 9-pixel grid, such as [Monocraft](https://github.com/IdreesInc/Monocraft). Load a font with `@font-face`, then:

```css
:root {
  --pixelvid-font: Monocraft, monospace;
  --pixelvid-accent: #ff5d5d; /* the slider */
}
```

### Without a framework

`new Painter(canvas, video).draw(time)` draws any moment on a canvas. Make one painter and keep it, since it reuses its memory. It sets the canvas to the video's size, so enlarge it with CSS and `image-rendering: pixelated`. `drawFrame(ctx, video, time)` does the same on any `Ctx`, such as a canvas you also draw other things on, but is slower.

`new Soundtrack(audio, video).play(time)`, called on every frame, plays the sound that goes with it. Text isn't drawn: `sceneAt(video, time)` gives you the scene, whose `caption` and `labels` you show on top.

### Examples

[`example`](example) has four longer videos, [a rocket](example/rocket.ts), [a frog](example/frog.ts), [a jungle river](example/jungle.ts) and [a moon landing](example/landing.ts) with more detailed art, and a page that plays them in each framework. The front page explains how it all works, with demos that use no framework:

- React: [`example/react/Video.tsx`](example/react/Video.tsx)
- Vue: [`example/vue/Video.vue`](example/vue/Video.vue)
- Preact: [`example/preact/Video.tsx`](example/preact/Video.tsx)
- In a game, with a looping title screen and a cutscene the code waits for: [`example/game/Game.tsx`](example/game/Game.tsx)

They're [live here](https://chrispappas.github.io/pixelvid/). To run them yourself, clone this repository and run `npm install`, then `npm run example`.

## Shapes

`pixelvid/shapes` draws the shapes a canvas would draw with paths, as rows of whole pixels, so their edges stay sharp:

```ts
// shapes.ts
import type { Ctx } from 'pixelvid';
import { circle, ellipse, fill, line, ovoid, polygon, prism, ring, sphere, triangle } from 'pixelvid/shapes';

export function draw(ctx: Ctx) {
  fill(ctx, '#ff5d8f', circle(20, 20, 8));
  fill(ctx, '#4de1ff', ellipse(50, 20, 12, 6));
  fill(ctx, '#ffd84d', ring(80, 20, 9, 9, 2));
  fill(ctx, '#6cf08a', triangle({ x: 96, y: 30 }, { x: 108, y: 10 }, { x: 120, y: 30 }));
  fill(
    ctx,
    '#c77aa8',
    polygon([
      { x: 126, y: 30 },
      { x: 132, y: 10 },
      { x: 146, y: 14 },
      { x: 140, y: 30 },
    ]),
  );
  fill(ctx, '#ff9a3d', line(150, 10, 170, 30));
  sphere(ctx, ['#2b2466', '#4a3f9e', '#6b5cc8', '#c8c0ff'], 20, 60, 11);
  ovoid(ctx, ['#5a2a0a', '#8a4a1a', '#c87a3a', '#ffe0b0'], 50, 60, 8, 12);
  prism(ctx, { front: '#4a8fd0', top: '#9fd0ff', side: '#2a5a90' }, 70, 52, 24, 18, 16);
}
```

`bands(ctx, colors, x, y, w, h)` paints a box in stripes from top to bottom, for a sky that steps from one color to the next. `fill(ctx, dither(a, b), shape)` paints a checkerboard of two colors, which pixel art uses for a color in between.

Each shape is a `Shape`: the rows from `top` to `bottom`, and on each row the runs of pixels it fills. `fill` paints one in a color, or in the colors a `Shade` picks for each pixel, and draws neighbors of the same color as one rectangle. `shadeRound` is the shading `sphere` and `ovoid` use, lit from the top left unless you give another direction. To draw something new, write your own `Shape` or `Shade` and pass it to `fill`.

## Sound

A sound is a function that asks a synthesizer for tones and hisses. `when` is its start time:

```ts
import type { Sound } from 'pixelvid';

const laser: Sound = (s, when) => {
  s.tone(when, { freq: 1200, to: 200, seconds: 0.2 });
  s.hiss(when, { freq: 4000, seconds: 0.05, volume: 0.1 });
};
```

Each scene lists its `sounds`, and each of those can change the `pitch` and `volume`. `every(step, from, until, cue)` repeats one. Music has three parts, each a list of steps with two steps to a beat. A note is written like `C#4`, `-` holds it and `.` is silence. Drums are `k`, `s` and `h` for kick, snare and hi-hat. A part that runs out starts again.

## Thumbnails

```ts
// vite.config.ts
import { thumbnails } from 'pixelvid/vite';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [thumbnails()] });
```

```ts
import rocketImage from './rocket.ts?thumbnail';
```

The plugin draws the moment set by `thumbnail` as a PNG, without captions or labels. For TypeScript, add `pixelvid/thumbnail` to `types` in `tsconfig.json`. Colors have to be written like `#1b1745`.

To make other pictures in Node:

```ts
import { drawFrame } from 'pixelvid';
import { PixelCanvas } from 'pixelvid/canvas';

const canvas = new PixelCanvas(rocket.width, rocket.height);
drawFrame(canvas, rocket, 2.5);
writeFileSync('rocket.png', canvas.png(4)); // each pixel becomes 4x4
```

## Use it with an AI agent

The package comes with a guide for coding agents, [`skills/pixelvid/SKILL.md`](skills/pixelvid/SKILL.md). It has the rules, a complete example and a way to check frames without a browser. Agents don't look inside `node_modules` by themselves, so do one of these in your project:

- **Any agent:** add this line to your `AGENTS.md` or `CLAUDE.md`:

  ```md
  Before making or changing a pixelvid video, read node_modules/pixelvid/skills/pixelvid/SKILL.md.
  ```

- **Claude Code:** or copy it in as a skill, which loads when it's needed. Copy it again after updating pixelvid.

  ```bash
  mkdir -p .claude/skills && cp -r node_modules/pixelvid/skills/pixelvid .claude/skills/
  ```

## Benchmarks

[The benchmark page](https://chrispappas.github.io/pixelvid/bench/) plays six videos that get harder for the engine, from one label up to a rectangle for every pixel. For each one it shows:

- a live frame-rate meter
- the frame rate and slowest 5% of draw times
- a graph of the time to draw each frame
- results to copy as JSON

A summary and charts collect them at the bottom. Run it in your own browser with `npm run example`, then open `/bench/`.

### Compare releases

`npm run bench` plays the same videos in headless Chromium with this checkout and with the previous release, taking turns, five times each. It writes the medians to `bench/results/<version>.json`. Machines differ and CI is noisy, so the number to trust is how each release compares with the one before it, measured together. The page's history chart chains those comparisons across releases.

| Option             |                                                                                                                                                      |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--baseline 0.1.0` | Compare with a chosen release, or `none` to skip the comparison                                                                                      |
| `--runs 3`         | Fewer runs are quicker but noisier. A full run takes about 10 minutes                                                                                |
| `--only plasma`    | Only some videos, by id, separated by commas                                                                                                         |
| `--gpu --out file` | Draw with your graphics card, and save the results somewhere else. Without it, everything is drawn by the processor, so that machines compare better |

Pass options after `--`, as in `npm run bench -- --runs 1`.

### The same everywhere

`npm run bench:docker` runs the benchmark inside the Playwright container image that matches the pinned Playwright version, so every machine uses the same browser, fonts and rendering. It works with Docker, or with Podman behind a `docker` command, such as the `podman-docker` package, rootless included.

Pushing a release tag runs it on GitHub and opens a pull request with the new results, which merges itself once you approve its CI run and it passes, adding the release to the history.

## Work on it

Needs Node 22.18 or newer. `npm test` builds the package, checks its types and runs the tests. [AGENTS.md](AGENTS.md) explains where things are and what to keep true, for people as well as agents. See [PUBLISHING.md](PUBLISHING.md) for releases.

## License

[MIT](LICENSE)
