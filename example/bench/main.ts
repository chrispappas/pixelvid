import * as pixelvid from 'pixelvid';
import { drawFrame, sceneAt, Soundtrack, startAudio, type Animation } from 'pixelvid';
import { videos, type BenchVideo } from './videos/index.ts';
import { barChart, sparkline } from './charts.ts';
import { renderHistory } from './history.ts';
import pkg from 'pixelvid/package.json';

type Stats = { mean: number; p50: number; p95: number; p99: number; max: number };
export type Result = {
  id: string;
  name: string;
  level: number;
  scale: number;
  durationS: number;
  realtime: { frames: number; fps: number; drawMs: Stats; overlayMs: Stats; intervalMs: Stats; jankFrames: number };
  offscreen: { frames: number; fps: number; msPerFrame: number };
  samples: number[]; // per-frame draw ms, kept for the sparkline
};

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const screen = $<HTMLCanvasElement>('screen');
const overlay = $('overlay');
const meter = $('fps-meter');

const fpsClass = (fps: number) => (fps >= 57 ? 'good' : fps >= 45 ? 'warn' : 'bad');
const p95Class = (ms: number) => (ms <= 8 ? 'good' : ms <= 16.7 ? 'warn' : 'bad');

/** Headline numbers shown above each video's JSON, both while it runs and after. */
function tiles(fps: number, p95: number, jank: number, live: boolean) {
  return `<div class="tile ${fpsClass(fps)}"><span class="num">${fps.toFixed(1)}</span><span class="cap">${live ? 'FPS (live)' : 'FPS'}</span></div>
    <div class="tile ${p95Class(p95)}"><span class="num">${p95.toFixed(2)}</span><span class="cap">${live ? 'draw p95 ms (last 1s)' : 'draw p95 ms'}</span></div>
    <div class="tile"><span class="num">${jank}</span><span class="cap">dropped frames</span></div>`;
}
const now = $('now');
const results = new Map<string, Result>();
let busy = false;

$('engine').textContent = `pixelvid ${pkg.version}`;
$('env').textContent = `${navigator.hardwareConcurrency ?? '?'} cores · DPR ${devicePixelRatio}`;

const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;
function stats(xs: number[]): Stats {
  const s = [...xs].sort((a, b) => a - b);
  const q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0;
  const mean = s.reduce((a, b) => a + b, 0) / (s.length || 1);
  return { mean: round(mean), p50: round(q(0.5)), p95: round(q(0.95)), p99: round(q(0.99)), max: round(s.at(-1) ?? 0) };
}

const scale = () => Number($<HTMLSelectElement>('scale').value);

/**
 * Draws frames the way that release's players do: on a canvas of the video's own size, which CSS enlarges.
 * Releases before 0.3 have no `Painter`, and this page is also built with those, as the baseline.
 */
function painter(canvas: HTMLCanvasElement | OffscreenCanvas, video: Animation): (time: number) => void {
  if ('Painter' in pixelvid) {
    const p = new pixelvid.Painter(canvas, video);
    return (time) => p.draw(time);
  }
  canvas.width = (video as Animation).width;
  canvas.height = (video as Animation).height;
  const ctx = (canvas as HTMLCanvasElement).getContext('2d')!;
  return (time) => drawFrame(ctx, video, time);
}

/** Text in the default browser font, laid over the canvas like the player does. */
function renderOverlay(video: Animation, time: number, k: number) {
  const { scene, t } = sceneAt(video, time);
  const parts: string[] = [];
  if (scene.caption) {
    parts.push(
      `<div class="caption" style="color:${video.captionColor};font-size:${9 * k}px">${escape(scene.caption)}</div>`,
    );
  }
  for (const l of scene.labels?.(t) ?? []) {
    const x = (l.x ?? video.width / 2) * k;
    const shadow = l.shadow ?? video.ink;
    parts.push(
      `<div class="label" style="left:${x}px;top:${l.y * k}px;font-size:${(l.size ?? 9) * k}px;color:${l.color ?? '#fff'};text-shadow:${k}px ${k}px 0 ${shadow}">${escape(l.text)}</div>`,
    );
  }
  const html = parts.join('');
  if (overlay.innerHTML !== html) overlay.innerHTML = html;
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function playRealtime(
  video: Animation,
  k: number,
  onMeter: (fps: number, p95: number, jank: number) => void,
  audio?: AudioContext,
) {
  const draw = painter(screen, video);
  screen.style.width = `${video.width * k}px`;
  const soundtrack = audio ? new Soundtrack(audio, video) : undefined;
  const drawMs: number[] = [];
  const overlayMs: number[] = [];
  const intervals: number[] = [];

  return new Promise<{ drawMs: number[]; overlayMs: number[]; intervals: number[]; wall: number }>((resolve) => {
    let start = 0;
    let last = 0;
    let lastMeter = 0;
    let jank = 0;
    const tick = (ts: number) => {
      if (!start) start = last = ts;
      else intervals.push(ts - last);
      last = ts;
      const time = Math.min((ts - start) / 1000, video.duration);
      const a = performance.now();
      draw(time);
      const b = performance.now();
      renderOverlay(video, time, k);
      const c = performance.now();
      soundtrack?.play(time);
      drawMs.push(b - a);
      overlayMs.push(c - b);
      if ((intervals.at(-1) ?? 0) > 25) jank++;
      if (ts - lastMeter > 250) {
        lastMeter = ts;
        // FPS over the last second of frames, and p95 draw time over the same frames.
        let n = 0;
        let sum = 0;
        for (let i = intervals.length - 1; i >= 0 && sum < 1000; i--, n++) sum += intervals[i]!;
        const fps = n ? (n * 1000) / sum : 0;
        const p95 = stats(drawMs.slice(-Math.max(1, n))).p95;
        meter.hidden = false;
        meter.className = fpsClass(fps);
        meter.innerHTML = `<b>${fps.toFixed(0)}</b> fps<br>${p95.toFixed(2)} ms p95`;
        onMeter(fps, p95, jank);
      }
      if (time >= video.duration) resolve({ drawMs, overlayMs, intervals, wall: (ts - start) / 1000 });
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** Renders every 60fps frame of the video back to back, repeating until at least 1s of work is measured. */
function renderOffscreen(video: Animation) {
  const c = new OffscreenCanvas(1, 1);
  const draw = painter(c, video);
  const ctx = c.getContext('2d')!;
  const step = 1 / 60;
  let frames = 0;
  const t0 = performance.now();
  do {
    for (let time = 0; time <= video.duration; time += step, frames++) draw(time);
    ctx.getImageData(0, 0, 1, 1); // flush GPU-backed work so it's counted
  } while (performance.now() - t0 < 1000);
  const ms = performance.now() - t0;
  return { frames, fps: round((frames / ms) * 1000, 1), msPerFrame: round(ms / frames, 4) };
}

async function run(entry: BenchVideo, audio?: AudioContext) {
  const li = document.querySelector<HTMLLIElement>(`li[data-id="${entry.id}"]`)!;
  const out = li.querySelector('pre')!;
  out.hidden = false;
  out.textContent = 'Running…';
  const { default: video } = await entry.load();
  const k = scale();

  now.textContent = `Playing ${entry.name} (${video.duration.toFixed(1)}s)…`;
  const tileEl = li.querySelector<HTMLElement>('.tiles')!;
  const rt = await playRealtime(video, k, (fps, p95, jank) => (tileEl.innerHTML = tiles(fps, p95, jank, true)), audio);
  meter.hidden = true;
  now.textContent = `Rendering ${entry.name} off-screen…`;
  await new Promise((r) => setTimeout(r, 50));
  const off = renderOffscreen(video);

  const iv = stats(rt.intervals);
  const result: Result = {
    id: entry.id,
    name: entry.name,
    level: entry.level,
    scale: k,
    durationS: round(video.duration, 2),
    realtime: {
      frames: rt.drawMs.length,
      fps: round(rt.drawMs.length / rt.wall, 1),
      drawMs: stats(rt.drawMs),
      overlayMs: stats(rt.overlayMs),
      intervalMs: iv,
      jankFrames: rt.intervals.filter((x) => x > iv.p50 * 1.5).length,
    },
    offscreen: off,
    samples: rt.drawMs.map((x) => round(x, 3)),
  };
  results.set(entry.id, result);

  const { samples, ...printable } = result;
  out.textContent = JSON.stringify(printable, null, 2);
  tileEl.innerHTML = tiles(result.realtime.fps, result.realtime.drawMs.p95, result.realtime.jankFrames, false);
  li.querySelector('.copy')!.removeAttribute('disabled');
  li.querySelector('.spark-wrap')!.innerHTML = sparkline(samples, 1000 / 60);
  now.textContent = `Finished ${entry.name}.`;
  renderSummary();
}

async function guarded(fn: () => Promise<void>) {
  if (busy) return;
  busy = true;
  document.querySelectorAll('button.run, #run-all').forEach((b) => b.setAttribute('disabled', ''));
  try {
    await fn();
  } finally {
    busy = false;
    document.querySelectorAll('button.run, #run-all').forEach((b) => b.removeAttribute('disabled'));
  }
}

const audioIfWanted = () => ($<HTMLInputElement>('sound').checked ? startAudio() : undefined);

function renderList() {
  $('videos').innerHTML = videos
    .map(
      (v) => `<li data-id="${v.id}">
        <div class="head"><span class="level">L${v.level}</span><strong>${escape(v.name)}</strong>
          <button class="run">Run</button><button class="copy" disabled>Copy</button></div>
        <div class="muted">${escape(v.description)}</div>
        <div class="tiles"></div>
        <div class="spark-wrap"></div>
        <pre class="result" hidden></pre>
      </li>`,
    )
    .join('');
  for (const v of videos) {
    const li = document.querySelector(`li[data-id="${v.id}"]`)!;
    li.querySelector('.run')!.addEventListener('click', () => {
      const audio = audioIfWanted();
      guarded(() => run(v, audio));
    });
    li.querySelector('.copy')!.addEventListener('click', (e) =>
      copy(li.querySelector('pre')!.textContent!, e.target as HTMLButtonElement),
    );
  }
}

function renderSummary() {
  const rows = videos.map((v) => results.get(v.id)).filter((r): r is Result => !!r);
  $('summary-empty').hidden = rows.length > 0;
  $('summary-body').hidden = rows.length === 0;
  $('summary-table').innerHTML =
    `<tr><th>Video</th><th>Level</th><th>Frames</th><th>FPS</th><th>Draw p50</th><th>Draw p95</th><th>Draw p99</th><th>Draw max</th><th>Overlay p95</th><th>Jank</th><th>Off-screen fps</th></tr>` +
    rows
      .map(
        (r) =>
          `<tr><td>${escape(r.name)}</td><td>${r.level}</td><td>${r.realtime.frames}</td><td class="${fpsClass(r.realtime.fps)}"><b>${r.realtime.fps}</b></td><td>${r.realtime.drawMs.p50}</td><td class="${p95Class(r.realtime.drawMs.p95)}"><b>${r.realtime.drawMs.p95}</b></td><td class="${p95Class(r.realtime.drawMs.p99)}">${r.realtime.drawMs.p99}</td><td>${r.realtime.drawMs.max}</td><td>${r.realtime.overlayMs.p95}</td><td>${r.realtime.jankFrames}</td><td>${r.offscreen.fps.toLocaleString()}</td></tr>`,
      )
      .join('');
  $('chart-draw').innerHTML = barChart(
    rows.map((r) => ({ label: r.name, value: r.realtime.drawMs.p50, whisker: r.realtime.drawMs.p95 })),
    'ms',
  );
  $('chart-throughput').innerHTML = barChart(
    rows.map((r) => ({ label: r.name, value: r.offscreen.fps })),
    'fps',
  );
}

async function copy(text: string, btn: HTMLButtonElement) {
  await navigator.clipboard.writeText(text);
  const was = btn.textContent;
  btn.textContent = 'Copied';
  setTimeout(() => (btn.textContent = was), 1200);
}

$('run-all').addEventListener('click', () => {
  const audio = audioIfWanted();
  guarded(async () => {
    for (const v of videos) await run(v, audio);
  });
});
const payload = () => ({
  pixelvid: pkg.version,
  userAgent: navigator.userAgent,
  devicePixelRatio,
  cores: navigator.hardwareConcurrency,
  date: new Date().toISOString(),
  results: videos.map((v) => results.get(v.id)).filter(Boolean),
});
$('copy-all').addEventListener('click', (e) => copy(JSON.stringify(payload(), null, 2), e.target as HTMLButtonElement));

renderList();
renderHistory($('history'));

// `?auto` runs every video once, silently, and leaves the results on `window.benchResults` for `npm run bench`.
const params = new URLSearchParams(location.search);
if (params.has('auto')) {
  if (params.get('scale')) $<HTMLSelectElement>('scale').value = params.get('scale')!;
  const only = params.get('only')?.split(',');
  guarded(async () => {
    for (const v of videos) if (!only || only.includes(v.id)) await run(v);
  }).then(() => ((window as unknown as { benchResults: unknown }).benchResults = payload()));
}
