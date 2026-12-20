import { Game } from './Game.tsx';
import gameSource from './Game.tsx?raw';
import playSource from './play.tsx?raw';

export function App() {
  return (
    <main>
      <a className="back" href="../index.html">
        ← Back to pixelvid
      </a>
      <h1>pixelvid in a game</h1>
      <p>
        The front end of a made-up hockey game. The title screen loops behind the menu with no controls, and its music
        starts at your first click or key press. <strong>New game</strong> plays an intro that the code waits for until
        it ends or you skip it.
      </p>
      <Game />
      <p>
        Both are drawn with the same helpers: the skaters are stacked from a body, legs and a scarf, flipped to face
        either way and placed by their feet. The sky is drawn with <code>bands</code>, the net with <code>dither</code>,
        and the close-up in the intro is the same rink at twice the size.
      </p>
      <h2>Game.tsx</h2>
      <pre tabIndex={0}>
        <code>{gameSource}</code>
      </pre>
      <h2>play.tsx</h2>
      <pre tabIndex={0}>
        <code>{playSource}</code>
      </pre>
    </main>
  );
}
