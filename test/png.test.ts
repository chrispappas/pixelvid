import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { after, test } from 'node:test';
import { readPng, spriteFromPng } from 'pixelvid/png';
import { sprites, thumbnails } from 'pixelvid/vite';
import { build, createServer } from 'vite';
import { makePng } from './make-png.ts';

const root = new URL('..', import.meta.url).pathname;
// Inside the package, so the files can import it by name.
mkdirSync(`${root}test/.sprites`, { recursive: true });
const folder = mkdtempSync(`${root}test/.sprites/`);
after(() => rmSync(`${root}test/.sprites`, { recursive: true, force: true }));

const RED = [255, 0, 0, 255];
const BLUE = [0, 0, 255, 255];
const GLASS = [0, 255, 0, 128];
const NONE = [9, 9, 9, 0];
/** Two frames of 2x2, then room for two more. */
const sheet = makePng(4, [
  [...RED, ...NONE, ...BLUE, ...BLUE],
  [...RED, ...BLUE, ...GLASS, ...NONE],
  [...NONE, ...NONE, ...NONE, ...NONE],
  [...NONE, ...NONE, ...NONE, ...NONE],
]);

test('PNGs of every kind and filter are read the same', () => {
  const pixels = (file: Uint8Array) => [...readPng(file).pixels];
  const gray = (n: number) => [n, n, n, 255];
  assert.deepEqual(pixels(makePng(3, [[0, 1, 1]], { kind: 0, depth: 1 })), [0, 255, 255].flatMap(gray));
  assert.deepEqual(pixels(makePng(3, [[0, 5, 15]], { kind: 0, depth: 4 })), [0, 85, 255].flatMap(gray));
  assert.deepEqual(pixels(makePng(1, [[65535, 0, 32896]], { kind: 2, depth: 16 })), [255, 0, 128, 255]);
  assert.deepEqual(pixels(makePng(1, [[1, 2, 3]], { kind: 2, clear: [0, 1, 0, 2, 0, 3] })), [1, 2, 3, 0]);
  assert.deepEqual(pixels(makePng(2, [[40, 255, 50, 9]], { kind: 4 })), [40, 40, 40, 255, 50, 50, 50, 9]);
  const palette = { kind: 3, depth: 2, palette: [1, 2, 3, 4, 5, 6, 7, 8, 9], clear: [255, 0] };
  assert.deepEqual(pixels(makePng(3, [[0, 1, 2]], palette)), [1, 2, 3, 255, 4, 5, 6, 0, 7, 8, 9, 255]);

  const rows = Array.from({ length: 10 }, (_, y) => Array.from({ length: 28 }, (_, x) => (x * x * 7 + y * 31) % 256));
  const plain = pixels(makePng(7, rows));
  assert.deepEqual(plain, rows.flat());
  assert.deepEqual(pixels(makePng(7, rows, { filter: (y) => y % 5 })), plain);
});

test('files that are not a usable PNG say why', () => {
  assert.throws(() => readPng(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), /Not a PNG/);
  assert.throws(() => readPng(sheet.subarray(0, sheet.length - 30)), /cut short|no picture/);
  assert.throws(() => readPng(makePng(1, [RED], { interlaced: true })), /interlaced/);
  assert.throws(() => readPng(makePng(9999, [RED])), /9999x1/);
  assert.throws(() => readPng(makePng(1, [[3]], { kind: 3, palette: [1, 2, 3] })), /not in its palette/);
  // Says it's tiny, but unpacks into far more.
  assert.throws(() => readPng(makePng(1, [Array.from({ length: 99999 }, () => 0)])));
});

test('a PNG becomes rows of letters, cut into frames', () => {
  const whole = spriteFromPng(sheet);
  assert.deepEqual([whole.width, whole.height, whole.frames.length], [4, 4, 1]);
  assert.deepEqual(whole.art, ['A.BB', 'ABC.', '....', '....']);
  assert.deepEqual(whole.colors, { A: '#ff0000', B: '#0000ff', C: '#00ff0080' });
  const cut = spriteFromPng(sheet, { frame: [2, 2] });
  assert.deepEqual(
    cut.frames,
    [
      ['A.', 'AB'],
      ['BB', 'C.'],
    ],
    'the empty ones at the end are left out',
  );
  assert.deepEqual([cut.width, cut.height, cut.art], [2, 2, cut.frames[0]]);
  assert.throws(() => spriteFromPng(sheet, { frame: [3, 2] }), /don't fit evenly/);
  assert.throws(() => spriteFromPng(sheet, { frame: [0, 2] }), /Not a frame size/);

  // Every color keeps a letter of its own, however many there are.
  const many = Array.from({ length: 40 }, (_, y) => Array.from({ length: 50 }, (_, x) => [x, y, 7, 255]).flat());
  const { art, colors } = spriteFromPng(makePng(50, many));
  assert.equal(Object.keys(colors).length, 2000);
  art.forEach((row, y) => {
    assert.equal(row.length, 50);
    for (const x of [0, 30, 49])
      assert.equal(colors[row[x]], `#${Buffer.from([x, y, 7]).toString('hex')}`, `${x},${y}`);
  });
});

test('Vite, thumbnails and Node all import the same sprite', async () => {
  writeFileSync(`${folder}/walk.png`, sheet);
  writeFileSync(`${folder}/secret.png`, sheet);
  writeFileSync(
    `${folder}/video.ts`,
    `import { animation, rect, sprite } from 'pixelvid';
     import { frameAt } from 'pixelvid/motion';
     import walk from './walk.png?frame=2x2&sprite';
     import whole from './walk.png?sprite';
     export { walk, whole };
     export default animation({ width: 2, height: 2, scenes: [{ seconds: 1, draw(ctx, t) {
       rect(ctx, '#000000', 0, 0, 2, 2);
       sprite(ctx, frameAt(walk.frames, t, 4), walk.colors, 0, 0, { anchor: 'topleft' });
     } }] });`,
  );
  writeFileSync(
    `${folder}/main.js`,
    "import url from './video.ts?thumbnail'; import v from './video.ts'; show(url, v);",
  );
  writeFileSync(
    `${folder}/print.ts`,
    `import { preview } from 'pixelvid/preview'; import video, { walk, whole } from './video.ts';
     console.log(JSON.stringify({ walk, whole, problems: preview(video).problems }));`,
  );
  const types = { extends: '../../../tsconfig.json', include: ['*.ts', '../../../src/sprite.d.ts'] };
  writeFileSync(`${folder}/tsconfig.json`, JSON.stringify(types));
  execFileSync(`${root}node_modules/.bin/tsc`, ['-p', folder], { stdio: 'pipe' });

  const options = { cwd: folder, encoding: 'utf8' as const };
  const printed = execFileSync(process.execPath, ['--import', 'pixelvid/register', 'print.ts'], options);
  const { walk, whole, problems } = JSON.parse(printed);
  assert.deepEqual(walk, spriteFromPng(sheet, { frame: [2, 2] }));
  assert.deepEqual(whole, spriteFromPng(sheet));
  assert.deepEqual(problems, []);

  const config = { configFile: false as const, root: folder, logLevel: 'silent' as const };
  const plugins = () => [thumbnails(), sprites()];
  const server = await createServer({
    ...config,
    plugins: plugins(),
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  try {
    const { client } = server.environments;
    await assert.rejects(client.transformRequest('/secret.png?sprite'), /Nothing imports/);
    await assert.rejects(client.transformRequest(`/@fs${folder}/secret.png?import&sprite`), /Nothing imports/);
    await client.transformRequest('/video.ts');
    const code = (await client.transformRequest('/walk.png?frame=2x2&sprite'))!.code;
    assert.ok(code.includes(JSON.stringify(walk.frames)), code);
    await client.transformRequest('/main.js');
    assert.match((await client.transformRequest('/video.ts?thumbnail'))!.code, /data:image\/png/);
  } finally {
    await server.close();
  }

  await build({ ...config, plugins: plugins(), build: { rolldownOptions: { input: `${folder}/main.js` } } });
  const files = readdirSync(`${folder}/dist/assets`);
  assert.deepEqual(files.map((file) => file.replace(/-.*\./, '.')).sort(), ['main.js', 'video.png']);
  const [code, image] = ['.js', '.png'].map((end) => files.find((file) => file.endsWith(end)));
  assert.ok(readFileSync(`${folder}/dist/assets/${code}`, 'utf8').includes('#00ff0080'));
  // The thumbnail is the first frame: red, black, red and blue.
  const { pixels, width } = readPng(readFileSync(`${folder}/dist/assets/${image}`));
  const at = (x: number, y: number) => [...pixels.subarray((y * width + x) * 4, (y * width + x) * 4 + 3)];
  assert.deepEqual(
    [at(0, 0), at(4, 0), at(0, 4), at(4, 4)],
    [
      [255, 0, 0],
      [0, 0, 0],
      [255, 0, 0],
      [0, 0, 255],
    ],
  );
});
