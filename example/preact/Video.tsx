/** @jsxImportSource preact */
// Preact uses the React player, with react and react-dom aliased to preact/compat in the bundler.
import { startAudio, type Animation } from 'pixelvid';
import 'pixelvid/player.css';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';

type Props = {
  title: string;
  thumbnail: string;
  /** Loads the animation, so it isn't downloaded before someone presses play. */
  load: () => Promise<{ default: Animation }>;
};

export function Video({ title, thumbnail, load }: Props) {
  const [player, setPlayer] = useState<ComponentChildren>();

  async function play() {
    // Browsers only allow sound that starts from a click, so call this before waiting for anything.
    const audio = startAudio();
    const [{ PixelPlayer }, { default: animation }] = await Promise.all([import('pixelvid/react'), load()]);
    setPlayer(
      <PixelPlayer
        animation={animation}
        title={title}
        audio={audio}
        defaultMuted={localStorage.getItem('muted') === 'yes'}
        onMutedChange={(muted) => localStorage.setItem('muted', muted ? 'yes' : 'no')}
      />,
    );
  }

  return (
    player ?? (
      <button class="poster" onClick={play} aria-label={`Play ${title}`}>
        <img src={thumbnail} alt="" />
        <span>Play</span>
      </button>
    )
  );
}
