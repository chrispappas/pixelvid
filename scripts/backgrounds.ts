// Draws the pixel-art backgrounds of the example pages into example/backgrounds as SVG files.
// Run it with `npm run backgrounds` after changing a scene here. style.css says how big each is shown.
import { writeFileSync } from 'node:fs';
import { noise } from '../src/animation.ts';

const OUT = 'example/backgrounds';
const { sin, sqrt, PI, max, trunc } = Math;
const mod = (n: number, m: number) => ((n % m) + m) % m;
/** Rounds halves to even, so the pictures match the ones first drawn in Python. */
const round = (n: number) => {
  const r = Math.round(n);
  return Math.abs(n % 1) === 0.5 && r % 2 ? r - 1 : r;
};

/** A picture made of 1-pixel squares. Whatever runs off the left or right comes back on the other side, so it repeats across without a seam, and tiles also wrap top to bottom. */
class Pic {
  private pixels = new Map<number, string>();
  readonly w: number;
  readonly h: number;
  readonly tile: boolean;
  constructor(w: number, h: number, tile = false) {
    this.w = w;
    this.h = h;
    this.tile = tile;
  }

  rect(color: string, x: number, y: number, w: number, h: number) {
    for (let j = 0; j < trunc(h); j++)
      for (let i = 0; i < trunc(w); i++) {
        const X = mod(trunc(x) + i, this.w);
        const Y = this.tile ? mod(trunc(y) + j, this.h) : trunc(y) + j;
        if (Y >= 0 && Y < this.h) this.pixels.set(Y * this.w + X, color);
      }
  }

  ellipse(color: string, cx: number, cy: number, rx: number, ry: number) {
    const rows = max(1, round(ry));
    for (let y = -rows; y <= rows; y++) {
      const w = round(rx * sqrt(max(0, 1 - (y / (rows + 0.5)) ** 2)));
      this.rect(color, cx - w, cy + y, 2 * w + 1, 1);
    }
  }

  /** Rows of letters, each a color from `colors`. Any other letter is left empty. */
  sprite(rows: string[], colors: Record<string, string>, x: number, y: number) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => colors[ch] && this.rect(colors[ch], x + i, y + j, 1, 1)));
  }

  /** Writes each row as runs of one color, which keeps the file small. */
  save(name: string) {
    const out: string[] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w;) {
        const color = this.pixels.get(y * this.w + x);
        if (!color) {
          x++;
          continue;
        }
        let end = x;
        while (end < this.w && this.pixels.get(y * this.w + end) === color) end++;
        out.push(`<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${color}"/>`);
        x = end;
      }
    const { w, h } = this;
    writeFileSync(
      `${OUT}/${name}.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges">${out.join('')}</svg>\n`,
    );
  }
}

/** A square tile of scattered stars, with an optional few that twinkle. */
type Twinkle = [x: number, y: number, color: string];
function stars(name: string, size: number, count: number, colors: string[], seed: number, twinkles: Twinkle[] = []) {
  const p = new Pic(size, size, true);
  for (let i = 0; i < count; i++)
    p.rect(colors[i % colors.length], trunc(noise(i + seed) * size), trunc(noise(i + seed + 500) * size), 1, 1);
  for (const [x, y, color] of twinkles) p.sprite(['.X.', 'XOX', '.X.'], { X: color, O: '#ffffff' }, x, y);
  p.save(name);
}

// ---------- Space ----------

stars('space-stars', 160, 28, ['#2e3266', '#3e4380', '#5a609e', '#8a90c8'], 0, [
  [40, 60, '#6a70b8'],
  [130, 130, '#6a70b8'],
]);

/** A planet with a tilted ring, half behind it and half in front. */
function planet() {
  const S = 64;
  const C = S / 2;
  const R = 15;
  const TILT = -0.32; // the ring leans: its middle moves this many pixels down for each one across
  const p = new Pic(S, S);
  const ring = (front: boolean) => {
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const dx = x - C;
        const dy = y - C - dx * TILT;
        const outer = (dx / 29) ** 2 + (dy / 8) ** 2;
        const inner = (dx / 20) ** 2 + (dy / 5.5) ** 2;
        if (outer > 1 || inner <= 1 || dy > 0 !== front) continue;
        const band = sqrt(outer);
        p.rect(band > 0.93 ? '#f2d58a' : band > 0.8 ? '#d9b066' : band > 0.74 ? '#b88d4a' : '#e8c47a', x, y, 1, 1);
      }
  };
  ring(false);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x - C;
      const dy = y - C;
      if (dx * dx + dy * dy > R * R) continue;
      // Light from the top left, with bands of cloud
      const v = (-dx - dy) / (R * 1.4) + 0.2 + sin((dy - dx * TILT) * 0.75) * 0.15;
      p.rect(
        v < -0.45 ? '#8a6a3a' : v < -0.1 ? '#b0884a' : v < 0.3 ? '#d4a860' : v < 0.65 ? '#ecc884' : '#f8e2a8',
        x,
        y,
        1,
        1,
      );
      // The ring's shadow, just below where it crosses
      const across = dy - dx * TILT;
      if (across > 4.6 && across < 6.2) p.rect('#6e5230', x, y, 1, 1);
    }
  ring(true);
  p.save('space-planet');
}
planet();

/** Two ridges of moon, with dust, craters and pebbles. */
function moon() {
  const W = 128;
  const H = 64;
  const p = new Pic(W, H);
  const surface = (x: number, base: number, amp: number, k: number) =>
    base - amp * (0.5 + 0.5 * sin(((2 * PI * x) / W) * k)) - amp * 0.35 * sin(((2 * PI * x) / W) * (k + 2) + 1);
  for (let x = 0; x < W; x++) {
    const top = round(surface(x, 14, 8, 1));
    p.rect('#4a4d72', x, top, 1, H);
    p.rect('#6a6e98', x, top, 1, 1);
  }
  for (let x = 0; x < W; x++) {
    const top = round(surface(x, 26, 6, 2));
    p.rect('#3d4060', x, top, 1, H);
    p.rect('#5a5e88', x, top, 1, 1);
  }
  for (let i = 0; i < 24; i++)
    p.ellipse(
      i % 2 ? '#383a58' : '#43466a',
      noise(i + 7000) * W,
      32 + noise(i + 7100) * 30,
      4 + noise(i + 7200) * 10,
      1 + noise(i) * 2,
    );
  // Craters are flattened, as if seen at an angle: small far back, bigger in front, one to each slot across.
  const spots = Array.from({ length: 8 }, (_, i) => ({
    y: 30 + noise(i + 7300) * 32,
    x: mod(i * 16 + noise(i + 7400) * 10, W),
    i,
  })).sort((a, b) => a.y - b.y);
  for (const { x, y, i } of spots) {
    const r = 1.5 + ((y - 28) / 34) * 3 + noise(i + 7500) ** 2 * 9;
    const ry = max(1, r * 0.38);
    p.ellipse('#5a5e88', x, y - 1, r + 1, ry + 1); // raised rim, lit
    p.ellipse('#2c2e48', x, y, r, ry); // inside, in shadow
    p.ellipse('#34365a', x + r * 0.25, y + ry * 0.3, r * 0.65, ry * 0.55); // floor
    p.rect('#7a7eaa', x - r * 0.2, y + ry, r * 0.9, 1); // lit far edge
  }
  for (let i = 0; i < 40; i++) {
    const x = noise(i + 7600) * W;
    const y = 30 + noise(i + 7700) * 34;
    p.rect('#6a6e98', x, y, 1, 1);
    p.rect('#2c2e48', x + 1, y, 1, 1);
  }
  p.save('space-ground');
}
moon();

// ---------- Forest ----------

/** Rolling hills covered in trees, seen from above, paler as they get farther away. */
function forest() {
  const W = 256;
  const H = 180;
  const p = new Pic(W, H);
  ['#7cc7f2', '#8fd0f2', '#a6daf0', '#bfe3ee'].forEach((color, i) => p.rect(color, 0, i * 8, W, 8));
  for (const [x, y, w] of [
    [30, 6, 26],
    [120, 12, 34],
    [200, 4, 20],
  ]) {
    p.rect('#ffffff', x, y, w, 2);
    p.rect('#e8f4fa', x + 4, y + 2, w - 6, 1);
    p.rect('#ffffff', x + 6, y - 1, trunc(w / 2), 1);
  }
  // Back to front: base, height of the bumps, period, phase, ground, tree colors dark to light, tree size
  const layers: [number, number, number, number, string, string[], number][] = [
    [34, 5, 128, 0.0, '#8fb7a8', ['#7fa898', '#9cc4b2'], 1],
    [50, 8, 256, 1.1, '#6f9f86', ['#5f9076', '#86b598'], 1.5],
    [70, 10, 128, 2.3, '#4f8a62', ['#3f7a52', '#6aa874', '#8cc47e'], 2],
    [96, 14, 256, 0.7, '#3a7a48', ['#2c6a3a', '#4f9a52', '#76bc5e'], 3],
    [126, 16, 128, 3.0, '#2d6a3a', ['#1f5a2e', '#3f8a40', '#64b04e', '#8fd068'], 4],
    [158, 18, 256, 1.9, '#215a2c', ['#174a22', '#2f7d3a', '#52a446', '#7cc45c'], 5.5],
  ];
  layers.forEach(([base, amp, period, phase, ground, trees, r], k) => {
    const ridge = (x: number) =>
      base -
      amp * (0.5 + 0.5 * sin((2 * PI * x) / period + phase)) -
      amp * 0.3 * sin((2 * PI * x * 2) / period + phase * 2);
    for (let x = 0; x < W; x++) {
      const top = round(ridge(x));
      p.rect(ground, x, top, 1, H - top);
      p.rect(trees[0], x, top + 10 + r * 4, 1, H); // darker toward the foot of the hill
    }
    // Treetops cover the upper slope, drawn back to front so the nearer ones overlap.
    const count = trunc((W * 9) / (r * r)) + 40;
    const spots = Array.from({ length: count }, (_, i) => {
      const x = noise(i + k * 1000) * W;
      return { x, y: ridge(x) + noise(i + k * 1000 + 500) ** 1.5 * (8 + r * 4) - r * 0.3 };
    }).sort((a, b) => a.y - b.y || a.x - b.x);
    for (const { x, y } of spots) {
      const shade = trunc(noise(x * 3 + y) * (trees.length - 1));
      if (r <= 1.2) {
        p.rect(trees[shade], x, y, 2, 1);
        p.rect(trees.at(-1)!, x, y - 1, 1, 1);
        continue;
      }
      p.ellipse(trees[0], x, y + 1, r + 0.5, r * 0.8); // shadow
      p.ellipse(trees[1 + (shade % (trees.length - 1))], x, y, r, r * 0.75);
      p.ellipse(trees.at(-1)!, x - r * 0.35, y - r * 0.35, r * 0.4, r * 0.3); // sun from the top left
    }
  });
  p.save('forest-hills');
}
forest();

// ---------- City ----------

/** A row of far buildings, flat and dim, with a few lit windows. */
function farCity() {
  const p = new Pic(128, 90);
  for (let x = 0, i = 0; x < 128; i++) {
    const w = Math.min(8 + trunc(noise(i + 2000) * 12), 128 - x);
    const top = 20 + trunc(noise(i + 2100) * 45);
    p.rect('#2c2550', x, top, w, 90 - top);
    if (noise(i + 2200) > 0.6) p.rect('#2c2550', x + trunc(w / 2) - 1, top - 8, 2, 8); // antenna
    for (let wy = top + 4; wy < 86; wy += 5)
      for (let wx = x + 2; wx < x + w - 2; wx += 3) if (noise(wx * 7 + wy) > 0.82) p.rect('#8a6fb8', wx, wy, 1, 2);
    x += w + trunc(noise(i + 2300) * 3);
  }
  p.save('city-far');
}
farCity();

/** Near buildings with lit windows, water towers and antennas, and a street with lamps. */
function city() {
  const p = new Pic(192, 120);
  const walls = [
    ['#1b1838', '#24204a'],
    ['#221a3a', '#2e2450'],
    ['#161a33', '#202648'],
    ['#24183a', '#30214c'],
  ];
  const lights = ['#ffd36b', '#ffe9a8', '#ff9a5c', '#8fe3ff'];
  for (let x = 0, i = 0; x < 192; i++) {
    const w = Math.min(18 + trunc(noise(i + 3000) * 20), 192 - x);
    const top = 20 + trunc(noise(i + 3100) * 60);
    const [dark, lit] = walls[i % 4];
    p.rect(dark, x, top, w, 112 - top);
    p.rect(lit, x + 1, top + 1, max(1, trunc(w / 3)), 111 - top);
    p.rect('#3a3266', x, top, w, 1);
    const roof = noise(i + 3200);
    if (roof > 0.7) {
      p.rect('#3a3266', x + 4, top - 7, 6, 5);
      p.rect('#1b1838', x + 5, top - 2, 1, 2);
      p.rect('#1b1838', x + 8, top - 2, 1, 2);
    } else if (roof > 0.45) {
      p.rect('#3a3266', x + trunc(w / 2), top - 10, 1, 10);
      p.rect('#ff4d5e', x + trunc(w / 2), top - 11, 1, 1);
    }
    for (let wy = top + 4; wy < 104; wy += 6)
      for (let wx = x + 3; wx < x + w - 3; wx += 5) {
        const n = noise(wx * 13 + wy * 3 + i);
        if (n > 0.45) p.rect(n > 0.55 ? lights[trunc(noise(wx + wy * 5) * 4)] : '#3d3566', wx, wy, 2, 3);
      }
    x += w;
  }
  p.rect('#14121f', 0, 112, 192, 8);
  p.rect('#3a3266', 0, 112, 192, 1);
  for (let x = 4; x < 192; x += 16) p.rect('#ffd36b', x, 116, 6, 1);
  for (const x of [30, 110, 170]) {
    p.rect('#3a3266', x, 98, 1, 14);
    p.rect('#3a3266', x, 98, 4, 1);
    p.rect('#ffe9a8', x + 3, 99, 2, 1);
  }
  p.save('city-buildings');
}
city();

stars('city-stars', 160, 10, ['#3a3070', '#5a4a98'], 4000);

function moonInTheCity() {
  const p = new Pic(24, 24);
  p.ellipse('#ffe9b8', 12, 12, 9, 9);
  p.ellipse('#fff6dc', 10, 10, 5, 5);
  p.ellipse('#e8cf98', 15, 15, 2, 2);
  p.ellipse('#e8cf98', 8, 15, 1, 1);
  p.save('city-moon');
}
moonInTheCity();

// ---------- Sunset ----------

/** A few soft sparkles in muted colors. */
function sparkles() {
  const p = new Pic(160, 160, true);
  for (let i = 0; i < 14; i++) {
    const x = trunc(noise(i + 5000) * 160);
    const y = trunc(noise(i + 5100) * 160);
    const color = ['#9a6fc0', '#c77aa8', '#e0a070'][i % 3];
    if (i % 4 === 0) p.sprite(['.X.', 'XXX', '.X.'], { X: color }, x, y);
    else p.rect(color, x, y, 1, 1);
  }
  p.save('sunset-sparkles');
}
sparkles();

/** Three layers of blocky hills, purple behind two greens, stepping up two pixels at a time. */
function hills() {
  const H = 40;
  const p = new Pic(64, H);
  for (const [color, base, amp, period, phase] of [
    ['#7a3fb0', 14, 8, 64, 0],
    ['#3fae6c', 24, 6, 32, 1.3],
    ['#2f8f57', 32, 4, 16, 2.1],
  ] as const)
    for (let x = 0; x < 64; x++) {
      let top = round(base - amp * (0.5 + 0.5 * sin((2 * PI * x) / period + phase)));
      top -= top % 2;
      p.rect(color, x, top, 1, H - top);
    }
  p.save('sunset-hills');
}
hills();
