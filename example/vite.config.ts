import react from '@vitejs/plugin-react';
import vue from '@vitejs/plugin-vue';
import { thumbnails } from 'pixelvid/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [thumbnails(), react(), vue()],
  build: { rolldownOptions: { input: ['index.html', 'react/index.html', 'vue/index.html'].map((page) => `${import.meta.dirname}/${page}`) } },
});
