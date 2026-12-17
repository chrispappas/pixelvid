import { animation, HEIGHT, noise, rect, WIDTH, type Ctx } from 'pixelvid';
import { whoosh } from 'pixelvid/sounds';

// Level 3: ~1,500 single-pixel stars plus three layers of hills built from 1-pixel strips (~2,300 rects a frame).

const STARS = 1500;
const starColors = ['#4b4f7a', '#8f88d8', '#ffffff'];

function hills(ctx: Ctx, t: number, color: string, base: number, height: number, speed: number, seed: number) {
  const shift = Math.floor(t * speed);
  for (let x = 0; x < WIDTH; x++) {
    const u = (x + shift) / 40;
    const h = (Math.sin(u + seed) * 0.5 + 0.5) * height + Math.sin(u * 2.7 + seed * 3) * height * 0.2;
    rect(ctx, color, x, base - h, 1, HEIGHT - base + h);
  }
}

export default animation({
  scenes: [
    {
      seconds: 6,
      caption: 'Thousands of stars,\nthree hills, one pixel at a time.',
      draw(ctx, t) {
        rect(ctx, '#0b0c1e', 0, 0, WIDTH, HEIGHT);
        for (let i = 0; i < STARS; i++) {
          const layer = i % 3;
          const x = (noise(i) * WIDTH * 2 - t * (8 + layer * 18)) % WIDTH;
          rect(ctx, starColors[layer]!, x < 0 ? x + WIDTH : x, 34 + noise(i + STARS) * (HEIGHT - 34), 1, 1);
        }
        hills(ctx, t, '#23284d', 112, 30, 12, 1);
        hills(ctx, t, '#2f3c5e', 124, 22, 28, 4);
        hills(ctx, t, '#1b5e4a', 136, 14, 60, 7);
      },
      sounds: [{ at: 3.5, sound: whoosh, pitch: 0.5, volume: 0.3 }],
    },
  ],
});
