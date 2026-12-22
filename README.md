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

Autor: DFX

© 2026 DFX. Todos los derechos reservados. Incluye el código, los gráficos, el nombre «Counterwall» y el logotipo. Las condiciones están en [LICENSE](LICENSE).

© 2026 DFX. All rights reserved. This covers the code, the graphics, the name "Counterwall" and the logo. See [LICENSE](LICENSE) for the terms.
