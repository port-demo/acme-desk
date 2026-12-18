// Regression guard for GHSA-mwv6-3258-q52c (CVE-2025-55184) and GHSA-w37m-7fhw-fmv9 (CVE-2025-55183):
// next 15.5.x is patched from 15.5.8 on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const installed = JSON.parse(readFileSync(new URL('../node_modules/next/package.json', import.meta.url), 'utf8')).version;
const [major, minor, patch] = installed.split('.').map((n) => parseInt(n, 10));

test('installed next is a patched 15.5.x release (>= 15.5.8)', () => {
  assert.equal(major, 15);
  assert.equal(minor, 5);
  assert.ok(patch >= 8, `next ${installed} is affected by GHSA-mwv6-3258-q52c / GHSA-w37m-7fhw-fmv9`);
});
