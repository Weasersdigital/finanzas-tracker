# Conduce por Benifaió

Mapa 3D a escala 1:1 de Benifaió (Valencia) para conducir en primera y tercera persona. Página estática: sirve la carpeta por HTTP y abre `index.html`.

| Archivo | Qué hace |
|---|---|
| `mundo.js` | Geometría de calles, edificios, puentes y túneles; colisiones |
| `materiales.js` | Materiales fotográficos, ortofoto y fachadas con huecos con profundidad |
| `imagen.js` | Cielo HDR, sombras con penumbra, oclusión, reflejos en el suelo, luz volumétrica, desenfoque de movimiento y etalonaje |
| `huellas.js` | Marcas de neumático: rodadas hundidas en tierra y goma en el asfalto |
| `clima.js` | Partículas: lluvia, motas, humo, polvo y agua levantada |
| `vida.js` | Vegetación, coches del tráfico y sierras lejanas |
| `juego.js` | Conducción, cámaras, tráfico, mandos, plano, dinero, gasolina y sonido |
| `coche.js`, `coche.json` | Porsche 718 Cayman GT4 RS |
| `calle.js` | Andar, subir y bajar del coche, peatones |
| `persona.js`, `pelo.js`, `cuerpo.json`, `cuerpa.json` | Personajes, ropa, peinados y barbas |
| `interior.js`, `comercios.js` | Interiores y qué se hace en cada comercio |
| `mercadona.js`, `iglesia.js`, `gimnasio.js`, `gasolina.js` | Sitios con diseño propio |
| `herramientas/` | Guiones que generan los datos a partir de las fuentes |

## Qué es real y qué no

Reales: trazado y nombres de calles, plantas de los edificios, relieve, ortofoto (suelo y cubiertas), posición de los cultivos arbolados (detectados en la ortofoto) y sierras. Recreados: fachadas, coches aparcados, tráfico, farolas e interiores. El gimnasio, el Mercadona, la iglesia y los locales de `FOTO` en `comercios.js` siguen fotos públicas; el resto se recrea según su oficio. Los precios son orientativos.

## Fuentes y licencias

- OpenStreetMap (ODbL) y Overture Maps, versión 2026-12-16.0.
- Ortofoto PNOA y relieve: Instituto Geográfico Nacional, CC BY 4.0, scne.es.
- Materiales y cielos: Poly Haven, CC0.
- Coche del jugador: «Porche 718 Cayman GT4 (Unrigged)», TorresVisuals (Sketchfab), CC BY 4.0, simplificado y con las piezas del RS añadidas.
- Personas: MakeHuman, CC0.
- Tráfico (Sketchfab, vía Objaverse, CC BY 4.0, simplificado y repintado): Peugeot 206 (thcyrax), Smart ForTwo (Daniel Zhabotinsky), Renault R4 (nicovandijk), Minivan (Han66st), Vandura (IAmXenith).
