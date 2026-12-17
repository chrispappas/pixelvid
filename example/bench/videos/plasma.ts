import { animation, HEIGHT, rect, WIDTH } from 'pixelvid';

// Level 5: every pixel is its own rect, colored by a sine plasma (256 x 144 = 36,864 rects a frame).

const palette = Array.from({ length: 32 }, (_, i) => {
  const a = (i / 32) * Math.PI * 2;
  const c = (o: number) =>
    Math.round(128 + 127 * Math.sin(a + o))
      .toString(16)
      .padStart(2, '0');
  return `#${c(0)}${c(2.1)}${c(4.2)}`;
});

export default animation({
  scenes: [
    {
      seconds: 5,
      draw(ctx, t) {
        for (let y = 0; y < HEIGHT; y++) {
          for (let x = 0; x < WIDTH; x++) {
            const v =
              Math.sin(x / 16 + t * 2) +
              Math.sin(y / 9 - t * 1.5) +
              Math.sin((x + y) / 20 + t) +
              Math.sin(Math.hypot(x - WIDTH / 2, y - HEIGHT / 2) / 10 - t * 3);
            rect(ctx, palette[Math.floor(((v + 4) / 8) * 31.999)]!, x, y, 1, 1);
          }
        }
      },
      labels: (t) => [{ text: `t = ${t.toFixed(2)}`, y: 136, size: 9 }],
    },
  ],
});
