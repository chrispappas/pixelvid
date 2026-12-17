/**
 * Draws the text logo in a `pre` as pixels. Fonts give block characters slightly different widths, which bends
 * the art, so each character becomes a cell of squares instead: full, half, or a dither pattern for the shades.
 */
const CELL = { w: 2, h: 4 };
/** Which pixels of a cell each character fills. */
const fills: Record<string, (x: number, y: number) => boolean> = {
  '█': () => true,
  '▀': (_, y) => y < CELL.h / 2,
  '▄': (_, y) => y >= CELL.h / 2,
  '▓': (x, y) => (x + y) % 4 !== 0,
  '▒': (x, y) => (x + y) % 2 === 0,
  '░': () => true,
};
/** The shadow is one dim color, whatever line it's on. */
const SHADOW = '#2e2a58';
/** One color for each line of the art. */
const stripes = [
  '#ff5d8f',
  '',
  '#ff5d8f',
  '#ff9a3d',
  '#ffd84d',
  '#6cf08a',
  '#4de1ff',
  '#7a6ad8',
  '',
  '#c8c0ff',
  '#ff5d8f',
];

export function drawLogo(pre: HTMLElement) {
  const lines = pre.textContent!.replace(/^\n|\n$/g, '').split('\n');
  const columns = Math.max(...lines.map((line) => [...line].length));
  const rects: string[] = [];
  const words: string[] = [];
  lines.forEach((line, row) => {
    const color = stripes[row] || '#ffffff';
    const chars = [...line];
    chars.forEach((ch, column) => {
      const fill = fills[ch];
      if (!fill) return;
      for (let y = 0; y < CELL.h; y++) {
        const shade = ch === '░' ? SHADOW : color;
        // Runs of filled pixels along a row become one rectangle.
        for (let x = 0; x < CELL.w; x++) {
          if (!fill(column * CELL.w + x, row * CELL.h + y)) continue;
          let end = x + 1;
          while (end < CELL.w && fill(column * CELL.w + end, row * CELL.h + y)) end++;
          rects.push(
            `<rect x="${column * CELL.w + x}" y="${row * CELL.h + y}" width="${end - x}" height="1" fill="${shade}"/>`,
          );
          x = end - 1;
        }
      }
    });
    // Anything else on the line, like the tagline, stays text.
    const text = line.trim();
    if (text && ![...text].some((ch) => fills[ch])) {
      const start = chars.findIndex((ch) => ch !== ' ');
      words.push(
        `<text x="${start * CELL.w}" y="${(row + 0.8) * CELL.h}" font-size="${CELL.h}" textLength="${[...text].length * CELL.w}" fill="${color}">${text}</text>`,
      );
    }
  });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${columns * CELL.w} ${lines.length * CELL.h}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = rects.join('') + words.join('');
  pre.replaceWith(svg);
}
