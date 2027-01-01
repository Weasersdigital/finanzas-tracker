# Compás: diseño

Juego de ritmo y plataformas de un solo botón. El personaje avanza solo; tocas para saltar. Nombre, personajes, niveles, dibujos y música son propios.

**Compás** es a la vez la medida de la música y la herramienta de dibujar círculos. De ahí sale todo: el mundo es geometría que se mueve con la canción.

## La regla que lo ordena todo

El tiempo del juego se mide en **tiempos de la canción** (1 tiempo = 60 / bpm segundos) y el espacio en **casillas**.

- A velocidad normal se recorren 4 casillas por tiempo, así que la cuadrícula del nivel es la cuadrícula de la música.
- Un salto dura **exactamente un tiempo** y sube 2,2 casillas. Quien mantiene pulsado cae siempre sobre el pulso.
- La posición horizontal depende solo del tiempo, nunca de lo que hace el jugador. Por eso la música y el nivel no se pueden separar.

## Los seis niveles

La dificultad se cuenta en lados: un triángulo es lo más fácil y un círculo, con infinitos lados, casi imposible.

| Nivel | Lados | Canción | Idea nueva |
|---|---|---|---|
| Vértice | 3 | 130 bpm, electro luminoso | cubo y nave |
| Bisectriz | 4 | 136 bpm, funk de ocho bits | bola, aros y trampolines |
| Tangente | 5 | 140 bpm, trance melódico | onda |
| Órbita | 6 | 150 bpm, hardstyle | platillo y gravedad del revés |
| Fractal | 8 | 140 bpm a medio tiempo, dubstep | rayo y cambios de velocidad |
| La cuadratura del círculo | infinitos | 160 bpm, drumstep | todo a la vez |

## Piezas

- **Formas**: cubo, nave, bola, platillo, onda y rayo. Cada una hace una sola cosa con el botón.
- **Mundo**: bloques, cuestas en diagonal, pinchos, sierras, aros, trampolines y monedas. Todo puede moverse, y se mueve con el tiempo de la canción, así que está en el mismo sitio en cada intento.
- **Cambios**: de forma, de gravedad, de tamaño, de velocidad; **voltea**, que da la vuelta a la pantalla como una página y hace jugar hacia el otro lado; y el **gemelo**: otro personaje reflejado en el eje del tramo que hace lo mismo del revés. Si se estrella uno, mueren los dos.

## Cómo se hace un nivel

1. `node pruebas/partitura.js c2` enseña la canción compás a compás. Cada salto tiene que caer en una nota o en un golpe.
2. El recorrido va en `niveles/nN.js` y el aspecto en `fondos/nN.js`. El aspecto cuelga de los `momentos` de la canción (entrada, estrofa, subida, drop, calma...), de modo que se recoloca solo si un nivel propio usa otra canción.
3. `robot.js` juega con la partitura y con «gente» de distinto pulso, `explora.js` recorre todo lo que se puede hacer, `esquema.js` dibuja el plano con la melodía debajo y `foto.js` saca fotos del juego real. `todo.js` lo pasa todo.

## Archivos

- `nucleo.js`: las reglas. No dibuja ni suena, así que se prueba con node.
- `niveles.js` y `niveles/`: cómo se describe un nivel y los seis niveles.
- `gente.js`: imita a una persona con más o menos pulso. `generador.js`: inventa niveles sobre las notas de una canción y los examina con esa gente. `inventados.js`: qué nivel toca hoy y los que se piden. `dias.js`: recetas ya comprobadas de un año de niveles del día.
- `pintor.js`: el dibujo con WebGL. `escena.js`: qué se dibuja en cada cuadro. `fondos/`: el mundo de cada nivel.
- `juego.js`: la partida (reloj, botón, práctica, guardar). `menu.js`: las pantallas. `editor.js`: crear niveles.
- `sonido.js` y `musica/`: canciones grabadas (`.mp3`) y sus golpes (`.json`).
- `herramientas/`: el sintetizador propio (`sinte.js`), las partituras de las canciones, `graba.js` y `mide.js` para grabarlas y medirlas, `piloto.js` para escribir vuelos, `dias.js`, que prepara el calendario, y `video.js`, que graba en vídeo al robot jugando un trozo con su canción.
- `pruebas/`: robots que juegan los niveles y un navegador que recorre el juego.

## Comprobar que todo sigue bien
- `node pruebas/todo.js`: las reglas, y de cada nivel que la partitura llega, que las monedas se alcanzan, que nada se rompe tocando al azar y que sus archivos existen.
- `node pruebas/pantallas.js`: abre el juego en un navegador y lo recorre con ratón, teclado, dedos y mando: entrar, ganar, practicar, el nivel de hoy, el taller, los ajustes, datos guardados rotos, sin canción, cambiar de pestaña, perder la tarjeta gráfica, que una llamada corte el sonido, que el navegador vaya frenado y nueve pantallas en siete tamaños.
- `node pruebas/sincronia.js`: los golpes de cada canción suenan cuando el juego los espera.
- `node pruebas/coste.js` y `node pruebas/cpu.js`: lo que cuesta dibujar cada mundo.
- `RAIZ=carpeta` en las que abren el navegador prueba una copia, por ejemplo la que se va a entregar.

## El taller
Personajes (`CARAS` en `escena.js`), estelas y choques (`estela`, `polvora`) se eligen en el taller. Cada uno tiene su condición en `menu.js` (`CARA`, `ESTELA`, `CHOQUE`): monedas, niveles, intentos, saltos, práctica, niveles del día. Lo que se acaba de conseguir se avisa al chocar o al terminar un nivel. Las estelas marcan la canción: «Puntos» y «Figuras» dejan una señal en cada trozo de tiempo y «Pulso» engorda con el bombo. En forma de onda la línea se pinta siempre, porque es la que enseña el camino.

## El nivel de hoy y los inventados

El generador compone un nivel entero a partir de un número, una canción y una dificultad: el mismo número da siempre el mismo nivel, en cualquier navegador.

1. Reparte la canción en tramos y le da a cada uno forma, velocidad y alguna gracia (por el techo, con gemelo, con la gravedad que cambia a mitad).
2. Decide cuándo se toca, siempre sobre notas, y coloca el mundo alrededor de la trayectoria. Las frases que se repiten en la canción se juegan igual.
3. Lo examina: lo juegan la partitura y catorce personas imitadas con 25 ms de error en cada tramo. La frase que falla o que es demasiado cruel se vuelve a inventar.

El de hoy sale del calendario `dias.js`, donde cada día ya viene comprobado con sesenta partidas. El lunes es fácil y el domingo, durísimo. Si el calendario se acaba, el juego lo inventa y lo examina en el momento.
