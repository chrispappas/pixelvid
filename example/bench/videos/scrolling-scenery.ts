import { animation, noise, rect, WIDTH, type Ctx } from 'pixelvid';
import { clouds, hills, mountains, pine, scatter, skyline, stars, tree, water } from 'pixelvid/scenery';
import { fill } from 'pixelvid/shapes';

// Level 10: every kind of scenery at once, scrolling at different speeds, with all of the far half reflected in water.

const SHORE = 96;
const pines = { trunk: '#1a1a34', leaves: ['#14283c', '#1f3f50'], snow: '#9fb4dc' };
const oaks = { trunk: '#3a2434', leaves: ['#2c3a3c', '#4a5c40', '#8a8a4c'] };

function above(ctx: Ctx, t: number) {
  rect(ctx, '#1b2450', 0, 0, WIDTH, SHORE);
  stars(ctx, { count: 200, height: 80, scroll: t * 4 }, t);
  clouds(ctx, { count: 8 }, t);
  const peaks = mountains({ y: 90, height: 44, scroll: t * 6, bottom: SHORE });
  fill(ctx, '#4a4a80', peaks);
  fill(ctx, '#363868', peaks.shade);
  fill(ctx, '#d4dcf8', peaks.crest(6));
  const town = skyline({ y: 94, height: [8, 34], scroll: t * 12, bottom: SHORE });
  fill(ctx, '#241c40', town);
  fill(ctx, '#ffd070', town.windows(0.4));
}

export default animation({
  scenes: [
    {
      seconds: 4,
      draw(ctx, t) {
        above(ctx, t);
        water(ctx, { y: SHORE, colors: ['#4a3a70', '#141838'], glint: '#c8d0ff', reflect: (to) => above(to, t) }, t);
        for (const [speed, y, every] of [
          [30, 130, 12],
          [60, 142, 24],
        ]) {
          const bank = hills({ y, height: 10, scroll: t * speed, seed: y });
          fill(ctx, '#0e1626', bank);
          fill(ctx, '#2c4a3a', bank.crest(2));
          scatter({ every, scroll: t * speed }, (x, i) => {
            const height = 18 + Math.floor(noise(i) * 8) * 2;
            if (i % 2) pine(ctx, pines, x, bank.at(x) + 1, height);
            else tree(ctx, oaks, x, bank.at(x) + 1, height, i & 3);
          });
        }
      },
      labels: () => [{ text: 'Scrolling scenery', y: 14, size: 9 }],
    },
  ],
});
