// The things to play with in the article. They use pixelvid without a framework.
import {
  animation,
  HEIGHT,
  Painter,
  rect,
  renderSoundtrack,
  sceneAt,
  Soundtrack,
  sprite,
  startAudio,
  WIDTH,
  type Animation,
  type Ctx,
  type Music,
  type Transition,
} from 'pixelvid';
import * as sounds from 'pixelvid/sounds';
import frogVideo, { colors, frog } from '../frog.ts';
import rocketVideo from '../rocket.ts';

const INK = '#12323a';

/** Makes an element, sets its properties and attributes, and puts it at the end of `parent`. */
function add<Tag extends 'button' | 'canvas' | 'div' | 'figcaption' | 'input' | 'option' | 'select' | 'span'>(
  parent: Element,
  tag: Tag,
  properties: Partial<HTMLElementTagNameMap[Tag]> = {},
  attributes: Record<string, string> = {},
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  Object.assign(element, properties);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}
const picture = (parent: Element, width: number, height: number, label: string) =>
  add(parent, 'canvas', { width, height }, { role: 'img', 'aria-label': label });

// ---------- Transitions ----------

const TRANSITIONS: Record<string, Transition> = {
  Cut: 'cut',
  Fade: 'fade',
  Flash: { type: 'fade', color: '#ffffff', seconds: 0.4 },
  Iris: 'iris',
  Blocks: 'blocks',
  'Wipe from the right': 'wipe',
  'Wipe from the left': { type: 'wipe', from: 'left' },
  'Wipe from the top': { type: 'wipe', from: 'top' },
  'Wipe from the bottom': { type: 'wipe', from: 'bottom' },
  'Wipe from a corner': { type: 'wipe', from: 'topleft' },
  'Push from the right': 'push',
  'Push from the top': { type: 'push', from: 'top' },
};

export function transitions(figure: HTMLElement) {
  const canvas = picture(figure, WIDTH, HEIGHT, 'A frog at its pond, then a rocket over the moon');
  const bar = add(figure, 'div', { className: 'bar' });
  const select = add(bar, 'select', {}, { 'aria-label': 'Transition' });
  for (const name of Object.keys(TRANSITIONS)) add(select, 'option', { textContent: name });
  const button = add(bar, 'button', { textContent: 'Play it' });
  add(figure, 'figcaption', { textContent: 'The pond, then the moon. Pick how to get there.' });

  // The pond from 0.5 seconds and the moon from 2, both without a caption.
  const part = ({ draw }: Animation['scenes'][number], from: number) => ({
    seconds: 1.2,
    draw: (ctx: Ctx, t: number) => draw(ctx, from + t),
  });
  const scenes = [part(frogVideo.scenes[0], 0.5), part(rocketVideo.scenes[1], 2)];
  let request = 0;
  function play() {
    cancelAnimationFrame(request);
    const video = animation({ scenes, ink: INK, transition: TRANSITIONS[select.value] });
    const painter = new Painter(canvas, video);
    const start = performance.now();
    request = requestAnimationFrame(function tick(now) {
      const time = Math.min(video.duration, Math.max(0, now - start) / 1000);
      painter.draw(time);
      if (time < video.duration) request = requestAnimationFrame(tick);
    });
  }
  new Painter(canvas, animation({ scenes })).draw(0);
  select.onchange = button.onclick = play;
}

// ---------- One frame, rectangle by rectangle ----------

type Rect = [color: string, x: number, y: number, w: number, h: number];

/** Runs a scene's real drawing code, but writes down the rectangles instead of showing them. */
function recordFrame(video: Animation, time: number) {
  const rects: Rect[] = [];
  let view = { x: 0, y: 0, scale: 1 };
  const saved: (typeof view)[] = [];
  const recorder = {
    fillStyle: '',
    save() {
      saved.push({ ...view });
    },
    restore() {
      view = saved.pop() ?? view;
    },
    translate(x: number, y: number) {
      view.x += x * view.scale;
      view.y += y * view.scale;
    },
    scale(by: number) {
      view.scale *= by;
    },
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push([this.fillStyle, view.x + x * view.scale, view.y + y * view.scale, w * view.scale, h * view.scale]);
    },
  };
  const { scene, t } = sceneAt(video, time);
  scene.draw(recorder, t);
  return rects;
}

const DRAW_SECONDS = 6;

export function frameBuilder(figure: HTMLElement) {
  const rects = recordFrame(frogVideo, frogVideo.thumbnail);
  const ctx = picture(figure, WIDTH, HEIGHT, 'A frog catching a fly with its tongue, partly drawn').getContext('2d')!;
  const bar = add(figure, 'div', { className: 'bar' });
  const button = add(bar, 'button');
  const slider = add(
    bar,
    'input',
    { type: 'range', min: '0', max: String(rects.length) },
    { 'aria-label': 'Rectangles drawn' },
  );
  const count = add(bar, 'span');
  add(figure, 'figcaption', {
    textContent: 'One frame, in the order it’s painted: water, ripples, lily pad, frog, tongue, then the fly.',
  });

  function show(shown: number) {
    rect(ctx, INK, 0, 0, WIDTH, HEIGHT);
    for (const [color, ...box] of rects.slice(0, shown)) rect(ctx, color, ...box);
    slider.value = String(shown);
    count.textContent = `${shown} of ${rects.length} rectangles`;
  }
  let request = 0;
  function stop() {
    cancelAnimationFrame(request);
    request = 0;
    button.textContent = 'Draw it';
  }
  button.onclick = () => {
    if (request) return stop();
    button.textContent = 'Stop';
    const start = performance.now();
    request = requestAnimationFrame(function tick(now) {
      const done = Math.min(1, Math.max(0, now - start) / 1000 / DRAW_SECONDS);
      show(Math.round(done * rects.length));
      if (done < 1) request = requestAnimationFrame(tick);
      else stop();
    });
  };
  slider.oninput = () => {
    stop();
    show(Number(slider.value));
  };
  stop();
  show(Math.round(rects.length * 0.6));
}

// ---------- One sprite, three palettes ----------

export function frogs(figure: HTMLElement) {
  const ctx = picture(figure, 48, 13, 'The same frog in green, orange and blue').getContext('2d')!;
  rect(ctx, INK, 0, 0, 48, 13);
  const palettes = [colors, { ...colors, G: '#f08a3c', L: '#ffe0a8' }, { ...colors, G: '#5b8def', L: '#cfe0ff' }];
  palettes.forEach((palette, i) => sprite(ctx, frog, palette, 9 + i * 15, 6.5));
  add(figure, 'figcaption', { textContent: 'One sprite, three palettes.' });
}

// ---------- Sound ----------

/** A canvas as sharp as the screen. The returned function redraws it, and so does changing its size. */
function chart(
  figure: HTMLElement,
  className: string,
  label: string,
  draw: (ctx: Ctx, width: number, height: number) => void,
) {
  const canvas = add(figure, 'canvas', { className }, { role: 'img', 'aria-label': label });
  const paint = () => {
    canvas.width = canvas.clientWidth * devicePixelRatio;
    canvas.height = canvas.clientHeight * devicePixelRatio;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(devicePixelRatio, devicePixelRatio);
    draw(ctx, canvas.clientWidth, canvas.clientHeight);
  };
  new ResizeObserver(paint).observe(canvas);
  return { canvas, paint };
}

type SoundName = keyof typeof sounds;
const justOneSound = (name: SoundName) =>
  animation({ scenes: [{ seconds: 1.6, draw() {}, sounds: [{ at: 0, sound: sounds[name] }] }] });

export function soundBoard(figure: HTMLElement) {
  const names = Object.keys(sounds) as SoundName[];
  const buttons = add(figure, 'div', { className: 'sounds' });
  let wave = new Float32Array();
  const { canvas, paint } = chart(figure, 'wave', '', (ctx, width, height) => {
    const peak = (samples: Float32Array) => samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
    const loudest = peak(wave) || 1;
    ctx.fillStyle = '#ffe066';
    for (let x = 0; x < width; x += 2) {
      const part = wave.subarray(Math.floor((x / width) * wave.length), Math.ceil(((x + 2) / width) * wave.length));
      const half = Math.max(1, (peak(part) / loudest) * (height / 2 - 12));
      ctx.fillRect(x, height / 2 - half, 1.5, half * 2);
    }
  });
  const caption = add(figure, 'figcaption');

  let latest: SoundName;
  async function show(name: SoundName) {
    latest = name;
    const samples = (await renderSoundtrack(justOneSound(name))).getChannelData(0);
    if (latest !== name) return;
    wave = samples.slice(0, samples.findLastIndex((sample) => Math.abs(sample) > 0.002) + 1);
    canvas.setAttribute('aria-label', `The sound wave of ${name}`);
    caption.textContent = `The ${names.length} ready-made effects. Press one to hear it and see its wave. Shown: ${name}.`;
    paint();
  }
  for (const name of names) {
    add(buttons, 'button', { textContent: name }).onclick = async () => {
      const audio = startAudio();
      show(name);
      await audio.resume();
      new Soundtrack(audio, justOneSound(name)).play(0);
    };
  }
  show('burp');
}

// ---------- Music ----------

const PARTS = ['lead', 'bass', 'drums'] as const;
const STEPS = 16;
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const heightOf = (note: string) => NOTES.indexOf(note.slice(0, -1)) + 12 * Number(note.slice(-1));
const isNote = (token: string) => token.length > 1;

type Parts = Record<(typeof PARTS)[number], boolean>;

/** The tune as blocks, low notes at the bottom. `step` is the one playing now, or undefined when it's stopped. */
function pianoRoll(ctx: Ctx, width: number, height: number, music: Music, on: Parts, step?: number) {
  const [lead, bass, drums] = PARTS.map((part) => music[part].trim().split(/\s+/));
  const wide = width / STEPS;
  const heights = [...lead, ...bass].filter(isNote).map(heightOf);
  const [low, high] = [Math.min(...heights), Math.max(...heights)];
  const box = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  for (let i = 0; i < STEPS; i += 2) box(i % 8 ? '#1b4650' : '#2c6674', i * wide, 0, 1, height);
  if (step !== undefined) box('#2c6674', (step % STEPS) * wide, 0, wide, height);
  const melody = (notes: string[], color: string) => {
    for (let i = 0; i < STEPS; i++) {
      const note = notes[i % notes.length];
      if (!isNote(note)) continue;
      let held = 1;
      while (notes[(i + held) % notes.length] === '-') held++;
      box(
        color,
        i * wide + 1,
        12 + ((high - heightOf(note)) / (high - low)) * (height - 84),
        Math.min(held, STEPS - i) * wide - 2,
        7,
      );
    }
  };
  if (on.bass) melody(bass, '#7fd4f5');
  if (on.lead) melody(lead, '#ffe066');
  if (on.drums)
    for (let i = 0; i < STEPS; i++) {
      const row = ['h', 's', 'k'].indexOf(drums[i % drums.length]);
      if (row >= 0) box(['#ffffff', '#ff7d9c', '#ffb347'][row], i * wide + 1, height - 54 + row * 16, wide - 3, 10);
    }
}

export function tunePlayer(figure: HTMLElement) {
  const tunes = { 'Lunch at the pond': frogVideo.music!, 'A trip to the moon': rocketVideo.music! };
  const on: Parts = { lead: true, bass: true, drums: true };
  let music = tunes['Lunch at the pond'];
  let step: number | undefined;
  let request = 0;
  let time = 0;
  let soundtrack: Soundtrack | undefined;

  const { paint } = chart(figure, 'roll', 'The notes of the tune', (ctx, width, height) =>
    pianoRoll(ctx, width, height, music, on, step),
  );
  const bar = add(figure, 'div', { className: 'bar' });
  const button = add(bar, 'button', { textContent: 'Play the tune' });
  const select = add(bar, 'select', {}, { 'aria-label': 'Tune' });
  for (const name of Object.keys(tunes)) add(select, 'option', { textContent: name });

  /** Carries on from the same beat with only the parts that are switched on. */
  function changeSound() {
    soundtrack?.stop();
    const heard = { ...music };
    for (const part of PARTS) if (!on[part]) heard[part] = '.';
    // Long enough that nobody hears the end.
    soundtrack = new Soundtrack(startAudio(), animation({ scenes: [{ seconds: 1800, draw() {} }], music: heard }));
  }
  function stop() {
    cancelAnimationFrame(request);
    request = 0;
    soundtrack?.stop();
    step = undefined;
    button.textContent = 'Play the tune';
    paint();
  }
  button.onclick = () => {
    if (request) return stop();
    button.textContent = 'Stop';
    time = 0;
    changeSound();
    let last = performance.now();
    request = requestAnimationFrame(function tick(now) {
      time += Math.min(0.1, Math.max(0, now - last) / 1000);
      last = now;
      soundtrack!.play(time);
      const current = Math.floor(time / (30 / music.bpm));
      if (current !== step) {
        step = current;
        paint();
      }
      request = requestAnimationFrame(tick);
    });
  };
  select.onchange = () => {
    music = tunes[select.value as keyof typeof tunes];
    time = 0;
    if (request) changeSound();
    paint();
  };
  for (const part of PARTS) {
    const toggle = add(bar, 'button', { textContent: part }, { 'aria-pressed': 'true' });
    toggle.onclick = () => {
      on[part] = !on[part];
      toggle.setAttribute('aria-pressed', String(on[part]));
      if (request) changeSound();
      paint();
    };
  }
  add(figure, 'figcaption', {
    textContent: 'Lead in yellow, bass in blue, drums along the bottom. Switch parts off to hear what each one does.',
  });
}
