// Un vídeo corto con un trozo de cada nivel, con su nombre y su canción, unidos con fundidos breves.
//   FUENTES=1 node herramientas/trailer.js salida.mp4 [ancho alto cuadros por segundo]
// Cada trozo empieza en el primer golpe fuerte del nivel (def.demo); TROZOS='n1:64:16 n4:150:16' elige otros (nivel:tiempo:cuántos tiempos).
// TAREAS procesos a la vez (2 si no se dice).
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), D = path.join(__dirname, '..'), [,, sale = 'trailer.mp4', W = 1280, H = 720, CPS = 30] = process.argv;
require(path.join(D, 'pruebas/comun.js')); const L = Niveles.lista, T = process.env.TROZOS ? process.env.TROZOS.split(/\s+/).map(q => { const [id, b, n] = q.split(':'); return [id, +b, +n]; }) : L.map(d => [d.id, d.demo ?? 64, Math.round(7.5 * d.bpm / 60 / 4) * 4]), CARAS = ['vertice', 'mirada', 'risa', 'ciclope', 'fractal', 'circulo'];
const dir = fs.mkdtempSync(path.join(process.env.TMP_TRAILER || os.tmpdir(), 'trailer-')), F = T.map((_, i) => path.join(dir, i + '.mp4'));
(async () => {
  let i = 0; const uno = async () => { while (i < T.length) { const k = i++, [id, b, n] = T[k], d = L.find(q => q.id === id); await new Promise((si, no) => { const p = spawn(process.execPath, [path.join(__dirname, 'video.js'), id, b, b + n, F[k], W, H, CPS], { env: { ...process.env, TITULO: d.nombre, OPC: JSON.stringify({ cara: CARAS[k % 6] }) }, stdio: ['ignore', 'inherit', 'inherit'] }); p.on('close', c => c ? no(Error(id + ' ha fallado')) : si()); }); } };
  await Promise.all(Array.from({ length: +process.env.TAREAS || 2 }, uno)); const dura = F.map(f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f])), FX = .25; let v = '[0:v]settb=AVTB[v0]', a = '[0:a]anull[a0]', t = dura[0];
  for (let k = 1; k < F.length; k++) { v += `;[${k}:v]settb=AVTB[w${k}];[v${k - 1}][w${k}]xfade=transition=fade:duration=${FX}:offset=${(t - FX).toFixed(3)}[v${k}]`; a += `;[a${k - 1}][${k}:a]acrossfade=d=${FX}:c1=tri:c2=tri[a${k}]`; t += dura[k] - FX; }
  const z = F.length - 1; execFileSync('ffmpeg', ['-v', 'error', '-y', ...F.flatMap(f => ['-i', f]), '-filter_complex', `${v};${a}`, '-map', `[v${z}]`, '-map', `[a${z}]`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', sale]); fs.rmSync(dir, { recursive: true }); console.log(`${sale}: ${t.toFixed(1)} s, ${(fs.statSync(sale).size / 1e6).toFixed(1)} MB`);
})();
