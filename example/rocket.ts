import { animation, ease, HEIGHT, noise, rect, sprite, WIDTH, type Ctx } from 'pixelvid';
import { boing, tada, whoosh } from 'pixelvid/sounds';

// Each letter is a color and each dot is empty.
// prettier-ignore
const rocket = [
  '...R...',
  '..RRR..',
  '..WWW..',
  '..WBW..',
  '..WWW..',
  '.RWWWR.',
  'RRWWWRR',
  'R.GGG.R',
];
const colors = { R: '#ff5d5d', W: '#ffffff', B: '#4fb3ff', G: '#8a93b8' };

function stars(ctx: Ctx, t: number, speed: number) {
  rect(ctx, '#1b1745', 0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < 50; i++) {
    rect(ctx, '#8f88d8', noise(i) * WIDTH, (noise(i + 50) * HEIGHT + t * speed) % HEIGHT, 1, 1);
  }
}

/** The rocket, four times its size, with its middle at x, y. */
function ship(ctx: Ctx, x: number, y: number, t: number, flying: boolean) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(4, 4);
  if (flying) rect(ctx, '#ffb347', -1, 4, 3, 2 + (Math.floor(t * 12) % 3));
  sprite(ctx, rocket, colors, 0, 0);
  ctx.restore();
}

export default animation({
  thumbnail: 2,
  scenes: [
    {
      seconds: 4,
      caption: 'A rocket is only\na few rectangles.',
      draw(ctx, t) {
        stars(ctx, t, 0);
        rect(ctx, '#3f9b6b', 0, 124, WIDTH, 20);
        ship(ctx, 128, 104 - Math.max(0, t - 1.5) ** 3 * 14, t, t > 1.5);
      },
      sounds: [{ at: 1.5, sound: whoosh, pitch: 0.6 }],
    },
    {
      seconds: 5,
      caption: 'Next stop, the moon!',
      transition: { type: 'push', from: 'top' },
      draw(ctx, t) {
        stars(ctx, t, 30);
        const landed = ease(t, 0, 3);
        rect(ctx, '#e9e4c9', 0, 184 - landed * 60, WIDTH, 60);
        ship(ctx, 128, 40 + landed * 64, t, t < 2.6);
      },
      labels: (t) => (t > 3 ? [{ text: 'Hello!', x: 190, y: 90, size: 18, color: '#ffe066' }] : []),
      sounds: [
        { at: 2.6, sound: boing },
        { at: 3, sound: tada, volume: 0.8 },
      ],
    },
  ],
  music: {
    bpm: 120,
    lead: 'C5 . E5 . G5 - E5 . A4 . C5 . E5 - . .',
    bass: 'C3 - G2 - C3 - G2 - A2 - E2 - A2 - E2 -',
    drums: 'k . h . s . h .',
  },
});
