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

const luminance = (hex) => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

test('Search button label meets WCAG AA contrast (4.5:1) against its background', () => {
  const [a, b] = [luminance(prop('color')), luminance(prop('background'))];
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  assert.ok(ratio >= 4.5, 'contrast ratio ' + ratio.toFixed(2) + ' is below 4.5');
});
