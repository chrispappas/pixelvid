// The cutscene that opens the made-up hockey game: one more shot before bed, which doesn't go to plan.
import { animation, clamp, noise, rect, type Ctx } from 'pixelvid';
import { boing, clonk, ding, giggle, scrape, tick, wee, whoosh } from 'pixelvid/sounds';
import {
  backdrop,
  blade,
  dog,
  follow,
  goalie,
  GREEN,
  H,
  NET,
  netBack,
  netFront,
  puck,
  puffs,
  RED,
  skater,
  snowbank,
  snowfall,
  spray,
  stops,
  W,
  type Key,
  type Look,
} from './rink.ts';

const SCENE = [7, 6, 7];
const START = [0, SCENE[0]!, SCENE[0]! + SCENE[1]!];

type Thing = { y: number; draw: () => void };

/** Draws everyone, nearest last, then the snow they throw up and the clouds of their breath. */
function people(
  ctx: Ctx,
  t: number,
  things: Thing[],
  skaters: { look: Look; keys: Key[]; up?: number; bob?: boolean }[],
) {
  for (const { look, keys, up = 0, bob } of skaters) {
    const { x, y, face, pose } = follow(keys, t);
    const lift = bob && Math.floor(t * 6) % 2 ? 1 : 0;
    things.push({ y, draw: () => skater(ctx, look, x, y - lift, face, pose, t, up) });
  }
  for (const { draw } of things.sort((a, b) => a.y - b.y)) draw();
  for (const { keys } of skaters) {
    for (const stop of stops(keys)) spray(ctx, stop.x, stop.y, stop.face, t - stop.at, 1.5);
    puffs(ctx, (time) => follow(keys, time), t, keys[0]!.x / 100);
  }
}

// ---------- 1. The breakaway ----------

const RUSH: Key[] = [
  { t: 0, x: -14, y: 152, face: 1 },
  { t: 2.5, x: 130, y: 150 },
  { t: 5.0, x: 214, y: 145 },
  { t: 7.0, x: 238, y: 143 },
];
const CHASE: Key[] = [
  { t: 0, x: -50, y: 132, face: 1 },
  { t: 1.0, x: -30, y: 132 },
  { t: 4.6, x: 170, y: 136 },
  { t: 5.4, x: 196, y: 138, ease: 'out' },
  { t: 7.0, x: 196, y: 138, face: 1 },
];

function breakaway(ctx: Ctx, t: number) {
  backdrop(ctx, t);
  netBack(ctx);
  const a = follow(RUSH, t);
  const p = blade(a.x, a.y, a.face, t);
  const keeper = { x: 290, y: Math.round(138 + clamp((p.y - 140) / 5, -3, 3)) };
  const windUp = clamp((t - 5.4) / 1.2);
  people(
    ctx,
    t,
    [{ y: keeper.y, draw: () => goalie(ctx, keeper.x, keeper.y) }],
    [
      { look: RED, keys: RUSH, up: windUp },
      { look: GREEN, keys: CHASE },
    ],
  );
  netFront(ctx);
  puck(ctx, p.x + (windUp ? 2 : 0), p.y);
  snowbank(ctx);
  snowfall(ctx, t);
}

// ---------- 2. Off the post, seen up close ----------

const SHOOTER: Key[] = [
  { t: 0, x: 238, y: 143, face: 1 },
  { t: 1.3, x: 262, y: 146, ease: 'out' },
  { t: 6, x: 262, y: 146, face: 1 },
];
const LATE: Key[] = [
  { t: 0, x: 120, y: 140, face: 1 },
  { t: 2.6, x: 120, y: 140, face: 1 },
  { t: 3.2, x: 170, y: 142, ease: 'in' },
  { t: 4.0, x: 226, y: 141, ease: 'out' },
  { t: 6, x: 226, y: 141, face: 1 },
];
const SHOT = 0.3;
const POST = { x: NET.x - 6, y: NET.y - 9, at: 0.7 };
const LANDS = 0.78; // seconds after hitting the post

/** The puck: on the stick, then flying at the top corner, off the post, and skittering away. */
function shotPuck(t: number) {
  const a = follow(SHOOTER, Math.min(t, SHOT));
  const start = blade(a.x, a.y, a.face, Math.min(t, SHOT));
  if (t < SHOT) return start;
  if (t < POST.at) {
    const p = (t - SHOT) / (POST.at - SHOT);
    return { x: start.x + (POST.x - start.x) * p, y: start.y + (POST.y - start.y) * p - Math.sin(p * Math.PI) * 6 };
  }
  const air = t - POST.at;
  if (air < LANDS) return { x: POST.x - 70 * air, y: POST.y - 90 * air + 160 * air * air };
  const slide = air - LANDS;
  return { x: POST.x - 70 * LANDS - 50 * (1 - Math.exp(-2 * slide)), y: 150 };
}

/** Snow on the goalie from the stop, until they shake it off. */
function snowedOn(ctx: Ctx, x: number, y: number, t: number) {
  const stuck = Math.round(24 * clamp((t - 1.0) / 0.4) * (1 - clamp((t - 2.0) / 0.8)));
  for (let i = 0; i < stuck; i++)
    rect(ctx, i % 3 ? '#ffffff' : '#dce8f8', x - 6 + noise(i + 70) * 12, y - 17 + noise(i + 90) * 14, 1, 1);
}

function postScene(ctx: Ctx, t: number) {
  const T = START[1]! + t;
  ctx.save();
  // Twice as close, on the net. Only whole numbers keep the pixels sharp.
  ctx.translate(-320, -180);
  ctx.scale(2, 2);
  backdrop(ctx, T);
  netBack(ctx);
  const laughing = t > 4.2;
  const shake = t > 2.0 && t < 2.8 ? (Math.floor(t * 16) % 2) * 2 - 1 : 0;
  const keeper = { x: 290 + shake, y: 140 - (laughing && Math.floor(t * 6) % 2 ? 1 : 0) };
  const up = t < 0.25 ? 1 : clamp(1 - (t - 0.25) / 0.12);
  people(
    ctx,
    t,
    [
      {
        y: keeper.y,
        draw: () => {
          goalie(ctx, keeper.x, keeper.y);
          snowedOn(ctx, keeper.x, keeper.y, t);
        },
      },
    ],
    [
      { look: RED, keys: SHOOTER, up, bob: laughing },
      { look: GREEN, keys: LATE, bob: laughing },
    ],
  );
  netFront(ctx);
  const p = shotPuck(t);
  puck(ctx, p.x, p.y);
  // A flash where the puck rings off the post.
  const flash = t - POST.at;
  if (flash > 0 && flash < 0.25) {
    rect(ctx, '#ffffff', POST.x - 3, POST.y, 7, 1);
    rect(ctx, '#ffffff', POST.x, POST.y - 3, 1, 7);
    rect(ctx, '#ffd84d', POST.x - 1, POST.y - 1, 3, 3);
  }
  snowbank(ctx);
  ctx.restore();
  snowfall(ctx, T);
}

// ---------- 3. The dog ----------

const DOG: Key[] = [
  { t: 0, x: -14, y: 169, face: 1 },
  { t: 1.0, x: 50, y: 168 },
  { t: 1.3, x: 70, y: 156 },
  { t: 2.6, x: 186, y: 150 },
  { t: 3.4, x: 232, y: 140 },
  { t: 4.0, x: 236, y: 128 },
  { t: 5.2, x: 120, y: 124 },
  { t: 6.2, x: 40, y: 150 },
  { t: 6.8, x: 12, y: 169 },
  { t: 7.0, x: -20, y: 170 },
];
const GRAB = 2.6;
const AFTER_A: Key[] = [
  { t: 0, x: 262, y: 146, face: -1 },
  { t: 2.8, x: 262, y: 146, face: -1 },
  { t: 3.6, x: 236, y: 140, ease: 'in' },
  { t: 5.4, x: 110, y: 136 },
  { t: 6.0, x: 80, y: 142, ease: 'out' },
  { t: 7.0, x: 80, y: 142, face: -1 },
];
const AFTER_B: Key[] = [
  { t: 0, x: 226, y: 141, face: -1 },
  { t: 2.9, x: 226, y: 141, face: -1 },
  { t: 3.5, x: 200, y: 150, ease: 'in' },
  { t: 5.4, x: 90, y: 158 },
  { t: 5.9, x: 62, y: 160, ease: 'out' },
  { t: 7.0, x: 62, y: 160, face: -1 },
];

function dogScene(ctx: Ctx, t: number) {
  const T = START[2]! + t;
  backdrop(ctx, T);
  netBack(ctx);
  const d = follow(DOG, t);
  const onIce = t > 1.2 && t < 6.6;
  const laughing = t > 3.0;
  const keeper = { x: 290, y: 140 - (laughing && Math.floor(t * 6) % 2 ? 1 : 0) };
  const things: Thing[] = [{ y: keeper.y, draw: () => goalie(ctx, keeper.x, keeper.y) }];
  if (onIce) things.push({ y: d.y, draw: () => dog(ctx, d.x, d.y, d.face, t, t > GRAB) });
  if (t < GRAB) puck(ctx, 189, 150);
  people(ctx, t, things, [
    { look: RED, keys: AFTER_A, bob: t > 6.2 },
    { look: GREEN, keys: AFTER_B, bob: t > 6.2 },
  ]);
  netFront(ctx);
  snowbank(ctx);
  // On the snowbank, the dog is in front of it.
  if (!onIce) dog(ctx, d.x, d.y, d.face, t, t > GRAB);
  puffs(ctx, (time) => ({ ...follow(DOG, time), y: follow(DOG, time).y + 8 }), t, 0.4);
  snowfall(ctx, T);
}

// ---------- The video ----------

export default animation({
  width: W,
  height: H,
  ink: '#0b0d24',
  transition: 'iris',
  captionColor: '#e8f0ff',
  thumbnail: START[1]! + 0.75,
  scenes: [
    {
      seconds: SCENE[0]!,
      caption: 'Midnight at the outdoor rink.\nOne more shot before bed.',
      draw: breakaway,
      sounds: [
        { at: 5.0, sound: scrape, pitch: 0.6, volume: 0.6 },
        { at: 5.1, sound: scrape, pitch: 0.5, volume: 0.5 },
      ],
    },
    {
      seconds: SCENE[1]!,
      caption: 'The wind-up. The shot...',
      transition: 'cut',
      draw: postScene,
      labels: (t) => [
        ...(t > POST.at && t < 1.9 ? [{ text: 'PING!', x: 268, y: 58, size: 18, color: '#ffd84d' }] : []),
        ...(t > 2.0 && t < 3.4 ? [{ text: 'Hey!', x: 262, y: 62, color: '#ffffff' }] : []),
      ],
      sounds: [
        { at: SHOT - 0.05, sound: whoosh, pitch: 1.6, volume: 0.5 },
        { at: POST.at, sound: clonk, pitch: 1.8 },
        { at: POST.at, sound: ding, pitch: 1.3 },
        { at: 0.9, sound: scrape, pitch: 0.6, volume: 0.7 },
        { at: 1.0, sound: scrape, pitch: 0.45, volume: 0.6 },
        { at: 3.6, sound: scrape, pitch: 0.55, volume: 0.6 },
        { at: 4.2, sound: giggle, volume: 0.6 },
      ],
    },
    {
      seconds: SCENE[2]!,
      caption: 'Next goal wins...\nif anyone can catch the dog.',
      draw: dogScene,
      labels: (t) => (t > 6.2 ? [{ text: 'Come back!', x: 70, y: 132, color: '#ffffff' }] : []),
      sounds: [
        { at: 1.05, sound: boing, pitch: 1.4, volume: 0.4 },
        { at: GRAB, sound: tick },
        { at: 5.5, sound: scrape, pitch: 0.55, volume: 0.6 },
        { at: 5.6, sound: scrape, pitch: 0.65, volume: 0.6 },
        { at: 6.5, sound: wee, volume: 0.5 },
        { at: 6.6, sound: giggle, volume: 0.5 },
      ],
    },
  ],
  music: {
    bpm: 132,
    wave: 'square',
    lead: 'C5 E5 G5 E5 C6 - G5 . A5 G5 E5 C5 D5 - - . E5 G5 A5 G5 E5 - C5 . D5 E5 D5 B4 C5 - - .',
    bass: 'C3 . C3 . A2 . A2 . F2 . F2 . G2 . G2 .',
    drums: 'k . h k s . h . k . h k s . h h',
  },
});
