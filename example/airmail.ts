import { animation, clamp, ease, HEIGHT, noise, rect, sprite, WIDTH, type Ctx, type Sound } from 'pixelvid';
import { gradient } from 'pixelvid/light';
import { easings, follow, heading } from 'pixelvid/motion';
import { confetti, dust, emit, smoke } from 'pixelvid/particles';
import { clouds, hills, scatter, tree } from 'pixelvid/scenery';
import { bake, circle, ellipse, fill, limb, line, outline, overlap, polygon, shadeSolid } from 'pixelvid/shapes';
import { boing, clonk, tada, whoosh } from 'pixelvid/sounds';

// A mail plane loops the loop, and drops a crate that tumbles all the way down. Each thing is drawn once, facing one
// way, and turned from there.

const INK = '#1d1a36';

/** The plane facing right, held by its middle, with its propeller in one of two positions. */
const plane = [0, 1].map((blade) =>
  bake((ctx) => {
    const picture = bake((inner) => {
      const body = limb({ x: -20, y: -1, r: 1.5 }, { x: 4, y: 0, r: 5 }, { x: 14, y: 0, r: 5 });
      const tail = polygon([
        { x: -24, y: -10 },
        { x: -18, y: -10 },
        { x: -12, y: -1 },
        { x: -22, y: 0 },
      ]);
      fill(inner, '#a8323c', limb({ x: -3, y: -11, r: 1 }, { x: 13, y: -11, r: 1 })); // the far wing
      for (const x of [0, 10]) rect(inner, '#6a5a78', x, -10, 1, 14);
      fill(inner, '#e0483c', tail);
      fill(inner, shadeSolid(body, ['#8a2438', '#c03a3c', '#f0584a', '#ff9a7a']), body);
      fill(inner, '#fff2d8', overlap(ellipse(-7, 0, 2, 8), body));
      fill(inner, '#fff2d8', limb({ x: -4, y: 5, r: 1 }, { x: 12, y: 5, r: 1 })); // the near wing
      rect(inner, INK, 5, 6, 1, 5);
      fill(inner, INK, circle(6, 11, 2));
      rect(inner, '#c8c8e0', 6, 11, 1, 1);
      // The pilot, with goggles and a scarf.
      fill(inner, '#8a5a3a', circle(1, -7, 3));
      rect(inner, '#ffd0a0', 2, -7, 3, 3);
      rect(inner, '#9fe0ff', 2, -8, 3, 2);
      rect(inner, '#ffd84d', -6, -4, 7, 2);
      rect(inner, '#c8c8e0', 19, -1, 2, 3);
    });
    fill(ctx, INK, outline(picture));
    picture.draw(ctx, 0, 0);
    rect(ctx, blade ? '#e8e8ff' : '#a8a8c8', 21, blade ? -9 : -4, 1, blade ? 19 : 9);
  }),
);
const fly = (ctx: Ctx, t: number, x: number, y: number, turn: number) =>
  plane[Math.floor(t * 24) % 2].draw(ctx, x, y, { turn });

// prettier-ignore
const crate = [
  'KKKKKKKKKKKKKK',
  'KWWWWWWWWWWWWK',
  'KWOOOOOOOOOOWK',
  'KWOWOOOOOOWOWK',
  'KWOOWOOOOWOOWK',
  'KWOOORRRROOOWK',
  'KWOOORRRROOOWK',
  'KWOOORRRROOOWK',
  'KWOOORRRROOOWK',
  'KWOOWOOOOWOOWK',
  'KWOWOOOOOOWOWK',
  'KWOOOOOOOOOOWK',
  'KWWWWWWWWWWWWK',
  'KKKKKKKKKKKKKK',
];
const wood = { K: INK, W: '#e8b070', O: '#b87a48', R: '#e0483c' };

/** The crate hanging from its parachute, held by the top, so it swings from there. */
const hanging = bake((ctx) => {
  for (const x of [-19, -7, 7, 19]) fill(ctx, '#e8e0f0', line(x, 16, x < 0 ? -5 : 5, 41));
  const top = overlap(ellipse(0, 18, 24, 18), { top: 0, bottom: 17, row: () => [[-30, 30]] });
  fill(ctx, INK, outline(top));
  // Its panels get narrower toward the sides.
  fill(
    ctx,
    (x, y) => {
      const across = x / Math.max(1, 24 * Math.sqrt(1 - ((y - 18) / 18.5) ** 2));
      return Math.floor((Math.asin(clamp(across, -1, 1)) / Math.PI + 0.5) * 5) % 2 ? '#fff2d8' : '#f0584a';
    },
    top,
  );
  sprite(ctx, crate, wood, 0, 48);
});

/** Two pairs of sails on a windmill, held by the hub. */
const sails = bake((ctx) => {
  for (const turn of [0, 90, 180, 270])
    bake((inner) => {
      rect(inner, INK, 0, -1, 32, 2);
      for (let x = 8; x < 32; x += 1) rect(inner, x % 4 ? '#fff2d8' : '#a88a78', x, 1, 1, 7);
      rect(inner, INK, 8, 4, 24, 1);
    }).draw(ctx, 0, 0, { turn });
  fill(ctx, INK, circle(0, 0, 2));
});

function windmill(ctx: Ctx, x: number, base: number, t: number) {
  const tower = polygon([
    { x: x - 11, y: base },
    { x: x - 7, y: base - 44 },
    { x: x + 7, y: base - 44 },
    { x: x + 11, y: base },
  ]);
  fill(ctx, INK, outline(tower));
  fill(ctx, (px) => (px < x - 3 ? '#fffaf0' : px < x + 4 ? '#ecdcc8' : '#c8b0a8'), tower);
  fill(ctx, '#a8323c', overlap(circle(x, base - 44, 9), { top: 0, bottom: base - 44, row: () => [[0, WIDTH]] }));
  rect(ctx, '#7a4a3c', x - 3, base - 11, 7, 11);
  rect(ctx, '#6a88b8', x - 2, base - 28, 5, 6);
  sails.draw(ctx, x, base - 46, { turn: t * 40 });
}

// prettier-ignore
const sheep = [
  '....WWWWWW......',
  '..WWWWWWWWWKKK..',
  '.WWWWWWWWWKKEKK.',
  'WWWWWWWWWWKKKKKK',
  'WWWWWWWWWWWKKKK.',
  'WWWWWWWWWWWWK...',
  '.WSWWWWWWSWW....',
  '..SSSWWSSSS.....',
  '...K.K..K.K.....',
  '...K.K..K.K.....',
  '...F.F..F.F.....',
  '...F.F..F.F.....',
];
const wool = { W: '#ffffff', S: '#c4c8e0', K: '#3a3450', E: '#ffffff', F: '#3a3450' };

const GRASS = 122;
function countryside(ctx: Ctx, t: number, scroll = 0) {
  gradient(ctx, ['#58a8e8', '#8accf4', '#c8ecf8', '#fff0d0'], 0, 0, WIDTH, HEIGHT);
  clouds(ctx, { count: 5, y: [52, 84], speed: [-3, -8] }, t);
  fill(ctx, '#a8cc9c', hills({ y: 116, height: 20, length: 80, scroll: scroll * 0.3, seed: 4 }));
  const middle = hills({ y: 124, height: 14, scroll: scroll * 0.6, seed: 9 });
  fill(ctx, '#7ab870', middle);
  const oak = { trunk: '#6a4a3c', leaves: ['#2f6a48', '#4a9450', '#8cc860'] };
  scatter({ every: 34, amount: 0.6, scroll: scroll * 0.6, seed: 2 }, (x, i) =>
    tree(ctx, oak, x, middle.at(x) + 2, 14 + noise(i) * 6, i & 3),
  );
}

const LOOP = { x: 128, y: 78, r: 30 };
const SPEED = 105;
/** In along a line, once around the loop, and out along the line. */
function route(t: number) {
  const { x, y, r } = LOOP;
  const far = t * SPEED - 170;
  const around = clamp(far, 0, Math.PI * 2 * r) / r;
  return {
    x: x + Math.sin(around) * r + Math.min(0, far) + Math.max(0, far - Math.PI * 2 * r),
    y: y + Math.cos(around) * r,
  };
}
const OVER = 2.3; // the top of the loop

const engine: Sound = (s, when) => {
  s.tone(when, { freq: 70, to: 92, seconds: 1.7, wave: 'sawtooth', volume: 0.12, wobble: [24, 14], muffle: 700 });
  s.tone(when + 1.7, { freq: 92, to: 60, seconds: 1.9, wave: 'sawtooth', volume: 0.12, wobble: [24, 14], muffle: 700 });
};

const OPEN = 2.2;
const LAND = 1.8;
const LID = 2.6;
const DOOR = { x: 122, y: 131 };

export default animation({
  thumbnail: 2.1,
  ink: INK,
  transition: { type: 'wipe', from: 'left' },
  scenes: [
    {
      seconds: 5,
      caption: 'Airmail for Mill Farm,\nwith one small detour.',
      draw(ctx, t) {
        countryside(ctx, t, t * 14);
        const front = hills({ y: 140, height: 12, length: 50, scroll: t * 24, seed: 1 });
        fill(ctx, '#4f9a58', front);
        fill(ctx, '#7cc468', front.crest(2));
        const trail = {
          ...smoke,
          colors: ['#ffffff', '#f0f4ff', '#d8e4f8'],
          rate: 26,
          life: 2.4,
          speed: 3,
          size: [2, 5, 5, 3, 1],
        };
        // The trail comes out of the tail, so it starts behind wherever the plane was.
        emit(ctx, trail, (at) => route(at - 0.2), t);
        const at = route(t);
        fly(ctx, t, at.x, at.y, heading(at, route(t + 0.02)));
      },
      sounds: [
        { at: 0.2, sound: engine },
        { at: OVER - 0.6, sound: whoosh, pitch: 0.8 },
      ],
    },
    {
      seconds: 5,
      caption: 'This side up. Then that side.\nThen up again.',
      draw(ctx, t) {
        // The camera falls with the crate, so the clouds go up.
        gradient(ctx, ['#4a98e0', '#7cc0f0', '#b0e0f8'], 0, 0, WIDTH, HEIGHT);
        const fallen = Math.min(t, OPEN) * 130 + ease(t, OPEN, 1.2) * 40 + Math.max(0, t - OPEN) * 26;
        for (let i = 0; i < 9; i++) {
          ctx.save();
          ctx.translate(0, Math.round(((((i * 71 - fallen * (0.5 + (i % 3) * 0.35)) % 230) + 230) % 230) - 80));
          clouds(ctx, { count: 1, size: 26 + (i % 3) * 20, seed: i, y: 50, speed: 10 }, i * 19);
          ctx.restore();
        }
        if (t < 1.2) fly(ctx, t, 150 + t * 130, 52 - t * 30, 12);
        const y = follow(
          [
            { at: 0, y: 60 },
            { at: 0.9, y: 92, ease: 'in' },
            { at: OPEN, y: 96 },
          ],
          t,
        ).y;
        if (t < OPEN) sprite(ctx, crate, wood, 128, y, { turn: -t * 330, scale: 2 });
        else {
          const swing = Math.sin((t - OPEN) * 2.6) * 26 * Math.exp((OPEN - t) * 0.35);
          const jolt = easings.back(clamp((t - OPEN) / 0.4));
          hanging.draw(ctx, 128, 78 - jolt * 28, { turn: swing });
        }
      },
      sounds: [
        { at: 0.1, sound: whoosh },
        { at: 0.9, sound: whoosh, pitch: 0.7, volume: 0.6 },
        { at: OPEN, sound: boing, pitch: 0.7 },
      ],
    },
    {
      seconds: 6.5,
      caption: 'Four warm socks.\nThe loop was free.',
      draw(ctx, t) {
        countryside(ctx, t);
        rect(ctx, '#4f9a58', 0, GRASS, WIDTH, HEIGHT);
        rect(ctx, '#7cc468', 0, GRASS, WIDTH, 2);
        for (let i = 0; i < 46; i++)
          rect(ctx, i % 5 ? '#6cb860' : '#ffe890', noise(i) * WIDTH, GRASS + 4 + noise(i + 50) * 18, i % 5 ? 2 : 1, 1);
        windmill(ctx, 206, GRASS + 4, t);
        const down = clamp(t / LAND);
        if (t < LAND)
          hanging.draw(ctx, DOOR.x, -44 + down * (DOOR.y + 44 - 55), { turn: Math.sin(t * 3) * 12 * (1 - down) });
        else {
          // The parachute sinks behind the crate and lies there.
          const sink = clamp((t - LAND) / 0.6);
          fill(ctx, '#f0584a', ellipse(DOOR.x + 14 + sink * 12, DOOR.y - 3 - (1 - sink) * 36, 22, 3 + (1 - sink) * 10));
          fill(ctx, '#fff2d8', ellipse(DOOR.x + 14 + sink * 12, DOOR.y - 3 - (1 - sink) * 36, 7, 3 + (1 - sink) * 10));
          sprite(ctx, crate, wood, DOOR.x, DOOR.y, { anchor: 'feet' });
          emit(ctx, { ...dust, ground: DOOR.y }, DOOR, t - LAND);
        }
        if (t > LID) {
          rect(ctx, '#5a3428', DOOR.x - 6, DOOR.y - 14, 12, 3);
          // The lid spins off and lands flat.
          const lid = clamp((t - LID) / 0.9);
          const up = Math.sin(lid * Math.PI) * 42;
          sprite(
            ctx,
            ['KKKKKKKKKKKKKKKK', 'KWWWWWWWWWWWWWWK', 'KKKKKKKKKKKKKKKK'],
            wood,
            DOOR.x + lid * 44,
            DOOR.y - 14 - up + lid * 14,
            { turn: -lid * 540 },
          );
          emit(
            ctx,
            { ...confetti, count: 40, ground: DOOR.y + 4, speed: [60, 170] },
            { x: DOOR.x, y: DOOR.y - 14 },
            t - LID,
          );
        }
        // The sheep walks over, and jumps for joy with its new socks on.
        const walk = follow(
          [
            { at: 0.4, x: -30 },
            { at: 1.7, x: 78 },
          ],
          t,
        ).x;
        const glad = t > LID + 0.8;
        const hop = glad ? Math.abs(Math.sin((t - LID - 0.8) * 5)) * 12 : t < 1.7 ? Math.abs(Math.sin(t * 12)) * 2 : 0;
        const flip = clamp((t - LID - 0.8 - Math.PI / 5) / (Math.PI / 5)); // one somersault, on its second jump
        sprite(
          ctx,
          sheep,
          { ...wool, F: glad ? '#e0483c' : wool.F },
          walk,
          DOOR.y - 12 - hop - Math.sin(flip * Math.PI) * 14,
          { scale: 2, turn: -flip * 360 },
        );
      },
      sounds: [
        { at: LAND, sound: clonk },
        { at: LID, sound: tada },
        { at: LID + 0.8, sound: boing },
        { at: LID + 0.8 + Math.PI / 5, sound: boing, pitch: 1.3 },
        { at: LID + 0.8 + (Math.PI / 5) * 2, sound: boing },
      ],
    },
  ],
  music: {
    bpm: 132,
    wave: 'square',
    lead: 'C5 . E5 G5 . E5 C5 . D5 . F5 A5 . F5 D5 . E5 . G5 C6 . G5 E5 . D5 - B4 . C5 - - .',
    bass: 'C3 . G2 . C3 . G2 . D3 . A2 . D3 . A2 . C3 . G2 . C3 . G2 . G2 . G2 . C3 . . .',
    drums: 'k h s h k h s h',
  },
});
