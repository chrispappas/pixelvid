import { lineChart } from './charts.ts';

/** Medians over a run of `npm run bench`. */
export type Metrics = { fps: number; drawP50: number; drawP95: number; drawP99: number; offscreenFps: number };

/** One file in bench/results, written by scripts/bench.ts. */
export type BenchFile = {
  version: string;
  baseline: string | null;
  date: string;
  runs: number;
  scale: number;
  env: { browser: string; os: string; cores: number; node: string; ci: boolean };
  videos: {
    id: string;
    name: string;
    level: number;
    current: Metrics;
    baseline?: Metrics;
    /** Above 1 means `version` is faster than `baseline`. */
    speedup?: { drawP50: number | null; drawP95: number | null; offscreen: number };
  }[];
};

const files = Object.values(
  import.meta.glob<BenchFile>('../../bench/results/*.json', { eager: true, import: 'default' }),
);

const key = (v: string) =>
  v
    .split(/[.-]/)
    .map((n) => n.padStart(6, '0'))
    .join('.');
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Off-screen speed of each video across releases, relative to the oldest one. Each release only knows how it
 * compares with its baseline, measured together, so the line multiplies those ratios one release at a time.
 */
function chain(sorted: BenchFile[]) {
  const versions: string[] = [];
  const series = new Map<string, { label: string; values: (number | null)[] }>();
  const first = sorted[0]!;
  if (first.baseline) versions.push(first.baseline);
  for (const f of sorted) versions.push(f.version);

  for (const v of first.videos) series.set(v.id, { label: v.name, values: first.baseline ? [1] : [] });
  for (const f of sorted) {
    for (const v of f.videos) {
      if (!series.has(v.id)) series.set(v.id, { label: v.name, values: Array(versions.indexOf(f.version)).fill(null) });
      const s = series.get(v.id)!;
      const prev = s.values.at(-1);
      s.values.push(prev == null ? (v.speedup ? v.speedup.offscreen : 1) : prev * (v.speedup?.offscreen ?? 1));
    }
    for (const s of series.values()) if (s.values.length < versions.indexOf(f.version) + 1) s.values.push(null);
  }
  return { versions, series: [...series.values()] };
}

export function renderHistory(el: HTMLElement) {
  if (!files.length) {
    el.innerHTML = `<p class="muted">No results yet. Run <code>npm run bench</code>.</p>`;
    return;
  }
  const sorted = [...files].sort((a, b) => (key(a.version) < key(b.version) ? -1 : 1));
  const { versions, series } = chain(sorted);
  const videoIds = sorted.at(-1)!.videos.map((v) => v.id);

  const rows = sorted
    .map((f) => {
      const cells = videoIds
        .map((id) => {
          const v = f.videos.find((x) => x.id === id);
          const s = v?.speedup?.offscreen;
          if (s === undefined) return `<td>${v ? Math.round(v.current.offscreenFps).toLocaleString() : '–'}</td>`;
          const tone = s >= 1.05 ? 'good' : s <= 0.95 ? 'bad' : '';
          return `<td class="${tone}" title="${Math.round(v!.current.offscreenFps).toLocaleString()} fps"><b>${s.toFixed(2)}×</b></td>`;
        })
        .join('');
      return `<tr><td>${esc(f.version)}${f.baseline ? ` <span class="muted">vs ${esc(f.baseline)}</span>` : ''}</td>${cells}<td class="muted">${f.date.slice(0, 10)}</td><td class="muted">${esc(f.env.browser)}${f.env.ci ? ' · CI' : ''}</td></tr>`;
    })
    .join('');
  const names = videoIds.map((id) => esc(sorted.at(-1)!.videos.find((v) => v.id === id)!.name));

  el.innerHTML = `
    <figure><figcaption>Off-screen speed relative to ${esc(versions[0]!)} (higher is faster)</figcaption>${lineChart(versions, series)}</figure>
    <p class="muted">Off-screen speed against the baseline, run on the same machine. Hover for frames per second.</p>
    <div class="scroll"><table><tr><th>Release</th>${names.map((n) => `<th>${n}</th>`).join('')}<th>Date</th><th>Browser</th></tr>${rows}</table></div>`;
}
