import { pickTheme } from '../theme.ts';
import { createApp } from 'vue';
import thumbnail from '../frog.ts?thumbnail';
import airmail from '../airmail.ts?thumbnail';
import jungle from '../jungle.ts?thumbnail';
import landing from '../landing.ts?thumbnail';
import newt from '../newt.ts?thumbnail';
import sled from '../sled.ts?thumbnail';
import train from '../train.ts?thumbnail';
import Carousel from './Carousel.vue';
import { drawLogo } from './logo.ts';
import stars from '../bench/videos/parallax-stars.ts?thumbnail';
import { frameBuilder, frogs, soundBoard, transitions, tunePlayer } from './demos.ts';

pickTheme();

// The player is the Vue one. The demos in the article need only pixelvid itself.
createApp(Carousel, {
  slides: [
    {
      title: 'Lunch at the pond',
      blurb: 'A frog, a fly and a burp. Small sprites made big, in under 2 KB.',
      thumbnail,
      load: () => import('../frog.ts'),
    },
    {
      title: 'Parallax stars',
      blurb: 'About 2,300 rectangles a frame: stars and hills moving at different speeds.\nFrom the benchmarks.',
      thumbnail: stars,
      load: () => import('../bench/videos/parallax-stars.ts'),
    },
    {
      title: 'Down by the jungle river',
      blurb: 'A bigger screen, drawn one pixel at a time with shading, insects and a hungry frog.',
      thumbnail: jungle,
      load: () => import('../jungle.ts'),
    },
    {
      title: 'One small bounce',
      blurb: 'A rocket lands, a ramp rolls out and an astronaut plants a flag, with stars drifting at three speeds.',
      thumbnail: landing,
      load: () => import('../landing.ts'),
    },
    {
      title: 'A walk by the pond',
      blurb: 'Two newts made of limbs and curls. Each frame is worked out from their joints once, then kept.',
      thumbnail: newt,
      load: () => import('../newt.ts'),
    },
    {
      title: 'Downhill penguin',
      blurb: 'A sled, one good jump and a party. The snow, smoke, sparks and confetti are ready-made particles.',
      thumbnail: sled,
      load: () => import('../sled.ts'),
    },
    {
      title: 'The night train',
      blurb:
        'From a lake at sunset, through snow and a tunnel, to the city. Ready-made scenery and light do most of it.',
      thumbnail: train,
      load: () => import('../train.ts'),
    },
    {
      title: 'Airmail',
      blurb: 'A plane loops the loop and drops a crate. Each is drawn once, then turned to any angle, pixel by pixel.',
      thumbnail: airmail,
      load: () => import('../airmail.ts'),
    },
  ],
}).mount('#video');

const figure = (id: string) => document.getElementById(id)!;
transitions(figure('transitions'));
frameBuilder(figure('frame'));
frogs(figure('frogs'));
soundBoard(figure('sounds'));
tunePlayer(figure('tune'));

drawLogo(document.querySelector('.logo pre')!);
