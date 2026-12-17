import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateFootprint, GOOGLE_PROMPT_WH, PROMPT_TOKENS } from './footprint.mjs';

test('an empty feed burns nothing and never produces NaN', () => {
  for (const totals of [undefined, {}, { input: 'x', output: null }]) {
    const result = estimateFootprint(totals);
    assert.equal(result.wh, 0);
    assert.equal(result.liters, 0);
    assert.equal(result.grams, 0);
    assert.ok(Object.values(result.equivalents).every(value => value === 0));
  }
});

test('a median-sized prompt of input tokens reproduces Google\'s 0.24 Wh', () => {
  const result = estimateFootprint({ input: PROMPT_TOKENS.best });
  assert.ok(Math.abs(result.wh - GOOGLE_PROMPT_WH) < 1e-9);
  assert.ok(Math.abs(result.liters * 1000 - 0.26) < 1e-9, 'water scales to 0.26 mL');
});

test('output costs more than input, and a cached read costs less', () => {
  const input = estimateFootprint({ input: 1000 }).wh;
  assert.ok(estimateFootprint({ output: 1000 }).wh > input * 5);
  assert.ok(estimateFootprint({ cache_read: 1000 }).wh < input / 5);
});

test('the band brackets the estimate and the shares add up to the total', () => {
  const result = estimateFootprint({ input: 4e9, cache_read: 3e10, output: 5e8 });
  assert.ok(result.band.low < result.wh && result.wh < result.band.high);
  const shares = result.parts.reduce((sum, part) => sum + part.share, 0);
  const energy = result.parts.reduce((sum, part) => sum + part.wh, 0);
  assert.ok(Math.abs(shares - 1) < 1e-12);
  assert.ok(Math.abs(energy - result.wh) < 1e-6);
});

test('location-based carbon is higher than Google\'s market-based figure', () => {
  const result = estimateFootprint({ input: 1e6 });
  assert.ok(result.grams > result.gramsMarket * 2);
});
