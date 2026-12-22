/* Partida, turnos y controles. */
(function () {
  'use strict';

  const HUMAN = 0, AI = 1;
  const MIN_THINK_MS = 550; // para que se vea que la IA responde a tu jugada
  const STORE = 'counterwall';
  const LANG_STORE = 'counterwall-lang'; // solo existe si se ha elegido a mano
  const $ = (id) => document.getElementById(id);

  const { t, use, pick } = createCounterwallI18n();
  const engine = createCounterwallEngine();
  const svg = $('board');
  const boards = { iso: createCounterwallIsoBoard(svg, t), flat: createCounterwallBoard(svg, t) };
  let board = boards.iso;
  const finale = createCounterwallFinale(document.querySelector('.table'));

  const game = { starter: HUMAN, moves: [], state: engine.newState(HUMAN) };
  let wallMode = false;
  let ghost = null;        // muro que se está previsualizando
  let lastVertical = false;
  let touch = matchMedia('(pointer: coarse)').matches; // con ratón sobran los botones de modo

  const picked = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
  const myTurn = () => game.state.winner < 0 && game.state.turn === HUMAN;

  /* ---------- Guardado ---------- */
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({
        starter: game.starter, moves: game.moves, level: picked('level'), next: picked('starter'), view: picked('view'),
      }));
    } catch { /* sin almacenamiento se juega igual */ }
  }
  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(STORE));
      if (!data) return;
      for (const [name, value] of [['level', data.level], ['starter', data.next], ['view', data.view]]) {
        for (const input of document.getElementsByName(name)) if (input.value === value) input.checked = true;
      }
      const starter = data.starter === AI ? AI : HUMAN;
      const state = Array.isArray(data.moves) ? engine.replay(starter, data.moves) : null;
      if (state) Object.assign(game, { starter, moves: data.moves, state });
    } catch { /* partida guardada ilegible: se empieza de cero */ }
  }

  /* ---------- Idioma ---------- */
  function setLanguage(code) {
    use(code);
    for (const button of $('langs').children) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === code));
    }
  }
  function startLanguage() {
    let saved = null;
    try { saved = localStorage.getItem(LANG_STORE); } catch { /* se usa el del navegador */ }
    setLanguage(pick(saved, navigator.languages || [navigator.language]));
  }
  function chooseLanguage(code) {
    try { localStorage.setItem(LANG_STORE, code); } catch { /* vale solo para esta visita */ }
    setLanguage(code);
    draw();
  }

  /* ---------- IA ---------- */
  /* El código de la IA se envía al worker como texto porque los navegadores no
     dejan cargar workers desde archivos abiertos con doble clic. */
  const workerSource = `
    const engine = (${createCounterwallEngine})();
    const ai = (${createCounterwallAI})(engine);
    onmessage = ({ data }) => postMessage({ id: data.id, move: ai.choose(data.state, data.level, data) });
  `;
  let worker = null, localAI = null, thinkId = 0;

  function cancelThinking() {
    thinkId++;
    if (worker) worker.terminate();
    worker = null;
  }

  /* Casillas que ha pisado el peón de la IA desde el último muro. */
  function visits() {
    const st = engine.newState(game.starter);
    let seen = { [st.pawns[AI]]: 1 };
    for (const move of game.moves) {
      const player = st.turn;
      engine.apply(st, move);
      if (engine.isWall(move)) seen = { [st.pawns[AI]]: 1 };
      else if (player === AI) seen[move] = (seen[move] || 0) + 1;
    }
    return seen;
  }

  function askAI() {
    const id = ++thinkId;
    const started = performance.now();
    const request = { id, state: game.state, level: picked('level'), visits: visits() };
    let answered = false;

    const answer = (move) => {
      if (answered || id !== thinkId) return;
      answered = true;
      setTimeout(() => { if (id === thinkId) play(move); }, Math.max(0, MIN_THINK_MS - (performance.now() - started)));
    };
    const thinkHere = () => {
      if (answered || id !== thinkId) return;
      localAI ??= createCounterwallAI(engine);
      setTimeout(() => { if (id === thinkId) answer(localAI.choose(request.state, request.level, request)); }, 50);
    };

    if (localAI) { thinkHere(); return; }
    try {
      if (!worker) {
        const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
        worker = new Worker(url);
      }
      worker.onmessage = ({ data }) => { if (data.id === id) answer(data.move); };
      worker.onerror = () => { worker = null; thinkHere(); };
      worker.postMessage(request);
    } catch {
      worker = null;
      thinkHere();
    }
  }

  /* ---------- Partida ---------- */
  function play(move) {
    if (!engine.isLegal(game.state, move)) return;
    engine.apply(game.state, move);
    game.moves.push(move);
    ghost = null;
    if (engine.isWall(move) || game.state.winner >= 0) wallMode = false;
    next(game.state.winner >= 0);
  }

  function next(justWon = false) {
    save();
    draw(justWon);
    if (game.state.winner < 0 && game.state.turn === AI) askAI();
  }

  function newGame() {
    cancelThinking();
    const starter = Number(picked('starter'));
    Object.assign(game, { starter, moves: [], state: engine.newState(starter) });
    wallMode = false;
    ghost = null;
    next();
  }

  /* Vuelve al último momento en que te tocaba jugar a ti. */
  function undoLength() {
    let n = game.moves.length - 1;
    while (n >= 0 && (game.starter + n) % 2 !== HUMAN) n--;
    return n;
  }
  function undo() {
    const n = undoLength();
    if (n < 0) return;
    cancelThinking();
    game.moves.length = n;
    game.state = engine.replay(game.starter, game.moves);
    ghost = null;
    next();
  }

  /* ---------- Dibujo ---------- */
  function applyView() {
    const name = picked('view');
    board = boards[name];
    document.body.dataset.view = name;
    for (const other of Object.values(boards)) other.show(other === board);
  }

  function draw(justWon = false) {
    const { state, moves } = game;
    const placed = [[], []];
    moves.forEach((move, i) => { if (engine.isWall(move)) placed[(game.starter + i) % 2].push(move); });
    board.render({ state, placed, targets: myTurn() ? engine.pawnMoves(state) : [], last: moves[moves.length - 1] });

    const status = $('status');
    const who = state.winner >= 0 ? state.winner : state.turn;
    status.dataset.who = who;
    status.textContent = state.winner === HUMAN ? t('youWon')
      : state.winner === AI ? t('aiWon')
      : who === HUMAN ? t('yourTurn') : t('thinking');

    // El color de quien gana inunda la página y el cartel cae sobre el tablero
    if (state.winner >= 0) document.body.dataset.winner = state.winner;
    else delete document.body.dataset.winner;
    finale.update(state.winner < 0 ? null : {
      winner: state.winner,
      title: status.textContent,
      detail: t('inMoves', moves.length),
      spot: board.pawnSpot(state.winner),
    }, justWon);

    $('undo').disabled = undoLength() < 0;
    $('again').hidden = state.winner < 0;
    $('modes').hidden = !touch || state.winner >= 0;
    drawTools();
  }

  function drawTools() {
    const { state } = game;
    const active = myTurn();
    const canWall = active && state.walls[HUMAN] > 0;
    $('mode-move').setAttribute('aria-pressed', String(!wallMode));
    $('mode-wall').setAttribute('aria-pressed', String(wallMode));
    $('mode-move').disabled = !active;
    $('mode-wall').disabled = !canWall;
    $('wall-tools').hidden = !wallMode;
    svg.classList.toggle('placing', wallMode);

    const problem = ghost === null || !active ? 'ok' : engine.wallStatus(state, ghost);
    board.showGhost(active ? ghost : null, problem === 'ok');
    svg.style.cursor = ghost === null || !active ? '' : problem === 'ok' ? 'pointer' : 'not-allowed';
    $('place').disabled = !active || ghost === null || problem !== 'ok';
    $('rotate').disabled = !active;

    const left = state.walls[HUMAN];
    const hint = $('hint');
    hint.classList.toggle('bad', problem !== 'ok');
    hint.textContent = problem !== 'ok' ? t(problem) // 'empty', 'overlap' o 'blocks'
      : state.winner >= 0 ? t('finished', game.moves.length)
      : wallMode ? t('placing')
      : t('wallsLeft', left, state.walls[AI]);
  }

  /* ---------- Controles ---------- */
  function setGhost(move) {
    if (move === ghost) return;
    ghost = move;
    if (move !== null) lastVertical = move >= 200;
    drawTools();
  }

  function setWallMode(on) {
    if (on && !(myTurn() && game.state.walls[HUMAN] > 0)) return;
    wallMode = on;
    if (!on) ghost = null;
    else if (ghost === null) {
      // Aparece delante del rival, donde más suele hacer falta
      const rival = game.state.pawns[AI];
      const row = Math.min(7, Math.floor(rival / 9));
      ghost = (lastVertical ? 200 : 100) + row * 8 + Math.min(7, rival % 9);
    }
    drawTools();
  }

  function rotate() {
    if (ghost === null) return;
    setGhost(ghost >= 200 ? ghost - 100 : ghost + 100);
  }
  function placeGhost() {
    if (ghost !== null && myTurn() && engine.wallStatus(game.state, ghost) === 'ok') play(ghost);
  }

  function track(event) {
    if (!myTurn()) return;
    if (wallMode) {
      if (event.pointerType === 'mouse' || event.buttons) setGhost(board.nearestWall(event, lastVertical));
    } else if (event.pointerType === 'mouse') {
      setGhost(board.wallInGap(event, ghost));
    }
  }

  /* En equipos con ratón y pantalla táctil manda lo último que se ha usado. Al táctil
     se pasa con el toque ya terminado, para que nada se mueva bajo el dedo. */
  function setTouch(on) {
    if (on === touch) return;
    touch = on;
    if (!on) setWallMode(false); // sin botones a la vista no habría cómo salir
    draw();
  }
  document.addEventListener('pointerover', (event) => { if (event.pointerType === 'mouse') setTouch(false); });
  document.addEventListener('click', (event) => {
    if (event.pointerType === 'touch' || event.pointerType === 'pen') setTouch(true);
  });

  svg.addEventListener('pointermove', track);
  svg.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    if (wallMode && event.pointerType !== 'mouse') svg.setPointerCapture(event.pointerId);
    track(event);
  });
  svg.addEventListener('pointerleave', (event) => {
    if (!wallMode && event.pointerType === 'mouse') setGhost(null);
  });
  svg.addEventListener('click', (event) => {
    if (!myTurn()) return;
    const mouse = event.pointerType === 'mouse';
    if (ghost !== null) {
      if (mouse) placeGhost(); // en táctil se confirma con «Colocar»
      return;
    }
    if (wallMode) return;
    // Los lectores de pantalla activan la casilla sin coordenadas
    const target = event.target.closest('[data-cell]');
    const cell = target ? Number(target.dataset.cell) : board.cellAt(event);
    if (cell !== null) play(cell);
  });
  svg.addEventListener('contextmenu', (event) => {
    if (!wallMode) return;
    event.preventDefault();
    rotate();
  });

  const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
    if (event.target.matches('input')) return; // las flechas cambian la opción
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const onButton = event.target.matches('button');

    if (key === 'm') setWallMode(!wallMode);
    else if (key === 'r') rotate();
    else if (key === 'v') document.querySelector('input[name="view"]:not(:checked)').click();
    else if (key === 'Escape') { if (!finale.dismiss()) setWallMode(false); }
    else if (key === 'Enter' || key === ' ') {
      if (onButton) return;
      const target = event.target.closest('[data-cell]');
      if (wallMode) placeGhost();
      else if (target && myTurn()) play(Number(target.dataset.cell));
      else return;
    } else if (ARROWS[key] && myTurn()) {
      const [dr, dc] = ARROWS[key];
      if (wallMode && ghost !== null) {
        const s = ghost % 100;
        const r = Math.max(0, Math.min(7, Math.floor(s / 8) + dr));
        const c = Math.max(0, Math.min(7, (s % 8) + dc));
        setGhost((ghost >= 200 ? 200 : 100) + r * 8 + c);
      } else {
        // Paso o salto recto; los saltos en diagonal se eligen con Tab e Intro
        const from = game.state.pawns[HUMAN];
        const to = engine.pawnMoves(game.state).find((cell) => {
          const r = Math.floor(cell / 9) - Math.floor(from / 9), c = (cell % 9) - (from % 9);
          return Math.sign(r) === dr && Math.sign(c) === dc;
        });
        if (to !== undefined) play(to);
      }
    } else return;
    event.preventDefault();
  });

  $('mode-move').addEventListener('click', () => setWallMode(false));
  $('mode-wall').addEventListener('click', () => setWallMode(true));
  $('rotate').addEventListener('click', rotate);
  $('place').addEventListener('click', placeGhost);
  $('undo').addEventListener('click', undo);
  $('again').addEventListener('click', newGame);
  $('langs').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (button) chooseLanguage(button.dataset.lang);
  });
  $('open-rules').addEventListener('click', () => $('rules').showModal());
  $('new-game').addEventListener('click', () => {
    if (game.moves.length < 4 || game.state.winner >= 0) newGame();
    else { $('confirm-new').returnValue = ''; $('confirm-new').showModal(); }
  });
  $('confirm-new').addEventListener('close', (event) => {
    if (event.target.returnValue === 'yes') newGame();
  });
  document.querySelector('.settings').addEventListener('change', (event) => {
    save();
    // Tras elegir con el ratón, las flechas vuelven a mover el peón
    if (!event.target.matches(':focus-visible')) event.target.blur();
  });
  $('view').addEventListener('change', () => { applyView(); draw(); });

  startLanguage();
  load();
  applyView();
  next();
})();
