import { animation, HEIGHT, rect, WIDTH } from 'pixelvid';

// Level 1: one flat fill per frame and a single label. Baseline for the engine's fixed overhead.
export default animation({
  scenes: [
    {
      seconds: 4,
      draw(ctx) {
        rect(ctx, '#14162a', 0, 0, WIDTH, HEIGHT);
      },
      labels: (t) => (t >= 0.5 ? [{ text: 'Hello World', y: 78, size: 18 }] : []),
    },
  ],
});
