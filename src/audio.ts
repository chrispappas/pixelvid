// Shared by everything that makes sound, because browsers limit how many a page can have.
let audio: AudioContext | undefined;

/** Browsers only allow sound that starts from a click, so call this in the click handler, before waiting for anything. */
export function startAudio() {
  audio ??= new AudioContext();
  audio.resume();
  return audio;
}
