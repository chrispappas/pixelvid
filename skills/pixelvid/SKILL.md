---
name: pixelvid
description: How to make, change, play and check pixel-art videos with the pixelvid npm package. Use when code imports pixelvid or pixelvid/*, or when asked for a pixelvid animation, its sound or music, its React or Vue player, or its thumbnails.
---

# Working with pixelvid

A pixelvid video is a TypeScript module whose default export is `animation({...})`. Code draws every frame on a small canvas and makes every sound. There are no media files.

The types in `node_modules/pixelvid/dist/*.d.ts` are the exact reference. The README covers setup. Full examples: https://github.com/chrispappas/pixelvid/tree/main/example

## Rules

1. **The same `t` must always draw the same frame.** `t` is seconds since the _scene_ began. Work out everything from `t`. No `Math.random()` (use `noise(n)`), no `Date`, no variables that change between frames.
2. **Paint the whole screen every frame**, starting with a background `rect`. Nothing is cleared for you.
3. **Draw only with `rect` and `sprite`**, plus `ctx.save`, `restore`, `translate` and `scale`, or the shapes in `pixelvid/shapes`, which are built from them. The `Ctx` type has nothing else: no paths, arcs, rotation, gradients, images or `globalAlpha`. PNG files can be [imported as sprites](#layout). For light and shade, use [`pixelvid/light`](#light).
4. **Never draw text as art.** Use `caption` and `labels`.
5. **Enlarge by whole numbers only.** `translate` by whole pixels: round first, because only `rect` and `sprite` round for you. `scale(-1, 1)` flips.
6. **Write colors as `#rrggbb`**, or `#rrggbbaa` for see-through light. Thumbnails and Node previews reject anything else.

## A complete video

```ts
// flower.ts
import { animation, clamp, ease, every, HEIGHT, noise, rect, sprite, WIDTH, type Ctx, type Music } from 'pixelvid';
import { boing, splash, tada } from 'pixelvid/sounds';

// Rows must be the same length. Each letter is a color in the palette, and "." is empty.
// prettier-ignore
const flower = [
  '.PP.PP.',
  'PPPPPPP',
  '.PYYYP.',
  'PPYYYPP',
  '.PYYYP.',
  'PPPPPPP',
  '.PP.PP.',
];
const colors = { P: '#ff8ad1', Y: '#ffd84d' };
const GROUND = 124;
const BLOOM = 1; // shared by the drawing and the sound, so they stay in time

function sky(ctx: Ctx) {
  rect(ctx, '#7cc7f2', 0, 0, WIDTH, HEIGHT);
  rect(ctx, '#58a85c', 0, GROUND, WIDTH, HEIGHT - GROUND);
}

/** Enlarged 4 times, with its middle at x, y. */
function bloom(ctx: Ctx, x: number, y: number) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(4, 4);
  sprite(ctx, flower, colors, 0, 0);
  ctx.restore();
}

const music: Music = {
  bpm: 110,
  lead: 'C5 - E5 . G5 . E5 . F5 - D5 . E5 - . .',
  bass: 'C3 . G2 . C3 . G2 . F2 . G2 . C3 . . .',
  drums: 'k . h . s . h .',
};

export default animation({
  thumbnail: 6, // seconds from the start of the whole video
  scenes: [
    {
      seconds: 4,
      caption: 'A seed only needs\na little rain.',
      draw(ctx, t) {
        sky(ctx);
        for (let i = 0; i < 40; i++)
          rect(ctx, '#3d7fb8', noise(i) * WIDTH, 34 + ((noise(i + 40) * 86 + t * 120) % 86), 1, 4);
        const height = ease(t, 1, 3) * 30;
        rect(ctx, '#2f7d3a', 128, GROUND - height, 4, height);
      },
      sounds: every(0.5, 0, 4, { sound: splash, volume: 0.3 }),
    },
    {
      seconds: 4,
      caption: 'And then...',
      draw(ctx, t) {
        sky(ctx);
        rect(ctx, '#2f7d3a', 128, GROUND - 30, 4, 30);
        const jump = Math.sin(clamp((t - BLOOM) / 0.5) * Math.PI) * 8;
        if (t >= BLOOM) bloom(ctx, 128, GROUND - 34 - jump);
      },
      labels: (t) => (t > 1.6 ? [{ text: 'Hello!', x: 190, y: 80, size: 18, color: '#ffe066' }] : []),
      sounds: [
        { at: BLOOM, sound: boing },
        { at: BLOOM + 0.5, sound: tada, volume: 0.7 },
      ],
    },
  ],
  music,
});
```

## Layout

- The screen is 256x144 unless you pass `width` and `height`. `WIDTH` and `HEIGHT` are only those defaults. 0, 0 is the top left.
- Write a sprite one row per line, so it looks like the picture, and put `// prettier-ignore` on the line above it. Otherwise formatters squash it onto one line. Frames of a sprite get the same treatment, with each frame split into rows.
- `rect(ctx, color, x, y, w, h)` is placed by its top left corner. `sprite(ctx, rows, colors, x, y)` is placed by its **middle**. With an odd number of columns, the middle one starts at x. Its last argument takes `{ scale, flip, turn, anchor }`: `scale: 3` draws each pixel 3x3, `flip: true` mirrors it so one sprite faces both ways, and `anchor: 'topleft'` or `'feet'` (the middle of the bottom edge) places it by another point. `turn` is [below](#motion).
- For detailed sprites, import a PNG: `import walk from './walk.png?frame=32x32&sprite'`, then `sprite(ctx, frameAt(walk.frames, t, 8), walk.colors, x, y)`. Without `frame=32x32&`, use `ship.art` and `ship.colors`. It needs `sprites()` from `pixelvid/vite` in the Vite plugins, and `pixelvid/sprite` in `types` in `tsconfig.json`. Run the preview with `node --import pixelvid/register preview.ts`. PNG only, saved at one pixel for each pixel of the art.
- `stack(...sprites)` lays sprites over one another by their top left corners, later ones on top, with `.` letting lower ones show through. Build a character from a body and swappable legs this way.
- A caption covers the **top 34 pixels**, so keep action below y = 34. Leave `caption` out for a title scene.
- The player's controls cover about the bottom 15 pixels, or nearly 30 on a phone, while someone points at it. Don't put anything vital there.
- A caption has at most 2 lines, split with `\n`, of about 40 characters. It types out at 32 characters a second, so leave time to read it: about 3 seconds for a few words, 5 for one full line and 7 for two.
- A label's `x` is its middle (the screen's middle if left out) and its `y` is its baseline. Use a `size` of 9, 18 or 27. It is about `text.length * 6 * size / 9` pixels wide, so keep `x` at least half of that from both edges. Give dark text a light `shadow`.

## Transitions

Scenes cut from one to the next. `transition` on the animation changes that for every scene but the first, and on a scene it changes how that scene opens. Stay with cuts, or one other kind, unless a change of place, time or mood calls for more.

- By name: `'cut'`, `'fade'` (out to `ink`, then in), `'iris'` (a circle closes, then opens), `'blocks'`, `'wipe'` (uncovers the next scene over the last) or `'push'` (slides the last scene out).
- With options: `{ type: 'fade' | 'iris' | 'blocks', seconds?, color? }`, `{ type: 'wipe', seconds?, from? }` or `{ type: 'push', seconds?, from? }`. `from` is `left`, `right` (the default), `top` or `bottom`, or for a wipe also `topleft`, `topright`, `bottomleft` or `bottomright`. A flash is `{ type: 'fade', color: '#ffffff', seconds: 0.3 }`. Never flash a quarter of the screen or more over 3 times in a second: it can cause seizures.
- A fade or an iris lasts 0.8 seconds: the last 0.4 of one scene and the first 0.4 of the next. The rest last 0.4 (`WIPE_SECONDS`), at the start of the next scene, with the last scene still on its final frame. None of them change the length of the video.
- Labels and typing wait until the scene has opened, so start important action and give captions time after that. Don't put anything vital at the end of a scene before a fade or an iris.

## Shapes

`pixelvid/shapes` builds round and slanted things from 1-pixel rows. Use it instead of writing your own:

- `fill(ctx, color, shape)` paints any shape. `color` can also be a function of `x, y` that returns a color, for shading.
- Shapes: `circle(cx, cy, r)`, `ellipse(cx, cy, rx, ry)`, `ring(cx, cy, rx, ry, thickness?)`, `frame(x, y, w, h, thickness?)`, `triangle(a, b, c)`, `polygon(points)` and `line(x0, y0, x1, y1)`. Points are `{ x, y }`.
- A circle of radius `r` is `2 * r + 1` pixels across. Polygon corners sit between pixels, like `rect`'s, so a polygon from 0 to 10 covers the same pixels as a `rect` 10 wide.
- Shaded, with colors from darkest to lightest: `sphere(ctx, colors, cx, cy, r)`, `ovoid(ctx, colors, cx, cy, rx, ry)`, and `prism(ctx, { front, top, side }, x, y, w, h, depth)` for a box. Light comes from the top left. Pass `{ x, y }` as the last argument to move it.
- `bands(ctx, colors, x, y, w, h)` paints stripes from top to bottom, for a stepped sky. `fill(ctx, dither(a, b), shape)` is a checkerboard of two colors, for a color between them.
- A new shape is `{ top, bottom, row(y) }`, where `row` returns the `[from, to]` runs it fills on that row, both ends filled.
- Characters with joints: `limb(...joints)` is a tapering, round-ended line for legs and bodies, and `curl(...joints)` bends smoothly for tails. Joints are `{ x, y, r }`. Work the joints out from the frame number, with the ground at y = 0.
- `joined(...shapes)` is several shapes as one, `overlap(shape, other)` the part of one inside another, and `outline(shape)` the pixels just outside it (`{ inside: true }`: just inside its edge). `shadeSolid(shape, colors, light?)` shades ellipses, limbs and curls, joined or not.
- `bake(draw)` draws once and keeps the pixels. Make one for each frame **outside** the scenes, such as `const walk = [0, 1, 2, 3].map((i) => bake((ctx) => newt(ctx, i)))`, then in a scene `walk[Math.floor(t * 8) % 4].draw(ctx, x, y, { flip, turn, recolor })`. Solid colors only. Shading or outlining limbs every frame without it is slow.

## Motion

- `clamp(n, min = 0, max = 1)`, `ease(t, start, seconds)` from 0 to 1 slowing down at the end, `noise(n)` from 0 to 1 and always the same for the same n.
- Something that happens at `T`: `clamp((t - T) / seconds)`. Back and forth: `Math.sin(t * speed)`. Hop: `Math.abs(Math.sin(t * speed))`. Thrown: `y - age * 110 + age * age * 120`.
- Two-pose sprite: `frameAt(poses, t, 5)`, from `pixelvid/motion`, changes 5 times a second. `{ loop: false }` stays on the last one.
- Along a path: `follow(keys, t)` from `pixelvid/motion`, with keys like `[{ at: 0, x: 10, y: 90 }, { at: 2, x: 80, y: 90, ease: 'both' }]`. It gives back every number but `at`. `ease` is how it gets to that key: `linear` (the default), `in`, `out`, `both`, `back`, `elastic`, `bounce`, or your own function. In keys kept in a variable, write `'both' as const`. For a jump, give x and y their own keys, with y going up on `'out'` and down on `'in'`.
- Turning: `sprite(ctx, art, colors, x, y, { turn: 30 })` and `picture.draw(ctx, x, y, { turn: 30 })` turn art counterclockwise, in degrees, after any flip: 90 points something that faced right up. A sprite turns around its `anchor` and a baked picture around its 0, 0. For clockwise, use a number below 0. Never use `ctx.rotate`. Details one pixel wide can break up, so make art that turns at least about 12 pixels across, with bold shapes.
- To face the way something moves: `turn: heading(at(t), at(t + 0.02))`, with `heading` from `pixelvid/motion`. Rolling without slipping: `turn: (-distance / radius) * (180 / Math.PI)`. Swinging: `turn: Math.sin(t * 3) * 20`, held by the top.
- `easings.bounce(clamp((t - T) / seconds))` uses one by itself. `wrap(n, size)` brings something that leaves one side back on the other.
- Many of something: use [particles](#particles) if they fit. Otherwise loop over `i`, and use `noise(i)`, `noise(i + 100)` and so on for each one's position, speed and delay.

## Particles

From `pixelvid/particles`. Use these instead of writing your own loops:

- `emit(ctx, sparks, { x, y }, t - HIT)` draws a burst that starts at `HIT`. Ready-made: `smoke` (keeps coming), `sparks`, `dust` and `confetti`. Change one by copying it: `{ ...smoke, wind: 12, colors: ['#ffffff'] }`.
- The time counts from when it starts, and before 0 there is nothing. For smoke that has been rising for a while, pass `t + 10`.
- For a trail, pass a function of time in place of the point: `emit(ctx, trail, (at) => follow(path, at), t)`.
- An emitter needs `colors` (gone through with age, or one each with `mixed: true`), `life` in seconds, and either `count` (a burst, or spread `over` some seconds) or `rate` a second (endless, or for `over` seconds). To turn a burst into a stream, set `count: undefined, rate: 20`. Optional: `angle` (0 is right, 90 is up), `spread` (360 is every way), `speed`, `drag`, `gravity`, `wind`, `sway`, `size` (a list grows and shrinks), `width` and `height` of the area they start in, `ground` (the y they land on), `seed`, and `draw(ctx, { x, y, age, index, color, size })` to draw a sprite for each. `life` and `speed` can be `[least, most]`.
- `fall(ctx, snow, t)` draws weather that is already falling. Ready-made: `snow`, `rain`, and `embers` and `bubbles`, which rise. Change `count`, `speed`, `wind`, `size`, `colors`, `hollow` (rings, for bubbles) and, for rain, `length`. A `speed` below 0 goes up: `speed: [-10, -28]`. On a screen that isn't 256x144, pass its `width` and `height`. For depth, draw some before the characters and some after, with another `seed`.

## Scenery

From `pixelvid/scenery`. Use these for skies, land and water instead of writing your own loops. Draw from the far things to the near ones:

- Land is a shape, to paint with `fill`: `hills({ y, height })`, `mountains({ y, height })` and `skyline({ y, height: [20, 50] })`. `y` is the lowest the top gets, and `height` is how far it rises above. Optional: `length` (how far apart, or how wide the buildings are), `scroll`, `bottom`, `x`, `width`, `seed`.
- Each has `at(x)`, the y of its top, to stand things on, and `crest(depth)`, a shape along its top, for snow or grass. `mountains` also has `shade`, the side away from the light, and `skyline` has `windows(0.4)`, a shape of the windows with 4 in 10 lit.
- For depth, give each layer its own `scroll`, faster the nearer it is: `t * 4`, `t * 12`, `t * 40`.
- `scatter({ every, amount?, scroll? }, (x, index) => ...)` calls back for each thing along a layer. Give it the same `scroll` as the land. Vary things with `noise(index)`, never with `x`, which changes.
- `pine(ctx, { trunk, leaves, snow? }, x, y, height)` and `tree(ctx, { trunk, leaves, snow? }, x, y, height, seed?)`, with the foot at x, y and `leaves` from darkest to lightest. They're kept after the first time, so use whole heights and a few seeds, not ones that change every frame.
- `stars(ctx, { colors?, count?, twinkle?, scroll?, x?, y?, width?, height? }, t)` and `clouds(ctx, { colors?, count?, size?, speed?, y? }, t)`. Colors go from faint or dark to light. `cloud(x, y, width, seed?)` is one cloud, as a shape.
- `water(ctx, { y, colors, glint?, reflect?, clear?, waves?, height? }, t)`. For a reflection, put the sky and land in a function, call it, and pass it as `reflect` too. Draw boats and the near bank after the water.
- On a screen that isn't 256x144, pass `width` to all of them, and `bottom` to land.

## Light

From `pixelvid/light`. Draw light after the things it falls on. Colors go from the edge of the light to its middle:

- `glow(ctx, ['#ffd07030', '#fff0c070'], x, y, rx, ry?)` around a lamp, a window or the moon. With a small `ry` it's a pool of light on the ground.
- `beam(ctx, colors, { x, y, r }, { x, y, r }, { fade? })` is a spotlight, a headlight or a sunbeam. It fades out by its end. `fade: 0` keeps it bright.
- `darkness(ctx, '#060818d0', [{ x, y, r }], { x?, y?, width?, height? })` makes it night, or a cave, apart from the lights. Draw it over the scene, then a small `glow` on each light. For a flame, multiply `r` by `flicker(t, seed)`.
- `gradient(ctx, colors, x, y, w, h)` is a sky whose colors melt into each other from top to bottom. `fill(ctx, blend(colors, (x, y) => 0 to 1), shape)` does it in any direction.
- `thin(shape, 0.3)` keeps 3 in 10 of a shape's pixels, for mist, fading or texture. `mix(a, b, 0.5)` is the color between two.

## Sound

A scene's `sounds` is a list of `{ at, sound, pitch?, volume? }`, with `at` in seconds from the start of the scene. `pitch: 2` is twice as high. `every(step, from, until, cue)` repeats one, stopping before `until`.

Ready-made, from `pixelvid/sounds`:

- Gross: `squelch plop burp raspberry toot slurp giggle wee munch gulp fizz gargle`
- Rubbing: `scrub twang scrape splash`
- Cartoon: `ding boing whoosh clonk crackle tada tick wahWah`

To make one, build it from tones (oscillators) and hisses (filtered noise). Start everything from `when`, not 0:

```ts
// zap.ts
import type { Sound } from 'pixelvid';

export const zap: Sound = (s, when) => {
  s.tone(when, { freq: 900, to: 120, seconds: 0.25, wave: 'sawtooth', volume: 0.3, wobble: [30, 40], muffle: 2000 });
  s.hiss(when + 0.05, { freq: 3000, to: 800, seconds: 0.2, volume: 0.2, focus: 3, flutter: 40 });
};
```

`freq` and `seconds` are required, and `freq` and `to` must be above 0. The rest is optional: `volume` is 0.3, `wave` is `square` and `focus` is 1 unless you set them. Use a volume of about 0.3 to 0.6 for a main effect and 0.1 to 0.2 for a detail. `wobble` is [times a second, Hz]. `focus` runs from 1 (airy) to 8 and up (wet).

## Music

`music` is optional and plays across every scene until the video ends. If you add it, `lead`, `bass` and `drums` are all required. Each is a list of steps separated by spaces, with two steps to a beat. Use `'.'` for a silent part.

- Notes: `C4`, `C#4`. Sharps only, no flats: write `A#3`, not `Bb3`. One-digit octaves.
- `-` holds the last note and `.` is silence. Drums are `k`, `s`, `h` or `.`, one per step.
- A step lasts `30 / bpm` seconds, so a tune that fits the video exactly has `seconds * bpm / 30` steps.
- A part that runs out starts again. Use lengths that fit together, such as 32, 32 and 16.
- `wave` sets the lead's sound: `square` (the default), `sawtooth`, `triangle` or `sine`.

## Playing it

Use `PixelPlayer` from `pixelvid/react` or `pixelvid/vue`, and import `pixelvid/player.css` once. Props: `animation`, `title`, `audio`, `defaultMuted`, `onMutedChange` (React) or `@muted-change` (Vue), and `onEnded` (React) or `@ended` (Vue), called once each time it plays to the end. `maxFps` (`:max-fps` in Vue) is optional and limits the pictures drawn a second. In Preact, use `pixelvid/react` with `react` and `react-dom` aliased to `preact/compat`, which `@preact/preset-vite` does. See `example/preact/Video.tsx`.

For games: `controls={false}` hides the control bar and click-to-pause, `loop` repeats with a plain cut and calls `onEnded` each pass, `skippable` adds a Skip button that jumps to the end, and `unmuteOnGesture` starts muted and turns the sound on at the first click or key press on the page. To `await` a cutscene, render the player inside a `new Promise` and pass its `resolve` as `onEnded`.

- Call `startAudio()` first thing in the click handler, before any `await`. Otherwise browsers block the sound.
- Load the player and the video with `import()` inside that handler, so they aren't downloaded until someone presses play.
- The player is for browsers only. Don't render it on a server.
- In Vue, keep the animation and the `AudioContext` in `shallowRef`, not `ref`.
- To switch videos, give the player a new `key`.
- Without a framework, keep one `new Painter(canvas, video)` and call its `draw(time)` on every frame. It's faster than `drawFrame(ctx, video, time)`.

For thumbnails, add `thumbnails()` from `pixelvid/vite` to the Vite plugins and `pixelvid/thumbnail` to `types` in `tsconfig.json`. Then `import url from './flower.ts?thumbnail'`.

To save a video as a file, `exportVideo(video, { scale?, fps?, font?, sound?, bitrate?, onProgress?, signal? })` from `pixelvid/export` gives back an MP4 as a `Blob`, with the text and sound. It only works in a browser. Keep `scale` even.

## Check your work

Look at the frames before saying a video is done. This needs no browser, only Node 22.18 or newer:

```ts
// preview.ts
import { writeFileSync } from 'node:fs';
import { preview } from 'pixelvid/preview';
import video from './flower.ts';

const times = process.argv.slice(2).map(Number);
const { png, problems } = preview(video, times.length ? { times } : {});
writeFileSync('preview.png', png);
console.log(problems.join('\n') || 'No problems found');
```

1. Run `node preview.ts` and fix anything it lists: text that doesn't fit, sounds outside their scene, frames that aren't always the same, fast flashing, and enlarging or moving by part of a pixel.
2. Open `preview.png`. It shows 12 moments spread over the video, left to right and top to bottom.
3. Look closer at anything that moves by passing times in seconds from the start of the video, such as `node preview.ts 5 5.1 5.2 5.3 5.5 6`.
4. Delete `preview.ts` and `preview.png`, unless they were asked for.

- Text shows as outlines of about the right size, not letters. Check that nothing important is behind them.
- A tune with a bad note or drum, or a color that isn't `#rrggbb`, throws an error.
- You can't hear the result, so tell the person it still needs a listen.
- Node needs the video's own relative imports to end in `.ts`. If the project leaves that out, use a tool that resolves them, such as `npx tsx preview.ts`.
