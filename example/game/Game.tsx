// A made-up game's front end: a title screen that loops behind a menu, and an intro that story code waits for.
import { startAudio } from 'pixelvid';
import 'pixelvid/player.css';
import { PixelPlayer } from 'pixelvid/react';
import { useRef, useState } from 'react';
import { play } from './play.tsx';
import title from './title.ts';

export function Game() {
  // Made before anyone clicks, so it starts out silent. The title screen turns the sound on at the first click.
  const [audio] = useState(startAudio);
  const [screen, setScreen] = useState<'title' | 'intro' | 'game'>('title');
  const cutscene = useRef<HTMLDivElement>(null);

  async function newGame() {
    setScreen('intro');
    const { default: intro } = await import('./intro.ts');
    // The story waits here, the same way it would wait for a battle.
    await play(intro, cutscene.current!, audio);
    setScreen('game');
  }

  return (
    <div className="game">
      {screen === 'title' && (
        <>
          <PixelPlayer animation={title} title="Shinny" audio={audio} controls={false} loop unmuteOnGesture />
          <div className="menu">
            <button autoFocus onClick={newGame}>
              New game
            </button>
          </div>
        </>
      )}
      <div ref={cutscene} className="cutscene" />
      {screen === 'game' && (
        <div className="menu playing">
          <p>The game would start here.</p>
          <button autoFocus onClick={() => setScreen('title')}>
            Back to the title
          </button>
        </div>
      )}
    </div>
  );
}
