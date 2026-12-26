import { animation, HEIGHT, WIDTH } from 'pixelvid';
import { beam, blend, darkness, flicker, glow, gradient, thin } from 'pixelvid/light';
import { circle, fill } from 'pixelvid/shapes';

// Level 11: a dithered sky, eight lamps in the dark, four beams and a big dithered ball, all moving. Each pixel is
// worked out several times, mostly see-through.

const warm = ['#ff9a4028', '#ffb85048', '#ffe09070'];

export default animation({
  scenes: [
    {
      seconds: 4,
      draw(ctx, t) {
        gradient(ctx, ['#3b2a63', '#7a3f7c', '#c85a72', '#f28c5e', '#ffd080'], 0, 0, WIDTH, HEIGHT);
        const ball = circle(128 + Math.sin(t) * 40, 76, 36);
        fill(
          ctx,
          blend(['#1d5c63', '#3fb8a0', '#8fe6bd'], (x, y) => (x + y - 100) / 150),
          ball,
        );
        fill(ctx, '#ffffff', thin(ball, 0.2));
        const lamps = Array.from({ length: 8 }, (_, i) => ({
          x: 128 + Math.cos(t * 0.7 + i * 0.785) * 100,
          y: 76 + Math.sin(t * 0.7 + i * 0.785) * 48,
          r: 34 * flicker(t, i),
        }));
        darkness(ctx, ['#080614a0', '#080614d8'], lamps);
        for (const { x, y, r } of lamps) glow(ctx, warm, x, y, r * 0.7);
        for (let i = 0; i < 4; i++) {
          const x = 32 + i * 64;
          beam(ctx, ['#c8b8ff18', '#d8ccff30'], { x, y: HEIGHT, r: 2 }, { x: x + Math.sin(t + i) * 60, y: 0, r: 16 });
        }
      },
      labels: () => [{ text: 'Lights out', y: 14, size: 9 }],
    },
  ],
});
