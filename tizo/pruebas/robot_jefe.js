// Combate contra Campanón con una estrategia sencilla y distintos reflejos: node pruebas/robot_jefe.js
// Saltar la embestida, esperar a que se estrelle, subirse encima y apartarse. Empieza sin llama, así que un golpe es perder.
const D = require('path').join(__dirname, '..') + '/'; require(D + 'mundo.js'); require(D + 'niveles.js');
const VER = process.argv[2]; const causas = {}; let gana = 0, tot = 0; const T = [];
for (const rea of VER ? [+VER] : [.05, .1, .15, .2, .25]) for (let v = 0; v < (VER ? 2 : 12); v++) {
  const c = Mundo.crea(NIVELES[3]), s = c.s; s.p.x = 9 + v * .9; s.p.y = 13; s.sinReloj = true; s.sem = 7 + v * 31; let n = 0, salta = 0, cola = []; const graba = [[s.p.x, s.sem]]; tot++;
  while (s.jefe !== 'vencido' && !s.muertes && n++ < 120 * 120) {
    // lo que ve va con retraso, como los reflejos de una persona
    const p = s.p, e0 = s.e.find(e => e.k === 'campanon'); cola.push(e0 && { x: e0.x, dir: e0.dir, modo: e0.modo, otros: s.e.filter(o => o !== e0 && o.vivo).map(o => ({ k: o.k, x: o.x, y: o.y, dir: o.dir, suelto: o.suelto })) }); const e = cola.length > rea * 120 ? cola.shift() : cola[0], I = {}; if (e && !e.ya) { e.ya = 1; if (e.modo === 'carga') e.x += e.dir * 11 * rea; for (const o of e.otros) if (o.k === 'onda') o.x += o.dir * 7.5 * rea; }
    if (e) { const d = e.x - p.x, l = Math.abs(d), ve = (q) => { I[q > 0 ? 'de' : 'iz'] = 1; }; const brinca = (x = .42) => { if (p.suelo && salta <= 0) salta = x; };
      if (e.modo === 'mareado') { if (l > .6) ve(d); I.corre = l > 6; if (l < 4.2) brinca(); }
      else if (e.modo === 'carga') { if (Math.sign(-d) === e.dir) { if (l < 6.6) brinca(); if (!p.suelo) ve(-e.dir); } }
      else if (e.modo !== 'cae') { if (l < 9) { const lado = d > 0 ? -1 : 1, fin = lado < 0 ? p.x - 2.6 : 25.4 - p.x; if (fin > 1) { ve(lado); I.corre = 1; } } }
      for (const o of e.otros) { const q = o.x - p.x; if (o.k === 'onda' && Math.abs(q) < 5 && (Math.sign(-q) === o.dir || Math.abs(q) < 1.2)) { I.iz = I.de = I.corre = 0; if (!p.suelo) ve(-o.dir); if (Math.abs(q) < 2.9) brinca(.2); } if (o.k === 'gota' && o.suelto && o.y > 11 && Math.abs(q) < 1.9) brinca(.25); if (o.k === 'gota' && o.suelto && o.y <= 11 && Math.abs(q) < 1.2 && p.suelo) { I.iz = I.de = 0; ve(q > 0 ? -1 : 1); } } }
    if (salta > 0) { I.salto = 1; salta -= Mundo.K.dt; if (salta <= 0) salta = -.03; } else if (salta < 0) salta = Math.min(0, salta + Mundo.K.dt);
    s.ev.length = 0; const ant = e0 && e0.modo; graba.push(I); Mundo.paso(c, I); s.chispas = 0; if (VER) { for (const q of s.ev) console.log((n / 120).toFixed(2), q[0], '| yo', p.x.toFixed(1), p.y.toFixed(1), p.vy.toFixed(0), '| él', e0?.x.toFixed(1), e0?.modo); } if (s.ev.some(q => q[0] === 'muere')) { const o = s.e.find(o => o !== e0 && o.vivo && Math.abs(o.x - p.x) < 1.2 && Math.abs(o.y - p.y) < 1.5); const k = (o ? o.k : 'jefe ' + ant) + ' con ' + (e0 ? e0.vida : '?') + ' vidas'; causas[k] = (causas[k] || 0) + 1; } }
  if (s.jefe === 'vencido') { gana++; T.push(n / 120); if (process.env.RUTAS && gana === 1) require('fs').writeFileSync(process.env.RUTAS + '/rutajefe.json', JSON.stringify(graba)); }
}
T.sort((a, b) => a - b); console.log(`Campanón: gana ${gana} de ${tot} sin recibir un golpe. Duración ${T[0]?.toFixed(0)} a ${T.at(-1)?.toFixed(0)} s. Derrotas:`, causas); if (!gana) process.exitCode = 1;
