// Plays an animation's music and sound effects in time with the picture.
import type { Animation, Cue } from './animation.ts';
import { Synth, type Sound } from './synth.ts';

const MUSIC_VOLUME = 0.3;
/** How far ahead sounds are handed to the audio clock, so they're on time even when drawing is slow. */
const AHEAD = 0.15;

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function pitchOf(note: string) {
  const [, name, octave] = /^([A-G]#?)(\d)$/.exec(note) ?? [];
  if (!name) throw new Error(`Not a note: ${note}`);
  return 440 * 2 ** ((NOTES.indexOf(name) - 9) / 12 + Number(octave) - 4);
}

const drums: Record<string, Sound> = {
  k: (s, when) => s.tone(when, { freq: 150, to: 45, seconds: 0.13, wave: 'sine', volume: 0.8 }),
  s: (s, when) => s.hiss(when, { freq: 1900, seconds: 0.1, volume: 0.35 }),
  h: (s, when) => s.hiss(when, { freq: 7500, seconds: 0.03, volume: 0.25 }),
};

export type SoundEvent = { at: number; music: boolean; sound: Sound; pitch?: number; volume?: number };

/** Every sound in the animation, in order. */
export function soundEvents({ scenes, duration, music }: Animation): SoundEvent[] {
  const events: SoundEvent[] = [];
  let start = 0;
  for (const scene of scenes) {
    for (const cue of scene.sounds ?? []) events.push({ ...cue, at: start + cue.at, music: false });
    start += scene.seconds;
  }
  if (music) {
    const step = 30 / music.bpm;
    const steps = Math.floor(duration / step);
    const part = (notes: string, play: (note: string, seconds: number) => Sound) => {
      const tokens = notes.trim().split(/\s+/);
      for (let i = 0; i < steps; i++) {
        const note = tokens[i % tokens.length];
        if (note === '.' || note === '-') continue;
        let held = 1;
        while (tokens[(i + held) % tokens.length] === '-') held++;
        events.push({ at: i * step, music: true, sound: play(note, held * step) });
      }
    };
    part(music.lead, (note, seconds) => {
      const freq = pitchOf(note);
      return (s, when) => s.tone(when, { freq, seconds: seconds * 0.9, volume: 0.22, wave: music.wave });
    });
    part(music.bass, (note, seconds) => {
      const freq = pitchOf(note);
      return (s, when) => s.tone(when, { freq, seconds: seconds * 0.95, volume: 0.6, wave: 'triangle' });
    });
    part(music.drums, (drum) => {
      if (!drums[drum]) throw new Error(`Not a drum: ${drum}`);
      return drums[drum];
    });
  }
  return events.sort((a, b) => a.at - b.at);
}

/** Connects a synth each for the effects and the music, and keeps the two together from getting too loud. */
function desk(ctx: BaseAudioContext) {
  const out = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.ratio.value = 12;
  out.connect(limiter).connect(ctx.destination);
  const quiet = ctx.createGain();
  quiet.gain.value = MUSIC_VOLUME;
  quiet.connect(out);
  const synths = { effects: new Synth(ctx, out), music: new Synth(ctx, quiet) };
  const play = ({ music, sound, pitch = 1, volume = 1 }: SoundEvent, when: number) => {
    const synth = music ? synths.music : synths.effects;
    synth.pitch = pitch;
    synth.volume = volume;
    sound(synth, when);
  };
  return { out, play };
}

export class Soundtrack {
  private ctx: AudioContext;
  private events: SoundEvent[];
  private desk?: ReturnType<typeof desk>;
  /** The audio clock's time when the animation was at 0 seconds. */
  private zero = 0;
  private next = 0;

  constructor(ctx: AudioContext, animation: Animation) {
    this.ctx = ctx;
    this.events = soundEvents(animation);
  }

  /** Call often while playing, with where the animation is now. */
  play(time: number) {
    const now = this.ctx.currentTime;
    if (this.ctx.state !== 'running') return;
    // Start over after a pause or a jump, or if the sound and picture have drifted apart.
    if (!this.desk || Math.abs(now - this.zero - time) > 0.08) {
      this.stop();
      this.desk = desk(this.ctx);
      this.zero = now - time;
      this.next = this.events.findIndex(({ at }) => at >= time);
      if (this.next < 0) this.next = this.events.length;
    }
    for (; this.next < this.events.length && this.events[this.next].at < time + AHEAD; this.next++) {
      this.desk.play(this.events[this.next], Math.max(now, this.zero + this.events[this.next].at));
    }
  }

  /** Silences everything. */
  stop() {
    if (!this.desk) return;
    const { out } = this.desk;
    out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015);
    setTimeout(() => out.disconnect(), 150);
    this.desk = undefined;
  }
}

/** The whole soundtrack at once, for checking it without listening. */
export function renderSoundtrack(animation: Animation, sampleRate = 44100) {
  const ctx = new OfflineAudioContext(1, Math.ceil(animation.duration * sampleRate), sampleRate);
  const { play } = desk(ctx);
  for (const event of soundEvents(animation)) play(event, event.at);
  return ctx.startRendering();
}

/** The same sound again and again, from `from` until `until`, every `step` seconds. */
export const every = (step: number, from: number, until: number, cue: Omit<Cue, 'at'>): Cue[] =>
  Array.from({ length: Math.max(0, Math.ceil((until - from) / step)) }, (_, i) => ({ ...cue, at: from + i * step }));
