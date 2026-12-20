// The helper from the README: plays a cutscene over an element, and resolves when it ends or is skipped.
import type { Animation } from 'pixelvid';
import { PixelPlayer } from 'pixelvid/react';
import { createRoot } from 'react-dom/client';

export function play(animation: Animation, element: HTMLElement, audio: AudioContext) {
  const root = createRoot(element);
  return new Promise<void>((resolve) =>
    root.render(
      <PixelPlayer animation={animation} title="Cutscene" audio={audio} controls={false} skippable onEnded={resolve} />,
    ),
  ).finally(() => root.unmount());
}
