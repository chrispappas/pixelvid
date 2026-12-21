export {
  animation,
  clamp,
  ease,
  HEIGHT,
  noise,
  rect,
  sceneAt,
  sprite,
  stack,
  WIDTH,
  type Animation,
  type AnimationOptions,
  type Corner,
  type Ctx,
  type Cue,
  type Label,
  type Music,
  type Scene,
  type Side,
  type SpriteOptions,
  type Transition,
} from './animation.ts';
export { startAudio } from './audio.ts';
export { drawFrame, drawThumbnail, WIPE_SECONDS } from './frame.ts';
export { Painter } from './painter.ts';
export { every, renderSoundtrack, soundEvents, Soundtrack, type SoundEvent } from './soundtrack.ts';
export { Synth, type Hiss, type Sound, type Tone } from './synth.ts';
