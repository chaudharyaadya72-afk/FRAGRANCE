import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('checkout stays demo-only and uses the Vercel order endpoint', async () => {
  const html = await readFile(new URL('../dist/checkout/index.html', import.meta.url), 'utf8');
  assert.match(html, /Demo store — no real purchases or payments/);
  assert.match(html, /Place Demo Order/);
  assert.match(html, /Google Sheets/);
  assert.doesNotMatch(html, /formsubmit/i);
});

test('client waits for the Vercel order response', async () => {
  const script = await readFile(new URL('../dist/assets/app.js', import.meta.url), 'utf8');
  assert.match(script, /fetch\('\/api\/orders'/);
  assert.doesNotMatch(script, /googleusercontent\.com/);
});
