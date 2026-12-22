/*
 * Tablero en vista isométrica con una ligera perspectiva. Misma interfaz que board.js.
 *
 * Se trabaja en unidades de tablero (x = columnas, y = filas, z = altura, con
 * z = 0 en la cara superior de las casillas) y se proyecta a pantalla girando
 * 45°. Las columnas crecen hacia abajo a la derecha y las filas hacia abajo a la
 * izquierda, así que la meta del humano queda arriba a la derecha.
 *
 * Todo son colores sólidos. Para que los muros no escondan el juego, WALL_H es
 * lo bastante baja como para que el centro de cada casilla quede siempre a la vista.
 */

/* Ordena piezas de atrás hacia delante. Cada una lleva box: { x0, x1, y0, y1 }.
   La cámara está sobre el punto (eye, eye), más allá de la esquina delantera. */
function counterwallIsoSort(items, eye) {
  const bearing = (x, y) => (x - y) / (2 * eye - x - y);
  const isBehind = (a, b) => {
    // Si no coinciden en horizontal en la pantalla, no pueden taparse
    if (bearing(a.x1, a.y0) <= bearing(b.x0, b.y1) || bearing(b.x1, b.y0) <= bearing(a.x0, a.y1)) return false;
    if (a.x1 <= b.x0 || a.y1 <= b.y0) return true;
    if (b.x1 <= a.x0 || b.y1 <= a.y0) return false;
    return a.x0 + a.x1 + a.y0 + a.y1 < b.x0 + b.x1 + b.y0 + b.y1;
  };
  const sorted = [], seen = new Set();
  const visit = (item) => {
    if (seen.has(item)) return;
    seen.add(item);
    for (const other of items) if (other !== item && isBehind(other.box, item.box)) visit(other);
    sorted.push(item);
  };
  items.forEach(visit);
  return sorted;
}

function createCounterwallIsoBoard(svg, t) {
  'use strict';

  const CELL = 56, GAP = 14, PITCH = CELL + GAP;
  const SIZE = 9 * CELL + 8 * GAP;
  const WALL = 2 * CELL + GAP, WALL_W = 10, WALL_H = 24;
  const GROOVE = 7;                              // hondura de las ranuras
  const SIDE = 21, TRAY = 29, LIP = 8;           // hueco hasta la bandeja de muros, bandeja y borde exterior
  const THICK = 24;
  const OUT = SIDE + TRAY + LIP;

  /* ---------- Proyección ---------- */
  const TILT = 0.65;                             // seno de la elevación de la cámara
  const AX = Math.SQRT1_2, AZ = Math.sqrt(1 - TILT * TILT);
  const FAR = 3200;                              // distancia de la cámara: cuanto menor, más perspectiva
  const MID = SIZE / 2;                          // la cámara apunta al centro del tablero
  const EYE = MID + FAR * AZ * AX;

  /* Punto en pantalla y escala a la que se ve lo que hay en él. */
  function project(x, y, z = 0) {
    const across = (x - y) * AX, near = (x + y - 2 * MID) * AX;
    const scale = FAR / (FAR - near * AZ - z * TILT);
    return [across * scale, (near * TILT - z * AZ) * scale, scale];
  }
  function unproject(sx, sy) {
    const near = (sy * FAR) / (TILT * FAR + sy * AZ);
    const across = sx * (1 - (near * AZ) / FAR);
    return { x: MID + (near + across) * AX, y: MID + (near - across) * AX };
  }

  /* Transformaciones CSS para poner en (x, y, z) algo dibujado alrededor del origen:
     una figura de pie o una marca pintada en el suelo. */
  function standing(x, y, z = 0) {
    const [sx, sy, scale] = project(x, y, z);
    return `translate(${sx}px, ${sy}px) scale(${scale})`;
  }
  function lying(x, y) {
    const [sx, sy] = project(x, y), [ax, ay] = project(x + 1, y), [bx, by] = project(x, y + 1);
    return `matrix(${[ax - sx, ay - sy, bx - sx, by - sy, sx, sy].map((v) => v.toFixed(5)).join(',')})`;
  }

  const el = (tag, attrs = {}, parent) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (parent) parent.append(node);
    return node;
  };
  const path = (points) => `M${points.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}Z`;
  const cellX = (cell) => (cell % 9) * PITCH + CELL / 2;
  const cellY = (cell) => Math.floor(cell / 9) * PITCH + CELL / 2;
  const goalClass = (cell) => (cell < 9 ? ' goal-0' : cell >= 72 ? ' goal-1' : '');

  /* Bloque de esquinas redondeadas: cara superior y las dos caras visibles. */
  function prism({ x0, x1, y0, y1 }, radius, z0, z1, place = project) {
    const STEPS = 8, half = STEPS / 2;
    const corner = (cx, cy, middle) => Array.from({ length: STEPS + 1 }, (_, i) => {
      const a = (middle - 45 + (90 * i) / STEPS) * (Math.PI / 180);
      return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
    });
    const right = corner(x1 - radius, y0 + radius, -45);
    const front = corner(x1 - radius, y1 - radius, 45);
    const left = corner(x0 + radius, y1 - radius, 135);
    const back = corner(x0 + radius, y0 + radius, 225);
    const face = (edge) => path([
      ...edge.map(([x, y]) => place(x, y, z1)),
      ...edge.reverse().map(([x, y]) => place(x, y, z0)),
    ]);
    return {
      top: path([...right, ...front, ...left, ...back].map(([x, y]) => place(x, y, z1))),
      right: face([...right.slice(half), ...front.slice(0, half + 1)]),
      left: face([...front.slice(half), ...left.slice(0, half + 1)]),
    };
  }
  const cellBox = (cell) => ({
    x0: cellX(cell) - CELL / 2, x1: cellX(cell) + CELL / 2, y0: cellY(cell) - CELL / 2, y1: cellY(cell) + CELL / 2,
  });
  const patch = (attrs, box, radius, parent) => el('path', { ...attrs, d: prism(box, radius, 0, 0).top }, parent);
  function drawPrism(parent, shape) {
    for (const side of ['left', 'right', 'top']) el('path', { class: side, d: shape[side] }, parent);
  }

  /* ---------- Piezas fijas ---------- */
  const root = el('g', { class: 'iso' }, svg);
  root.style.display = 'none';

  const slabBox = { x0: -OUT, x1: SIZE + OUT, y0: -OUT, y1: SIZE + OUT };
  drawPrism(el('g', { class: 'iso-slab' }, root), prism(slabBox, 16, -GROOVE - THICK, 0));
  patch({ class: 'iso-groove' }, { x0: -6, x1: SIZE + 6, y0: -6, y1: SIZE + 6 }, 8, root);
  for (const y of [-SIDE - TRAY, SIZE + SIDE]) {
    patch({ class: 'iso-tray' }, { x0: -SIDE - TRAY, x1: SIZE + SIDE + TRAY, y0: y, y1: y + TRAY }, 5, root);
  }
  const cells = [];
  for (let i = 0; i < 81; i++) {
    cells[i] = el('g', { class: `iso-cell${goalClass(i)}` }, root);
    drawPrism(cells[i], prism(cellBox(i), 5, -GROOVE, 0));
  }

  /* Capas, de abajo arriba: sombras, casillas marcadas, aros, piezas y muros en vuelo */
  const ground = el('g', {}, root);
  const shades = el('g', {}, ground);
  const pawnShades = [0, 1].map(() => el('circle', { class: 'iso-shade', cx: 8, r: 17 }, el('g', {}, ground)));
  const targets = el('g', {}, ground);
  const halos = [0, 1].map((p) => el('circle', { class: `iso-halo p${p}`, r: 23 }, el('g', {}, ground)));
  const pieces = el('g', {}, root);
  const air = el('g', {}, root);

  /* ---------- Peones ---------- */
  const FIGURE = [
    ['base', 'M-18 -5V0A18 11.7 0 0 0 18 0V-5Z'],
    ['dark', 'M4 11.4A18 11.7 0 0 0 18 0V-5L4 6.4Z'],
    ['light', 'M-18 -5A18 11.7 0 0 1 18 -5A18 11.7 0 0 1 -18 -5Z'],
    ['base', 'M-14 -6C-12 -16 -7 -21 -6 -33H6C7 -21 12 -16 14 -6A14 9 0 0 1 -14 -6Z'],
    ['dark', 'M2 -33H6C7 -21 12 -16 14 -6A14 9 0 0 1 4 2.6C6 -9 2 -18 2 -33Z'],
    ['base', 'M-10 -33A10 5.5 0 0 1 10 -33V-31A10 5.5 0 0 1 -10 -31Z'],
    ['dark', 'M2 -27.6V-31H10A10 5.5 0 0 1 2 -25.6Z'],
    ['base', 'M-12 -45A12 12 0 0 1 12 -45A12 12 0 0 1 -12 -45Z'],
    ['dark', 'M4 -56.3A12 12 0 0 1 -3 -33.4A15 15 0 0 0 4 -56.3Z'],
    ['light', 'M-8 -47A5.5 5.5 0 0 1 -2.5 -52.5A3 3 0 0 1 -2 -48.5A4 4 0 0 0 -4.5 -46A2 2 0 0 1 -8 -47Z'],
  ];
  const pawns = [0, 1].map((p) => {
    const node = el('g', { class: `iso-pawn p${p}` }, pieces);
    const figure = el('g', { class: 'figure' }, node);
    for (const [tone, d] of FIGURE) if (tone === 'base') el('path', { class: 'edge', d }, figure);
    for (const [tone, d] of FIGURE) el('path', { class: tone, d }, figure);
    el('path', { class: 'crown', d: COUNTERWALL_CROWN, transform: 'translate(0 -53)' }, figure);
    return { node, cell: null, box: null };
  });

  /* ---------- Muros ---------- */
  /* Sitio de un muro: centro y orientación. */
  function slotPlace(move) {
    const s = move % 100;
    return {
      x: (s % 8) * PITCH + CELL + GAP / 2,
      y: Math.floor(s / 8) * PITCH + CELL + GAP / 2,
      vertical: move >= 200,
    };
  }
  /* En la bandeja van en dos filas de cinco, a tamaño real. */
  function trayPlace(player, index) {
    const start = player === 0 ? SIZE + SIDE : -SIDE - TRAY;
    return {
      x: MID + ((index % 5) - 2) * (WALL + 6),
      y: start + 8 + Math.floor(index / 5) * 13,
      vertical: false,
    };
  }
  const wallBox = ({ x, y, vertical }) => {
    const a = WALL / 2 - 1, b = WALL_W / 2;
    const [w, h] = vertical ? [b, a] : [a, b];
    return { x0: x - w, x1: x + w, y0: y - h, y1: y + h };
  };
  /* El muro se dibuja alrededor de su centro para poder moverlo entero. */
  function setWall(wall, place) {
    const [cx, cy, scale] = project(place.x, place.y);
    wall.at = place;
    wall.box = wallBox(place);
    wall.node.style.transform = standing(place.x, place.y);
    const shape = prism(wall.box, 1.5, -2, WALL_H, (x, y, z) => {
      const [sx, sy] = project(x, y, z);
      return [(sx - cx) / scale, (sy - cy) / scale];
    });
    for (const face of wall.node.children) face.setAttribute('d', shape[face.getAttribute('class')]);
  }
  function makeWall(className, parent) {
    const node = el('g', { class: className }, parent);
    for (const side of ['left', 'right', 'top']) el('path', { class: side }, node);
    return { node, at: null, box: null, flying: false };
  }
  const walls = [0, 1].map((p) => Array.from({ length: 10 }, () => makeWall(`iso-wall p${p}`, pieces)));
  const ghost = makeWall('iso-wall iso-ghost', pieces);
  let ghostState = 'hidden';                     // 'hidden', 'ok' o 'bad'

  /* ---------- Animación ---------- */
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* Lleva un nodo de un sitio a otro describiendo un arco, con alturas en unidades
     de tablero; pose es standing o lying. */
  function travel(node, pose, from, to, { arc = 0, rise = 0, ms }) {
    const frames = Array.from({ length: 17 }, (_, i) => {
      const k = i / 16, e = k * k * (3 - 2 * k);
      return {
        transform: pose(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e, arc * 4 * e * (1 - e) + rise * e),
      };
    });
    return node.animate(frames, { duration: ms });
  }
  const halt = (node) => node.getAnimations().forEach((animation) => animation.cancel());

  function flyWall(wall, from) {
    const { x, y } = wall.at;
    wall.flying = true;
    travel(wall.node, standing, from, wall.at, { arc: 66, rise: 40, ms: 420 }).onfinish = () => {
      // Al caer ya ocupa su sitio entre las demás piezas
      wall.flying = false;
      arrange();
      wall.node.animate(
        [{ transform: standing(x, y, 40), easing: 'ease-in' }, { transform: standing(x, y) }],
        { duration: 130 },
      );
    };
  }

  /* Coloca cada pieza por delante de las que tiene detrás. */
  function arrange() {
    const all = [...pawns, ...walls.flat()];
    const settled = all.filter((item) => !item.flying);
    if (ghostState === 'ok') settled.push(ghost);
    const order = counterwallIsoSort(settled, EYE).map((item) => item.node);
    if (ghostState !== 'ok') order.push(ghost.node); // la que no cabe se ve entera
    for (const item of all) if (item.flying && item.node.parentNode !== air) air.append(item.node);
    order.forEach((node, i) => {
      if (pieces.children[i] !== node) pieces.insertBefore(node, pieces.children[i] || null);
    });
  }

  /* ---------- Dibujo ---------- */
  let still = true;                              // al mostrarse, las piezas aparecen ya en su sitio
  let targetCells = [];

  function movePawn(pawn, p, cell, rivalCell) {
    const before = pawn.cell;
    if (before === cell) return;
    const x = cellX(cell), y = cellY(cell);
    const marks = [halos[p], pawnShades[p]].map((mark) => mark.parentNode);
    pawn.cell = cell;
    pawn.node.style.transform = standing(x, y);
    for (const mark of marks) mark.style.transform = lying(x, y);
    pawnShades[p].setAttribute('class', `iso-shade${goalClass(cell)}`);
    pawn.box = { x0: x - 18, x1: x + 18, y0: y - 18, y1: y + 18 };
    for (const node of [pawn.node, ...marks]) halt(node);
    if (still || before === null || calm.matches) return;

    const bx = cellX(before), by = cellY(before);
    const jump = Math.abs(bx - x) + Math.abs(by - y) > PITCH;
    const ms = jump ? 520 : 360;
    const from = { x: bx, y: by }, to = { x, y };
    travel(pawn.node, standing, from, to, { arc: jump ? 82 : 21, ms });
    for (const mark of marks) travel(mark, lying, from, to, { ms });
    // En un paso corto se ordena por todo el recorrido, que nunca atraviesa muros
    if (!jump && before !== rivalCell) {
      pawn.box = {
        x0: Math.min(x, bx) - 18, x1: Math.max(x, bx) + 18, y0: Math.min(y, by) - 18, y1: Math.max(y, by) + 18,
      };
    }
  }

  function render(view) {
    const { state } = view;
    counterwallFlood(root, cells, state);
    pawns.forEach((pawn, p) => {
      movePawn(pawn, p, state.pawns[p], state.pawns[1 - p]);
      pawn.node.classList.toggle('winner', state.winner === p);
      halos[p].classList.toggle('active', state.winner < 0 && state.turn === p);
    });

    shades.replaceChildren();
    walls.forEach((list, p) => list.forEach((wall, i) => {
      const move = view.placed[p][9 - i];
      const place = move === undefined ? trayPlace(p, i) : slotPlace(move);
      const before = wall.at;
      if (!before || before.x !== place.x || before.y !== place.y || before.vertical !== place.vertical) {
        halt(wall.node);
        wall.flying = false;
        setWall(wall, place);
        if (before && !still && !calm.matches) flyWall(wall, before);
      }
      wall.node.classList.toggle('last', move !== undefined && move === view.last);
      if (move >= 200) {
        // La luz viene de la izquierda: los muros verticales dan sombra a su derecha
        const s = move - 200, cell = Math.floor(s / 8) * 9 + (s % 8) + 1;
        for (const c of [cell, cell + 9]) {
          const box = cellBox(c);
          patch({ class: `iso-shade${goalClass(c)}` }, { ...box, x1: box.x0 + 15 }, 4, shades);
        }
      }
    }));

    targetCells = view.targets;
    targets.replaceChildren();
    for (const cell of targetCells) {
      const g = el('g', {
        class: 'target', role: 'button', tabindex: 0, 'data-cell': cell,
        'aria-label': t('moveTo', Math.floor(cell / 9) + 1, (cell % 9) + 1),
      }, targets);
      patch({}, cellBox(cell), 5, g);
      el('circle', { r: 10 }, g).style.transform = lying(cellX(cell), cellY(cell));
    }
    arrange();
    still = false;
  }

  function showGhost(move, ok) {
    const now = move === null ? 'hidden' : ok ? 'ok' : 'bad';
    if (now === 'hidden' && ghostState === 'hidden') return;
    ghostState = now;
    ghost.node.style.display = move === null ? 'none' : '';
    ghost.node.classList.toggle('bad', !ok);
    if (move !== null) setWall(ghost, slotPlace(move));
    arrange();
  }
  setWall(ghost, slotPlace(100));
  ghost.node.style.display = 'none';

  /* ---------- Encuadre ---------- */
  const [left] = project(slabBox.x0, slabBox.y1), [right] = project(slabBox.x1, slabBox.y0);
  const [, top] = project(slabBox.x0, slabBox.y0, WALL_H), [, bottom] = project(slabBox.x1, slabBox.y1, -GROOVE - THICK);
  const frame = { x: left + 4, y: top - 4, width: right - left - 8, height: bottom - top + 4 };

  /* Dónde está un peón, en fracciones del ancho y del alto del tablero. */
  const pawnSpot = (p) => {
    const [x, y] = project(cellX(pawns[p].cell), cellY(pawns[p].cell));
    return { x: (x - frame.x) / frame.width, y: (y - frame.y) / frame.height };
  };

  function show(on) {
    root.style.display = on ? '' : 'none';
    if (!on) { targets.replaceChildren(); return; }
    svg.setAttribute('viewBox', [frame.x, frame.y, frame.width, frame.height].map((v) => v.toFixed(1)).join(' '));
    still = true;
  }

  /* ---------- Puntero ---------- */
  function locate(event) {
    const box = svg.getBoundingClientRect();
    return unproject(
      frame.x + (event.clientX - box.left) * (frame.width / box.width),
      frame.y + (event.clientY - box.top) * (frame.height / box.height),
    );
  }
  const pointer = createCounterwallPointer(locate, 6);

  /* Las casillas se ven más pequeñas: basta con pulsar cerca de una marcada. */
  function cellAt(event) {
    const { x, y } = locate(event);
    const away = (cell) => Math.hypot(cellX(cell) - x, cellY(cell) - y);
    const near = targetCells.filter((cell) => away(cell) < 48).sort((a, b) => away(a) - away(b));
    return near.length ? near[0] : pointer.cellAt(event);
  }

  return { render, showGhost, show, pawnSpot, ...pointer, cellAt };
}

if (typeof module !== 'undefined') module.exports = { counterwallIsoSort };
