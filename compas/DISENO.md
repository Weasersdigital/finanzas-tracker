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

## Archivos

- `nucleo.js`: las reglas. No dibuja ni suena, así que se prueba con node.
- `niveles.js` y `niveles/`: cómo se describe un nivel y los seis niveles.
- `pintor.js` y `fondos/`: el dibujo con WebGL.
- `sonido.js` y `musica/`: canciones grabadas (`.mp3`) y sus golpes (`.json`).
- `herramientas/`: el sintetizador propio y las partituras de las canciones.
- `pruebas/`: robots que juegan los niveles.
