import { animation, clamp, every, HEIGHT, noise, rect, WIDTH, type Ctx, type Sound } from 'pixelvid';
import { beam, darkness, flicker, glow, gradient, mix } from 'pixelvid/light';
import { follow, wrap } from 'pixelvid/motion';
import { emit, fall, smoke, snow } from 'pixelvid/particles';
import { clouds, hills, mountains, pine, scatter, skyline, stars, tree, water } from 'pixelvid/scenery';
import { circle, fill, polygon } from 'pixelvid/shapes';
import { crackle, ding, tick, whoosh } from 'pixelvid/sounds';

// A night train. It stays in the middle of the screen while the land goes by, each layer at its own speed.

const whistle: Sound = (s, when) => {
  for (const freq of [523, 659, 784])
    s.tone(when, { freq: freq * 0.97, to: freq, seconds: 0.9, wave: 'triangle', volume: 0.16, wobble: [6, 5] });
  s.hiss(when, { freq: 2400, seconds: 0.9, volume: 0.06, focus: 2 });
};

const RAIL = 122;
/** Its middle, when it's in the middle of the screen. */
const HERE = 118;

type Look = { body: string; dark: string; roof: string; window: string; metal: string };
const day: Look = { body: '#b8433c', dark: '#7c2a34', roof: '#e8d2a8', window: '#ffe9a8', metal: '#2a2436' };
const night: Look = { body: '#7a2f3e', dark: '#4a1e33', roof: '#8a7a86', window: '#ffd978', metal: '#171426' };

const chimney = (x: number) => ({ x: x + 51, y: RAIL - 29 });
const lamp = (x: number) => ({ x: x + 63, y: RAIL - 14 });

function wheel(ctx: Ctx, look: Look, x: number, r: number, turn: number) {
  fill(ctx, look.metal, circle(x, RAIL - r - 1, r));
  fill(ctx, look.dark, circle(x, RAIL - r - 1, r - 1));
  rect(ctx, look.roof, x + Math.cos(turn) * (r - 1), RAIL - r - 1 + Math.sin(turn) * (r - 1), 1, 1);
  rect(ctx, look.roof, x, RAIL - r - 1, 1, 1);
}

/** An engine and two carriages, their wheels on the rail. `gone` is how far they have come, to turn the wheels. */
function train(ctx: Ctx, look: Look, x: number, gone: number) {
  const bump = wrap(gone, 60) < 3 ? 1 : 0;
  for (const [i, left] of [x - 88, x - 35].entries()) {
    const y = RAIL - 27 + (i ? bump : 0);
    rect(ctx, look.metal, left - 4, RAIL - 7, 58, 2);
    rect(ctx, look.body, left, y, 50, 21);
    rect(ctx, look.dark, left, y + 14, 50, 7);
    rect(ctx, look.roof, left - 1, y - 2, 52, 2);
    rect(ctx, look.roof, left + 2, y - 3, 46, 1);
    for (let w = 0; w < 5; w++) {
      rect(ctx, look.window, left + 4 + w * 9, y + 4, 6, 7);
      // Someone at a few of the windows.
      if (noise(i * 5 + w + 3) > 0.45) {
        rect(ctx, look.dark, left + 6 + w * 9, y + 7, 3, 4);
        rect(ctx, look.dark, left + 5 + w * 9, y + 9, 5, 2);
      }
    }
    for (const wx of [7, 14, 36, 43]) wheel(ctx, look, left + wx, 3, gone / 3);
  }
  // The engine: a cab, a boiler with a shine, a chimney, and a cowcatcher.
  rect(ctx, look.body, x + 19, RAIL - 31, 15, 25);
  rect(ctx, look.roof, x + 17, RAIL - 33, 19, 2);
  rect(ctx, look.window, x + 23, RAIL - 27, 7, 8);
  rect(ctx, look.metal, x + 34, RAIL - 22, 28, 14);
  rect(ctx, mix(look.metal, look.roof, 0.35), x + 34, RAIL - 20, 28, 2);
  rect(ctx, look.roof, x + 42, RAIL - 22, 1, 14);
  rect(ctx, look.metal, x + 49, RAIL - 28, 5, 7);
  rect(ctx, look.roof, x + 48, RAIL - 29, 7, 2);
  rect(ctx, look.metal, x + 39, RAIL - 25, 4, 3);
  rect(ctx, look.window, x + 61, RAIL - 16, 3, 5);
  rect(ctx, look.dark, x + 19, RAIL - 8, 43, 2);
  fill(
    ctx,
    look.dark,
    polygon([
      { x: x + 60, y: RAIL - 8 },
      { x: x + 64, y: RAIL - 8 },
      { x: x + 70, y: RAIL },
      { x: x + 60, y: RAIL },
    ]),
  );
  for (const wx of [25, 36, 47]) wheel(ctx, look, x + wx, 5, gone / 5);
  // The rod that joins the wheels.
  rect(ctx, look.roof, x + 25 + Math.cos(gone / 5) * 3, RAIL - 6 + Math.sin(gone / 5) * 3, 23, 1);
  wheel(ctx, look, x + 57, 2, gone / 2);
}

function track(ctx: Ctx, gone: number, bed: string, wood: string, rail: string) {
  rect(ctx, bed, 0, RAIL, WIDTH, 5);
  scatter({ every: 8, scroll: gone }, (x) => rect(ctx, wood, x, RAIL + 1, 4, 2));
  rect(ctx, rail, 0, RAIL, WIDTH, 1);
}

/** Puffs left behind along the way: the train stays still, so they are blown back at its speed. */
const steam = (speed: number, colors: string[]) => ({
  ...smoke,
  colors,
  rate: 9,
  wind: -speed,
  life: [1, 2.2] as [number, number],
});

function sunset(ctx: Ctx, t: number) {
  const gone = t * 46;
  const LAKE = 92;
  const above = (to: Ctx) => {
    gradient(to, ['#3b2a63', '#7a3f7c', '#c85a72', '#f28c5e', '#ffd080'], 0, 0, WIDTH, LAKE);
    glow(to, ['#ffd08030', '#ffe0a060', '#fff0c090'], 186, 78, 46);
    fill(to, '#fff6d8', circle(186, 78, 10));
    clouds(to, { colors: ['#8a4a80', '#d8707a', '#ffb488'], y: [46, 66], speed: [-1, -3], count: 4 }, t);
    const far = mountains({ y: 90, height: 40, scroll: gone * 0.06, seed: 3, bottom: LAKE });
    fill(to, '#8a5a8c', far);
    fill(to, '#6a4478', far.shade);
    fill(to, '#ffc8a0', far.crest(4));
    const near = hills({ y: 91, height: 13, length: 50, scroll: gone * 0.12, seed: 5, bottom: LAKE });
    fill(to, '#4a3560', near);
  };
  above(ctx);
  water(ctx, { y: LAKE, height: 26, colors: ['#d87a70', '#8a4a80', '#4a3268'], glint: '#ffd8a0', reflect: above }, t);
  const bank = hills({ y: 119, height: 5, scroll: gone, seed: 2 });
  fill(ctx, '#3a4a3c', bank);
  fill(ctx, '#5f7a48', bank.crest(2));
  const leaves = { trunk: '#3a2434', leaves: ['#2c3a3c', '#4a5c40', '#8a8a4c', '#d8a858'] };
  scatter({ every: 74, amount: 0.8, scroll: gone, seed: 8 }, (x, i) =>
    tree(ctx, leaves, x, bank.at(x) + 2, 34 + noise(i) * 12, wrap(i, 6)),
  );
  track(ctx, gone, '#5a4a48', '#3a2c34', '#c8a890');
  rect(ctx, '#33402f', 0, RAIL + 5, WIDTH, HEIGHT);
  const x = follow(
    [
      { at: 0.3, x: -90 },
      { at: 3.2, x: HERE, ease: 'out' },
    ],
    t,
  ).x;
  emit(
    ctx,
    steam(34, ['#fff0dc', '#f0c8b8', '#c890a0', '#8a6088']),
    (at) =>
      chimney(
        follow(
          [
            { at: 2.3, x: -90 },
            { at: 5.2, x: HERE, ease: 'out' },
          ],
          at,
        ).x,
      ),
    t + 2,
  );
  train(ctx, day, x, gone + x);
  const front = hills({ y: 143, height: 9, length: 34, scroll: gone * 1.7, seed: 6 });
  fill(ctx, '#1e2a28', front);
}

function forest(ctx: Ctx, t: number) {
  const gone = t * 60;
  gradient(ctx, ['#070b22', '#101a40', '#1c2c5e', '#34487c'], 0, 0, WIDTH, HEIGHT);
  stars(ctx, { height: 90, count: 110, scroll: gone * 0.02 }, t);
  glow(ctx, ['#8fa8ff20', '#a8bcff38', '#d0dcff50'], 56, 58, 40);
  fill(ctx, '#f4f2dc', circle(56, 58, 10));
  for (const [dx, dy, r] of [
    [-3, -3, 2],
    [4, 2, 2],
    [-1, 5, 1],
  ])
    fill(ctx, '#d4d2c4', circle(56 + dx, 58 + dy, r));
  const peaks = mountains({ y: 104, height: 46, length: 90, scroll: gone * 0.05, seed: 11 });
  fill(ctx, '#3a4c80', peaks);
  fill(ctx, '#2a3866', peaks.shade);
  fill(ctx, '#c4d4f8', peaks.crest(8));
  const trees = { trunk: '#1a1a34', leaves: ['#1c2f52', '#28426a'], snow: '#7f98cc' };
  for (const [speed, y, size, every] of [
    [0.2, 112, 16, 9],
    [0.4, 118, 24, 17],
  ]) {
    const ridge = hills({ y, height: 8, scroll: gone * speed, seed: size });
    fill(ctx, size > 20 ? '#a4b8e4' : '#7088bc', ridge);
    scatter({ every, amount: 0.85, scroll: gone * speed, seed: size }, (x, i) =>
      pine(ctx, trees, x, ridge.at(x) + 2, size + noise(i) * 9),
    );
  }
  fall(ctx, { ...snow, wind: -50, count: 60 }, t);
  rect(ctx, '#c8d6f6', 0, 118, WIDTH, HEIGHT);
  track(ctx, gone, '#8a9cc8', '#3a4468', '#e8f0ff');
  emit(ctx, steam(56, ['#d8e0f8', '#a8b4dc', '#7080b0', '#4a5a90']), chimney(HERE), t + 5);
  train(ctx, night, HERE, gone);
  const at = lamp(HERE);
  beam(ctx, ['#ffe9a030', '#fff0b858', '#fff8dc80'], { ...at, r: 2 }, { x: 290, y: 126, r: 24 }, { fade: 0.7 });
  glow(ctx, ['#ffe9a060', '#fffbe0c0'], at.x, at.y, 9);
  // Light from the windows on the snow.
  for (const x of [HERE - 63, HERE - 10]) glow(ctx, ['#ffd07030', '#ffd97850'], x, RAIL + 9, 30, 7);
  const bank = hills({ y: 144, height: 11, length: 44, scroll: gone * 1.5, seed: 4 });
  fill(ctx, '#e8f0ff', bank);
  scatter({ every: 130, scroll: gone * 1.5, amount: 0.7, seed: 9 }, (x) =>
    pine(ctx, { trunk: '#0c1020', leaves: ['#0e1a30', '#16284a'], snow: '#a8bce8' }, x, 150, 74),
  );
  fall(ctx, { ...snow, wind: -110, count: 26, speed: [30, 44], size: 2, seed: 2 }, t);
}

function tunnel(ctx: Ctx, t: number) {
  const gone = t * 60;
  rect(ctx, '#4a3c50', 0, 0, WIDTH, HEIGHT);
  // Rows of stones, every other one half a stone along.
  for (let row = 0; row < 13; row++)
    scatter({ every: 18, scroll: gone + (row % 2) * 9, seed: row }, (x, i) => {
      rect(ctx, noise(i + row * 40) > 0.5 ? '#5c4c60' : '#54445a', x, row * 10, 15, 8);
      rect(ctx, '#6c5a6c', x, row * 10, 15, 1);
    });
  track(ctx, gone, '#3a3044', '#241c30', '#a898a8');
  rect(ctx, '#2c2438', 0, RAIL + 5, WIDTH, HEIGHT);
  // Lanterns on the wall.
  const lanterns = Array.from({ length: 5 }, (_, i) => ({
    x: i * 96 - wrap(gone, 96) - 20,
    y: 62,
    i: i + Math.floor(gone / 96),
  }));
  for (const { x, y } of lanterns) {
    rect(ctx, '#1c1426', x - 3, y - 6, 7, 2);
    rect(ctx, '#ffd070', x - 2, y - 4, 5, 7);
    rect(ctx, '#fff6d0', x - 1, y - 2, 3, 4);
    rect(ctx, '#1c1426', x - 3, y + 3, 7, 1);
  }
  emit(ctx, steam(56, ['#a898ac', '#80708a', '#5c4e6a']), chimney(HERE), t + 5);
  train(ctx, night, HERE, gone);
  const at = lamp(HERE);
  const lights = lanterns.map(({ x, y, i }) => ({ x, y, r: 56 * flicker(t, i) }));
  darkness(
    ctx,
    ['#080614a0', '#080614d8'],
    [...lights, { x: HERE - 63, y: 102, r: 46 }, { x: HERE - 10, y: 102, r: 46 }, { x: at.x + 14, y: at.y, r: 60 }],
  );
  for (const { x, y, r } of lights) glow(ctx, ['#ff9a4028', '#ffb85048', '#ffe09070'], x, y, r * 0.5);
  beam(ctx, ['#ffe9a030', '#fff0b858', '#fff8dc80'], { ...at, r: 2 }, { x: 290, y: 118, r: 26 }, { fade: 0.7 });
}

const STOP = 3.4;
const arrive = [
  { at: 0, x: -150 },
  { at: STOP, x: HERE, ease: 'out' as const },
];
function city(ctx: Ctx, t: number) {
  const { x } = follow(arrive, t);
  gradient(ctx, ['#0a0a24', '#1c1644', '#3c2460', '#74386c', '#b8586c'], 0, 0, WIDTH, 112);
  stars(ctx, { height: 60, count: 60 }, t);
  // Searchlights, slowly crossing.
  for (const [x, phase] of [
    [70, 0],
    [196, 2],
  ]) {
    const way = Math.sin(t * 0.6 + phase) * 60;
    beam(ctx, ['#c8b8ff18', '#d8ccff30'], { x, y: 100, r: 2 }, { x: x + way, y: 0, r: 13 });
  }
  const far = skyline({ y: 112, height: [22, 50], length: 15, seed: 4 });
  fill(ctx, '#4a2c60', far);
  fill(ctx, '#c87a78', far.windows(0.25));
  const near = skyline({ y: 118, height: [16, 58], length: 26, seed: 21 });
  fill(ctx, '#1e1638', near);
  fill(ctx, '#ffd070', near.windows(0.45));
  water(
    ctx,
    {
      y: 127,
      colors: ['#3c2450', '#1c1638'],
      glint: '#ffc878',
      count: 24,
      clear: 0.6,
      reflect: (to) => {
        rect(to, '#1e1638', 0, 0, WIDTH, 127);
        // The lamps, and the lit windows of the train as it comes in.
        for (const lit of [30, 128, 226]) rect(to, '#ffe0a0', lit - 2, 112, 5, 15);
        for (let i = 0; i < 11; i++) if (i !== 5) rect(to, '#c87848', x - 84 + i * 9.6, 118, 5, 5);
      },
    },
    t,
  );
  rect(ctx, '#2c2444', 0, 114, WIDTH, 13);
  track(ctx, 0, '#4a3c5c', '#2c2444', '#c8b0c0');
  emit(
    ctx,
    { ...steam(6, ['#f0dcec', '#b898bc', '#7c6490']), rate: 7 },
    (at) => chimney(follow(arrive, at - 2).x),
    t + 2,
  );
  train(ctx, night, x, x);
  // The platform's lamps.
  for (const px of [30, 128, 226]) {
    rect(ctx, '#0e0a20', px, 84, 1, 43);
    rect(ctx, '#0e0a20', px - 4, 83, 9, 1);
    rect(ctx, '#fff6d0', px - 3, 84, 7, 2);
    beam(ctx, ['#ffd87020', '#ffe49840', '#fff0c058'], { x: px, y: 86, r: 3 }, { x: px, y: 127, r: 20 }, { fade: 0.6 });
    glow(ctx, ['#ffd87040', '#fff0c070'], px, 85, 11);
  }
  glow(ctx, ['#ffe9a060', '#fffbe0c0'], lamp(x).x, lamp(x).y, 9 * clamp(t));
}

const chug = (from: number, until: number, volume = 0.35) =>
  every(0.25, from, until, { sound: tick, pitch: 0.6, volume });
export default animation({
  thumbnail: 7.6,
  ink: '#0a0a24',
  transition: { type: 'wipe', from: 'right' },
  scenes: [
    {
      seconds: 6,
      caption: 'The night train leaves\nwhile the lake is still gold.',
      draw: sunset,
      sounds: [{ at: 0.6, sound: whistle, volume: 0.8 }, ...chug(1, 5.8)],
    },
    { seconds: 6, caption: 'Over the pass,\nit snows.', draw: forest, sounds: chug(0, 5.8) },
    {
      seconds: 4.5,
      caption: 'Under the mountain,\nsomeone keeps the lamps lit.',
      draw: tunnel,
      transition: { type: 'iris' },
      sounds: [
        { at: 0.4, sound: whoosh, pitch: 0.6 },
        ...chug(0.2, 4.2, 0.5),
        { at: 1.5, sound: crackle, volume: 0.2 },
      ],
    },
    {
      seconds: 6.5,
      caption: 'And home in time\nfor the last lights.',
      draw: city,
      transition: { type: 'iris' },
      sounds: [
        ...chug(0.2, 2.2),
        { at: 2.4, sound: whistle, volume: 0.6 },
        { at: STOP + 0.4, sound: ding },
        { at: STOP + 1, sound: ding, pitch: 0.8 },
      ],
    },
  ],
  music: {
    bpm: 120,
    wave: 'triangle',
    lead: 'E4 - G4 . B4 - A4 G4 E4 - - . D4 - E4 . G4 - B4 . D5 - B4 A4 B4 - - . . . . .',
    bass: 'E2 . B2 . E2 . B2 . C3 . G2 . D3 . A2 . E2 . B2 . G2 . D3 . A2 . E3 . B2 . . .',
    drums: 'k h h h s h h h',
  },
});
