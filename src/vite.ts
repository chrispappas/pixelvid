/// <reference types="node" />
import { parse, posix, resolve } from 'node:path';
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
  let page = '';
  /** Thumbnails that some module imports. Anyone who can reach the dev server can ask it for any other file. */
  const imported = new Set<string>();
  return {
    name: 'pixelvid-thumbnails',
    enforce: 'pre',
    configResolved(config) {
      building = config.command === 'build';
      page = posix.join(config.root, 'index.html');
    },
    async resolveId(source, importer) {
      // Vite says that an address opened directly was imported by the page itself. Scripts in the page have a longer name.
      if (!importer || importer === page || !source.endsWith(SUFFIX)) return;
      const resolved = await this.resolve(source, importer, { skipSelf: true });
      if (resolved) imported.add(resolved.id);
      return resolved;
    },
    async load(id) {
      if (!id.endsWith(SUFFIX)) return;
      // Drawing a thumbnail runs the file, so only run what the project's own code asks for.
      if (!building && !imported.has(id)) throw new Error(`Nothing imports ${id}, so its code was not run`);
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
