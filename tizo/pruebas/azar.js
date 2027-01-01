// Pulsaciones al azar en los cuatro niveles: node pruebas/azar.js [partidas por nivel]
// Vigila que nada se rompa: sin valores imposibles, sin quedarse dentro de una pared y sin sucesos atascados.
const D = require('path').join(__dirname, '..') + '/'; require(D + 'mundo.js'); require(D + 'niveles.js');
const N = +process.argv[2] || 40; let sem = 11; const r = () => (sem = (sem * 16807) % 2147483647) / 2147483647; let mal = 0;
NIVELES.forEach((def, k) => {
  let pasos = 0, muertes = 0, pozos = 0, lejos = 0, golpes = 0, jefes = 0, dentro = 0; const todos = {};
  for (let j = 0; j < N; j++) {
    const m = Mundo.crea(def), s = m.s; let I = {}, queda = 0; if (j % 2) { const f = m.n.d.faroles[Math.floor(r() * m.n.d.faroles.length)]; s.p.x = f[0]; s.p.y = f[1]; } if (k === 3 && j % 4 === 3) { s.p.x = 10; s.p.y = 13; } s.p.llama = Math.floor(r() * 3);
    for (let n = 0; n < 120 * 45; n++) {
      if (queda-- <= 0) { queda = 6 + r() * 60; const a = r(); I = { de: a < .55, iz: a > .7, ab: r() < .12, salto: r() < .5, corre: r() < .6 }; } else if (r() < .02) I = { ...I, salto: !I.salto };
      Mundo.paso(m, I); pasos++; const p = s.p; for (const e of s.ev) { todos[e[0]] = 1; if (e[0] === 'muere') muertes++; if (e[0] === 'golpe') golpes++; if (e[0] === 'pozo') pozos++; if (e[0] === 'jefe') jefes++; } s.ev.length = 0; lejos = Math.max(lejos, k === 3 ? 76 - p.y : p.x);
      if (![p.x, p.y, p.vx, p.vy, s.reloj].every(Number.isFinite) || s.e.some(e => !Number.isFinite(e.x + e.y))) { console.log('MAL valor imposible', k, n); mal++; break; }
      if (!(s.muerto > 0) && !(s.pozo > 0) && !s.fin) { const t = Mundo.casilla(m, Math.floor(p.x), Math.floor(p.y - .3)); if (t >= 1 && t <= 3) { dentro++; if (dentro > 3) { console.log('MAL dentro de una pared', k, p.x.toFixed(2), p.y.toFixed(2)); mal++; break; } } else dentro = 0; }
      if (s.e.length > 60 || s.bolas.length > 2 || s.cosas.length > 20) { console.log('MAL se acumulan cosas', k, s.e.length, s.cosas.length); mal++; break; }
      if (s.fin) break;
    }
  }
  console.log(def.nombre + ':', (pasos / 120 / 60).toFixed(0), 'min de juego,', muertes, 'muertes,', golpes, 'golpes,', pozos, 'pozos,', jefes, 'jefes, llega a', lejos.toFixed(0), '|', Object.keys(todos).join(' '));
});
console.log(mal ? 'FALLOS: ' + mal : 'Sin fallos'); process.exitCode = mal ? 1 : 0;
