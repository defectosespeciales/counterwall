const test = require('node:test');
const assert = require('node:assert/strict');
const { counterwallIsoSort: sort } = require('../js/board-iso.js');

const box = (name, x0, x1, y0, y1) => ({ name, box: { x0, x1, y0, y1 } });
const EYE = 2000; // la cámara, más allá de la esquina delantera
const bearing = (x, y) => (x - y) / (2 * EYE - x - y);
const names = (items) => sort(items, EYE).map((item) => item.name);

test('un muro tapa al peón de detrás y no al de delante', () => {
  const wall = box('muro', 1, 125, 58, 68);
  const back = box('detras', 10, 46, 10, 46), front = box('delante', 10, 46, 80, 116);
  for (const items of [[front, wall, back], [wall, back, front], [back, front, wall]]) {
    assert.deepEqual(names(items), ['detras', 'muro', 'delante']);
  }
});

test('el orden es correcto en partidas al azar', () => {
  const createEngine = require('../js/engine.js');
  const engine = createEngine();
  for (let game = 0; game < 200; game++) {
    const st = engine.newState(0), items = [];
    for (let tries = 0; tries < 200; tries++) {
      const s = Math.floor(Math.random() * 64), vertical = Math.random() < 0.5;
      if (!engine.wallFits(st, (vertical ? 200 : 100) + s)) continue;
      engine.setWall(st, (vertical ? 200 : 100) + s, true);
      const x = (s % 8) * 70 + 63, y = Math.floor(s / 8) * 70 + 63;
      const w = vertical ? 5 : 62, h = vertical ? 62 : 5;
      items.push(box(s, x - w, x + w, y - h, y + h));
    }
    const sorted = sort(items, EYE);
    assert.equal(sorted.length, items.length);
    sorted.forEach(({ box: a }, i) => sorted.slice(i + 1).forEach(({ box: b }) => {
      const overlap = bearing(a.x1, a.y0) > bearing(b.x0, b.y1) && bearing(b.x1, b.y0) > bearing(a.x0, a.y1);
      assert.ok(!overlap || a.x1 <= b.x0 || a.y1 <= b.y0);
    }));
  }
});
