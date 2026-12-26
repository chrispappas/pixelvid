// Everything the React and Vue players share: the clock, the sound, and what to show. They only add the markup.
import { sceneAt, type Animation, type Transition } from './animation.ts';
import { transitionsAt } from './frame.ts';
import { Painter } from './painter.ts';
import { Soundtrack } from './soundtrack.ts';

/** 12x12 pixel icons, drawn in the current text color. */
export const icons = {
  play: 'M3 1h2v1h2v1h1v1h2v1h1v2h-1v1H8v1H7v1H5v1H3z',
  pause: 'M2 1h3v10H2zM7 1h3v10H7z',
  sound: 'M5 1h1v10H5v-1H4V9H3V8H1V4h2V3h1V2h1zM8 4h1v4H8zM10 2h1v8h-1z',
  muted:
    'M5 1h1v10H5v-1H4V9H3V8H1V4h2V3h1V2h1zM7 4h1v1h1v1h1V5h1V4h1v1h-1v1h-1v1h1v1h1v1h-1V8h-1V7H9v1H8v1H7V8h1V7h1V6H8V5H7z',
  fullscreen: 'M1 1h4v2H3v2H1zM7 1h4v4H9V3H7zM1 7h2v2h2v2H1zM9 7h2v4H7V9h2z',
  skip: 'M1 1h2v1h2v1h1v1h2v1h1v2H8v1H6v1H5v1H3v1H1zM10 1h2v10h-2z',
};
export type IconName = keyof typeof icons;

export type PlaybackState = { time: number; playing: boolean; muted: boolean };

/** The same animation, but cutting between scenes instead of moving the whole screen. Fades stay, since nothing moves. */
function calmer(animation: Animation): Animation {
  const calm = (transition: Transition) =>
    (typeof transition === 'string' ? transition : transition.type) === 'fade' ? transition : 'cut';
  return {
    ...animation,
    transition: calm(animation.transition),
    scenes: animation.scenes.map((scene) =>
      scene.transition ? { ...scene, transition: calm(scene.transition) } : scene,
    ),
  };
}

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
  private due = 0;
  private ended = false;
  private textTime?: number;
  private textKey = '';
  private lastText: ReturnType<typeof textAt> = { lines: [], labels: [], opacity: 1 };
  /** The most pictures to draw a second. As many as the screen shows if left out. */
  maxFps?: number;
  /** Called once each time the animation plays to the end, not when paused there. */
  onEnded?: () => void;
  /** Starts again from the beginning at the end, calling `onEnded` each time. */
  loop = false;

  constructor(animation: Animation, audio: AudioContext, muted: boolean) {
    // For people who asked their device for less movement.
    const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.animation = calm ? calmer(animation) : animation;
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

  /** Draws the art on `canvas`, now and whenever the time changes. Returns a function that stops it. */
  show(canvas: HTMLCanvasElement) {
    const painter = new Painter(canvas, this.animation);
    let drawn: number | undefined;
    const draw = () => {
      if (this.state.time !== drawn) painter.draw((drawn = this.state.time));
    };
    draw();
    return this.subscribe(draw);
  }

  /** The text on the screen now. The same object until something in it changes, so players can skip drawing it. */
  get text() {
    const { time } = this.state;
    if (time !== this.textTime) {
      this.textTime = time;
      const text = textAt(this.animation, time);
      const key = JSON.stringify(text);
      if (key !== this.textKey) {
        this.textKey = key;
        this.lastText = text;
      }
    }
    return this.lastText;
  }

  /** Where the slider is: the time in steps of 0.1 seconds. */
  get position() {
    const { time } = this.state;
    return time < this.animation.duration ? Math.floor(time * 10) / 10 : time;
  }

  toggle() {
    this.audio.resume();
    this.wantsToPlay = !this.state.playing;
    this.update(this.state.time >= this.animation.duration ? { time: 0 } : {});
  }

  seek(time: number) {
    this.update({ time });
  }

  /** Jumps to the end, which counts as playing to the end. */
  skip() {
    this.wantsToPlay = true;
    this.update({ time: this.animation.duration });
  }

  /**
   * Browsers keep a page quiet until someone clicks or presses a key on it. This turns the sound on at the first one.
   * Returns a function that stops waiting.
   */
  unmuteOnGesture() {
    const events = ['pointerdown', 'keydown'] as const;
    const stop = () => events.forEach((event) => removeEventListener(event, unmute, true));
    const unmute = () => {
      stop();
      this.audio.resume();
      this.update({ muted: false });
    };
    events.forEach((event) => addEventListener(event, unmute, true));
    return stop;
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
      this.last = this.due = performance.now();
      this.request = requestAnimationFrame(this.tick);
    }
    if (changed) for (const listener of this.listeners) listener();
    const ended = this.wantsToPlay && next.time >= this.animation.duration;
    if (ended && !this.ended) this.onEnded?.();
    this.ended = ended;
  }

  private tick = (now: number) => {
    this.request = requestAnimationFrame(this.tick);
    const wait = this.maxFps ? 1000 / this.maxFps : 0;
    // Capped, so it carries on from the same spot after the tab was in the background.
    const passed = Math.min(Math.max(100, wait * 1.5), Math.max(0, now - this.last)) / 1000;
    // Screens don't refresh at perfectly even times, so a millisecond early is fine.
    if (wait && now < this.due - 1) {
      if (!this.state.muted) this.soundtrack.play(this.state.time + passed);
      return;
    }
    // Counted from when this one was due, so the average is right even if the screen's rate isn't a multiple.
    this.due = Math.max(this.due + wait, now);
    this.last = now;
    const { duration } = this.animation;
    let time = this.state.time + passed;
    if (this.loop && time >= duration) {
      this.onEnded?.();
      time %= duration;
    }
    this.update({ time: Math.min(duration, time) });
  };

  private pauseClock() {
    if (this.request !== undefined) cancelAnimationFrame(this.request);
    this.request = undefined;
  }
}

/**
 * The text on the screen at `time`: the lines of the caption, as typed out so far, and the labels. It waits until the
 * scene has opened, and fades out or disappears as the scene closes.
 */
export function textAt(animation: Animation, time: number) {
  const { width, ink } = animation;
  const { scene, index, t } = sceneAt(animation, time);
  const { start, end, opened, closed } = transitionsAt(animation, time);
  const opacity = end.type === 'fade' ? 1 - closed : 1;
  if (closed > 0 && end.type !== 'fade') return { lines: [], labels: [], opacity };
  let typed = Math.floor((t - start.after) * 32);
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
    opened < 1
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
  return { lines, labels, opacity };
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
