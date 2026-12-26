/// <reference types="node" />
import { parse, posix, resolve } from 'node:path';
import { runnerImport, type Plugin } from 'vite';
import type { Animation } from './animation.ts';
import { PixelCanvas } from './canvas.ts';
import { drawThumbnail } from './frame.ts';
import { isSprite, spriteModule } from './png.ts';

const SUFFIX = '?thumbnail';
/** More colors than pixel art ever needs, so it's probably a photo. */
const MANY_COLORS = 256;

export type ThumbnailOptions = {
  /** How wide each pixel of the art is in the image. A whole number. Bigger stays sharper when a browser resizes it. */
  scale?: number;
};

/**
 * The parts of a plugin that keep track of what the project's own code imports. Anyone who can reach the dev server
 * can ask it for any other file on the computer, and these plugins would run it or read it.
 */
function onlyImported(ours: (id: string) => boolean) {
  let building = false;
  let page = '';
  const imported = new Set<string>();
  return {
    /** Complains about a file that nothing imports. */
    check(id: string) {
      if (!building && !imported.has(id)) throw new Error(`Nothing imports ${id}, so it was not opened`);
    },
    building: () => building,
    hooks: {
      enforce: 'pre',
      configResolved(config) {
        building = config.command === 'build';
        page = posix.join(config.root, 'index.html');
      },
      async resolveId(source, importer) {
        // Vite says that an address opened directly was imported by the page itself. Scripts in the page have a longer
        // name.
        if (!importer || importer === page || !ours(source)) return;
        const resolved = await this.resolve(source, importer, { skipSelf: true });
        if (resolved) imported.add(resolved.id);
        return resolved;
      },
    } satisfies Partial<Plugin>,
  };
}

/**
 * Makes `import url from './someAnimation.ts?thumbnail'` draw that animation's thumbnail and give the image's address.
 * The file must export the animation as its default. None of its code ends up in the page that imports the thumbnail.
 */
export function thumbnails({ scale = 4 }: ThumbnailOptions = {}): Plugin {
  const { check, building, hooks } = onlyImported((id) => id.endsWith(SUFFIX));
  return {
    name: 'pixelvid-thumbnails',
    ...hooks,
    async load(id) {
      if (!id.endsWith(SUFFIX)) return;
      check(id);
      const file = id.slice(0, -SUFFIX.length);
      // The animation may use sprites from PNG files, whether or not the project has the plugin for them.
      const { module, dependencies } = await runnerImport<{ default: Animation }>(file, { plugins: [sprites()] });
      for (const path of [file, ...dependencies]) this.addWatchFile(resolve(path.split('?')[0]));

      const canvas = new PixelCanvas(module.default.width, module.default.height);
      drawThumbnail(canvas, module.default);
      const image = canvas.png(scale);
      if (!building()) return `export default ${JSON.stringify(`data:image/png;base64,${image.toString('base64')}`)}`;
      const ref = this.emitFile({ type: 'asset', name: `${parse(file).name}.png`, source: image });
      return `export default import.meta.ROLLUP_FILE_URL_${ref}`;
    },
  };
}

/**
 * Makes `import ship from './ship.png?sprite'` give the picture as a sprite: `sprite(ctx, ship.art, ship.colors, x, y)`.
 * `'./walk.png?frame=16x16&sprite'` cuts a sheet into `frames`. The PNG file itself doesn't end up in the page.
 */
export function sprites(): Plugin {
  const { check, hooks } = onlyImported(isSprite);
  return {
    name: 'pixelvid-sprites',
    ...hooks,
    load(id) {
      if (!isSprite(id)) return;
      check(id);
      const { file, code, colors } = spriteModule(id);
      this.addWatchFile(resolve(file));
      if (colors > MANY_COLORS)
        this.warn(`${file} has ${colors} colors, which makes a big download. Reduce them if it isn't meant to`);
      return { code, moduleType: 'js' };
    },
  };
}
