// Makes every sound from scratch, so there are no audio files to download or license.

export type Tone = {
  freq: number;
  /** Slides to this pitch by the end. */
  to?: number;
  seconds: number;
  volume?: number;
  wave?: OscillatorType;
  /** Seconds to fade in. */
  attack?: number;
  /** Wobbles the pitch: how many times a second, and by how many Hz. */
  wobble?: [rate: number, depth: number];
  /** Muffles everything above this pitch. */
  muffle?: number;
};
export type Hiss = {
  /** The pitch the hiss is centred on, sliding to `to`. */
  freq: number;
  to?: number;
  seconds: number;
  volume?: number;
  attack?: number;
  /** How narrow the hiss is. 1 is airy, 8 and up sounds wet. */
  focus?: number;
  /** Chops it up this many times a second, for gurgles and raspberries. */
  flutter?: number;
};

/** Two seconds of noise for each audio context. Making it takes long enough to notice when someone drags the slider. */
const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseFor(ctx: BaseAudioContext) {
  let buffer = noises.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noises.set(ctx, buffer);
  }
  return buffer;
}

/** One sound, starting at `when` on the audio clock. */
export type Sound = (synth: Synth, when: number) => void;

export class Synth {
  private ctx: BaseAudioContext;
  private out: AudioNode;
  private static: AudioBuffer;
  /** Multiplies every pitch, and every volume. Set for each sound before it's made. */
  pitch = 1;
  volume = 1;

  constructor(ctx: BaseAudioContext, out: AudioNode) {
    this.ctx = ctx;
    this.out = out;
    this.static = noiseFor(ctx);
  }

  private envelope(when: number, seconds: number, volume: number, attack: number) {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, volume * this.volume),
      when + Math.min(attack, seconds / 2),
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, when + seconds);
    gain.connect(this.out);
    return gain;
  }

  private wave(type: OscillatorType, freq: number, depth: number, when: number, seconds: number) {
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.value = freq;
    gain.gain.value = depth;
    oscillator.connect(gain);
    oscillator.start(when);
    oscillator.stop(when + seconds);
    return gain;
  }

  tone(
    when: number,
    { freq, to = freq, seconds, volume = 0.3, wave = 'square', attack = 0.005, wobble, muffle }: Tone,
  ) {
    const oscillator = this.ctx.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(freq * this.pitch, when);
    oscillator.frequency.exponentialRampToValueAtTime(to * this.pitch, when + seconds);
    if (wobble) this.wave('sine', wobble[0], wobble[1] * this.pitch, when, seconds).connect(oscillator.frequency);
    let end: AudioNode = oscillator;
    if (muffle) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = muffle * this.pitch;
      filter.Q.value = 4;
      end = end.connect(filter);
    }
    end.connect(this.envelope(when, seconds, volume, attack));
    oscillator.start(when);
    oscillator.stop(when + seconds);
  }

  hiss(when: number, { freq, to = freq, seconds, volume = 0.3, attack = 0.005, focus = 1, flutter }: Hiss) {
    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    source.buffer = this.static;
    source.loop = true;
    filter.type = 'bandpass';
    filter.Q.value = focus;
    filter.frequency.setValueAtTime(freq * this.pitch, when);
    filter.frequency.exponentialRampToValueAtTime(to * this.pitch, when + seconds);
    let end: AudioNode = source.connect(filter);
    if (flutter) {
      const chop = this.ctx.createGain();
      chop.gain.value = 0.5;
      this.wave('square', flutter, 0.5, when, seconds).connect(chop.gain);
      end = end.connect(chop);
    }
    // A narrow hiss lets less through, so make up for it.
    end.connect(this.envelope(when, seconds, volume * Math.sqrt(focus) * 1.5, attack));
    source.start(when, (when * 7.3) % 1.5);
    source.stop(when + seconds);
  }
}
