/// <reference types="node" />
// Turns PNG files into sprites, while building or in Node. Pages only ever get the rows of letters.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

/** A picture as `sprite` takes it: `sprite(ctx, ship.art, ship.colors, x, y)`. */
export type SpriteArt = {
  /** The size of one frame. */
  width: number;
  height: number;
  /** The first frame, or the whole picture if it isn't cut into frames. */
  art: string[];
  /** Every frame, left to right and then top to bottom. */
  frames: string[][];
  colors: Record<string, string>;
};

export type SpriteFileOptions = {
  /** Cuts a sheet into frames this many pixels across and down. */
  frame?: [width: number, height: number];
};

/** The biggest side a picture can have. Far more than fits on a screen of pixel art, and small enough to unpack. */
const MAX_SIDE = 4096;
const SIGNATURE = '89504e470d0a1a0a';
/** How many numbers make up a pixel, for each kind of PNG: gray, RGB, palette, gray with alpha, RGB with alpha. */
const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

/** Unpacks a PNG into 4 bytes a pixel: red, green, blue and alpha. */
export function readPng(file: Uint8Array) {
  const bytes = Buffer.from(file.buffer, file.byteOffset, file.byteLength);
  if (bytes.toString('hex', 0, 8) !== SIGNATURE) throw new Error('Not a PNG file');
  let header: Buffer | undefined;
  let palette: Buffer = Buffer.alloc(0);
  let clear: Buffer = Buffer.alloc(0);
  const packed: Buffer[] = [];
  for (let at = 8; at + 8 <= bytes.length;) {
    const length = bytes.readUInt32BE(at);
    const type = bytes.toString('latin1', at + 4, at + 8);
    const data = bytes.subarray(at + 8, at + 8 + length);
    if (data.length < length) throw new Error('The PNG file is cut short');
    if (type === 'IHDR') header = data;
    else if (type === 'PLTE') palette = data;
    else if (type === 'tRNS') clear = data;
    else if (type === 'IDAT') packed.push(data);
    else if (type === 'IEND') break;
    at += length + 12;
  }
  if (!header || header.length < 13 || !packed.length) throw new Error('The PNG file has no picture in it');
  const [width, height] = [header.readUInt32BE(0), header.readUInt32BE(4)];
  const [depth, kind, interlaced] = [header[8], header[9], header[12]];
  if (!width || !height || width > MAX_SIDE || height > MAX_SIDE)
    throw new Error(`The PNG is ${width}x${height}, but the most is ${MAX_SIDE}x${MAX_SIDE}`);
  const channels = CHANNELS[kind];
  if (!channels || ![1, 2, 4, 8, 16].includes(depth)) throw new Error('The PNG has a kind of color that is not known');
  if (interlaced) throw new Error('The PNG is interlaced. Save it again without that');

  const rowLength = Math.ceil((width * channels * depth) / 8);
  const size = (rowLength + 1) * height;
  // Stops a small file that unpacks into a huge one.
  const rows = inflateSync(Buffer.concat(packed), { maxOutputLength: size + 1024 });
  if (rows.length < size) throw new Error('The PNG file is cut short');
  unfilter(rows, rowLength, height, Math.max(1, (channels * depth) >> 3));

  const pixels = new Uint8Array(width * height * 4);
  const most = 2 ** depth - 1;
  for (let y = 0; y < height; y++) {
    const start = y * (rowLength + 1) + 1;
    /** The number at place `i` in this row, as it is in the file. */
    const read = (i: number) => {
      if (depth === 8) return rows[start + i];
      if (depth === 16) return rows.readUInt16BE(start + i * 2);
      const bit = i * depth;
      return (rows[start + (bit >> 3)] >> (8 - depth - (bit & 7))) & most;
    };
    const byte = (value: number) => Math.round((value / most) * 255);
    for (let x = 0; x < width; x++) {
      const raw = Array.from({ length: channels }, (_, c) => read(x * channels + c));
      let color: number[];
      if (kind === 3) {
        if (raw[0] * 3 + 2 >= palette.length) throw new Error('The PNG uses a color that is not in its palette');
        color = [...palette.subarray(raw[0] * 3, raw[0] * 3 + 3), clear[raw[0]] ?? 255];
      } else {
        const gray = kind === 0 || kind === 4;
        const rgb = gray ? [raw[0], raw[0], raw[0]] : raw.slice(0, 3);
        // Without alpha of its own, one color can be marked as see-through.
        const marked =
          clear.length >= channels * 2 && channels % 2 === 1 && raw.every((v, c) => v === clear.readUInt16BE(c * 2));
        const alpha = channels % 2 === 0 ? byte(raw[channels - 1]) : marked ? 0 : 255;
        color = [...rgb.map(byte), alpha];
      }
      pixels.set(color, (y * width + x) * 4);
    }
  }
  return { width, height, pixels };
}

/** Puts back the bytes that were stored as differences from the ones to the left and above. */
function unfilter(rows: Buffer, rowLength: number, height: number, step: number) {
  for (let y = 0; y < height; y++) {
    const start = y * (rowLength + 1) + 1;
    const filter = rows[start - 1];
    if (filter > 4) throw new Error('The PNG file is damaged');
    for (let i = 0; i < rowLength; i++) {
      const left = i >= step ? rows[start + i - step] : 0;
      const up = y ? rows[start + i - rowLength - 1] : 0;
      const corner = y && i >= step ? rows[start + i - rowLength - 1 - step] : 0;
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        const [a, b, c] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      rows[start + i] += guess;
    }
  }
}

/** The letter for each color: anything that's easy to see and doesn't need escaping, then the rest of Unicode. */
function letterFor(i: number) {
  const easy = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,-/:;<=>?@[]^_{|}~';
  if (i < easy.length) return easy[i];
  // From here to the surrogates, every number is one letter long.
  const code = 0xa1 + i - easy.length;
  if (code >= 0xd800) throw new Error('The picture has too many colors for a sprite. Reduce them first');
  return String.fromCharCode(code);
}

/** Turns a PNG into a sprite. Pixels that can't be seen at all are ".", and see-through ones are `#rrggbbaa`. */
export function spriteFromPng(file: Uint8Array, { frame }: SpriteFileOptions = {}): SpriteArt {
  const picture = readPng(file);
  const [width, height] = frame ?? [picture.width, picture.height];
  if (![width, height].every((n) => Number.isInteger(n) && n > 0)) throw new Error(`Not a frame size: ${frame}`);
  if (picture.width % width || picture.height % height)
    throw new Error(`Frames of ${width}x${height} don't fit evenly in a picture of ${picture.width}x${picture.height}`);
  const letters = new Map<string, string>();
  const rows = Array.from({ length: picture.height }, (_, y) => {
    let row = '';
    for (let x = 0; x < picture.width; x++) {
      const at = (y * picture.width + x) * 4;
      const alpha = picture.pixels[at + 3];
      if (!alpha) {
        row += '.';
        continue;
      }
      const hex = Buffer.from(picture.pixels.subarray(at, at + (alpha === 255 ? 3 : 4))).toString('hex');
      let letter = letters.get(hex);
      if (!letter) letters.set(hex, (letter = letterFor(letters.size)));
      row += letter;
    }
    return row;
  });
  const frames: string[][] = [];
  for (let y = 0; y < picture.height; y += height)
    for (let x = 0; x < picture.width; x += width)
      frames.push(rows.slice(y, y + height).map((row) => row.slice(x, x + width)));
  // The last row of a sheet often has room left over.
  while (frames.length > 1 && frames[frames.length - 1].every((row) => /^\.*$/.test(row))) frames.pop();
  const colors = Object.fromEntries([...letters].map(([hex, letter]) => [letter, `#${hex}`]));
  return { width, height, art: frames[0], frames, colors };
}

/** The file and options in an import such as `./walk.png?frame=16x16&sprite`, or undefined if it isn't one. */
function readRequest(id: string) {
  const [file, query = ''] = id.split('?');
  const options = new URLSearchParams(query);
  if (!options.has('sprite')) return;
  const size = options.get('frame');
  const [, w, h] = /^(\d+)x(\d+)$/.exec(size ?? '') ?? [];
  if (size !== null && !w) throw new Error(`Write the frame size like 16x16, not ${size}`);
  return { file, options: { frame: w ? [Number(w), Number(h)] : undefined } as SpriteFileOptions };
}

/** Whether an import asks for a sprite. */
export const isSprite = (id: string) => /\?(.*&)?sprite(&|=|$)/.test(id);

/** The JavaScript module for an import of a sprite, by its path or its `file:` address. */
export function spriteModule(id: string) {
  const request = readRequest(id);
  if (!request) throw new Error(`Not a sprite: ${id}`);
  const file = request.file.startsWith('file:') ? fileURLToPath(request.file) : request.file;
  let sprite: SpriteArt;
  try {
    sprite = spriteFromPng(readFileSync(file), request.options);
  } catch (error) {
    throw new Error(`${file}: ${(error as Error).message}`, { cause: error });
  }
  const { width, height, frames, colors } = sprite;
  const code = `const frames = ${JSON.stringify(frames)};
export default { width: ${width}, height: ${height}, art: frames[0], frames, colors: ${JSON.stringify(colors)} };
`;
  return { file, code, colors: Object.keys(colors).length };
}
