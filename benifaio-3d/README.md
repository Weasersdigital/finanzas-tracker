# Conduce por Benifaió

Mapa 3D conducible de Benifaió (3,6 × 4 km, incluye Almussafes). Página estática: sirve la carpeta con cualquier servidor web y abre `index.html`.

- `mundo.js`: terreno, calles, edificios y colisiones. `juego.js`: coche, cámaras, tráfico, plano y mandos.
- `mapa.json`, `edificios.json`: datos generados. Para regenerarlos: `mkdir data ter`, `python herramientas/descargar.py`, `python herramientas/construir.py .` (requiere pyarrow, shapely, scipy y pillow).

Datos © colaboradores de OpenStreetMap (ODbL), Instituto Geográfico Nacional, Overture Maps; relieve de Terrain Tiles (AWS Open Data).
