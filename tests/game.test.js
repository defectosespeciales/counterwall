// Ejecutar con:  node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const createEngine = require('../js/engine.js');
const createAI = require('../js/ai.js');

const engine = createEngine();
const ai = createAI(engine);
const cell = (r, c) => r * 9 + c;
const H = (r, c) => 100 + r * 8 + c;
const V = (r, c) => 200 + r * 8 + c;
const sorted = (list) => [...list].sort((a, b) => a - b);

function position(p0, p1, walls = [], turn = 0) {
  const st = engine.newState(turn);
  st.pawns = [p0, p1];
  walls.forEach((w) => engine.setWall(st, w, true));
  return st;
}

test('posición inicial', () => {
  const st = engine.newState();
  assert.deepEqual(st.pawns, [cell(8, 4), cell(0, 4)]);
  assert.deepEqual(st.walls, [10, 10]);
  assert.deepEqual(sorted(engine.pawnMoves(st)), [cell(7, 4), cell(8, 3), cell(8, 5)]);
  assert.equal(engine.distance(st, 0), 8);
  assert.equal(engine.distance(st, 1), 8);
});

test('un muro cierra el paso a lo largo de dos casillas', () => {
  const st = position(cell(5, 4), cell(0, 0), [H(4, 4)]);
  assert.ok(!engine.pawnMoves(st).includes(cell(4, 4)));
  st.pawns[0] = cell(5, 5);
  assert.ok(!engine.pawnMoves(st).includes(cell(4, 5)));
  st.pawns[0] = cell(5, 6);
  assert.ok(engine.pawnMoves(st).includes(cell(4, 6)));
  const side = position(cell(4, 4), cell(0, 0), [V(4, 4)]);
  assert.ok(!engine.pawnMoves(side).includes(cell(4, 5)));
});

test('salto recto sobre el rival', () => {
  const st = position(cell(5, 4), cell(4, 4));
  assert.deepEqual(sorted(engine.pawnMoves(st)), sorted([cell(3, 4), cell(5, 3), cell(5, 5), cell(6, 4)]));
});

test('salto en diagonal con muro o borde detrás del rival', () => {
  const st = position(cell(5, 4), cell(4, 4), [H(3, 4)]);
  assert.deepEqual(sorted(engine.pawnMoves(st)),
    sorted([cell(4, 3), cell(4, 5), cell(5, 3), cell(5, 5), cell(6, 4)]));
  engine.setWall(st, V(4, 4), true); // cierra la derecha del rival
  assert.ok(!engine.pawnMoves(st).includes(cell(4, 5)));
  assert.ok(engine.pawnMoves(st).includes(cell(4, 3)));
  const edge = position(cell(1, 4), cell(0, 4));
  assert.ok(engine.pawnMoves(edge).includes(cell(0, 3)));
  assert.ok(engine.pawnMoves(edge).includes(cell(0, 5)));
});

test('no hay salto si un muro separa a los peones', () => {
  const st = position(cell(5, 4), cell(4, 4), [H(4, 4)]);
  assert.deepEqual(sorted(engine.pawnMoves(st)), sorted([cell(5, 3), cell(5, 5), cell(6, 4)]));
});

test('los muros no se cruzan ni se solapan', () => {
  const st = position(cell(8, 4), cell(0, 4), [H(4, 4)]);
  for (const w of [H(4, 4), H(4, 3), H(4, 5), V(4, 4)]) assert.equal(engine.wallStatus(st, w), 'overlap');
  for (const w of [H(4, 2), H(4, 6), V(3, 4), V(5, 4), V(4, 3)]) assert.equal(engine.wallStatus(st, w), 'ok');
});

test('no se puede encerrar a un jugador ni jugar sin muros', () => {
  const st = position(cell(8, 0), cell(0, 4), [H(7, 0)]);
  assert.equal(engine.wallStatus(st, V(7, 1)), 'blocks');
  assert.equal(engine.wallStatus(st, V(7, 2)), 'ok');
  st.walls[0] = 0;
  assert.equal(engine.wallStatus(st, V(7, 2)), 'empty');
});

test('gana quien llega al borde opuesto', () => {
  const st = position(cell(1, 0), cell(4, 4));
  engine.apply(st, cell(0, 0));
  assert.equal(st.winner, 0);
  assert.ok(!engine.isLegal(st, cell(5, 4)));
});

test('partidas al azar: siempre hay camino y jugada posible', () => {
  for (let g = 0; g < 150; g++) {
    const st = engine.newState(g % 2);
    const moves = [];
    for (let i = 0; i < 400 && st.winner < 0; i++) {
      const steps = engine.pawnMoves(st);
      assert.ok(steps.length > 0);
      assert.notEqual(st.pawns[0], st.pawns[1]);
      let move = steps[Math.floor(Math.random() * steps.length)];
      const wall = (Math.random() < 0.5 ? 100 : 200) + Math.floor(Math.random() * 64);
      if (Math.random() < 0.6 && engine.isLegal(st, wall)) move = wall;
      engine.apply(st, move);
      moves.push(move);
      assert.ok(engine.distance(st, 0) >= 0 && engine.distance(st, 1) >= 0);
    }
    assert.deepEqual(engine.replay(g % 2, moves), st);
  }
});

test('la IA gana en una jugada si puede y frena una derrota inmediata', () => {
  const win = position(cell(4, 0), cell(7, 4), [], 1);
  for (const level of ['easy', 'medium', 'hard']) {
    assert.ok(engine.isGoal(1, ai.choose(win, level, { timeMs: 100 })), level);
  }
  const danger = position(cell(1, 0), cell(4, 6), [], 1);
  for (const level of ['medium', 'hard']) {
    const st = position(cell(1, 0), cell(4, 6), [], 1);
    engine.apply(st, ai.choose(danger, level, { timeMs: 200 }));
    assert.ok(engine.distance(st, 0) > 1, level);
  }
});

/* Partida real en la que la IA, a tres pasos de la meta y sin muros, iba de una
   casilla a otra mientras el rival daba un paseo de 22 pasos y ganaba. */
test('la IA no va y viene cuando el rival pasea hasta la meta', () => {
  const moves = [13, 67, 22, 58, 31, 49, 112, 40, 49, 31, 58, 30, 110, 29, 108, 20, 218, 29, 234, 38, 141,
    47, 240, 46, 224, 37, 114, 28, 107, 19, 67, 160, 66, 158, 67, 18];
  for (const level of ['easy', 'medium', 'hard']) {
    const st = engine.replay(1, moves);
    const visits = { [st.pawns[1]]: 2 };
    let turns = 0;
    while (st.winner < 0) {
      if (st.turn === 1) {
        const move = ai.choose(st, level, { visits, timeMs: 200 });
        engine.apply(st, move);
        visits[move] = (visits[move] || 0) + 1;
        turns++;
      } else {
        const now = engine.distance(st, 0);
        engine.apply(st, engine.pawnMoves(st).find((to) => {
          const next = { ...st, pawns: [to, st.pawns[1]] };
          return engine.distance(next, 0) < now;
        }));
      }
    }
    assert.equal(st.winner, 1, level);
    assert.ok(turns <= 5, `${level}: ${turns} turnos`);
  }
});
