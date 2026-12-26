import { animation, clamp, every, HEIGHT, noise, rect, sprite, WIDTH, type Ctx } from 'pixelvid';
import { easings, follow, frameAt, wrap } from 'pixelvid/motion';
import { confetti, dust, emit, fall, smoke, snow, sparks } from 'pixelvid/particles';
import { bands, circle, fill, polygon, triangle } from 'pixelvid/shapes';
import { boing, crackle, tada, whoosh } from 'pixelvid/sounds';

// A penguin on a sled. The ride is a list of places to be, and the snow, smoke and confetti are ready-made particles.

// prettier-ignore
const penguin = [
  [
    '...KKKK...',
    '..KKKKKK..',
    '..KKWKWK..',
    '..KKWWOOO.',
    '.RRRRRRR..',
    '.RKWWWWK..',
    'RRKWWWWK..',
    '..KWWWWK..',
    '...OO.OO..',
  ],
  [
    '...KKKK...',
    '..KKKKKK..',
    '..KKWKWK..',
    '..KKWWOOO.',
    '.RRRRRRR..',
    'RRKWWWWKK.',
    '.KKWWWWK.K',
    'K.KWWWWK..',
    '...OO.OO..',
  ],
];
// prettier-ignore
const sled = [
  'BBBBBBBBBBBBB..',
  '..Y...Y...Y..Y.',
  'YYYYYYYYYYYYYY.',
];
const colors = {
  K: '#1c2340',
  W: '#f4f6ff',
  O: '#ffa03c',
  R: '#ff5d5d',
  B: '#a8623a',
  Y: '#ffd84d',
};

const LIP = { x: 150, y: 98 };
const LAND = 2.6;
const STOP = 3.8;
/** Along the hill, over the bump and down again. Across and up have their own keys, so the jump is an arc. */
const across = [
  { at: 0.4, x: -20 },
  { at: 1.7, x: LIP.x, ease: 'in' as const },
  { at: LAND, x: 212 },
  { at: STOP, x: 290 },
];
const down = [
  { at: 0.4, y: 62 },
  { at: 1.7, y: LIP.y, ease: 'in' as const },
  { at: 2.05, y: 82, ease: 'out' as const },
  { at: LAND, y: 122, ease: 'in' as const },
];
const ride = (t: number) => ({ x: follow(across, t).x, y: follow(down, t).y });

function sky(ctx: Ctx, t: number) {
  bands(ctx, ['#141a3c', '#1b2450', '#253064', '#324078', '#44528c'], 0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < 40; i++)
    rect(ctx, noise(i + Math.floor(t * 2)) > 0.1 ? '#8f9cd8' : '#ffffff', noise(i) * WIDTH, noise(i + 60) * 80, 1, 1);
  fill(ctx, '#fff4d0', circle(214, 46, 9));
  fill(ctx, '#1b2450', circle(210, 44, 8));
  // Far hills
  for (let x = 0; x < WIDTH; x++) {
    const y = 88 + Math.sin(x / 31) * 7 + Math.sin(x / 13 + 2) * 3;
    rect(ctx, '#5a6aa4', x, y, 1, HEIGHT - y);
  }
}

function pine(ctx: Ctx, x: number, base: number, size: number) {
  rect(ctx, '#3a2a3c', x - 1, base - 3, 3, 4);
  for (let i = 0; i < 3; i++) {
    const [y, w] = [base - 2 - i * size * 0.5, size * (0.75 - i * 0.17)];
    fill(ctx, '#1f4a52', triangle({ x: x + 0.5 - w, y }, { x: x + 0.5, y: y - size * 0.8 }, { x: x + 0.5 + w, y }));
    rect(ctx, '#dfe8ff', x - w * 0.45, y - size * 0.4, w * 0.5, 1);
  }
}

function cabin(ctx: Ctx, x: number, base: number, t: number) {
  // It has been smoking since long before the scene began.
  emit(ctx, { ...smoke, wind: 5 }, { x: x + 31, y: base - 33 }, t + 10);
  rect(ctx, '#5a3a3a', x + 28, base - 32, 6, 14);
  rect(ctx, '#eef3ff', x + 27, base - 33, 8, 2);
  rect(ctx, '#7a4a3c', x, base - 18, 40, 18);
  for (let y = 3; y < 18; y += 4) rect(ctx, '#64392f', x, base - 18 + y, 40, 1);
  const roof = [
    { x: x - 5, y: base - 17 },
    { x: x + 8, y: base - 30 },
    { x: x + 32, y: base - 30 },
    { x: x + 45, y: base - 17 },
  ];
  fill(ctx, '#eef3ff', polygon(roof));
  rect(ctx, '#b8c6ea', x - 5, base - 18, 50, 1);
  rect(ctx, '#ffd070', x + 6, base - 13, 9, 8);
  rect(ctx, '#7a4a3c', x + 10, base - 13, 1, 8);
  rect(ctx, '#7a4a3c', x + 6, base - 10, 9, 1);
  rect(ctx, '#3c2430', x + 24, base - 13, 8, 13);
}

function hill(ctx: Ctx) {
  for (let x = 0; x < WIDTH; x++) {
    // The same path as the sled's, so it always sits on the snow, then a drop after the bump.
    const slope = 62 + clamp((x + 20) / (LIP.x + 20)) * (LIP.y - 62);
    const y = Math.round(x <= LIP.x + 6 ? slope : 122);
    rect(ctx, '#e8efff', x, y, 1, HEIGHT - y);
    rect(ctx, '#ffffff', x, y, 1, 2);
    if (noise(x) > 0.6) rect(ctx, '#c4d2f4', x, y + 5 + noise(x + 300) * 30, 3, 1);
  }
  rect(ctx, '#b8c6ea', LIP.x + 5, LIP.y + 2, 2, 122 - LIP.y - 2);
}

/** The sled with its rider, its runners on x, y. */
function rider(ctx: Ctx, x: number, y: number, t: number, flapping: boolean, scale = 1) {
  sprite(ctx, flapping ? frameAt(penguin, t, 10) : penguin[0], colors, x - scale, y - 2 * scale, {
    anchor: 'feet',
    scale,
  });
  sprite(ctx, sled, colors, x, y, { anchor: 'feet', scale });
}

const GROUND = 122;
const POP = 1.3;
export default animation({
  thumbnail: 7.3,
  ink: '#141a3c',
  transition: { type: 'wipe', from: 'right' },
  scenes: [
    {
      seconds: 4.6,
      caption: 'Fresh snow,\nand one good hill.',
      draw(ctx, t) {
        sky(ctx, t);
        fall(ctx, { ...snow, count: 50 }, t);
        hill(ctx);
        cabin(ctx, 196, GROUND, t);
        pine(ctx, 178, GROUND, 18);
        pine(ctx, 30, 74, 14);
        const { x, y } = ride(t);
        // Snow thrown up behind the runners, left where the sled was.
        const spray = { ...dust, colors: ['#ffffff', '#dfe8ff', '#b8c6ea'], count: undefined, rate: 40, angle: 130 };
        if (t > 0.8) emit(ctx, { ...spray, over: 0.9, spread: 60 }, (born) => ride(born + 0.8), t - 0.8);
        emit(ctx, { ...spray, rate: undefined, count: 26, angle: 90, spread: 170 }, ride(LAND), t - LAND);
        rider(ctx, x, y, t, t > 1.7 && t < LAND);
        fall(ctx, { ...snow, count: 25, speed: [30, 45], size: 2, seed: 2 }, t);
      },
      sounds: [
        { at: 0.9, sound: whoosh, pitch: 0.8 },
        { at: 1.7, sound: boing },
        { at: LAND, sound: crackle, volume: 0.8 },
      ],
    },
    {
      seconds: 6,
      caption: 'First place!\nThere was only one sled.',
      draw(ctx, t) {
        sky(ctx, t);
        fall(ctx, { ...snow, count: 50 }, t);
        rect(ctx, '#e8efff', 0, GROUND - 2, WIDTH, HEIGHT - GROUND + 2);
        rect(ctx, '#ffffff', 0, GROUND - 2, WIDTH, 2);
        for (const [x, size] of [
          [22, 22],
          [44, 15],
          [214, 17],
          [238, 24],
        ])
          pine(ctx, x, GROUND, size);
        // The finish: two poles and a row of flags.
        for (const x of [78, 176]) rect(ctx, '#ff5d5d', x, 58, 3, GROUND - 58);
        for (let x = 81; x < 176; x++)
          if (wrap(x - 81, 10) < 8)
            rect(
              ctx,
              ['#ffd84d', '#4fb3ff', '#5cc46a'][Math.floor((x - 81) / 10) % 3],
              x,
              60,
              1,
              6 - Math.abs(wrap(x - 81, 10) - 3.5),
            );
        const { x } = follow(
          [
            { at: 0.4, x: -20 },
            { at: POP, x: 120, ease: 'out' },
          ],
          t,
        );
        // A cup drops in and bounces.
        const drop = GROUND - 24 - (1 - easings.bounce(clamp((t - 2) / 1))) * 110;
        if (t < POP + 0.2) rider(ctx, x, GROUND, t, false, 2);
        else rider(ctx, x, GROUND - Math.abs(Math.sin((t - POP) * 5)) * 5, t, true, 2);
        if (t > 2) {
          rect(ctx, '#ffd84d', 149, drop + 12, 9, 6);
          rect(ctx, '#ffd84d', 152, drop + 18, 3, 4);
          rect(ctx, '#e0a030', 150, drop + 22, 7, 2);
          rect(ctx, '#e0a030', 147, drop + 13, 2, 3);
          rect(ctx, '#e0a030', 158, drop + 13, 2, 3);
          rect(ctx, '#fff4b0', 151, drop + 13, 1, 4);
        }
        emit(ctx, { ...sparks, ground: GROUND - 1 }, { x: 153, y: GROUND - 1 }, t - 2.36);
        const popper = { ...confetti, life: 6, ground: GROUND - 1 };
        emit(ctx, { ...popper, angle: 60 }, { x: 79, y: 60 }, t - POP);
        emit(ctx, { ...popper, angle: 120, seed: 1 }, { x: 177, y: 60 }, t - POP);
      },
      sounds: [
        { at: 0.4, sound: whoosh, volume: 0.6 },
        { at: POP, sound: tada },
        ...every(0.63, POP + 0.3, 5.5, { sound: boing, pitch: 1.4, volume: 0.25 }),
      ],
    },
  ],
  music: {
    bpm: 126,
    wave: 'triangle',
    lead: 'G4 . B4 D5 - . B4 . E5 - D5 . B4 - . . A4 . C5 E5 - . C5 . D5 - B4 . G4 - . .',
    bass: 'G2 . D3 . G2 . D3 . E2 . B2 . E2 . B2 . A2 . E3 . A2 . E3 . D2 . A2 . G2 . D3 .',
    drums: 'k h s h k h s h',
  },
});
