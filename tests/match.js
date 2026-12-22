// Enfrenta a dos niveles de la IA. Lo usan los archivos levels-*.test.js,
// que están separados para que Node los ejecute a la vez.
const assert = require('node:assert/strict');
const engine = require('../js/engine.js')();
const ai = require('../js/ai.js')(engine);

function match(levels, starter, timeMs) {
  const st = engine.newState(starter);
  const fresh = () => st.pawns.map((cell) => ({ [cell]: 1 }));
  let visits = fresh();
  for (let turn = 0; turn < 300 && st.winner < 0; turn++) {
    const player = st.turn;
    const move = ai.choose(st, levels[player], { visits: visits[player], timeMs });
    assert.ok(engine.isLegal(st, move), `jugada ilegal ${move}`);
    engine.apply(st, move);
    if (engine.isWall(move)) visits = fresh();
    else visits[player][move] = (visits[player][move] || 0) + 1;
  }
  assert.ok(st.winner >= 0, 'la partida termina');
  return st.winner;
}

/* Victorias de `strong`, alternando lado y quién empieza. */
module.exports = function series(strong, weak, games, timeMs) {
  let wins = 0;
  for (let g = 0; g < games; g++) {
    const side = g % 2;
    const levels = side === 0 ? [strong, weak] : [weak, strong];
    if (match(levels, (g >> 1) % 2, timeMs) === side) wins++;
  }
  return wins;
};