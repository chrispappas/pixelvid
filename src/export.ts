// Saves an animation as an MP4 file, in the browser. It goes as fast as the computer can, not at the video's own speed.
import type { Animation } from './animation.ts';
import { aac, h264, mp4, opus, vp9, type Colors, type Sample, type Track } from './mp4.ts';
import { Painter } from './painter.ts';
import { hasSound, textAt } from './playback.ts';
import { renderSoundtrack } from './soundtrack.ts';

export type ExportOptions = {
  /**
   * How wide each pixel of the art is in the video. A whole number. The biggest even one that fits in 1920x1080 if left
   * out: video keeps color at half the size, so odd ones blur the edges between colors a little.
   */
  scale?: number;
  /** Pictures a second. 30 if left out. */
  fps?: number;
  /** The CSS name of the font for captions and labels. The page's `--pixelvid-font` if left out. */
  font?: string;
  /** False leaves the sound out. */
  sound?: boolean;
  /** Bits a second for the picture. */
  bitrate?: number;
  /** Called with how much is done, from 0 to 1. */
  onProgress?: (done: number) => void;
  /** Stops it, from an `AbortController`. */
  signal?: AbortSignal;
};

const RATE = 48000;
/** From the best to the ones that work in the most browsers. MP4 can hold all of them. */
const VIDEO_CODECS = ['avc1.640028', 'avc1.640033', 'avc1.4d0028', 'avc1.42e028', 'vp09.00.40.08', 'vp09.00.51.08'];
const AUDIO_CODECS = ['mp4a.40.2', 'opus'];

/** The first of `configs` that this browser can encode. */
async function supported<T>(encoder: { isConfigSupported(config: T): Promise<{ supported?: boolean }> }, configs: T[]) {
  for (const config of configs) {
    // Some browsers throw for a name they don't know.
    const answer = await encoder.isConfigSupported(config).catch(() => undefined);
    if (answer?.supported) return config;
  }
}

/** Waits until an encoder has caught up, so that a long video doesn't fill the memory. */
async function caughtUp(encoder: VideoEncoder | AudioEncoder) {
  while (encoder.state === 'configured' && encoder.encodeQueueSize > 8)
    await new Promise((done) => setTimeout(done, 1));
}

/** What MP4 calls each kind of color, for the ones an encoder can give back. */
function colorsOf(space?: VideoColorSpaceInit): Colors {
  const PRIMARIES: Record<string, number> = { bt709: 1, bt470bg: 5, smpte170m: 6 };
  const TRANSFER: Record<string, number> = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 };
  const MATRIX: Record<string, number> = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 };
  return {
    primaries: PRIMARIES[space?.primaries ?? ''] ?? 1,
    transfer: TRANSFER[space?.transfer ?? ''] ?? 1,
    matrix: MATRIX[space?.matrix ?? ''] ?? 1,
    full: space?.fullRange ?? false,
  };
}

const bytesOf = (source: AllowSharedBufferSource) =>
  ArrayBuffer.isView(source)
    ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength)
    : new Uint8Array(source);

/** Draws whole frames at full size: the art enlarged with hard edges, and the text the player would put on top. */
function screen(animation: Animation, scale: number, font: string) {
  const { width, height } = animation;
  const art = new OffscreenCanvas(width, height);
  const painter = new Painter(art, animation);
  const canvas = new OffscreenCanvas(width * scale, height * scale);
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const draw = (time: number) => {
    painter.draw(time);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = animation.ink;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(art, 0, 0);
    const { lines, labels, opacity } = textAt(animation, time);
    ctx.globalAlpha = opacity;
    const write = (text: string, x: number, y: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    };
    ctx.font = `9px ${font}`;
    ctx.textAlign = 'left';
    // Where the line would start if it were all there, so the letters don't move as it's typed out.
    for (const { x, y, shown, hidden } of lines)
      write(shown, x - ctx.measureText(shown + hidden).width / 2, y, animation.captionColor);
    ctx.textAlign = 'center';
    for (const { text, x, y, size, color, shadow, offset } of labels) {
      ctx.font = `${size}px ${font}`;
      write(text, x + offset, y + offset, shadow);
      write(text, x, y, color);
    }
  };
  return { canvas, draw };
}

/** Encodes the pictures. `progress` is called after each. */
async function encodePictures(
  animation: Animation,
  {
    scale,
    fps,
    font,
    bitrate,
    signal,
  }: Required<Pick<ExportOptions, 'scale' | 'fps' | 'font' | 'bitrate'>> & ExportOptions,
  progress: (done: number) => void,
): Promise<Track> {
  const { canvas, draw } = screen(animation, scale, font);
  const size: [number, number] = [canvas.width, canvas.height];
  const base = { width: size[0], height: size[1], bitrate, framerate: fps };
  const config = await supported(
    VideoEncoder,
    VIDEO_CODECS.map((codec): VideoEncoderConfig => ({
      ...base,
      codec,
      ...(codec.startsWith('avc1') ? { avc: { format: 'avc' } } : {}),
    })),
  );
  if (!config) throw new Error(`This browser can't make a video of ${size.join('x')}`);

  const samples: Sample[] = [];
  let entry: Uint8Array | undefined;
  let failed: unknown;
  const encoder = new VideoEncoder({
    output(chunk, metadata) {
      const decoder = metadata?.decoderConfig;
      if (decoder && !entry) {
        const colors = colorsOf(decoder.colorSpace);
        entry = config.codec.startsWith('avc1')
          ? h264(size, bytesOf(decoder.description!), colors)
          : vp9(size, config.codec, colors);
      }
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({ data, key: chunk.type === 'key', at: Math.round((chunk.timestamp / 1e6) * fps), lasts: 1 });
    },
    error: (error) => (failed = error),
  });
  try {
    encoder.configure(config);
    const count = Math.max(1, Math.round(animation.duration * fps));
    for (let i = 0; i < count; i++) {
      signal?.throwIfAborted();
      if (failed) throw failed;
      draw(i / fps);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
      // One to start from every 2 seconds, for skipping around.
      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();
      await caughtUp(encoder);
      progress((i + 1) / count);
    }
    await encoder.flush();
    if (failed) throw failed;
  } catch (error) {
    // When an encoder breaks, its own error says more than the one from using it afterward.
    throw signal?.aborted ? error : (failed ?? error);
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
  return { timescale: fps, samples, entry: entry!, size };
}

async function encodeSound(animation: Animation, signal?: AbortSignal): Promise<Track> {
  const samples: Sample[] = [];
  const config = await supported(
    AudioEncoder,
    AUDIO_CODECS.map((codec): AudioEncoderConfig => ({
      codec,
      sampleRate: RATE,
      numberOfChannels: 1,
      bitrate: 128000,
    })),
  );
  if (!config) throw new Error("This browser can't save sound. Pass `sound: false` for a silent video");
  const { length, ...wave } = await renderSoundtrack(animation, RATE).then((buffer) => ({
    length: buffer.length,
    data: buffer.getChannelData(0),
  }));
  let entry: Uint8Array | undefined;
  let skip = 0;
  let failed: unknown;
  const encoder = new AudioEncoder({
    output(chunk, metadata) {
      const settings = metadata?.decoderConfig?.description;
      if (metadata?.decoderConfig && !entry) {
        if (config.codec === 'opus') {
          // The start of the settings is the same as in an Ogg file, which says how much silence comes first.
          const head = settings && bytesOf(settings);
          skip = head && head.length >= 12 ? head[10] | (head[11] << 8) : 312;
          entry = opus(RATE, 1, skip);
        } else entry = aac(RATE, 1, bytesOf(settings!));
      }
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      const lasts = config.codec === 'opus' ? Math.round(((chunk.duration ?? 20000) / 1e6) * RATE) : 1024;
      samples.push({ data, key: true, at: 0, lasts });
    },
    error: (error) => (failed = error),
  });
  try {
    encoder.configure(config);
    const step = RATE / 10;
    for (let at = 0; at < length; at += step) {
      signal?.throwIfAborted();
      if (failed) throw failed;
      const data = wave.data.slice(at, at + step);
      const timestamp = Math.round((at / RATE) * 1e6);
      const part = new AudioData({
        ...{ format: 'f32-planar', sampleRate: RATE, numberOfChannels: 1, numberOfFrames: data.length },
        ...{ timestamp, data },
      });
      encoder.encode(part);
      part.close();
      await caughtUp(encoder);
    }
    await encoder.flush();
    if (failed) throw failed;
  } catch (error) {
    throw signal?.aborted ? error : (failed ?? error);
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
  return { timescale: RATE, samples, entry: entry!, skip };
}

/**
 * Makes an MP4 of the whole animation, with its captions, labels and sound. Only in browsers, on a page with HTTPS or
 * on localhost. Save what it gives back with a link: `link.href = URL.createObjectURL(blob)`.
 */
export async function exportVideo(animation: Animation, options: ExportOptions = {}): Promise<Blob> {
  const { width, height, duration } = animation;
  const { fps = 30, sound = true, onProgress, signal } = options;
  signal?.throwIfAborted();
  if (typeof VideoEncoder === 'undefined' || typeof OffscreenCanvas === 'undefined')
    throw new Error("This browser can't make videos, or the page isn't on HTTPS or localhost");
  if (!Number.isInteger(fps) || fps < 1) throw new Error(`Pictures a second must be a whole number, not ${fps}`);
  const fits = Math.min(1920 / width, 1080 / height);
  const scale = options.scale ?? Math.max(2, Math.floor(fits / 2) * 2);
  if (!Number.isInteger(scale) || scale < 1) throw new Error(`Enlarge by a whole number, not ${scale}`);
  if ((width * scale) % 2 || (height * scale) % 2)
    throw new Error(`A video's sides must be even, not ${width * scale}x${height * scale}. Use an even scale`);
  const page = getComputedStyle(document.documentElement).getPropertyValue('--pixelvid-font').trim();
  const font = options.font ?? (page || 'ui-monospace, monospace');
  // A web font isn't downloaded until something uses it.
  await document.fonts.load(`9px ${font}`).catch(() => {});
  const bitrate = options.bitrate ?? Math.round(width * scale * height * scale * fps * 0.12);

  const tracks = [
    await encodePictures(animation, { ...options, scale, fps, font, bitrate }, (done) => onProgress?.(done * 0.95)),
  ];
  if (sound && duration > 0 && hasSound(animation)) tracks.push(await encodeSound(animation, signal));
  const file = mp4(tracks);
  onProgress?.(1);
  return new Blob([file], { type: 'video/mp4' });
}
