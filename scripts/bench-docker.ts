// Runs `npm run bench` inside the Playwright Docker image that matches the Playwright in package.json, so every machine,
// CI included, uses the same browser, fonts and rendering. Arguments are passed on: `npm run bench:docker -- --runs 3`.
// Works with Docker, or Podman behind a `docker` command (for example the podman-docker package), rootless included.
import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
// Read from package.json, not node_modules, so this works before `npm install`. The version there is exact.
const playwright = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).devDependencies.playwright;
const image = `mcr.microsoft.com/playwright:v${playwright}-noble`;

// The container runs as root. With Docker, give the files it writes back to whoever owns this checkout. Rootless
// Podman (also behind a `docker` command) already maps the container's root to you, and a chown would undo that.
const podman = spawnSync('docker', ['--version'], { encoding: 'utf8' }).stdout.includes('podman');
const { uid, gid } = statSync(resolve(root, 'package.json'));
const chown = podman ? '' : `chown -R ${uid}:${gid} dist bench;`;

const inside = `npm ci --silent && npm run bench -- "$@"; code=$?; ${chown} exit $code`;

const { status } = spawnSync(
  'docker',
  [
    'run',
    '--rm',
    '--ipc=host', // Chromium needs more shared memory than Docker gives by default
    ...['-v', `${root}:/work`, '-w', '/work'],
    // Keep the container's own node_modules and downloads out of the checkout.
    ...['-v', '/work/node_modules', '-v', '/work/.bench'],
    image,
    ...['sh', '-c', inside, 'bench', ...process.argv.slice(2)],
  ],
  { stdio: 'inherit' },
);
process.exit(status ?? 1);
