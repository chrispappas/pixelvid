import react from '@vitejs/plugin-react';
import vue from '@vitejs/plugin-vue';
import { thumbnails } from 'pixelvid/vite';
import { defineConfig, type Plugin } from 'vite';

const preactPage = `${import.meta.dirname}/preact/`;

/**
 * The Preact page uses the React player with react aliased to preact/compat, as a Preact app would.
 * Its own copy of the player is marked with ?preact, so the React page keeps real React.
 */
function preactCompat(): Plugin {
  const aliases: Record<string, string> = {
    react: 'preact/compat',
    'react-dom': 'preact/compat',
    'react/jsx-runtime': 'preact/jsx-runtime',
  };
  return {
    name: 'preact-compat',
    enforce: 'pre',
    async resolveId(source, importer) {
      if (!importer?.startsWith(preactPage) && !importer?.endsWith('?preact')) return;
      if (aliases[source]) return this.resolve(aliases[source], importer, { skipSelf: true });
      if (source === 'pixelvid/react') {
        const resolved = await this.resolve(source, importer, { skipSelf: true });
        return resolved && { ...resolved, id: `${resolved.id}?preact` };
      }
    },
  };
}

export default defineConfig({
  base: './', // The built pages work from any folder.
  plugins: [thumbnails(), preactCompat(), react({ exclude: /\/example\/preact\// }), vue()],
  build: {
    rolldownOptions: {
      input: [
        'index.html',
        'react/index.html',
        'vue/index.html',
        'preact/index.html',
        'game/index.html',
        'bench/index.html',
      ].map((page) => `${import.meta.dirname}/${page}`),
    },
  },
});
