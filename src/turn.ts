// Turns pixel art to any angle with every pixel still one whole color. Not exported: `sprite` and `bake` use it.

/** A picture as numbers, a row after another. 0 is empty, and the rest stand for its colors. */
export type Grid = { width: number; height: number; pixels: Int32Array };

/**
 * Twice the size, with the corners of its steps filled in where two sides agree (Scale2x). Picking pixels from this
 * leaves far fewer ragged edges than picking them from the art itself.
 */
function smoother({ width, height, pixels }: Grid): Grid {
  const big = { width: width * 2, height: height * 2, pixels: new Int32Array(pixels.length * 4) };
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : pixels[y * width + x]);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [here, above, left, right, below] = [at(x, y), at(x, y - 1), at(x - 1, y), at(x + 1, y), at(x, y + 1)];
      const step = above !== below && left !== right;
      const i = y * 2 * big.width + x * 2;
      big.pixels[i] = step && left === above ? left : here;
      big.pixels[i + 1] = step && above === right ? right : here;
      big.pixels[i + big.width] = step && left === below ? left : here;
      big.pixels[i + big.width + 1] = step && below === right ? right : here;
    }
  return big;
}

/** The smooth versions, made the first time a picture is turned. */
const smooth = new WeakMap<Grid, Grid>();
function smoothed(grid: Grid) {
  let big = smooth.get(grid);
  if (!big) {
    big = smoother(smoother(grid));
    // Big pictures look good enough at 4 times their size, and 8 times would take a lot of memory.
    if (grid.pixels.length <= 4096) big = smoother(big);
    smooth.set(grid, big);
  }
  return big;
}

/**
 * Turns a picture counterclockwise around a point, and calls `paint` with each run of one color. Everything is in
 * the picture's own pixels, with its top left corner at 0, 0. `mirror` is the x to flip it around first.
 */
export function turned(
  grid: Grid,
  degrees: number,
  around: { x: number; y: number },
  mirror: number | undefined,
  paint: (color: number, x: number, y: number, width: number) => void,
) {
  const quarter = degrees % 90 === 0;
  const angle = (degrees * Math.PI) / 180;
  // Quarter turns are exact copies, so they need whole numbers and the art as it is.
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)].map((n) => (quarter ? Math.round(n) : n));
  const { width, height, pixels } = quarter ? grid : smoothed(grid);
  const size = width / grid.width;

  // How far the corners reach once turned.
  const [left, right] = [0, grid.width].map((x) => (mirror === undefined ? x : 2 * mirror - x) - around.x);
  const corners = [left, right].flatMap((x) => [0, grid.height].map((y) => ({ x, y: y - around.y })));
  const xs = corners.map(({ x, y }) => around.x + x * cos + y * sin);
  const ys = corners.map(({ x, y }) => around.y - x * sin + y * cos);
  const [from, to] = [Math.floor(Math.min(...xs)), Math.ceil(Math.max(...xs))];

  for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++) {
    const dy = y + 0.5 - around.y;
    let color = 0;
    let start = from;
    for (let x = from; x <= to; x++) {
      // Turn the middle of this pixel back, to see which part of the art it shows. The tiny extra settles ties.
      const dx = x + 0.5 - around.x;
      let across = around.x + dx * cos - dy * sin + 1e-6;
      if (mirror !== undefined) across = 2 * mirror - across;
      const px = Math.floor(across * size);
      const py = Math.floor((around.y + dx * sin + dy * cos + 1e-6) * size);
      const inside = x < to && px >= 0 && py >= 0 && px < width && py < height;
      const here = inside ? pixels[py * width + px] : 0;
      if (here === color) continue;
      if (color) paint(color, start, y, x - start);
      color = here;
      start = x;
    }
    if (color) paint(color, start, y, to - start);
  }
}
