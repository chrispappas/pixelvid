import {
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  toRaw,
  watchEffect,
  type PropType,
} from 'vue';
import type { Animation } from './animation.ts';
import { clock, describe, hasSound, icons, Playback, toggleFullscreen, type IconName } from './playback.ts';

const icon = (name: IconName) =>
  h('svg', { viewBox: '0 0 12 12', 'shape-rendering': 'crispEdges', 'aria-hidden': 'true' }, [
    h('path', { fill: 'currentColor', d: icons[name] }),
  ]);

// The text is real text on top of the canvas, so the browser draws it sharply at any size.
// Text drawn on the canvas would be enlarged along with the pixel art, and come out blurry.
function pixelText(animation: Animation, { lines, labels, opacity }: Playback['text']) {
  return h(
    'svg',
    { class: 'pixelvid-text', viewBox: `0 0 ${animation.width} ${animation.height}`, opacity, 'aria-hidden': 'true' },
    [
      ...lines.map(({ key, x, y, shown, hidden }) =>
        h('text', { key, x, y, 'font-size': 9, fill: animation.captionColor }, [
          h('tspan', shown),
          h('tspan', { 'fill-opacity': 0 }, hidden),
        ]),
      ),
      ...labels.map(({ key, text, x, y, size, color, shadow, offset }) =>
        h('g', { key, 'font-size': size }, [
          h('text', { x: x + offset, y: y + offset, fill: shadow }, text),
          h('text', { x, y, fill: color }, text),
        ]),
      ),
    ],
  );
}

/**
 * Plays an animation with the controls of a normal video. Starts right away, and needs pixelvid/player.css.
 * Load it and the animation with import(), so they aren't downloaded until someone presses play.
 * To switch to another animation, give the player a new `key`.
 */
export const PixelPlayer = defineComponent({
  name: 'PixelPlayer',
  props: {
    animation: { type: Object as PropType<Animation>, required: true },
    /** Read out by screen readers, followed by the captions. */
    title: { type: String, required: true },
    /** From `startAudio`, called in the click that opened the player. */
    audio: { type: Object as PropType<AudioContext>, required: true },
    defaultMuted: Boolean,
    /** The most pictures to draw a second, to save power. As many as the screen shows if left out. */
    maxFps: Number,
    /** Shows the control bar, and lets a click on the picture pause it. */
    controls: { type: Boolean, default: true },
    /** Starts again from the beginning at the end, emitting `ended` each time. */
    loop: Boolean,
    /** Shows a button that jumps to the end, for cutscenes. */
    skippable: Boolean,
    /** Starts muted, and turns the sound on at the first click or key press anywhere on the page. */
    unmuteOnGesture: Boolean,
  },
  emits: {
    /** When someone presses the mute button, for remembering their choice. */
    mutedChange: (muted: boolean) => typeof muted === 'boolean',
    /** When the animation plays to the end or is skipped, for example to start the next one. */
    ended: () => true,
  },
  setup(props, { emit }) {
    // An AudioContext doesn't work through the proxy that ref() puts around it, and drawing is slower through one.
    const animation = toRaw(props.animation);
    const playback = new Playback(animation, toRaw(props.audio), props.defaultMuted || props.unmuteOnGesture);
    playback.onEnded = () => emit('ended');
    watchEffect(() => {
      playback.maxFps = props.maxFps;
      playback.loop = props.loop;
    });
    // Apart, so that each part of the player is drawn again only when something in it changes, not on every frame.
    const playing = ref(playback.state.playing);
    const muted = ref(playback.state.muted);
    const text = shallowRef(playback.text);
    const position = ref(playback.position);
    const player = ref<HTMLElement>();
    const canvas = ref<HTMLCanvasElement>();
    const playButton = ref<HTMLButtonElement>();

    const stops: (() => void)[] = [];
    onMounted(() => {
      stops.push(
        playback.show(canvas.value!),
        playback.subscribe(() => {
          playing.value = playback.state.playing;
          muted.value = playback.state.muted;
          text.value = playback.text;
          position.value = playback.position;
        }),
      );
      if (props.unmuteOnGesture) stops.push(playback.unmuteOnGesture());
      // Takes over the focus from the play button it replaces.
      playButton.value?.focus();
    });
    onBeforeUnmount(() => stops.forEach((stop) => stop()));

    const toggle = () => playback.toggle();
    const { duration, width, height, ink } = animation;
    const Text = () => pixelText(animation, text.value);
    const Position = () => [
      h('input', {
        type: 'range',
        min: 0,
        max: duration,
        step: 0.1,
        value: position.value,
        onInput: (e: Event) => playback.seek(Number((e.target as HTMLInputElement).value)),
        'aria-label': 'Position',
        'aria-valuetext': `${clock(position.value)} of ${clock(duration)}`,
      }),
      h('span', `${clock(position.value)} / ${clock(duration)}`),
    ];
    return () =>
      h(
        'div',
        {
          class: 'pixelvid-player',
          ref: player,
          'data-playing': playing.value,
          style: { aspectRatio: `${width} / ${height}`, background: ink },
        },
        [
          h('canvas', {
            ref: canvas,
            width,
            height,
            onClick: props.controls ? toggle : undefined,
            role: 'img',
            'aria-label': describe(props.title, animation),
          }),
          h(Text),
          props.skippable &&
            h('button', { class: 'pixelvid-skip', onClick: () => playback.skip(), 'aria-label': 'Skip' }, [
              icon('skip'),
            ]),
          props.controls &&
            h('div', { class: 'pixelvid-controls' }, [
              h('button', { ref: playButton, onClick: toggle, 'aria-label': playing.value ? 'Pause' : 'Play' }, [
                icon(playing.value ? 'pause' : 'play'),
              ]),
              h(Position),
              hasSound(animation) &&
                h(
                  'button',
                  {
                    onClick: () => emit('mutedChange', playback.toggleSound()),
                    'aria-label': 'Mute',
                    'aria-pressed': muted.value,
                  },
                  [icon(muted.value ? 'muted' : 'sound')],
                ),
              document.fullscreenEnabled &&
                h(
                  'button',
                  {
                    onClick: () => toggleFullscreen(player.value!),
                    'aria-label': 'Full screen',
                  },
                  [icon('fullscreen')],
                ),
            ]),
        ],
      );
  },
});
