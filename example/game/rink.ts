// The art shared by the title screen and the intro: an outdoor rink at night, and the people and dog on it.
import { clamp, noise, rect, sprite, stack, type Ctx } from 'pixelvid';
import { bands, circle, dither, ellipse, fill, line, polygon, ring, sphere, type Shape } from 'pixelvid/shapes';

export const W = 320;
export const H = 180;

/** The title screen repeats every 8 seconds, so everything that moves on its own comes back to where it started. */
export const LOOP = 8;
const TAU = Math.PI * 2;
/** `time` wrapped into one loop. */
export const wrap = (time: number, period = LOOP) => ((time % period) + period) % period;

// ---------- See-through things ----------

/** Paints only some pixels of a shape, so what's behind shows through: 2 is every other pixel, 4 one in four. */
function speckle(ctx: Ctx, color: string, shape: Shape, sparse: 2 | 4) {
  for (let y = shape.top; y <= shape.bottom; y++)
    for (const [from, to] of shape.row(y))
      for (let x = from; x <= to; x++) {
        const on = sparse === 2 ? (x + y) % 2 === 0 : x % 2 === 0 && y % 2 === 0;
        if (on) rect(ctx, color, x, y, 1, 1);
      }
}

// ---------- Sky ----------

const SKY = ['#0b0d24', '#0f1334', '#141a44', '#1b2352', '#232d60'];
const SKY_BOTTOM = 100;
const skyAt = (y: number) => SKY[clamp(Math.floor((y / SKY_BOTTOM) * SKY.length), 0, SKY.length - 1)]!;

export const MOON = { x: 268, y: 34, r: 14 };
const stars = Array.from({ length: 70 }, (_, i) => ({ x: noise(i) * W, y: noise(i + 70) * 80, twinkle: i % 5 }));

function sky(ctx: Ctx, time: number) {
  bands(ctx, SKY, 0, 0, W, SKY_BOTTOM);
  for (const [i, { x, y, twinkle }] of stars.entries()) {
    if (Math.hypot(x - MOON.x, y - MOON.y) < MOON.r + 12) continue;
    // A whole number of twinkles each loop, so the stars don't jump when it starts over.
    const glow = Math.sin((time / LOOP) * TAU * (2 + twinkle) + i);
    rect(ctx, glow > 0.7 ? '#ffffff' : glow > -0.3 ? '#a8b2e8' : '#5a64a0', x, y, 1, 1);
    if (glow > 0.92 && i % 3 === 0) {
      rect(ctx, '#6a74b8', x - 1, y, 3, 1);
      rect(ctx, '#6a74b8', x, y - 1, 1, 3);
      rect(ctx, '#ffffff', x, y, 1, 1);
    }
  }

  // A soft glow around the moon, pixels of light thinning out with distance.
  const glow = (x: number, y: number) => ((x + y) % 2 ? '#3a4688' : skyAt(y));
  fill(ctx, glow, ring(MOON.x, MOON.y, MOON.r + 5, MOON.r + 5, 4));
  speckle(ctx, '#2e3878', ring(MOON.x, MOON.y, MOON.r + 11, MOON.r + 11, 6), 4);
  sphere(ctx, ['#8a8ca8', '#b4b6cc', '#d8d8e6', '#f4f2e2', '#fffdf0'], MOON.x, MOON.y, MOON.r, { x: -1, y: -1 });
  for (const [dx, dy, r] of [
    [-5, -3, 2],
    [3, 4, 3],
    [6, -5, 1],
    [-2, 7, 1],
    [-7, 4, 1],
  ] as const) {
    fill(ctx, '#bcbed2', circle(MOON.x + dx, MOON.y + dy, r));
    rect(ctx, '#e8e8f0', MOON.x + dx - r, MOON.y + dy - r, 1, 1);
  }
  // Thin clouds across the moon.
  for (const [x, y, w] of [
    [236, 40, 30],
    [250, 44, 44],
    [272, 24, 26],
    [188, 58, 40],
    [40, 30, 36],
  ] as const) {
    speckle(ctx, '#4a5290', ellipse(x + w / 2, y, w / 2, 1), 2);
    rect(ctx, '#3a4280', x + 4, y + 2, w - 8, 1);
  }
}

// ---------- Hills, trees and the cabin ----------

const trees = Array.from({ length: 26 }, (_, i) => ({
  x: Math.round((i / 26) * W + noise(i + 200) * 10) - 4,
  h: 12 + Math.round(noise(i + 230) * 12),
}));

function pine(ctx: Ctx, x: number, base: number, h: number) {
  rect(ctx, '#1a1426', x - 1, base - 3, 2, 3);
  for (let tier = 0; tier < 3; tier++) {
    const top = base - h + tier * (h / 4);
    const half = 3 + tier * 2 + h / 8;
    fill(
      ctx,
      '#121830',
      polygon([
        { x, y: top },
        { x: x + half, y: top + h / 2.6 },
        { x: x - half, y: top + h / 2.6 },
      ]),
    );
    // Snow on the boughs, lit by the moon on the right.
    fill(ctx, '#8a9ad0', line(x + 1, top + 2, x + half - 1, top + h / 2.6 - 1));
    rect(ctx, '#c8d4f4', x + half - 2, top + h / 2.6 - 1, 2, 1);
  }
}

const CABIN = { x: 36, base: 98 };

function cabin(ctx: Ctx, time: number) {
  const { x, base } = CABIN;
  // Smoke from the chimney, a puff every 2 seconds, drifting off to the right.
  for (let k = 0; k < 4; k++) {
    const age = wrap(time - k * 2, LOOP) / 2.6;
    if (age > 1) continue;
    const px = x + 25 + age * 22 + Math.sin(age * 6 + k) * 2;
    const py = base - 32 - age * 30;
    const r = 1.5 + age * 4;
    if (age < 0.5) fill(ctx, '#5a6294', circle(px, py, r));
    else speckle(ctx, '#4a5288', circle(px, py, r), age < 0.8 ? 2 : 4);
  }
  rect(ctx, '#2a1c2c', x + 22, base - 30, 5, 10);
  rect(ctx, '#c8d4f4', x + 21, base - 31, 7, 1);
  // Logs, a door and a warm window.
  rect(ctx, '#3a2632', x, base - 18, 34, 18);
  for (let y = base - 16; y < base; y += 3) rect(ctx, '#2c1c28', x, y, 34, 1);
  rect(ctx, '#ffd27a', x + 20, base - 13, 8, 6);
  rect(ctx, '#ffb347', x + 20, base - 10, 8, 3);
  rect(ctx, '#3a2632', x + 23, base - 13, 1, 6);
  rect(ctx, '#3a2632', x + 20, base - 10, 8, 1);
  rect(ctx, '#1e141e', x + 6, base - 12, 6, 12);
  rect(ctx, '#ffd27a', x + 10, base - 6, 1, 1);
  // A roof heavy with snow.
  fill(
    ctx,
    '#dfe8fa',
    polygon([
      { x: x - 4, y: base - 17 },
      { x: x + 17, y: base - 30 },
      { x: x + 38, y: base - 17 },
    ]),
  );
  fill(
    ctx,
    '#9aaad8',
    polygon([
      { x: x - 4, y: base - 17 },
      { x: x + 17, y: base - 30 },
      { x: x + 17, y: base - 17 },
    ]),
  );
  rect(ctx, '#ffffff', x + 16, base - 30, 3, 1);
  // Light from the window spills onto the snow.
  speckle(ctx, '#7a6a6a', ellipse(x + 24, base + 1, 7, 1), 2);
}

function hills(ctx: Ctx, time: number) {
  for (let x = 0; x < W; x++) {
    const far = Math.round(72 + 8 * Math.sin(x / 41 + 1) + 4 * Math.sin(x / 17));
    rect(ctx, '#2a3466', x, far, 1, SKY_BOTTOM - far);
    rect(ctx, '#6a78b4', x, far, 1, 1);
    const near = Math.round(88 + 4 * Math.sin(x / 29 + 3) + 2 * Math.sin(x / 11));
    rect(ctx, '#38447a', x, near, 1, 104 - near);
    rect(ctx, x > 180 ? '#a8b8e8' : '#8a9ad0', x, near, 1, 1);
  }
  cabin(ctx, time);
  for (const { x, h } of trees) if (x < CABIN.x - 6 || x > CABIN.x + 44) pine(ctx, x, 100, h);
}

// ---------- Lights ----------

export const POLES = [64, 222];
const LAMP = 62;

function poles(ctx: Ctx) {
  for (const x of POLES) {
    rect(ctx, '#1a1e34', x, LAMP - 3, 2, 104 - LAMP);
    rect(ctx, '#2a2e48', x - 6, LAMP - 3, 14, 2);
    for (const lamp of [x - 5, x + 4]) {
      speckle(ctx, '#5a6294', circle(lamp + 1, LAMP, 6), 4);
      fill(ctx, '#8a8aa8', circle(lamp + 1, LAMP, 3));
      rect(ctx, '#fff4c8', lamp, LAMP - 1, 3, 2);
      rect(ctx, '#ffffff', lamp + 1, LAMP - 1, 1, 1);
    }
  }
}

const BULBS = ['#ff5d5d', '#ffd84d', '#6cf08a', '#4fb3ff'];

/** A string of bulbs between the poles. Each one blinks in its own pattern, which repeats every loop. */
function bulbs(ctx: Ctx, time: number) {
  const [a, b] = POLES as [number, number];
  for (let x = a + 2; x <= b; x++) {
    const u = (x - a) / (b - a);
    rect(ctx, '#1a1e34', x, Math.round(LAMP + 4 + 12 * 4 * u * (1 - u)), 1, 1);
  }
  const beat = Math.floor(wrap(time) * 2);
  for (let i = 1; i < 20; i++) {
    const u = i / 20;
    const x = Math.round(a + u * (b - a));
    const y = Math.round(LAMP + 5 + 12 * 4 * u * (1 - u));
    const on = noise(i * 16 + beat) > 0.3;
    const color = BULBS[i % 4]!;
    rect(ctx, on ? color : '#2a2e48', x, y, 1, 2);
    if (on) rect(ctx, '#ffffff', x, y, 1, 1);
  }
}

// ---------- The rink ----------

export const ICE_TOP = 112;
export const ICE_BOTTOM = 170;
/** The lines on the ice lean a little, as if we're looking from the left. */
const lean = (y: number) => (y - ICE_TOP) * 0.18;

function lineOnIce(ctx: Ctx, color: string, x: number, width: number) {
  fill(
    ctx,
    color,
    polygon([
      { x, y: ICE_TOP },
      { x: x + width, y: ICE_TOP },
      { x: x + width + lean(ICE_BOTTOM), y: ICE_BOTTOM },
      { x: x + lean(ICE_BOTTOM), y: ICE_BOTTOM },
    ]),
  );
}

const tracks = Array.from({ length: 18 }, (_, i) => ({
  x: noise(i + 400) * W,
  y: ICE_TOP + 4 + noise(i + 430) * (ICE_BOTTOM - ICE_TOP - 8),
  len: 10 + noise(i + 460) * 30,
  tilt: (noise(i + 490) - 0.5) * 0.3,
}));

function rink(ctx: Ctx) {
  // The boards along the far side.
  rect(ctx, '#5a3428', 0, 100, W, 12);
  for (let x = 0; x < W; x += 9) rect(ctx, '#46281e', x, 101, 1, 8);
  rect(ctx, '#7a4a34', 0, 101, W, 1);
  rect(ctx, '#e8ecf4', 0, 99, W, 2);
  rect(ctx, '#c8d0e0', 0, 108, W, 4);
  rect(ctx, '#9aa6c0', 0, 111, W, 1);

  bands(ctx, ['#8ea8d0', '#98b2da', '#a2bce2', '#abc5e8', '#b2cbec'], 0, ICE_TOP, W, ICE_BOTTOM - ICE_TOP);
  // Pools of light under the lamps, and the moon on the ice.
  for (const x of POLES) speckle(ctx, '#c8dcf6', ellipse(x + 8, 124, 34, 7), 4);
  for (const x of POLES) speckle(ctx, '#dce8fa', ellipse(x + 6, 123, 18, 3), 2);
  fill(ctx, dither('#c4d6f0', '#e4eefc'), ellipse(MOON.x - 4, 117, 5, 2));
  speckle(ctx, '#d4e2f6', ellipse(MOON.x - 6, 124, 3, 4), 2);

  for (const { x, y, len, tilt } of tracks) {
    fill(ctx, '#c2d4ee', line(x, y, x + len, y + len * tilt));
    fill(ctx, '#90a8d0', line(x + 2, y + 1, x + len * 0.6, y + 1 + len * 0.6 * tilt));
  }

  lineOnIce(ctx, '#3a62c8', 96, 3);
  lineOnIce(ctx, '#3a62c8', 214, 3);
  lineOnIce(ctx, '#d84a5a', 156, 2);
  fill(ctx, '#d84a5a', ring(157 + lean(141), 141, 24, 8, 1));
  fill(ctx, '#3a62c8', circle(157 + lean(141), 141, 1));
  // The goal line, and the crease in front of the net.
  lineOnIce(ctx, '#d84a5a', 290, 1);
  fill(ctx, '#8ab0ee', ellipse(289 + lean(140), 140, 10, 5));
}

export const NET = { x: 300, y: 132 };

/** The back of the net, drawn before the goalie. */
export function netBack(ctx: Ctx) {
  const { x, y } = NET;
  fill(
    ctx,
    dither('#e8eef8', '#9ab0d4'),
    polygon([
      { x: x - 6, y: y - 10 },
      { x: x + 6, y: y - 7 },
      { x: x + 8, y: y + 10 },
      { x: x - 4, y: y + 12 },
    ]),
  );
}

/** The posts and crossbar, in front. */
export function netFront(ctx: Ctx) {
  const { x, y } = NET;
  rect(ctx, '#e83a4a', x - 6, y - 11, 2, 22);
  rect(ctx, '#e83a4a', x - 6, y - 11, 10, 2);
  rect(ctx, '#ff8a8a', x - 6, y - 11, 1, 22);
  rect(ctx, '#e83a4a', x + 4, y - 9, 2, 20);
  fill(ctx, '#c8d0e0', line(x - 4, y + 11, x + 6, y + 11));
}

// The snowbank along the near side, where the snow from the ice was shoveled.
export const bankTop = (x: number) => Math.round(166 - 3 * Math.sin(x / 13) - 2 * Math.sin(x / 5 + 1) - noise(x) * 1.5);

export function snowbank(ctx: Ctx) {
  for (let x = 0; x < W; x++) {
    const top = bankTop(x);
    rect(ctx, '#c8d4f0', x, top, 1, H - top);
    const lit = bankTop(x + 1) < top ? '#9aaad8' : '#ffffff';
    rect(ctx, lit, x, top, 1, 1);
    rect(ctx, '#e4ecfa', x, top + 1, 1, 2);
    if (noise(x + 7) > 0.85) rect(ctx, '#ffffff', x, top + 4 + Math.round(noise(x + 9) * 8), 1, 1);
  }
  speckle(
    ctx,
    '#9aaad8',
    polygon([
      { x: 0, y: 176 },
      { x: W, y: 172 },
      { x: W, y: H },
      { x: 0, y: H },
    ]),
    2,
  );
  // A shovel stuck in the snow.
  rect(ctx, '#6a4030', 18, 148, 2, 20);
  rect(ctx, '#3a62c8', 15, 145, 8, 2);
  fill(
    ctx,
    '#8a9ab8',
    polygon([
      { x: 14, y: 162 },
      { x: 24, y: 162 },
      { x: 23, y: 170 },
      { x: 15, y: 170 },
    ]),
  );
  rect(ctx, '#ffffff', 13, 166, 12, 2);
}

/** The whole place, behind the people. */
export function backdrop(ctx: Ctx, time: number) {
  sky(ctx, time);
  hills(ctx, time);
  poles(ctx);
  bulbs(ctx, time);
  rink(ctx);
}

// ---------- Snow ----------

const flakes = Array.from({ length: 60 }, (_, i) => ({
  x: noise(i + 600) * W,
  y: noise(i + 660) * H,
  near: i % 3 === 0,
  sway: 1 + (i % 3),
}));

/** Snow falling. Each flake falls the height of the screen once or twice a loop, so it repeats. */
export function snowfall(ctx: Ctx, time: number) {
  for (const [i, { x, y, near, sway }] of flakes.entries()) {
    const fy = wrap(y + (time / LOOP) * H * (near ? 2 : 1), H);
    const fx = x + Math.sin((time / LOOP) * TAU * sway + i) * (near ? 4 : 2);
    rect(ctx, near ? '#ffffff' : '#b8c4ec', fx, fy, near ? 2 : 1, near ? 2 : 1);
  }
}

// ---------- People ----------

const blank = '............';
const pad = (rows: string[], above: number) => [...Array<string>(above).fill(blank), ...rows];

// Facing right. Each skater is a body, a pair of legs and a scarf, stacked into one sprite.
// prettier-ignore
const body = [
  '....PP......',
  '...TTTT.....',
  '..TTTTTT....',
  '..WWWWWW....',
  '..HSSSSS....',
  '..HSSSES....',
  '...SSSSS....',
  '..FFFFFF....',
  '..JJJJJJJ...',
  '..JJJJJJGG..',
  '..JWWWWJGG..',
  '..JJJJJJ....',
  '..LLLLLL....',
];
// prettier-ignore
const scarves = [
  [
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    'FF..........',
    '.F..........',
  ],
  [
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '.F..........',
    'F...........',
    '............',
  ],
  [
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '.F..........',
    '.F..........',
  ],
];
// prettier-ignore
const legs = {
  glide: pad([
    '..LLLLLL....',
    '..LL..LL....',
    '..LL..LL....',
    '..LL..LL....',
    '..BB..BB....',
    '..BBB.BBB...',
    '.bbbb.bbbb..',
  ], 13),
  push: pad([
    '..LLLLLL....',
    '.LLL...LL...',
    'LLL.....LL..',
    'LL......LL..',
    'BB......BB..',
    'BBB.....BBB.',
    'bbb....bbbb.',
  ], 13),
  cross: pad([
    '..LLLLLL....',
    '...LL.LL....',
    '...LL.LL....',
    '..LL...LL...',
    '..BB...BB...',
    '.BBB...BBB..',
    'bbbb..bbbb..',
  ], 13),
  stop: pad([
    '..LLLLLL....',
    '..LLL.LLL...',
    '..LL...LLL..',
    '..LL....LL..',
    '..BB....BBB.',
    '.BBBB..BBBB.',
    '.bbbbb.bbbbb',
  ], 13),
};
export type Pose = keyof typeof legs;

export type Look = {
  jersey: string;
  stripe: string;
  toque: string;
  pompom: string;
  scarf: string;
  skin: string;
  hair: string;
};
export const RED: Look = {
  jersey: '#d8343e',
  stripe: '#ffffff',
  toque: '#f2c84a',
  pompom: '#ffffff',
  scarf: '#4fb3ff',
  skin: '#f0c8a0',
  hair: '#6a3a22',
};
export const GREEN: Look = {
  jersey: '#2e9a6a',
  stripe: '#f2c84a',
  toque: '#8a5ad8',
  pompom: '#ff8ad8',
  scarf: '#ff5d5d',
  skin: '#b07a4a',
  hair: '#1a1426',
};

const palette = (look: Look) => ({
  P: look.pompom,
  T: look.toque,
  W: look.stripe,
  H: look.hair,
  S: look.skin,
  E: '#14162a',
  F: look.scarf,
  J: look.jersey,
  G: '#2a2e48',
  L: '#2a2e48',
  B: '#14162a',
  b: '#d8e0f0',
});

/**
 * A skater standing at x, y on the ice, facing right (1) or left (-1). `bob` lifts them by whole pixels, for a laugh.
 * Their stick goes along: `stickUp` from 0 (on the ice) to 1 (wound up for a shot).
 */
export function skater(
  ctx: Ctx,
  look: Look,
  x: number,
  y: number,
  face: number,
  pose: Pose,
  time: number,
  stickUp = 0,
) {
  fill(ctx, '#7a92c0', ellipse(x, y + 1, 6, 1));
  const flap = pose === 'glide' ? 2 : Math.floor(time * 8) % 2;
  const art = stack(body, legs[pose], scarves[flap]!);
  sprite(ctx, art, palette(look), x, y + 1, { anchor: 'feet', flip: face < 0 });
  stick(ctx, x, y, face, stickUp);
}

/** Where the stick meets the ice, in front of a skater: where they carry the puck. */
export const blade = (x: number, y: number, face: number, time: number) => ({
  x: x + face * (10 + Math.round(Math.sin((time / LOOP) * TAU * 8) * 1.5)),
  y,
});

function stick(ctx: Ctx, x: number, y: number, face: number, up: number) {
  const hx = Math.round(x + face * 3);
  const hy = Math.round(y - 10);
  const bx = Math.round(x + face * (11 - up * 18));
  const by = Math.round(y - up * 16);
  fill(ctx, '#d8a868', line(hx, hy, bx, by));
  fill(ctx, '#14162a', line(bx, by, bx + face * 3, by));
}

/** The mouth of a skater, where their breath comes from. */
export const mouth = (x: number, y: number, face: number) => ({ x: x + face * 3, y: y - 14 });

/** A puff of breath every 1.6 seconds from someone who is at `where(time)`. */
export function puffs(
  ctx: Ctx,
  where: (time: number) => { x: number; y: number; face: number; vx: number },
  time: number,
  offset = 0,
) {
  const age = wrap(time - offset, 1.6);
  const then = where(time - age);
  const { x, y } = mouth(then.x, then.y, then.face);
  breath(ctx, x, y, then.face, then.vx, age);
}

/** One cloud of breath, `age` seconds old, blown from x, y and left behind by someone moving at `vx`. */
export function breath(ctx: Ctx, x: number, y: number, face: number, vx: number, age: number) {
  if (age < 0 || age > 1.4) return;
  const cx = x + face * 2 + age * (face * 3 - vx * 0.4);
  const cy = y - age * 6;
  const r = 1.2 + age * 2.5;
  if (age < 0.35) fill(ctx, '#f4f8ff', circle(cx, cy, r));
  else speckle(ctx, age < 0.8 ? '#e4ecfa' : '#b8c8ea', circle(cx, cy, r), age < 0.9 ? 2 : 4);
}

/** Snow thrown up by skates stopping hard at x, y, toward `face`. `age` counts from when they dug in. */
export function spray(ctx: Ctx, x: number, y: number, face: number, age: number, size = 1) {
  if (age < 0 || age > 1.6) return;
  for (let i = 0; i < 26 * size; i++) {
    const a = age - noise(i + 800) * 0.3;
    if (a < 0 || a > 0.7) continue;
    const vx = face * (30 + noise(i + 830) * 60) * size;
    const vy = -(18 + noise(i + 860) * 40) * size;
    const px = x + face * 3 + vx * a;
    const py = Math.min(y, y - 1 + vy * a + 110 * a * a);
    const color = a < 0.2 ? '#ffffff' : a < 0.45 ? '#e4ecfa' : '#c0d0ee';
    const s = noise(i + 890) > 0.7 ? 2 : 1;
    rect(ctx, color, px, py, s, s);
  }
  // What's left on the ice: a little drift of shaved snow.
  const pile = clamp(age * 3);
  if (pile > 0) {
    fill(ctx, dither('#e4ecfa', '#c8d8f0'), ellipse(x + face * (5 + pile * 5), y, 2 + pile * 3 * size, 1));
    rect(ctx, '#ffffff', x + face * (5 + pile * 5) - 1, y - 1, 2, 1);
  }
}

// prettier-ignore
const goalieArt = [
  '....MMMMM.....',
  '...MMKMKMM....',
  '...MMKMKMM....',
  '....MMMMM.....',
  '..OOOOOOOOO...',
  '.CCOOOOOOOOXX.',
  '.CCCOOWWOOOXX.',
  '.CCCOOOOOOOXX.',
  '..CCOOOOOOO...',
  '...LLLLLLL....',
  '..PPPP.PPPP...',
  '..PpPP.PpPP...',
  '..PPPP.PPPP...',
  '..PpPP.PpPP...',
  '..PPPP.PPPP...',
  '.BBBBB.BBBBB..',
  '.bbbbb.bbbbb..',
];
const goalieColors = {
  M: '#f4f6ff',
  K: '#2a2e48',
  O: '#ff9a3d',
  W: '#14162a',
  C: '#c8343e',
  X: '#e8ecf4',
  L: '#2a2e48',
  P: '#f4f6ff',
  p: '#ff9a3d',
  B: '#14162a',
  b: '#d8e0f0',
};

/** The goalie, crouched in front of the net, facing left. */
export function goalie(ctx: Ctx, x: number, y: number) {
  fill(ctx, '#7a92c0', ellipse(x, y + 1, 7, 1));
  sprite(ctx, goalieArt, goalieColors, x, y + 1, { anchor: 'feet' });
  fill(ctx, '#d8a868', line(x - 4, y - 6, x - 10, y));
  rect(ctx, '#14162a', x - 14, y, 5, 1);
}

// prettier-ignore
const dogFrames = [
  [
    '............EE..',
    '...........DDDD.',
    'T..........DDKDN',
    '.T.DDDDDDDDRDD..',
    '..DDDDDDDDDRD...',
    '..DDDDDDDDDD....',
    '.DD........DD...',
    'D............D..',
  ],
  [
    '............EE..',
    '...........DDDD.',
    '...........DDKDN',
    'TT.DDDDDDDDRDD..',
    '..DDDDDDDDDRD...',
    '..DDDDDDDDDD....',
    '....DD..DD......',
    '....D....D......',
  ],
];
const dogColors = { E: '#5a2e1a', D: '#b0703e', K: '#14162a', N: '#14162a', T: '#b0703e', R: '#e83a4a' };

/** A dog bounding along, facing right (1) or left (-1), with something in its mouth if `puck`. */
export function dog(ctx: Ctx, x: number, y: number, face: number, time: number, puck = false) {
  const frame = Math.floor(time * 8) % 2;
  const hop = frame ? 0 : 1;
  sprite(ctx, dogFrames[frame]!, dogColors, x, y - hop, { anchor: 'feet', flip: face < 0 });
  if (puck) rect(ctx, '#14162a', x + face * 8, y - 6 - hop, 3, 2);
}

export function puck(ctx: Ctx, x: number, y: number) {
  rect(ctx, '#14162a', x - 1, y - 1, 3, 2);
  rect(ctx, '#4a4e6a', x - 1, y - 1, 3, 1);
}

// ---------- Moving along a path ----------

/**
 * A place to be at a time. `ease` is how they get there from the key before: at an even speed, speeding up from
 * a stand ('in'), or slowing to a stop ('out'), which throws up snow. Standing still, they face `face`.
 */
export type Key = { t: number; x: number; y: number; ease?: 'even' | 'in' | 'out' | 'both'; face?: number };

const eases = {
  even: (p: number) => p,
  in: (p: number) => p * p,
  out: (p: number) => 1 - (1 - p) ** 2,
  both: (p: number) => (p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2),
};

function segment(keys: Key[], t: number) {
  let i = 1;
  while (i < keys.length - 1 && t > keys[i]!.t) i++;
  return { a: keys[i - 1]!, b: keys[i]!, i };
}

/** Where someone following `keys` is at `t`, how fast they're going, which way they face and how they stand. */
export function follow(keys: Key[], t: number) {
  const place = (at: number) => {
    const { a, b } = segment(keys, at);
    const p = clamp((at - a.t) / (b.t - a.t));
    const e = eases[b.ease ?? 'even'](p);
    return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
  };
  const { x, y } = place(t);
  const ahead = place(t + 0.02);
  const vx = (ahead.x - x) / 0.02;
  const vy = (ahead.y - y) / 0.02;
  const { a, b } = segment(keys, t);
  const face = b.face ?? (Math.sign(b.x - a.x) || a.face || 1);
  const speed = Math.hypot(vx, vy);
  const stopping = (b.ease === 'out' && b.t - t < 0.4 && speed > 5) || (a.ease === 'out' && t - a.t < 0.25);
  const strides: Pose[] = ['push', 'glide', 'cross', 'glide'];
  const pose: Pose = stopping ? 'stop' : speed > 30 ? strides[Math.floor(t * 6) % 4]! : 'glide';
  return { x: Math.round(x), y: Math.round(y), vx, face, pose };
}

/** The moments someone following `keys` digs in to stop, and where. */
export const stops = (keys: Key[]) =>
  keys
    .map((key, i) => ({ key, from: keys[i - 1] }))
    .filter(({ key }) => key.ease === 'out')
    .map(({ key, from }) => ({ at: key.t - 0.4, x: key.x, y: key.y, face: Math.sign(key.x - from!.x) || 1 }));
