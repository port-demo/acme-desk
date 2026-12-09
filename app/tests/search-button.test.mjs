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

const hoverMatch = css.match(/\.btn-search:hover\s*\{([^}]*)\}/);
const hoverProp = (name) => {
  const m = hoverMatch[1].match(new RegExp('(?:^|[;\\s])' + name + ':\\s*([^;]+)'));
  return m ? m[1].trim().toLowerCase() : undefined;
};

test('Search button has a :hover style with a slightly lighter blue background', () => {
  assert.ok(hoverMatch, '.btn-search:hover rule is missing');
  const bg = hoverProp('background');
  assert.ok(bg, ':hover rule must set background');
  assert.notEqual(bg, prop('background'));
  assert.ok(luminance(bg) > luminance(prop('background')), ':hover background must be lighter');
});

test('Search button label stays white and readable on :hover', () => {
  assert.ok(hoverMatch, '.btn-search:hover rule is missing');
  const color = hoverProp('color') ?? prop('color');
  assert.equal(color, '#fff');
  const [a, b] = [luminance(color), luminance(hoverProp('background'))];
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  assert.ok(ratio >= 4.5, 'hover contrast ratio ' + ratio.toFixed(2) + ' is below 4.5');
});

test('Search button fades in its :hover style with a short transition', () => {
  const m = rule.match(/(?:^|[;\s])transition:\s*([^;]+)/);
  assert.ok(m, '.btn-search must define a transition');
  const value = m[1].trim().toLowerCase();
  assert.match(value, /background/);
  const secs = value.match(/(\d*\.?\d+)(ms|s)\b/);
  assert.ok(secs, 'transition needs a duration');
  const ms = secs[2] === 's' ? parseFloat(secs[1]) * 1000 : parseFloat(secs[1]);
  assert.ok(ms > 0 && ms <= 300, 'transition duration should be short (<= 300ms), got ' + ms + 'ms');
});
