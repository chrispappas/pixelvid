import { animation, clamp, every, HEIGHT, noise, rect, sprite, WIDTH, type Ctx } from 'pixelvid';
import { boing, burp, giggle, plop, slurp } from 'pixelvid/sounds';

// prettier-ignore
export const frog = [
  '..WW....WW..',
  '.WKWG..GWKW.',
  '.GGGGGGGGGG.',
  'GGGGGGGGGGGG',
  'GKGGGGGGGGKG',
  'GGKKKKKKKKGG',
  '.GLLLLLLLLG.',
  'GGLLLLLLLLGG',
  'GG.GG..GG.GG',
];
// Two versions of the fly, swapped quickly, make it buzz.
// prettier-ignore
const fly = [
  [
    'W...W',
    '.WKW.',
    '..K..',
  ],
  [
    '.....',
    'WWKWW',
    '..K..',
  ],
];
export const colors = { W: '#ffffff', K: '#1c2b2a', G: '#5cc46a', L: '#c9f0a4' };

const FROG = { x: 72, y: 100 };
/** Where the fly is. A sum of waves never quite repeats, so it looks restless. */
const flyAt = (t: number) => ({ x: 178 + Math.sin(t * 3) * 22, y: 66 + Math.sin(t * 5.3) * 10 });

function pond(ctx: Ctx, t: number) {
  rect(ctx, '#23606e', 0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < 40; i++) {
    const x = noise(i) * WIDTH + Math.sin(t + i) * 3;
    rect(ctx, '#34808c', x, 40 + noise(i + 40) * 104, 8, 1);
  }
  rect(ctx, '#2f8f57', FROG.x - 34, 117, 68, 6);
  rect(ctx, '#3fae6c', FROG.x - 30, 115, 60, 5);
}

function drawFrog(ctx: Ctx, x: number, y: number) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(4, 4);
  sprite(ctx, frog, colors, 0, 0);
  ctx.restore();
}

function drawFly(ctx: Ctx, x: number, y: number, t: number) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(2, 2);
  sprite(ctx, fly[Math.floor(t * 15) % 2], colors, 0, 0);
  ctx.restore();
}

/** The tongue is a row of small squares from the frog's mouth to x, y. */
function tongue(ctx: Ctx, x: number, y: number) {
  const mouth = { x: FROG.x + 4, y: FROG.y + 4 };
  for (let i = 0; i <= 40; i++) {
    rect(ctx, '#ff7d9c', mouth.x + ((x - mouth.x) * i) / 40 - 2, mouth.y + ((y - mouth.y) * i) / 40 - 2, 5, 5);
  }
}

const SNAP = 1;
const CAUGHT = flyAt(SNAP + 0.25);

export default animation({
  thumbnail: 5.25,
  ink: '#12323a',
  transition: 'blocks',
  scenes: [
    {
      seconds: 4,
      caption: 'A frog is waiting\nfor lunch.',
      draw(ctx, t) {
        pond(ctx, t);
        const hop = Math.max(0, Math.sin(((t - 2.5) * Math.PI) / 0.5)) * Number(t > 2.5 && t < 3);
        drawFrog(ctx, FROG.x, FROG.y - hop * 12);
        const { x, y } = flyAt(t);
        drawFly(ctx, x, y, t);
      },
      sounds: [{ at: 2.5, sound: boing }, ...every(1.1, 0.3, 2.4, { sound: giggle, pitch: 2, volume: 0.5 })],
    },
    {
      seconds: 5,
      caption: 'Lunch!',
      draw(ctx, t) {
        pond(ctx, t);
        // Out in a quarter of a second, then back with the fly.
        const reach = t < SNAP + 0.25 ? clamp((t - SNAP) / 0.25) : 1 - clamp((t - SNAP - 0.25) / 0.3);
        const tip = {
          x: FROG.x + 4 + (CAUGHT.x - FROG.x - 4) * reach,
          y: FROG.y + 4 + (CAUGHT.y - FROG.y - 4) * reach,
        };
        const burping = t > 2.6 && t < 3.15;
        drawFrog(ctx, FROG.x + (burping ? Math.floor(t * 20) % 2 : 0), FROG.y);
        if (reach > 0) tongue(ctx, tip.x, tip.y);
        if (t < SNAP + 0.25) drawFly(ctx, flyAt(t).x, flyAt(t).y, t);
        else if (reach > 0) drawFly(ctx, tip.x, tip.y, t);
      },
      labels: (t) => (t > 2.6 ? [{ text: 'Excuse me.', x: 170, y: 88, size: 9, color: '#c9f0a4' }] : []),
      sounds: [
        { at: SNAP, sound: slurp, pitch: 1.4 },
        { at: SNAP + 0.55, sound: plop },
        { at: 2.6, sound: burp },
      ],
    },
  ],
  music: {
    bpm: 104,
    wave: 'triangle',
    lead: 'G4 . B4 . D5 - B4 . E4 . G4 . B4 - G4 .',
    bass: 'G2 - . . D3 - . . E2 - . . B2 - . .',
    drums: 'k . h h s . h .',
  },
});
