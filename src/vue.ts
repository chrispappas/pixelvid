import { defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, toRaw, watch, type PropType } from 'vue';
import { drawFrame, type Animation } from './animation.ts';
import { clock, describe, hasSound, icons, Playback, textAt, toggleFullscreen, type IconName } from './playback.ts';

const icon = (name: IconName) =>
  h('svg', { viewBox: '0 0 12 12', 'shape-rendering': 'crispEdges', 'aria-hidden': 'true' }, [
    h('path', { fill: 'currentColor', d: icons[name] }),
  ]);

// The text is real text on top of the canvas, so the browser draws it sharply at any size.
// Text drawn on the canvas would be enlarged along with the pixel art, and come out blurry.
function pixelText(animation: Animation, time: number) {
  const { lines, labels } = textAt(animation, time);
  return h(
    'svg',
    { class: 'pixelvid-text', viewBox: `0 0 ${animation.width} ${animation.height}`, 'aria-hidden': 'true' },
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
  },
  emits: {
    /** When someone presses the mute button, for remembering their choice. */
    mutedChange: (muted: boolean) => typeof muted === 'boolean',
    /** When the animation plays to the end, for example to start the next one. */
    ended: () => true,
  },
  setup(props, { emit }) {
    // An AudioContext doesn't work through the proxy that ref() puts around it, and drawing is slower through one.
    const animation = toRaw(props.animation);
    const playback = new Playback(animation, toRaw(props.audio), props.defaultMuted);
    playback.onEnded = () => emit('ended');
    const state = shallowRef(playback.state);
    const player = ref<HTMLElement>();
    const canvas = ref<HTMLCanvasElement>();
    const playButton = ref<HTMLButtonElement>();

    const draw = () => drawFrame(canvas.value!.getContext('2d')!, animation, state.value.time);
    watch(() => state.value.time, draw, { flush: 'post' });
    let unsubscribe: (() => void) | undefined;
    onMounted(() => {
      draw();
      unsubscribe = playback.subscribe(() => {
        state.value = playback.state;
      });
      // Takes over the focus from the play button it replaces.
      playButton.value!.focus();
    });
    onBeforeUnmount(() => unsubscribe?.());

    const toggle = () => playback.toggle();
    const { duration, width, height, ink } = animation;
    return () => {
      const { time, playing, muted } = state.value;
      return h(
        'div',
        {
          class: 'pixelvid-player',
          ref: player,
          'data-playing': playing,
          style: { aspectRatio: `${width} / ${height}`, background: ink },
        },
        [
          h('canvas', {
            ref: canvas,
            width,
            height,
            onClick: toggle,
            role: 'img',
            'aria-label': describe(props.title, animation),
          }),
          pixelText(animation, time),
          h('div', { class: 'pixelvid-controls' }, [
            h('button', { ref: playButton, onClick: toggle, 'aria-label': playing ? 'Pause' : 'Play' }, [
              icon(playing ? 'pause' : 'play'),
            ]),
            h('input', {
              type: 'range',
              min: 0,
              max: duration,
              step: 0.1,
              value: time,
              onInput: (e: Event) => playback.seek(Number((e.target as HTMLInputElement).value)),
              'aria-label': 'Position',
              'aria-valuetext': `${clock(time)} of ${clock(duration)}`,
            }),
            h('span', `${clock(time)} / ${clock(duration)}`),
            hasSound(animation) &&
              h(
                'button',
                {
                  onClick: () => emit('mutedChange', playback.toggleSound()),
                  'aria-label': 'Mute',
                  'aria-pressed': muted,
                },
                [icon(muted ? 'muted' : 'sound')],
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
    };
  },
});
