/// <reference types="node" />
// Lets Node import sprites from PNG files, as the Vite plugin does: node --import pixelvid/register preview.ts
import { registerHooks } from 'node:module';
import { isSprite, spriteModule } from './png.ts';

registerHooks({
  load(url, context, next) {
    if (!isSprite(url)) return next(url, context);
    return { format: 'module', source: spriteModule(url).code, shortCircuit: true };
  },
});
