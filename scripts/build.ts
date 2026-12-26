import { execSync } from 'node:child_process';
import { copyFileSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
execSync('tsc -p tsconfig.build.json', { stdio: 'inherit' });
for (const file of ['player.css', 'sprite.d.ts', 'thumbnail.d.ts']) copyFileSync(`src/${file}`, `dist/${file}`);
