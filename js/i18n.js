/*
 * Textos en inglés (idioma base) y español.
 * El HTML marca sus textos con data-i18n y sus aria-label con data-i18n-label.
 */
function createCounterwallI18n() {
  'use strict';

  const TEXTS = {
    en: {
      language: 'Language',
      board: '9 by 9 board',
      yourMove: 'Your move',
      again: 'Play again',
      modeMove: 'Move pawn',
      modeWall: 'Place wall',
      rotate: 'Rotate',
      place: 'Place',
      game: 'Game',
      level: 'AI level',
      easy: 'Easy',
      medium: 'Medium',
      hard: 'Hard',
      starter: 'Who starts the next game',
      me: 'Me',
      ai: 'The AI',
      view: 'Board view',
      iso: 'Isometric',
      flat: 'Flat',
      newGame: 'New game',
      undo: 'Undo',
      rules: 'Rules',
      codeLicense: 'Code GPL-3.0',
      artLicense: 'Graphics CC BY-NC 4.0',

      rulesTitle: 'How to play',
      goalName: 'Goal.',
      goalText: 'Your pawn is the orange one. The first to reach the opposite edge wins: for you, any square in the row tinted orange.',
      turnName: 'Your turn.',
      turnText: 'Move your pawn one square, never diagonally, or place one of your 10 walls.',
      wallsName: 'Walls.',
      wallsText: 'Each one is two squares long. Walls can’t cross or overlap, and every pawn must always have a path to its goal.',
      jumpsName: 'Jumps.',
      jumpsText: 'If your rival is right next to you, you can jump over it. If there is a wall or the edge behind it, you jump diagonally.',
      controlsTitle: 'Controls',
      mouseName: 'Mouse.',
      mouseText: 'Click a marked square to move, or the gap between squares to place a wall.',
      touchName: 'Touch screen.',
      touchText: 'Choose “Place wall”, drag it into position and tap “Place”.',
      keysName: 'Keyboard.',
      keysText: 'Arrow keys to move, with Up always towards your goal; M to switch between pawn and walls, R to rotate, Enter to place and V to change the view.',
      gotIt: 'Got it',

      confirmTitle: 'Start another game?',
      confirmText: 'You will lose the one in progress.',
      keepPlaying: 'Keep playing',
      startAnother: 'Start another',

      youWon: 'You win!',
      aiWon: 'The AI wins',
      yourTurn: 'Your turn',
      thinking: 'The AI is thinking…',
      empty: 'You have no walls left.',
      overlap: 'That clashes with another wall.',
      blocks: 'That wall would leave a pawn with no path to its goal.',
      finished: (moves) => `Game over in ${moves} moves.`,
      inMoves: (moves) => `In ${moves} moves`,
      placing: 'Move the wall into position and place it.',
      wallsLeft: (mine, theirs) => `You have ${mine} ${mine === 1 ? 'wall' : 'walls'} left. The AI has ${theirs}.`,
      moveTo: (row, column) => `Move to row ${row}, column ${column}`,
    },

    es: {
      language: 'Idioma',
      board: 'Tablero de 9 por 9',
      yourMove: 'Tu jugada',
      again: 'Jugar otra vez',
      modeMove: 'Mover peón',
      modeWall: 'Poner muro',
      rotate: 'Girar',
      place: 'Colocar',
      game: 'Partida',
      level: 'Nivel de la IA',
      easy: 'Fácil',
      medium: 'Medio',
      hard: 'Difícil',
      starter: 'Empieza la próxima partida',
      me: 'Yo',
      ai: 'La IA',
      view: 'Vista del tablero',
      iso: 'Isométrica',
      flat: 'Plana',
      newGame: 'Nueva partida',
      undo: 'Deshacer',
      rules: 'Reglas',
      codeLicense: 'Código GPL-3.0',
      artLicense: 'Gráficos CC BY-NC 4.0',

      rulesTitle: 'Cómo se juega',
      goalName: 'Objetivo.',
      goalText: 'Tu peón es el naranja. Gana quien llega antes al borde contrario: tú, a cualquier casilla de la fila teñida de naranja.',
      turnName: 'Tu turno.',
      turnText: 'Mueve el peón una casilla, nunca en diagonal, o pon uno de tus 10 muros.',
      wallsName: 'Muros.',
      wallsText: 'Ocupan el largo de dos casillas. No se cruzan ni se solapan, y siempre debe quedar un camino a la meta para cada peón.',
      jumpsName: 'Saltos.',
      jumpsText: 'Si tienes al rival justo al lado, puedes saltarlo. Si detrás de él hay un muro o el borde, saltas en diagonal.',
      controlsTitle: 'Controles',
      mouseName: 'Ratón.',
      mouseText: 'Pulsa una casilla marcada para mover, o la ranura entre casillas para poner un muro.',
      touchName: 'Pantalla táctil.',
      touchText: 'Elige «Poner muro», arrástralo hasta su sitio y pulsa «Colocar».',
      keysName: 'Teclado.',
      keysText: 'Flechas para mover, con la de arriba siempre hacia tu meta; M para alternar entre peón y muros, R para girar, Intro para colocar y V para cambiar de vista.',
      gotIt: 'Entendido',

      confirmTitle: '¿Empezar otra partida?',
      confirmText: 'Se perderá la que tienes a medias.',
      keepPlaying: 'Seguir jugando',
      startAnother: 'Empezar otra',

      youWon: '¡Has ganado!',
      aiWon: 'Gana la IA',
      yourTurn: 'Tu turno',
      thinking: 'La IA piensa…',
      empty: 'Ya no te quedan muros.',
      overlap: 'Ahí choca con otro muro.',
      blocks: 'Ese muro dejaría a un peón sin camino a la meta.',
      finished: (moves) => `Partida terminada en ${moves} jugadas.`,
      inMoves: (moves) => `En ${moves} jugadas`,
      placing: 'Lleva el muro a su sitio y colócalo.',
      wallsLeft: (mine, theirs) => `Te ${mine === 1 ? 'queda 1 muro' : `quedan ${mine} muros`}. A la IA, ${theirs}.`,
      moveTo: (row, column) => `Mover a la fila ${row}, columna ${column}`,
    },
  };

  const BASE = 'en';
  let lang = BASE;

  /* Manda la elección guardada; si no la hay, el primer idioma del navegador
     que el juego conozca; y si no conoce ninguno, inglés. */
  function pick(saved, preferred) {
    if (Object.hasOwn(TEXTS, saved ?? '')) return saved;
    return (preferred || []).map((tag) => String(tag).toLowerCase().split('-')[0])
      .find((code) => Object.hasOwn(TEXTS, code)) || BASE;
  }

  function t(key, ...values) {
    const text = TEXTS[lang][key];
    return typeof text === 'function' ? text(...values) : text;
  }

  /* Cambia el idioma y traduce los textos fijos de la página. */
  function use(code) {
    lang = Object.hasOwn(TEXTS, code) ? code : BASE;
    if (typeof document === 'undefined') return;
    document.documentElement.lang = lang;
    for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
    for (const node of document.querySelectorAll('[data-i18n-label]')) {
      node.setAttribute('aria-label', t(node.dataset.i18nLabel));
    }
  }

  return { TEXTS, pick, t, use };
}

if (typeof module !== 'undefined') module.exports = createCounterwallI18n;
