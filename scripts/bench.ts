// Benchmarks this checkout against the previous release in headless Chromium, and writes bench/results/<version>.json.
//
//   npm run bench                       compare with the newest release older than package.json's version
//   npm run bench -- --baseline 0.1.0   compare with a chosen release, or `none`
//   npm run bench -- --runs 3 --only plasma,sprite-swarm
//   npm run bench -- --gpu --out gpu.json   draw with this machine's graphics card
//
// Both builds run in the same browser, taking turns, so a slow or busy machine slows both alike. The ratios
// between them are what to trust; raw timings change with the machine.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { arch, platform } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { build, type Alias, type Plugin } from 'vite';
import type { BenchFile, Metrics } from '../example/bench/history.ts';
import { videos } from '../example/bench/videos/index.ts';

const root = resolve(import.meta.dirname, '..');
const work = join(root, '.bench');
const { values: args } = parseArgs({
  options: {
    baseline: { type: 'string' },
    runs: { type: 'string', default: '5' },
    scale: { type: 'string', default: '3' },
    only: { type: 'string' },
    out: { type: 'string' },
    gpu: { type: 'boolean', default: false },
  },
});
const runs = Number(args.runs);
// The results that are kept have to be comparable, and graphics cards aren't.
if (args.gpu && !args.out) throw new Error('--gpu needs --out, so it does not replace the results of a release');
const version: string = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;

/** A version that sorts in order as text. */
const key = (v: string) =>
  v
    .split('.')
    .map((n) => n.padStart(6, '0'))
    .join('.');

// The newest published release below this version, or the one before it when this version is already out.
function previousRelease(): string | null {
  const released: string[] = JSON.parse(
    execFileSync('npm', ['view', 'pixelvid', 'versions', '--json'], { encoding: 'utf8' }),
  );
  const older = released
    .filter((v) => !v.includes('-') && key(v) < key(version))
    .sort((a, b) => (key(a) < key(b) ? -1 : 1));
  return older.at(-1) ?? null;
}

/** Downloads a release and maps `pixelvid` and its subpaths to it. */
function baselineAliases(v: string): Alias[] {
  const dir = join(work, `pixelvid-${v}`);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    const tgz = execFileSync('npm', ['pack', `pixelvid@${v}`, '--pack-destination', dir, '--silent'], {
      encoding: 'utf8',
    }).trim();
    execFileSync('tar', ['xzf', join(dir, tgz), '-C', dir]);
  }
  const pkgDir = join(dir, 'package');
  const exportsMap: Record<string, string | object> = JSON.parse(
    readFileSync(join(pkgDir, 'package.json'), 'utf8'),
  ).exports;
  return Object.entries(exportsMap)
    .filter((e): e is [string, string] => typeof e[1] === 'string')
    .map(([sub, file]) => ({
      find: new RegExp(`^pixelvid${sub === '.' ? '' : sub.slice(1).replace('.', '\\.')}$`),
      replacement: join(pkgDir, file),
    }));
}

const videoDir = join(root, 'example/bench/videos');

/**
 * The benchmark videos that use something a release doesn't have. Left alone, they would fail to build, or get the
 * missing part from this checkout and compare it with itself.
 */
async function tooNew(release: string, alias: Alias[]) {
  const ids = videos.filter(({ since }) => since && key(since) > key(release)).map(({ id }) => id);
  for (const file of readdirSync(videoDir).filter((name) => name !== 'index.ts')) {
    const code = readFileSync(join(videoDir, file), 'utf8');
    for (const [, names, from] of code.matchAll(/import \{([^}]*)\} from '(pixelvid[^']*)'/g)) {
      const found = alias.find(({ find }) => (find as RegExp).test(from!));
      const has: object = found ? await import(found.replacement) : {};
      const wanted = names!
        .split(',')
        .map((name) => name.trim().split(' as ')[0]!)
        .filter((name) => name && !name.startsWith('type '));
      if (found && wanted.every((name) => name in has)) continue;
      ids.push(file.replace('.ts', ''));
      break;
    }
  }
  return [...new Set(ids)];
}

/** Builds the page without some of its videos. */
const without = (ids: string[]): Plugin => ({
  name: 'bench-without',
  enforce: 'pre',
  load: (id) => (ids.some((name) => id === join(videoDir, `${name}.ts`)) ? 'export default null' : null),
});

async function buildPage(name: string, alias: Alias[], skipped: string[] = []) {
  const outDir = join(work, 'site', name);
  await build({
    configFile: false,
    logLevel: 'warn',
    root: join(root, 'example/bench'),
    base: './',
    resolve: { alias },
    plugins: [without(skipped)],
    build: { outDir, emptyOutDir: true },
  });
  return outDir;
}

function serve(dirs: Record<string, string>) {
  const types: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
  };
  const server = createServer((req, res) => {
    const [, name, ...rest] = decodeURIComponent(new URL(req.url!, 'http://x').pathname).split('/');
    const file = join(dirs[name!] ?? '/nonexistent', rest.join('/') || 'index.html');
    if (!existsSync(file) || !file.startsWith(dirs[name!]!)) return res.writeHead(404).end();
    res
      .writeHead(200, {
        'content-type': types[extname(file)] ?? 'application/octet-stream',
        // Cross-origin isolation gives performance.now() 5µs steps instead of 100µs.
        'cross-origin-opener-policy': 'same-origin',
        'cross-origin-embedder-policy': 'require-corp',
      })
      .end(readFileSync(file));
  });
  return new Promise<{ url: string; close: () => void }>((ok) =>
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      ok({ url: `http://127.0.0.1:${port}`, close: () => server.close() });
    }),
  );
}

type PageResult = {
  pixelvid: string;
  userAgent: string;
  cores: number;
  results: {
    id: string;
    name: string;
    level: number;
    realtime: { fps: number; drawMs: { p50: number; p95: number; p99: number } };
    offscreen: { fps: number };
  }[];
};

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;
// Draw times under 0.05ms are too close to the timer's resolution to compare.
const ratio = (before: number, after: number) => (before < 0.05 || after < 0.05 ? null : round(before / after));

function summarize(samples: PageResult[], id: string): Metrics {
  const rows = samples.map((s) => s.results.find((r) => r.id === id)!);
  return {
    fps: round(median(rows.map((r) => r.realtime.fps)), 1),
    drawP50: round(median(rows.map((r) => r.realtime.drawMs.p50))),
    drawP95: round(median(rows.map((r) => r.realtime.drawMs.p95))),
    drawP99: round(median(rows.map((r) => r.realtime.drawMs.p99))),
    offscreenFps: round(median(rows.map((r) => r.offscreen.fps)), 1),
  };
}

// --- run ---

const baseline = args.baseline === 'none' ? null : (args.baseline ?? previousRelease());
console.log(`pixelvid ${version}${baseline ? ` vs ${baseline}` : ''}, ${runs} runs`);

const sites: Record<string, string> = { current: await buildPage('current', []) };
const aliases = baseline ? baselineAliases(baseline) : [];
const skipped = baseline ? await tooNew(baseline, aliases) : [];
if (baseline) sites.baseline = await buildPage('baseline', aliases, skipped);
if (skipped.length) console.log(`Too new for ${baseline}, so not compared: ${skipped.join(', ')}`);
const server = await serve(sites);

const browser = await chromium.launch({
  // Software rendering unless asked, and no throttling of a page the OS thinks is hidden: the same on every machine.
  args: [
    ...(args.gpu ? ['--enable-gpu', '--use-angle=gl', '--ignore-gpu-blocklist'] : ['--disable-gpu']),
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
});
const page = await (
  await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })
).newPage();
page.on('pageerror', (e) => console.error('page error:', e.message));

const samples: Record<string, PageResult[]> = { current: [], baseline: [] };
const wanted = args.only?.split(',') ?? readdirSync(videoDir).map((file) => file.replace('.ts', ''));
const query = (name: string) => {
  const only = name === 'baseline' ? wanted.filter((id) => !skipped.includes(id)) : wanted;
  return `?auto&scale=${args.scale}&only=${only.join(',')}`;
};
for (let i = 0; i < runs; i++) {
  // Alternate which build goes first so neither always gets the warmer machine.
  const order = Object.keys(sites);
  if (i % 2) order.reverse();
  for (const name of order) {
    process.stdout.write(`run ${i + 1}/${runs} ${name}… `);
    await page.goto(`${server.url}/${name}/index.html${query(name)}`);
    await page.waitForFunction(() => 'benchResults' in window, null, { timeout: 10 * 60_000, polling: 500 });
    const result = (await page.evaluate(
      () => (window as unknown as { benchResults: PageResult }).benchResults,
    )) as PageResult;
    samples[name]!.push(result);
    console.log(`pixelvid ${result.pixelvid}`);
  }
}
const browserVersion = browser.version();
await browser.close();
server.close();

const first = samples.current[0]!;
const file: BenchFile = {
  version,
  baseline,
  date: new Date().toISOString(),
  runs,
  scale: Number(args.scale),
  env: {
    browser: `Chromium ${browserVersion}`,
    os: `${platform()} ${arch()}`,
    cores: first.cores,
    node: process.version,
    ci: !!process.env.CI,
  },
  videos: first.results.map((r) => {
    const current = summarize(samples.current, r.id);
    if (!baseline || skipped.includes(r.id)) return { id: r.id, name: r.name, level: r.level, current };
    const base = summarize(samples.baseline, r.id);
    return {
      id: r.id,
      name: r.name,
      level: r.level,
      current,
      baseline: base,
      // Above 1 means this version is faster.
      speedup: {
        drawP50: ratio(base.drawP50, current.drawP50),
        drawP95: ratio(base.drawP95, current.drawP95),
        offscreen: round(current.offscreenFps / base.offscreenFps, 3),
      },
    };
  }),
};

const out = args.out ?? join(root, 'bench/results', `${version}.json`);
mkdirSync(join(out, '..'), { recursive: true });
writeFileSync(out, JSON.stringify(file, null, 2) + '\n');
execFileSync(join(root, 'node_modules/.bin/prettier'), ['--write', '--log-level', 'warn', out]);

console.table(
  Object.fromEntries(
    file.videos.map((v) => [
      v.name,
      {
        fps: v.current.fps,
        'draw p95': v.current.drawP95,
        'off-screen fps': v.current.offscreenFps,
        ...(v.speedup && { 'off-screen ×': v.speedup.offscreen, 'draw p50 ×': v.speedup.drawP50 }),
      },
    ]),
  ),
);
console.log(`Wrote ${out}`);
