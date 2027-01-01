// Cuánto cuesta dibujar el fondo de cada mundo, comparado con el de Vértice: node pruebas/coste.js [n2 n3 ...]
// Se mide sin tarjeta gráfica, así que los milisegundos no dicen nada; la proporción sí: un fondo que cueste cuatro veces más que el primero irá mal en móviles.
const fs = require('fs'), path = require('path'), D = path.join(__dirname, '..'), ids = ['n1', ...process.argv.slice(2).filter(x => x !== 'n1')]; if (ids.length === 1) ids.push('n2', 'n3', 'n4', 'n5', 'n6');
(async () => {
  const { chromium } = require('playwright'), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), g = await b.newPage({ viewport: { width: 640, height: 360 } }); g.on('pageerror', e => console.error('ERROR', e.message));
  await g.setContent('<canvas id=c></canvas>'); for (const f of ['nucleo.js', 'niveles.js', 'pintor.js', 'escena.js', ...ids.map(i => `fondos/${i}.js`)]) await g.addScriptTag({ content: fs.readFileSync(path.join(D, f), 'utf8') });
  const r = await g.evaluate(async ids => {
    const P = Pintor.crea(document.getElementById('c')), gl = P.gl, px = new Uint8Array(4), R = {}, M = {}; const nivel = a => Niveles.compila({ id: 'z' + a, nombre: 'z', lados: 4, cancion: 'c1', bpm: 130, fin: 110, arte: a, toques: [], hace() {} });
    const E = { ven: { w: 640, h: 360 }, c1: [1, 1, 0], c2: [1, 0, 1], cara: '' }; for (const a of ids) { const nv = nivel(a), m = Nucleo.crea(nv); M[a] = { S: Escena.monta(P, nv, null), m, nv }; }
    const mom = a => { const m = Niveles.arte[a].momentos || {}; return [(m.estrofa ?? 16) + 4.3, (m.drop ?? 44) + 4.3, (m.calma ?? 60) + 6.3, (m.drop2 ?? 76) + 4.3]; }, cuadro = (a, t) => { const t0 = performance.now(); M[a].S.cuadro({ ...E, b: t, s: M[a].m.s, y: .5 }); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t0; };
    const menor = L => Math.min(...L); // el más rápido: el que menos ha molestado el resto de la máquina
    for (const a of ids) R[a] = [[], [], [], []]; const base = {}; P.mide(640, 360, { esc: 1, fondo: .05, capas: 3, espejo: 0 }); for (const a of ids) { mom(a).forEach(t => cuadro(a, t)); base[a] = mom(a).map(t => menor([1, 2, 3, 4, 5].map(() => cuadro(a, t)))); }
    P.mide(640, 360, { esc: 1, fondo: 2.2, capas: 3, espejo: 0 }); for (let v = 0; v < 6; v++) for (const a of ids) mom(a).forEach((t, i) => R[a][i].push(cuadro(a, t))); for (const a of ids) R[a] = R[a].map((L, i) => Math.max(0, menor(L) - base[a][i])); return { R, base };
  }, ids); await b.close();
  const n = r.R.n1.reduce((s, x) => s + x, 0) / 4; console.log('mundo   estrofa  drop  calma  drop2   (veces lo que cuesta el fondo de Vértice)   figuras, ms'); for (const a of ids) console.log(a.padEnd(6), r.R[a].map(x => (x / n).toFixed(2).padStart(6)).join(' '), '   ', (r.base[a].reduce((s, x) => s + x, 0) / 4).toFixed(1));
})();
