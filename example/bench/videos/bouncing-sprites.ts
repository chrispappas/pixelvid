import { animation, HEIGHT, noise, rect, sprite, WIDTH, type Ctx } from 'pixelvid';

// Level 2: a couple dozen enlarged sprites with save/translate/scale per sprite.

// prettier-ignore
const ball = [
  '..OOO..',
  '.OYYYO.',
  'OYWYYYO',
  'OYYYYYO',
  'OYYYYYO',
  '.OYYYO.',
  '..OOO..',
];
const colors = { O: '#d9622b', Y: '#ffb347', W: '#ffffff' };
const COUNT = 24;
const FLOOR = 128;

function drawBall(ctx: Ctx, i: number, t: number) {
  const speed = 40 + noise(i) * 80;
  const span = WIDTH - 20;
  const travel = (noise(i + 100) * span + t * speed) % (span * 2);
  const x = 10 + (travel < span ? travel : span * 2 - travel);
  const hop = Math.abs(Math.sin(t * (2 + noise(i + 200) * 3) + i));
  const y = FLOOR - 8 - hop * (40 + noise(i + 300) * 50);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(2, 2);
  sprite(ctx, ball, colors, 0, 0);
  ctx.restore();
}

export default animation({
  scenes: [
    {
      seconds: 5,
      draw(ctx, t) {
        rect(ctx, '#2b3a67', 0, 0, WIDTH, HEIGHT);
        rect(ctx, '#3f5a3c', 0, FLOOR, WIDTH, HEIGHT - FLOOR);
        for (let i = 0; i < COUNT; i++) drawBall(ctx, i, t);
      },
    },
  ],
});
