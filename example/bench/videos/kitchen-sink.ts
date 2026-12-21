import { animation, ease, every, HEIGHT, noise, rect, sprite, WIDTH, type Ctx } from 'pixelvid';
import { ding, plop, tada, tick } from 'pixelvid/sounds';

// Level 6: everything at once. Four scenes with transitions, captions, music, dense sound cues,
// a 2px plasma, a 400-sprite swarm, and many labels.

// prettier-ignore
const blob = [
  '.BBB.',
  'BWBWB',
  'BBBBB',
  '.B.B.',
];
const blobColors = { B: '#59c3c3', W: '#ffffff' };

function plasma(ctx: Ctx, t: number, block: number) {
  for (let y = 0; y < HEIGHT; y += block) {
    for (let x = 0; x < WIDTH; x += block) {
      const v = Math.sin(x / 14 + t * 2) + Math.sin(y / 11 - t) + Math.sin((x - y) / 18 + t * 1.3);
      const n = Math.floor(((v + 3) / 6) * 15.999);
      const hex = (40 + n * 8).toString(16).padStart(2, '0');
      rect(ctx, `#20${hex}${hex}`, x, y, block, block);
    }
  }
}

function swarm(ctx: Ctx, t: number, count: number) {
  for (let i = 0; i < count; i++) {
    const x = (noise(i) * WIDTH + t * (10 + noise(i + 500) * 40)) % WIDTH;
    const y = 40 + noise(i + 900) * 96 + Math.sin(t * 3 + i) * 4;
    sprite(ctx, blob, blobColors, x, y);
  }
}

export default animation({
  transition: 'blocks',
  scenes: [
    {
      seconds: 4,
      draw(ctx, t) {
        plasma(ctx, t, 2);
      },
      labels: (t) => (t > 0.5 ? [{ text: 'Kitchen sink', y: 80, size: 27, color: '#ffe066' }] : []),
      sounds: [{ at: 0.5, sound: ding }],
    },
    {
      seconds: 5,
      caption: 'Swarm over plasma.',
      draw(ctx, t) {
        plasma(ctx, t, 2);
        swarm(ctx, t, 400);
      },
      sounds: every(0.25, 0.5, 5, { sound: tick, volume: 0.15 }),
    },
    {
      seconds: 5,
      caption: 'Now with lots of labels.',
      draw(ctx, t) {
        plasma(ctx, t, 1);
        swarm(ctx, t, 200);
      },
      labels: (t) =>
        Array.from({ length: 24 }, (_, i) => ({
          text: String(i),
          x: 16 + (i % 8) * 32,
          y: 60 + Math.floor(i / 8) * 28 + Math.round(Math.sin(t * 4 + i) * 4),
        })),
      sounds: every(0.5, 0.5, 5, { sound: plop, volume: 0.2 }),
    },
    {
      seconds: 4,
      caption: 'Done!',
      draw(ctx, t) {
        rect(ctx, '#14162a', 0, 0, WIDTH, HEIGHT);
        const k = ease(t, 0.4, 1.5);
        for (let i = 0; i < 800; i++) {
          const a = noise(i) * Math.PI * 2;
          const r = k * noise(i + 1) * 120;
          rect(ctx, i % 2 ? '#ffe066' : '#ff6f91', WIDTH / 2 + Math.cos(a) * r, 88 + Math.sin(a) * r * 0.6, 2, 2);
        }
      },
      sounds: [{ at: 0.5, sound: tada }],
    },
  ],
  music: {
    bpm: 140,
    lead: 'C5 E5 G5 E5 A5 G5 E5 D5 C5 E5 G5 C6 B5 G5 E5 .',
    bass: 'C3 . C3 . A2 . A2 . F2 . F2 . G2 . G2 .',
    drums: 'k h s h k k s h',
  },
});
