/*
 * IA de Counterwall.
 *   easy   -> avanza por el camino corto y a veces pone un muro o se despista
 *   medium -> minimax con poda alfa-beta, 2 jugadas de profundidad
 *   hard   -> lo mismo, profundizando mientras quede tiempo
 *
 * choose(state, level, { visits, timeMs }) devuelve una jugada (ver engine.js).
 * visits: { casilla: veces } con las casillas que ha pisado el peón que juega
 * desde el último muro, para que la IA no vaya y venga.
 */
function createCounterwallAI(engine) {
  'use strict';

  const WIN = 10000;
  const INF = 1e6;
  const MAX_PLY = 24;
  // wallValue: cuánto vale guardar un muro (10 = un paso de ventaja). Con 9 el nivel
  // difícil gana claramente más partidas que con 3, que gasta los muros enseguida.
  const LEVELS = {
    medium: { maxDepth: 2, timeMs: 1500, wallValue: 6 },
    hard: { maxDepth: 16, timeMs: 2000, wallValue: 9 },
  };

  // La búsqueda ve que cada avance tendrá un muro por respuesta y, como no ve más
  // allá, prefería esperar yendo de lado a lado mientras el rival paseaba hasta su
  // meta. Esperar no quita la amenaza, así que un paso que no acerca a la meta tiene
  // que compensar STALL, y volver a una casilla ya pisada, además REVISIT cada vez.
  const STALL = 40;
  const REVISIT = 60;

  /* ---------- Tabla de transposición ---------- */
  const TT_SIZE = 1 << 18;
  const ttLock = new Int32Array(TT_SIZE);
  const ttScore = new Int32Array(TT_SIZE);
  const ttMove = new Int16Array(TT_SIZE);
  const ttDepth = new Int8Array(TT_SIZE);
  const ttFlag = new Uint8Array(TT_SIZE); // 0 vacía, 1 exacta, 2 mínimo, 3 máximo

  const rnd = () => (Math.random() * 4294967296) | 0;
  const table = (n) => Int32Array.from({ length: n }, rnd);
  // Dos claves independientes: una para el índice y otra para verificar
  const Z = [0, 1].map(() => ({
    pawn: [table(81), table(81)],
    wall: table(264),
    left: [table(11), table(11)],
    turn: rnd(),
  }));

  /* ---------- Memoria por nivel del árbol ---------- */
  const plies = Array.from({ length: MAX_PLY + 1 }, () => ({
    move: new Int16Array(140),
    order: new Int32Array(140),
    dMe: new Int16Array(140),
    dOpp: new Int16Array(140),
    cuts: [new Uint8Array(264), new Uint8Array(264)],
    field: [new Uint8Array(81), new Uint8Array(81)],
  }));
  const queue = new Uint8Array(81);

  let st, wallValue, deadline, nodes, aborted, keyA, keyB;

  /* Distancia de cada casilla a la meta del jugador (255 = sin camino). */
  function fillField(player, field) {
    field.fill(255);
    let head = 0, tail = 0;
    const base = player === 0 ? 0 : 72;
    for (let i = 0; i < 9; i++) { field[base + i] = 0; queue[tail++] = base + i; }
    while (head < tail) {
      const cell = queue[head++];
      const next = field[cell] + 1;
      const closed = st.block[cell];
      if (!(closed & 1) && field[cell - 9] === 255) { field[cell - 9] = next; queue[tail++] = cell - 9; }
      if (!(closed & 2) && field[cell + 1] === 255) { field[cell + 1] = next; queue[tail++] = cell + 1; }
      if (!(closed & 4) && field[cell + 9] === 255) { field[cell + 9] = next; queue[tail++] = cell + 9; }
      if (!(closed & 8) && field[cell - 1] === 255) { field[cell - 1] = next; queue[tail++] = cell - 1; }
    }
  }

  /* Marca los muros que cortarían un camino mínimo. Un muro sin marcar deja ese
     camino intacto: ni cambia la distancia ni puede encerrar al jugador. */
  function markCuts(player, field, cuts) {
    cuts.fill(0);
    let cell = st.pawns[player];
    while (field[cell] > 0) {
      const closed = st.block[cell];
      const want = field[cell] - 1;
      const r = (cell / 9) | 0, c = cell % 9;
      const up = !(closed & 1) && field[cell - 9] === want;
      const down = !(closed & 4) && field[cell + 9] === want;
      if (up || down) {
        const row = up ? r - 1 : r;
        if (c > 0) cuts[100 + row * 8 + c - 1] = 1;
        if (c < 8) cuts[100 + row * 8 + c] = 1;
        cell += up ? -9 : 9;
      } else {
        const right = !(closed & 2) && field[cell + 1] === want;
        const col = right ? c : c - 1;
        if (r > 0) cuts[200 + (r - 1) * 8 + col] = 1;
        if (r < 8) cuts[200 + r * 8 + col] = 1;
        cell += right ? 1 : -1;
      }
    }
  }

  /* Valor para quien tiene el turno. */
  function evaluate(dMe, dOpp, wMe, wOpp) {
    let score = (dOpp - dMe) * 10 + 5 + (wMe - wOpp) * wallValue;
    // Si el rival ya no puede frenarme, manda la carrera
    if (wOpp === 0 && dMe <= dOpp) score += 150;
    if (wMe === 0 && dOpp < dMe) score -= 150;
    return score;
  }

  const near = (cell, s, radius) => {
    const dr = (s >> 3) + 0.5 - ((cell / 9) | 0);
    const dc = (s & 7) + 0.5 - (cell % 9);
    return Math.abs(dr) < radius && Math.abs(dc) < radius;
  };

  function touchesWall(s) {
    const r = s >> 3, c = s & 7;
    for (let y = Math.max(0, r - 1); y <= Math.min(7, r + 1); y++) {
      for (let x = Math.max(0, c - 1); x <= Math.min(7, c + 1); x++) {
        if (st.h[y * 8 + x] || st.v[y * 8 + x]) return true;
      }
    }
    return false;
  }

  /* Rellena las jugadas candidatas del nivel `ply` y devuelve cuántas hay. */
  function generate(ply, depth, hint) {
    const P = plies[ply];
    const me = st.turn, opp = 1 - me;
    fillField(me, P.field[me]);
    fillField(opp, P.field[opp]);
    const dMe = P.field[me][st.pawns[me]];
    const dOpp = P.field[opp][st.pawns[opp]];
    let n = 0;

    for (const to of engine.pawnMoves(st)) {
      const d = P.field[me][to];
      P.move[n] = to;
      P.dMe[n] = d;
      P.dOpp[n] = dOpp;
      P.order[n] = to === hint ? INF : (dMe - d) * 10 + 4;
      n++;
    }

    if (st.walls[me] > 0) {
      const cutMe = P.cuts[me], cutOpp = P.cuts[opp];
      markCuts(me, P.field[me], cutMe);
      markCuts(opp, P.field[opp], cutOpp);
      const root = ply === 0;
      for (let base = 100; base <= 200; base += 100) {
        for (let s = 0; s < 64; s++) {
          const move = base + s;
          if (!cutOpp[move]) {
            // Muros que no estorban ahora: solo los que preparan algo cercano
            if (depth <= 1) continue;
            const useful = near(st.pawns[opp], s, root ? 3 : 2) ||
              near(st.pawns[me], s, 2) || (root && touchesWall(s));
            if (!useful) continue;
          }
          if (!engine.wallFits(st, move)) continue;
          let nMe = dMe, nOpp = dOpp;
          if (cutMe[move] || cutOpp[move]) {
            engine.setWall(st, move, true);
            if (cutMe[move]) nMe = engine.distance(st, me);
            if (cutOpp[move]) nOpp = engine.distance(st, opp);
            engine.setWall(st, move, false);
            if (nMe < 0 || nOpp < 0) continue; // encerraría a alguien
          }
          P.move[n] = move;
          P.dMe[n] = nMe;
          P.dOpp[n] = nOpp;
          P.order[n] = move === hint ? INF : (nOpp - dOpp - nMe + dMe) * 10 - 3;
          n++;
        }
      }
    }
    return n;
  }

  /* Trae al puesto i la mejor jugada que quede por mirar. */
  function pick(P, i, n) {
    let best = i;
    for (let j = i + 1; j < n; j++) if (P.order[j] > P.order[best]) best = j;
    if (best === i) return;
    for (const arr of [P.move, P.order, P.dMe, P.dOpp]) {
      const tmp = arr[i]; arr[i] = arr[best]; arr[best] = tmp;
    }
  }

  function hashTurn() { keyA ^= Z[0].turn; keyB ^= Z[1].turn; }
  function hashPawn(p, cell) { keyA ^= Z[0].pawn[p][cell]; keyB ^= Z[1].pawn[p][cell]; }
  function hashWall(p, move, before) {
    keyA ^= Z[0].wall[move] ^ Z[0].left[p][before] ^ Z[0].left[p][before - 1];
    keyB ^= Z[1].wall[move] ^ Z[1].left[p][before] ^ Z[1].left[p][before - 1];
  }

  /* Juega, evalúa la rama y deshace. Valor para quien ha jugado. */
  function tryMove(move, dMe, dOpp, depth, alpha, beta, ply) {
    const me = st.turn, opp = 1 - me;
    const wall = move >= 100;
    if (!wall && engine.isGoal(me, move)) return WIN - ply;
    if (depth <= 1) {
      return -evaluate(dOpp, dMe, st.walls[opp], st.walls[me] - (wall ? 1 : 0));
    }
    const from = st.pawns[me];
    const a = keyA, b = keyB;
    if (wall) {
      hashWall(me, move, st.walls[me]);
      engine.setWall(st, move, true);
      st.walls[me]--;
    } else {
      hashPawn(me, from);
      hashPawn(me, move);
      st.pawns[me] = move;
    }
    hashTurn();
    st.turn = opp;
    const score = -search(depth - 1, -beta, -alpha, ply);
    st.turn = me;
    if (wall) {
      engine.setWall(st, move, false);
      st.walls[me]++;
    } else {
      st.pawns[me] = from;
    }
    keyA = a;
    keyB = b;
    return score;
  }

  function search(depth, alpha, beta, ply) {
    if ((++nodes & 255) === 0 && performance.now() > deadline) aborted = true;
    if (aborted) return 0;

    const slot = keyA & (TT_SIZE - 1);
    let hint = -1;
    if (ttFlag[slot] && ttLock[slot] === keyB) {
      hint = ttMove[slot];
      const score = ttScore[slot];
      // Las victorias dependen de la distancia a la raíz: no se reutilizan
      if (ttDepth[slot] >= depth && Math.abs(score) < WIN - 100) {
        const flag = ttFlag[slot];
        if (flag === 1 || (flag === 2 && score >= beta) || (flag === 3 && score <= alpha)) return score;
      }
    }

    const P = plies[ply];
    const n = generate(ply, depth, hint);
    let best = -INF, bestMove = -1;
    const alpha0 = alpha;
    for (let i = 0; i < n; i++) {
      pick(P, i, n);
      const score = tryMove(P.move[i], P.dMe[i], P.dOpp[i], depth, alpha, beta, ply + 1);
      if (aborted) return 0;
      if (score > best) { best = score; bestMove = P.move[i]; }
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }
    ttLock[slot] = keyB;
    ttScore[slot] = best;
    ttMove[slot] = bestMove;
    ttDepth[slot] = depth;
    ttFlag[slot] = best <= alpha0 ? 3 : best >= beta ? 2 : 1;
    return best;
  }

  function think({ maxDepth, wallValue: value }, timeMs, visits) {
    wallValue = value;
    deadline = performance.now() + timeMs;
    nodes = 0;
    aborted = false;
    keyA = 0;
    keyB = 0;
    ttFlag.fill(0);
    const me = st.turn;
    const dNow = engine.distance(st, me);
    let bestMove = -1, info = { depth: 0, score: 0 };

    for (let depth = 1; depth <= maxDepth; depth++) {
      const P = plies[0];
      // En la raíz se miran siempre todas las candidatas, también con depth 1
      const n = generate(0, Math.max(depth, 2), bestMove);
      // Un poco de azar entre jugadas iguales, para que no se repitan partidas
      for (let i = 0; i < n; i++) if (P.order[i] !== INF) P.order[i] = P.order[i] * 8 + Math.floor(Math.random() * 8);
      let alpha = -INF, iterMove = -1;
      for (let i = 0; i < n; i++) {
        pick(P, i, n);
        const move = P.move[i];
        let penalty = 0;
        if (move < 100 && !engine.isGoal(me, move)) {
          penalty = REVISIT * (visits[move] || 0) + (P.dMe[i] >= dNow ? STALL : 0);
        }
        const score = tryMove(move, P.dMe[i], P.dOpp[i], depth, alpha + penalty, INF, 1) - penalty;
        if (aborted) break;
        if (score > alpha) { alpha = score; iterMove = move; }
      }
      // La primera que se mira es la mejor anterior, así que un resultado
      // parcial nunca es peor que el de la vuelta pasada
      if (iterMove >= 0) { bestMove = iterMove; info = { depth, score: alpha }; }
      if (aborted || Math.abs(alpha) > WIN - 100) break;
    }
    return { move: bestMove, ...info, nodes };
  }

  const sample = (list) => list[Math.floor(Math.random() * list.length)];

  function easyMove() {
    const me = st.turn, opp = 1 - me;
    const steps = engine.pawnMoves(st);
    const winning = steps.find((to) => engine.isGoal(me, to));
    if (winning !== undefined) return winning;

    const dMe = engine.distance(st, me), dOpp = engine.distance(st, opp);
    // Con el rival a punto de llegar casi siempre reacciona; antes, solo a veces
    if (st.walls[me] > 0 && dOpp <= dMe && Math.random() < (dOpp <= 2 ? 0.8 : 0.4)) {
      const useful = [];
      for (let base = 100; base <= 200; base += 100) {
        for (let s = 0; s < 64; s++) {
          if (engine.wallStatus(st, base + s) !== 'ok') continue;
          engine.setWall(st, base + s, true);
          if (engine.distance(st, opp) > dOpp && engine.distance(st, me) <= dMe) useful.push(base + s);
          engine.setWall(st, base + s, false);
        }
      }
      if (useful.length) return sample(useful);
    }
    if (dMe > 3 && Math.random() < 0.15) return sample(steps); // cerca de la meta no se despista

    const field = plies[0].field[me];
    fillField(me, field);
    const shortest = Math.min(...steps.map((to) => field[to]));
    return sample(steps.filter((to) => field[to] === shortest));
  }

  function analyse(state, level, options = {}) {
    st = {
      pawns: [...state.pawns],
      walls: [...state.walls],
      h: Uint8Array.from(state.h),
      v: Uint8Array.from(state.v),
      block: Uint8Array.from(state.block),
      turn: state.turn,
      winner: -1,
    };
    if (level === 'easy') return { move: easyMove() };
    const cfg = LEVELS[level];
    return think(cfg, options.timeMs || cfg.timeMs, options.visits || {});
  }

  return { analyse, choose: (state, level, options) => analyse(state, level, options).move };
}

if (typeof module !== 'undefined') module.exports = createCounterwallAI;
