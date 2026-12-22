import { animation, clamp, ease, every, HEIGHT, noise, rect, WIDTH, type Ctx } from 'pixelvid';
import { bake, bands, circle, curl, ellipse, fill, joined, limb, outline, overlap, shadeSolid } from 'pixelvid/shapes';
import { boing, plop, tada, tick } from 'pixelvid/sounds';

// Two newts made of limbs. Each frame of them is worked out once, from where its joints are, and kept with `bake`.

const INK = '#0b1026';
const SKIN = ['#1d5c63', '#2a8a86', '#3fb8a0', '#8fe6bd'];
const BELLY = '#ff9a5c';
/** The other newt is the same pictures in other colors. */
const PLUM: Record<string, string> = {
  [SKIN[0]]: '#4a2560',
  [SKIN[1]]: '#7a3f8c',
  [SKIN[2]]: '#b066b8',
  [SKIN[3]]: '#f0b0e0',
  [BELLY]: '#ffe08a',
};
const plum = (color: string) => PLUM[color] ?? color;

/** Where the newt's joints go: `turn` is how far through a step it is, and `up` how high it holds its head. */
function newt(ctx: Ctx, turn: number, stride: number, up: number, shut = false) {
  const sway = Math.sin(turn) * 3;
  const leg = (x: number, phase: number) => {
    const step = Math.sin(turn + phase) * stride;
    const lift = Math.max(0, Math.cos(turn + phase)) * stride * 0.6;
    return limb(
      { x, y: -13, r: 4 },
      { x: x + step / 2 - 4, y: -7 - lift / 2, r: 2.5 },
      { x: x + step, y: -2 - lift, r: 1.5 },
      { x: x + step + 4, y: -1 - lift, r: 1 },
    );
  };
  for (const far of [leg(-14, Math.PI), leg(18, 0)]) fill(ctx, SKIN[0], far);

  const head = { x: 37 - up * 3, y: -21 - up * 9 };
  const body = joined(
    curl(
      { x: -18, y: -14, r: 7 },
      { x: -34, y: -8 + sway / 2, r: 5 },
      { x: -50, y: -8 - sway, r: 3 },
      { x: -64, y: -14 + sway, r: 0.5 },
    ),
    limb({ x: -18, y: -15, r: 7.5 }, { x: 0, y: -15, r: 9 }, { x: 18, y: -17, r: 7.5 }, { ...head, r: 7 }),
    limb({ ...head, r: 7 }, { x: head.x + 8, y: head.y + 2, r: 4.5 }),
  );
  fill(ctx, shadeSolid(body, SKIN, { x: -0.4, y: -1 }), body);
  fill(
    ctx,
    BELLY,
    overlap(limb({ x: -18, y: -7, r: 3 }, { x: 16, y: -8, r: 3 }, { x: 34, y: head.y + 8, r: 3 }), body),
  );
  for (const [x, y] of [
    [-22, -18],
    [-9, -20],
    [4, -19],
    [15, -21],
  ])
    fill(ctx, SKIN[1], ellipse(x, y, 2, 1));
  for (const near of [leg(-18, 0), leg(14, Math.PI)]) {
    fill(ctx, shadeSolid(near, SKIN), near);
    fill(ctx, SKIN[0], overlap(outline(near), body));
  }
  if (shut) rect(ctx, INK, head.x + 1, head.y - 2, 5, 1);
  else {
    fill(ctx, '#ffffff', circle(head.x + 3, head.y - 3, 2));
    rect(ctx, INK, head.x + 3, head.y - 4, 2, 3);
  }
  rect(ctx, INK, head.x + 7, head.y + 3, 5, 1);
}

/** Bakes a newt with a dark line around it. */
function inked(...pose: [turn: number, stride: number, up: number, shut?: boolean]) {
  const plain = bake((ctx) => newt(ctx, ...pose));
  return bake((ctx) => {
    fill(ctx, INK, outline(plain));
    plain.draw(ctx, 0, 0);
  });
}
const STEPS = 12;
const each = <T>(make: (turn: number) => T) => Array.from({ length: STEPS }, (_, i) => make((i / STEPS) * Math.PI * 2));
const walking = each((turn) => inked(turn, 8, 0));
const standing = each((turn) => inked(turn, 0, 1));
const happy = each((turn) => inked(turn, 3, 1, true));
const at = <T>(frames: T[], t: number, speed: number) => frames[Math.floor(t * speed) % frames.length];

const toadstool = bake((ctx) => {
  const stem = limb({ x: 0, y: -2, r: 3 }, { x: 1, y: -14, r: 2 });
  fill(ctx, shadeSolid(stem, ['#8a7a9a', '#c8bcd0', '#f0e8f0']), stem);
  const cap = overlap(ellipse(1, -14, 12, 9), { top: -30, bottom: -14, row: () => [[-20, 20]] });
  fill(ctx, shadeSolid(cap, ['#8a3a1a', '#c86a2a', '#f0a040']), cap);
  for (const [x, y] of [
    [-5, -17],
    [2, -20],
    [7, -16],
  ])
    fill(ctx, '#fff0c8', circle(x, y, 1));
});
const reed = bake((ctx) => {
  fill(ctx, '#17443f', curl({ x: 0, y: 0, r: 1 }, { x: 1, y: -26, r: 1 }, { x: 8, y: -48, r: 0 }));
  fill(ctx, '#1f5a4c', curl({ x: 4, y: 0, r: 1 }, { x: 2, y: -18, r: 1 }, { x: -6, y: -34, r: 0 }));
});

/** The bank of a pond at night, `walked` pixels along. Things further off move past more slowly. */
function pond(ctx: Ctx, t: number, walked: number) {
  bands(ctx, ['#101638', '#16204a', '#1e2f5c', '#28456c'], 0, 0, WIDTH, 84);
  fill(ctx, '#f4ecc8', circle(204, 52, 10));
  fill(ctx, '#1e2f5c', circle(199, 51, 9));
  for (let i = 0; i < 26; i++)
    if (noise(i + Math.floor(t * 2)) > 0.12) rect(ctx, '#8fa0d8', noise(i) * WIDTH, noise(i + 40) * 58, 1, 1);
  bands(ctx, ['#1f4a68', '#1a3d5c', '#16324e'], 0, 84, WIDTH, 24);
  for (let i = 0; i < 14; i++)
    rect(ctx, '#4a7a98', noise(i + 80) * WIDTH + Math.sin(t + i) * 3, 87 + noise(i + 99) * 18, 4 + noise(i) * 9, 1);
  /** Where something repeated every `gap` pixels is now, at a share of the walking speed. */
  const passing = (i: number, gap: number, count: number, speed: number) =>
    ((((i * gap - walked * speed) % (gap * count)) + gap * count) % (gap * count)) - 30;
  for (let i = 0; i < 12; i++) reed.draw(ctx, passing(i, 28, 12, 0.6) + noise(i) * 12, 110, { flip: i % 3 === 0 });
  rect(ctx, '#1c4a38', 0, 107, WIDTH, HEIGHT - 107);
  rect(ctx, '#2f6e4a', 0, 107, WIDTH, 2);
  for (let i = 0; i < 40; i++) rect(ctx, '#28603f', passing(i, 8, 40, 1) + noise(i) * 6, 112 + noise(i + 7) * 30, 5, 1);
  for (let i = 0; i < 3; i++) toadstool.draw(ctx, passing(i, 118, 3, 1), 113, { flip: i === 1 });
}
const heart = (ctx: Ctx, x: number, y: number) => {
  rect(ctx, '#ff6a8a', x - 3, y, 3, 3);
  rect(ctx, '#ff6a8a', x + 1, y, 3, 3);
  rect(ctx, '#ff6a8a', x - 2, y + 2, 5, 2);
  rect(ctx, '#ff6a8a', x, y + 4, 1, 1);
};

const GROUND = 130;
const MEET = 2.2;
export default animation({
  thumbnail: 7.2,
  scenes: [
    {
      seconds: 4.5,
      caption: 'A newt out for a walk.\nEvery leg is a few joints.',
      draw(ctx, t) {
        pond(ctx, t, t * 42);
        at(walking, t, 16).draw(ctx, 60 + ease(t, 0, 4) * 60, GROUND);
      },
      sounds: every(0.375, 0.2, 4.4, { sound: tick, pitch: 0.7, volume: 0.25 }),
    },
    {
      seconds: 6,
      caption: 'Oh! The same newt,\nin different colors.',
      transition: 'iris',
      draw(ctx, t) {
        pond(ctx, t, 190);
        const near = clamp(t / MEET);
        const jump = (start: number) => Math.sin(clamp((t - start) / 0.5) * Math.PI) * 16;
        const pose = t < MEET ? at(walking, t, 16) : t < 3.4 ? at(standing, t, 8) : at(happy, t, 18);
        pose.draw(ctx, near * 90 - 24, GROUND - jump(3.4) - jump(4.4));
        pose.draw(ctx, 280 - near * 90, GROUND - jump(3.65) - jump(4.65), { flip: true, recolor: plum });
        if (t > 3.4)
          for (let i = 0; i < 5; i++) {
            const rise = (t - 3.4) * 0.5 - i * 0.16;
            if (rise > 0 && rise < 1)
              heart(ctx, 128 + Math.round(Math.sin(rise * 7 + i * 2) * 12), 86 - Math.round(rise * 44));
          }
      },
      labels: (t) => (t > MEET + 0.2 && t < 3.4 ? [{ text: '!', x: 128, y: 76, size: 20, color: '#ffe08a' }] : []),
      sounds: [
        { at: MEET + 0.2, sound: plop },
        ...[3.4, 3.65, 4.4, 4.65].map((at, i) => ({ at, sound: boing, pitch: i % 2 ? 1.3 : 1, volume: 0.5 })),
        { at: 5.1, sound: tada, volume: 0.5 },
      ],
    },
  ],
  music: {
    bpm: 112,
    wave: 'triangle',
    lead: 'D4 . F4 A4 - . G4 . E4 . C4 E4 - . . . F4 . A4 C5 - . B4 . G4 . E4 D4 - . . .',
    bass: 'D2 - . D3 . . D2 . C2 - . C3 . . C2 . F2 - . F3 . . F2 . G2 - . A2 . . A2 .',
    drums: 'k . h . s . h h',
  },
});
