const test = require('node:test');
const assert = require('node:assert/strict');
const series = require('./match.js');

test('el nivel difícil gana al medio', (t) => {
  const wins = series('hard', 'medium', 12, 120);
  t.diagnostic(`difícil contra medio: ${wins}/12`);
  assert.ok(wins >= 8);
});