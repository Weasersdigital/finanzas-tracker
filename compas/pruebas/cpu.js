// Milisegundos de procesador que gasta cada cuadro en cada mundo, sin dibujar: node pruebas/cpu.js [n1 n2 ...]
// Juega un nivel inventado con ese arte a 60 cuadros por segundo. En un móvil corriente cuenta de cuatro a seis veces más: por encima de 1,5 ms hay que mirarlo.
const fs = require('fs'), path = require('path'), D = path.join(__dirname, '..'); require(D + '/pruebas/comun.js'); require(D + '/generador.js');
const A = process.argv.slice(2), ids = A.length ? A : ['n1', 'n2', 'n3', 'n4', 'n5', 'n6'], TIPO = Object.fromEntries(fs.readFileSync(D + '/pintor.js', 'utf8').match(/const TIPO = \{([^}]*)\}/)[1].split(',').map(x => x.split(':').map(y => y.trim())).map(([k, v]) => [k, +v]));
const hex = s => { if (Array.isArray(s)) return s; const n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }; const PAL = eval(fs.readFileSync(D + '/pintor.js', 'utf8').match(/const PAL = (\[[^\]]*\])/)[1]); globalThis.Pintor ||= { TIPO, PAL, hex }; require(D + '/escena.js'); for (const a of ids) require(`${D}/fondos/${a}.js`);
const C = JSON.parse(fs.readFileSync(D + '/musica/c1.json')), def = Generador.nivel(77, C, { dureza: 2 });
for (const a of ids) {
  let n = 0, nm = 0; const P = { W: 1280, H: 720, TIPO, cal: { px: 1, esc: 1 }, estilo() {}, preparado: () => true, empieza() { n = 0; }, get n() { return n; }, fig() { n++; }, pinta() { nm = Math.max(nm, n); } };
  const nv = Niveles.compila({ ...def, arte: a }), M = Escena.monta(P, nv, C), E = { ven: { w: 1280, h: 720 }, c1: [1, 1, 0], c2: [1, 0, 1], cara: 'vertice' }, T = []; let sum = 0;
  for (let v = 0; v < 3; v++) { const m = Nucleo.crea(nv), p = Niveles.boton(nv.toques), paso = 1 / 60 * nv.bpm / 60; M.olvida(0); let k = 0; for (let b = 0; b < nv.fin; b += paso) { while (m.s.n * Nucleo.DT < b && !m.s.muerto && !m.s.fin) Nucleo.paso(m, p(m.s.n * Nucleo.DT)); const t0 = process.hrtime.bigint(); for (const e of m.s.ev) M.suceso(e, b, m.s, E); m.s.ev.length = 0; M.cuadro({ ...E, b, s: m.s, y: m.s.y }); const t = Number(process.hrtime.bigint() - t0) / 1e6; if (v) { T.push(t); sum += t; } n = 0; } }
  T.sort((x, y) => x - y); console.log(`${a}: media ${(sum / T.length).toFixed(2)} ms, 99 % por debajo de ${T[Math.floor(T.length * .99)].toFixed(2)} ms, máximo de figuras ${nm}${nv.fallo ? ' (la partitura muere)' : ''}`);
}
