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
| `pixelvid/motion`, `pixelvid/particles`                       | Paths and easings; smoke, sparks, confetti and weather                     |
| `pixelvid/light`, `pixelvid/scenery`                          | Glows, beams and darkness; skies, land, cities, trees and water            |
| `pixelvid/vite`, `pixelvid/thumbnail`                         | The plugin that draws thumbnails during the build, and its types           |
| `pixelvid/vite`, `pixelvid/sprite`                            | The plugin that turns PNG files into sprites, and its types                |
| `pixelvid/register`, `pixelvid/png`                           | The same for Node, and the functions behind it                             |
| `pixelvid/export`                                             | Saves a video as an MP4 file, in the browser                               |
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

For people who have asked their device for less motion, the player cuts between scenes instead of wiping, pushing or closing a circle. Fades stay. Everything inside a scene still moves, so if a video starts by itself or repeats, check `matchMedia('(prefers-reduced-motion: reduce)')` and show its thumbnail instead.

### Only play videos you trust

A video is code. Playing one, or drawing its thumbnail or preview, runs it with everything your page or your build can reach. Treat a video from someone else, or one an AI wrote, like any other code you'd add to your project: read it first. If your site plays videos that its visitors make, run them in a sandboxed `<iframe>` on another origin, so they can't touch the page, and stop the ones that never finish drawing.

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

[`example`](example) has longer videos, [a rocket](example/rocket.ts), [a frog](example/frog.ts), [a jungle river](example/jungle.ts), [a moon landing](example/landing.ts) with more detailed art, [two newts](example/newt.ts) with moving joints, and [a penguin on a sled](example/sled.ts) in the snow. There is also a page that plays them in each framework. The front page explains how it all works, with demos that use no framework:

- React: [`example/react/Video.tsx`](example/react/Video.tsx)
- Vue: [`example/vue/Video.vue`](example/vue/Video.vue)
- Preact: [`example/preact/Video.tsx`](example/preact/Video.tsx)
- In a game, with a looping title screen and a cutscene the code waits for: [`example/game/Game.tsx`](example/game/Game.tsx)

They're [live here](https://chrispappas.github.io/pixelvid/). To run them yourself, clone this repository and run `npm install`, then `npm run example`.

## Sprites from PNG files

Small sprites are easy to type. For bigger, more detailed ones, draw them in a pixel-art editor and import the PNG:

```ts
// vite.config.ts
import { sprites, thumbnails } from 'pixelvid/vite';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [thumbnails(), sprites()] });
```

```ts
import { sprite } from 'pixelvid';
import { frameAt } from 'pixelvid/motion';
import ship from './ship.png?sprite';
import walk from './walk.png?frame=32x32&sprite';

sprite(ctx, ship.art, ship.colors, 128, 60);
sprite(ctx, frameAt(walk.frames, t, 8), walk.colors, x, 120, { anchor: 'feet' });
```

- The picture becomes rows of letters while building, with every color it had, so the page doesn't load an image file. `width` and `height` are the size of a frame.
- `frame=32x32` cuts a sheet into `frames`, left to right and then top to bottom. Empty ones at the end are left out. Keep `sprite` last, so TypeScript recognizes it.
- For TypeScript, add `pixelvid/sprite` to `types` in `tsconfig.json`.
- Save the PNG at its real size, one pixel for each pixel of the art, and not interlaced. Photos and smooth drawings have thousands of colors, which makes a big download: reduce the colors first. For an SVG, export a small PNG.
- For a large sprite that's drawn many times, `bake((ctx) => sprite(ctx, ship.art, ship.colors, 0, 0))` once, then draw that.
- To run a video that imports a PNG in Node, such as for `preview`, use `node --import pixelvid/register preview.ts`. Thumbnails need nothing extra.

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

### Characters with joints

`limb` is a round-ended line that tapers from joint to joint, for legs, necks and bodies, and `curl` is one that bends smoothly, for tails. Move the joints from frame to frame and the character moves. Shapes like these take a while to work out, so `bake` draws each frame once and keeps its pixels:

```ts
// newt.ts
import { animation, type Ctx } from 'pixelvid';
import { bake, circle, curl, fill, joined, limb, outline, overlap, shadeSolid } from 'pixelvid/shapes';

const skin = ['#1d5c63', '#2a8a86', '#3fb8a0', '#8fe6bd'];
const FRAMES = 12;

/** One frame of a walking newt, facing right, with the ground at y = 0. */
function newt(ctx: Ctx, frame: number) {
  const turn = (frame / FRAMES) * Math.PI * 2;
  const sway = Math.sin(turn) * 2;
  const leg = (x: number, phase: number) => {
    const step = Math.sin(turn + phase) * 5;
    const lift = Math.max(0, Math.cos(turn + phase)) * 3;
    return limb({ x, y: -8, r: 2.5 }, { x: x + step / 2 - 2, y: -4, r: 1.5 }, { x: x + step, y: -1 - lift, r: 1 });
  };
  for (const far of [leg(-9, Math.PI), leg(11, 0)]) fill(ctx, skin[0], far);
  const tail = curl({ x: -12, y: -9, r: 4 }, { x: -24, y: -6 + sway, r: 3 }, { x: -38, y: -9 - sway, r: 0.5 });
  const body = joined(
    tail,
    limb({ x: -12, y: -9, r: 5 }, { x: 10, y: -10, r: 5 }, { x: 21, y: -13, r: 5 }, { x: 26, y: -12, r: 3 }),
  );
  fill(ctx, shadeSolid(body, skin, { x: -0.5, y: -1 }), body);
  fill(ctx, '#ff9a5c', overlap(limb({ x: -12, y: -4, r: 2 }, { x: 22, y: -7, r: 2 }), body));
  for (const near of [leg(-12, 0), leg(8, Math.PI)]) fill(ctx, shadeSolid(near, skin), near);
  fill(ctx, '#0b1a2a', circle(23, -15, 1));
}

const walk = Array.from({ length: FRAMES }, (_, frame) =>
  bake((ctx) => {
    const picture = bake((inner) => newt(inner, frame));
    fill(ctx, '#0b1a2a', outline(picture));
    picture.draw(ctx, 0, 0);
  }),
);

export default animation({
  scenes: [
    {
      seconds: 4,
      draw(ctx, t) {
        const frame = walk[Math.floor(t * 14) % FRAMES];
        frame.draw(ctx, 40 + t * 30, 70);
        frame.draw(ctx, 216 - t * 30, 120, {
          flip: true,
          recolor: (color) => (color === '#ff9a5c' ? '#ffd84d' : color),
        });
      },
    },
  ],
});
```

- `joined(...shapes)` makes one shape of several, so they share their shading and outline. `overlap(shape, other)` keeps only the part inside the other, for a belly or a stripe.
- `outline(shape)` is the pixels just outside a shape, and `outline(shape, { inside: true })` the ones just inside its edge.
- `shadeSolid(shape, colors, light?)` shades an ellipse, a limb, a curl, or a few of them joined.
- `bake(draw)` keeps anything you can draw, not only shapes. Its `draw(ctx, x, y, { flip, turn, recolor })` puts the picture's 0, 0 at x, y. `flip` mirrors it around that point, `turn` [turns it](#turning), and `recolor` swaps its colors. What it returns is also a `Shape`, so `outline` and `overlap` work on it. Use solid colors in it, and bake outside your scenes, not each time one draws.

[`example/newt.ts`](example/newt.ts) takes this further, with a second newt made by recoloring the first.

### Turning

`sprite` and baked pictures take a `turn`, in degrees counterclockwise, so 90 points something that faced right up. The art is redrawn in whole pixels at the new angle, never blurred:

```ts
// plane.ts
import { animation, HEIGHT, rect, sprite, WIDTH } from 'pixelvid';
import { heading } from 'pixelvid/motion';

// prettier-ignore
const plane = [
  '..KK......',
  'K..KRK....',
  'KRRRRRRWWK',
  'K..KRK....',
  '..KK......',
];
const colors = { K: '#181428', R: '#e0483c', W: '#f4f4ff' };
const circling = (t: number) => ({ x: 128 + Math.cos(t * 2) * 60, y: 72 - Math.sin(t * 2) * 40 });

export default animation({
  scenes: [
    {
      seconds: 4,
      draw(ctx, t) {
        rect(ctx, '#8accf4', 0, 0, WIDTH, HEIGHT);
        const { x, y } = circling(t);
        // It faces where it will be a moment later.
        sprite(ctx, plane, colors, x, y, { scale: 2, turn: heading(circling(t), circling(t + 0.02)) });
      },
    },
  ],
});
```

A sprite turns around its `anchor`, so `feet` makes it topple over from where it stands. A baked picture turns around its 0, 0, so put that at the hub of a wheel or the top of a pendulum. Anything flipped is flipped first. Turns of 90, 180 and 270 degrees are exact copies. In between, details one pixel wide can break up, so make art that turns a little bigger and bolder. Outlines stay cleaner if you bake the turned picture and outline that.

[`example/airmail.ts`](example/airmail.ts) has a plane looping the loop, a tumbling crate, a swinging parachute and a windmill.

## Motion and particles

`pixelvid/motion` moves things from place to place, and `pixelvid/particles` draws lots of small ones:

```ts
// comet.ts
import { animation, HEIGHT, rect, WIDTH } from 'pixelvid';
import { follow } from 'pixelvid/motion';
import { dust, emit, fall, snow, sparks } from 'pixelvid/particles';

const HIT = 1.5;
const path = [
  { at: 0, x: 20, y: 40 },
  { at: HIT, x: 170, y: 120, ease: 'in' as const },
];

export default animation({
  scenes: [
    {
      seconds: 4,
      draw(ctx, t) {
        rect(ctx, '#141a3c', 0, 0, WIDTH, HEIGHT);
        fall(ctx, { ...snow, wind: 12 }, t);
        // A trail: each particle starts from where the comet was at the time.
        emit(ctx, { ...sparks, count: undefined, rate: 60, over: HIT }, (at) => follow(path, at), t);
        emit(ctx, { ...dust, ground: 120 }, { x: 170, y: 120 }, t - HIT);
        const { x, y } = follow(path, t);
        if (t < HIT) rect(ctx, '#ffffff', x - 2, y - 2, 4, 4);
      },
    },
  ],
});
```

- `follow(keys, t)` works on any numbers in the keys. `ease` is how to get to that key: `linear` (the default), `in`, `out`, `both`, `back`, `elastic`, `bounce`, or a function of your own. The same ones are in `easings`.
- `frameAt(frames, t, perSecond)` picks a sprite's frame, and `wrap(n, size)` brings what leaves one side back on the other.
- `emit(ctx, emitter, from, t)` draws particles, `t` seconds after they start. `smoke`, `sparks`, `dust` and `confetti` are plain objects, so copy one to change it, or write your own.
- `fall(ctx, weather, t)` draws `snow` or `rain` that never stops, or `embers` or `bubbles` that rise. A `speed` below 0 is what makes them go up. On a screen of another size, pass its `width` and `height`.

Nothing is remembered between frames, so jumping to any moment shows the right picture. [`example/sled.ts`](example/sled.ts) uses all of it.

## Light and scenery

`pixelvid/scenery` draws places, and `pixelvid/light` lights them:

```ts
// lake.ts
import { animation, noise, WIDTH, type Ctx } from 'pixelvid';
import { glow, gradient } from 'pixelvid/light';
import { hills, mountains, pine, scatter, stars, water } from 'pixelvid/scenery';
import { circle, fill } from 'pixelvid/shapes';

const LAKE = 96;
const pines = { trunk: '#1a1a34', leaves: ['#14283c', '#1f3f50'], snow: '#9fb4dc' };

function above(ctx: Ctx, t: number) {
  gradient(ctx, ['#0b1030', '#2a2a60', '#7a4a80'], 0, 0, WIDTH, LAKE);
  stars(ctx, { height: 70 }, t);
  glow(ctx, ['#a8bcff28', '#d0dcff50'], 190, 50, 34);
  fill(ctx, '#f4f2dc', circle(190, 50, 8));
  const peaks = mountains({ y: 92, height: 44, scroll: t * 2, bottom: LAKE });
  fill(ctx, '#4a4a80', peaks);
  fill(ctx, '#363868', peaks.shade);
  fill(ctx, '#d4dcf8', peaks.crest(6));
}

export default animation({
  scenes: [
    {
      seconds: 6,
      draw(ctx, t) {
        above(ctx, t);
        water(ctx, { y: LAKE, colors: ['#4a3a70', '#141838'], glint: '#c8d0ff', reflect: (to) => above(to, t) }, t);
        // The bank moves faster than the mountains, because it's nearer. The trees move with it.
        const scroll = t * 24;
        const bank = hills({ y: 136, height: 14, scroll });
        fill(ctx, '#0e1626', bank);
        scatter({ every: 26, amount: 0.7, scroll }, (x, i) => pine(ctx, pines, x, bank.at(x) + 1, 24 + noise(i) * 16));
      },
    },
  ],
});
```

- `hills`, `mountains` and `skyline` are shapes, so paint them with `fill`. `y` is the lowest their tops get, `height` is how far they rise above it, and `scroll` is how far they have moved. `at(x)` is the y of the top at x, to stand things on. `crest(depth)` is the top of them, for snow or grass. Mountains have a `shade` side, and a skyline has `windows(0.4)`, with 4 in 10 of the lights on.
- `scatter(options, draw)` calls `draw(x, index)` for each thing along a layer. `pine` and `tree` stand on x, y.
- `clouds` drift, `stars` twinkle, and `cloud` is a single one, as a shape.
- `water` can show what's above it, upside down and in waves. Put your sky and land in a function, call it, and pass it again as `reflect`.
- `glow(ctx, colors, x, y, rx, ry?)` is light around something, and `beam(ctx, colors, from, to)` is a spotlight or a headlight. `from` and `to` are `{ x, y, r }`. Their colors go from the edge to the middle. See-through ones, such as `#ffd07040`, light up what's behind them.
- `darkness(ctx, '#060818d0', lights)` covers the scene in the dark, apart from a hole around each `{ x, y, r }`. Multiply `r` by `flicker(t)` for a flame.
- `gradient` is like `bands`, with colors that melt into each other. `fill(ctx, blend(colors, at), shape)` does that in any direction, `thin(shape, 0.3)` keeps 3 in 10 of a shape's pixels, and `mix(a, b, 0.5)` is the color between two.

[`example/train.ts`](example/train.ts) uses all of it, for a train that goes from a lake at sunset, through snow and a tunnel, to a city.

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

## Save it as an MP4

To share a video where code can't run, such as in slides or on social media, make a file of it in the browser:

```ts
// save.ts
import { exportVideo } from 'pixelvid/export';
import video from './rocket.ts';

export async function save(button: HTMLButtonElement) {
  const file = await exportVideo(video, {
    onProgress: (done) => (button.textContent = `${Math.floor(done * 100)}%`),
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'rocket.mp4';
  link.click();
}
```

It has the captions, labels, music and effects, and it's usually ready in less time than the video takes to play. All of these are optional:

- `scale` is how wide each pixel of the art is. It's the biggest even number that fits in 1920x1080 if left out. Video keeps color at half the size, so odd numbers blur the edges between colors a little.
- `fps` is 30 if left out. `bitrate` is the bits a second for the picture.
- `font` is the CSS name of a font. It's the page's `--pixelvid-font` if left out.
- `sound: false` leaves out the sound.
- `signal`, from an `AbortController`, stops it.

It uses the browser's own encoders, on a page with HTTPS or on localhost. The picture is H.264 where the browser has it, and VP9 where it doesn't. The sound is AAC or Opus in the same way, and some programs can't play Opus in an MP4: if a file comes out silent, make it again in another browser.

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

[The benchmark page](https://chrispappas.github.io/pixelvid/bench/) plays twelve videos, most of them harder on the engine than a real one: a rectangle for every pixel, shapes shaded on every frame, thousands of particles, and scenery and light over the whole screen. For each one it shows:

- a live frame-rate meter
- the frame rate and slowest 5% of draw times
- a graph of the time to draw each frame
- results to copy as JSON

A summary and charts collect them at the bottom. Run it in your own browser with `npm run example`, then open `/bench/`.

### Compare releases

`npm run bench` plays the same videos in headless Chromium with this checkout and with the previous release, taking turns, five times each. It writes the medians to `bench/results/<version>.json`. Machines differ and CI is noisy, so the number to trust is how each release compares with the one before it, measured together. The page's history chart chains those comparisons across releases. A video that needs something the earlier release doesn't have is timed on its own, and compared from the next release on.

| Option             |                                                                                                                                                      |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--baseline 0.1.0` | Compare with a chosen release, or `none` to skip the comparison                                                                                      |
| `--runs 3`         | Fewer runs are quicker but noisier. A full run takes about 15 minutes                                                                                |
| `--only plasma`    | Only some videos, by id, separated by commas                                                                                                         |
| `--gpu --out file` | Draw with your graphics card, and save the results somewhere else. Without it, everything is drawn by the processor, so that machines compare better |

Pass options after `--`, as in `npm run bench -- --runs 1`.

### The same everywhere

`npm run bench:docker` runs the benchmark inside the Playwright container image that matches the pinned Playwright version, so every machine uses the same browser, fonts and rendering. It works with Docker, or with Podman behind a `docker` command, such as the `podman-docker` package, rootless included.

Pushing a release tag runs it on GitHub and opens a pull request with the new results, which merges itself once you approve its CI run and it passes, adding the release to the history.

## Work on it

Needs Node 22.18 or newer. `npm test` builds the package, checks its types and runs the tests. [AGENTS.md](AGENTS.md) explains where things are and what to keep true, for people as well as agents. See [CHANGELOG.md](CHANGELOG.md) for what changed in each version, and [PUBLISHING.md](PUBLISHING.md) for how releases are made.

## License

[MIT](LICENSE)
