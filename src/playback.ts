// Everything the React and Vue players share: the clock, the sound, and what to show. They only add the markup.
import { sceneAt, WIPE_SECONDS, type Animation } from './animation.ts';
import { Soundtrack } from './soundtrack.ts';

/** 12x12 pixel icons, drawn in the current text color. */
export const icons = {
  play: 'M3 1h2v1h2v1h1v1h2v1h1v2h-1v1H8v1H7v1H5v1H3z',
  pause: 'M2 1h3v10H2zM7 1h3v10H7z',
  sound: 'M5 1h1v10H5v-1H4V9H3V8H1V4h2V3h1V2h1zM8 4h1v4H8zM10 2h1v8h-1z',
  muted:
    'M5 1h1v10H5v-1H4V9H3V8H1V4h2V3h1V2h1zM7 4h1v1h1v1h1V5h1V4h1v1h-1v1h-1v1h1v1h1v1h-1V8h-1V7H9v1H8v1H7V8h1V7h1V6H8V5H7z',
  fullscreen: 'M1 1h4v2H3v2H1zM7 1h4v4H9V3H7zM1 7h2v2h2v2H1zM9 7h2v4H7V9h2z',
};
export type IconName = keyof typeof icons;

export type PlaybackState = { time: number; playing: boolean; muted: boolean };

/** Plays an animation's clock and sound, starting right away. It runs for as long as something is subscribed. */
export class Playback {
  /** Replaced, never changed, whenever anything in it changes. */
  state: PlaybackState;
  private animation: Animation;
  private audio: AudioContext;
  private soundtrack: Soundtrack;
  private wantsToPlay = true;
  private listeners = new Set<() => void>();
  private request?: number;
  private last = 0;
  private ended = false;
  /** Called once each time the animation plays to the end, not when paused there. */
  onEnded?: () => void;

  constructor(animation: Animation, audio: AudioContext, muted: boolean) {
    this.animation = animation;
    this.audio = audio;
    this.soundtrack = new Soundtrack(audio, animation);
    this.state = { time: 0, playing: true, muted };
  }

  /** Calls `listener` after every change. Returns a function that unsubscribes. */
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    this.update({});
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size) return;
      this.pauseClock();
      this.soundtrack.stop();
    };
  };

  toggle() {
    this.audio.resume();
    this.wantsToPlay = !this.state.playing;
    this.update(this.state.time >= this.animation.duration ? { time: 0 } : {});
  }

  seek(time: number) {
    this.update({ time });
  }

  toggleSound() {
    this.update({ muted: !this.state.muted });
    return this.state.muted;
  }

  private update(change: Partial<PlaybackState>) {
    const next = { ...this.state, ...change };
    next.playing = this.wantsToPlay && next.time < this.animation.duration;
    const { time, playing, muted } = this.state;
    const changed = next.time !== time || next.playing !== playing || next.muted !== muted;
    if (changed) this.state = next;

    // At the end, the last sounds get to finish.
    if (next.muted || !this.wantsToPlay) this.soundtrack.stop();
    else if (next.playing) this.soundtrack.play(next.time);
    if (!next.playing) this.pauseClock();
    else if (this.request === undefined) {
      this.last = performance.now();
      this.request = requestAnimationFrame(this.tick);
    }
    if (changed) for (const listener of this.listeners) listener();
    const ended = this.wantsToPlay && next.time >= this.animation.duration;
    if (ended && !this.ended) this.onEnded?.();
    this.ended = ended;
  }

  private tick = (now: number) => {
    // Capped, so it carries on from the same spot after the tab was in the background.
    const passed = Math.min(0.1, Math.max(0, now - this.last) / 1000);
    this.last = now;
    this.request = requestAnimationFrame(this.tick);
    this.update({ time: Math.min(this.animation.duration, this.state.time + passed) });
  };

  private pauseClock() {
    if (this.request !== undefined) cancelAnimationFrame(this.request);
    this.request = undefined;
  }
}

/** The text on the screen at `time`: the lines of the caption, as typed out so far, and the labels. */
export function textAt(animation: Animation, time: number) {
  const { width, ink } = animation;
  const { scene, index, t } = sceneAt(animation, time);
  let typed = Math.floor(t * 32);
  const lines = scene.caption
    ? scene.caption.split('\n').map((line, i) => {
        const shown = Math.max(0, typed);
        typed -= line.length;
        // The rest of the line is there but invisible, so the letters don't move as it's typed out.
        return {
          key: `${index},${i}`,
          x: width / 2,
          y: 14 + i * 13,
          shown: line.slice(0, shown),
          hidden: line.slice(shown),
        };
      })
    : [];
  const labels =
    index > 0 && t < WIPE_SECONDS
      ? []
      : (scene.labels?.(t) ?? []).map(({ text, x = width / 2, y, size = 9, color = '#ffffff', shadow = ink }, i) => ({
          key: `${index},label${i}`,
          text,
          x,
          y,
          size,
          color,
          shadow,
          offset: size / 9,
        }));
  return { lines, labels };
}

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export const hasSound = ({ music, scenes }: Animation) => Boolean(music) || scenes.some((scene) => scene.sounds);

/** For screen readers: the title, then every caption. */
export const describe = (title: string, { scenes }: Animation) =>
  `${title}. ${scenes
    .map((scene) => scene.caption?.replaceAll('\n', ' '))
    .filter(Boolean)
    .join(' ')}`;

export function toggleFullscreen(player: HTMLElement) {
  if (document.fullscreenElement) document.exitFullscreen();
  else player.requestFullscreen();
}
