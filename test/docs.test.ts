// Runs the code samples in the guides, so that people and agents who copy them get something that works.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { after, test } from 'node:test';
import * as sounds from 'pixelvid/sounds';

const root = new URL('..', import.meta.url).pathname;
const read = (file: string) => readFileSync(root + file, 'utf8');
const skill = read('skills/pixelvid/SKILL.md');

// Inside the package, so the samples can import it by name.
mkdirSync(`${root}test/.samples`, { recursive: true });
const folder = mkdtempSync(`${root}test/.samples/`);
after(() => rmSync(`${root}test/.samples`, { recursive: true, force: true }));

/** Saves every sample that starts with a file name. */
function save(markdown: string, into: string) {
  mkdirSync(into, { recursive: true });
  const names = [...markdown.matchAll(/^```ts\n(\/\/ (\S+\.ts)\n[\s\S]*?)^```/gm)].map(([, code, name]) => {
    writeFileSync(`${into}/${name}`, code);
    return name;
  });
  writeFileSync(`${into}/tsconfig.json`, JSON.stringify({ extends: '../../../../tsconfig.json', include: ['*.ts'] }));
  execFileSync(`${root}node_modules/.bin/tsc`, ['-p', into], { stdio: 'pipe' });
  return names;
}

test('the samples in SKILL.md have correct types, and the preview makes a picture', () => {
  const into = `${folder}/skill`;
  assert.deepEqual(save(skill, into), ['flower.ts', 'zap.ts', 'preview.ts']);
  const output = execFileSync(process.execPath, ['preview.ts'], { cwd: into, encoding: 'utf8' });
  assert.equal(output, 'No problems found\n');
  assert.ok(statSync(`${into}/preview.png`).size > 1000);
});

test('the samples in the README have correct types', () => {
  assert.ok(save(read('README.md'), `${folder}/readme`).includes('rocket.ts'));
});

test('SKILL.md lists every ready-made sound', () => {
  const listed = [...skill.matchAll(/^- (?:Gross|Rubbing|Cartoon): `([^`]+)`/gm)].flatMap(([, names]) =>
    names.split(' '),
  );
  assert.deepEqual(listed.sort(), Object.keys(sounds).sort());
});

test('the changelog has this version, and a link for everything in brackets', () => {
  const changelog = read('CHANGELOG.md');
  const { version } = JSON.parse(read('package.json'));
  const versions = [...changelog.matchAll(/^## \[([^\]]+)\](?: - \d{4}-\d\d-\d\d)?$/gm)].map(([, name]) => name);
  assert.deepEqual(versions.slice(0, 2), ['Unreleased', version]);
  const links = new Map([...changelog.matchAll(/^\[([^\]]+)\]: (\S+)$/gm)].map(([, name, url]) => [name, url]));
  for (const name of versions) assert.ok(links.has(name), `no link for ${name}`);
  for (const [, name] of changelog.matchAll(/\(\[(#\d+)\]\)/g)) assert.ok(links.has(name), `no link for ${name}`);
  assert.ok(links.get('Unreleased')!.endsWith(`/v${version}...HEAD`), 'Unreleased starts at this version');
});
