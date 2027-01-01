// Prepara el calendario de niveles diarios: dias.js, con la receta de cada día ya comprobada.
//   node herramientas/dias.js 0 365 [archivo]      desde qué día hasta cuál (el 0 es el 1 de enero de 2027)
// Para cada día prueba semillas hasta que un nivel pasa el examen: la partitura llega, la gente con 25 ms de error acaba
// más o menos lo que toca a esa dificultad, las muertes no se juntan en un sitio y sin jugar no se avanza.
// Reparte los días entre TAREAS procesos (3 si no se dice).
const fs = require('fs'), path = require('path'), D = path.join(__dirname, '..'), [,, a = 0, z = 30, sale = path.join(D, 'dias.js'), parte] = process.argv, TAREAS = +process.env.TAREAS || 3;
const SEMANA = [4, 0, 1, 1, 2, 2, 3], semanaDe = n => ((n + 5) % 7 + 7) % 7; // igual que en inventados.js
const META = [[.97, 1], [.85, 1], [.62, .95], [.32, .76], [.06, .34]]; // parte de la gente (25 ms) que tiene que acabar, por dificultad
if (parte === undefined) {
  const { spawn } = require('child_process'), R = {}; let quedan = TAREAS; for (let i = 0; i < TAREAS; i++) { const p = spawn(process.execPath, [__filename, a, z, sale, i], { stdio: ['ignore', 'pipe', 'inherit'] }); let t = ''; p.stdout.on('data', d => { t += d; const L = t.split('\n'); t = L.pop(); for (const l of L) { const [n, r, x] = JSON.parse(l); R[n] = r; console.log(n, JSON.stringify(r), x); } }); p.on('close', () => { if (--quedan) return; const N = Object.keys(R).map(Number).sort((p, q) => p - q); fs.writeFileSync(sale, `// Un nivel para cada día, a partir del 1 de enero de 2027: [semilla, dificultad, canción, aspecto, frases rehechas]. Lo escribe herramientas/dias.js\nglobalThis.Dias = {\n${N.map(n => `${n}: ${JSON.stringify(R[n]).replace(/"(\d+)":/g, '$1:').replace(/"/g, "'")}`).join(',\n')}\n};\n`); console.log(`${N.length} días en ${sale}`); }); }
} else {
  require(path.join(D, 'pruebas/comun.js')); if (!globalThis.Generador) require(path.join(D, 'generador.js')); const { crea, paso, DT } = Nucleo, CANC = fs.readdirSync(path.join(D, 'musica')).filter(f => /^c\d\.json$/.test(f)).map(f => JSON.parse(fs.readFileSync(path.join(D, 'musica', f)))), ARTES = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6'], nc = CANC.length;
  // el reparto: en nc días suenan todas las canciones y cada vuelta cambia el orden; el aspecto nunca repite el de ayer
  const cancionDe = n => { const v = Math.floor(n / nc), i = (n % nc + nc) % nc; return (i * (nc % 5 && v % 2 ? 5 : 1) + v * 2 + (v % 3)) % nc; }, arteDe = n => (n * 5 + Math.floor(n / 6) * 2 + 3) % 6;
  const llega = (nv, p) => { const m = crea(nv); while (!m.s.muerto && !m.s.fin) { paso(m, p); m.s.ev.length = 0; } return m.s.n * DT / nv.fin; };
  for (let n = +a + +parte; n <= +z; n += TAREAS) {
    const k = SEMANA[semanaDe(n)], C = CANC[cancionDe(n)], [lo, hi] = META[k]; let mejor = null;
    for (let j = 0; j < 14; j++) {
      const s = 7001 + n * 17 + j * 100003, d = Generador.nivel(s, C, { dureza: k }); if (!d) continue; const nv = Niveles.compila({ ...d, sinAdorno: true }); if (nv.fallo) continue;
      if (llega(nv, false) > .12 || llega(nv, true) > .12) continue; const cae = {}, G = 60; let bien = 0, mal = 0; for (let i = 0; i < G; i++) { const m = Gente.juega(nv, 25, { az: Gente.dado(i * 977 + 5) }); if (m.s.muerto) { const f = Math.floor(m.s.n * DT / 8); cae[f] = (cae[f] || 0) + 1; mal++; } else bien++; }
      const q = bien / G, junta = mal > 9 ? Math.max(...Object.values(cae)) / mal : 0, formas = new Set(d.tramos.map(t => t.forma)).size, pena = Math.max(0, lo - q) * 3 + Math.max(0, q - hi) * 2 + Math.max(0, junta - .42) * 1.5 + Math.max(0, Math.min(4, 3 + (k > 1)) - formas) * .15; if (!mejor || pena < mejor.pena) mejor = { pena, r: [s, k, C.id, ARTES[arteDe(n)], d.otra], x: `acaba ${Math.round(q * 100)} %, peor trozo ${Math.round(junta * 100)} %, ${formas} formas, intento ${j + 1}` }; if (pena < .001) break;
    }
    console.log(JSON.stringify([n, mejor?.r || null, mejor?.x || 'NADA']));
  }
}
