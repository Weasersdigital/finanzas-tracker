// Imita a una persona jugando: sigue la partitura con errores de unas milésimas y, en vuelo, corrige sobre la marcha.
// Lo usan las pruebas, para medir cómo de difícil es un nivel, y el generador, para no inventar niveles imposibles.
(() => {
const { crea, paso, PASOS, DT, FORMAS } = Nucleo, VE = 14 * DT; // lo que se adelanta con la vista
const dado = s => { s = Math.imul(s ^ 0x9E3779B9, 0x85EBCA6B); return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
// nv: nivel ya compilado. ms: error típico del pulso. o: { m: partida ya empezada, hasta: paso en el que se deja, az: dado }
function juega(nv, ms, o = {}) {
  const m = o.m || crea(nv), az = o.az || dado(1), hasta = o.hasta ?? 1e9, gauss = () => Math.sqrt(-2 * Math.log(az() + 1e-12)) * Math.cos(6.283185 * az());
  const s = m.s, e = ms / 1000 * nv.bpm / 60, T = nv.toques.map(([a, b]) => { const d = gauss() * e; return [a + d, Math.max(a + d + .05, b + d + gauss() * e * .5)]; }); let i = 0, k = 0, plan = 0, des = false, real = false, cambio = 0;
  while (!s.muerto && !s.fin && s.n < hasta) {
    const b = s.n * DT, F = s.forma; let p;
    if (F === 'nave' || F === 'onda') { // apunta a la trayectoria ideal un poco por delante
      const y = nv.ys[Math.min(nv.ys.length - 1, s.n + 14)], yo = s.y + s.vy * VE, quiere = (y - yo) * s.g > (real ? -.04 : .04); if (quiere !== des) { des = quiere; cambio = b + Math.abs(gauss()) * e * .8; } if (b >= cambio) real = des; p = real;
    } else if (F === 'platillo') { // toca cuando va a bajar a la altura a la que toca la partitura, así que un error no arrastra al siguiente
      if (real && b >= cambio) real = false; while (k < nv.toques.length && nv.toques[k][0] + .3 < b + VE) k++;
      if (!plan && !real) { const a = nv.toques[k]?.[0] ?? 1e9, ya = nv.ys[Math.round(a * PASOS)] ?? s.y, v = s.vy * s.g - FORMAS.platillo.g * VE, d = (s.y - ya) * s.g + (s.vy * s.g + v) / 2 * VE, t = b + VE; if (t > a - .3 && (d <= 0 || t > a + .27 && d < .8) || d < -1.1 && v < 0 && a - b < 1.2) { plan = t + gauss() * e; if (t > a - .5) k++; } }
      if (plan && b >= plan) { real = true; plan = 0; cambio = b + .1; } p = real;
    } else { while (i < T.length && T[i][1] <= b) i++; p = i < T.length && T[i][0] <= b; real = p; }
    paso(m, p);
  }
  return m;
}
globalThis.Gente = { juega, dado };
})();
