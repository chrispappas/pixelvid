// The React player in a Preact app, with react aliased to preact/compat as Preact's guides say.
// This file runs in its own process, so the alias doesn't reach the other tests.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { createSSRApp } from 'vue';
import { renderToString as renderVue } from 'vue/server-renderer';
import { PixelPlayer as VuePlayer } from 'pixelvid/vue';
import rocket from '../example/rocket.ts';

const aliases: Record<string, string> = {
  react: 'preact/compat',
  'react-dom': 'preact/compat',
  'react/jsx-runtime': 'preact/jsx-runtime',
};
registerHooks({ resolve: (specifier, context, next) => next(aliases[specifier] ?? specifier, context) });

const { PixelPlayer: ReactPlayer } = await import('pixelvid/react');
const { createElement } = await import('preact');
const { renderToString } = await import('preact-render-to-string');

// Attributes in any order, without the differences that don't matter to a browser.
const tidy = (html: string) =>
  html
    .replace(/<!--.*?-->/g, '')
    .replaceAll('/>', `>`)
    .replace(/<\/(path|input)>/g, '')
    .replace(/<(\w+)([^>]*)>/g, (_, tag, rest) => {
      const attributes = [...rest.matchAll(/([\w-]+)(?:="([^"]*)")?/gi)].map(
        ([, name, value = '']) => `${name.toLowerCase()}=${name === 'style' ? value.replace(/[ ;]/g, '') : value}`,
      );
      return `<${[tag, ...attributes.filter((attribute) => attribute !== 'autofocus=').sort()].join(' ')}>`;
    });

test('the React player works in Preact through preact/compat, with the same markup', async () => {
  Object.assign(globalThis, { document: { fullscreenEnabled: true } });
  const props = { animation: rocket, title: 'Moon', audio: {} as AudioContext, defaultMuted: true };
  const preact = renderToString(createElement(ReactPlayer as never, props));
  const vue = await renderVue(createSSRApp(VuePlayer, props));
  assert.match(preact, /<tspan fill-opacity="0">A rocket is only<\/tspan>/);
  assert.equal(tidy(preact), tidy(vue));
});
