import { animation, HEIGHT, noise, rect, sprite, WIDTH } from 'pixelvid';

// Level 4: 600 animated two-pose sprites, many flipped, plus a dozen moving labels for the text overlay.

// prettier-ignore
const poses = [
  [
    'G...G',
    '.GGG.',
    'GKGKG',
    '.GGG.',
    'G.G.G',
  ],
  [
    '.G.G.',
    '.GGG.',
    'GKGKG',
    '.GGG.',
    '.G.G.',
  ],
];
const palettes = [
  { G: '#7bd389', K: '#14162a' },
  { G: '#f4a259', K: '#14162a' },
  { G: '#9a8cff', K: '#14162a' },
  { G: '#ff6f91', K: '#14162a' },
];
const COUNT = 600;
const LABELS = 12;

const pos = (i: number, t: number) => {
  const angle = noise(i) * Math.PI * 2 + t * (0.3 + noise(i + 1000) * 0.9) * (i % 2 ? 1 : -1);
  const r = 10 + noise(i + 2000) * 70;
  return { x: WIDTH / 2 + Math.cos(angle) * r * 1.6, y: 84 + Math.sin(angle) * r * 0.7 };
};

export default animation({
  scenes: [
    {
      seconds: 6,
      caption: 'Six hundred little critters.',
      draw(ctx, t) {
        rect(ctx, '#1d2438', 0, 0, WIDTH, HEIGHT);
        for (let i = 0; i < COUNT; i++) {
          const { x, y } = pos(i, t);
          const pose = poses[Math.floor(t * 6 + noise(i + 3000) * 2) % 2]!;
          const flip = i % 3 === 0;
          ctx.save();
          ctx.translate(Math.round(x), Math.round(y));
          if (flip) ctx.scale(-1, 1);
          sprite(ctx, pose, palettes[i % palettes.length]!, 0, 0);
          ctx.restore();
        }
      },
      labels: (t) =>
        Array.from({ length: LABELS }, (_, i) => {
          const { x, y } = pos(i * 7, t);
          return { text: `#${i + 1}`, x: Math.round(Math.min(Math.max(x, 20), WIDTH - 20)), y: Math.round(y) - 6 };
        }),
    },
  ],
});
