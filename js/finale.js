/*
 * Final de partida: un muro gigante con el resultado y una lluvia de muros y losetas
 * del color de quien gana, encima del tablero.
 *
 * Se construye ya en su posición final y las animaciones del CSS solo cuentan cómo
 * llega hasta ahí: sin animaciones se ve la misma escena, completa y quieta.
 */
function createCounterwallFinale(table) {
  'use strict';

  const W = 1000;                                // ancho de la escena; el alto sale del tablero
  const WALL_W = 910, WALL_H = 158, DEPTH_X = 28, DEPTH_Y = 24;
  const TAB_H = 66;
  const ROOM = 140;                              // medio alto del cartel, con su giro y su etiqueta
  const TILT = -3;

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let layer = null, timer = null, view = null, shown = '', dismissed = false;

  const el = (tag, attrs = {}, parent) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (parent) parent.append(node);
    return node;
  };

  /* Azar repetible: la escena no cambia al redibujarla. */
  function dice(seed) {
    return () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
  }

  function clear() {
    clearTimeout(timer);
    timer = null;
    shown = '';
    if (layer) layer.remove();
    layer = null;
    table.classList.remove('thud');
  }

  /* Muros y losetas pequeños que salen despedidos desde el peón ganador. */
  function scatter(parent, height, spot) {
    const random = dice(4211);
    const cols = 8, rows = Math.round((cols * height) / W);
    const group = el('g', { class: 'bits' }, parent);
    for (let i = 0; i < cols * rows; i++) {
      const x = 25 + (((i % cols) + 0.15 + random() * 0.7) * (W - 50)) / cols;
      const y = ((Math.floor(i / cols) + 0.15 + random() * 0.7) * height) / rows;
      const angle = random() * 360, size = 0.8 + random() * 0.6, tone = Math.floor(random() * 3), late = random();
      // Alrededor del ganador (que está de pie sobre su casilla) no se pone nada
      if (Math.abs(x - spot.x) < 85 && y > spot.y - 150 && y < spot.y + 60) continue;
      const bit = el('g', { class: `bit tone-${tone}` }, group);
      bit.style.setProperty('--from-x', `${(spot.x - x).toFixed(0)}px`);
      bit.style.setProperty('--from-y', `${(spot.y - 40 - y).toFixed(0)}px`);
      bit.style.animationDelay = `${Math.round(late * 260)}ms`;
      const shape = el('g', { transform: `translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${angle.toFixed(0)}) scale(${size.toFixed(2)})` }, bit);
      if (i % 4 === 3) {
        el('path', { class: 'base', d: 'M-15 0V5L0 15V10Z' }, shape);
        el('path', { class: 'dark', d: 'M15 0V5L0 15V10Z' }, shape);
        el('path', { class: 'light', d: 'M-15 0L0 -10L15 0L0 10Z' }, shape);
      } else {
        el('path', { class: 'base', d: 'M-22 -4H16V8H-22Z' }, shape);
        el('path', { class: 'light', d: 'M-22 -4L-16 -10H22L16 -4Z' }, shape);
        el('path', { class: 'dark', d: 'M16 -4L22 -10V2L16 8Z' }, shape);
      }
    }
  }

  /* Escribe un texto y lo encoge si no cabe en width. */
  function write(parent, className, text, y, size, width) {
    const node = el('text', { class: className, y, 'text-anchor': 'middle', 'font-size': size }, parent);
    node.textContent = text;
    const length = node.getComputedTextLength();
    if (length > width) node.setAttribute('font-size', ((size * width) / length).toFixed(1));
    return Math.min(length, width);
  }

  function sign(parent, height, spot) {
    // El cartel se aparta del ganador: por debajo si está arriba y al revés
    const y = spot.y <= height * 0.52
      ? Math.max(height / 2, spot.y + 40 + ROOM)
      : Math.min(height / 2, spot.y - 150 - ROOM);
    const place = el('g', { transform: `translate(${W / 2 - DEPTH_X / 2} ${y.toFixed(0)}) rotate(${TILT})` }, parent);
    const wall = el('g', { class: 'sign' }, place);
    wall.addEventListener('click', dismiss);

    const x = WALL_W / 2, top = -WALL_H / 2 - TAB_H / 2 + DEPTH_Y / 2, bottom = top + WALL_H;
    const tab = el('g', { class: 'tab' }, wall);
    const board = el('path', {}, tab);
    const wide = write(tab, 'small', view.detail, bottom + 45, 40, 600) + 120;
    board.setAttribute('d', `M${-wide / 2} ${bottom - 10}H${wide / 2}V${bottom + TAB_H}H${-wide / 2}Z`);
    tab.querySelector('text').setAttribute('x', -22);
    const cross = wide / 2 - 38, middle = bottom + 31;
    el('path', { class: 'cross', d: `M${cross - 11} ${middle - 11}l22 22m0 -22l-22 22` }, tab);

    el('path', { class: 'base', d: `M${-x} ${top}H${x}V${bottom}H${-x}Z` }, wall);
    el('path', { class: 'light', d: `M${-x} ${top}l${DEPTH_X} ${-DEPTH_Y}H${x + DEPTH_X}L${x} ${top}Z` }, wall);
    el('path', { class: 'dark', d: `M${x} ${top}l${DEPTH_X} ${-DEPTH_Y}V${bottom - DEPTH_Y}L${x} ${bottom}Z` }, wall);

    const big = el('g', { class: 'big' }, wall);
    write(big, '', view.title.toLocaleUpperCase(), 0, 150, WALL_W - 70);
    const letters = big.firstChild;
    const cap = Number(letters.getAttribute('font-size')) * 0.7;
    letters.setAttribute('y', (top + WALL_H / 2 + cap / 2).toFixed(1));
    if (letters.textContent.startsWith('¡')) {
      // En mayúsculas, la exclamación de apertura sube hasta la línea de las letras
      const rest = letters.textContent.slice(1);
      letters.textContent = '';
      el('tspan', { dy: '-.19em' }, letters).textContent = '¡';
      el('tspan', { dy: '.19em' }, letters).textContent = rest;
    }
  }

  function build(live) {
    if (layer) layer.remove();
    const box = table.getBoundingClientRect();
    const height = Math.round((W * box.height) / box.width);
    const spot = { x: view.spot.x * W, y: view.spot.y * height };
    layer = el('svg', {
      class: `finale side-${view.winner}${live ? ' live' : ''}`, viewBox: `0 0 ${W} ${height}`, 'aria-hidden': 'true',
    }, table); // el resultado ya lo anuncia #status
    scatter(layer, height, spot);
    sign(layer, height, spot);
    table.classList.toggle('thud', live);
  }

  function dismiss() {
    if (!view || dismissed) return false;
    clear();
    dismissed = true;
    return true;
  }

  /* next: null si se está jugando, o { winner, title, detail, spot }, con spot en
     fracciones del tablero. fresh: la partida se acaba de ganar en este momento. */
  function update(next, fresh) {
    view = next;
    if (!next) { clear(); dismissed = false; return; }
    if (fresh) {
      clear();
      dismissed = false;
      // Primero se ve llegar al peón; después cae el cartel
      timer = setTimeout(() => {
        timer = null;
        shown = JSON.stringify(view);
        build(!calm.matches);
      }, calm.matches ? 350 : 620);
      return;
    }
    if (timer !== null || dismissed || shown === JSON.stringify(next)) return;
    shown = JSON.stringify(next);
    build(false);
  }

  return { update, dismiss };
}
