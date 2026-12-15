// Ready-made sound effects. The grosser the better, but keep it charming.
import type { Sound } from './synth.ts';

// ---------- Gross ----------

/** Something wet being squeezed. */
export const squelch: Sound = (s, when) => {
  s.hiss(when, { freq: 350, to: 1500, seconds: 0.13, volume: 0.5, focus: 9, attack: 0.03 });
  s.hiss(when + 0.1, { freq: 1300, to: 260, seconds: 0.2, volume: 0.6, focus: 10, flutter: 38 });
  s.tone(when, { freq: 170, to: 75, seconds: 0.12, wave: 'sine', volume: 0.5 });
  s.tone(when + 0.12, { freq: 90, to: 260, seconds: 0.13, wave: 'sine', volume: 0.4 });
};

/** A drop landing in goo. */
export const plop: Sound = (s, when) => {
  s.tone(when, { freq: 260, to: 950, seconds: 0.09, wave: 'sine', volume: 0.5 });
  s.hiss(when + 0.04, { freq: 900, to: 400, seconds: 0.07, volume: 0.2, focus: 6 });
};

export const burp: Sound = (s, when) => {
  s.tone(when, {
    freq: 105,
    to: 62,
    seconds: 0.55,
    wave: 'sawtooth',
    volume: 0.6,
    wobble: [27, 22],
    muffle: 520,
    attack: 0.04,
  });
  s.tone(when + 0.02, {
    freq: 158,
    to: 84,
    seconds: 0.42,
    wave: 'square',
    volume: 0.2,
    wobble: [31, 30],
    muffle: 800,
    attack: 0.05,
  });
  s.hiss(when, { freq: 420, to: 260, seconds: 0.5, volume: 0.25, focus: 4, flutter: 27 });
};

/** Blowing a raspberry. */
export const raspberry: Sound = (s, when) => {
  s.tone(when, {
    freq: 120,
    to: 78,
    seconds: 0.6,
    wave: 'sawtooth',
    volume: 0.5,
    wobble: [34, 40],
    muffle: 900,
    attack: 0.02,
  });
  s.hiss(when, { freq: 1100, to: 650, seconds: 0.6, volume: 0.45, focus: 2, flutter: 33 });
};

/** A small, sad puff of air. */
export const toot: Sound = (s, when) => {
  s.tone(when, {
    freq: 210,
    to: 330,
    seconds: 0.34,
    wave: 'sawtooth',
    volume: 0.35,
    wobble: [40, 45],
    muffle: 1100,
    attack: 0.02,
  });
  s.hiss(when + 0.3, { freq: 2200, to: 1200, seconds: 0.3, volume: 0.12 });
};

export const slurp: Sound = (s, when) => {
  s.hiss(when, { freq: 450, to: 2900, seconds: 0.5, volume: 0.55, focus: 8, flutter: 23, attack: 0.1 });
  s.tone(when + 0.46, { freq: 300, to: 900, seconds: 0.07, wave: 'sine', volume: 0.5 });
};

/** Someone tiny chuckling. */
export const giggle: Sound = (s, when) => {
  for (let i = 0; i < 4; i++) {
    s.tone(when + i * 0.085, {
      freq: 620 - i * 45,
      to: 470 - i * 45,
      seconds: 0.07,
      volume: 0.16,
      wobble: [50, 30],
      muffle: 2400,
    });
  }
};

/** Flying off with a tiny scream. */
export const wee: Sound = (s, when) => {
  s.tone(when, { freq: 500, to: 1250, seconds: 0.16, volume: 0.1, wobble: [22, 40], muffle: 3000 });
  s.tone(when + 0.16, {
    freq: 1250,
    to: 380,
    seconds: 0.36,
    volume: 0.1,
    wobble: [22, 50],
    muffle: 3000,
    attack: 0.001,
  });
};

/** A mouthful of something crunchy. */
export const munch: Sound = (s, when) => {
  for (let i = 0; i < 3; i++) {
    s.hiss(when + i * 0.11, { freq: 1500 - i * 250, to: 600, seconds: 0.08, volume: 0.45, focus: 3, flutter: 60 });
    s.tone(when + i * 0.11, { freq: 190, to: 110, seconds: 0.06, wave: 'triangle', volume: 0.3 });
  }
};

/** A big cartoon swallow. */
export const gulp: Sound = (s, when) => {
  s.tone(when, { freq: 420, to: 180, seconds: 0.1, wave: 'sine', volume: 0.5 });
  s.tone(when + 0.12, { freq: 200, to: 640, seconds: 0.12, wave: 'sine', volume: 0.6 });
  s.hiss(when + 0.1, { freq: 700, to: 350, seconds: 0.1, volume: 0.25, focus: 8 });
};

/** Something sizzling. */
export const fizz: Sound = (s, when) => {
  s.hiss(when, { freq: 4200, to: 2600, seconds: 0.45, volume: 0.14, focus: 2, flutter: 47 });
};

/** Water being swished about. */
export const gargle: Sound = (s, when) => {
  s.hiss(when, { freq: 600, to: 1000, seconds: 0.9, volume: 0.35, focus: 6, flutter: 14, attack: 0.1 });
  s.tone(when, {
    freq: 330,
    to: 390,
    seconds: 0.9,
    wave: 'sawtooth',
    volume: 0.16,
    wobble: [14, 60],
    muffle: 900,
    attack: 0.1,
  });
};

// ---------- Rubbing and scraping ----------

/** One stroke of a brush. */
export const scrub: Sound = (s, when) => {
  s.hiss(when, { freq: 2600, to: 4200, seconds: 0.16, volume: 0.3, focus: 1.5, attack: 0.05 });
};

/** A string being plucked. */
export const twang: Sound = (s, when) => {
  s.tone(when, { freq: 420, to: 390, seconds: 0.35, wave: 'triangle', volume: 0.4, wobble: [16, 14] });
  s.tone(when, { freq: 840, to: 780, seconds: 0.18, wave: 'sawtooth', volume: 0.08 });
};

/** Metal on something hard. */
export const scrape: Sound = (s, when) => {
  s.hiss(when, { freq: 3200, to: 5200, seconds: 0.11, volume: 0.25, focus: 7, attack: 0.02 });
};

export const splash: Sound = (s, when) => {
  s.hiss(when, { freq: 1800, to: 600, seconds: 0.28, volume: 0.28, attack: 0.02 });
  s.tone(when + 0.05, { freq: 500, to: 1100, seconds: 0.06, wave: 'sine', volume: 0.15 });
};

// ---------- Cartoon ----------

export const ding: Sound = (s, when) => {
  s.tone(when, { freq: 1319, seconds: 0.12, volume: 0.14 });
  s.tone(when + 0.08, { freq: 1976, seconds: 0.4, volume: 0.14 });
};

export const boing: Sound = (s, when) => {
  s.tone(when, { freq: 170, to: 420, seconds: 0.28, wave: 'triangle', volume: 0.4, wobble: [18, 40] });
};

export const whoosh: Sound = (s, when) => {
  s.hiss(when, { freq: 400, to: 2600, seconds: 0.4, volume: 0.3, attack: 0.2 });
};

/** Knocking on something that won't budge. */
export const clonk: Sound = (s, when) => {
  s.tone(when, { freq: 620, to: 480, seconds: 0.07, wave: 'triangle', volume: 0.5 });
  s.tone(when, { freq: 190, to: 140, seconds: 0.09, volume: 0.15 });
};

/** A little crackle, like something drying out. */
export const crackle: Sound = (s, when) => {
  for (let i = 0; i < 5; i++)
    s.hiss(when + i * 0.045 + (i % 2) * 0.02, { freq: 1800 + i * 500, seconds: 0.025, volume: 0.4, focus: 5 });
};

export const tada: Sound = (s, when) => {
  [523, 659, 784, 1047].forEach((freq, i) =>
    s.tone(when + i * 0.09, { freq, seconds: i === 3 ? 0.6 : 0.12, volume: 0.16 }),
  );
  s.tone(when + 0.27, { freq: 659, seconds: 0.6, volume: 0.1 });
};

export const tick: Sound = (s, when) => {
  s.tone(when, { freq: 1400, to: 1100, seconds: 0.035, volume: 0.14 });
};

/** Oh no. */
export const wahWah: Sound = (s, when) => {
  [392, 370, 349, 330].forEach((freq, i) =>
    s.tone(when + i * 0.24, {
      freq,
      to: i === 3 ? 262 : freq,
      seconds: i === 3 ? 0.7 : 0.21,
      wave: 'sawtooth',
      volume: 0.22,
      wobble: [6, 9],
      muffle: 1300,
    }),
  );
};
