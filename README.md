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

**DFX · Código GPL-3.0 · Gráficos CC BY-NC 4.0**

Copyright (C) 2026 DFX

- **Código:** [GNU General Public License, versión 3](LICENSE) (`GPL-3.0-only`), sin ninguna garantía. Incluye el código que dibuja el tablero, las piezas y el final de partida.
- **Gráficos:** [Creative Commons Atribución-NoComercial 4.0 Internacional](licenses/CC-BY-NC-4.0.txt) (`CC-BY-NC-4.0`). Son las imágenes del juego: el aspecto del tablero, las piezas y el final de partida en capturas, vídeos o dibujos sacados de él. El código que las genera sigue bajo la GPL.
- **Nombre y logotipo, aparte:** ninguna de las dos licencias cubre el nombre «Counterwall» ni el logotipo (`img/logo.svg`, también cuando aparece en `img/share.png`). Todos los derechos reservados. Si publicas tu propia versión, ponle otro nombre y otro logotipo; sí puedes decir que está basada en Counterwall.

### License

**DFX · Code GPL-3.0 · Graphics CC BY-NC 4.0**

- **Code:** [GNU General Public License, version 3 only](LICENSE), with no warranty. This includes the code that draws the board, the pieces and the end of the game.
- **Graphics:** [Creative Commons Attribution-NonCommercial 4.0 International](licenses/CC-BY-NC-4.0.txt). These are the game's images: the look of the board, the pieces and the end of the game in screenshots, videos or drawings taken from it. The code that generates them remains under the GPL.
- **Name and logo, separate:** neither license covers the name "Counterwall" or the logo (`img/logo.svg`, also where it appears in `img/share.png`). All rights reserved. If you publish your own version, give it a different name and logo; you may say that it is based on Counterwall.
