// Lo que comparten los robots: cargar los niveles y jugar.
const fs = require('fs'), path = require('path'), D = path.join(__dirname, '..') + '/'; require(D + 'nucleo.js'); require(D + 'niveles.js');
for (const f of fs.readdirSync(D + 'niveles').filter(f => f.endsWith('.js')).sort()) require(D + 'niveles/' + f); if (process.env.EXTRA) require(require('path').resolve(process.env.EXTRA)); // EXTRA=archivo.js: un nivel de prueba suelto
const { crea, clona, paso, PASOS, DT } = Nucleo;
function nivel(id) { const d = Niveles.lista.find(d => d.id === id); if (!d) { console.error('No existe el nivel', id, '. Hay:', Niveles.lista.map(d => d.id).join(' ')); process.exit(2); } return Niveles.compila(d); }
let sem = 7; const azar = () => (sem = (sem * 16807) % 2147483647) / 2147483647, semilla = n => { sem = n * 7919 % 2147483646 + 1; for (let i = 0; i < 3; i++) azar(); }, gauss = () => Math.sqrt(-2 * Math.log(azar() + 1e-12)) * Math.cos(6.283185 * azar());
// Juega como una persona: sigue la partitura con errores de «ms» milésimas. En nave, onda y platillo corrige sobre la marcha.
function persona(nv, ms, n0 = 0, m = crea(nv), hasta = 1e9) {
  const s = m.s, e = ms / 1000 * nv.bpm / 60, T = nv.toques.map(([a, b]) => { const d = gauss() * e; return [a + d, Math.max(a + d + .05, b + d + gauss() * e * .5)]; }); let i = 0, des = false, real = false, cambio = 0;
  while (!s.muerto && !s.fin && s.n < hasta) {
    const b = s.n * DT; let p; const F = s.forma;
    if (F === 'nave' || F === 'onda') { // apunta a la trayectoria ideal un poco por delante
      const q = Math.min(nv.ys.length - 1, s.n + 14), y = nv.ys[q], yo = s.y + s.vy * 14 * DT, quiere = (y - yo) * s.g > (real ? -.04 : .04); if (quiere !== des) { des = quiere; cambio = b + Math.abs(gauss()) * e * .8; } if (b >= cambio) real = des; p = real;
    } else if (F === 'platillo') { const q = Math.min(nv.ys.length - 1, s.n + 6), falta = (nv.ys[q] - s.y) * s.g, toca = nv.toques.some(([a]) => Math.abs(a - b) < .3); if (real && b >= cambio) { real = false; cambio = b + .12; } else if (!real && b >= cambio && (falta > .25 && s.vy * s.g < 1 || toca && falta > -.3 && s.vy * s.g < -1)) { real = true; cambio = b + .1; if (azar() < .5) cambio += Math.abs(gauss()) * e * .5; } p = real; }
    else { while (i < T.length && T[i][1] <= b) i++; p = i < T.length && T[i][0] <= b; real = p; }
    paso(m, p);
  }
  return m;
}
module.exports = { D, fs, path, nivel, crea, clona, paso, PASOS, DT, persona, semilla, gauss, azar };
