import { animation, HEIGHT, rect, WIDTH, type Ctx } from 'pixelvid';
import { bake, circle, fill, joined, limb, outline, shadeSolid } from 'pixelvid/shapes';

// Level 8: 150 baked walkers, half of them flipped and a third in other colors. Each frame of the walk is drawn once,
// so this is about how fast `bake` puts its pictures back.

const coat = ['#5a2a4a', '#9a4a5a', '#e07a5a', '#ffc48a'];
const other: Record<string, string> = { [coat[0]]: '#1d3c63', [coat[1]]: '#2a6a96', [coat[2]]: '#3fa0c8' };
const FRAMES = 8;

function walker(ctx: Ctx, frame: number) {
  const turn = (frame / FRAMES) * Math.PI * 2;
  const leg = (x: number, phase: number) =>
    limb(
      { x, y: -8, r: 2 },
      { x: x + Math.sin(turn + phase) * 4, y: -1 - Math.max(0, Math.cos(turn + phase)) * 2, r: 1 },
    );
  const body = joined(
    limb({ x: -7, y: -10, r: 4 }, { x: 6, y: -11, r: 4 }, { x: 11, y: -16, r: 3 }),
    leg(-6, 0),
    leg(5, 3),
  );
  fill(ctx, '#0b1026', outline(body));
  fill(ctx, shadeSolid(body, coat), body);
  fill(ctx, '#0b1026', circle(12, -17, 0));
}
const walk = Array.from({ length: FRAMES }, (_, frame) => bake((ctx) => walker(ctx, frame)));

export default animation({
  scenes: [
    {
      seconds: 4,
      draw(ctx, t) {
        rect(ctx, '#d8c8a0', 0, 0, WIDTH, HEIGHT);
        for (let i = 0; i < 150; i++) {
          const flip = i % 2 === 0;
          const along = (i * 37 + t * (18 + (i % 5) * 6)) % (WIDTH + 40);
          const x = flip ? WIDTH + 20 - along : along - 20;
          const recolor = i % 3 ? undefined : (color: string) => other[color] ?? color;
          walk[Math.floor(t * 12 + i) % FRAMES].draw(ctx, x, 24 + i * 0.8, { flip, recolor });
        }
      },
      labels: () => [{ text: 'Baked crowd', y: 14, size: 9 }],
    },
  ],
});
