import react from '@vitejs/plugin-react';
import vue from '@vitejs/plugin-vue';
import { thumbnails } from 'pixelvid/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // The built pages work from any folder.
  plugins: [thumbnails(), react(), vue()],
  build: {
    rolldownOptions: {
      input: ['index.html', 'react/index.html', 'vue/index.html', 'bench/index.html'].map(
        (page) => `${import.meta.dirname}/${page}`,
      ),
    },
  },
});
