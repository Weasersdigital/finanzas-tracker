# Tizo y el Faro Apagado

Juego de plataformas 2D original para ordenador. Tizo, una brasa, enciende los faroles de cuatro islas a oscuras.
Esta versión trae la primera isla completa, la **Costa de Cuerdas**: tres niveles, la subida al faro y su jefe, Campanón.

Se abre `index.html` en el navegador. No hay que instalar ni compilar nada.

| Tecla | Acción |
| --- | --- |
| ← → o A D | moverse |
| Espacio, ↑, W o Z | saltar (mantener para subir más) y, otra vez en el aire, Fogonazo por 3 chispas |
| Mayús o X | correr y lanzar sal |
| ↓ o S | agacharse y bajar por los pozos |
| Esc o P | pausa |

También funciona con mando. Las teclas se cambian en Ajustes, donde están además el volumen de música y efectos, jugar sin reloj, la llama infinita y menos destellos. El avance se guarda en el navegador.

## Archivos

- `mundo.js`: las reglas (movimiento, choques, enemigos, jefe). No dibuja nada, así que se puede probar con node. Los números del salto están en `K`, al principio.
- `niveles.js`: los cuatro niveles, escritos con órdenes cortas que se explican en la cabecera.
- `arte.js`: todo el dibujo, con formas propias.
- `sonido.js`: música y efectos sintetizados. Cada farol encendido añade un instrumento.
- `juego.js`: cámara, controles, menús, marcador y guardado.
- `bases.html`: la investigación y las bases de diseño aprobadas.

## Pruebas

```
node pruebas/robot.js 0        # ¿se puede terminar el nivel 1 sin un golpe ni un Fogonazo? (0 a 3)
node pruebas/robot.js 0 2      # ¿se alcanza su tercera botella? (0 a 2)
node pruebas/robot_jefe.js     # 60 combates contra Campanón con distintos reflejos
node pruebas/azar.js           # pulsaciones al azar: que nada se rompa
```
