/// <reference types="node" />
import { crc32, deflateSync } from 'node:zlib';

/** Colors already read, because a video uses the same few over and over. */
const known = new Map<string, { color: Buffer; alpha: number }>();
function readColor(name: string) {
  let read = known.get(name);
  if (!read) {
    if (!/^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(name))
      throw new Error(
        `Images need colors like #1d2233, not ${name ?? 'undefined. Is a letter missing from a palette?'}`,
      );
    if (known.size > 4096) known.clear();
    read = { color: Buffer.from(name.slice(1, 7), 'hex'), alpha: parseInt(name.slice(7) || 'ff', 16) / 255 };
    known.set(name, read);
  }
  return read;
}

/** Just enough of a canvas to run drawing code without a browser, and save it as an image. Use it as a `Ctx`. */
export class PixelCanvas {
  fillStyle = '#000000';
  readonly width: number;
  readonly height: number;
  private pixels: Buffer;
  private view = { x: 0, y: 0, scaleX: 1, scaleY: 1 };
  private saved: [string, typeof this.view][] = [];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.pixels = Buffer.alloc(width * height * 3);
  }

  save() {
    this.saved.push([this.fillStyle, { ...this.view }]);
  }
  restore() {
    const last = this.saved.pop();
    if (last) [this.fillStyle, this.view] = last;
  }
  translate(x: number, y: number) {
    this.view.x += x * this.view.scaleX;
    this.view.y += y * this.view.scaleY;
  }
  scale(x: number, y: number) {
    this.view.scaleX *= x;
    this.view.scaleY *= y;
  }
  fillRect(x: number, y: number, w: number, h: number) {
    const { color, alpha } = readColor(this.fillStyle);
    const [x1, y1] = [Math.round(this.view.x + x * this.view.scaleX), Math.round(this.view.y + y * this.view.scaleY)];
    const [x2, y2] = [x1 + Math.round(w * this.view.scaleX), y1 + Math.round(h * this.view.scaleY)];
    // A negative scale flips the picture, so either side can come first.
    const from = Math.max(0, Math.min(x1, x2));
    const to = Math.min(this.width, Math.max(x1, x2));
    const bottom = Math.min(this.height, Math.max(y1, y2));
    if (to <= from) return;
    for (let row = Math.max(0, Math.min(y1, y2)); row < bottom; row++) {
      const [start, end] = [(row * this.width + from) * 3, (row * this.width + to) * 3];
      // Calling `fill` costs more than it saves on a few pixels.
      if (alpha === 1 && end - start > 48) this.pixels.fill(color, start, end);
      else if (alpha === 1) for (let i = start; i < end; i++) this.pixels[i] = color[(i - start) % 3];
      else
        for (let i = start; i < end; i++)
          this.pixels[i] = Math.round(color[(i - start) % 3] * alpha + this.pixels[i] * (1 - alpha));
    }
  }

  /** Copies part of another canvas onto this one, with each pixel `size` pixels wide. */
  draw(art: PixelCanvas, fromX: number, fromY: number, w: number, h: number, x: number, y: number, size: number) {
    for (let dy = 0; dy < h; dy++) {
      const start = ((fromY + dy) * art.width + fromX) * 3;
      const row = art.pixels.toString('hex', start, start + w * 3);
      const colorAt = (dx: number) => row.slice(dx * 6, dx * 6 + 6);
      // Neighbors of the same color are drawn as one rectangle.
      for (let from = 0, to = 0; from < w; from = to) {
        const color = colorAt(from);
        while (to < w && colorAt(to) === color) to++;
        this.fillStyle = `#${color}`;
        this.fillRect(x + from * size, y + dy * size, (to - from) * size, size);
      }
    }
  }

  /** The picture as a PNG file, with each pixel enlarged to `size` x `size`. */
  png(size = 1) {
    if (!Number.isInteger(size) || size < 1) throw new Error(`Enlarge by a whole number, not ${size}`);
    const chunk = (type: string, data: Buffer) => {
      const body = Buffer.concat([Buffer.from(type), data]);
      const length = Buffer.alloc(4);
      const checksum = Buffer.alloc(4);
      length.writeUInt32BE(data.length);
      checksum.writeUInt32BE(crc32(body));
      return Buffer.concat([length, body, checksum]);
    };
    const width = this.width * size;
    const height = this.height * size;
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(height, 4);
    header.set([8, 2], 8); // 8 bits per channel, RGB
    const rowLength = 1 + width * 3; // each row starts with a filter byte, left at 0
    const rows = Buffer.alloc(rowLength * height);
    for (let y = 0; y < this.height; y++) {
      const start = y * size * rowLength;
      for (let x = 0; x < width * 3; x++)
        rows[start + 1 + x] = this.pixels[(y * this.width + Math.floor(x / 3 / size)) * 3 + (x % 3)];
      for (let copy = 1; copy < size; copy++) rows.copy(rows, start + copy * rowLength, start, start + rowLength);
    }
    return Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(rows, { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ]);
  }
}
