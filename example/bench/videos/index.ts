import type { Animation } from 'pixelvid';

export type BenchVideo = {
  id: string;
  name: string;
  /** 1 = trivial; higher pushes the engine harder. */
  level: number;
  description: string;
  /** The first release with an option it uses. New imports don't need this: the runner sees those for itself. */
  since?: string;
  load: () => Promise<{ default: Animation }>;
};

// Ordered by when they were added, mostly from easy to hard. Add new videos at the end, and don't change old ones:
// their results wouldn't compare with those of earlier releases. A new video can use new features. The runner leaves
// it out for a release that doesn't have them.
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
  {
    id: 'baked-crowd',
    name: 'Baked crowd',
    level: 8,
    description: '150 walkers from baked frames, half of them flipped and a third recolored.',
    load: () => import('./baked-crowd.ts'),
  },
  {
    id: 'particle-storm',
    name: 'Particle storm',
    level: 9,
    description: 'About 2,500 particles: snow, rain, bubbles, smoke, a trail of sparks, and confetti that lands.',
    load: () => import('./particle-storm.ts'),
  },
  {
    id: 'scrolling-scenery',
    name: 'Scrolling scenery',
    level: 10,
    description: 'Stars, clouds, mountains and a city reflected in water, behind two banks of trees.',
    load: () => import('./scrolling-scenery.ts'),
  },
  {
    id: 'lights-out',
    name: 'Lights out',
    level: 11,
    description: 'Eight flickering lamps in the dark, four beams, and dithering over the whole screen.',
    load: () => import('./lights-out.ts'),
  },
  {
    id: 'turning-swarm',
    name: 'Turning swarm',
    level: 12,
    description: '200 sprites and 24 bigger baked fish, each turned to its own angle.',
    since: '0.10.0',
    load: () => import('./turning-swarm.ts'),
  },
];
