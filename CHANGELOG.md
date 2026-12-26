# Changelog

What changed in each version of [pixelvid](https://www.npmjs.com/package/pixelvid), for people who use it. The newest is first, in the format of [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

While the version starts with 0, a new minor version (0.6 to 0.7) can break existing code. Changes that do are marked **Breaking**.

## [Unreleased]

## [0.10.0] - 2026-12-26

### Added

- `turn` for `sprite` and for pictures made with `bake`: turns them to any angle, in whole pixels. `heading` in `pixelvid/motion` says which way something is moving, to face it that way. ([#45])
- `pixelvid/scenery`: `hills`, `mountains` and `skyline` make land and cities that scroll, `scatter` puts things along them, and `pine`, `tree`, `stars`, `clouds` and `water` fill in the rest. Water can reflect what's above it. ([#44])
- `pixelvid/light`: `glow`, `beam` and `darkness` light a scene, with `flicker` for flames. `gradient` and `blend` melt colors together, `thin` keeps some of a shape's pixels, and `mix` finds the color between two. ([#44])

## [0.9.0] - 2026-12-26

### Added

- `exportVideo` in the new `pixelvid/export` saves a video as an MP4 file in the browser, with its text and sound. ([#41])
- `renderSoundtrack` takes a sample rate. ([#41])
- Sprites from PNG files: `import ship from './ship.png?sprite'`, or `'./walk.png?frame=16x16&sprite'` for a sheet of frames, with the new `sprites` plugin in `pixelvid/vite`. In Node, `--import pixelvid/register` does the same, and `pixelvid/png` has the functions behind it. ([#39])
- `pixelvid/motion`: `follow` moves things along a list of keys, with `easings` such as `bounce` and `elastic`. `wrap` brings things back on the other side, and `frameAt` picks the frame of a sprite. ([#38])
- `pixelvid/particles`: `emit` draws bursts, streams and trails of particles, with `smoke`, `sparks`, `dust` and `confetti` ready-made. `fall` draws weather, with `snow` and `rain`, and things that rise, with `embers` and `bubbles`. ([#38])

### Changed

- `preview` warns about scenes that flash more than three times in a second, which can cause seizures. ([#40])
- Both players cut between scenes, instead of moving the whole screen, for people who asked their device for less motion. Fades stay. ([#40])
- `PixelCanvas` draws faster, and seeking and unpausing with sound take less work. ([#40])
- The README explains that videos are code, and what to do before playing ones you didn't write. ([#40])

## [0.8.1] - 2026-12-25

### Changed

- `limb` and `curl` draw many times faster, most of all long ones, with the same pixels. Shading and outlining them is faster too. ([#35])
- `preview` takes less time. ([#35])

### Fixed

- `PixelCanvas.restore` brings back `fillStyle`, like a real canvas. Pictures made in Node could have different colors from the player. ([#35])

### Security

- The `thumbnails` Vite plugin only runs files that your own code imports with `?thumbnail`. Before, anyone who could reach the dev server, including other websites open in your browser, could make it run any script on your computer whose path they knew. Built sites were not affected. ([#35])

## [0.8.0] - 2026-12-25

### Added

- Characters with joints, in `pixelvid/shapes`: `limb` for legs, necks and bodies, and `curl` for tails. ([#30])
- `joined`, `overlap` and `outline` in `pixelvid/shapes`, which make new shapes out of others, and `shadeSolid`, which shades ellipses, limbs and curls. ([#30])
- `bake` in `pixelvid/shapes` draws a picture once and keeps its pixels, to draw again flipped or in other colors. ([#30])
- An optional `facing` on `Shape`: which way its surface faces at each pixel, for shading. ([#30])
- This changelog, which is also in the npm package. ([#31])

## [0.7.0] - 2026-12-20

### Added

- `transition`, on an animation or a single scene: `cut`, `fade`, `iris`, `blocks`, `wipe` or `push`, with options for the length, color and direction. ([#26])
- `PixelCanvas` draws see-through colors written as `#rrggbbaa`. ([#26])
- `preview` reports scenes that are shorter than their transitions. ([#26])

### Changed

- **Breaking:** scenes cut straight to the next one. They used to open with a wipe of blocks. To get that back, set `transition: 'blocks'` on the animation. ([#26])
- Captions start typing once their scene has opened, not during the transition. ([#26])

## [0.6.0] - 2026-12-20

### Added

- Player options for title screens and cutscenes in games: `controls`, `loop`, `skippable` and `unmuteOnGesture`. ([#23])
- `scale`, `flip` and `anchor` options for `sprite`. ([#23])
- `stack`, which lays sprites over one another. ([#23])
- `bands` and `dither` in `pixelvid/shapes`. ([#23])
- A guide to using pixelvid in a game, in the README. ([#23])

## [0.5.0] - 2026-12-20

### Added

- Preact support: the React player is now tested with `preact/compat`, and the README shows how to set it up. The package's own code didn't change. ([#20])

## [0.4.1] - 2026-12-17

### Changed

- The README opens with a logo and credits the author. The code didn't change. ([#15])

## [0.4.0] - 2026-12-17

### Added

- `pixelvid/shapes`: circles, ellipses, rings, frames, triangles, polygons and lines, shaded spheres, ovoids and boxes, and `fill` to paint them or shapes of your own. ([#12])

## [0.3.0] - 2026-12-17

### Added

- `Painter`, a faster way to draw an animation's frames on a canvas. Both players use it. ([#7])
- `maxFps` on both players, which limits how many pictures are drawn a second, to save power. ([#7])

### Changed

- Drawing is about 3 to 11 times faster on the heavier benchmark videos. ([#7])
- `sprite` draws neighbors of the same color as one rectangle. ([#7])
- The players update their text, slider and buttons only when those change, not on every frame. ([#7])

## [0.2.0] - 2026-12-16

### Added

- `onEnded` on the React player and `@ended` on the Vue one, for when a video plays to the end.

## [0.1.0] - 2026-12-16

The first release.

### Added

- `animation`, `rect` and `sprite`, for pixel-art videos drawn by code, with captions and labels as real text.
- A synthesizer for sound effects and music, and ready-made effects in `pixelvid/sounds`.
- Players for React (`pixelvid/react`) and Vue (`pixelvid/vue`).
- A Vite plugin (`pixelvid/vite`) that makes thumbnails while building.
- `PixelCanvas` (`pixelvid/canvas`), which saves frames as PNGs in Node, and `preview` (`pixelvid/preview`), which draws a video's moments in one picture and checks it for mistakes.
- A guide for AI agents, in `skills/pixelvid`.

[Unreleased]: https://github.com/chrispappas/pixelvid/compare/v0.10.0...HEAD
[0.10.0]: https://github.com/chrispappas/pixelvid/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/chrispappas/pixelvid/compare/v0.8.1...v0.9.0
[0.8.1]: https://github.com/chrispappas/pixelvid/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/chrispappas/pixelvid/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/chrispappas/pixelvid/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/chrispappas/pixelvid/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/chrispappas/pixelvid/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/chrispappas/pixelvid/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/chrispappas/pixelvid/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/chrispappas/pixelvid/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/chrispappas/pixelvid/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/chrispappas/pixelvid/releases/tag/v0.1.0
[#7]: https://github.com/chrispappas/pixelvid/pull/7
[#12]: https://github.com/chrispappas/pixelvid/pull/12
[#15]: https://github.com/chrispappas/pixelvid/pull/15
[#20]: https://github.com/chrispappas/pixelvid/pull/20
[#23]: https://github.com/chrispappas/pixelvid/pull/23
[#26]: https://github.com/chrispappas/pixelvid/pull/26
[#30]: https://github.com/chrispappas/pixelvid/pull/30
[#31]: https://github.com/chrispappas/pixelvid/pull/31
[#35]: https://github.com/chrispappas/pixelvid/pull/35
[#38]: https://github.com/chrispappas/pixelvid/pull/38
[#39]: https://github.com/chrispappas/pixelvid/pull/39
[#40]: https://github.com/chrispappas/pixelvid/pull/40
[#41]: https://github.com/chrispappas/pixelvid/pull/41
[#44]: https://github.com/chrispappas/pixelvid/pull/44
[#45]: https://github.com/chrispappas/pixelvid/pull/45
