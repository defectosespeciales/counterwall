/*
 * Tableros SVG: dibujan el estado y traducen el puntero a casillas y ranuras.
 * No conocen las reglas; main.js decide qué hacer con cada gesto.
 * Aquí están la vista plana y el puntero, que comparte con board-iso.js.
 */

/* locate(event) da el punto en unidades de tablero, con (0, 0) en la esquina de
   la primera casilla; slack es cuánto se ensanchan las ranuras al apuntar. */
function createCounterwallPointer(locate, slack) {
  'use strict';

  const CELL = 56, GAP = 14, PITCH = CELL + GAP;
  const SIZE = 9 * CELL + 8 * GAP;

  const slotIndex = (v) => Math.max(0, Math.min(7, Math.round((v - CELL - GAP / 2) / PITCH)));

  function cellAt(event) {
    const { x, y } = locate(event);
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return null;
    return Math.floor((y + GAP / 2) / PITCH) * 9 + Math.floor((x + GAP / 2) / PITCH);
  }

  /* Muro más cercano con una orientación fija. */
  function nearestWall(event, vertical) {
    const { x, y } = locate(event);
    return (vertical ? 200 : 100) + slotIndex(y) * 8 + slotIndex(x);
  }

  /* Muro que corresponde a la ranura bajo el ratón, o null si está sobre una casilla. */
  function wallInGap(event, previous) {
    const { x, y } = locate(event);
    if (x < 0 || y < 0 || x > SIZE || y > SIZE) return null;
    const inGap = (v) => {
      const rest = v % PITCH;
      return (rest > CELL - slack && v < SIZE - CELL) || (rest < slack && v > CELL);
    };
    const gapX = inGap(x), gapY = inGap(y);
    if (!gapX && !gapY) return null;
    // En un cruce de ranuras se mantiene la orientación que se llevaba
    const vertical = gapX && gapY ? previous !== null && previous >= 200 : gapX;
    return nearestWall(event, vertical);
  }

  return { cellAt, nearestWall, wallInGap };
}

/* Corona del ganador, apoyada en el origen. */
const COUNTERWALL_CROWN = 'M-13 0L-16 -17L-7 -9L0 -21L7 -9L16 -17L13 0Z';

/* Al ganar, el color del vencedor inunda las casillas en anillos desde la suya. */
function counterwallFlood(root, cells, state) {
  const { winner } = state;
  for (const p of [0, 1]) root.classList.toggle(`won-${p}`, winner === p);
  if (winner < 0) return;
  const row = Math.floor(state.pawns[winner] / 9), column = state.pawns[winner] % 9;
  cells.forEach((node, i) => {
    const ring = Math.max(Math.abs(Math.floor(i / 9) - row), Math.abs((i % 9) - column));
    node.style.setProperty('--ring', ring);
    node.classList.toggle('odd', ring % 2 === 1);
  });
}

function createCounterwallBoard(svg, t) {
  'use strict';

  const CELL = 56, GAP = 14, PITCH = CELL + GAP;
  const SIZE = 9 * CELL + 8 * GAP;
  const SIDE = 22, RACK = 32;
  const LEFT = SIDE, TOP = SIDE + RACK;
  const WIDTH = SIZE + 2 * SIDE, HEIGHT = SIZE + 2 * TOP;
  const WALL = 2 * CELL + GAP;
  const RACK_SCALE = 0.42;

  const el = (tag, attrs = {}, parent) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (parent) parent.append(node);
    return node;
  };
  const cellX = (cell) => LEFT + (cell % 9) * PITCH + CELL / 2;
  const cellY = (cell) => TOP + Math.floor(cell / 9) * PITCH + CELL / 2;

  function slotTransform(move) {
    const s = move % 100;
    const x = LEFT + (s % 8) * PITCH + CELL + GAP / 2;
    const y = TOP + Math.floor(s / 8) * PITCH + CELL + GAP / 2;
    return `translate(${x}px, ${y}px) rotate(${move >= 200 ? 90 : 0}deg) scale(1)`;
  }
  function rackTransform(player, index) {
    const x = LEFT + (index + 0.5) * (SIZE / 10);
    const y = player === 0 ? HEIGHT - SIDE - 5 : SIDE + 5;
    return `translate(${x}px, ${y}px) rotate(0deg) scale(${RACK_SCALE})`;
  }
  const wallRect = (parent) => el('rect', {
    x: -WALL / 2, y: -GAP / 2, width: WALL, height: GAP, rx: 3,
  }, parent);

  /* ---------- Piezas fijas ---------- */
  const root = el('g', {}, svg);
  root.style.display = 'none';
  el('rect', { class: 'slab', width: WIDTH, height: HEIGHT, rx: 14 }, root);
  const cells = [];
  for (let i = 0; i < 81; i++) {
    const goal = i < 9 ? ' goal-0' : i >= 72 ? ' goal-1' : '';
    cells[i] = el('rect', {
      class: `cell${goal}`, x: cellX(i) - CELL / 2, y: cellY(i) - CELL / 2, width: CELL, height: CELL, rx: 5,
    }, root);
  }
  const targets = el('g', {}, root);

  const pawns = [0, 1].map((p) => {
    const g = el('g', { class: `pawn p${p}` }, root);
    const piece = el('g', { class: 'piece' }, g);
    el('circle', { class: 'halo', r: 25 }, piece);
    el('circle', { class: 'body', r: 20 }, piece);
    el('circle', { class: 'shine', cx: -6, cy: -6, r: 6 }, piece);
    el('path', { class: 'crown', d: COUNTERWALL_CROWN, transform: 'translate(0 -17)' }, piece);
    return g;
  });
  const walls = [0, 1].map((p) => Array.from({ length: 10 }, (_, i) => {
    const g = el('g', { class: `wall p${p}` }, root);
    wallRect(g);
    g.style.transform = rackTransform(p, i);
    return g;
  }));
  const ghost = el('g', { class: 'ghost' }, root);
  wallRect(ghost);
  ghost.style.display = 'none';

  /* ---------- Dibujo ---------- */
  /* view: { state, placed: [[muros del humano], [muros de la IA]], targets, last } */
  let pawnCells = [76, 4];
  function render(view) {
    const { state } = view;
    pawnCells = state.pawns;
    counterwallFlood(root, cells, state);
    pawns.forEach((g, p) => {
      g.style.transform = `translate(${cellX(state.pawns[p])}px, ${cellY(state.pawns[p])}px)`;
      g.classList.toggle('active', state.winner < 0 && state.turn === p);
      g.classList.toggle('winner', state.winner === p);
    });
    walls.forEach((list, p) => list.forEach((g, i) => {
      // Se gastan de derecha a izquierda para que el montón se vea menguar
      const order = 9 - i;
      const move = view.placed[p][order];
      g.style.transform = move === undefined ? rackTransform(p, i) : slotTransform(move);
      g.classList.toggle('last', move !== undefined && move === view.last);
    }));
    targets.replaceChildren();
    for (const cell of view.targets) {
      const g = el('g', {
        class: 'target', role: 'button', tabindex: 0, 'data-cell': cell,
        'aria-label': t('moveTo', Math.floor(cell / 9) + 1, (cell % 9) + 1),
      }, targets);
      el('rect', { x: cellX(cell) - CELL / 2, y: cellY(cell) - CELL / 2, width: CELL, height: CELL, rx: 5 }, g);
      el('circle', { cx: cellX(cell), cy: cellY(cell), r: 9 }, g);
    }
  }

  function showGhost(move, ok) {
    ghost.style.display = move === null ? 'none' : '';
    if (move === null) return;
    ghost.style.transform = slotTransform(move);
    ghost.classList.toggle('bad', !ok);
  }

  /* ---------- Puntero ---------- */
  function locate(event) {
    const box = svg.getBoundingClientRect();
    return {
      x: (event.clientX - box.left) * (WIDTH / box.width) - LEFT,
      y: (event.clientY - box.top) * (HEIGHT / box.height) - TOP,
    };
  }

  /* Dónde está un peón, en fracciones del ancho y del alto del tablero. */
  const pawnSpot = (p) => {
    const cell = pawnCells[p];
    return { x: cellX(cell) / WIDTH, y: cellY(cell) / HEIGHT };
  };

  function show(on) {
    root.style.display = on ? '' : 'none';
    if (on) svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
    else targets.replaceChildren();
  }

  return { render, showGhost, show, pawnSpot, ...createCounterwallPointer(locate, 4) };
}
