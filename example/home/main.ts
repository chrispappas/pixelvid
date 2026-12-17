import { createApp } from 'vue';
import thumbnail from '../frog.ts?thumbnail';
import jungle from '../jungle.ts?thumbnail';
import Video from '../vue/Video.vue';
import { frameBuilder, frogs, soundBoard, tunePlayer } from './demos.ts';

// The player is the Vue one. The demos in the article need only pixelvid itself.
createApp(Video, { title: 'Lunch at the pond', thumbnail, load: () => import('../frog.ts') }).mount('#video');
createApp(Video, { title: 'Down by the jungle river', thumbnail: jungle, load: () => import('../jungle.ts') }).mount(
  '#jungle',
);

const figure = (id: string) => document.getElementById(id)!;
frameBuilder(figure('frame'));
frogs(figure('frogs'));
soundBoard(figure('sounds'));
tunePlayer(figure('tune'));
