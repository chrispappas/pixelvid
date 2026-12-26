// Writes PNG files of every kind, to test reading them. Not a test itself.
import { crc32, deflateSync } from 'node:zlib';

export type PngOptions = {
  /** 0 gray, 2 RGB, 3 palette, 4 gray with alpha, 6 RGB with alpha. */
  kind?: number;
  depth?: number;
  palette?: number[];
  clear?: number[];
  /** Which filter each row uses. */
  filter?: (y: number) => number;
  interlaced?: boolean;
};

/** A PNG of rows of numbers, a few for each pixel, depending on its kind. */
export function makePng(width: number, rows: number[][], options: PngOptions = {}) {
  const { kind = 6, depth = 8, palette, clear, filter = () => 0, interlaced = false } = options;
  const chunk = (type: string, data: Uint8Array) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const ends = Buffer.alloc(8);
    ends.writeUInt32BE(data.length, 0);
    ends.writeUInt32BE(crc32(body), 4);
    return Buffer.concat([ends.subarray(0, 4), body, ends.subarray(4)]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(rows.length, 4);
  header.set([depth, kind, 0, 0, Number(interlaced)], 8);
  const channels = [1, 0, 3, 1, 2, 0, 4][kind];
  const step = Math.max(1, (channels * depth) >> 3);
  const plain = rows.map((row) => {
    const bytes = new Uint8Array(Math.ceil((row.length * depth) / 8));
    row.forEach((value, i) => {
      if (depth === 16) bytes.set([value >> 8, value & 255], i * 2);
      else bytes[(i * depth) >> 3] |= value << (8 - depth - ((i * depth) & 7));
    });
    return bytes;
  });
  const packed = plain.map((row, y) => {
    const above = plain[y - 1] ?? new Uint8Array(row.length);
    const way = filter(y);
    const guess = (i: number) => {
      const [a, b, c] = [row[i - step] ?? 0, above[i], above[i - step] ?? 0];
      const nearest = [a, b, c].sort((p, q) => Math.abs(a + b - c - p) - Math.abs(a + b - c - q))[0];
      return [0, a, b, (a + b) >> 1, nearest][way];
    };
    return Uint8Array.from([way, ...row.map((value, i) => value - guess(i))]);
  });
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    ...(palette ? [chunk('PLTE', Uint8Array.from(palette))] : []),
    ...(clear ? [chunk('tRNS', Uint8Array.from(clear))] : []),
    chunk('IDAT', deflateSync(Buffer.concat(packed))),
    chunk('IEND', new Uint8Array()),
  ]);
}
