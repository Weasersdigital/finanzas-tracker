// Comprueba los niveles sin navegador: node pruebas/robot.js NIVEL [botella]
// Busca una ruta con las reglas reales del juego. Recibir un golpe cuenta como fallo y no gasta Fogonazo.
const path = require('path'), fs = require('fs'), D = path.join(__dirname, '..') + '/'; require(D + 'mundo.js'); require(D + 'niveles.js');
const k = +process.argv[2], que = process.argv[3], LIM = +(process.env.LIMITE || 50) * 1000, N = NIVELES[k], torre = k === 3, m = Mundo.crea(N), t0 = Date.now(); m.s.sinReloj = true;
const A = [{ de: 1, corre: 1 }, { de: 1, corre: 1, salto: 1 }, { de: 1 }, { de: 1, salto: 1 }, {}, { salto: 1 }, { iz: 1, corre: 1 }, { iz: 1, corre: 1, salto: 1 }, { iz: 1 }, { iz: 1, salto: 1 }, { ab: 1 }];
const b = que === undefined ? null : N && m.n.d.botes[+que], W = m.n.W; const salida = b && !torre ? b[0] : 0, cueva = b && m.n.zonas.findIndex(z => b[0] >= z.x0 && b[0] < z.x1);
// para las botellas de la cueva, primero hay que llegar al pozo
const meta = s => { if (!b) return null; if (s.botes[+que]) { const z = m.n.d.pozos[1]; return [z.x, z.y, -400]; } if (cueva > 0 && s.zona === 0) { const z = m.n.d.pozos[0]; return [z.x, z.y, 400]; } return [b[0], b[1] + .6, 0]; };
const nota = s => { const p = s.p, q = meta(s); if (q) { const dx = Math.abs(p.x - q[0]); return -q[2] - (torre ? Math.abs(p.y - q[1]) * 2 + dx * .5 : dx + Math.abs(p.y - q[1]) * (dx < 12 ? 1.2 : .1)) + (p.suelo ? .5 : 0) - (s.pozo > 0 ? -50 : 0); } return torre ? -p.y + (p.suelo ? .6 : 0) : p.x + (p.suelo ? .5 : 0); };
const hecho = s => b ? s.botes[+que] && (!(cueva > 0) || s.zona === 0 && s.pozo <= 0 && s.p.suelo) : torre ? s.jefe : s.fin > 0;
let F = [{ m, h: null, a: 0 }], top = -1e9, ok = null, n = 0; const vis = new Map();
while (!ok && Date.now() - t0 < LIM) {
  const S = []; for (const f of F) for (let a = 0; a < A.length && !ok; a++) { const c = Mundo.clona(f.m); for (let i = 0; i < 14; i++) { c.s.ev.length = 0; Mundo.paso(c, A[a]); c.s.chispas = 0; if (hecho(c.s)) break; } const p = c.s.p; if (!hecho(c.s) && (!b && c.s.zona > 0 || c.s.muerto > 0 || c.s.muertes || p.inv > 0 || c.s.fin)) continue; const q = { m: c, h: f, a }; if (hecho(c.s)) { ok = q; break; }
    const key = [Math.round(p.x * 2), Math.round(p.y * 2), Math.round(p.vx / 3), Math.round(p.vy / 5), Math.floor(c.s.t * 1.5) % 8, c.s.zona, Math.ceil(c.s.pozo * 9), b && c.s.botes[+que]].join(); if ((vis.get(key) || 0) >= 2) continue; vis.set(key, (vis.get(key) || 0) + 1); q.v = nota(c.s); S.push(q); }
  S.sort((a, b) => b.v - a.v); const C = {}; F = S.filter(q => { const p = q.m.s.p, z = Math.round(p.x) + ',' + Math.round(p.y / 2); return (C[z] = (C[z] || 0) + 1) <= 4; }).slice(0, 150); n++; if (!F.length) break; top = Math.max(top, F[0].v);
}
const nom = N.nombre + (b ? ', botella ' + (+que + 1) : '');
if (ok) { const L = []; for (let q = ok; q.h; q = q.h) L.push(q.a); L.reverse(); if (process.env.RUTAS) fs.writeFileSync(`${process.env.RUTAS}/ruta${k}${b ? 'b' + que : ''}.json`, JSON.stringify(L)); console.log('BIEN  ', nom, 'en', ok.m.s.t.toFixed(1), 's'); } else { const p = F[0]?.m.s.p; console.log('FALLO ', nom, 'se queda en', p ? [p.x.toFixed(1), p.y.toFixed(1)].join(', ') : 'nada', 'nota', top.toFixed(1)); process.exitCode = 1; }
