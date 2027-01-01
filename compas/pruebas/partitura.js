// La canción en una página, para colocar un nivel encima: node pruebas/partitura.js c2 [desde hasta]
// Cada línea es un compás de 4 tiempos dividido en dieciseisavos: M melodía (con la altura de la nota), B bombo, C caja, P plato, E energía.
const fs = require('fs'), D = __dirname + '/../', [id = 'c1', de = 0, a = 1e9] = process.argv.slice(2), C = JSON.parse(fs.readFileSync(D + 'musica/' + id + '.json')), NOM = ['do', 'do#', 're', 're#', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'la#', 'si'];
console.log(`${C.id} «${C.titulo}»: ${C.bpm} bpm, ${C.tiempos} tiempos. Secciones: ${C.secciones.map(s => `${s.nombre} ${s.b}–${s.b + s.n} (energía ${s.energia})`).join(', ')}`);
const notas = C.melodia.map(n => n[1]), lo = Math.min(...notas), hi = Math.max(...notas), fuera = new Set();
for (let b = +de; b < Math.min(+a, C.tiempos); b += 4) {
  const s = C.secciones.find(s => s.b === b); if (s) console.log(`\n== ${s.nombre} (tiempo ${b}) ==`);
  const linea = (L, f, cuenta = 1) => { const r = Array(16).fill('.'); for (const q of L) { const t = Array.isArray(q) ? q[0] : q; if (t < b - 1e-6 || t >= b + 4 - 1e-6) continue; const k = (t - b) * 4, i = Math.round(k); if (Math.abs(k - i) > .05) { if (cuenta) fuera.add(t); continue; } r[i] = f(q); } return [0, 4, 8, 12].map(i => r.slice(i, i + 4).join('')).join(' '); };
  const m = C.melodia.filter(n => n[0] >= b - 1e-6 && n[0] < b + 4 - 1e-6), e = C.energia.slice(b * 4, b * 4 + 16);
  console.log(`${String(b).padStart(4)}  M ${linea(C.melodia, n => Math.round((n[1] - lo) / (hi - lo || 1) * 9))}  B ${linea(C.bombo, () => 'x')}  C ${linea(C.caja, () => 'x')}  P ${linea(C.plato, () => '-', 0)}  E ${(e.reduce((p, q) => p + q, 0) / (e.length || 1)).toFixed(2)}   ${m.map(n => `${+(n[0] - b).toFixed(3)}:${NOM[n[1] % 12]}${Math.floor(n[1] / 12) - 1}`).join(' ')}`);
}
if (fuera.size) console.log('\nNotas fuera de la rejilla de dieciseisavos (tresillos y adornos): ' + [...fuera].sort((a, b) => a - b).join(' '));
