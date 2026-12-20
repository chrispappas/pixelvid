/** @jsxImportSource preact */
import frog from '../frog.ts?thumbnail';
import jungle from '../jungle.ts?thumbnail';
import landing from '../landing.ts?thumbnail';
import rocket from '../rocket.ts?thumbnail';
import { Video } from './Video.tsx';
import source from './Video.tsx?raw';

export function App() {
  return (
    <main>
      <a class="back" href="../index.html">
        ← Back to pixelvid
      </a>
      <h1>pixelvid with Preact</h1>
      <p>
        Four videos drawn and scored by code. Also see the <a href="../react/index.html">React</a> and{' '}
        <a href="../vue/index.html">Vue</a> versions.
      </p>
      <h2>A trip to the moon</h2>
      <Video title="A trip to the moon" thumbnail={rocket} load={() => import('../rocket.ts')} />
      <h2>Lunch at the pond</h2>
      <Video title="Lunch at the pond" thumbnail={frog} load={() => import('../frog.ts')} />
      <h2>Down by the jungle river</h2>
      <Video title="Down by the jungle river" thumbnail={jungle} load={() => import('../jungle.ts')} />
      <h2>One small bounce</h2>
      <Video title="One small bounce" thumbnail={landing} load={() => import('../landing.ts')} />
      <h2>Video.tsx</h2>
      <pre tabIndex={0}>
        <code>{source}</code>
      </pre>
    </main>
  );
}
