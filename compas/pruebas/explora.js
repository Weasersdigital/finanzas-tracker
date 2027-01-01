// Recorre TODO lo que se puede hacer en un nivel: node pruebas/explora.js n1 [porTiempo]
// Dice si cada moneda se puede coger llegando luego al final, y avisa de callejones sin salida largos.
const { nivel, crea, clona, paso, PASOS, DT } = require('./comun.js'), id = process.argv[2] || 'n1', cada = PASOS / (+process.argv[3] || 8), nv = nivel(id), t0 = Date.now(), LIM = 90000;
const clave = s => [Math.round(s.y * 12), Math.round(s.vy * 1.5), s.g, s.suelo ? 1 : 0, s.puls ? 1 : 0, s.pend, s.monedas.join(''), s.coy > 0 ? 1 : 0, s.usados.slice(-2)].join();
let capa = [crea(nv)], n = 0; const capas = [], TOPE = 1600, duda = new Set(); capa[0].de = null; let podas = 0;
while (capa.length && n < nv.fin * PASOS && Date.now() - t0 < LIM) {
  const S = new Map(); for (const m of capa) { m.h = []; for (const p of [false, true]) { const c = clona(m); for (let i = 0; i < cada && !c.s.muerto && !c.s.fin; i++) paso(c, p); if (c.s.muerto) continue; c.s.ev.length = 0; c.de = m; c.p = p; const k = clave(c.s), ya = S.get(k); if (!ya) S.set(k, c); m.h.push(ya || c); } }
  capas.push(capa); capa = [...S.values()]; if (capa.length > TOPE) { podas++; capa.sort((a, b) => b.s.monedas.reduce((x, y) => x + y, 0) - a.s.monedas.reduce((x, y) => x + y, 0) || ((a.s.n * 31 + a.s.y * 977) % 1) - ((b.s.n * 31 + b.s.y * 977) % 1)); for (const m of capa.splice(TOPE)) duda.add(m); } n += cada;
}
const fin = capa.filter(m => m.s.fin); let mal = 0; if (!fin.length) { console.log(`FALLO  ${id}: no se llega al final (se queda en el tiempo ${(n * DT).toFixed(1)}${Date.now() - t0 >= LIM ? ', se acabó el tiempo de búsqueda' : ''})`); process.exit(1); }
console.log(`BIEN   ${id}: hay camino al final (${fin.length} finales distintos, ${podas} podas, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
for (let i = 0; i < nv.nMonedas; i++) { const c = fin.find(m => m.s.monedas[i]); if (!c) { mal++; console.log(`  MAL: la moneda ${i + 1} (tiempo ${nv.o.find(o => o.m === i).b.toFixed(1)}) no se alcanza o no se sale vivo de ella`); } else console.log(`  moneda ${i + 1}: se alcanza`); }
if (nv.nMonedas) console.log('  las tres a la vez:', fin.some(m => m.s.monedas.every(Boolean)) ? 'sí' : 'no');
// callejones: estados vivos que ya no pueden llegar al final (se mira el grafo entero, de atrás adelante; lo podado cuenta como «no se sabe»)
{ const bueno = new Set([...fin, ...duda]), largo = new Map(); let peor = 0, don = null; for (let k = capas.length - 1; k >= 0; k--) for (const m of capas[k]) { if (m.h.some(h => bueno.has(h))) { bueno.add(m); continue; } const l = 1 + Math.max(0, ...m.h.map(h => largo.get(h) || 0)); largo.set(m, l); if (l * cada * DT > peor) { peor = l * cada * DT; don = m; } }
  console.log(`  callejón más largo: ${peor.toFixed(1)} tiempos${don ? `, desde el ${(don.s.n * DT).toFixed(1)} a la altura ${don.s.y.toFixed(1)}` : ''}${peor > 6 ? '  <- revisa: se sigue vivo mucho rato sin salida' : ''}`); }
process.exitCode = mal ? 1 : 0;
