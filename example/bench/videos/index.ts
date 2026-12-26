import type { Animation } from 'pixelvid';

export type BenchVideo = {
  id: string;
  name: string;
  /** 1 = trivial; higher pushes the engine harder. */
  level: number;
  description: string;
  load: () => Promise<{ default: Animation }>;
};

// Ordered by increasing complexity. Add new videos here.
export const videos: BenchVideo[] = [
  {
    id: 'hello-world',
    name: 'Hello World',
    level: 1,
    description: 'One fill rect per frame plus a single label.',
    load: () => import('./hello-world.ts'),
  },
  {
    id: 'bouncing-sprites',
    name: 'Bouncing sprites',
    level: 2,
    description: '24 sprites enlarged 2x, each with save/translate/scale.',
    load: () => import('./bouncing-sprites.ts'),
  },
  {
    id: 'parallax-stars',
    name: 'Parallax stars',
    level: 3,
    description: '1,500 one-pixel stars and three hill layers of 1px strips (~2,300 rects), with a caption.',
    load: () => import('./parallax-stars.ts'),
  },
  {
    id: 'sprite-swarm',
    name: 'Sprite swarm',
    level: 4,
    description: '600 animated, partly flipped sprites plus 12 moving labels.',
    load: () => import('./sprite-swarm.ts'),
  },
  {
    id: 'plasma',
    name: 'Per-pixel plasma',
    level: 5,
    description: 'Every pixel is its own rect: 36,864 rects a frame.',
    load: () => import('./plasma.ts'),
  },
  {
    id: 'kitchen-sink',
    name: 'Kitchen sink',
    level: 6,
    description:
      '4 scenes with transitions, captions, music, dense sound cues, plasma, a 400-sprite swarm and 24 labels.',
    load: () => import('./kitchen-sink.ts'),
  },
  {
    id: 'shaded-limbs',
    name: 'Shaded limbs',
    level: 7,
    description: 'Six creatures made of limbs, shaded and outlined again on every frame.',
    load: () => import('./shaded-limbs.ts'),
  },
];
