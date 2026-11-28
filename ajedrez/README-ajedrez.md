# Ajedrez (id de puntos `ajedrez`) — PROYECTO: Portal Juegos

Ruta: `ajedrez/README-ajedrez.md` · Estado: en la zona «Juegos en desarrollo» (`EN_DESARROLLO`). **Desde el 24 nov 2026 usa el inicio con mapa (ESTANDARES-juegos.md, sección 13) y el mapa solo de países (sección 4A-bis)**, igual que Puzle deslizante. Está todo listo para crear los niveles (sección 10 de los estándares), pero **todavía no se generan niveles nuevos**.

## Archivos
| Archivo | Para qué sirve |
|---|---|
| `index-ajedrez.html` | Pantallas (inicio, Modo libre, juego) y estilos del tablero. Navegación, inicio, barra del nivel y Modo libre usan las clases compartidas de `compartido/inmersivo.css` (bloque «INICIO CON MAPA») |
| `juego-ajedrez.js` | Pantallas, partida, mapa, pausas, Ajustes, sesión y sincronización |
| `logica-ajedrez.js` | Solo las reglas (movimientos legales, enroque, al paso, coronación, mate, ahogado, tablas) |
| `ia-ajedrez.js` | La computadora: alfa-beta con profundización iterativa y límite de tiempo |
| `niveles-ajedrez.js` | `ETAPAS` (195 países × 20), progreso del mapa `{ max, hecho }` y `LISTA` con el contenido de los niveles hechos |

## Cómo abre (13.1 y 13.2)
- **Pantalla de inicio** (se ve UNA sola vez al abrir o recargar), sobre la madera y sin velo: ♾️ Modo libre (`b-morado`, 56) · ▶ Jugar (`b-verde`, 112) · 🗺️ Mapa (`b-azul`, 56) · ⚙️ Ajustes (`b-cielo`, 44). Sin ☰ en esa pantalla.
- **▶ Jugar** abre el nivel que toca; mientras no se haya pasado ninguno, abre el mapa en el nivel 1. Si el nivel que toca todavía no tiene contenido, abre el mapa en ese nivel (se ve 🚧).
- **Después, el menú principal ES el mapa** (vista del país donde va el jugador). «inicio» siempre significa «abrir el mapa». **Ya no hay capa «▶ Comenzar» ni menú de ☰ Pausa**: se quitó lo que había (la capa, `NIVEL_INICIO` —la partida contra el bot nivel 2 que se veía detrás— y el menú con Reiniciar / Modo libre / Niveles / Info / Menú principal).

## Botones fijos (13.3)
- **🎮** cuadrado 40 px, solo icono (`b3d chico b-azuloscuro`); **☰** cuadrado `b-verdeclaro`, solo icono. `<nav class="nav-juego cuadrada">`.
- **☰ según la pantalla:** inicio y vista principal del mapa → oculto · vistas internas del mapa (Mapa, Niveles) → «Atrás» (sube un paso) · opciones del Modo libre → «Volver al menú principal» (abre el mapa) · nivel → «Volver al menú principal» (abre «¿Salir?») · partida de Modo libre → «Pausa».
- **Arriba a la derecha** (`hud hud-der columna`): el chip de sesión (`#sesion`). Aquí es **tocable** (iniciar / cerrar sesión), porque el juego conservó esa función; los demás juegos con este inicio solo lo hacen tocable dentro de la app instalada sola. **No hay chip de monedas** (el Ajedrez todavía no tiene monedas).
- 🌙/☀️ (madera) abajo a la izquierda y ⛶ abajo a la derecha, como siempre. A diferencia de Deslizante, el botón 🌙/☀️ **sigue visible** (no se oculta con `data-madera-boton`).

## Mapa (13.4)
- `ETAPAS = crearEtapas({ porEtapa: 20, soloPaises: true })` → **195 países × 20 niveles = 3 900**. México primero (niveles 1-20); el orden de los países es `PAISES_MUNDO` (fijo). **No cambiar el orden ni `porEtapa` después de publicar.**
- `montarMapa({ unPais: true, columnas: 4, etiquetaContinuar, botonesExtra: [♾️ Modo libre], alCambiarVista, progreso, jugarNivel, infoNivel, alInfo })`. En el centro del país: «▶ Jugar» hasta pasar el primer nivel y «▶ Continuar» después. Arriba: ♾️ Modo libre, 🗺️ Mapa (el mundo con solo los países abiertos; al tocar uno se ven sus 20 niveles en 4 columnas), 🗂️ Niveles e ℹ️ Info.
- Los niveles sin contenido (del 14 en adelante) muestran 🚧; al tocarlos avisa «Los niveles todavía no están creados». Prueba: `index-ajedrez.html?dev=1` → al tocar un nivel sin contenido aparece «✅ Superar» (marca el nivel como pasado sin dar punto de portal).
- Progreso `{ max, hecho }` (un solo número cada uno) en `localStorage` `ajedrez:mapa`, sincronizado con `conectar("ajedrez-mapa", …)` (gana el más alto). La clave y el formato **no cambiaron**.
- **Numeración:** antes eran 100 niveles por estado y por país (22 600); ahora son 20 por país. Los niveles viejos (1-21) se borraron: hoy existen el 1 al 13, todos en México.
- Si algún dispositivo de pruebas guardó un `hecho` mayor a 4 (de los niveles viejos), conviene borrarlo con ⚙️ Ajustes → «Borrar todo el historial»; y si guardó uno mayor a 3 900 (por usar `?dev=1` en el mapa viejo), el juego lo recorta a 3 900; se arregla con ⚙️ Ajustes → «Borrar todo el historial».

## Dentro de un nivel (13.6)
- **Arriba al centro** (`.barra-nivel`): 🗺️ (`b3d b-azul`) y el **botón verde con el nombre del nivel** («Nivel 3 · México»). Al tocar cualquiera de los dos se abre **«¿Salir?»** (`crearMenuPausa`): ▶ Seguir jugando · 🚪 Salir al mapa (ayuda «Se pierde lo avanzado en este tablero.» si ya hay jugadas). Mientras está abierta la computadora no mueve ni se tocan casillas; Esc la abre y la cierra.
- Abajo del tablero: ↩ Deshacer y 🔄 Reiniciar nivel (con confirmación si hay jugadas).
- **Fin de nivel** (sección 6, sobre el tablero, sin velo): «Siguiente nivel ▶» (grande) · Repetir nivel · Mapa · 👁️ Ver tablero. Al terminar los 20 niveles de un país el botón grande es «Ver el mapa» (el agua sube). En el último nivel con contenido el grande es «Repetir nivel». Derrota: «Reintentar» y «Mapa».
- **Pendiente de decidir:** los tres cuadros azules de datos (`.cuadros-datos`, 13.6) **no se pusieron**: el ajedrez no tiene cronómetro ni movimientos como contador natural. Si se quieren, hay que decidir qué tres datos mostrar (por ejemplo Jugadas · Capturas · Tiempo).

## ♾️ Modo libre (13.7)
- Pantalla propia (`.pant-menu`), sin niveles ni mapa. Título; **Dificultad** (**8** botones solo con emoji, ver abajo; el elegido `b-oro on`, el resto `b-cielo`; el nombre va en `title`/`aria-label`) y debajo el nombre y la descripción de la elegida; **Tu color** (♔ Blancas / ♚ Negras); nota; «🏆» de esa dificultad (⭐ si ya se venció) y **▶ Jugar**. Se recuerda la última selección (`ajedrez:nivel`, `ajedrez:color`).
- **8 dificultades (EXCEPCIÓN pedida por Polo, solo para el Ajedrez; el estándar 7.2 trae 5).** Los 5 emojis estándar (😁 😬 😐 😡 😈) están, en ese orden, más 🙂 🤨 😤:

| # | Emoji | Nombre | Motor (prof · tiempo · azar · ruido) | Puntos |
|---|---|---|---|---|
| 1 | 😁 | Muy fácil | 1 · 300 ms · 0,45 · 100 | 10 |
| 2 | 🙂 | Fácil | 1 · 300 ms · 0,25 · 60 | 15 |
| 3 | 😬 | Medio | 2 · 600 ms · 0,12 · 40 | 20 |
| 4 | 😐 | Normal | 2 · 900 ms · 0,05 · 20 | 30 |
| 5 | 🤨 | Exigente | 3 · 1 200 ms · 0 · 10 | 40 |
| 6 | 😡 | Difícil | 4 · 1 800 ms · 0 · 5 | 60 |
| 7 | 😤 | Muy difícil | 6 · 2 400 ms · 0 · 2 | 80 |
| 8 | 😈 | Demoníaco | 8 · 3 000 ms · 0 · 0 | 100 |

  Las dificultades 1, 2, 3, 6 y 8 son las de antes (6 = el antiguo «Avanzado», 8 = el antiguo «Maestro»); 4, 5 y 7 son nuevas. **Ojo con las ⭐ ya guardadas:** `ajedrez:ganados` guarda por número, y antes la «Avanzado» era la 4 y la «Maestro» la 5; ahora esas dos son la 6 y la 8, así que las ⭐ viejas de 4 y 5 quedan apuntando a otra dificultad. Como el juego está en desarrollo, lo más limpio es ⚙️ Ajustes → «Borrar todo el historial». Los niveles del mapa usan este mismo número en su campo `ia` (los finales usan 3).
- **Pausa del Modo libre** (☰ «Pausa» o el botón verde «♾️ Modo libre 😐»): ▶ Seguir jugando · 🚪 Salir a elegir tablero. **No hay «Guardar partida»** (el Ajedrez no tiene partidas guardadas).
- Fin de partida: «Jugar otra vez» y «⚙️ Cambiar dificultad».
- `PUNTOS_LIBRE = true` (en `juego-ajedrez.js`): el estándar (7.2 y 11) dice que el Modo libre **no** da puntos de perfil, pero el Ajedrez siempre dio ⭐ y puntos la primera vez que se vence cada dificultad y se conservó. Mientras `ajedrez` esté en `EN_DESARROLLO` esos puntos no suman al total de nadie. **Hay que decidirlo antes de pasarlo a «Juegos»**: poner `false` para cumplir el estándar.

## ⚙️ Ajustes (13.8)
Ventana `.pausa-fondo` + `.pausa-panel.aj-panel`, solo desde la pantalla de inicio. En orden: **💾 Copia de seguridad** (`abrirPanelCopias()` de `compartido/almacen.js`; las claves del Ajedrez ya están en `CLAVES_EXTRA`) · **🗑️ Borrar todo el historial y reiniciar** (dos toques; borra este dispositivo y la cuenta —`ajedrez` y `ajedrez-mapa`—, el agua del mapa y los puntos pendientes; **aparece solo mientras `ajedrez` esté en `EN_DESARROLLO`** y desaparece sola al pasarlo a «Juegos», sin tocar ninguna constante) · **Cerrar**. No lleva «📲 Instalar solo este juego» (el Ajedrez no tiene manifest ni service worker propios).

## Puntos y recompensas (sección 12)
- **Cada nivel del mapa da 1 punto al perfil, solo la primera vez que se pasa** (`encolarNivel("ajedrez")` en `superado()`; se envía con `vaciarPuntos()` cuando hay internet y sesión). Repetir un nivel no da nada; el botón «✅ Superar» de `?dev=1` tampoco.
- Sin monedas ni estrellas por ahora.

## Claves de `localStorage` (no cambiaron)
`ajedrez:mapa` `{ max, hecho }` · `ajedrez:ganados` `{ "1": true … "5": true }` · `ajedrez:nivel` · `ajedrez:color`. Más las del mapa compartido: `ajedrez-agua` y `ajedrez-mundo-visto`. Las cuatro primeras están en `CLAVES_EXTRA` de `almacen.js` (la copia de seguridad). Si se agrega otra clave `ajedrez:…`, anotarla ahí; el estándar pide que las nuevas terminen en `_v1`.

## Niveles hechos (los 21 anteriores se borraron el 24 nov 2026; los nuevos se agregan de uno en uno)
Datos en `LISTA` de `niveles-ajedrez.js`; la cabecera del archivo explica los tres tipos: **P práctica** (el rival NO mueve), **C colocar** (una pieza en el centro y casillas marcadas) y **F final** (rey y piezas contra el rey rival, que SÍ mueve). El jugador siempre es blancas.

| Nivel | Tipo | Qué ve el jugador | Se supera cuando… |
|---|---|---|---|
| 1 | P · Peones | Tablero completo, rival quieto. «Mueve los peones». Solo se mueven los peones | captura una pieza rival |
| 2 | P · Torres | Igual, «Mueve las torres»; se mueven peones y torres (hay que abrir camino con los peones) | captura una pieza rival **con una torre** |
| 3 | P · Alfiles | Igual, «Mueve los alfiles»; peones y alfiles | captura una pieza rival **con un alfil** |
| 4 | C · Caballo | Un caballo en e4 y **sombras** en sus 8 destinos (c3 c5 d2 d6 f2 f6 g3 g5) | llena las 8 casillas |
| 5 | C · Reina | Una reina en e4 y **8 líneas** (recta y diagonal) con una reina-sombra al final de cada una: a4 a8 b1 e1 e8 h1 h4 h7 | llena las 8 casillas |
| 6 | F · Dos torres | Rey y 2 torres (a1, h1) contra el rey rival en e5 | **jaque mate** |
| 7 | F · Dos alfiles | Rey y 2 alfiles (c1, f1: uno por color de casilla) | **jaque mate** |
| 8 | F · Dos caballos | Rey y 2 caballos (b1, g1) | **dar jaque** (ver abajo) |
| 9 | F · Rey y reina | Rey y reina (d1) | **jaque mate** |
| 10 | F · Rey y torre | Rey y torre (a1) | **jaque mate** |
| 11 | F · Rey y caballo | Rey y caballo (g1) | **dar jaque** |
| 12 | F · Rey y alfil | Rey y alfil (f1) | **dar jaque** |
| 13 | F · Rey y peón | Rey e6, peón e5, rey rival en e8; el peón **sí puede coronar** | **jaque mate** (hay que coronar primero) |

- **Práctica (1-3):** no hay coronación, enroque ni «al paso» (las jugadas a la última fila no se permiten). Al superarlo sale la ventana de fin sobre el tablero («Siguiente nivel ▶» y **«Seguir practicando»**), **el botón «▶ Siguiente nivel» queda fijo junto a ↩ y 🔄** y el jugador sigue moviendo lo permitido todo lo que quiera. El punto del portal se da solo la primera vez. En 2 y 3 se interpretó «basta con comer una pieza» como **comerla con la pieza del nivel** (torre / alfil); para que cuente cualquier captura hay que cambiar `capturaCon` o quitar `pieza === meta.capturaCon` en `jugarTuto`.
- **Colocar (4 y 5):** al llevar la pieza a una sombra queda fija (no se puede volver a elegir) y aparece otra en e4; al llenar las 8 se supera. La pieza se mueve **tocándola y luego tocando la casilla** (arrastrar no está hecho). **En la reina solo valen los finales de línea**: las casillas intermedias de las líneas no son jugada (las líneas solo enseñan hacia dónde puede viajar). ↩ deshace la última colocación.
- **Finales (6-13):** el rey rival lo mueve la computadora con la dificultad 3 (`ia: 3`), así que se defiende pero a veces se equivoca; si se come una pieza sin protección queda «tablas por material» y sale «Reintentar». **Dos metas distintas, a propósito:**
  - **Con rey + un solo alfil o un solo caballo no existe jaque mate** (ni siquiera con ayuda del rival; el motor ya lo declara «tablas por material»), y **con dos caballos tampoco se puede forzar**. Por eso los niveles 8, 11 y 12 piden **dar jaque** y no mate; con eso se superan, y la regla de «material insuficiente» se ignora en ellos. Si se prefiere otra meta (por ejemplo capturar la pieza que se defiende mal, o quitar esos niveles), se cambia `meta` en `niveles-ajedrez.js`.
  - Los niveles 6, 7, 9, 10 y 13 piden **jaque mate** y sí son ganables.
- **Partidas normales (14 en adelante):** todavía **no hay**. Quedó preparado el sistema de **8 dificultades** (motor y Modo libre) y el campo `ia` (1 a 8) y el constructor `G(ia, color, txt)` de `niveles-ajedrez.js` para crearlas; falta decidir cuántas partidas por dificultad.
- **Probado en Node (sin pantalla):** reglas de los niveles 1 a 4 con la misma lógica del juego (16 jugadas iniciales de peón, comer con peón no supera el 2, Txg7 y Axb7 sí, sin coronar ni «al paso», 8 sombras del caballo); en el 5, las 27 casillas de línea, sus 8 finales y la orientación `/` y `\`; en 6-13, que cada posición es válida (blancas mueven, nadie en jaque) y que el jaque se alcanza en 3 jugadas (dos caballos), 4 (caballo) y 1 (alfil) aun con el rey rival quieto. Con el motor a profundidad 6, las blancas dan mate en **4 jugadas con dos torres, 8 con reina y 10 con torre**; **con dos alfiles y con el peón el motor no consiguió el mate** (es una limitación de mi bot de prueba: ambos son finales teóricamente ganados, pero no los he podido comprobar).

## Revisión del 24 nov 2026 (esta migración)
- Probado: sintaxis del JS, coincidencia de todos los ids entre HTML y JS, y en Node el mapa (`total` 3 900, nivel 1 = México, 20 = México 20, 21 = Guatemala 1, 3 900 = China), el progreso con `superarNivel` y `fusionarMapa`. **NO se probó en navegador ni en celular real**: inicio, mapa (botella, mundo, 4 columnas), «¿Salir?», la barra del nivel y el tablero en vertical, horizontal y celular horizontal bajo (el tablero ahora se mide con los márgenes de `.aj`), Ajustes y la sesión.
- La lógica de reglas (`logica-ajedrez.js`, perft en 5 posiciones) y el motor (`ia-ajedrez.js`) **no se tocaron**.

## Pendiente
- Probar todo en navegador y **celular real** (lista de arriba).
- Subir `VERSION` en `sw.js` (hoy 225) al publicar estos cambios. No hay archivos nuevos que anotar: los contornos, las posiciones de países y `almacen.js` ya están en la lista sin internet, y las banderas se guardan solas al verse.
- Decidir: `PUNTOS_LIBRE`; los tres cuadros de datos de la barra del nivel; monedas/estrellas; imagen de tarjeta (`imagenes/ajedrez.webp` ya está anotada en `sw.js`).
- Texto de la tarjeta en `juegos.js`: dice «5 niveles… gana puntos la primera vez que vences cada nivel»; cambiar a 8 y revisar cuando se decida `PUNTOS_LIBRE`.
- **Niveles del 14 en adelante**: las partidas normales con las 8 dificultades (decidir cuántas por dificultad); después, tácticas como mate en 1/2/3, ganar material o defender, con la dificultad de la sección 8 (`compartido/dificultad-niveles.js`, `dificultadDeNivel(n, 3900)`), verificadas con `ia-ajedrez.js`, más un `verificar-niveles-ajedrez.mjs` de consola que no va en `sw.js`).
