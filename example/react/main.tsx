import { startAudio } from 'pixelvid';
import 'pixelvid/player.css';
import { useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import thumbnail from '../rocket.ts?thumbnail';

function Video() {
  const [player, setPlayer] = useState<ReactNode>();

  async function play() {
    // Browsers only allow sound that starts from a click, so don't wait for the download first.
    const audio = startAudio();
    const [{ PixelPlayer }, { default: rocket }] = await Promise.all([import('pixelvid/react'), import('../rocket.ts')]);
    setPlayer(<PixelPlayer animation={rocket} title="A trip to the moon" audio={audio} />);
  }

  return player ?? (
    <button onClick={play} aria-label="Play video" style={{ padding: 0, border: 0, cursor: 'pointer' }}>
      <img src={thumbnail} alt="" style={{ display: 'block', width: '100%' }} />
    </button>
  );
}

createRoot(document.getElementById('root')!).render(<Video />);
