import react from '@vitejs/plugin-react';
import { thumbnails } from 'pixelvid/vite';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [thumbnails(), react()] });
