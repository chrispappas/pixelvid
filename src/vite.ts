/// <reference types="node" />
import { parse, resolve } from 'node:path';
import { runnerImport, type Plugin } from 'vite';
import type { Animation } from './animation.ts';
import { PixelCanvas } from './canvas.ts';
import { drawThumbnail } from './frame.ts';

const SUFFIX = '?thumbnail';

export type ThumbnailOptions = {
  /** How wide each pixel of the art is in the image. A whole number. Bigger stays sharper when a browser resizes it. */
  scale?: number;
};

/**
 * Makes `import url from './someAnimation.ts?thumbnail'` draw that animation's thumbnail and give the image's address.
 * The file must export the animation as its default. None of its code ends up in the page that imports the thumbnail.
 */
export function thumbnails({ scale = 4 }: ThumbnailOptions = {}): Plugin {
  let building = false;
  return {
    name: 'pixelvid-thumbnails',
    enforce: 'pre',
    configResolved(config) {
      building = config.command === 'build';
    },
    async load(id) {
      if (!id.endsWith(SUFFIX)) return;
      const file = id.slice(0, -SUFFIX.length);
      const { module, dependencies } = await runnerImport<{ default: Animation }>(file);
      for (const path of [file, ...dependencies]) this.addWatchFile(resolve(path));

      const canvas = new PixelCanvas(module.default.width, module.default.height);
      drawThumbnail(canvas, module.default);
      const image = canvas.png(scale);
      if (!building) return `export default ${JSON.stringify(`data:image/png;base64,${image.toString('base64')}`)}`;
      const ref = this.emitFile({ type: 'asset', name: `${parse(file).name}.png`, source: image });
      return `export default import.meta.ROLLUP_FILE_URL_${ref}`;
    },
  };
}
