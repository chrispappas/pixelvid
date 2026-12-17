import { animation, clamp, ease, every, noise, rect, type Ctx, type Sound } from 'pixelvid';
import { ding, giggle, gulp, plop, slurp } from 'pixelvid/sounds';

// A bigger screen than usual, drawn one pixel at a time with shading, instead of enlarged sprites.
const W = 384;
const H = 216;
const SHORE = 138;

/** A filled ellipse, built from 1-pixel rows. */
function ellipse(ctx: Ctx, color: string, cx: number, cy: number, rx: number, ry: number) {
  const rows = Math.max(1, Math.round(ry));
  for (let y = -rows; y <= rows; y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (rows + 0.5)) ** 2)));
    rect(ctx, color, Math.round(cx) - w, Math.round(cy) + y, w * 2 + 1, 1);
  }
}

/** Just the outline of an ellipse, for ripples. */
function ring(ctx: Ctx, color: string, cx: number, cy: number, rx: number, ry: number) {
  const rows = Math.max(1, Math.round(ry));
  for (let y = -rows; y <= rows; y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (rows + 0.5)) ** 2)));
    const left = Math.round(cx) - w;
    const right = Math.round(cx) + w;
    if (Math.abs(y) === rows) rect(ctx, color, left, Math.round(cy) + y, right - left + 1, 1);
    else {
      rect(ctx, color, left, Math.round(cy) + y, 2, 1);
      rect(ctx, color, right - 1, Math.round(cy) + y, 2, 1);
    }
  }
}

// The jungle is made once, from noise, and drawn the same way every frame.
const farTrees = Array.from({ length: 16 }, (_, i) => ({
  x: Math.round(i * 25 + noise(i) * 18),
  w: 3 + Math.round(noise(i + 20) * 4),
}));
const midTrees = [34, 96, 150, 262, 318].map((x, i) => ({ x, w: 10 + Math.round(noise(i + 50) * 8) }));
const canopy = Array.from({ length: 70 }, (_, i) => ({
  x: noise(i + 100) * (W + 40) - 20,
  y: 22 + noise(i + 200) * 34,
  r: 10 + noise(i + 300) * 16,
  shade: Math.floor(noise(i + 400) * 3),
}));
const LEAVES = ['#173d22', '#21532b', '#2d6a33'];
const LIGHT_LEAVES = ['#2e6b35', '#3f8a40', '#5aa84a'];

function sky(ctx: Ctx) {
  const bands = ['#0d2622', '#11302a', '#163a31', '#1c4538', '#245140', '#2e5e4a', '#3c6e56', '#4f8264'];
  bands.forEach((color, i) => rect(ctx, color, 0, (i * SHORE) / bands.length, W, SHORE / bands.length + 1));
}

function far(ctx: Ctx, t: number) {
  for (const { x, w } of farTrees) {
    rect(ctx, '#355f4e', x, 40, w, SHORE - 40);
    rect(ctx, '#41705a', x, 40, 1, SHORE - 40);
    ellipse(ctx, '#2b5444', x + w / 2, 52, 14, 9);
  }
  // Mist along the water
  rect(ctx, '#5e9274', 0, SHORE - 10, W, 4);
  rect(ctx, '#6fa283', 0, SHORE - 6, W, 6);
  // Shafts of light: every other pixel, so they look see-through.
  for (const [start, width] of [
    [70, 14],
    [200, 20],
    [300, 10],
  ]) {
    const sway = Math.round(Math.sin(t * 0.6 + start) * 2);
    for (let y = 34; y < SHORE - 6; y++) {
      const x0 = start + sway + Math.round((y - 34) * 0.45);
      for (let x = x0 + ((y + x0) % 2); x < x0 + width; x += 2) rect(ctx, '#8cc29a', x, y, 1, 1);
    }
  }
}

function trunk(ctx: Ctx, x: number, w: number, top: number) {
  rect(ctx, '#2a1d15', x - 1, top, w + 2, SHORE - top);
  rect(ctx, '#4a3426', x, top, w, SHORE - top);
  rect(ctx, '#6b4c36', x + 1, top, Math.max(1, Math.round(w / 4)), SHORE - top);
  rect(ctx, '#35251b', x + w - 3, top, 2, SHORE - top);
  // Bark marks, and roots that spread into the bank.
  for (let i = 0; i < 12; i++) {
    rect(ctx, '#33241a', x + 2 + Math.round(noise(x + i) * (w - 5)), top + 6 + i * 8, 3, 1);
  }
  for (let r = 0; r < 8; r++) rect(ctx, '#3d2b20', x - r, SHORE - 8 + r, w + r * 2, 1);
}

function leaves(ctx: Ctx, t: number) {
  for (const { x, y, r, shade } of canopy) {
    const sway = Math.round(Math.sin(t * 0.7 + x * 0.05) * 1);
    ellipse(ctx, LEAVES[shade], x + sway, y, r, r * 0.6);
    ellipse(ctx, LIGHT_LEAVES[shade], x + sway - r * 0.25, y - r * 0.2, r * 0.55, r * 0.3);
  }
}

function vines(ctx: Ctx, t: number) {
  [58, 120, 184, 236, 298, 352].forEach((x0, i) => {
    const length = 50 + noise(i + 600) * 50;
    for (let y = 0; y < length; y += 2) {
      const x = x0 + Math.round(Math.sin(t * 0.9 + i) * (y / length) * 4 + Math.sin(y * 0.15 + i) * 1.5);
      rect(ctx, '#1f4a24', x, 40 + y, 1, 2);
      if (y % 10 === 0) {
        const side = (y / 10) % 2 ? 1 : -3;
        rect(ctx, '#3f8a40', x + side, 40 + y, 3, 2);
        rect(ctx, '#6cbf55', x + side + 1, 40 + y, 1, 1);
      }
    }
  });
}

function river(ctx: Ctx, t: number) {
  const bands = ['#33685a', '#2c5c50', '#265247', '#21483f', '#1c3f37', '#183730'];
  bands.forEach((color, i) => rect(ctx, color, 0, SHORE + (i * (H - SHORE)) / bands.length, W, 14));
  // The far bank
  rect(ctx, '#2a3d22', 0, SHORE - 1, W, 3);
  rect(ctx, '#466b34', 0, SHORE - 2, W, 1);
  // Wobbly reflections of the trees
  for (const { x, w } of midTrees) {
    for (let y = SHORE + 2; y < SHORE + 50; y += 2) {
      const wobble = Math.round(Math.sin(y * 0.5 + t * 3) * 1.5);
      rect(ctx, '#1a332c', x + wobble, y, w - Math.floor((y - SHORE) / 8), 1);
    }
  }
  // Streaks of light drifting downstream, faster nearer to us.
  for (let i = 0; i < 70; i++) {
    const y = SHORE + 3 + Math.floor(noise(i + 700) * (H - SHORE - 3));
    const speed = 6 + ((y - SHORE) / (H - SHORE)) * 22;
    const length = 3 + Math.floor(noise(i + 800) * 10);
    const x = ((noise(i + 900) * (W + 30) + t * speed) % (W + 30)) - 15;
    rect(ctx, noise(i + 1000) > 0.7 ? '#8fc6b4' : '#4f8a7a', x, y, length, 1);
  }
}

function reeds(ctx: Ctx, t: number) {
  for (let i = 0; i < 26; i++) {
    const left = i < 13;
    const x = left ? 2 + i * 4 : W - 4 - (i - 13) * 4;
    const height = 18 + noise(i + 1100) * 30;
    for (let y = 0; y < height; y++) {
      const bend = Math.round(Math.sin(t * 1.3 + i) * (y / height) ** 2 * 3);
      rect(ctx, y > height - 6 ? '#5aa84a' : '#2d6a33', x + bend, H - y, 2, 1);
    }
  }
}

/** The big trunks at the sides, closest to us. */
function frame(ctx: Ctx) {
  rect(ctx, '#140d09', 0, 0, 16, SHORE + 10);
  rect(ctx, '#2a1d15', 16, 0, 6, SHORE + 6);
  rect(ctx, '#140d09', W - 14, 0, 14, SHORE + 10);
  rect(ctx, '#2a1d15', W - 19, 0, 5, SHORE + 6);
}

function jungle(ctx: Ctx, t: number) {
  sky(ctx);
  far(ctx, t);
  for (const { x, w } of midTrees) trunk(ctx, x, w, 30);
  river(ctx, t);
  leaves(ctx, t);
  vines(ctx, t);
  frame(ctx);
}

// Insects
type Point = { x: number; y: number };

function gnats(ctx: Ctx, t: number) {
  for (let i = 0; i < 36; i++) {
    const swarm = i % 2 ? { x: 120, y: 96 } : { x: 300, y: 80 };
    const x = swarm.x + Math.sin(t * (3 + noise(i) * 4) + i) * (6 + noise(i + 1) * 10);
    const y = swarm.y + Math.sin(t * (4 + noise(i + 2) * 3) + i * 2) * (4 + noise(i + 3) * 6);
    rect(ctx, '#0e1a12', x, y, 1, 1);
  }
}

function fireflies(ctx: Ctx, t: number) {
  for (let i = 0; i < 14; i++) {
    const glow = Math.sin(t * (1.5 + noise(i + 30)) + i * 4);
    if (glow < 0.1) continue;
    const x = Math.round(30 + noise(i + 40) * (W - 60) + Math.sin(t * 0.7 + i) * 10);
    const y = Math.round(50 + noise(i + 50) * 80 + Math.sin(t * 1.1 + i * 3) * 6);
    if (glow > 0.6) rect(ctx, '#6e8f4a', x - 1, y - 1, 3, 3);
    rect(ctx, glow > 0.6 ? '#fff6a8' : '#c8d26a', x, y, 1, 1);
  }
}

function dragonfly(ctx: Ctx, at: Point, facing: number, t: number, body = '#2fb6d8') {
  ctx.save();
  ctx.translate(Math.round(at.x), Math.round(at.y));
  ctx.scale(facing, 1);
  rect(ctx, body, -6, 0, 9, 1);
  rect(ctx, '#155c72', 3, -1, 2, 2);
  const up = Math.floor(t * 24) % 2;
  rect(ctx, '#d6f2fa', -1, up ? -3 : -2, 4, up ? 2 : 1);
  rect(ctx, '#d6f2fa', -1, 1, 4, up ? 1 : 2);
  ctx.restore();
}

function butterfly(ctx: Ctx, at: Point, t: number) {
  const x = Math.round(at.x);
  const y = Math.round(at.y);
  const open = Math.floor(t * 8) % 2;
  rect(ctx, '#2a1d15', x, y - 1, 1, 4);
  if (open) {
    rect(ctx, '#f08a24', x - 3, y - 2, 3, 3);
    rect(ctx, '#f08a24', x + 1, y - 2, 3, 3);
    rect(ctx, '#ffd36b', x - 2, y - 1, 1, 1);
    rect(ctx, '#ffd36b', x + 2, y - 1, 1, 1);
  } else {
    rect(ctx, '#c4661a', x - 1, y - 3, 1, 4);
    rect(ctx, '#c4661a', x + 1, y - 3, 1, 4);
  }
}

function fly(ctx: Ctx, at: Point, t: number) {
  const x = Math.round(at.x);
  const y = Math.round(at.y);
  const up = Math.floor(t * 30) % 2;
  rect(ctx, '#e3eef7', x - 2, up ? y - 3 : y - 2, 2, 2);
  rect(ctx, '#e3eef7', x + 1, up ? y - 3 : y - 2, 2, 2);
  rect(ctx, '#20201c', x - 1, y - 1, 3, 2);
  rect(ctx, '#b02a1e', x + 1, y - 1, 1, 1);
}

function insects(ctx: Ctx, t: number) {
  gnats(ctx, t);
  fireflies(ctx, t);
  // A dragonfly darts, pauses, and darts again.
  const dart = (t: number) => Math.floor(t / 1.5) + ease(t % 1.5, 0, 0.4);
  const a = dart(t);
  dragonfly(ctx, { x: 40 + ((a * 70) % 340), y: 70 + Math.sin(a * 2) * 14 }, 1, t);
  const b = dart(t + 0.7);
  dragonfly(ctx, { x: W - 30 - ((b * 55) % 330), y: 112 + Math.sin(b * 3) * 8 }, -1, t, '#c0408a');
  butterfly(ctx, { x: 60 + t * 18, y: 86 + Math.sin(t * 2.2) * 10 }, t);
  butterfly(ctx, { x: 330 - t * 10, y: 60 + Math.sin(t * 1.7 + 1) * 8 }, t + 0.3);
}

// The frog, built from ellipses, so it can be drawn small on the lily pad or big for the close-up.
type Look = { smile: number; blink: number; cheeks: number; gulp: number };

function frog(ctx: Ctx, cx: number, cy: number, s: number, look: Look) {
  const at = (x: number, y: number) => ({ x: cx + x * s, y: cy + y * s });
  const out = Math.max(1, Math.round(s / 2));
  // Legs, tucked in at the sides
  for (const side of [-1, 1]) {
    const leg = at(side * 12, 6);
    ellipse(ctx, '#1d4a1c', leg.x, leg.y, 6 * s + out, 3 * s + out);
    ellipse(ctx, '#3f9a34', leg.x, leg.y, 6 * s, 3 * s);
    ellipse(ctx, '#62bd48', leg.x - side * s, leg.y - s, 3 * s, 1.2 * s);
  }
  // Body: outline, shadow, color, then highlight
  const body = at(0, 0);
  ellipse(ctx, '#1d4a1c', body.x, body.y, 15 * s + out, 9 * s + out);
  ellipse(ctx, '#2f7f2a', body.x, body.y, 15 * s, 9 * s);
  ellipse(ctx, '#4caf3c', body.x, body.y - s, 14 * s, 7.5 * s);
  ellipse(ctx, '#7bd35a', body.x - 4 * s, body.y - 5 * s, 6 * s, 2 * s);
  // Throat, which swells when it swallows
  const throat = at(0, 5);
  const puff = 1 + look.gulp * 0.6;
  ellipse(ctx, '#bfe08a', throat.x, throat.y, 9 * s * puff, 3.2 * s * puff);
  ellipse(ctx, '#e2f4b4', throat.x, throat.y - s * puff, 6 * s * puff, 1.6 * s * puff);
  // Spots
  for (const [x, y, r] of [
    [-9, -2, 1.6],
    [8, -3, 1.3],
    [3, -6, 1],
  ]) {
    const spot = at(x, y);
    ellipse(ctx, '#2f7f2a', spot.x, spot.y, r * s, r * s * 0.7);
  }
  // Rosy cheeks
  if (look.cheeks > 0) {
    for (const side of [-1, 1]) {
      const cheek = at(side * 10, 2);
      ellipse(ctx, '#e3829a', cheek.x, cheek.y, 2.6 * s * look.cheeks, 1.4 * s * look.cheeks);
      ellipse(ctx, '#f3a8b8', cheek.x - s * 0.6, cheek.y - s * 0.4, s * look.cheeks, 0.5 * s * look.cheeks);
    }
  }
  // Mouth: a wide line whose ends curl up as it smiles
  const half = 11 * s;
  const thick = Math.max(1, Math.round(s * 0.6));
  for (let x = -half; x <= half; x++) {
    const across = x / half;
    const y = cy + 1.5 * s - (0.4 + look.smile * 5) * s * across * across;
    rect(ctx, '#1d3a18', Math.round(cx + x), Math.round(y), 1, thick);
  }
  // Eyes on top
  for (const side of [-1, 1]) {
    const eye = at(side * 8, -8);
    ellipse(ctx, '#1d4a1c', eye.x, eye.y, 5 * s + out, 4.6 * s + out);
    ellipse(ctx, '#4caf3c', eye.x, eye.y, 5 * s, 4.6 * s);
    ellipse(ctx, '#f4f1d0', eye.x, eye.y + 0.3 * s, 3.6 * s, 3.3 * s);
    ellipse(ctx, '#d8b640', eye.x, eye.y + 0.3 * s, 2.6 * s, 2.5 * s);
    ellipse(ctx, '#121812', eye.x, eye.y + 0.3 * s, 2.2 * s, 1.2 * s);
    rect(ctx, '#ffffff', Math.round(eye.x - 1.6 * s), Math.round(eye.y - 1.4 * s), Math.max(1, s), Math.max(1, s));
    // The lid comes down from the top: all the way to blink, partway for a happy squint.
    const lid = look.blink * 7 * s;
    if (lid >= 1) {
      for (let y = 0; y < lid; y++) {
        const row = eye.y - 3.6 * s + y;
        const w = Math.round(3.9 * s * Math.sqrt(Math.max(0, 1 - ((row - eye.y) / (3.7 * s)) ** 2)));
        rect(ctx, '#4caf3c', Math.round(eye.x) - w, Math.round(row), w * 2 + 1, 1);
      }
      const edge = eye.y - 3.6 * s + lid;
      const w = Math.round(3.9 * s * Math.sqrt(Math.max(0, 1 - ((edge - eye.y) / (3.7 * s)) ** 2)));
      rect(ctx, '#1d4a1c', Math.round(eye.x) - w, Math.round(edge), w * 2 + 1, out);
    }
  }
}

function lilyPad(ctx: Ctx, cx: number, cy: number) {
  ellipse(ctx, '#173a2a', cx + 2, cy + 2, 32, 8);
  ellipse(ctx, '#2f7d3a', cx, cy, 31, 8);
  ellipse(ctx, '#45a04a', cx - 2, cy - 1, 28, 6);
  ellipse(ctx, '#6cc160', cx - 10, cy - 3, 9, 2);
  // Veins, and the notch that every lily pad has
  for (let i = 1; i < 6; i++) rect(ctx, '#2f7d3a', cx - 26 + i * 9, cy - 1, 1, 3);
  for (let y = 0; y <= 8; y++) rect(ctx, '#2c5c50', cx + 4 + Math.round(y * 0.6), cy + y, Math.round(y * 0.9) + 1, 1);
  // A small flower at the back
  ellipse(ctx, '#f2a6c4', cx + 20, cy - 5, 4, 2);
  ellipse(ctx, '#ffe3ef', cx + 20, cy - 6, 2, 1);
  rect(ctx, '#ffd84d', cx + 20, cy - 6, 1, 1);
}

// The story's timing, shared by the drawing and the sounds.
const ARRIVE = 5.5;
const SNAP = 7;
const OUT = 0.14;
const BACK = 0.3;
const GULP = SNAP + OUT + BACK + 0.1;
const PAD_Y = 172;
const padX = (t: number) => -40 + ease(t, 0, ARRIVE) * 230 + Math.sin(t * 0.5) * 2;
const bob = (t: number) => Math.round(Math.sin(t * 2.1) * 1.2);
const mouthOf = (t: number) => ({ x: Math.round(padX(t)), y: PAD_Y - 11 + bob(t) + 2 });

/** The fly wanders, then comes to see what the frog is. */
function flyAt(t: number): Point {
  const near = ease(t, 4, 2.8);
  const home = { x: 300 + Math.sin(t * 0.8) * 40, y: 80 + Math.sin(t * 1.3) * 20 };
  const frogSide = { x: 236 + Math.sin(t * 2.5) * 8, y: 118 + Math.sin(t * 3.7) * 6 };
  return {
    x: home.x + (frogSide.x - home.x) * near + Math.sin(t * 13) * 2,
    y: home.y + (frogSide.y - home.y) * near + Math.sin(t * 17) * 2,
  };
}
const CAUGHT = flyAt(SNAP + OUT);

function tongue(ctx: Ctx, from: Point, to: Point) {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y));
  for (let i = 0; i <= steps; i++) {
    const x = from.x + ((to.x - from.x) * i) / steps;
    const y = from.y + ((to.y - from.y) * i) / steps;
    rect(ctx, '#a83a5a', x - 1, y, 3, 2);
    rect(ctx, '#ff7d9c', x - 1, y - 1, 3, 1);
  }
  ellipse(ctx, '#a83a5a', to.x, to.y, 3, 2);
  ellipse(ctx, '#ff9ab4', to.x - 1, to.y - 1, 1, 1);
}

const chirp: Sound = (s, when) => {
  s.tone(when, { freq: 2600, to: 3600, seconds: 0.07, wave: 'sine', volume: 0.08 });
  s.tone(when + 0.1, { freq: 2800, to: 3900, seconds: 0.07, wave: 'sine', volume: 0.07 });
};
const buzz: Sound = (s, when) => {
  s.tone(when, { freq: 210, to: 240, seconds: 0.6, wave: 'sawtooth', volume: 0.05, wobble: [40, 30], muffle: 900 });
};
const river_: Sound = (s, when) => {
  s.hiss(when, { freq: 700, to: 500, seconds: 2.2, volume: 0.05, focus: 1, flutter: 3 });
};

/** Bokeh: soft circles of light, for the blurred jungle behind the close-up. */
function blur(ctx: Ctx, t: number) {
  const bands = ['#12302a', '#173a31', '#1d4538', '#245140', '#2b5c48'];
  bands.forEach((color, i) => rect(ctx, color, 0, (i * H) / bands.length, W, H / bands.length + 1));
  for (let i = 0; i < 18; i++) {
    const x = noise(i + 1200) * W + Math.sin(t * 0.4 + i) * 4;
    const y = noise(i + 1300) * 150;
    const r = 8 + noise(i + 1400) * 16;
    ellipse(ctx, noise(i + 1500) > 0.5 ? '#2f6a48' : '#3a7a50', x, y, r, r);
  }
  for (let i = 0; i < 10; i++) {
    const glow = 0.5 + Math.sin(t * 1.6 + i * 2) * 0.5;
    if (glow < 0.3) continue;
    const x = noise(i + 1600) * W;
    const y = 20 + noise(i + 1700) * 120;
    ellipse(ctx, '#8a9a4a', x, y, 5, 5);
    ellipse(ctx, '#d8d878', x, y, 3, 3);
  }
  rect(ctx, '#2c5c50', 0, 186, W, H - 186);
  rect(ctx, '#4f8a7a', 0, 186, W, 1);
}

export default animation({
  width: W,
  height: H,
  thumbnail: SNAP + OUT,
  ink: '#0b1f1a',
  captionColor: '#e2f4b4',
  scenes: [
    {
      seconds: 9,
      caption: 'Down by the jungle river,\nsomeone is drifting along.',
      draw(ctx, t) {
        jungle(ctx, t);
        const x = padX(t);
        const y = PAD_Y + bob(t);
        ring(ctx, '#4f8a7a', x, PAD_Y + 2, 36 + ((t * 6) % 10), 10 + ((t * 6) % 10) / 3);
        lilyPad(ctx, x, y);
        // The tongue goes out, then comes back with the fly.
        const reach = t < SNAP + OUT ? clamp((t - SNAP) / OUT) : 1 - clamp((t - SNAP - OUT) / BACK);
        const mouth = mouthOf(t);
        const tip = { x: mouth.x + (CAUGHT.x - mouth.x) * reach, y: mouth.y + (CAUGHT.y - mouth.y) * reach };
        const swallow = Math.sin(clamp((t - GULP) / 0.5) * Math.PI);
        const waiting = t > ARRIVE ? 0.15 : 0;
        frog(ctx, x, y - 11, 1, { smile: waiting, blink: Number(t % 3.2 > 3.05), cheeks: 0, gulp: swallow });
        insects(ctx, t);
        if (reach > 0) tongue(ctx, mouth, tip);
        if (t < SNAP + OUT) fly(ctx, flyAt(t), t);
        else if (reach > 0) fly(ctx, tip, t);
        reeds(ctx, t);
      },
      labels: (t) => (t > GULP + 0.2 ? [{ text: 'gulp', x: 220, y: 150, size: 9, color: '#e2f4b4' }] : []),
      sounds: [
        ...every(2.2, 0, 8.8, { sound: river_ }),
        ...every(1.7, 0.4, 8, { sound: chirp, pitch: 1 }),
        ...every(0.9, 4.2, SNAP, { sound: buzz }),
        { at: SNAP, sound: slurp, pitch: 1.5 },
        { at: SNAP + OUT + BACK, sound: plop },
        { at: GULP, sound: gulp },
      ],
    },
    {
      seconds: 5,
      draw(ctx, t) {
        blur(ctx, t);
        lilyPad(ctx, 192, 212);
        const smile = ease(t, 0.8, 0.8);
        const blink = t > 0.5 && t < 0.62 ? 1 : 0;
        frog(ctx, 192, 172 + bob(t), 6, { smile, blink: blink || smile * 0.2, cheeks: ease(t, 1.2, 0.6), gulp: 0 });
        // Sparkles of delight
        for (let i = 0; i < 4; i++) {
          const age = (t - 1.6 - i * 0.35) % 1.4;
          if (t < 1.6 + i * 0.35 || age > 0.6) continue;
          const x = Math.round(i % 2 ? 300 - i * 6 : 84 + i * 6);
          const y = Math.round(70 + i * 12 - age * 20);
          const size = age < 0.3 ? 2 : 1;
          rect(ctx, '#fff6a8', x - size * 2, y, size * 4 + 1, 1);
          rect(ctx, '#fff6a8', x, y - size * 2, 1, size * 4 + 1);
        }
      },
      labels: (t) => (t > 1.6 ? [{ text: 'Delicious.', x: W / 2, y: 40, size: 18, color: '#e2f4b4' }] : []),
      sounds: [
        { at: 0.8, sound: giggle },
        { at: 1.6, sound: ding, volume: 0.4 },
        { at: 2.4, sound: chirp },
      ],
    },
  ],
  music: {
    bpm: 96,
    wave: 'triangle',
    lead: 'E5 . G5 . A5 - G5 . E5 . D5 . C5 - . . D5 . E5 . G5 - E5 . D5 . C5 . A4 - . .',
    bass: 'A2 . . . E3 . . . F2 . . . C3 . . . D3 . . . A2 . . . G2 . . . C3 . . .',
    drums: 'k . h . . h s . k . h . . h s h',
  },
});
