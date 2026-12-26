# pixelvid

Pixel-art videos drawn and scored by code. This file is for working on the package itself. **To make or change a video, read [skills/pixelvid/SKILL.md](skills/pixelvid/SKILL.md)**, which is also published to npm.

## Commands

- `npm install`, with Node 22.18 or newer
- `npm test` builds `dist`, checks types, then runs every test. The tests import the built package, so don't run `node --test` alone after changing `src`.
- `npm run example` serves the demo site. `npm run example:build` builds it.
- `npm run backgrounds` redraws the SVGs behind the demo pages, after a change to `scripts/backgrounds.ts`.
- `npm run bench` benchmarks this checkout against the previous release in headless Chromium and writes `bench/results/<version>.json`. `npm run bench:docker` does the same in the pinned Playwright image that CI uses, with Docker or with Podman behind a `docker` command (rootless too). Test changes to `scripts/bench-docker.ts` with both, since they differ in who owns the files the container writes. The benchmark page is `example/bench`.

## Where things are

|                                                                  |                                                                                                                                             |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/animation.ts`                                               | Types, drawing helpers and scenes                                                                                                           |
| `src/frame.ts`                                                   | Draws a whole frame: the scene, its caption bar and the transitions                                                                         |
| `src/synth.ts`, `src/soundtrack.ts`, `src/sounds.ts`             | The two instruments; music and timing; ready-made effects                                                                                   |
| `src/shapes.ts`                                                  | Circles, polygons, lines, limbs and shaded solids, all built from `rect`                                                                    |
| `src/bake.ts`                                                    | Pictures drawn once and kept as runs of color. Exported from `pixelvid/shapes`                                                              |
| `src/turn.ts`                                                    | Turns pixel art to any angle, for `sprite` and `bake`. Not exported                                                                         |
| `src/motion.ts`, `src/particles.ts`                              | Keys, easings and frames; bursts, streams and weather, worked out from the time alone                                                       |
| `src/light.ts`, `src/scenery.ts`                                 | Glows, beams, darkness and dithered color; land, trees, skies and water, all scrolling                                                      |
| `src/export.ts`, `src/mp4.ts`                                    | Saves a video in the browser; the MP4 file format, tested in `test/mp4.test.ts`                                                             |
| `src/painter.ts`                                                 | The fast way to a canvas: draws a frame in memory, then puts it on the canvas at once                                                       |
| `src/audio.ts`                                                   | The one shared `AudioContext`                                                                                                               |
| `src/playback.ts`                                                | Everything both players share: clock, seeking, mute, text layout, icons. Not exported.                                                      |
| `src/react.tsx`, `src/vue.ts`, `src/player.css`                  | The markup of each player, and their shared styles                                                                                          |
| `src/png.ts`, `src/register.ts`                                  | Reads PNG files as sprites; the hook that lets Node import them. For Node only                                                              |
| `src/canvas.ts`, `src/vite.ts`, `src/preview.ts`                 | The Node canvas that saves PNGs, the thumbnail and sprite plugins, and the preview with its checks (flashing is in `src/flashes.ts`)        |
| `example`                                                        | The demo site: `index.html` and `home` are the article, `react`, `vue` and `preact` the usage pages, `game` a game's title screen and intro |
| `scripts/backgrounds.ts`, `example/backgrounds`                  | The pixel-art scenes behind the demo pages, and the SVGs it draws. `example/theme.ts` picks one at random                                   |
| `example/bench`, `scripts/bench*.ts`, `bench/results`            | The benchmark page and its videos, the runner and its Docker or Podman wrapper, and one result file per release                             |
| `test/pixelvid.test.ts`, `test/png.test.ts`, `test/docs.test.ts` | Behavior, sprites from PNG files, and the code samples in the guides                                                                        |

## Keep these true

- The same `t` always draws the same frame, whatever was drawn before it.
- Text is real text in an SVG over the canvas, never drawn on it.
- `Ctx` lists only the canvas features that keep edges sharp. If you add one, `src/canvas.ts`, `src/painter.ts` and the recorder in `example/home/demos.ts` must support it too.
- `Painter` and `PixelCanvas` draw the same frames, pixel for pixel. A test compares the two.
- The core (`index`, `sounds` and what they import) has no dependencies and doesn't touch the DOM when imported. React, Vue and Vite stay optional peers, each imported by only its own entry point.
- Both players behave the same and make the same markup. Put shared behavior in `playback.ts`. A test compares the two.
- `example` has only original content: no real brands or businesses.

## Conventions

- Relative imports in TypeScript end in `.ts` or `.tsx`. The build rewrites them. Node runs the sources directly, so use only syntax it can strip: no enums or constructor parameter properties.
- A new entry point needs a line in `exports` in `package.json`.
- Sprites go one row per line under a `// prettier-ignore` comment, in code and in docs. See the skill for how.
- Run `npm run format` before committing. The demo deploy fails if a file is not formatted.
- Comments and docs are short and in plain words, with American spelling. This project is made by a proud Canadian, eh, but for a broader audience and to match browser APIs, we use the American spellings.

## When you change something

- Anything a user of the package would notice: add it to `CHANGELOG.md` under `Unreleased`, in the same pull request. See below.
- Public API: update `README.md`, `skills/pixelvid/SKILL.md` and the examples.
- Anything new that draws, or that could slow drawing down: add a video to `example/bench/videos` that uses it heavily, in the same pull request, and run it with `npm run bench -- --only its-id --out .bench/new.json`. The runner notices when the earlier release doesn't have something it imports. For a new option, set `since` to the next version.
- Sounds: update the list in `SKILL.md`. A test checks it.
- `src/canvas.ts`, or the size of scripts: `example/index.html` quotes the canvas's line count and the gzipped sizes.
- Anything that can be seen: look at it in a browser with `npm run example`.

### The changelog

`CHANGELOG.md` is for people who use the package, and is published with it. Keep it up to date with every change, not at release time.

- Add a line for new, changed, deprecated, removed or fixed behavior, and for guides in the README. Leave out what users never see: refactoring, tests, CI, benchmark results, dev dependencies and the demo site.
- Put it under `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed` or `Security`. Say what someone can do now or has to do differently, not how the code changed.
- Start changes that break existing code with **Breaking:**, and say how to keep the old behavior or what to write instead.
- End with the pull request's number as a link, such as `([#26])`, and add its address at the bottom of the file. The number isn't known until the pull request is open, so add it in a second commit.
- Don't rewrite released versions, except to fix a mistake.
- Raising the version moves what's under `Unreleased` to a heading for that version. `PUBLISHING.md` has the steps, and a test fails if the version in `package.json` has no heading.

Pushing to `main` publishes the demo site. Releases are manual, with the version raised through a pull request, and described in `PUBLISHING.md`. Never publish to npm, raise the version or push unless the person you're working for asks.
