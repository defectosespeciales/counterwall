# Counterwall

Juego de Hombre contra IA inspirado en Quoridor. JavaScript puro, sin servidor ni dependencias.

**Para jugar:** entra en https://defectosespeciales.github.io/counterwall/ o abre `index.html` en el navegador.

**Idiomas:** inglés (base) y español. La primera vez usa el del navegador, y el botón EN/ES guarda tu elección.

**Controles:** con ratón se pulsa la casilla o la ranura; los botones «Mover peón» y «Poner muro» solo salen en pantallas táctiles.

**Vistas:** isométrica (la inicial) y plana. Se cambia en «Vista del tablero» o con la tecla V, y se recuerda.

| Archivo | Contenido |
| --- | --- |
| `img/logo.svg` | Logotipo del título |
| `img/share.png` | Imagen al compartir en redes (1200×630); su dirección está en las metatags de `index.html` |
| `js/engine.js` | Reglas: movimientos, saltos, muros y caminos |
| `js/ai.js` | Los tres niveles de la IA (minimax con poda alfa-beta en medio y difícil) |
| `js/board.js` | Vista plana del tablero en SVG, y puntero común a las dos vistas |
| `js/board-iso.js` | Vista isométrica: proyección, piezas con volumen y animaciones |
| `js/finale.js` | Final de partida: cartel y lluvia de piezas del color de quien gana |
| `js/i18n.js` | Textos en inglés y español, y elección del idioma |
| `js/main.js` | Turnos, controles, deshacer y guardado automático |
| `tests/` | Pruebas de reglas y de niveles: `node --test` |

La fuerza de cada nivel se ajusta en `LEVELS`, al principio de `js/ai.js`.

## Licencia

Copyright (C) 2026 defectosespeciales

El juego es software libre: puedes redistribuirlo y modificarlo según la [GNU General Public License, versión 3](LICENSE) (`GPL-3.0-only`). Se distribuye sin ninguna garantía.

**El nombre y el logotipo van aparte.** La GPL no cubre el nombre «Counterwall» ni el logotipo (`img/logo.svg`, y la imagen `img/share.png`, que lo contiene): todos los derechos reservados. Si publicas tu propia versión, ponle otro nombre y otro logotipo. Sí puedes decir que está basada en Counterwall.

### License

The game is free software under the [GNU General Public License, version 3 only](LICENSE), with no warranty. **The name "Counterwall" and the logo (`img/logo.svg`, and `img/share.png`, which contains it) are not covered by the GPL: all rights reserved.** If you publish your own version, give it a different name and logo. You may say that it is based on Counterwall.
