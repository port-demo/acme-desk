import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');
const rule = css.match(/\.btn-search\s*\{([^}]*)\}/)[1];
const prop = (name) => rule.match(new RegExp('(?:^|[;\\s])' + name + ':\\s*([^;]+)'))[1].trim().toLowerCase();

test('Search button label is visible: text color differs from background', () => {
  assert.notEqual(prop('color'), prop('background'));
});

test('Search button label is white on the blue background', () => {
  assert.equal(prop('color'), '#fff');
});
