// The title screen of a made-up hockey game: a loop of 8 seconds that plays behind the menu.
import { animation, clamp, rect, sprite, stack, type Ctx } from 'pixelvid';
import { scrape, tick } from 'pixelvid/sounds';
import {
  backdrop,
  bankTop,
  blade,
  dog,
  follow,
  goalie,
  GREEN,
  H,
  LOOP,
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
  wrap,
  type Key,
} from './rink.ts';

// ---------- Two skaters passing the puck ----------

/**
 * One lap: along the near side with the puck, a hard stop, a pass back up the ice, then along the far side without
 * it and another stop. The second skater does the same lap half a loop later, a little nearer and farther.
 */
const lap = (near: number, far: number): Key[] => [
  { t: 0, x: 40, y: near - 4, face: 1 },
  { t: 0.6, x: 60, y: near, ease: 'in' },
  { t: 2.4, x: 214, y: near + 2 },
  { t: 3.0, x: 246, y: near, ease: 'out' },
  { t: 3.5, x: 246, y: near, face: -1 },
  { t: 4.2, x: 230, y: far + 2, ease: 'in' },
  { t: 6.4, x: 80, y: far },
  { t: 7.0, x: 48, y: far + 2, ease: 'out' },
  { t: 7.4, x: 48, y: far + 2, face: 1 },
  { t: 8.0, x: 40, y: near - 4, ease: 'both', face: 1 },
];
const skaters = [
  { look: RED, keys: lap(154, 126), shift: 0 },
  { look: GREEN, keys: lap(158, 122), shift: 4 },
];
const at = (who: (typeof skaters)[number], time: number) => follow(who.keys, wrap(time + who.shift));

/** Each pass leaves the stick at `from` seconds and reaches the other skater's stick at `to`. */
const PASSES = [
  { from: 3.3, to: 3.9, by: 0 },
  { from: 7.3, to: 7.9, by: 1 },
];

function puckAt(time: number) {
  const t = wrap(time);
  for (const { from, to, by } of PASSES) {
    if (t < from || t >= to) continue;
    const a = at(skaters[by]!, from);
    const b = at(skaters[1 - by]!, to);
    const start = blade(a.x, a.y, a.face, from);
    const end = blade(b.x, b.y, b.face, to);
    const p = (t - from) / (to - from);
    return { x: start.x + (end.x - start.x) * p, y: start.y + (end.y - start.y) * p };
  }
  // Otherwise someone has it: the green skater between their catch and their pass, the red one the rest of the time.
  const who = skaters[t >= 3.9 && t < 7.3 ? 1 : 0]!;
  const { x, y, face } = at(who, t);
  return blade(x, y, face, t);
}

/** The stick comes up a little for each pass. */
function stickUp(by: number, time: number) {
  const t = wrap(time);
  const pass = PASSES.find((p) => p.by === by)!;
  return clamp(1 - Math.abs(t - (pass.from - 0.12)) / 0.2) * 0.45;
}

// ---------- The logo ----------

// prettier-ignore
const font: Record<string, string[]> = {
  S: ['.###.', '#...#', '#....', '.###.', '....#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
};

/** A word in the font above, shaded from light at the top to dark at the bottom, with a dark outline. */
function logoArt(word: string) {
  const rows = font.S!.map((_, r) => {
    const shade = r < 3 ? 'A' : r < 5 ? 'B' : 'C';
    return `.${[...word].map((letter) => font[letter]![r]!.replaceAll('#', shade)).join('.')}.`;
  });
  const letters = ['.'.repeat(rows[0]!.length), ...rows, '.'.repeat(rows[0]!.length)];
  const filled = (x: number, y: number) => (letters[y]?.[x] ?? '.') !== '.';
  const outline = letters.map((row, y) =>
    [...row]
      .map((_, x) => ([-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => filled(x + dx, y + dy))) ? 'O' : '.'))
      .join(''),
  );
  return stack(outline, letters);
}
const logo = logoArt('SHINNY');
const shadow = logo.map((row) => row.replace(/[^.]/g, 'Z'));
const LOGO = { x: 22, y: 12, scale: 3 };
const logoColors = { A: '#f4faff', B: '#a8d0f8', C: '#5a8ae0', O: '#0b0d24', Z: '#05061a' };

function drawLogo(ctx: Ctx, time: number) {
  const { x, y, scale } = LOGO;
  sprite(ctx, shadow, logoColors, x + scale, y + scale, { scale, anchor: 'topleft' });
  sprite(ctx, logo, logoColors, x, y, { scale, anchor: 'topleft' });
  // A glint that sweeps across the letters once a loop.
  const sweep = (wrap(time) / LOOP) * (logo[0]!.length + logo.length + 20) - 10;
  logo.forEach((row, r) =>
    [...row].forEach((pixel, c) => {
      const d = c + r - sweep;
      if ('ABC'.includes(pixel) && d >= 0 && d < 2) rect(ctx, '#ffffff', x + c * scale, y + r * scale, scale, scale);
    }),
  );
}

// ---------- The dog ----------

/** Once a loop, a dog runs along the snowbank in front, on top of its bumps. */
function dogAt(time: number) {
  const t = wrap(time);
  const x = Math.round(-24 + (t / LOOP) * (W + 48));
  return { x, y: bankTop(x) + 3, face: 1, vx: (W + 48) / LOOP };
}

// ---------- The video ----------

export default animation({
  width: W,
  height: H,
  ink: '#0b0d24',
  thumbnail: 2.8,
  scenes: [
    {
      seconds: LOOP,
      draw(ctx, t) {
        backdrop(ctx, t);
        netBack(ctx);
        const p = puckAt(t);
        const keeper = { x: 290, y: Math.round(138 + clamp((p.y - 140) / 5, -3, 3)) };
        // Whoever is nearer is drawn later, in front.
        const people = [
          ...skaters.map((who, i) => {
            const { x, y, face, pose } = at(who, t);
            return { y, draw: () => skater(ctx, who.look, x, y, face, pose, t, stickUp(i, t)) };
          }),
          { y: keeper.y, draw: () => goalie(ctx, keeper.x, keeper.y) },
        ];
        for (const { draw } of people.sort((a, b) => a.y - b.y)) draw();
        netFront(ctx);
        puck(ctx, p.x, p.y);
        for (const who of skaters) {
          for (const stop of stops(who.keys)) spray(ctx, stop.x, stop.y, stop.face, wrap(t + who.shift - stop.at));
          puffs(ctx, (time) => at(who, time), t, who.shift / 5);
        }
        snowbank(ctx);
        const d = dogAt(t);
        dog(ctx, d.x, d.y, d.face, t);
        puffs(ctx, (time) => ({ ...dogAt(time), y: dogAt(time).y + 8 }), t, 0.3);
        snowfall(ctx, t);
        drawLogo(ctx, t);
      },
      labels: () => [{ text: 'pond hockey under the moon', x: 80, y: 53, color: '#c8d8f8' }],
      sounds: [
        { at: 2.62, sound: scrape, pitch: 0.7, volume: 0.6 },
        { at: 2.7, sound: scrape, pitch: 0.5, volume: 0.5 },
        { at: 6.62, sound: scrape, pitch: 0.65, volume: 0.6 },
        { at: 6.7, sound: scrape, pitch: 0.55, volume: 0.5 },
        { at: 3.3, sound: tick, pitch: 0.5 },
        { at: 3.9, sound: tick, pitch: 0.45 },
        { at: 7.3, sound: tick, pitch: 0.5 },
        { at: 7.9, sound: tick, pitch: 0.45 },
      ],
    },
  ],
  // 32 steps at 120 beats a minute: exactly one loop, so the tune starts over with the picture.
  music: {
    bpm: 120,
    wave: 'triangle',
    lead: 'E5 - G5 - A5 - G5 E5 D5 - E5 - C5 - - - E5 - G5 - A5 - C6 A5 G5 - E5 D5 E5 - - -',
    bass: 'C3 - - - G2 - - - A2 - - - F2 - - - C3 - - - G2 - - - F2 - - - G2 - - -',
    drums: 'k . h . s . h . k . h . s . h h',
  },
});
