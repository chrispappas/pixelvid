import { animation, HEIGHT, rect, WIDTH } from 'pixelvid';
import { curl, fill, joined, limb, outline, shadeSolid } from 'pixelvid/shapes';

// Level 7: six creatures made of limbs, shaded and outlined again on every frame. A real video would use `bake`, so
// this is about how fast the shapes themselves are. Only use shapes that the previous release has too.

const colors = ['#1d5c63', '#2a8a86', '#3fb8a0', '#8fe6bd'];

export default animation({
  scenes: [
    {
      seconds: 5,
      draw(ctx, t) {
        rect(ctx, '#16204a', 0, 0, WIDTH, HEIGHT);
        for (let i = 0; i < 6; i++) {
          const x = 48 + (i % 3) * 78;
          const y = 58 + Math.floor(i / 3) * 62;
          const turn = t * 5 + i;
          const leg = (from: number, phase: number) =>
            limb({ x: x + from, y: y - 6, r: 4 }, { x: x + from + Math.sin(turn + phase) * 8, y: y + 12, r: 2 });
          const body = joined(
            limb({ x: x - 14, y: y - 10, r: 8 }, { x: x + 12, y: y - 12, r: 9 }, { x: x + 24, y: y - 24, r: 7 }),
            curl(
              { x: x - 14, y: y - 10, r: 7 },
              { x: x - 26, y: y - 6 + Math.sin(turn) * 4, r: 4 },
              { x: x - 38, y: y - 16, r: 1 },
            ),
            leg(-12, 0),
            leg(10, Math.PI),
          );
          fill(ctx, '#0b1026', outline(body));
          fill(ctx, shadeSolid(body, colors), body);
        }
      },
      labels: () => [{ text: 'Shaded limbs', y: 138, size: 9 }],
    },
  ],
});
