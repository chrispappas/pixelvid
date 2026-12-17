// Tiny dependency-free SVG charts.

type Bar = { label: string; value: number; whisker?: number };

const niceMax = (n: number) => {
  if (n <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= n)!;
};
const fmt = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n * 100) / 100));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Horizontal bars, one per video, with an optional whisker (e.g. p95). */
export function barChart(bars: Bar[], unit: string): string {
  const W = 420,
    rowH = 26,
    left = 110,
    right = 50,
    top = 8;
  const H = top + bars.length * rowH + 22;
  const max = niceMax(Math.max(...bars.map((b) => Math.max(b.value, b.whisker ?? 0))));
  const x = (v: number) => left + (v / max) * (W - left - right);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const grid = ticks
    .map(
      (v) =>
        `<line class="grid" x1="${x(v)}" x2="${x(v)}" y1="${top}" y2="${H - 18}"/><text x="${x(v)}" y="${H - 4}" text-anchor="middle">${fmt(v)}</text>`,
    )
    .join('');
  const rows = bars
    .map((b, i) => {
      const y = top + i * rowH;
      const whisker =
        b.whisker !== undefined
          ? `<line class="whisker" x1="${x(b.value)}" x2="${x(b.whisker)}" y1="${y + rowH / 2}" y2="${y + rowH / 2}"/><line class="whisker" x1="${x(b.whisker)}" x2="${x(b.whisker)}" y1="${y + 7}" y2="${y + rowH - 7}"/>`
          : '';
      const end = Math.max(x(b.value), x(b.whisker ?? 0));
      return `<text x="${left - 8}" y="${y + rowH / 2 + 4}" text-anchor="end">${esc(b.label)}</text>
        <rect class="bar" x="${left}" y="${y + 5}" width="${Math.max(1, x(b.value) - left)}" height="${rowH - 10}" rx="2"><title>${esc(b.label)}: ${b.value} ${unit}${b.whisker !== undefined ? ` (p95 ${b.whisker})` : ''}</title></rect>
        ${whisker}<text x="${end + 4}" y="${y + rowH / 2 + 4}">${fmt(b.value)}</text>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="bar chart in ${unit}">${grid}${rows}</svg>`;
}

/** Per-frame draw time with a dashed line at the frame budget. */
export function sparkline(samples: number[], budgetMs: number): string {
  const W = 600,
    H = 50;
  const max = Math.max(budgetMs * 1.1, ...samples);
  const y = (v: number) => H - (v / max) * H;
  const d = samples
    .map((v, i) => `${i ? 'L' : 'M'}${((i / Math.max(1, samples.length - 1)) * W).toFixed(1)},${y(v).toFixed(1)}`)
    .join('');
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" aria-label="draw time per frame">
    <line class="budget" x1="0" x2="${W}" y1="${y(budgetMs)}" y2="${y(budgetMs)}" vector-effect="non-scaling-stroke"/>
    <path d="${d}" vector-effect="non-scaling-stroke"/></svg>`;
}

const SERIES_COLORS = ['#3b6fe0', '#e0763b', '#2fa36b', '#b44fd1', '#d1a22f', '#d14f6f', '#4fb3c4', '#7a7f99'];

/** One line per series over categories on x, with a dashed line at 1. Missing values leave gaps. */
export function lineChart(xs: string[], series: { label: string; values: (number | null)[] }[]): string {
  const W = 640,
    H = 240,
    left = 40,
    right = 130,
    top = 10,
    bottom = 26;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null));
  const lo = Math.min(0.9, ...all) * 0.95;
  const hi = Math.max(1.1, ...all) * 1.05;
  const x = (i: number) => left + (xs.length > 1 ? (i / (xs.length - 1)) * (W - left - right) : (W - left - right) / 2);
  const y = (v: number) => top + (1 - (v - lo) / (hi - lo)) * (H - top - bottom);
  const ticks = [lo, (lo + 1) / 2, 1, (hi + 1) / 2, hi];
  const grid = ticks
    .map(
      (v) =>
        `<line class="grid" x1="${left}" x2="${W - right}" y1="${y(v)}" y2="${y(v)}"${v === 1 ? ' stroke-dasharray="4 3"' : ''}/><text x="${left - 6}" y="${y(v) + 4}" text-anchor="end">${v.toFixed(2)}×</text>`,
    )
    .join('');
  const xLabels = xs.map((v, i) => `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(v)}</text>`).join('');
  const lines = series
    .map((s, si) => {
      const color = SERIES_COLORS[si % SERIES_COLORS.length];
      let d = '';
      let pen = false;
      const dots: string[] = [];
      s.values.forEach((v, i) => {
        if (v == null) return void (pen = false);
        d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
        pen = true;
        dots.push(
          `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="${color}"><title>${esc(s.label)} ${esc(xs[i]!)}: ${v.toFixed(2)}×</title></circle>`,
        );
      });
      const last = s.values.findLastIndex((v) => v != null);
      const legend = `<text x="${W - right + 8}" y="${top + 12 + si * 16}" style="fill:${color}">● ${esc(s.label)}</text>`;
      return `<path d="${d}" fill="none" stroke="${color}" stroke-width="2"/>${dots.join('')}${last >= 0 ? legend : ''}`;
    })
    .join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="speed across releases">${grid}${xLabels}${lines}</svg>`;
}
