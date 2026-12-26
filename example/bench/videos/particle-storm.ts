import { animation, HEIGHT, rect, WIDTH } from 'pixelvid';
import { follow } from 'pixelvid/motion';
import { bubbles, confetti, dust, emit, fall, rain, smoke, snow, sparks } from 'pixelvid/particles';

// Level 9: about 2,500 particles of every ready-made kind, many times more than a real scene would have.

const path = [
  { at: 0, x: 20, y: 110 },
  { at: 2, x: 230, y: 40, ease: 'both' as const },
  { at: 4, x: 30, y: 60, ease: 'elastic' as const },
];

export default animation({
  scenes: [
    {
      seconds: 4,
      draw(ctx, t) {
        rect(ctx, '#141a3c', 0, 0, WIDTH, HEIGHT);
        fall(ctx, { ...snow, count: 700 }, t);
        fall(ctx, { ...rain, count: 300 }, t);
        fall(ctx, { ...bubbles, count: 200 }, t);
        for (let i = 0; i < 5; i++) emit(ctx, { ...smoke, rate: 40, seed: i }, { x: 30 + i * 48, y: HEIGHT }, t + 10);
        // A trail that looks up where it came from, for each of its particles.
        emit(ctx, { ...sparks, count: undefined, rate: 400 }, (at) => follow(path, at), t + 0.5);
        // These land, which means finding out when.
        emit(ctx, { ...confetti, count: 400, life: 6, ground: HEIGHT - 4 }, { x: 128, y: 90 }, t);
        emit(ctx, { ...dust, count: 200, gravity: 60, life: 5, ground: HEIGHT - 2 }, { x: 128, y: 100 }, t);
      },
      labels: () => [{ text: 'Particle storm', y: 14, size: 9 }],
    },
  ],
});
