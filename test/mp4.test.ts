import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aac, h264, mp4, opus, vp9, type Sample } from '../dist/mp4.js';

test('an MP4 says where every sample is, how long it lasts and when it is shown', () => {
  const colors = { primaries: 1, transfer: 1, matrix: 1, full: false };
  const sample = (mark: number, size: number, at: number, key = true, lasts = 1): Sample => ({
    data: new Uint8Array(size).fill(mark),
    key,
    at,
    lasts,
  });
  // 2.5 seconds at 4 a second, with two pictures stored out of order.
  const order = [0, 2, 1, 3, 4, 5, 6, 7, 8, 9];
  const pictures = order.map((at, i) => sample(i + 1, 5 + i, at, i % 8 === 0));
  const sounds = Array.from({ length: 26 }, (_, i) => sample(100 + i, 3, 0, true, 100));
  const file = Buffer.from(
    mp4([
      { timescale: 4, samples: pictures, entry: h264([64, 36], Uint8Array.of(1, 2, 3), colors), size: [64, 36] },
      { timescale: 1000, samples: sounds, entry: opus(48000, 1, 312), skip: 100 },
    ]),
  );
  type Box = { name: string; data: Buffer };
  const boxes = (data: Buffer): Box[] => {
    const found: Box[] = [];
    for (let at = 0; at < data.length; at += data.readUInt32BE(at)) {
      assert.ok(data.readUInt32BE(at) >= 8 && at + data.readUInt32BE(at) <= data.length, 'boxes fit inside each other');
      found.push({
        name: data.toString('latin1', at + 4, at + 8),
        data: data.subarray(at + 8, at + data.readUInt32BE(at)),
      });
    }
    return found;
  };
  const inside = (data: Buffer, ...path: string[]): Buffer =>
    path.reduce((from, name) => boxes(from).find((found) => found.name === name)!.data, data);
  assert.deepEqual(
    boxes(file).map(({ name }) => name),
    ['ftyp', 'moov', 'mdat'],
  );
  const tracks = boxes(inside(file, 'moov')).filter(({ name }) => name === 'trak');
  /** The numbers in a table, a few to a row. */
  const table = (track: number, name: string, columns: number, from = 4) => {
    const data = inside(tracks[track].data, 'mdia', 'minf', 'stbl', name);
    const all = Array.from({ length: data.readUInt32BE(from) * columns }, (_, i) => data.readInt32BE(from + 4 + i * 4));
    return Array.from({ length: all.length / columns }, (_, i) => all.slice(i * columns, (i + 1) * columns));
  };
  for (const [track, samples] of [pictures, sounds].entries()) {
    const sizes = table(track, 'stsz', 1, 8).flat();
    const perChunk = table(track, 'stsc', 3);
    let next = 0;
    for (const [i, [offset]] of table(track, 'stco', 1).entries()) {
      let at = offset;
      const [, many] = perChunk.findLast(([first]) => first <= i + 1)!;
      for (let n = 0; n < many; n++, next++) {
        assert.deepEqual([...file.subarray(at, at + sizes[next])], [...samples[next].data], `track ${track}: ${next}`);
        at += sizes[next];
      }
    }
    assert.equal(next, samples.length);
  }
  assert.deepEqual(table(0, 'stts', 2), [[10, 1]]);
  assert.deepEqual(table(0, 'ctts', 2), [
    [1, 0],
    [1, 1],
    [1, -1],
    [7, 0],
  ]);
  assert.deepEqual(table(0, 'stss', 1), [[1], [9]]);
  assert.equal(inside(tracks[1].data, 'edts', 'elst').readUInt32BE(12), 100, 'the start of the sound is left out');
  assert.equal(inside(file, 'moov', 'mvhd').readUInt32BE(16), 2500);

  // The other kinds of samples are whole boxes too.
  for (const entry of [vp9([64, 36], 'vp09.00.40.08', colors), aac(48000, 1, Uint8Array.of(17, 136))])
    assert.equal(boxes(Buffer.from(entry)).length, 1);
});
