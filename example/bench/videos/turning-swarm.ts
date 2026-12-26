import { animation, HEIGHT, rect, sprite, WIDTH, type Ctx } from 'pixelvid';
import { bake, fill, joined, limb, outline, shadeSolid } from 'pixelvid/shapes';

// Level 12: 200 small sprites and 24 big baked fish, each turned to its own angle on every frame.

// prettier-ignore
const plane = [
  '....KKK.........',
  '....KRRK........',
  'KKK.KRRRK.......',
  'KRRKKKRRRKKKK...',
  'KRRRRRRRRRRWWKK.',
  '.KWWWWWWWWWBBWWK',
  '..KKKKKRRRKWWKK.',
  '......KRRRKKK...',
  '.....KRRRK......',
  '.....KKKK.......',
];
const colors = { K: '#181428', R: '#e0483c', W: '#f4f4ff', B: '#58b8f0' };

const fish = bake((ctx: Ctx) => {
  const body = joined(
    limb({ x: -12, y: 0, r: 5 }, { x: 8, y: 0, r: 9 }, { x: 18, y: 1, r: 4 }),
    limb({ x: -14, y: 0, r: 2 }, { x: -24, y: -8, r: 3 }),
    limb({ x: -14, y: 0, r: 2 }, { x: -24, y: 8, r: 3 }),
  );
  fill(ctx, '#0b1026', outline(body));
  fill(ctx, shadeSolid(body, ['#8a3a1a', '#d0662a', '#ff9a3d', '#ffd070']), body);
  rect(ctx, '#0b1026', 14, -3, 2, 2);
});

export default animation({
  scenes: [
    {
      seconds: 4,
      draw(ctx, t) {
        rect(ctx, '#2a5a90', 0, 0, WIDTH, HEIGHT);
        for (let i = 0; i < 24; i++) {
          const turn = t * (40 + i * 5) + i * 15;
          fish.draw(ctx, 22 + (i % 6) * 42, 28 + Math.floor(i / 6) * 32, { turn, flip: i % 2 === 0 });
        }
        for (let i = 0; i < 200; i++) {
          const turn = i * 31 + t * (60 + (i % 7) * 25);
          sprite(ctx, plane, colors, (i * 61) % WIDTH, 24 + ((i * 37) % (HEIGHT - 28)), { turn, flip: i % 3 === 0 });
        }
      },
      labels: () => [{ text: 'Turning swarm', y: 14, size: 9 }],
    },
  ],
});
