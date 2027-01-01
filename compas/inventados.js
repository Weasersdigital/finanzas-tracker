// Los niveles que se inventa el juego: el de cada día, que es el mismo para todo el mundo, y los que se piden.
// Aquí se decide qué nivel toca y se guarda; quien los compone es generador.js y quien los enseña, menu.js.
(() => {
const { D } = Juego, L = Niveles.lista, SEMANA = [4, 0, 1, 1, 2, 2, 3]; // de domingo a sábado: el lunes es fácil y el domingo, durísimo
const dia = (t = new Date()) => Math.round((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - Date.UTC(2027, 0, 1)) / 864e5), semanaDe = n => ((n + 5) % 7 + 7) % 7; // el 1 de enero de 2027 es viernes
const canciones = L.map(d => d.cancion), artes = [...new Set([...L.map(d => d.arte || d.id), ...Object.keys(Niveles.arte).sort()])], de = (T, i) => T[(i % T.length + T.length) % T.length];
// receta de un nivel: { s: semilla, k: dificultad, c: canción, a: aspecto, o: frases que hubo que rehacer }. Las de Dias (dias.js) ya están probadas con los robots
function recetaDe(n) { const r = globalThis.Dias?.[n]; if (r && canciones.includes(r[2]) && artes.includes(r[3])) return { id: 'hoy-' + n, s: r[0], k: r[1], c: r[2], a: r[3], o: r[4] || {}, n }; const i = n * 5 + 2; return { id: 'hoy-' + n, s: 7001 + n * 13, k: SEMANA[semanaDe(n)], c: de(canciones, i), a: de(artes, i + 1 + (n % 5 + 5) % 5), n }; }
const azar = (k, antes) => { const i = Math.floor(Math.random() * canciones.length), c = canciones.length > 1 && canciones[i] === antes?.c ? de(canciones, i + 1) : canciones[i], s = 1 + Math.floor(Math.random() * 999999); return { id: `g${s}-${k}`, s, k, c, a: artes[Math.floor(Math.random() * artes.length)] }; };
const X = {
  def: null, receta: null, haciendo: 0, get esHoy() { return X.receta?.n !== undefined; }, dia, semanaDe, SEMANA,
  // prepara un nivel. Devuelve false si mientras tanto se ha pedido otro
  async pon(r) {
    const yo = ++X.haciendo, antes = X.def; X.receta = r; X.def = null; X.avisa(); let d = null; try { const C = await Sonido.ficha(r.c); for (let i = 0; !d && i < 4 && X.haciendo === yo; i++) { d = await Generador.poco(r.s + i, C, { dureza: r.k, arte: r.a, id: r.id, otra: i ? undefined : r.o, vale: i > 2 }, () => X.haciendo === yo); } } catch (e) { console.warn(e); }
    if (X.haciendo !== yo) return false; X.haciendo = 0; if (antes && antes.id !== r.id) Juego.olvida(antes.id); X.def = d; if (d && r.n === undefined) { D.inventado = { ...r, o: d.otra }; Juego.guarda(); } X.avisa(); return !!d;
  },
  hoy: () => X.pon(recetaDe(dia())), otro: k => X.pon(azar(k ?? X.receta?.k ?? 1, X.receta)), otraVez: () => X.pon(X.receta || recetaDe(dia())), // si no ha salido (sin conexión, por ejemplo), se intenta el mismo
  // al completar uno: cuántos del día van, la racha más larga y si ya ha caído uno de los casi imposibles
  gana(G) { if (G.primera) D.generados = (D.generados || 0) + 1; const n = +(G.nv.id.match(/^hoy-(-?\d+)$/) || [])[1]; if (n === n) { if (G.primera) D.dias = (D.dias || 0) + 1; D.racha = Math.max(D.racha || 0, X.racha); } if (G.def.lados === 8) D.cumbre = 1; Juego.guarda(); },
  // días seguidos que se ha completado el nivel del día, hasta hoy o hasta ayer
  get racha() { let n = dia(), r = 0; const si = n => D.niveles['hoy-' + n]?.hecho; if (!si(n)) n--; while (si(n)) { r++; n--; } return r; }, avisa() {}
};
// limpieza: de los inventados solo se guarda la marca del último, y de los días, los dos últimos meses
for (const k of Object.keys(D.niveles)) if (/^g\d/.test(k) && k !== D.inventado?.id || k.startsWith('hoy-') && +k.slice(4) < dia() - 62) delete D.niveles[k];
globalThis.Inventados = X;
})();
