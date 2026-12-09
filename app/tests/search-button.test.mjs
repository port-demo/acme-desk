import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');

test('search button text is readable against its background', () => {
  const rule = css.match(/\.btn-search\s*\{([^}]*)\}/);
  assert.ok(rule, '.btn-search rule exists');
  const color = rule[1].match(/(?:^|[;\s])color:\s*([^;]+);/)[1].trim().toLowerCase();
  const background = rule[1].match(/background:\s*([^;]+);/)[1].trim().toLowerCase();
  assert.notEqual(color, background);
});
