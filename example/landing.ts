import { animation, clamp, ease, every, noise, rect, sprite, type Ctx, type Sound } from 'pixelvid';
import { circle, ellipse, fill, line, polygon, ring, triangle } from 'pixelvid/shapes';
import { boing, clonk, crackle, ding, tada, whoosh } from 'pixelvid/sounds';

// A moon landing in the colors of the demo site's space background.
const W = 384;
const H = 216;
const SCENE = [9, 9, 9];
const START = [0, SCENE[0]!, SCENE[0]! + SCENE[1]!];

// ---------- Sounds ----------

const rumble: Sound = (s, when) => {
  s.hiss(when, { freq: 260, to: 140, seconds: 1.1, volume: 0.22, focus: 1, flutter: 12 });
  s.tone(when, { freq: 52, to: 46, seconds: 1.1, wave: 'sawtooth', volume: 0.1, muffle: 260 });
};
const thud: Sound = (s, when) => {
  s.tone(when, { freq: 90, to: 38, seconds: 0.5, wave: 'sine', volume: 0.5 });
  s.hiss(when, { freq: 600, to: 120, seconds: 1.4, volume: 0.25, focus: 1 });
};
const hatchHiss: Sound = (s, when) => {
  s.tone(when, { freq: 140, to: 220, seconds: 0.3, wave: 'square', volume: 0.12, muffle: 900 });
  s.hiss(when + 0.1, { freq: 5000, to: 1400, seconds: 1.3, volume: 0.2, focus: 1 });
};
const servo: Sound = (s, when) => {
  s.tone(when, { freq: 180, to: 260, seconds: 1.3, wave: 'sawtooth', volume: 0.1, wobble: [18, 8], muffle: 1200 });
};

// ---------- Sky ----------

const SKY = ['#07081a', '#0a0b20', '#0e0f2c', '#121334'];
const STAR_COLORS = ['#2e3266', '#5a609e', '#8a90c8'];
const SPEEDS = [1.5, 4, 9]; // pixels a second for each layer, far to near
const stars = Array.from({ length: 170 }, (_, i) => ({
  x: noise(i) * W,
  y: noise(i + 300) * 170,
  layer: i % 3,
  twinkle: i % 17 === 0,
}));

// The ringed planet, worked out once as runs of one color, then drawn the same way every frame.
type Run = [color: string, x: number, y: number, w: number];
const planetRuns: Run[] = (() => {
  const S = 64;
  const C = S / 2;
  const R = 15;
  const TILT = -0.32;
  const px: (string | undefined)[] = new Array(S * S);
  const ringAt = (front: boolean) => {
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const dx = x - C;
        const dy = y - C - dx * TILT;
        const outer = (dx / 29) ** 2 + (dy / 8) ** 2;
        const inner = (dx / 20) ** 2 + (dy / 5.5) ** 2;
        if (outer > 1 || inner <= 1 || dy > 0 !== front) continue;
        const band = Math.sqrt(outer);
        px[y * S + x] = band > 0.93 ? '#f2d58a' : band > 0.8 ? '#d9b066' : band > 0.74 ? '#b88d4a' : '#e8c47a';
      }
  };
  ringAt(false);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x - C;
      const dy = y - C;
      if (dx * dx + dy * dy > R * R) continue;
      const v = (-dx - dy) / (R * 1.4) + 0.2 + Math.sin((dy - dx * TILT) * 0.75) * 0.15;
      const across = dy - dx * TILT;
      px[y * S + x] =
        across > 4.6 && across < 6.2
          ? '#6e5230'
          : v < -0.45
            ? '#8a6a3a'
            : v < -0.1
              ? '#b0884a'
              : v < 0.3
                ? '#d4a860'
                : v < 0.65
                  ? '#ecc884'
                  : '#f8e2a8';
    }
  ringAt(true);
  const runs: Run[] = [];
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S;) {
      const color = px[y * S + x];
      let end = x + 1;
      while (end < S && px[y * S + end] === color) end++;
      if (color) runs.push([color, x, y, end - x]);
      x = end;
    }
  return runs;
})();

/** Sky, stars drifting at three speeds, and the planet. `time` is seconds from the start of the video. */
function space(ctx: Ctx, time: number, planetX: number, planetY: number) {
  SKY.forEach((color, i) => rect(ctx, color, 0, i * 45, W, 45));
  rect(ctx, SKY[3]!, 0, 180, W, H - 180);
  for (const { x, y, layer, twinkle } of stars) {
    let sx = (x - time * SPEEDS[layer]!) % W;
    if (sx < 0) sx += W;
    rect(ctx, STAR_COLORS[layer]!, sx, y, 1, 1);
    if (twinkle && Math.sin(time * 2 + x) > 0.6) {
      rect(ctx, '#6a70b8', sx - 1, y, 3, 1);
      rect(ctx, '#6a70b8', sx, y - 1, 1, 3);
      rect(ctx, '#ffffff', sx, y, 1, 1);
    }
  }
  const px = Math.round(planetX - time * 0.6);
  for (const [color, x, y, w] of planetRuns) rect(ctx, color, px + x, planetY + y, w, 1);
}

/** Two ridges and a flat plain from `ground` down, with craters. */
function moon(ctx: Ctx, ground: number, seed: number) {
  for (let x = 0; x < W; x++) {
    const top = Math.round(ground - 22 - 10 * (0.5 + 0.5 * Math.sin(x / 50 + seed)) - 4 * Math.sin(x / 19 + seed * 2));
    rect(ctx, '#4a4d72', x, top, 1, ground - top);
    rect(ctx, '#6a6e98', x, top, 1, 1);
  }
  for (let x = 0; x < W; x++) {
    const top = Math.round(ground - 8 - 5 * (0.5 + 0.5 * Math.sin(x / 33 + seed * 3)));
    rect(ctx, '#3d4060', x, top, 1, ground - top);
    rect(ctx, '#5a5e88', x, top, 1, 1);
  }
  rect(ctx, '#4a4d72', 0, ground, W, H - ground);
  rect(ctx, '#6a6e98', 0, ground, W, 1);
  rect(ctx, '#43466a', 0, ground + 6, W, 2);
  for (let i = 0; i < 7; i++) {
    const y = ground + 8 + noise(i + seed * 40) * (H - ground - 12);
    const x = ((i * 61 + noise(i + 70) * 30) % W) + 10;
    const r = 3 + ((y - ground) / (H - ground)) * 8;
    const ry = Math.max(1, r * 0.35);
    fill(ctx, '#6a6e98', ellipse(x, y - 1, r + 1, ry + 1));
    fill(ctx, '#2c2e48', ellipse(x, y, r, ry));
    fill(ctx, '#34365a', ellipse(x + r * 0.25, y + ry * 0.3, r * 0.65, ry * 0.55));
  }
  for (let i = 0; i < 30; i++) {
    const x = noise(i + 900) * W;
    const y = ground + 3 + noise(i + 950) * (H - ground - 4);
    rect(ctx, '#6a6e98', x, y, 1, 1);
    rect(ctx, '#2c2e48', x + 1, y, 1, 1);
  }
}

// ---------- The rocket ----------

const HULL = ['#f4f6ff', '#e4e8f6', '#c8cce4', '#a0a6c8', '#7a7eaa', '#5a5e88'];
const RED = ['#ff8a8a', '#ff5d5d', '#e04a5a', '#b83a4a', '#8a2a40'];

/** A color from a ramp, lit from the left, for a round body `hw` wide either side of `cx`. */
function lit(ramp: string[], cx: number, hw: number, x: number) {
  const u = (x - cx) / hw; // -1 to 1
  const light = 1 - (u + 0.55) ** 2 / 2.4;
  return ramp[clamp(Math.floor((1 - light) * ramp.length * 1.1), 0, ramp.length - 1)]!;
}

/** The rocket standing on its feet at `cx, base`. `legs` and `flame` go from 0 to 1. */
function rocket(ctx: Ctx, cx: number, base: number, legs: number, flame: number, t: number) {
  cx = Math.round(cx);
  base = Math.round(base);
  const top = base - 72;
  const shoulder = base - 52;
  const tail = base - 14;
  // Legs, behind the fins
  for (const side of [-1, 1]) {
    const fx = cx + side * (12 + legs * 10);
    const fy = base - (1 - legs) * 12;
    fill(ctx, '#5a5e88', line(cx + side * 8, base - 26, fx, fy - 2));
    fill(ctx, '#7a7eaa', line(cx + side * 9, base - 18, fx, fy - 2));
    rect(ctx, '#a0a6c8', fx - 3, fy - 2, 7, 2);
  }
  // Flame
  if (flame > 0) {
    const flick = Math.floor(t * 18) % 3;
    const len = flame * (16 + flick * 3);
    const y0 = base - 6;
    fill(ctx, '#ff8a5d', triangle({ x: cx - 7, y: y0 }, { x: cx + 7, y: y0 }, { x: cx, y: y0 + len }));
    fill(ctx, '#ffb347', triangle({ x: cx - 5, y: y0 }, { x: cx + 5, y: y0 }, { x: cx, y: y0 + len * 0.7 }));
    fill(ctx, '#fff2b0', triangle({ x: cx - 3, y: y0 }, { x: cx + 3, y: y0 }, { x: cx, y: y0 + len * 0.4 }));
  }
  // Nozzle
  fill(
    ctx,
    '#3d4060',
    polygon([
      { x: cx - 5, y: tail },
      { x: cx + 5, y: tail },
      { x: cx + 7, y: base - 6 },
      { x: cx - 7, y: base - 6 },
    ]),
  );
  rect(ctx, '#7a7eaa', cx - 4, tail, 2, 7);
  // Fins
  fill(
    ctx,
    (x) => lit(RED, cx, 18, x),
    polygon([
      { x: cx - 10, y: base - 34 },
      { x: cx - 19, y: base - 12 },
      { x: cx - 19, y: base - 8 },
      { x: cx - 10, y: tail },
    ]),
  );
  fill(
    ctx,
    (x) => lit(RED, cx, 18, x),
    polygon([
      { x: cx + 10, y: base - 34 },
      { x: cx + 19, y: base - 12 },
      { x: cx + 19, y: base - 8 },
      { x: cx + 10, y: tail },
    ]),
  );
  // Body and nose: an ogive that meets a cylinder
  fill(ctx, (x, y) => lit(y < top + 8 ? RED : HULL, cx, 10, x), {
    top,
    bottom: tail - 1,
    row(y) {
      const hw = y < shoulder ? 10 * Math.sqrt((y - top + 0.5) / (shoulder - top)) : 10;
      return [[Math.round(cx - hw), Math.round(cx + hw) - 1]];
    },
  });
  fill(ctx, (x) => lit(RED, cx, 10, x), { top: base - 47, bottom: base - 45, row: () => [[cx - 10, cx + 9]] });
  rect(ctx, '#8a90b8', cx - 10, tail - 2, 20, 1);
  // Window
  fill(ctx, '#3d4060', circle(cx - 1, base - 37, 4));
  fill(ctx, '#2a6fa8', circle(cx - 1, base - 37, 3));
  fill(ctx, '#4fb3ff', circle(cx - 2, base - 38, 2));
  rect(ctx, '#bfe6ff', cx - 3, base - 39, 2, 1);
  // Hatch seam
  fill(ctx, '#8a90b8', ring(cx + 3, base - 24, 3, 6));
}

/** Dust thrown out sideways from x along the ground, `age` seconds after it started. */
function dust(ctx: Ctx, x: number, ground: number, age: number, count: number, size: number, front: boolean) {
  for (let i = 0; i < count; i++) {
    if (noise(i + 600) < 0.5 !== front) continue;
    const a = age - noise(i) * 0.9;
    if (a < 0 || a > 4.5) continue;
    const side = i % 2 ? 1 : -1;
    const reach = (14 + noise(i + 50) * 50) * size * (1 - Math.exp(-a * 1.3));
    const rise = (3 + noise(i + 80) * 16) * size * (1 - Math.exp(-a * 0.9)) - a * a * 0.6;
    const r = Math.min(9 * size, (2 + a * 3) * size * (0.6 + noise(i + 30) * 0.5));
    const color = a < 0.9 ? '#b8bcd8' : a < 1.8 ? '#8a90b8' : a < 2.8 ? '#6a6e98' : a < 3.7 ? '#5a5e88' : '#4f5278';
    fill(ctx, color, ellipse(x + side * (4 + reach), ground - Math.max(0, rise) - r * 0.4, r, r * 0.7));
  }
}

// ---------- The astronaut ----------

// prettier-ignore
const astronaut = [
  [
    '...WWWWW....',
    '..WWWWWWW...',
    '.PWWVVVVWS..',
    'PPWVVVvvVS..',
    'PPWVVVVvVS..',
    'PPWWVVVVWS..',
    'PPPWWWWWS...',
    'PPWWWWWWWS..',
    'PPWWRWWWWWG.',
    'PPWWWWWWWSG.',
    '.PWWWWWWWS..',
    '..WWWWWWS...',
    '..WWS.WWS...',
    '..WWS.WWS...',
    '..WWS.WWS...',
    '.GGGG.GGGG..',
  ],
  [
    '...WWWWW....',
    '..WWWWWWW...',
    '.PWWVVVVWS..',
    'PPWVVVvvVS..',
    'PPWVVVVvVS..',
    'PPWWVVVVWS..',
    'PPPWWWWWS..G',
    'PPWWWWWWWSWS',
    'PPWWRWWWWS..',
    'PPWWWWWWWS..',
    '.PWWWWWWWS..',
    '..WWWWWWS...',
    '.WWS...WWS..',
    'WWS.....WWS.',
    'GGG......GGG',
    '............',
  ],
];
const suit = { W: '#f4f6ff', S: '#a0a6c8', P: '#7a7eaa', V: '#d9a640', v: '#fff2b0', R: '#ff5d5d', G: '#5a5e88' };

/** Twice its size, with its feet at x, y. Pose 1 has its legs apart and an arm up. */
function spaceman(ctx: Ctx, x: number, y: number, pose: number) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y) - 16);
  ctx.scale(2, 2);
  sprite(ctx, astronaut[pose]!, suit, 0, 0);
  ctx.restore();
}

// ---------- Scene 1: landing ----------

const GROUND = 178;
const LAND = 5;
const PAD = 190; // where the rocket comes down

// ---------- Scene 2: the hatch ----------

const FLOOR = 198;
const HATCH = { x: 152, y: 68, w: 42, h: 72 };
const OPEN = 0.8;
const RAMP = 2.4;
const RAMP_FROM = { x: HATCH.x + HATCH.w, y: HATCH.y + HATCH.h };
const RAMP_TO = { x: 336, y: FLOOR };
const OUT = 3.6; // the astronaut steps out
const BOUNCE = 4.4;
const HOP = 0.9;
const HOPS = 3;

function hull(ctx: Ctx) {
  const axis = 30;
  const radius = 214;
  for (let x = 0; x < axis + radius; x++) {
    const u = (x - axis) / radius;
    const light = Math.sqrt(1 - u * u) - u * 0.25;
    const i = light > 0.88 ? 1 : light > 0.72 ? 2 : light > 0.5 ? 3 : light > 0.28 ? 4 : 5;
    rect(ctx, HULL[i]!, x, 0, 1, 176);
    rect(ctx, RED[Math.min(4, i)]!, x, 40, 1, 10);
    rect(ctx, HULL[Math.min(5, i + 1)]!, x, 34, 1, 1);
    rect(ctx, HULL[Math.min(5, i + 1)]!, x, 160, 1, 1);
    if (x % 14 === 4) {
      rect(ctx, HULL[Math.max(0, i - 1)]!, x, 31, 1, 1);
      rect(ctx, HULL[Math.max(0, i - 1)]!, x, 157, 1, 1);
    }
  }
  rect(ctx, '#2c2e48', axis + radius - 1, 0, 2, 176);
  rect(ctx, '#2c2e48', 0, 176, axis + radius, 3);
  // A leg down to the ground
  fill(ctx, '#5a5e88', line(208, 176, 238, FLOOR - 2));
  fill(ctx, '#7a7eaa', line(209, 176, 239, FLOOR - 2));
  rect(ctx, '#a0a6c8', 230, FLOOR - 3, 18, 3);
}

function hatch(ctx: Ctx, t: number) {
  const { x, y, w, h } = HATCH;
  const open = ease(t, OPEN, 1.4);
  // Inside, warmly lit
  rect(ctx, '#2a2440', x, y, w, h);
  rect(ctx, '#4a3c58', x + 3, y + 3, w - 6, h - 10);
  rect(ctx, '#6a5470', x + 6, y + 6, w - 12, 4);
  rect(ctx, '#ffe8a8', x + 14, y + 4, w - 28, 2);
  rect(ctx, '#3a3048', x, y + h - 7, w, 7);
  if (t > OUT - 0.6 && t < OUT + 0.2) {
    const step = clamp((t - (OUT - 0.6)) / 0.8);
    spaceman(ctx, x + 14 + step * (w - 14), y + h - 1, Math.floor(t * 4) % 2 && step < 1 ? 1 : 0);
  }
  // The door slides up into the hull.
  const shown = Math.round(h * (1 - open));
  if (shown > 0) {
    rect(ctx, '#b8bcd8', x, y, w, shown);
    for (let i = 6; i < shown - 2; i += 10) rect(ctx, '#8a90b8', x + 4, y + i, w - 8, 1);
    rect(ctx, '#5a5e88', x, y + shown - 2, w, 2);
    if (shown > 8) rect(ctx, '#ff5d5d', x + w - 10, y + shown - 8, 6, 3);
  }
  fill(ctx, '#3d4060', ring(x + w / 2, y + h / 2, w / 2 + 4, h / 2 + 4, 3));
  fill(ctx, '#2c2e48', {
    top: y - 4,
    bottom: y + h + 3,
    row: () => [
      [x - 4, x - 1],
      [x + w, x + w + 3],
    ],
  });
  // Air puffs out as the seal breaks.
  for (let i = 0; i < 16; i++) {
    const a = t - OPEN - noise(i) * 0.6;
    if (a < 0 || a > 1.2) continue;
    const px = x + noise(i + 20) * w + (noise(i + 40) - 0.5) * a * 30;
    const py = y + shown + a * (10 + noise(i + 60) * 20);
    rect(ctx, a < 0.6 ? '#ffffff' : '#a0a6c8', px, py, 1, 1);
  }
}

function ramp(ctx: Ctx, t: number) {
  const out = ease(t, RAMP, 1.4);
  if (out <= 0) return;
  const ex = RAMP_FROM.x + (RAMP_TO.x - RAMP_FROM.x) * out;
  const ey = RAMP_FROM.y + (RAMP_TO.y - RAMP_FROM.y) * out;
  fill(
    ctx,
    '#5a5e88',
    polygon([
      { x: RAMP_FROM.x - 2, y: RAMP_FROM.y },
      { x: ex, y: ey },
      { x: ex, y: ey + 5 },
      { x: RAMP_FROM.x - 2, y: RAMP_FROM.y + 5 },
    ]),
  );
  fill(
    ctx,
    '#a0a6c8',
    polygon([
      { x: RAMP_FROM.x - 2, y: RAMP_FROM.y },
      { x: ex, y: ey },
      { x: ex, y: ey + 2 },
      { x: RAMP_FROM.x - 2, y: RAMP_FROM.y + 2 },
    ]),
  );
  fill(ctx, '#e4e8f6', line(RAMP_FROM.x - 2, RAMP_FROM.y, ex, ey));
  for (let s = 10; s < (RAMP_TO.x - RAMP_FROM.x) * out - 4; s += 14) {
    const ty = RAMP_FROM.y + s * ((RAMP_TO.y - RAMP_FROM.y) / (RAMP_TO.x - RAMP_FROM.x));
    rect(ctx, '#ff5d5d', RAMP_FROM.x + s, ty + 2, 3, 1);
  }
  rect(ctx, '#3d4060', RAMP_FROM.x - 4, RAMP_FROM.y, 4, 6);
}

/** Where the astronaut's feet are on the ramp and below it, and whether they're in the air. */
function bounce(t: number) {
  const dx = RAMP_TO.x - RAMP_FROM.x;
  const dy = RAMP_TO.y - RAMP_FROM.y;
  const s = clamp((t - BOUNCE) / (HOP * HOPS), 0, 1) * HOPS;
  const k = Math.min(HOPS - 1, Math.floor(s));
  const f = s - k;
  const u = s / HOPS;
  const air = s > 0 && s < HOPS;
  const after = Math.max(0, t - BOUNCE - HOP * HOPS);
  return {
    x: RAMP_FROM.x + 4 + u * (dx - 4) + ease(after, 0, 0.8) * 14,
    y: RAMP_FROM.y + u * dy - Math.sin(f * Math.PI) * (22 - k * 3) * Number(air),
    air,
  };
}

// ---------- Scene 3: the flag ----------

const SURFACE = 170;
const PLANT = 1.1;
const UNFURL = 1.5;
const METEOR = 4.6;
const POLE_X = 236;

// prettier-ignore
const flag = [
  'RRRRRRWWWWWWWWWWWWRRRRRR',
  'RRRRRRWWWWWMMWWWWWRRRRRR',
  'RRRRRRWWWWMMMMWWWWRRRRRR',
  'RRRRRRWMWWMMMMWWMWRRRRRR',
  'RRRRRRWMMWMMMMWMMWRRRRRR',
  'RRRRRRMMMMMMMMMMMMRRRRRR',
  'RRRRRRWMMMMMMMMMMWRRRRRR',
  'RRRRRRWWMMMMMMMMWWRRRRRR',
  'RRRRRRWWWMMMMMMWWWRRRRRR',
  'RRRRRRWWMMMMMMMMWWRRRRRR',
  'RRRRRRWWWWWMMWWWWWRRRRRR',
  'RRRRRRWWWWWMMWWWWWRRRRRR',
];
const flagColors: Record<string, string[]> = {
  R: ['#ff4a4a', '#d8343e'],
  M: ['#ff4a4a', '#d8343e'],
  W: ['#ffffff', '#d8dcef'],
};

/** The flag, twice its size, with its top left at x, y, rippling, and only `shown` of it unrolled. */
function canadaFlag(ctx: Ctx, x: number, y: number, t: number, shown: number) {
  const cols = Math.ceil(flag[0]!.length * shown);
  for (let c = 0; c < cols; c++) {
    const wave = Math.sin(c * 0.45 - t * 5);
    const dy = Math.round(wave * Math.min(1, c / 6) * 1.5);
    const shade = wave < -0.4 ? 1 : 0;
    for (let r = 0; r < flag.length; r++) rect(ctx, flagColors[flag[r]![c]!]![shade]!, x + c * 2, y + r * 2 + dy, 2, 2);
  }
}

function meteor(ctx: Ctx, t: number) {
  const p = (t - METEOR) / 1.2;
  if (p < 0 || p > 1.4) return;
  const hx = W + 20 - p * (W + 60);
  const hy = 44 + p * 70;
  const trail = ['#ffffff', '#fff2b0', '#ffd84d', '#ffb347', '#ff8a5d', '#b83a4a', '#5a4a68', '#2e3266'];
  for (let k = 40; k >= 0; k--) {
    const fade = k / 40 + Math.max(0, p - 1) * 2;
    if (fade >= 1) continue;
    const color = trail[Math.floor(fade * trail.length)]!;
    rect(ctx, color, hx + k * 3, hy - k * 0.6 * 1.3, 3, k < 12 ? 2 : 1);
  }
  if (p <= 1) {
    rect(ctx, '#fff2b0', hx - 2, hy - 1, 5, 4);
    rect(ctx, '#ffffff', hx - 1, hy, 3, 2);
  }
}

// ---------- The video ----------

export default animation({
  width: W,
  height: H,
  thumbnail: START[2]! + 5.2,
  ink: '#07081a',
  transition: 'fade',
  captionColor: '#f2d58a',
  scenes: [
    {
      seconds: SCENE[0]!,
      caption: 'Far from home,\na rocket comes in to land.',
      draw(ctx, t) {
        space(ctx, t, 300, 40);
        moon(ctx, GROUND, 1);
        const down = ease(t, 0, LAND);
        const base = GROUND - (1 - down) * 160;
        const height = GROUND - base;
        // A shadow that grows as the rocket comes closer
        if (height < 90) {
          const r = 6 + (1 - height / 90) * 14;
          fill(ctx, '#3d4060', ellipse(PAD, GROUND + 2, r, 2));
        }
        dust(ctx, PAD, GROUND + 2, t - (LAND - 1.2), 40, 1, false);
        rocket(ctx, PAD, base, ease(t, 2.4, 1.2), t < LAND ? 0.6 + 0.4 * clamp(height / 40) : 0, t);
        dust(ctx, PAD, GROUND + 3, t - (LAND - 1.2), 40, 1, true);
      },
      labels: (t) => (t > LAND + 0.8 ? [{ text: 'Touchdown', x: 300, y: 140, size: 18, color: '#f2d58a' }] : []),
      sounds: [
        ...every(1, 0, LAND - 0.2, { sound: rumble }),
        { at: LAND, sound: thud },
        { at: LAND + 0.8, sound: ding, volume: 0.35 },
      ],
    },
    {
      seconds: SCENE[1]!,
      caption: 'The hatch opens, the ramp rolls out,\nand someone bounces down.',
      draw(ctx, t) {
        space(ctx, START[1]! + t, 300, 40);
        moon(ctx, FLOOR, 2);
        hull(ctx);
        hatch(ctx, t);
        ramp(ctx, t);
        if (t >= OUT + 0.2) {
          const { x, y, air } = bounce(t);
          spaceman(
            ctx,
            x,
            y,
            air ? 1 : t > BOUNCE + HOP * HOPS && t < BOUNCE + HOP * HOPS + 0.8 ? Math.floor(t * 4) % 2 : 0,
          );
          // A small puff each time a boot lands
          const s = (t - BOUNCE) / HOP;
          if (s > 0.9 && s < HOPS + 1) {
            const age = (s - Math.floor(s + 0.1) + 0.1) * HOP;
            const landed = Math.round(s);
            const lx = RAMP_FROM.x + 4 + (landed / HOPS) * (RAMP_TO.x - RAMP_FROM.x - 4);
            const ly = RAMP_FROM.y + (landed / HOPS) * (RAMP_TO.y - RAMP_FROM.y);
            if (age < 0.5)
              for (const side of [-1, 1])
                fill(
                  ctx,
                  age < 0.25 ? '#b8bcd8' : '#7a7eaa',
                  circle(lx + side * (4 + age * 20), ly - 1 - age * 4, 1 + age * 3),
                );
          }
        }
      },
      sounds: [
        { at: OPEN, sound: hatchHiss },
        { at: RAMP, sound: servo },
        { at: RAMP + 1.4, sound: clonk, pitch: 0.7, volume: 0.4 },
        ...Array.from({ length: HOPS }, (_, k) => ({
          at: BOUNCE + k * HOP,
          sound: boing,
          pitch: 1.3 - k * 0.1,
          volume: 0.35,
        })),
        { at: BOUNCE + HOP * HOPS, sound: clonk, pitch: 0.5, volume: 0.3 },
      ],
    },
    {
      seconds: SCENE[2]!,
      caption: 'A flag for home.',
      draw(ctx, t) {
        space(ctx, START[2]! + t, 300, 40);
        meteor(ctx, t);
        moon(ctx, SURFACE, 3);
        rocket(ctx, 86, SURFACE, 1, 0, t);
        // The pole drops in, then the flag unrolls.
        const drop = ease(t, PLANT - 0.4, 0.4);
        const poleBottom = Math.round(SURFACE - 12 + drop * 18);
        const poleTop = poleBottom - 72;
        rect(ctx, '#d8dcef', POLE_X, poleTop, 1, poleBottom - poleTop);
        rect(ctx, '#8a90b8', POLE_X + 1, poleTop, 1, poleBottom - poleTop);
        rect(ctx, '#f2d58a', POLE_X - 1, poleTop - 2, 4, 2);
        const unrolled = ease(t, UNFURL, 0.9);
        if (unrolled > 0) canadaFlag(ctx, POLE_X + 2, poleTop + 2, t, unrolled);
        else rect(ctx, '#ff4a4a', POLE_X + 2, poleTop + 2, 3, 22);
        // The astronaut holds on, steps back, then hops for joy.
        const back = ease(t, UNFURL + 0.4, 0.8) * 22;
        const joy = t > 2.9 && t < 4.3 ? Math.abs(Math.sin((t - 2.9) * Math.PI * 1.5)) * 12 : 0;
        const look = t > METEOR - 0.2 && t < METEOR + 1.6;
        spaceman(ctx, POLE_X - 8 - back, SURFACE + 4 - joy, joy > 2 || look ? 1 : 0);
        dust(ctx, POLE_X, SURFACE + 4, t - PLANT, 12, 0.35, true);
      },
      labels: (t) => [
        ...(t > 2.4 && t < METEOR ? [{ text: 'Oh Canada!', x: 300, y: 150, size: 18, color: '#f2d58a' }] : []),
        ...(t > METEOR + 0.9 ? [{ text: 'Whoa.', x: 300, y: 150, size: 18, color: '#f2d58a' }] : []),
      ],
      sounds: [
        { at: PLANT, sound: clonk, pitch: 0.6, volume: 0.5 },
        { at: UNFURL, sound: whoosh, pitch: 1.4, volume: 0.25 },
        { at: UNFURL + 0.9, sound: tada, volume: 0.6 },
        { at: METEOR, sound: whoosh, pitch: 0.5, volume: 0.5 },
        { at: METEOR + 0.3, sound: crackle, volume: 0.3 },
      ],
    },
  ],
  music: {
    bpm: 90,
    wave: 'triangle',
    lead: 'E5 - - . G5 - B5 . A5 - - . E5 - . . D5 - - . F#5 - A5 . G5 - - . D5 - . .',
    bass: 'E2 - - - - - - - C3 - - - - - - - D3 - - - - - - - B2 - - - - - - -',
    drums: 'k . . h . . h . k . . h s . h .',
  },
});
