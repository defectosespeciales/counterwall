const test = require('node:test');
const assert = require('node:assert/strict');
const series = require('./match.js');

test('el nivel medio gana al fácil', (t) => {
  const wins = series('medium', 'easy', 40, 150);
  t.diagnostic(`medio contra fácil: ${wins}/40`);
  assert.ok(wins >= 30);
});