/*
 * Reglas de Counterwall. Sin DOM: lo usan la interfaz, la IA y las pruebas.
 *
 * Todo vive dentro de una función para poder enviar su código a un Web Worker
 * incluso cuando el juego se abre con doble clic (file://).
 *
 * Casillas:  0..80  -> fila * 9 + columna (fila 0 arriba)
 * Jugadas:   0..80  -> mover el peón a esa casilla
 *            100+s  -> muro horizontal en la ranura s (0..63 = fila * 8 + columna)
 *            200+s  -> muro vertical en la ranura s
 * Jugadores: 0 = humano (sale de abajo, meta arriba), 1 = IA (al revés)
 */
function createCounterwallEngine() {
  'use strict';

  const N = 1, E = 2, S = 4, W = 8;
  const DIRS = [
    { bit: N, step: -9, sides: [E, W] },
    { bit: E, step: 1, sides: [N, S] },
    { bit: S, step: 9, sides: [E, W] },
    { bit: W, step: -1, sides: [N, S] },
  ];
  const STEP = { [N]: -9, [E]: 1, [S]: 9, [W]: -1 };
  const WALLS_PER_PLAYER = 10;

  const queue = new Uint8Array(81);
  const seen = new Uint32Array(81);
  const depth = new Uint8Array(81);
  let stamp = 0;

  function newState(starter = 0) {
    const block = new Uint8Array(81); // lados cerrados de cada casilla
    for (let i = 0; i < 9; i++) {
      block[i] |= N;
      block[72 + i] |= S;
      block[i * 9] |= W;
      block[i * 9 + 8] |= E;
    }
    return {
      pawns: [76, 4],
      walls: [WALLS_PER_PLAYER, WALLS_PER_PLAYER],
      h: new Uint8Array(64),
      v: new Uint8Array(64),
      block,
      turn: starter,
      winner: -1,
    };
  }

  const isWall = (move) => move >= 100;
  const isGoal = (player, cell) => (player === 0 ? cell < 9 : cell >= 72);

  /* Casillas a las que puede ir el peón de quien tiene el turno. */
  function pawnMoves(st) {
    const from = st.pawns[st.turn];
    const rival = st.pawns[1 - st.turn];
    const out = [];
    for (const { bit, step, sides } of DIRS) {
      if (st.block[from] & bit) continue;
      const to = from + step;
      if (to !== rival) {
        out.push(to);
      } else if (!(st.block[rival] & bit)) {
        out.push(rival + step); // salto recto
      } else {
        // Detrás del rival hay un muro o el borde: salto en diagonal
        for (const side of sides) {
          if (!(st.block[rival] & side)) out.push(rival + STEP[side]);
        }
      }
    }
    return out;
  }

  /* Pone o quita los cierres de un muro. Dos muros válidos nunca comparten
     lado, así que quitar uno no afecta a los demás. */
  function setWall(st, move, on) {
    const horizontal = move < 200;
    const s = move - (horizontal ? 100 : 200);
    const a = (s >> 3) * 9 + (s & 7);
    const b = st.block;
    if (horizontal) {
      st.h[s] = on ? 1 : 0;
      if (on) { b[a] |= S; b[a + 1] |= S; b[a + 9] |= N; b[a + 10] |= N; }
      else { b[a] &= ~S; b[a + 1] &= ~S; b[a + 9] &= ~N; b[a + 10] &= ~N; }
    } else {
      st.v[s] = on ? 1 : 0;
      if (on) { b[a] |= E; b[a + 9] |= E; b[a + 1] |= W; b[a + 10] |= W; }
      else { b[a] &= ~E; b[a + 9] &= ~E; b[a + 1] &= ~W; b[a + 10] &= ~W; }
    }
  }

  /* ¿Cabe el muro sin cruzarse ni solaparse con otro? */
  function wallFits(st, move) {
    const horizontal = move < 200;
    const s = move - (horizontal ? 100 : 200);
    if (st.h[s] || st.v[s]) return false;
    if (horizontal) {
      const c = s & 7;
      return !((c > 0 && st.h[s - 1]) || (c < 7 && st.h[s + 1]));
    }
    return !((s >= 8 && st.v[s - 8]) || (s < 56 && st.v[s + 8]));
  }

  /* Pasos mínimos hasta la meta sin contar peones; -1 si no hay camino. */
  function distance(st, player) {
    const start = st.pawns[player];
    if (isGoal(player, start)) return 0;
    const block = st.block;
    stamp++;
    let head = 0, tail = 0;
    queue[tail++] = start;
    seen[start] = stamp;
    depth[start] = 0;
    while (head < tail) {
      const cell = queue[head++];
      const next = depth[cell] + 1;
      const closed = block[cell];
      for (let i = 0; i < 4; i++) {
        if (closed & (1 << i)) continue;
        const to = cell + (i === 0 ? -9 : i === 1 ? 1 : i === 2 ? 9 : -1);
        if (seen[to] === stamp) continue;
        if (isGoal(player, to)) return next;
        seen[to] = stamp;
        depth[to] = next;
        queue[tail++] = to;
      }
    }
    return -1;
  }

  /* 'ok' o el motivo por el que no se puede colocar el muro. */
  function wallStatus(st, move) {
    if (st.walls[st.turn] <= 0) return 'empty';
    if (!wallFits(st, move)) return 'overlap';
    setWall(st, move, true);
    const open = distance(st, 0) >= 0 && distance(st, 1) >= 0;
    setWall(st, move, false);
    return open ? 'ok' : 'blocks';
  }

  function isLegal(st, move) {
    if (st.winner >= 0 || !Number.isInteger(move)) return false;
    if (move >= 0 && move < 81) return pawnMoves(st).includes(move);
    if ((move >= 100 && move < 164) || (move >= 200 && move < 264)) {
      return wallStatus(st, move) === 'ok';
    }
    return false;
  }

  /* Aplica una jugada ya validada. */
  function apply(st, move) {
    const me = st.turn;
    if (isWall(move)) {
      setWall(st, move, true);
      st.walls[me]--;
    } else {
      st.pawns[me] = move;
      if (isGoal(me, move)) st.winner = me;
    }
    st.turn = 1 - me;
  }

  /* Reconstruye una partida desde su lista de jugadas; null si alguna es ilegal. */
  function replay(starter, moves) {
    const st = newState(starter);
    for (const move of moves) {
      if (!isLegal(st, move)) return null;
      apply(st, move);
    }
    return st;
  }

  return {
    WALLS_PER_PLAYER, newState, isWall, isGoal, pawnMoves, setWall, wallFits,
    distance, wallStatus, isLegal, apply, replay,
  };
}

if (typeof module !== 'undefined') module.exports = createCounterwallEngine;
