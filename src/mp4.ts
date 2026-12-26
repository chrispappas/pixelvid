// Puts encoded pictures and sound into an MP4 file. Only what a short video needs, all of it kept in memory.

export type Sample = {
  data: Uint8Array;
  /** Whether a player can start from this one. */
  key: boolean;
  /** When it's shown, in the track's own units of time. */
  at: number;
  /** How long it lasts, in the same units. */
  lasts: number;
};
export type Track = {
  /** How many units of time are in a second. */
  timescale: number;
  samples: Sample[];
  /** The box that says how to decode the samples, from one of the functions below. */
  entry: Uint8Array;
  /** The size of the picture. A track without one is sound. */
  size?: [width: number, height: number];
  /** Units of time to leave out at the start, which some sound encoders put there. */
  skip?: number;
};

type Part = Uint8Array | number[] | string;

/** Numbers as bytes, the biggest part first. */
const u8 = (...numbers: number[]) => numbers;
const u16 = (...numbers: number[]) => numbers.flatMap((n) => [(n >> 8) & 255, n & 255]);
const u32 = (...numbers: number[]) =>
  numbers.flatMap((n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);

function join(parts: Part[]) {
  const all = parts.map((part) =>
    typeof part === 'string' ? Uint8Array.from(part, (letter) => letter.charCodeAt(0)) : part,
  );
  const joined = new Uint8Array(all.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const part of all) {
    joined.set(part, at);
    at += part.length;
  }
  return joined;
}
/** Everything in an MP4 is a box: its length, a name of 4 letters, then what's in it. */
function box(name: string, ...parts: Part[]) {
  const inside = join(parts);
  return join([u32(inside.length + 8), name, inside]);
}
/** A box that starts with a version and some flags. */
const full = (name: string, version: number, flags: number, ...parts: Part[]) =>
  box(name, u32((version << 24) | flags), ...parts);

/** No turning, no stretching. */
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

/** The start of every video entry, up to the box with the decoder's settings. */
const picture = (name: string, [width, height]: [number, number], ...parts: Part[]) =>
  box(
    name,
    ...[u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(width, height), u32(0x480000, 0x480000, 0), u16(1)],
    ...[new Uint8Array(32), u16(24, 0xffff)],
    ...parts,
  );
const audio = (name: string, rate: number, channels: number, ...parts: Part[]) =>
  box(name, u32(0), u16(0, 1), u32(0, 0), u16(channels, 16), u32(0), u16(rate, 0), ...parts);

export type Colors = { primaries: number; transfer: number; matrix: number; full: boolean };
const colr = ({ primaries, transfer, matrix, full }: Colors) =>
  box('colr', 'nclx', u16(primaries, transfer, matrix), u8(full ? 128 : 0));

export const h264 = (size: [number, number], settings: Uint8Array, colors: Colors) =>
  picture('avc1', size, box('avcC', settings), colr(colors));
/** `codec` is its full name, such as `vp09.00.40.08`. */
export function vp9(size: [number, number], codec: string, colors: Colors) {
  const [profile, level, depth] = codec.split('.').slice(1).map(Number);
  const { primaries, transfer, matrix } = colors;
  const settings = u8(profile, level, (depth << 4) | (1 << 1) | Number(colors.full), primaries, transfer, matrix, 0, 0);
  return picture('vp09', size, full('vpcC', 1, 0, settings), colr(colors));
}
export function aac(rate: number, channels: number, settings: Uint8Array) {
  const tag = (name: number, ...parts: Part[]) => {
    const inside = join(parts);
    return join([u8(name, inside.length), inside]);
  };
  const decoder = tag(4, u8(0x40, 0x15, 0, 0, 0), u32(0, 0), tag(5, settings));
  return audio('mp4a', rate, channels, full('esds', 0, 0, tag(3, u16(0), u8(0), decoder, tag(6, u8(2)))));
}
export const opus = (rate: number, channels: number, skip: number) =>
  audio('Opus', rate, channels, box('dOps', u8(0, channels), u16(skip), u32(rate), u16(0), u8(0)));

/** Neighbors with the same value, as how many there are and the value. */
function runs(values: number[]) {
  const found: [count: number, value: number][] = [];
  for (const value of values) {
    const last = found[found.length - 1];
    if (last && last[1] === value) last[0]++;
    else found.push([1, value]);
  }
  return found;
}
/** A list with its length in front. */
const table = (rows: number[][]) => [u32(rows.length), Uint8Array.from(rows.flatMap((row) => u32(...row)))];

/** A second or so of samples from one track, which sit together in the file. */
type Chunk = { samples: Sample[]; starts: number; track: number; at: number };

function chunksOf({ samples, timescale }: Track, track: number) {
  const chunks: Chunk[] = [];
  let time = 0;
  for (const sample of samples) {
    const last = chunks[chunks.length - 1];
    if (last && time / timescale < last.starts + 1) last.samples.push(sample);
    else chunks.push({ samples: [sample], starts: time / timescale, track, at: 0 });
    time += sample.lasts;
  }
  return chunks;
}

const MOVIE = 1000;

function trackBox(track: Track, number: number, chunks: Chunk[]) {
  const { timescale, samples, entry, size, skip = 0 } = track;
  const length = samples.reduce((sum, { lasts }) => sum + lasts, 0);
  const shown = Math.round(((length - skip) / timescale) * MOVIE);
  // Some encoders store pictures out of order. These say how far each is from its turn.
  let turn = 0;
  const late = samples.map(({ at, lasts }) => {
    const by = at - turn;
    turn += lasts;
    return by;
  });
  const keys = samples.flatMap(({ key }, i) => (key ? [[i + 1]] : []));
  const perChunk = runs(chunks.map(({ samples }) => samples.length));
  let first = 1;
  const stsc = perChunk.map(([count, many]) => {
    const row = [first, many, 1];
    first += count;
    return row;
  });
  const stbl = box(
    'stbl',
    full('stsd', 0, 0, u32(1), entry),
    full('stts', 0, 0, ...table(runs(samples.map(({ lasts }) => lasts)))),
    ...(size && late.some(Boolean) ? [full('ctts', 1, 0, ...table(runs(late)))] : []),
    ...(size ? [full('stss', 0, 0, ...table(keys))] : []),
    full('stsc', 0, 0, ...table(stsc)),
    full('stsz', 0, 0, u32(0), ...table(samples.map(({ data }) => [data.length]))),
    full('stco', 0, 0, ...table(chunks.map(({ at }) => [at]))),
  );
  const [width, height] = size ?? [0, 0];
  const placed = [u32(0, 0), u16(0, 0, size ? 0 : 0x100, 0), MATRIX, u32(width * 65536, height * 65536)];
  return box(
    'trak',
    full('tkhd', 0, 3, u32(0, 0, number, 0, shown), ...placed),
    ...(skip ? [box('edts', full('elst', 0, 0, u32(1, shown, skip, 0x10000)))] : []),
    box(
      'mdia',
      full('mdhd', 0, 0, u32(0, 0, timescale, length), u16(0x55c4, 0)), // no language
      full('hdlr', 0, 0, u32(0), size ? 'vide' : 'soun', u32(0, 0, 0), 'pixelvid\0'),
      box(
        'minf',
        size ? full('vmhd', 0, 1, u32(0, 0)) : full('smhd', 0, 0, u32(0)),
        box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
        stbl,
      ),
    ),
  );
}

/** The whole file, with the index first, so that it starts playing before all of it has arrived. */
export function mp4(tracks: Track[]) {
  const byTrack = tracks.map(chunksOf);
  // Sound and pictures from the same second sit side by side.
  const chunks = byTrack.flat().sort((a, b) => a.starts - b.starts || a.track - b.track);
  const seconds = tracks.map(({ samples, timescale, skip = 0 }) => {
    const length = samples.reduce((sum, { lasts }) => sum + lasts, 0);
    return (length - skip) / timescale;
  });
  const type = box('ftyp', 'isom', u32(512), 'isomiso2mp41');
  const index = () =>
    box(
      'moov',
      full(
        'mvhd',
        ...([0, 0] as const),
        u32(0, 0, MOVIE, Math.round(Math.max(...seconds) * MOVIE), 0x10000),
        ...[u16(0x100, 0), u32(0, 0), MATRIX, new Uint8Array(24), u32(tracks.length + 1)],
      ),
      ...tracks.map((track, i) => trackBox(track, i + 1, byTrack[i])),
    );
  // Where the chunks are doesn't change how long the index is, so measure it, then write it again.
  let at = type.length + index().length + 8;
  for (const chunk of chunks) {
    chunk.at = at;
    for (const { data } of chunk.samples) at += data.length;
  }
  const media = chunks.flatMap(({ samples }) => samples.map(({ data }) => data));
  return join([type, index(), box('mdat', ...media)]);
}
