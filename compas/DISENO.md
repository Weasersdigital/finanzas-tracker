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
- **Cambios**: de forma, de gravedad, de tamaño, de velocidad, y el **gemelo**: otro personaje reflejado en el eje del tramo que hace lo mismo del revés. Si se estrella uno, mueren los dos.

## Cómo se hace un nivel

1. `node pruebas/partitura.js c2` enseña la canción compás a compás. Cada salto tiene que caer en una nota o en un golpe.
2. El recorrido va en `niveles/nN.js` y el aspecto en `fondos/nN.js`. El aspecto cuelga de los `momentos` de la canción (entrada, estrofa, subida, drop, calma...), de modo que se recoloca solo si un nivel propio usa otra canción.
3. `robot.js` juega con la partitura y con «gente» de distinto pulso, `explora.js` recorre todo lo que se puede hacer, `esquema.js` dibuja el plano con la melodía debajo y `foto.js` saca fotos del juego real. `todo.js` lo pasa todo.

## Archivos

- `nucleo.js`: las reglas. No dibuja ni suena, así que se prueba con node.
- `niveles.js` y `niveles/`: cómo se describe un nivel y los seis niveles.
- `pintor.js`: el dibujo con WebGL. `escena.js`: qué se dibuja en cada cuadro. `fondos/`: el mundo de cada nivel.
- `juego.js`: la partida (reloj, botón, práctica, guardar). `menu.js`: las pantallas. `editor.js`: crear niveles.
- `sonido.js` y `musica/`: canciones grabadas (`.mp3`) y sus golpes (`.json`).
- `herramientas/`: el sintetizador propio y las partituras de las canciones.
- `pruebas/`: robots que juegan los niveles.
