// Editor de niveles. Va en tres partes: el formato (lo usan también las pruebas con node), la lista «Mis niveles» y la mesa.
//
// La rejilla es la canción: a velocidad normal una casilla es un cuarto de tiempo, cuatro son un tiempo y dieciséis, un compás.
// Un nivel guardado es { id, nombre, cancion, arte, fin, o: piezas, t: toques con los que se ha superado o null, sup }.
// Cada pieza es [tipo, x, y, ...datos]. (x, y) es la esquina de abajo a la izquierda de su casilla. Los portales no van en una
// casilla sino en una línea: su x es esa línea y su y, el centro. Las piezas no se modifican nunca: se cambian por otras.
(() => {
const { PASOS, DT, lim, paso, clona, radio } = Nucleo, TAU = Math.PI * 2;

// ---------- canciones: lo justo para trabajar sin su ficha. Cuando la ficha se carga, manda la ficha
const CANCIONES = [['c1', 'Vértice', 130, 144], ['c2', 'Bisectriz', 136, 160], ['c3', 'Tangente', 140, 176], ['c4', 'Órbita', 150, 192], ['c5', 'Fractal', 140, 176], ['c6', 'La cuadratura del círculo', 160, 208]].map(([id, nombre, bpm, tiempos]) => ({ id, nombre, bpm, tiempos }));
const cancion = id => CANCIONES.find(q => q.id === id);
// estilos: todos los que tengan dibujo, aunque su nivel no esté. Los lados son los de su figura
const LADOS = { n1: 3, n2: 4, n3: 5, n4: 6, n5: 8, n6: 99 }, estilo = id => { const d = Niveles.lista.find(d => (d.arte || d.id) === id); return { id, nombre: d?.nombre || cancion(id.replace('n', 'c'))?.nombre || id, lados: d?.lados || LADOS[id] || 4 }; };

// ---------- piezas: qué datos lleva cada tipo detrás de x e y, y qué valores puede tener cada dato
const AROS = ['bajo', 'salto', 'alto', 'cohete', 'azul', 'verde', 'negro'], TRAMPS = ['bajo', 'salto', 'alto', 'cohete', 'azul'], FORMAS = ['cubo', 'nave', 'bola', 'platillo', 'onda', 'rayo'], VELS = [3, 4, 5, 6, 8], GIROS = [0, 1, 2, 3];
const REGLA = { bloque: [], losa: [GIROS], pincho: [GIROS, [1, .5]], sierra: [[.5, 1, 1.5]], aro: [AROS], tramp: [TRAMPS, [0, 2]], moneda: [], forma: [FORMAS], grav: [[-1, 1]], mini: [[1, 0]], vel: [VELS] };
const TIPOS = Object.keys(REGLA), PORTAL = { forma: 1, grav: 1, mini: 1, vel: 1 }; // los portales viven en una línea
const TOPE = { piezas: 4000, toques: 2000, monedas: 3, nombre: 30, x: 1700, y: 40, codigo: 320000, json: 400000 };
const medio = (v, m) => typeof v === 'number' && v >= 0 && v <= m && Number.isInteger(v * 2); // múltiplo de media casilla
const vale = q => Array.isArray(q) && typeof q[0] === 'string' && Object.hasOwn(REGLA, q[0]) && q.length === 3 + REGLA[q[0]].length && medio(q[1], TOPE.x) && medio(q[2], TOPE.y) && REGLA[q[0]].every((L, i) => L.includes(q[3 + i]));
const lado = q => q[0] === 'sierra' ? q[3] * 2 : 1; // casillas de lado de su sitio en la rejilla

// sitio que ocupa de verdad: [x, y, ancho, alto]. El giro dice en qué lado se apoya: 0 abajo, 1 a la izquierda, 2 arriba, 3 a la derecha
function caja([t, x, y, a, b]) {
  if (PORTAL[t]) return [x - .65, y - 1.5, 1.3, 3];
  if (t === 'losa') return [x + (a === 3 ? .5 : 0), y + (a === 2 ? .5 : 0), a % 2 ? .5 : 1, a % 2 ? 1 : .5];
  if (t === 'pincho' && b < 1) return [x + [.25, 0, .25, .5][a], y + [0, .25, .5, .25][a], .5, .5];
  if (t === 'tramp') return [x, y + (b === 2 ? .7 : 0), 1, .3];
  const l = t === 'sierra' ? a * 2 : 1; return [x, y, l, l];
}
// orden fijo, para que el nivel salga siempre igual aunque las piezas se hayan puesto en otro orden
const orden = (a, b) => a[1] - b[1] || TIPOS.indexOf(a[0]) - TIPOS.indexOf(b[0]) || a[2] - b[2] || (String(a) < String(b) ? -1 : 1);

// ---------- del nivel guardado al que entiende Niveles.compila
// suelo y techo de un portal de forma: un pasillo centrado en la altura a la que se pone, sin bajar del suelo.
// La bola cruza el suyo en medio tiempo justo; el cubo no lleva techo.
const PASILLO = { nave: 10, platillo: 10, onda: 10, bola: 4, rayo: 6 };
const pasillo = (v, y) => { const h = PASILLO[v]; if (!h) return null; const a = Math.max(0, Math.round(y - h / 2)); return [a, a + h]; };

// bloques y losas se funden en rectángulos: se ven como una sola pieza, se pisan sin tropiezos y cuestan menos
function funde(L) {
  const C = new Map(); for (const q of L) if (q[0] === 'bloque' || q[0] === 'losa') { const [x, y, w, h] = caja(q); for (let i = x * 2; i < (x + w) * 2; i++) { let f = C.get(i); if (!f) C.set(i, f = new Set()); for (let j = y * 2; j < (y + h) * 2; j++) f.add(j); } }
  const R = [], abierto = new Map(); // tramos verticales de cada media columna; si el de al lado es igual, se ensancha
  for (const i of [...C.keys()].sort((a, b) => a - b)) { const f = [...C.get(i)].sort((a, b) => a - b); for (let k = 0; k < f.length;) { let z = k; while (f[z + 1] === f[z] + 1) z++; const c = f[k] + ':' + f[z], v = abierto.get(c); if (v && v.z === i) v.z = i + 1; else { const n = { a: i, z: i + 1, y0: f[k], y1: f[z] + 1 }; R.push(n); abierto.set(c, n); } k = z + 1; } }
  return R.map(r => [r.a / 2, r.y0 / 2, (r.z - r.a) / 2, (r.y1 - r.y0) / 2]);
}
// [tiempo, casillas por tiempo, altura del portal]
function velocidades(L) { const V = [[0, 4]]; let x = 0; for (const q of L.filter(q => q[0] === 'vel').sort(orden)) { const [b, v] = V.at(-1), n = b + (q[1] - x) / v; x = q[1]; if (n - b < 1e-9) V.at(-1)[1] = q[3]; else V.push([n, q[3], q[2]]); } return V; }
const PON = {
  pincho(N, q) { const [x, y, s] = caja(q), r = q[3]; N.pincho(r === 3 ? x + s : x, r === 2 ? y + s : y, 1, { r, s }); }, sierra: (N, [, x, y, s]) => N.sierra(x + s, y + s, s), aro: (N, [, x, y, k]) => N.aro(x + .5, y + .5, k), tramp: (N, [, x, y, k, r]) => N.tramp(x, r === 2 ? y + 1 : y, k, { r }), moneda: (N, [, x, y]) => N.moneda(x + .5, y + .5),
  forma(N, [, x, y, v]) { N.forma(N.b(x), v, pasillo(v, y)).y = y; }, grav(N, [, x, y, v]) { N.grav(N.b(x), v).y = y; }, mini(N, [, x, y, v]) { N.mini(N.b(x), v).y = y; }
};
// todo: también lo que queda más allá del final (solo para verlo en la mesa)
function pone(N, L, todo) {
  const tope = todo ? 1e9 : N.x(N.nv.fin) + 1; L = L.filter(q => q[1] < tope).sort(orden); for (const r of funde(L)) N.bloque(...r);
  for (const q of L) if (!PORTAL[q[0]]) PON[q[0]]?.(N, q); for (const q of L) if (PORTAL[q[0]]) PON[q[0]]?.(N, q); // los portales al final: al ponerlos se juega hasta ellos
}
// guia: el recorrido de un intento. Si nadie ha superado aún el nivel, la cámara no sabe por dónde se va a pasar y se fía de él
function aNivel(c, guia) {
  if (!c || !Array.isArray(c.o) || !cancion(c.cancion)) return null; const L = c.o;
  return { id: c.id, nombre: c.nombre, propio: true, sinAdorno: true, monedas: L.filter(q => q[0] === 'moneda').length, lados: estilo(String(c.arte)).lados, arte: c.arte, cancion: c.cancion, bpm: cancion(c.cancion).bpm, fin: c.fin, vel: velocidades(L), toques: c.t || [], hace: N => { pone(N, L); if (guia && !c.t) sigueA(N, guia); } };
}
function sigueA(N, { n0, ys }) { N.y(N.nv.fin); const A = N.nv.ys; while (A.length < n0) A.push(ys[0]); A.length = n0; for (const y of ys) A.push(y); }
// juega el nivel en silencio con unos toques y dice si llega al final
function juegaSolo(c, t = c.t) { const nv = Niveles.compila({ ...aNivel(c), toques: t || [] }); return { nv, llega: !nv.fallo && !!nv.ideal.fin }; }
// los toques se guardan en pasos enteros y redondeando hacia abajo: así, al repetirlos, entran en el mismo paso en que se dieron
const aPaso = b => Math.floor(Math.round(b * PASOS) / PASOS * 1000 + 1e-6) / 1000;

// ---------- códigos para pasar niveles. COMPAS1-…: JSON comprimido; COMPAS1J-…: sin comprimir, si el navegador no sabe
class Aviso extends Error {} // errores que se enseñan tal cual a quien juega
const NO = 'Eso no es un código de Compás. Tiene que empezar por COMPAS1.', ROTO = 'El código está incompleto o cambiado. Cópialo otra vez entero.', RARO = 'Ese código no describe un nivel que se pueda jugar.';
const limpiaNombre = s => Array.from(String(s).replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()).slice(0, TOPE.nombre).join('').trim();
const aB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, deB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), q => q.charCodeAt(0));
// pasa unos bytes por un compresor o descompresor. Se dan a sorbos y se para en seco si sale más de «tope»: un código malicioso puede crecer mil veces
async function filtra(f, u, tope = 1e9) {
  const w = f.writable.getWriter(), l = f.readable.getReader(), T = []; let n = 0, corta = false;
  const mete = (async () => { for (let i = 0; i < u.length && !corta; i += 1024) await w.write(u.subarray(i, i + 1024)); await w.close(); })(); mete.catch(() => {});
  for (;;) { const { done, value } = await l.read(); if (done) break; n += value.length; if (n > tope) { corta = true; l.cancel().catch(() => {}); throw new Aviso('Ese código es demasiado grande.'); } T.push(value); }
  await mete; const r = new Uint8Array(n); let i = 0; for (const t of T) { r.set(t, i); i += t.length; } return r;
}
async function codifica({ nombre, cancion, arte, fin, o, t }) {
  const u = new TextEncoder().encode(JSON.stringify({ v: 1, nombre, cancion, arte, fin, o: o.slice().sort((a, b) => TIPOS.indexOf(a[0]) - TIPOS.indexOf(b[0]) || orden(a, b)), t }));
  let z = null; try { z = await filtra(new CompressionStream('deflate-raw'), u); } catch {} return z ? 'COMPAS1-' + aB64(z) : 'COMPAS1J-' + aB64(u);
}
// Viene de desconocidos: se comprueba todo y se copia solo lo conocido. Si algo no cuadra, lanza un Aviso con la explicación
function revisa(q) {
  const mal = (si, t = RARO) => { if (si) throw new Aviso(t); }; mal(!q || typeof q !== 'object' || Array.isArray(q)); mal(typeof q.v === 'number' && q.v > 1, 'Ese código es de una versión más nueva de Compás.'); mal(q.v !== 1);
  mal(typeof q.nombre !== 'string' || q.nombre.length > 200); const s = typeof q.cancion === 'string' && cancion(q.cancion); mal(!s); mal(typeof q.arte !== 'string' || !/^\w{1,20}$/.test(q.arte)); mal(!Number.isInteger(q.fin) || q.fin < 16 || q.fin > s.tiempos || q.fin % 16);
  mal(!Array.isArray(q.o)); mal(q.o.length > TOPE.piezas, 'Ese nivel tiene demasiadas piezas.'); mal(!q.o.every(vale)); mal(q.o.filter(p => p[0] === 'moneda').length > TOPE.monedas);
  const vistas = new Set(), o = q.o.filter(p => { const k = p.join(); return !vistas.has(k) && vistas.add(k); }).map(p => p.slice()); let t = null;
  if (q.t !== null && q.t !== undefined) { mal(!Array.isArray(q.t) || q.t.length > TOPE.toques); let u = 0; t = q.t.map(p => { mal(!Array.isArray(p) || p.length !== 2 || !p.every(n => typeof n === 'number' && Number.isFinite(n)) || p[0] < u || p[1] <= p[0] || p[1] > q.fin + 1); u = p[1]; return [p[0], p[1]]; }); }
  return { nombre: limpiaNombre(q.nombre) || 'Sin nombre', cancion: s.id, arte: Object.hasOwn(Niveles.arte, q.arte) ? q.arte : Object.keys(Niveles.arte)[0] || 'n1', fin: q.fin, o, t, sup: false };
}
async function descodifica(texto) {
  const s = String(texto).trim(); if (!s) throw new Aviso('Pega primero el código en la caja.'); if (s.length > TOPE.codigo * 1.2) throw new Aviso('Ese código es demasiado grande.');
  // puede venir en medio de un mensaje o partido en varias líneas: se prueba el primer trozo y, si no vale, pegado a los que le siguen
  const de = s.search(/COMPAS\d/), T = de < 0 ? [] : s.slice(de).split(/\s+/), k = T.findIndex(q => !/^[\w-]+$/.test(q)), M = [T[0], (k < 0 ? T : T.slice(0, k)).join('')].map(q => q?.match(/^COMPAS(\d+)([A-Z]?)-([\w-]+)/)).filter(Boolean); if (!M.length) throw new Aviso(de < 0 ? NO : ROTO); let fallo;
  for (const [, v, tipo, cuerpo] of M) try {
    if (v !== '1' || tipo && tipo !== 'J') throw new Aviso('Ese código es de una versión más nueva de Compás.'); if (cuerpo.length > TOPE.codigo) throw new Aviso('Ese código es demasiado grande.');
    let u, q; try { u = deB64(cuerpo); } catch { throw new Aviso(ROTO); }
    if (!tipo) { if (typeof DecompressionStream === 'undefined') throw new Aviso('Este navegador no sabe abrir códigos comprimidos. Prueba con una versión más reciente.'); try { u = await filtra(new DecompressionStream('deflate-raw'), u, TOPE.json); } catch (e) { throw e instanceof Aviso ? e : new Aviso(ROTO); } }
    try { q = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(u)); } catch { throw new Aviso(ROTO); }
    const c = revisa(q); if (c.t && juegaSolo(c).llega) c.sup = true; else c.t = null; return c; // se juega en silencio con sus toques: si no llega al final, nadie lo ha superado
  } catch (e) { fallo ||= e; }
  throw fallo;
}

// ---------- el nivel de ejemplo: hecho a mano, con un poco de cada grupo de piezas. Cada toque cae en una nota de la melodía
function ejemplo() {
  const o = [], t = [], fila = (q, x0, x1, y, ...d) => { for (let x = x0; x < x1; x++) o.push([q, x, y, ...d]); }, torre = (x0, x1, h) => { for (let y = 0; y < h; y++) fila('bloque', x0, x1, y); }, pone = (...L) => o.push(...L), toca = (...L) => t.push(...L.map(b => [b, b + .2]));
  // entrada: pinchos, una sierra y una escalera
  toca(4, 5.5, 8, 9.5, 12, 13.5, 15); pone(['pincho', 17.5, 0, 0, 1], ['pincho', 23.5, 0, 0, 1], ['sierra', 33.5, 0, .5], ['pincho', 49.5, 1, 0, 1]); torre(41, 56, 1); torre(56, 63, 2); torre(63, 72, 3);
  // estrofa: un puente de aros, un trampolín y tres losas. La segunda moneda pide un salto de más
  toca(17.5, 18.5, 19.5, 24, 25.5, 27, 29.5, 30.5); fila('pincho', 72, 81, 0, 0, 1); pone(['aro', 73.5, 2.5, 'salto'], ['aro', 77.5, 2.5, 'salto']); torre(81, 88, 3); pone(['tramp', 86, 3, 'alto', 0], ['moneda', 88, 8]);
  fila('losa', 91, 97, 4, 2); fila('losa', 99, 103, 5, 2); fila('losa', 105, 109, 6, 2); pone(['moneda', 109.5, 9], ['pincho', 119.5, 0, 0, 1], ['sierra', 123.5, 0, .5]);
  // estrofa 2: la bola. Un pasillo de cuatro casillas se cruza en medio tiempo
  const B = [32.75, 33.5, 34.5, 36, 36.75, 37.5, 38.5, 40, 40.75, 41.5, 42.5, 44, 44.75, 45.5]; toca(...B); pone(['forma', 128, 2, 'bola']);
  B.forEach((b, i) => { const z = B[i + 1]; if (z !== undefined) fila('pincho', 4 * b + 2, 4 * z, i % 2 ? 3 : 0, i % 2 ? 2 : 0, 1); });
  // subida: más deprisa, y la escala de la canción hecha escalera
  pone(['forma', 186, 2, 'cubo'], ['vel', 188, 4.5, 5]); toca(48, 49.5, 52, 53.5, 56, 57, 58, 59, 60, 61, 62, 63); const x = b => 188 + 5 * (b - 47);
  pone(['pincho', 195, 0, 0, 1]); fila('pincho', 202, 204, 0, 0, 1); pone(['sierra', 215, 0, .5]); fila('pincho', 222, 224, 0, 0, 1); for (let i = 1; i < 9; i++) fila('losa', x(55 + i) + 3, i < 8 ? x(56 + i) + 1 : x(64) + 12, i - 1, 2); fila('pincho', 241, 252, 0, 0, 1); for (let x = 253; x < 272; x += 5) pone(['sierra', x, 0, 1.5]);
  return { nombre: 'Mi primer nivel', cancion: 'c1', arte: 'n1', fin: 64, o, t };
}
const EJEMPLO = ejemplo();

globalThis.Editor = { aNivel, formato: { CANCIONES, TIPOS, TOPE, REGLA, vale, caja, lado, funde, velocidades, juegaSolo, aPaso, codifica, descodifica, revisa, limpiaNombre, EJEMPLO } };
if (typeof document === 'undefined' || !globalThis.Menu) return; // en las pruebas con node, o sin WebGL 2, hasta aquí

// ---------- dibujos. Cada uno es una lista de capas [trazo, relleno, color de línea, grosor] en un cuadro de 24 con la y hacia abajo:
// así el mismo sirve para los botones (SVG) y para la pieza que se ve bajo el puntero (lienzo)
const CLA = '#fff4ea', OSC = '#160a2b', FZA = { bajo: '#ff7ac8', salto: '#ffd53d', alto: '#ff8a2b', cohete: '#ff3b4e', azul: '#3fa9ff', verde: '#3fe07c', negro: '#f2f0ff' }, COLPOR = { cubo: '#5dff9b', nave: '#ff6fd0', bola: '#ff9a3d', platillo: '#ffe14d', onda: '#4de3ff', rayo: '#e9e6ff' };
const disco = (r, x = 12, y = 12) => `M${x} ${y - r}A${r} ${r} 0 1 1 ${x - .01} ${y - r}Z`, ovalo = (a, b) => `M12 ${12 - b}A${a} ${b} 0 1 1 11.99 ${12 - b}Z`;
const dientes = (n, R, r) => { let s = ''; for (let i = 0; i < n; i++) for (const [k, q] of [[0, r], [.62, R], [1, r * .98]]) { const g = (i + k) / n * TAU; s += `${s ? 'L' : 'M'}${(12 + Math.sin(g) * q).toFixed(2)} ${(12 - Math.cos(g) * q).toFixed(2)}`; } return s + 'Z'; };
const SIGNO = { // lo que hace cada aro, dentro de su círculo
  bajo: 'M9 13.4L12 10.4L15 13.4', salto: 'M8.2 14.2L12 9.6L15.8 14.2', alto: 'M8.2 12L12 7.8L15.8 12M8.2 16.4L12 12.2L15.8 16.4', cohete: 'M12 17.2V7M7.8 11.2L12 6.8L16.2 11.2', azul: 'M12 6.8V17.2M8.8 10L12 6.8L15.2 10M8.8 14L12 17.2L15.2 14', verde: 'M8 16.4V11a3.4 3.4 0 0 1 6.8 0V16M11.8 13.4L14.8 16.6L17.8 13.4', negro: 'M12 6.8V17M7.8 12.8L12 17.2L16.2 12.8',
  cubo: 'M8.6 8.6H15.4V15.4H8.6Z', nave: 'M8 8.2L16.6 12L8 15.8L9.9 12Z', bola: disco(3.9) + 'M8.1 12H15.9', platillo: 'M7.4 13.2H16.6L14.6 15.4H9.4ZM9.3 13.2a2.7 3.4 0 0 1 5.4 0', onda: 'M7.4 14.6L10.2 9.4L13.4 14.6L16.6 9.4', rayo: 'M13.2 6.8L9 12.6H12.4L10.8 17.2L15 11.4H11.6Z' };
const tonoVel = v => v < 4 ? FZA.azul : v === 4 ? '#c9b8ff' : FZA.alto;
const DIB = {
  bloque: () => [['M2.4 2.4H21.6V21.6H2.4Z', '#3a2260', CLA, 2.2]], losa: () => [['M2.4 12.6H21.6V21.6H2.4Z', '#3a2260', CLA, 2.2]],
  pincho: (r, s) => [[s === 1 ? 'M3.2 21.6L12 3.4L20.8 21.6Z' : 'M7 22L12 11.8L17 22Z', '#0d0618', CLA, s === 1 ? 2.2 : 1.9]],
  sierra: s => { const R = { .5: 7, 1: 9.4, 1.5: 11.6 }[s]; return [[dientes({ .5: 7, 1: 9, 1.5: 12 }[s], R, R * .78), '#0d0618', CLA, 1.9], [disco(R * .28), CLA, null, 0]]; },
  aro: k => [[disco(9), k === 'negro' ? '#000' : FZA[k] + '33', FZA[k], 2.8], [SIGNO[k], null, CLA, 2]],
  tramp: k => [['M3 22A9 6.4 0 0 1 21 22Z', FZA[k], OSC, 1], [{ bajo: 'M9 11.4L12 8.4L15 11.4', salto: 'M8 11.8L12 7.2L16 11.8', alto: 'M8 8.4L12 4L16 8.4M8 13L12 8.6L16 13', cohete: 'M12 13.6V3.6M7.6 8L12 3.4L16.4 8', azul: 'M12 13.8V3.4M8.8 6.4L12 3.2L15.2 6.4M8.8 10.8L12 14L15.2 10.8' }[k], null, CLA, 2.2]],
  moneda: () => [[disco(8.8), '#ffcf4a', '#fff0b8', 2], ['M12 7.2L16.4 14.8H7.6Z', CLA, null, 0]],
  forma: v => [[ovalo(7.6, 11), COLPOR[v] + '2e', COLPOR[v], 2.2], [SIGNO[v], v === 'onda' || v === 'bola' ? null : CLA, CLA, v === 'onda' || v === 'bola' ? 1.9 : .8]],
  grav: v => [[ovalo(7.6, 11), (v < 0 ? FZA.salto : FZA.azul) + '2e', v < 0 ? FZA.salto : FZA.azul, 2.2], [v < 0 ? 'M12 17V7M8.6 10.4L12 7L15.4 10.4' : 'M12 7V17M8.6 13.6L12 17L15.4 13.6', null, CLA, 2.1]],
  mini: v => [[ovalo(7.6, 11), COLPOR.nave + '2e', COLPOR.nave, 2.2], [v ? 'M10 10H14V14H10Z' : 'M8 8H16V16H8Z', CLA, null, 0]],
  vel: v => { const c = tonoVel(v), n = { 3: 1, 4: 1, 5: 2, 6: 3, 8: 4 }[v]; let d = ''; for (let i = 0; i < n; i++) { const x = 12 + (i - (n - 1) / 2) * 4.7; d += v < 4 ? `M${x + 2.2} 3.4L${x - 2.2} 8.4L${x + 2.2} 13.4` : `M${x - 2.2} 3.4L${x + 2.2} 8.4L${x - 2.2} 13.4`; } return [[d, null, c, 2.4], [String(v), CLA, 'texto', 22.4]]; }
};
// giro con el que se dibuja, en cuartos hacia la derecha
const gira = ([t, , , a, b]) => t === 'losa' || t === 'pincho' ? a : t === 'tramp' ? b : 0, capas = ([t, , , ...d]) => DIB[t](...d);
const enSvg = q => `<svg viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(${gira(q) * 90} 12 12)">${capas(q).map(([d, f, l, g]) => l === 'texto' ? `<text x="12" y="${g}" fill="${f}" text-anchor="middle">${d}</text>` : `<path d="${d}" fill="${f || 'none'}" stroke="${l || 'none'}" stroke-width="${g}" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}</g></svg>`;
const rutas = new Map(), ruta = d => rutas.get(d) || (rutas.set(d, new Path2D(d)), rutas.get(d));
// en el lienzo: (x, y) es la esquina de arriba a la izquierda y k los píxeles que mide el cuadro
function enLienzo(g, q, x, y, k) { g.save(); g.translate(x + k / 2, y + k / 2); g.rotate(gira(q) * Math.PI / 2); g.scale(k / 24, k / 24); g.translate(-12, -12); g.lineJoin = g.lineCap = 'round'; for (const [d, f, l, w] of capas(q)) { if (l === 'texto') { g.fillStyle = f; g.font = '800 9px Unbounded'; g.textAlign = 'center'; g.fillText(d, 12, w); continue; } const r = ruta(d); if (f) { g.fillStyle = f; g.fill(r); } if (l) { g.strokeStyle = l; g.lineWidth = w; g.stroke(r); } } g.restore(); }

// nombre y explicación corta de cada pieza
const DICE = {
  bloque: () => ['Bloque', 'se pisa por arriba; de frente, te estrellas'], losa: () => ['Losa', 'medio bloque'], pincho: (r, s) => [s === 1 ? 'Pincho' : 'Pincho pequeño', 'no se puede tocar'], sierra: s => [{ .5: 'Sierra pequeña', 1: 'Sierra mediana', 1.5: 'Sierra grande' }[s], 'no se puede tocar'],
  aro: k => ({ bajo: ['Aro rosa', 'al tocarlo, salto corto'], salto: ['Aro amarillo', 'al tocarlo, otro salto en el aire'], alto: ['Aro naranja', 'al tocarlo, salto alto'], cohete: ['Aro rojo', 'al tocarlo, sales disparado'], azul: ['Aro azul', 'al tocarlo, se invierte la gravedad'], verde: ['Aro verde', 'al tocarlo, salta e invierte la gravedad'], negro: ['Aro negro', 'al tocarlo, caes de golpe'] })[k],
  tramp: k => ({ bajo: ['Trampolín rosa', 'salto corto sin tocar'], salto: ['Trampolín amarillo', 'salto normal sin tocar'], alto: ['Trampolín naranja', 'salto alto sin tocar'], cohete: ['Trampolín rojo', 'te lanza muy arriba'], azul: ['Trampolín azul', 'invierte la gravedad'] })[k],
  moneda: () => ['Moneda', 'hasta tres en cada nivel'],
  forma: v => ({ cubo: ['Cubo', 'toca para saltar'], nave: ['Nave', 'mantén para subir'], bola: ['Bola', 'toca para cambiar de lado'], platillo: ['Platillo', 'cada toque es un salto en el aire'], onda: ['Onda', 'mantén para subir en diagonal'], rayo: ['Rayo', 'toca para aparecer en el otro lado'] })[v],
  grav: v => v < 0 ? ['Gravedad hacia arriba', 'se cae hacia el techo'] : ['Gravedad normal', 'se vuelve a caer hacia abajo'], mini: v => v ? ['Tamaño pequeño', 'saltos más cortos'] : ['Tamaño normal', 'vuelve a su tamaño'],
  vel: v => [{ 3: 'Lento', 4: 'Velocidad normal', 5: 'Rápido', 6: 'Muy rápido', 8: 'A toda velocidad' }[v], `${v} casillas por tiempo`]
};
const GIRAN = { losa: 1, pincho: 1, tramp: 1, grav: 1 };
function girada(q) { const n = q.slice(); if (q[0] === 'losa' || q[0] === 'pincho') n[3] = (q[3] + 1) % 4; else if (q[0] === 'tramp') n[4] = q[4] ? 0 : 2; else if (q[0] === 'grav') n[3] = -q[3]; return n; }
// la paleta: [nombre, pieza que lo representa, piezas]. Van sin sitio: [tipo, 0, 0, ...datos]
const sinSitio = (t, ...d) => [t, 0, 0, ...d], PALETA = [
  ['Bloques y monedas', [sinSitio('bloque'), sinSitio('losa', 0), sinSitio('moneda')]], ['Peligros', [sinSitio('pincho', 0, 1), sinSitio('pincho', 0, .5), ...[.5, 1, 1.5].map(s => sinSitio('sierra', s))]], ['Aros', AROS.map(k => sinSitio('aro', k))], ['Trampolines', TRAMPS.map(k => sinSitio('tramp', k, 0))],
  ['Portales de forma', FORMAS.map(v => sinSitio('forma', v))], ['Gravedad y tamaño', [sinSitio('grav', -1), sinSitio('grav', 1), sinSitio('mini', 1), sinSitio('mini', 0)]], ['Velocidad', VELS.map(v => sinSitio('vel', v))]
];
// iconos de los botones: solo línea
const IC = {
  atras: 'M15 4L7 12L15 20', pon: 'M4 20L5.2 15.4L15.6 5L19 8.4L8.6 18.8ZM13.4 7.2L16.8 10.6', borra: 'M9 20H20M12.6 5.4L19 11.8L11.4 19.4H8.2L4.4 15.6Q3.6 14.6 4.4 13.6ZM8.6 9.4L15 15.8', elige: 'M4 8V4H8M12 4H14M18 4H20V6M4 12V14M4 18V20H6M10 20H12M12 11L20.4 14.4L16.8 16.2L15 20Z', mueve: 'M12 3V21M3 12H21M9.4 5.6L12 3L14.6 5.6M9.4 18.4L12 21L14.6 18.4M5.6 9.4L3 12L5.6 14.6M18.4 9.4L21 12L18.4 14.6',
  gira: 'M19.4 13.4A7.6 7.6 0 1 1 17.4 7M17.8 2.8V7.4H13.2', deshaz: 'M8.4 4.6L4 9L8.4 13.4M4 9H14A5.4 5.4 0 0 1 14 19.8H10', rehaz: 'M15.6 4.6L20 9L15.6 13.4M20 9H10A5.4 5.4 0 0 0 10 19.8H14', mas: 'M12 5V19M5 12H19', menos: 'M5 12H19', oye: 'M4 9.6V14.4H7.4L12 18.6V5.4L7.4 9.6ZM15.4 9A4.4 4.4 0 0 1 15.4 15M17.8 6.2A8.4 8.4 0 0 1 17.8 17.8', calla: 'M7 7H17V17H7Z', juega: 'M8 4.8L19 12L8 19.2Z', desde: 'M5 4V20M10 6L19.6 12L10 18Z',
  datos: 'M4 7H11M17 7H20M4 17H7M13 17H20M14 4.6V9.4M10 14.6V19.4', ayuda: 'M8.6 9A3.5 3.5 0 1 1 12.8 12.4Q12 12.8 12 14.2M12 18.4V18.6', ir: 'M5 20V5M5 6H17.6L14.8 9.8L17.6 13.6H5', copia: 'M8.6 8.6H19.6V19.6H8.6ZM15.4 8.4V4.4H4.4V15.4H8.4', pega: 'M8.4 5H5.4V20H18.6V5H15.6M8.6 3.6H15.4V7H8.6Z', dobla: 'M4 6H10.4V18H4ZM13.6 6H20V18H13.6Z', tira: 'M4.6 7H19.4M9.6 6.6V4.4H14.4V6.6M6.8 7L7.8 20H16.2L17.2 7', comparte: 'M12 15V4M7.8 8L12 3.8L16.2 8M5 12.6V20H19V12.6', robot: 'M5 9H19V19H5ZM12 9V5M12 4.9V4.8M9.4 13V14.4M14.6 13V14.4', si: 'M5 12.6L10 17.6L19.4 7', cierra: 'M6 6L18 18M18 6L6 18'
};
const ico = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;

// ---------- la página: la lista, la mesa y las ventanas
const $ = id => document.getElementById(id), { D } = Juego, { di } = Menu, ver = (id, si) => { $(id).hidden = !si; }, fino = globalThis.matchMedia?.('(pointer: fine)').matches ?? true, clic = () => Sonido.efecto('clic');
const reloj = (fin, bpm) => { const s = Math.round(fin * 60 / bpm); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const boton = (id, icono, texto, { k = '', clase = 'b', rotulo = true, tecla = true, mas = '' } = {}) => `<button id="${id}" class="${clase}" ${rotulo ? '' : `aria-label="${texto}"`} title="${texto}${k ? ` (${k})` : ''}" ${mas}>${icono ? ico(icono) : ''}${rotulo ? `<span>${texto}</span>` : ''}${k && tecla ? `<kbd aria-hidden="true">${k}</kbd>` : ''}</button>`;
$('editor').innerHTML = `
<div id="e-lista">
  <header><button id="e-inicio" class="redondo" aria-label="Volver al inicio"><svg viewBox="0 0 24 24"><path d="${IC.atras}"/></svg></button><h2>Mis niveles</h2><div class="fila"><button id="e-pega">Pegar un código</button><button id="e-nuevo" class="p">Nuevo nivel</button></div></header>
  <div id="e-fichas"></div>
</div>
<div id="e-mesa" hidden>
  <header id="e-barra">${boton('e-atras', 'atras', 'Volver a mis niveles', { rotulo: false })}<button id="e-nombre" class="b" title="Nombre, canción, estilo y duración"><span><b></b><small></small></span>${ico('datos')}</button>
    ${[['deshaz', 'Deshacer', 'Ctrl+Z'], ['rehaz', 'Rehacer', 'Ctrl+Y'], ['menos', 'Alejar', '−'], ['mas', 'Acercar', '+'], ['ir', 'Ir a un compás', 'I'], ['ayuda', 'Ayuda y atajos', '?']].map(([q, t, k]) => boton('e-' + q, q, t, { k, tecla: false, rotulo: false })).join('')}</header>
  <div id="e-accion">${boton('e-oye', 'oye', 'Oír', { k: 'Espacio', clase: 'a' })}<button id="e-desde" class="a" aria-label="Probar desde aquí" title="Probar desde la línea amarilla (Mayús+T)">${ico('desde')}<span class="largo">Probar desde aquí</span><span class="corto">Desde aquí</span><kbd aria-hidden="true">Mayús+T</kbd></button>${boton('e-probar', 'juega', 'Probar', { k: 'T', clase: 'a p' })}</div>
  <div id="e-cinta"><canvas id="e-mapa" aria-label="Todo el nivel. Arrastra para moverte"></canvas><canvas id="e-tira" aria-label="La canción: secciones y notas de la melodía"></canvas></div>
  <div id="e-hueco"><canvas id="e-vista" tabindex="0" role="application" aria-label="Nivel. Con las flechas mueves el cursor y con Intro usas la herramienta"></canvas><p id="e-nota" role="status"></p></div>
  <div id="e-herr" role="toolbar" aria-label="Herramientas">${[['pon', 'Poner piezas', 'P'], ['borra', 'Borrar piezas', 'B'], ['elige', 'Seleccionar', 'S'], ['mueve', 'Mover la vista', 'M']].map(([h, t, k]) => boton('e-h-' + h, h, t, { k, rotulo: false, mas: `data-h="${h}" aria-pressed="false"` })).join('')}<i class="raya"></i>${boton('e-gira', 'gira', 'Girar la pieza', { k: 'G', rotulo: false })}<button id="e-media" class="b" aria-label="Rejilla de media casilla" title="Rejilla de media casilla (C)" aria-pressed="false"><span class="mitad">½</span><kbd aria-hidden="true">C</kbd></button></div>
  <div id="e-paleta"><div id="e-grupos" role="tablist" aria-label="Grupos de piezas">${PALETA.map(([t, L], i) => `<button class="b" role="tab" data-i="${i}" aria-label="${t}" title="${t}">${enSvg({ 2: L[1], 3: L[2], 5: L[0], 6: L[2] }[i] || L[0])}</button>`).join('')}</div>
    <div id="e-piezas">${PALETA.map(([t, L], i) => `<section data-i="${i}" aria-label="${t}"><h3>${t}</h3><div>${L.map((q, j) => `<button class="b" data-i="${i}" data-j="${j}" aria-pressed="false"></button>`).join('')}</div></section>`).join('')}</div></div>
  <div id="e-eleg" hidden><p id="e-cuantas" role="status"></p><div>${boton('e-copia', 'copia', 'Copiar', { k: 'Ctrl+C' })}${boton('e-pone', 'pega', 'Pegar', { k: 'Ctrl+V' })}${boton('e-dobla', 'dobla', 'Repetir', { k: 'Ctrl+D' })}${boton('e-gira2', 'gira', 'Girar', { k: 'G' })}${boton('e-tira2', 'tira', 'Borrar', { k: 'Supr' })}${boton('e-suelta', 'cierra', 'Soltar', { k: 'Esc' })}</div></div>
</div>
<div id="e-velo" class="velo" hidden>
  <form id="e-datos" class="caja" role="dialog" aria-modal="true" aria-labelledby="e-datos-t" tabindex="-1"><h2 id="e-datos-t"></h2>
    <label class="campo">Nombre<input id="e-d-nombre" type="text" maxlength="${TOPE.nombre}" autocomplete="off" spellcheck="false" enterkeyhint="done"></label>
    <label class="campo">Canción<select id="e-d-cancion">${CANCIONES.map(q => `<option value="${q.id}">${q.nombre}, ${q.bpm} pulsos por minuto</option>`).join('')}</select></label><p id="e-d-sin" hidden>Esta canción no se puede cargar ahora. El nivel funciona igual, con un golpe por tiempo.</p>
    <fieldset class="campo"><legend>Estilo</legend><div id="e-d-estilos"></div></fieldset>
    <label class="campo">Duración<select id="e-d-fin"></select></label><p id="e-d-fuera" hidden>Las piezas que quedan más allá del final no se borran: siguen ahí por si lo alargas.</p>
    <div class="fila fin"><button type="button" data-cierra>Cancelar</button><button id="e-d-vale" class="p"></button></div></form>
  <form id="e-pegar" class="caja" role="dialog" aria-modal="true" aria-labelledby="e-pegar-t" tabindex="-1"><h2 id="e-pegar-t">Pegar un código</h2><p>Pega aquí el código que te han pasado. Empieza por COMPAS1.</p><textarea id="e-p-codigo" rows="5" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Código del nivel"></textarea><p id="e-p-dice" role="alert"></p><div class="fila fin"><button type="button" data-cierra>Cancelar</button><button class="p">Añadir el nivel</button></div></form>
  <div id="e-comparte" class="caja" role="dialog" aria-modal="true" aria-labelledby="e-c-t" tabindex="-1"><h2 id="e-c-t">Compartir</h2><p id="e-c-que"></p><textarea id="e-c-codigo" rows="5" readonly aria-label="Código del nivel"></textarea><p id="e-c-dice" role="status"></p><div class="fila fin"><button type="button" data-cierra>Cerrar</button><button id="e-c-copia" type="button" class="p">Copiar el código</button></div></div>
  <div id="e-borrar" class="caja" role="alertdialog" aria-modal="true" aria-labelledby="e-b-t" aria-describedby="e-b-x" tabindex="-1"><h2 id="e-b-t"></h2><p id="e-b-x">No se puede recuperar después. Si quieres guardarlo, compártelo antes y quédate con el código.</p><div class="fila fin"><button id="e-b-no" type="button" data-cierra>Cancelar</button><button id="e-b-si" type="button" class="malo">Borrar el nivel</button></div></div>
  <form id="e-irse" class="caja" role="dialog" aria-modal="true" aria-labelledby="e-i-t" tabindex="-1"><h2 id="e-i-t">Ir a un compás</h2><label class="campo">Número de compás<input id="e-i-n" type="number" inputmode="numeric" min="1" step="1"></label><div id="e-i-partes"></div><div class="fila fin"><button type="button" data-cierra>Cancelar</button><button class="p">Ir</button></div></form>
  <div id="e-socorro" class="caja ancha" role="dialog" aria-modal="true" aria-labelledby="e-s-t" tabindex="-1"><h2 id="e-s-t">Ayuda</h2>
    <h3>La rejilla es la canción</h3><p>Cada línea clara es un tiempo y cada línea con número, un compás. Arriba están las notas de la melodía, a su altura. Un salto dura un tiempo, cuatro casillas: si pones un pincho dos casillas después de una nota, se saltará justo cuando suene.</p>
    <h3>La línea amarilla</h3><p>Marca desde dónde se oye la canción, desde dónde se prueba y dónde se pega lo copiado. Para moverla, toca la tira de las notas.</p>
    <h3>Comprobar el nivel</h3><p>Cuando lo superes desde el principio hasta el final, quedará comprobado y el robot sabrá jugarlo. Si luego cambias alguna pieza, hay que volver a superarlo.</p>
    <h3>Con los dedos</h3><p>Un dedo usa la herramienta elegida; arrastrando, pone o borra varias piezas. Con dos dedos mueves la vista y la acercas.</p>
    <details id="e-s-mas"><summary>Con ratón y teclado</summary><p>El botón izquierdo usa la herramienta y el derecho arrastra la vista. La rueda avanza por la canción; con Mayús sube y baja, y con Ctrl acerca.</p><dl>${[['P, B, S, M', 'Poner, borrar, seleccionar, mover la vista'], ['1 a 7', 'Elegir grupo de piezas; otra vez, la siguiente'], ['G', 'Girar la pieza'], ['C', 'Rejilla de media casilla'], ['Flechas', 'Mover el cursor o lo seleccionado'], ['Intro', 'Usar la herramienta en el cursor'], ['Espacio', 'Oír la canción desde la línea amarilla, o parar'], ['T', 'Probar desde el principio'], ['Mayús+T', 'Probar desde la línea amarilla'], ['Esc', 'Volver de la prueba; soltar lo seleccionado'], ['Re Pág, Av Pág', 'Compás anterior, compás siguiente'], ['Inicio, Fin', 'Principio y final del nivel'], ['I', 'Ir a un compás'], ['+, −', 'Acercar, alejar'], ['Ctrl+Z, Ctrl+Y', 'Deshacer, rehacer'], ['Ctrl+C, Ctrl+X, Ctrl+V', 'Copiar, cortar, pegar'], ['Ctrl+D', 'Repetir lo seleccionado a continuación'], ['Ctrl+A', 'Seleccionar todo'], ['Supr', 'Borrar lo seleccionado']].map(([k, t]) => `<div><dt>${k.split(', ').map(k => `<kbd>${k}</kbd>`).join(' ')}</dt><dd>${t}</dd></div>`).join('')}</dl></details>
    <div class="fila fin"><button type="button" class="p" data-cierra>Entendido</button></div></div>
</div>`;

// ---------- ventanas: mientras hay una abierta, lo de detrás no se puede tocar
let dlg = null, antesDlg = null;
// al cerrarla, el foco vuelve adonde estaba; en la mesa, a la rejilla (para que Espacio siga siendo «Oír»), salvo si se va de botón en botón con el tabulador
function ventana(id, foco) { antesDlg = enMesa() && !$('e-vista').classList.contains('tab') ? $('e-vista') : document.activeElement; for (const q of $('e-velo').children) q.hidden = q.id !== id; ver('e-velo', true); $('e-lista').inert = $('e-mesa').inert = true; dlg = id; $('e-velo').scrollTop = 0; (foco && $(foco) || $(id)).focus({ preventScroll: true }); }
function cierra() { if (!dlg) return; dlg = null; ver('e-velo', false); $('e-lista').inert = $('e-mesa').inert = false; if (antesDlg?.isConnected) antesDlg.focus({ preventScroll: true }); antesDlg = null; }
$('e-velo').addEventListener('click', e => { if (e.target.closest('[data-cierra]') || e.target.id === 'e-velo' && /socorro|comparte|irse|borrar/.test(dlg)) { clic(); cierra(); } }); // tocar fuera cierra las ventanas en las que no se pierde nada escrito

// ---------- niveles guardados. Lo que haya en el navegador puede venir de una versión vieja o estar roto: se aprovecha lo que valga
const nuevoId = () => 'mio-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function repara(q) {
  if (!q || typeof q !== 'object') return null; const s = cancion(q.cancion) || CANCIONES[0], o = Array.isArray(q.o) ? q.o.filter(vale).slice(0, TOPE.piezas) : []; let n = 0;
  const r = { id: typeof q.id === 'string' && /^mio-[\w-]{1,40}$/.test(q.id) ? q.id : nuevoId(), nombre: typeof q.nombre === 'string' && limpiaNombre(q.nombre) || 'Sin nombre', cancion: s.id, arte: typeof q.arte === 'string' && /^\w{1,20}$/.test(q.arte) ? q.arte : 'n1', fin: Number.isInteger(q.fin) && q.fin >= 16 && q.fin <= s.tiempos && q.fin % 16 === 0 ? q.fin : 64, o: o.filter(p => p[0] !== 'moneda' || n++ < TOPE.monedas), t: null, sup: false };
  const entero = Array.isArray(q.o) && r.o.length === q.o.length && r.fin === q.fin && r.cancion === q.cancion; try { if (entero && Array.isArray(q.t)) r.t = revisa({ ...r, v: 1, t: q.t }).t; } catch {} r.sup = !!r.t && !!q.sup; return r;
}
function preparaCreados() { // la primera vez trae un nivel para aprender tocándolo
  const L = D.creados.map(repara).filter(Boolean); D.creados.splice(0, D.creados.length, ...L); if (!D.vistos.ejemplo) { D.vistos.ejemplo = 1; if (!L.length) D.creados.push(deEjemplo()); Juego.guarda(); }
}
const deEjemplo = () => ({ id: nuevoId(), ...structuredClone(EJEMPLO), sup: true });
// El navegador puede negarse a guardar, porque no deja o porque no cabe más: se mira y se avisa una vez
let tGuarda = 0, avisado = false; function guarda() { Juego.guarda(); clearTimeout(tGuarda); tGuarda = setTimeout(() => { let si = false; try { si = localStorage.getItem('compas') === JSON.stringify(D); } catch {} if (!si && !avisado) di('El navegador no ha podido guardar los últimos cambios. Para no perder el nivel, compártelo y quédate con el código.', 9000); avisado = !si; }, 500); }
const conMusica = { get: id => Sonido.ficha(id).then(f => f, () => null) };
const estilos = () => Object.keys(Niveles.arte).filter(id => /^n\d+$/.test(id)).sort().map(estilo), LISO = { cielo: '#1b2340', cielo2: '#31406e', bloque: '#2a3560', borde: '#dfe8ff', piso: '#1d2647', acento: '#ffd53d' };
const claro = h => { const [r, v, a] = Pintor.hex(h); return .3 * r + .6 * v + .1 * a > .78; }, colores = id => { const a = Niveles.arte[id], p = a?.paletas ? Object.values(a.paletas) : []; return { ...LISO, ...(p[a?.portada ?? 1] || p[0]) }; };

// silueta de un nivel entero, para la lista y para la tira de arriba. sx, sy: píxeles por casilla; base: dónde queda el suelo
const TONO = q => q[0] === 'aro' || q[0] === 'tramp' ? FZA[q[3]] : q[0] === 'moneda' ? '#ffcf4a' : q[0] === 'forma' ? COLPOR[q[3]] : q[0] === 'grav' ? FZA.azul : q[0] === 'mini' ? COLPOR.nave : q[0] === 'vel' ? tonoVel(q[3]) : null;
function silueta(g, L, sx, sy, base, { bloque, pincho }) {
  for (const q of L) { const [x, y, w, h] = caja(q), t = q[0], X = x * sx, Y = base - (y + h) * sy, W = Math.max(1, w * sx), H = Math.max(1, h * sy); if (PORTAL[t]) { g.fillStyle = TONO(q); g.globalAlpha = .9; g.fillRect(q[1] * sx - .75, 0, 1.5, base); g.globalAlpha = 1; continue; }
    if (t === 'bloque' || t === 'losa') { g.fillStyle = bloque; g.fillRect(X, Y, W + .3, H + .3); } else if (t === 'pincho') { g.fillStyle = pincho; g.beginPath(); g.moveTo(X - .6, Y + H); g.lineTo(X + W / 2, Y); g.lineTo(X + W + .6, Y + H); g.fill(); } else { g.fillStyle = TONO(q) || pincho; g.beginPath(); g.arc(X + W / 2, Y + H / 2, Math.max(1.6, Math.min(Math.sqrt(W * H), W * 1.6) / 2), 0, TAU); g.fill(); } }
}
function lienzo(k) { const a = k.getBoundingClientRect(), r = Math.min(2, devicePixelRatio || 1), w = Math.round(a.width * r), h = Math.round(a.height * r); if (k.width !== w || k.height !== h) { k.width = w; k.height = h; } const g = k.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); return { g, w: a.width, h: a.height }; }

// ---------- la lista
function pintaLista() {
  const L = $('e-fichas'); L.textContent = ''; if (!D.creados.length) { const p = document.createElement('p'); p.className = 'vacio'; p.textContent = 'No tienes ningún nivel. Crea uno nuevo, pega el código que te hayan pasado o empieza por el de ejemplo.'; const b = document.createElement('button'); b.textContent = 'Traer el nivel de ejemplo'; b.onclick = () => { clic(); D.creados.push(deEjemplo()); guarda(); pintaLista(); L.querySelector('button').focus({ preventScroll: true }); }; p.append(b); L.append(p); }
  for (const c of D.creados) { const e = document.createElement('article'), s = cancion(c.cancion); e.dataset.id = c.id;
    e.innerHTML = `<canvas aria-hidden="true"></canvas><div class="que"><h3></h3><p></p><p class="sup${c.sup ? ' si' : ''}">${ico(c.sup ? 'si' : 'menos')}${c.sup ? 'Comprobado' : 'Sin comprobar'}</p></div><div class="fila"><button data-q="edita" class="b">${ico('pon')}<span>Editar</span></button><button data-q="juega" class="b">${ico('juega')}<span>Jugar</span></button></div><div class="fila">${c.t ? `<button data-q="robot" class="b">${ico('robot')}<span>Ver al robot</span></button>` : ''}<button data-q="comparte" class="b">${ico('comparte')}<span>Compartir</span></button><button data-q="borra" class="b">${ico('tira')}<span>Borrar</span></button></div>`;
    e.querySelector('h3').textContent = c.nombre; e.querySelector('p').textContent = `${s.nombre}, ${reloj(c.fin, s.bpm)}`; for (const b of e.querySelectorAll('button')) b.setAttribute('aria-label', `${b.textContent} «${c.nombre}»`); L.append(e);
    const { g, w, h } = lienzo(e.querySelector('canvas')), p = colores(c.arte), r = Nucleo.recorrido(velocidades(c.o)), d = g.createLinearGradient(0, 0, 0, h), T = r.x(c.fin), alto = Math.max(9, ...c.o.map(q => { const [, y, , a] = caja(q); return y + a; })); d.addColorStop(0, p.cielo); d.addColorStop(1, p.cielo2); g.fillStyle = d; g.fillRect(0, 0, w, h); g.fillStyle = p.piso; g.fillRect(0, h - 12, w, 12); g.fillStyle = p.borde; g.fillRect(0, h - 12, w, 1.5); silueta(g, c.o.filter(q => q[1] < T), w / T, (h - 22) / alto, h - 12, { bloque: p.borde, pincho: claro(p.cielo2) ? OSC : '#fff' }); }
}
const delId = id => D.creados.find(c => c.id === id);
$('e-fichas').addEventListener('click', e => { const b = e.target.closest('article button'); if (!b) return; const c = delId(b.closest('article').dataset.id), q = b.dataset.q; if (!c) return; if (q === 'edita') { clic(); edita(c); } else if (q === 'juega') Menu.entra(aNivel(c), 'normal'); else if (q === 'robot') Menu.entra(aNivel(c), 'robot'); else if (q === 'comparte') { clic(); comparte(c); } else if (q === 'borra') { clic(); borraNivel(c); } });
// detrás de la lista sigue jugando el robot, como en los demás menús
// detrás de la lista, como en los demás menús, juega el robot con su música. Si es el primer toque, el sonido tarda un instante en despertar
function fondo(n = 0) { if (c || Menu.pant !== 'editor') return; if (!n || Sonido.listo) Menu.muestra(D.ultimo); if (!Sonido.listo && n < 30) setTimeout(fondo, 100, n + 1); }
function lista(foco) { if (c) cierraMesa(); cierra(); ver('e-mesa', false); ver('e-lista', true); Menu.ir('editor'); pintaLista(); fondo(); (foco && document.querySelector(foco) || $('e-nuevo')).focus({ preventScroll: true }); }
function abre() { preparaCreados(); lista(); guarda(); }
$('e-inicio').onclick = () => { clic(); Menu.ir('inicio', 'i-crear'); };

// ---------- datos de un nivel: sirve para crear uno y para cambiar los del que está en la mesa
let conDatos = null; // qué hacer con los datos al aceptar
function pideDatos(titulo, vale, q, hacer) {
  conDatos = hacer; $('e-datos-t').textContent = titulo; $('e-d-vale').textContent = vale; $('e-d-nombre').value = q.nombre; $('e-d-cancion').value = q.cancion; const S = $('e-d-estilos'); S.textContent = '';
  for (const s of estilos()) { const p = colores(s.id), l = document.createElement('label'); l.innerHTML = `<input type="radio" name="estilo" value="${s.id}"><svg viewBox="-60 -60 120 120" aria-hidden="true"><path d="${Menu.trazo(s.lados, 30)}"/></svg><span></span>`; l.style.setProperty('--a', p.cielo); l.style.setProperty('--b', p.cielo2); l.style.setProperty('--d', p.acento); l.classList.toggle('claro', claro(p.cielo2)); l.querySelector('span').textContent = s.nombre; S.append(l); }
  (S.querySelector(`[value="${CSS.escape(q.arte)}"]`) || S.querySelector('input')).checked = true; duraciones(q.fin); ventana('e-datos', fino ? 'e-d-nombre' : null); if (fino) $('e-d-nombre').select();
}
function duraciones(fin) { const s = cancion($('e-d-cancion').value), F = $('e-d-fin'); F.textContent = ''; for (let n = 16; n <= s.tiempos; n += 16) F.add(new Option(`${reloj(n, s.bpm)}, ${n / 4} compases${n === s.tiempos ? ' (entera)' : ''}`, n)); F.value = Math.min(fin, s.tiempos); ver('e-d-sin', false); conMusica.get(s.id).then(f => { if ($('e-d-cancion').value === s.id) ver('e-d-sin', !f); }); ver('e-d-fuera', false); }
$('e-d-cancion').onchange = () => duraciones(+$('e-d-fin').value); $('e-d-fin').onchange = () => ver('e-d-fuera', !!c && conDatos === cambiaDatos && c.o.some(q => q[1] >= nv.x(+$('e-d-fin').value)));
$('e-datos').onsubmit = e => { e.preventDefault(); clic(); const q = { nombre: limpiaNombre($('e-d-nombre').value) || 'Sin nombre', cancion: $('e-d-cancion').value, arte: $('e-d-estilos').querySelector(':checked').value, fin: +$('e-d-fin').value }; cierra(); conDatos(q); };
$('e-nuevo').onclick = () => { clic(); let n = D.creados.length + 1; while (D.creados.some(c => c.nombre === 'Nivel ' + n)) n++; pideDatos('Nuevo nivel', 'Crear', { nombre: 'Nivel ' + n, cancion: 'c1', arte: estilos()[0].id, fin: 64 }, q => { const c = { id: nuevoId(), ...q, o: [], t: null, sup: false }; D.creados.unshift(c); guarda(); edita(c); }); };

// ---------- borrar, compartir y pegar
function borraNivel(c) { $('e-b-t').textContent = `¿Borrar «${c.nombre}»?`; ventana('e-borrar', 'e-b-no'); $('e-b-si').onclick = () => { const i = D.creados.indexOf(c); if (i >= 0) D.creados.splice(i, 1); delete D.niveles[c.id]; guarda(); Sonido.efecto('quita'); cierra(); pintaLista(); $('e-nuevo').focus({ preventScroll: true }); }; }
// el código se prepara al abrir la ventana, para que copiar ocurra dentro del propio clic
function comparte(c) {
  $('e-c-que').textContent = c.sup ? `Quien pegue este código podrá jugar a «${c.nombre}» y ver cómo lo hace el robot.` : `«${c.nombre}» está sin comprobar: nadie sabe aún si se puede superar. Pruébalo desde el principio hasta el final y el código llevará la marca.`;
  const T = $('e-c-codigo'); T.value = ''; $('e-c-dice').textContent = ''; $('e-c-copia').disabled = true; ventana('e-comparte', 'e-c-copia'); codifica(c).then(s => { if (dlg !== 'e-comparte') return; T.value = s; $('e-c-copia').disabled = false; $('e-c-copia').focus({ preventScroll: true }); });
}
$('e-c-copia').onclick = async () => { const T = $('e-c-codigo'), bien = () => { $('e-c-dice').textContent = 'Copiado. Ya puedes pegarlo en un mensaje.'; Sonido.efecto('marca'); }; try { await navigator.clipboard.writeText(T.value); return bien(); } catch {} T.focus(); T.select(); let si = false; try { si = document.execCommand('copy'); } catch {} if (si) bien(); else $('e-c-dice').textContent = 'El navegador no deja copiarlo solo. El código está seleccionado: cópialo tú.'; };
$('e-pega').onclick = () => { clic(); $('e-p-codigo').value = ''; $('e-p-dice').textContent = ''; ventana('e-pegar', 'e-p-codigo'); };
$('e-pegar').onsubmit = async e => { e.preventDefault(); const p = $('e-p-dice'); p.textContent = ''; if (D.creados.length >= 200) { p.textContent = 'Ya tienes 200 niveles. Borra alguno para añadir otro.'; return; } try { const q = await descodifica($('e-p-codigo').value); if (dlg !== 'e-pegar') return; const c = { id: nuevoId(), ...q }; D.creados.unshift(c); guarda(); cierra(); Sonido.efecto('marca'); pintaLista(); $('e-fichas').querySelector('[data-q=juega]').focus({ preventScroll: true }); $('e-fichas').parentElement.scrollTop = 0; di(c.sup ? `«${c.nombre}» ya está en tu lista.` : `«${c.nombre}» ya está en tu lista, sin comprobar.`); } catch (x) { p.textContent = x instanceof Aviso ? x.message : 'No se ha podido leer ese código.'; $('e-p-codigo').focus(); } };

// ---------- la mesa. El motor dibuja el nivel con una cámara suelta y encima va un lienzo con la rejilla, la traza y lo que se está haciendo
const cv = $('e-vista'), { hex } = Pintor, V = { x: 0, y: 0, px: 40 }, BAJO = 1.5, ZOOM = [9, 96], CIAN = '#6fe3ff', AMA = '#ffd53d', LETRA = 'Outfit, Verdana, sans-serif'; // V: casilla que queda abajo a la izquierda y píxeles por casilla
let c = null, nv = null, M = null, ficha = null, tramos = [], R = { l: 0, t: 0, w: 1, h: 1 };
let herr = 'pon', grupo = 0, pieza = PALETA[0][1][0], media = false, sel = new Set(), copiado = null, aguja = 0, oyendo = null, rastro = null, marco = null, punt = null, cursor = null;
let sucio = 0, raf = 0, ms0 = 0, pasado = [], futuro = []; // sucio: 1 hay que volver a montar el nivel, 2 basta con repintar
const X = x => (x - V.x) * V.px, Y = y => R.h - (y - V.y) * V.px, enMesa = () => !!c && Menu.pant === 'editor' && !$('e-mesa').hidden, repinta = (k = 2) => { sucio |= k; }, rejaDe = () => media ? .5 : 1, redondea = (v, s) => Math.round(v / s) * s;

function mide() { const q = cv.getBoundingClientRect(); if (!q.width) return; R = { l: q.left, t: q.top, w: q.width, h: q.height }; if (nv) limita(); repinta(); }
function limita() { const w = R.w / V.px, h = R.h / V.px; V.x = lim(V.x, -Math.min(4, w * .25), Math.max(0, nv.x(c.fin) + 4 - w * .5)); V.y = lim(V.y, -BAJO, Math.max(-BAJO, TOPE.y - h)); const a = Math.ceil(nv.b(Math.max(0, V.x + w * .05)) - .01), z = Math.floor(nv.b(Math.max(0, V.x + w * .9))); aguja = lim(aguja, Math.min(a, z), z); aguja = lim(aguja, 0, c.fin - 1); } // la línea amarilla nunca se pierde de vista
function acerca(f, sx = R.w / 2, sy = R.h / 2) { const wx = V.x + sx / V.px, wy = V.y + (R.h - sy) / V.px; V.px = lim(V.px * f, ...ZOOM); V.x = wx - sx / V.px; V.y = wy - (R.h - sy) / V.px; limita(); repinta(); }
// lleva la vista a un tiempo. Si lo que hay ahí queda por encima o por debajo, sube o baja
function va(b, parte = .25) { V.x = nv.x(b) - R.w / V.px * parte; aguja = Math.round(b); const h = R.h / V.px, t = tramos.find(t => t.x0 <= nv.x(b) + .01 && t.x1 > nv.x(b)); if (t) { if (V.y > t.a - .5 || V.y + h < t.z + .5) V.y = (t.a + t.z) / 2 - h / 2; } else { const A = c.o.filter(q => q[1] >= V.x && q[1] < V.x + R.w / V.px).map(q => q[2]); if (!A.some(y => y > V.y && y < V.y + h - 1)) V.y = A.length ? Math.max(-BAJO, Math.min(...A) - h / 2) : -BAJO; } limita(); repinta(); }

// el arte del nivel, pero apagado: en la mesa mandan las piezas
const apagado = new Map(); function apaga(id) {
  if (apagado.has(id)) return apagado.get(id); const a = Niveles.arte[id], o = hex(OSC), P = {}; for (const [n, p] of Object.entries(a.paletas || { a: LISO })) { P[n] = { ...p }; for (const [k, f] of [['cielo', .5], ['cielo2', .62], ['forma', .5], ['forma2', .55], ['luz', .6]]) if (p[k]) P[n][k] = hex(p[k]).map((v, i) => v + (o[i] - v) * f); if (claro(p.cielo2)) P[n].borde = P[n].linea = CLA; } // con los fondos claros los bloques no llevan borde, y aquí tienen que verse
  const r = { ...a, paletas: P, polvo: { n: 0 }, vineta: 0, espejo: 0, detras: null, delante: null }; apagado.set(id, r); return r;
}
function monta() {
  const def = aNivel(c); nv = Niveles.compila({ ...def, toques: [], hace: N => { N.nv.fin = 0; pone(N, c.o, true); } }); nv.fin = c.fin; // con fin 0 se colocan las piezas sin jugar nada, que es lo lento
  nv.ys = new Array(c.fin * PASOS + 1).fill(2.5); for (const [b, , y] of nv.vel) if (y !== undefined && b < c.fin) nv.ys[Math.round(b * PASOS)] = y;
  tramos = []; for (const q of c.o.filter(q => q[0] === 'forma').sort(orden)) { const p = pasillo(q[3], q[2]), u = tramos.at(-1); if (u && u.x1 > q[1]) u.x1 = q[1]; if (p) tramos.push({ x0: q[1], x1: 1e9, a: p[0], z: p[1] }); } tramos = tramos.filter(t => t.x1 > t.x0);
  // el motor pinta un solo suelo en toda la pantalla y aquí se ven varios tramos a la vez: los pasillos se dibujan en el lienzo de encima
  const a = Niveles.arte[c.arte]; try { if (a) Niveles.arte[c.arte] = apaga(c.arte); M = Escena.monta(Juego.P, { ...nv, ev: nv.ev.map(({ banda, ...e }) => e) }, ficha || null); } finally { if (a) Niveles.arte[c.arte] = a; }
}

// Dónde empieza quien prueba desde la línea amarilla. Nucleo.coloca lo pone en el suelo; si en ese tiempo hay plataformas, se sube a la
// que quede más cerca de la última traza o, si no hay traza, a la más baja en la que no se muera nada más empezar
function salida(n, b) {
  const m = Nucleo.coloca(n, b), s = m.s, r = radio(s), x = n.x(b), i = rastro ? Math.round(b * PASOS) - rastro.n0 : -1, y = rastro?.ys[i]; if (b <= 0) return m;
  if (s.forma !== 'cubo' && s.forma !== 'bola' && s.forma !== 'rayo') { if (y !== undefined && s.y1 !== null && y > s.y0 + r && y < s.y1 - r) s.y = y; return m; }
  const B = n.o.filter(o => o.t === 'bloque' && Math.abs(o.x - x) < o.w / 2 + r * .6), libre = y => !B.some(o => Math.abs(o.y - y) < o.h / 2 + r - .02) && y > s.y0 && (s.y1 === null || y < s.y1), vive = y => { const k = clona(m); k.s.y = y; k.s.suelo = true; while (k.s.n * DT < b + .5 && !k.s.muerto) paso(k, false); return !k.s.muerto; };
  const L = [s.y, ...B.map(o => o.y + s.g * (o.h / 2 + r)).filter(libre)].sort((a, b) => (a - b) * s.g); s.y = (y !== undefined ? L.slice().sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0] : L.find(vive)) ?? s.y; return m;
}

// ---------- dibujo
function pintaMotor(b) { const s = oyendo ? Nucleo.crea(nv).s : salida(nv, aguja).s; M.estela.length = 0; M.cuadro({ ven: { w: innerWidth, h: innerHeight }, b, s, y: s.y, db: 0, libre: { x: V.x + (innerWidth / 2 - R.l) / V.px, y: V.y + (R.t + R.h - innerHeight / 2) / V.px, px: V.px }, oculto: !!oyendo, c1: hex(D.c1), c2: hex(D.c2), cara: D.cara, calma: D.aj.calma || !oyendo }); }
const raya = (g, x, a, b, gr, color) => { g.fillStyle = color; g.fillRect(Math.round(x - gr / 2), a, gr, b - a); };
const redondo = (g, x, y, w, h, r) => g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); // en Safari 15 no hay esquinas redondas
function pildora(g, t, x, y, fondo, letra, w) { g.font = `600 13px ${LETRA}`; g.textAlign = 'left'; g.textBaseline = 'middle'; const m = g.measureText(t).width + 12; x = lim(x - m / 2, 4, w - m - 4); g.fillStyle = fondo; g.beginPath(); redondo(g, x, y, m, 20, 6); g.fill(); g.fillStyle = letra; g.fillText(t, x + 6, y + 10.5); return m; }
const donde = b => `Compás ${Math.floor(b / 4 + 1e-6) + 1}, tiempo ${String(Math.round((b % 4 + 1) * 100) / 100).replace('.', ',')}`;
function pintaReja(g, w, h) {
  const k = V.px, x0 = Math.max(0, V.x), xf = nv.x(c.fin), x1 = Math.min(xf, V.x + w / k), pie = Math.min(h, Y(0)), iz = Math.max(0, X(0)), de = Math.min(w, X(xf));
  g.fillStyle = '#160a2b9e'; if (iz > 0) g.fillRect(0, 0, iz - k * .55, h); if (de < w) g.fillRect(de, 0, w - de, h);
  for (const t of tramos) { const a = Math.max(0, X(t.x0)), z = Math.min(de, X(t.x1)); if (z <= 0 || a >= w || z <= a) continue; g.fillStyle = '#160a2bd1'; const s = Y(t.a), q = Y(t.z); g.fillRect(a, 0, z - a, Math.max(0, q)); if (t.a > 0) g.fillRect(a, s, z - a, pie - s); g.fillStyle = CLA; g.fillRect(a, s, z - a, 3); g.fillRect(a, q - 3, z - a, 3); }
  // notas de la melodía: caen desde la tira hasta el suelo
  if (ficha?.melodia) for (const [b] of ficha.melodia) { const x = X(nv.x(b)); if (x < -2 || x > de) continue; const d = g.createLinearGradient(0, 0, 0, pie); d.addColorStop(0, '#ffd53d73'); d.addColorStop(1, '#ffd53d1a'); raya(g, x, 0, pie, 3, d); }
  if (k >= 14) { for (let x = Math.ceil(x0); x <= x1; x++) raya(g, X(x), 0, pie, 1, '#fff4ea24'); for (let y = Math.max(1, Math.ceil(V.y)); y <= V.y + h / k; y++) { g.fillStyle = '#fff4ea1f'; g.fillRect(iz, Math.round(Y(y)), de - iz, 1); } }
  if (media && k >= 24) { for (let x = Math.ceil(x0) + .5; x <= x1; x++) raya(g, X(x), 0, pie, 1, '#fff4ea12'); for (let y = Math.max(0, Math.ceil(V.y)) + .5; y <= V.y + h / k; y++) { g.fillStyle = '#fff4ea12'; g.fillRect(iz, Math.round(Y(y)), de - iz, 1); } }
  const b1 = Math.min(c.fin, Math.floor(nv.b(x1) + 1e-6)), cada = k * 16 < 30 ? 4 : k * 16 < 60 ? 2 : 1;
  for (let b = Math.ceil(nv.b(x0) - 1e-6); b <= b1; b++) { const x = X(nv.x(b)); if (b % 4) { if (k * nv.v(b) > 14) raya(g, x, 0, pie, 1, '#fff4ea70'); } else { raya(g, x, 0, pie, 2, '#fff4eac4'); if (b < c.fin && b / 4 % cada === 0) { g.font = `600 14px ${LETRA}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.lineWidth = 4; g.strokeStyle = OSC; g.lineJoin = 'round'; g.strokeText(b / 4 + 1, x + 6, 17); g.fillStyle = CLA; g.fillText(b / 4 + 1, x + 6, 17); } } }
  if (de < w) { raya(g, de, 0, pie, 4, CLA); pildora(g, 'Final', de + 30, 4, CLA, OSC, w + 60); }
}
const CAUSA = { bloque: 'Contra un bloque', pincho: 'Pincho', sierra: 'Sierra', fuera: 'Fuera de la pantalla' };
function pintaRastro(g, w) {
  const { xs, ys, n0, toques, muerte } = rastro, n = xs.length, tramo = (a, z) => { g.beginPath(); let l = false; for (let i = Math.max(0, a); i < Math.min(n, z); i++) { const x = X(xs[i]); if (x < -40 || x > w + 40) { l = false; continue; } if (!l || i && Math.abs(ys[i] - ys[i - 1]) > 1) g.moveTo(x, Y(ys[i])); else g.lineTo(x, Y(ys[i])); l = true; } g.stroke(); };
  g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#160a2bb3'; g.lineWidth = 6; tramo(0, n); g.strokeStyle = CLA; g.lineWidth = 2.5; tramo(0, n); g.strokeStyle = AMA; g.lineWidth = 5;
  for (const [a, z] of toques) tramo(Math.round(a * PASOS) - n0, Math.round(z * PASOS) - n0 + 1); g.lineWidth = 2; for (const [a] of toques) { const i = lim(Math.round(a * PASOS) - n0, 0, n - 1), x = X(xs[i]); if (x < -20 || x > w + 20) continue; g.beginPath(); g.arc(x, Y(ys[i]), 6.5, 0, TAU); g.fillStyle = AMA; g.fill(); g.strokeStyle = OSC; g.stroke(); }
  if (muerte) { const x = X(muerte.x), y = Y(muerte.y); if (x > -60 && x < w + 60) { g.beginPath(); for (const [p, q] of [[-9, -9], [-9, 9]]) { g.moveTo(x + p, y + q); g.lineTo(x - p, y - q); } g.strokeStyle = OSC; g.lineWidth = 10; g.stroke(); g.strokeStyle = '#ff5c6c'; g.lineWidth = 5; g.stroke(); pildora(g, CAUSA[muerte.causa] || 'Aquí', x, y > 40 ? y - 38 : y + 18, '#ff5c6c', OSC, w); } }
}
function pintaPortal(g, q, x, y) { g.strokeStyle = TONO(q); g.lineWidth = 3; g.beginPath(); g.ellipse(X(x), Y(y), .72 * V.px, 1.45 * V.px, 0, 0, TAU); g.stroke(); enLienzo(g, q, X(x) - V.px * .75, Y(y) - V.px * .75, V.px * 1.5); }
// un portal de velocidad que deja la que ya había no cambia nada y el motor no lo dibuja, pero aquí tiene que verse para poder quitarlo
function pintaSordos(g) { nv.vel.forEach(([b, v, y], i) => { if (i && v === nv.vel[i - 1][1]) { g.globalAlpha = .6; pintaPortal(g, sinSitio('vel', v), nv.x(b), y); g.globalAlpha = 1; } }); }
function pintaMano(g, w, h) { // lo que pasaría con el puntero donde está
  for (const q of sel) { const [x, y, a, b] = caja(q); g.fillStyle = '#6fe3ff38'; g.strokeStyle = CIAN; g.lineWidth = 2; g.fillRect(X(x), Y(y + b), a * V.px, b * V.px); g.strokeRect(X(x), Y(y + b), a * V.px, b * V.px); }
  if (marco) { const x = X(Math.min(marco.x0, marco.x1)), y = Y(Math.max(marco.y0, marco.y1)), a = Math.abs(marco.x1 - marco.x0) * V.px, b = Math.abs(marco.y1 - marco.y0) * V.px; g.fillStyle = '#6fe3ff1f'; g.fillRect(x, y, a, b); g.setLineDash([6, 5]); g.strokeStyle = CIAN; g.lineWidth = 2; g.strokeRect(x, y, a, b); g.setLineDash([]); return; }
  const p = cursor ? { x: cursor.x + .5, y: cursor.y + .5 } : punt; if (!p || herr === 'mueve' || gesto?.vista) return;
  if (herr === 'pon') { const [x, y] = encaja(p), q = [pieza[0], x, y, ...pieza.slice(3)], por = PORTAL[q[0]], l = lado(q), b = nv.b(x); g.fillStyle = '#ffd53d24'; if (!por) g.fillRect(X(x), 0, l * V.px, Math.min(h, Y(0)));
    if (por) { raya(g, X(x), 0, h, 2, TONO(q)); pintaPortal(g, q, x, y); if (q[0] === 'forma') { const t = pasillo(q[3], y); if (t) { g.setLineDash([8, 6]); g.beginPath(); for (const e of t) { g.moveTo(X(x), Y(e)); g.lineTo(w, Y(e)); } g.stroke(); g.setLineDash([]); } } }
    else { if (!gesto) enLienzo(g, q, X(x), Y(y + l), l * V.px); g.strokeStyle = AMA; g.lineWidth = 2; g.strokeRect(X(x), Y(y + l), l * V.px, l * V.px); }
    pildora(g, donde(b), X(por ? x : x + l / 2), 26, AMA, OSC, w);
  } else { const q = gesto ? null : toca(p); if (q) { const [x, y, a, b] = caja(q); g.strokeStyle = herr === 'borra' ? '#ff5c6c' : CIAN; g.lineWidth = 3; g.strokeRect(X(x) - 2, Y(y + b) - 2, a * V.px + 4, b * V.px + 4); } }
  if (cursor && herr !== 'pon') { g.strokeStyle = AMA; g.lineWidth = 2; g.setLineDash([4, 3]); g.strokeRect(X(cursor.x), Y(cursor.y + 1), V.px, V.px); g.setLineDash([]); }
}
function pintaEncima(b, sola) { const { g, w, h } = lienzo(cv); g.clearRect(0, 0, w, h); if (sola) { g.fillStyle = OSC; g.fillRect(0, 0, w, h); } pintaReja(g, w, h); pintaSordos(g); if (rastro) pintaRastro(g, w); pintaMano(g, w, h); const x = X(nv.x(b)); raya(g, x, 0, h, 7, '#160a2b80'); raya(g, x, 0, h, 3, AMA); }
const mayus = s => s.charAt(0).toUpperCase() + s.slice(1), tonoTira = e => 'rgb(' + [[22, 111], [10, 84], [43, 190]].map(([a, b]) => Math.round(a + (b - a) * (.12 + .5 * e))) + ')'; // más clara cuanta más energía tiene la sección
function rotuloTira(g, t, x, w, alto, fondo) { g.save(); g.beginPath(); g.rect(x, 0, w, alto); g.clip(); g.font = `600 ${alto > 22 ? 14 : 12}px ${LETRA}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = fondo; g.strokeText(t, x + 8, alto / 2 + 1); g.fillStyle = CLA; g.fillText(t, x + 8, alto / 2 + 1); g.restore(); }
function pintaTira(b) { // la canción, alineada con la rejilla de abajo
  const T = $('e-tira'), { g, w, h } = lienzo(T), q = R.l - T.getBoundingClientRect().left, P = b => X(nv.x(b)) + q, S = ficha?.secciones || [], bajo = h - 7, alto = h > 44 ? 23 : 17; g.clearRect(0, 0, w, h);
  S.forEach((s, i) => { const a = Math.max(0, P(s.b)), z = Math.min(w, P(Math.min(c.fin, S[i + 1]?.b ?? 1e4)) - 2); if (z <= a) return; g.fillStyle = tonoTira(s.energia); g.fillRect(a, 0, z - a, h); });
  const x1 = V.x + w / V.px, b0 = nv.b(Math.max(0, V.x - 2)), b1 = Math.min(c.fin, nv.b(x1)); for (let t = Math.ceil(b0 / 4) * 4; t <= b1; t += 4) raya(g, P(t), 0, h, 2, '#fff4ea80');
  S.forEach((s, i) => { const a = Math.max(0, P(s.b)), z = Math.min(w, P(Math.min(c.fin, S[i + 1]?.b ?? 1e4)) - 2); if (z > a) rotuloTira(g, mayus(s.nombre), a, z - a, alto, tonoTira(s.energia)); });
  if (ficha?.melodia?.length) { const N = ficha.melodia, m0 = Math.min(...N.map(n => n[1])), m1 = Math.max(...N.map(n => n[1])); for (const [t, m, d] of N) { if (t + d < b0 || t >= b1) continue; const x = P(t), y = bajo - 5 - (m - m0) / Math.max(1, m1 - m0) * (bajo - 5 - alto), suena = t <= b + .02 && t + d > b && oyendo; g.fillStyle = suena ? '#fff' : AMA; g.beginPath(); redondo(g, x, y, Math.max(4, P(t + d) - x - 2), 5, 2.5); g.fill(); } } else if (ficha === false) rotuloTira(g, 'No se ha podido cargar esta canción. La rejilla sigue igual su pulso.', Math.max(0, P(0)), w, alto, OSC);
  if (V.px * 4 > 26) for (const [L, r, col] of [[ficha?.bombo, 2.4, CLA], [ficha?.caja, 1.5, '#c9b8ff']]) for (const t of L || []) if (t >= b0 && t < b1) { g.fillStyle = col; g.beginPath(); g.arc(P(t), h - 3.5, r, 0, TAU); g.fill(); }
  const x = P(b); g.fillStyle = AMA; g.beginPath(); g.moveTo(x - 9, h - 13); g.lineTo(x + 9, h - 13); g.lineTo(x, h); g.fill(); raya(g, x, 0, h - 8, 3, AMA);
}
function pintaMapa(b) { const { g, w, h } = lienzo($('e-mapa')), T = nv.x(c.fin), k = w / T, S = ficha?.secciones || [], alto = Math.max(12, ...c.o.map(q => q[2] + 1.5)); g.clearRect(0, 0, w, h); g.fillStyle = '#2b1a4d'; g.fillRect(0, 0, w, h); S.forEach((s, i) => { const a = nv.x(s.b) * k, z = nv.x(Math.min(c.fin, S[i + 1]?.b ?? 1e4)) * k; if (z > a) { g.fillStyle = `rgb(111 84 190 / ${.12 + .6 * s.energia})`; g.fillRect(a, 0, z - a - 1, h); } });
  silueta(g, c.o.filter(q => q[1] < T), k, (h - 3) / alto, h - 1, { bloque: '#fff4eac7', pincho: '#fff' }); if (rastro?.muerte) raya(g, rastro.muerte.x * k, 0, h, 3, '#ff5c6c'); raya(g, nv.x(b) * k, 0, h, 3, AMA); g.strokeStyle = CLA; g.lineWidth = 2; g.fillStyle = '#fff4ea26'; const a = Math.max(1, V.x * k), z = Math.min(w - 1, (V.x + R.w / V.px) * k); g.fillRect(a, 0, z - a, h); g.beginPath(); redondo(g, a, 1, z - a, h - 2, 4); g.stroke(); }

// ---------- bucle: solo pinta cuando algo cambia
let falta = 0;
function arranca() { cancelAnimationFrame(raf); repinta(3); ms0 = performance.now(); raf = requestAnimationFrame(cuadro); }
function cuadro(ms) {
  if (!enMesa()) { calla(); return; } raf = requestAnimationFrame(cuadro); const dt = lim((ms - ms0) / 1000, 0, .1); ms0 = ms; if (document.hidden) return calla(); if (Juego.G) { Juego.para(); oyendo = null; botonOir(); repinta(); } // otra pantalla ha puesto un nivel en el mismo lienzo
  if (oyendo && !oyendo.espera) avanzaCancion(ms, dt); if (gesto?.borde) empuja(dt); if (!sucio || Juego.P.perdido()) return; const k = sucio; sucio = 0; if (k & 1 || !M) monta(); limita(); const b = oyendo && !oyendo.espera ? oyendo.b : aguja; 
  // la primera vez que se ve un estilo, la tarjeta gráfica tarda en prepararlo: hasta entonces (8 segundos como mucho) se enseña la rejilla sola, sin parar la página
  const ya = Juego.P.preparado?.(c.arte) ?? true; falta = ya ? 0 : falta || ms; const listo = ya || ms - falta > 8000; if (listo) { pintaMotor(oyendo ? b : b - .02); lona.classList.add('ya'); } else sucio |= 2;
  pintaEncima(b, !listo); pintaTira(b); pintaMapa(b);
}
const lona = $('c'); lona.addEventListener('webglcontextrestored', () => repinta(3)); // un móvil puede quitarle la tarjeta gráfica a la página y devolvérsela después
new ResizeObserver(mide).observe($('e-hueco')); addEventListener('resize', () => { if (enMesa()) mide(); }); document.fonts?.ready.then(() => repinta());

// ---------- cambios: uno por gesto, con deshacer. Cualquier cambio en las piezas quita la marca de comprobado y los toques
const foto = () => ({ nombre: c.nombre, cancion: c.cancion, arte: c.arte, fin: c.fin, o: c.o, t: c.t, sup: c.sup });
const igual = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]), clave = q => PORTAL[q[0]] ? q[0] + q[1] : q[1] + ',' + q[2] + ',' + lado(q);
const pisa = (a, b) => { if (PORTAL[a[0]]) return true; const [x, y, w, h] = caja(a), [u, v, p, q] = caja(b); return Math.min(x + w, u + p) - Math.max(x, u) > .01 && Math.min(y + h, v + q) - Math.max(y, v) > .01; };
// añade piezas quitando las que queden justo debajo. Si no cambia nada, devuelve la misma lista
function junta(base, nuevas) { const K = new Map(), ya = new Set(); for (const q of nuevas) { const k = clave(q); K.has(k) ? K.get(k).push(q) : K.set(k, [q]); } const Q = base.filter(q => { const L = K.get(clave(q)); if (!L) return true; const i = L.find(n => igual(n, q)); if (i) { ya.add(i); return true; } return !L.some(n => pisa(n, q)); }), N = nuevas.filter(q => !ya.has(q)); return N.length || Q.length !== base.length ? [...Q, ...N] : base; }
// un portal de velocidad cae siempre en un tiempo o en medio tiempo: si no, lo que viene detrás se saldría de la rejilla
function cuadraVel(L) { const P = L.filter(q => q[0] === 'vel').sort(orden), C = new Map(); let b = 0, x = 0, v = 4; for (const q of P) { const n = Math.max(b + .5, redondea(b + (q[1] - x) / v, .5)), z = x + (n - b) * v; if (z !== q[1]) C.set(q, [q[0], z, q[2], q[3]]); b = n; x = z; v = q[3]; } if (!C.size) return L; sel = new Set([...sel].map(q => C.get(q) || q)); return L.map(q => C.get(q) || q); }
function pon(o) { c.o = o; c.t = null; c.sup = false; repinta(3); }
function graba() { guarda(); rotula(); }
function apunta(antes) { pasado.push(antes); if (pasado.length > 300) pasado.shift(); futuro = []; graba(); }
function cambia(o) { o = cuadraVel(o); if (o === c.o) return false; const antes = foto(); pon(o); apunta(antes); return true; }
function salta(de, a) { if (!de.length || gesto) return; a.push(foto()); const f = de.pop(), otra = f.cancion !== c.cancion; Object.assign(c, f); sel = new Set(); repinta(3); graba(); if (otra) traeFicha(); Sonido.efecto('mueve'); }
const deshaz = () => salta(pasado, futuro), rehaz = () => salta(futuro, pasado);
function rotula() { const s = cancion(c.cancion); $('e-nombre').querySelector('b').textContent = c.nombre; $('e-nombre').querySelector('small').innerHTML = `<i class="${c.sup ? 'si' : ''}">${c.sup ? 'Comprobado' : 'Sin comprobar'}</i><span>${s.nombre}</span><span>${reloj(c.fin, s.bpm)}</span>`; $('e-deshaz').disabled = !pasado.length; $('e-rehaz').disabled = !futuro.length; const n = sel.size; $('e-cuantas').textContent = n ? n === 1 ? DICE[[...sel][0][0]](...[...sel][0].slice(3))[0] : `${n}\u00a0piezas` : 'Toca una pieza o arrastra para coger varias.'; $('e-eleg').classList.toggle('nada', !n); for (const k of ['e-copia', 'e-dobla', 'e-gira2', 'e-tira2', 'e-suelta']) $(k).disabled = !n; $('e-pone').disabled = !copiado; $('e-gira').disabled = herr === 'elige' ? !n : !GIRAN[pieza[0]]; }
let tNota = 0; function nota(t, ms = 3200) { const p = $('e-nota'); p.textContent = t; p.classList.add('si'); clearTimeout(tNota); tNota = setTimeout(() => p.classList.remove('si'), ms); }

// ---------- dónde cae una pieza con el puntero en p, y qué pieza hay debajo
function encaja(p, t = pieza) { const s = rejaDe(), tx = Math.floor(nv.x(c.fin)) - 1; if (t[0] === 'vel') return [lim(redondea(nv.x(Math.max(s, redondea(nv.b(Math.max(0, p.x)), s))), .5), .5, tx), lim(redondea(p.y, s), 1.5, 38)]; if (PORTAL[t[0]]) return [lim(redondea(p.x, s), s, tx), lim(redondea(p.y, s), 1.5, 38)]; const l = lado(t); return [lim(redondea(p.x - l / 2, s), 0, tx), lim(redondea(p.y - l / 2, s), 0, 39)]; }
function toca(p, holgura = 0) { let m = null, d = 1e9; for (const q of c.o) { const [x, y, w, h] = caja(q); if (p.x < x - holgura || p.x > x + w + holgura || p.y < y - holgura || p.y > y + h + holgura) continue; const e = Math.hypot(p.x - x - w / 2, p.y - y - h / 2) + w * h * .2; if (e <= d) { d = e; m = q; } } return m; }

// ---------- herramientas. Cada una empieza un gesto: { mueve(p), acaba() }; si entra un segundo dedo se deshace y pasa a mover la vista
let gesto = null; const PINTA = { bloque: 1, losa: 1, pincho: 1, sierra: 1 };
const USA = {
  pon(p) {
    const base = c.o, ini = encaja(p), hace = (x, y) => [pieza[0], x, y, ...pieza.slice(3)]; if (pieza[0] === 'moneda' && base.filter(q => q[0] === 'moneda').length >= TOPE.monedas) { nota('Ya hay tres monedas, que es el máximo. Borra una para poner otra.'); return null; }
    const pone = L => { if (base.length + L.length > TOPE.piezas) return nota('Este nivel ya no admite más piezas.'); pon(junta(base, L)); if (c.o === base) Object.assign(c, gesto?.antes); }; let L = [hace(...ini)], u = [0, 0]; const l = lado(L[0]), hechas = new Set(['0,0']); Sonido.efecto('mueve');
    return { borde: true, empieza: () => pone(L), mueve(p) { if (!PINTA[pieza[0]]) { const n = encaja(p); if (n[0] !== L[0][1] || n[1] !== L[0][2]) pone(L = [hace(...n)]); return; } const [ax, ay] = u, [cx, cy] = encaja({ x: p.x, y: p.y }), i = Math.round((cx - ini[0]) / l), j = Math.round((cy - ini[1]) / l); if (i === ax && j === ay) return; const n = Math.max(Math.abs(i - ax), Math.abs(j - ay)); for (let k = 1; k <= n; k++) { const a = Math.round(ax + (i - ax) * k / n), b = Math.round(ay + (j - ay) * k / n), x = ini[0] + a * l, y = ini[1] + b * l; if (!hechas.has(a + ',' + b) && x >= 0 && y >= 0 && x < nv.x(c.fin)) { hechas.add(a + ',' + b); L.push(hace(x, y)); } } u = [i, j]; pone(L); } };
  },
  borra(p, dedo) { const h = dedo ? .28 : .05; let u = p, sonado = false; const quita = p => { const q = toca(p, h); if (!q) return; pon(c.o.filter(o => o !== q)); if (!sonado) Sonido.efecto('quita'); sonado = true; }; return { borde: true, empieza: () => quita(p), mueve(p) { const n = Math.ceil(Math.hypot(p.x - u.x, p.y - u.y) / .3); for (let k = 1; k <= n; k++) quita({ x: u.x + (p.x - u.x) * k / n, y: u.y + (p.y - u.y) * k / n }); u = p; } }; },
  elige(p, dedo, mas) {
    const q = toca(p, dedo ? .28 : .05); if (q && mas) { sel.has(q) ? sel.delete(q) : sel.add(q); rotula(); repinta(); return null; }
    if (q) { if (!sel.has(q)) sel = new Set([q]); rotula(); repinta(); const L = [...sel], base = c.o.filter(o => !sel.has(o)), lx = L.map(q => q[1]), ly = L.map(q => q[2]); let dx = 0, dy = 0; return { borde: true, empieza() {}, mueve(n) { const s = L.some(q => q[0] === 'vel') ? 1 : rejaDe(), a = lim(redondea(n.x - p.x, s), -Math.min(...lx), TOPE.x - Math.max(...lx)), b = lim(redondea(n.y - p.y, s), -Math.min(...ly), TOPE.y - Math.max(...ly)); if (a === dx && b === dy) return; dx = a; dy = b; const N = L.map(o => [o[0], o[1] + dx, o[2] + dy, ...o.slice(3)]); sel = new Set(N); pon([...base, ...N]); }, acaba() { if (!dx && !dy) return; fija(base); } }; }
    const antes = mas ? [...sel] : []; if (!mas) sel = new Set(); rotula(); repinta(); return { borde: true, empieza() { marco = { x0: p.x, y0: p.y, x1: p.x, y1: p.y }; }, mueve(n) { marco.x1 = n.x; marco.y1 = n.y; const a = Math.min(p.x, n.x), z = Math.max(p.x, n.x), b = Math.min(p.y, n.y), t = Math.max(p.y, n.y); sel = new Set([...antes, ...c.o.filter(q => { const [x, y, w, h] = caja(q); return x + w * .7 > a && x + w * .3 < z && y + h * .7 > b && y + h * .3 < t; })]); rotula(); repinta(); }, acaba() { marco = null; repinta(); }, deja() { marco = null; } };
  },
  mueve: () => null
};
// deja las piezas seleccionadas en su sitio nuevo: pisan a las que hubiera debajo
function fija(base) { const S = new Set([...sel].map(String)); pon(junta(base, [...sel])); sel = new Set(c.o.filter(q => S.has(String(q)))); pon(cuadraVel(c.o)); }
function empieza(h, p, dedo, mas) { const antes = foto(), q = USA[h](p, dedo, mas); if (!q) return; gesto = Object.assign(q, { antes, p }); q.empieza(); repinta(); }
function acaba() { const q = gesto; if (!q) return; q.acaba?.(); gesto = null; if (c.o !== q.antes.o) { pon(cuadraVel(c.o)); if (c.o.length === q.antes.o.length && c.o.every((o, i) => igual(o, q.antes.o[i]))) Object.assign(c, q.antes); else apunta(q.antes); } rotula(); repinta(); }
function suelta() { const q = gesto; if (!q) return; q.deja?.(); gesto = null; if (c.o !== q.antes.o) { Object.assign(c, q.antes); sel = new Set(); } repinta(3); rotula(); }

// ---------- ratón y dedos
const dedos = new Map(), enMundo = e => ({ x: V.x + (e.clientX - R.l) / V.px, y: V.y + (R.h - (e.clientY - R.t)) / V.px }); let pan = null, pinza = null, espera = null;
const empiezaPan = e => { pan = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: V.x, vy: V.y }; cv.classList.add('coge'); }, empiezaPinza = () => { const [a, b] = [...dedos.values()], mx = (a.clientX + b.clientX) / 2 - R.l, my = (a.clientY + b.clientY) / 2 - R.t; pinza = { d: Math.max(30, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)), px: V.px, wx: V.x + mx / V.px, wy: V.y + (R.h - my) / V.px }; };
const lanza = () => { if (!espera) return; const { e, mas, t } = espera; clearTimeout(t); espera = null; herr === 'mueve' ? empiezaPan(e) : empieza(herr, enMundo(e), e.pointerType !== 'mouse', mas); };
cv.addEventListener('pointerdown', e => {
  if (!enMesa() || dlg) return; e.preventDefault(); cv.focus({ preventScroll: true }); cursor = null; try { cv.setPointerCapture(e.pointerId); } catch {} dedos.set(e.pointerId, e); const raton = e.pointerType === 'mouse'; punt = enMundo(e);
  if (dedos.size === 2 && !raton) { clearTimeout(espera?.t); espera = null; suelta(); pan = null; empiezaPinza(); return; } if (dedos.size > 1) return;
  if (raton && e.button) return empiezaPan(e); espera = { e, mas: e.shiftKey || e.ctrlKey || e.metaKey }; if (raton) lanza(); else espera.t = setTimeout(lanza, 90); // un dedo espera un instante, por si viene otro detrás
});
cv.addEventListener('pointermove', e => {
  if (!enMesa()) return; if (e.pointerType === 'mouse' || dedos.has(e.pointerId)) { punt = enMundo(e); cursor = null; } if (dedos.has(e.pointerId)) { if (espera && Math.hypot(e.clientX - espera.e.clientX, e.clientY - espera.e.clientY) > 7) lanza(); dedos.set(e.pointerId, e); }
  if (pinza && dedos.size > 1) { const [a, b] = [...dedos.values()], mx = (a.clientX + b.clientX) / 2 - R.l, my = (a.clientY + b.clientY) / 2 - R.t; V.px = lim(pinza.px * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinza.d, ...ZOOM); V.x = pinza.wx - mx / V.px; V.y = pinza.wy - (R.h - my) / V.px; limita(); return repinta(); }
  if (pan && pan.id === e.pointerId) { V.x = pan.vx - (e.clientX - pan.x) / V.px; V.y = pan.vy + (e.clientY - pan.y) / V.px; limita(); return repinta(); } if (gesto) { gesto.e = e; gesto.mueve(punt); } if (e.pointerType === 'mouse' || gesto) repinta();
});
const levanta = e => { if (!dedos.delete(e.pointerId)) return; if (espera && espera.e.pointerId === e.pointerId) lanza(); if (pan?.id === e.pointerId) pan = null; if (!dedos.size) { if (pinza) pinza = null; acaba(); cv.classList.remove('coge'); } if (e.pointerType !== 'mouse') punt = null; repinta(); };
cv.addEventListener('pointerup', levanta); cv.addEventListener('pointercancel', e => { if (espera) { clearTimeout(espera.t); espera = null; } suelta(); levanta(e); }); cv.addEventListener('pointerleave', () => { if (!dedos.size) { punt = null; repinta(); } }); cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); const k = e.deltaMode === 1 ? 32 : e.deltaMode ? 300 : 1, dx = e.deltaX * k, dy = e.deltaY * k; if (e.ctrlKey || e.metaKey) return acerca(Math.exp(-dy * .0024), e.clientX - R.l, e.clientY - R.t); if (e.shiftKey) V.y -= (dy || dx) / V.px; else V.x += (Math.abs(dx) > Math.abs(dy) ? dx : dy) / V.px; limita(); if (punt) punt = enMundo(e); repinta(); }, { passive: false });
// arrastrando cerca del borde, la vista avanza sola
function empuja(dt) { const e = gesto.e; if (!e) return; const x = e.clientX - R.l, m = Math.min(36, R.w * .08), f = x < m ? (x - m) / m : x > R.w - m ? (x - R.w + m) / m : 0; if (!f) return; const a = V.x; V.x += lim(f, -1, 1) * dt * 16; limita(); if (V.x === a) return; punt = enMundo(e); gesto.mueve(punt); repinta(); }
// la tira pone la línea amarilla donde se toca y, arrastrando, desliza la canción; el mapa lleva a cualquier sitio
{ const T = $('e-tira'), K = $('e-mapa'); let a = null; T.addEventListener('pointerdown', e => { T.setPointerCapture(e.pointerId); a = { x: e.clientX, vx: V.x, movido: false }; }); T.addEventListener('pointermove', e => { if (!a) return; if (Math.abs(e.clientX - a.x) > 6) a.movido = true; if (a.movido) { V.x = a.vx - (e.clientX - a.x) / V.px; limita(); repinta(); } }); T.addEventListener('pointerup', e => { if (a && !a.movido) { const b = lim(Math.round(nv.b(Math.max(0, V.x + (e.clientX - R.l) / V.px))), 0, c.fin - 1), x = nv.x(b), w = R.w / V.px; aguja = b; if (x < V.x || x > V.x + w * .9) V.x = x - w * .5; limita(); // la tira puede enseñar más canción que la mesa
    if (oyendo) suenaDesde(b); repinta(); } a = null; }); T.addEventListener('pointercancel', () => { a = null; });
  const lleva = e => { const q = K.getBoundingClientRect(), b = nv.b(lim((e.clientX - q.left) / q.width, 0, 1) * nv.x(c.fin)); va(lim(b, 0, c.fin - 1), .5); if (oyendo) suenaDesde(aguja); }; let si = false; K.addEventListener('pointerdown', e => { K.setPointerCapture(e.pointerId); si = true; lleva(e); }); K.addEventListener('pointermove', e => { if (si) lleva(e); }); for (const t of ['pointerup', 'pointercancel']) K.addEventListener(t, () => { si = false; }); }

// ---------- lo seleccionado
function copia() { if (!sel.size) return; copiado = [...sel]; rotula(); nota((sel.size === 1 ? 'Copiada una pieza.' : `Copiadas ${sel.size} piezas.`) + ' Se pega en la línea amarilla.'); Sonido.efecto('mueve'); }
function quitaSel() { if (!sel.size) return; const L = c.o.filter(q => !sel.has(q)); sel = new Set(); cambia(L); rotula(); Sonido.efecto('quita'); }
// pone una copia desplazada un número entero de tiempos: así cae igual sobre la música
function coloca(L, dx, dy = 0) { const m = c.o.filter(q => q[0] === 'moneda').length; let n = m; const N = L.map(q => [q[0], q[1] + dx, q[2] + dy, ...q.slice(3)]).filter(q => vale(q) && q[1] < nv.x(c.fin) && (q[0] !== 'moneda' || ++n <= TOPE.monedas)); if (!N.length || c.o.length + N.length > TOPE.piezas) return nota('Ahí ya no cabe.'); const antes = foto(), base = c.o; sel = new Set(N); usa('elige'); fija(base); if (c.o === base) Object.assign(c, antes); else apunta(antes); const x = Math.max(...N.map(q => q[1])); if (X(x) > R.w - 20) V.x = x - R.w / V.px * .7; limita(); rotula(); repinta(); Sonido.efecto('mueve'); }
const anchura = L => { const a = Math.min(...L.map(q => caja(q)[0])), z = Math.max(...L.map(q => caja(q)[0] + caja(q)[2])), v = nv.v(nv.b(Math.max(0, a))); return Math.max(v, Math.ceil((z - a) / v - .01) * v); };
function pega() { if (!copiado?.length) return; const a = Math.min(...copiado.map(q => q[1])), v = nv.v(aguja), x = nv.x(aguja), fase = ((a % v) + v) % v; coloca(copiado, x + fase - a); }
const repite = () => { if (sel.size) coloca([...sel], anchura([...sel])); };
function giraTodo() { if (herr === 'elige') { if (!sel.size) return; const C = new Map([...sel].map(q => [q, GIRAN[q[0]] ? girada(q) : q])); sel = new Set(C.values()); if (![...C].some(([a, b]) => a !== b)) return nota('Lo seleccionado no se puede girar.'); cambia(c.o.map(q => C.get(q) || q)); rotula(); return; } if (!GIRAN[pieza[0]]) return nota('Esta pieza no se gira.'); const [, L] = PALETA[grupo], i = L.indexOf(pieza); pieza = L[i] = girada(pieza); pintaPaleta(); repinta(); }
function mueveSel(dx, dy) { const s = rejaDe(), L = [...sel], N = L.map(q => [q[0], q[1] + dx * s, q[2] + dy * s, ...q.slice(3)]); if (!N.every(vale)) return; const antes = foto(), base = c.o.filter(q => !sel.has(q)); sel = new Set(N); fija(base); apunta(antes); }

// ---------- elegir herramienta y pieza
function usa(h) { herr = h; if (h !== 'elige' && sel.size) sel = new Set(); for (const b of $('e-herr').querySelectorAll('[data-h]')) b.setAttribute('aria-pressed', b.dataset.h === h); ver('e-eleg', h === 'elige'); ver('e-paleta', h !== 'elige'); cv.dataset.h = h; rotula(); repinta(); }
function pintaPaleta() { for (const b of $('e-piezas').querySelectorAll('button')) { const q = PALETA[b.dataset.i][1][b.dataset.j], [n, t] = DICE[q[0]](...q.slice(3)), s = enSvg(q); if (b.innerHTML !== s) b.innerHTML = s; b.setAttribute('aria-label', n); b.title = `${n}: ${t}`; b.setAttribute('aria-pressed', q === pieza); } for (const s of $('e-piezas').children) s.classList.toggle('si', +s.dataset.i === grupo); for (const b of $('e-grupos').children) b.setAttribute('aria-selected', +b.dataset.i === grupo); rotula(); }
function toma(i, j, calla) { grupo = i; pieza = PALETA[i][1][j]; if (herr !== 'pon') usa('pon'); pintaPaleta(); const [n, t] = DICE[pieza[0]](...pieza.slice(3)); if (!calla) nota(`${n}: ${t}.`); repinta(); }
$('e-piezas').onclick = e => { const b = e.target.closest('button'); if (b) { Sonido.efecto('mueve'); toma(+b.dataset.i, +b.dataset.j); } };
const ultima = PALETA.map(() => 0); $('e-grupos').onclick = e => { const b = e.target.closest('button'); if (!b) return; Sonido.efecto('mueve'); const i = +b.dataset.i; toma(i, Math.min(ultima[i], PALETA[i][1].length - 1)); };
$('e-herr').onclick = e => { const b = e.target.closest('[data-h]'); if (b) { Sonido.efecto('mueve'); usa(b.dataset.h); const t = { borra: 'Toca una pieza para borrarla, o arrastra por encima de varias.', elige: 'Toca una pieza, o arrastra un rectángulo para coger varias.', mueve: 'Arrastra para mover la vista.' }[b.dataset.h]; if (t) nota(t); } };
$('e-gira').onclick = $('e-gira2').onclick = giraTodo; const cambiaReja = () => { media = !media; $('e-media').setAttribute('aria-pressed', media); nota(media ? 'Las piezas se ajustan a media casilla.' : 'Las piezas se ajustan a casillas enteras.'); repinta(); }; $('e-media').onclick = cambiaReja;
$('e-copia').onclick = copia; $('e-pone').onclick = pega; $('e-dobla').onclick = repite; $('e-tira2').onclick = quitaSel; $('e-suelta').onclick = () => { sel = new Set(); rotula(); repinta(); }; $('e-deshaz').onclick = deshaz; $('e-rehaz').onclick = rehaz; $('e-mas').onclick = () => acerca(1.25); $('e-menos').onclick = () => acerca(.8);

// ---------- oír la canción desde la línea amarilla
function botonOir() { const b = $('e-oye'), si = !!oyendo; b.querySelector('path').setAttribute('d', IC[si ? 'calla' : 'oye']); b.querySelector('span').textContent = si ? 'Parar' : 'Oír'; b.title = `${si ? 'Parar' : 'Oír'} (Espacio)`; }
function calla() { if (!oyendo) return; const q = oyendo; oyendo = null; if (q.espera) ver('aviso', false); else { Sonido.para(); aguja = lim(Math.round(q.b), 0, c.fin - 1); } botonOir(); repinta(); }
function suenaDesde(b) { const q = oyendo; q.b = b; q.ms = null; q.golpe = Math.ceil(b - .01); if (q.C && Sonido.listo) Sonido.toca(q.C, b); }
async function oye() {
  if (oyendo) return calla(); const yo = oyendo = { espera: true, b: aguja, C: null }; botonOir(); Sonido.abre(); const t = setTimeout(() => di('Cargando la canción', 0), 250); let falla = false;
  try { yo.C = await Sonido.carga(c.cancion, n => { if (oyendo === yo && !$('aviso').hidden) di(`Cargando la canción: ${(n / 1e6).toFixed(1).replace('.', ',')} MB`, 0); }); } catch { falla = true; } for (let i = 0; yo.C && i < 20 && !Sonido.listo; i++) await new Promise(si => setTimeout(si, 50));
  clearTimeout(t); if (oyendo !== yo || !enMesa()) return; ver('aviso', false); yo.espera = false; if (falla || !yo.C) nota('Esta canción no se puede cargar ahora. Suena solo su pulso.', 5000); suenaDesde(aguja); repinta();
}
function avanzaCancion(ms, dt) { const q = oyendo, conReloj = q.C && Sonido.listo; if (conReloj && !Sonido.activo) return calla(); if (conReloj) q.b = Math.max(q.b, Sonido.tiempo(ms)); else { if (q.ms !== null) q.b += Math.min(.25, (ms - q.ms) / 1000) * nv.bpm / 60; q.ms = ms; if (q.b >= q.golpe) { Sonido.efecto(q.golpe % 4 ? 'mueve' : 'clic'); q.golpe = Math.floor(q.b) + 1; } } if (q.b >= c.fin) { q.b = c.fin - 1; return calla(); } if (!pan && !pinza) { const x = nv.x(q.b) - R.w / V.px * .36; V.x += x > V.x || x < V.x - R.w / V.px * .3 ? (x - V.x) * (1 - Math.exp(-dt * (Math.abs(x - V.x) * V.px < 30 ? 40 : 10))) : 0; } repinta(); }
$('e-oye').onclick = oye;
// ficha: null mientras se carga, false si no se puede
function traeFicha() { const s = c.cancion; ficha = null; M = null; conMusica.get(s).then(f => { if (!c || c.cancion !== s) return; if (!f) { ficha = false; return repinta(); } const q = cancion(s); if (f.bpm > 0) q.bpm = f.bpm; if (f.tiempos >= 16) q.tiempos = f.tiempos; ficha = f; repinta(3); rotula(); }); }

// ---------- abrir un nivel en la mesa
function edita(q) {
  c = q; pasado = []; futuro = []; sel = new Set(); rastro = null; ultimo = null; cursor = null; punt = null; aguja = 0; if (!Niveles.arte[c.arte]) c.arte = estilos()[0].id; ver('e-lista', false); ver('e-mesa', true); Menu.ir('editor'); Juego.para(); usa('pon'); pintaPaleta(); monta(); mide();
  V.px = lim(Math.min(R.h / 8.5, R.w / 13), 22, 38); V.x = -Math.min(2, R.w / V.px * .08); V.y = -BAJO; aguja = 0; // se mide antes de elegir el acercamiento
  if (c.t) rastro = partitura(); traeFicha(); rotula(); arranca(); cv.focus({ preventScroll: true });
  if (!D.vistos.mesa) { D.vistos.mesa = 1; Juego.guarda(); nota(fino ? 'Elige una pieza y haz clic en la rejilla para ponerla. Con «Probar» la juegas al momento.' : 'Elige una pieza y toca la rejilla para ponerla. Con dos dedos mueves la vista.', 9000); }
}
// el recorrido del nivel ya comprobado, para ver dónde se toca
function partitura() { const { nv: n, llega } = juegaSolo(c); return llega ? { n0: 0, ys: n.ys, xs: n.ys.map((_, i) => n.x(i * DT)), toques: n.toques, muerte: null } : null; }
$('e-atras').onclick = () => { clic(); const id = c.id; cierraMesa(); lista(`[data-id="${id}"] button`); }; function cierraMesa() { calla(); suelta(); cancelAnimationFrame(raf); c = null; nv = M = null; }
function cambiaDatos(q) { if (['nombre', 'cancion', 'arte', 'fin'].every(k => q[k] === c[k])) return; const antes = foto(), otra = q.cancion !== c.cancion; calla(); Object.assign(c, q); if (c.t && (q.fin !== antes.fin || otra)) { if (!juegaSolo(c).llega) { c.t = null; c.sup = false; } } apunta(antes); if (otra) traeFicha(); if (c.arte !== antes.arte) M = null; repinta(3); }
$('e-nombre').onclick = () => { clic(); calla(); pideDatos('Datos del nivel', 'Guardar', c, cambiaDatos); };
$('e-ayuda').onclick = () => { clic(); $('e-s-mas').open = fino; ventana('e-socorro'); }; $('e-ir').onclick = irse;
function irse() { clic(); const n = $('e-i-n'), P = $('e-i-partes'); n.max = c.fin / 4; n.value = Math.floor(aguja / 4) + 1; P.textContent = ''; for (const s of ficha?.secciones || []) if (s.b < c.fin) { const b = document.createElement('button'); b.type = 'button'; b.className = 'b'; b.textContent = mayus(s.nombre); b.onclick = () => { clic(); cierra(); va(s.b); }; P.append(b); } ventana('e-irse', fino ? 'e-i-n' : null); if (fino) n.select(); }
$('e-irse').onsubmit = e => { e.preventDefault(); const k = lim(Math.round(+$('e-i-n').value) || 1, 1, c.fin / 4); clic(); cierra(); va((k - 1) * 4); };

// ---------- probar, y volver con lo que ha pasado
let ultimo = null, tanda = 0; // último intento que terminó: { n0, xs, ys, toques, muerte }. tanda: cuántas pruebas van, por si una se deja mientras carga y ya se ha pedido otra
async function prueba(b0 = 0) { calla(); suelta(); clic(); ultimo = null; const yo = ++tanda, def = aNivel(c, rastro), t = setTimeout(() => { if (cargando()) di('Cargando la canción', 0); }, 250); Menu.ir('juego'); const si = await Juego.juega(def, { modo: 'prueba', b0 }); clearTimeout(t); if (!si && yo === tanda && Menu.pant === 'juego') vuelve(); }
const cargando = () => c && Menu.pant === 'juego' && !Juego.G; // la prueba aún espera a la canción: se puede volver con Escape o con el botón de la pausa
// los toques de un intento. Si se acaba con el dedo puesto, el último se cierra aquí
function toquesDe(G) { const T = G.graba.map(([a, b]) => [aPaso(a), aPaso(b)]), z = G.m.s.n * DT; if (G.gp && T.length) T.at(-1)[1] = aPaso(z) + .02; return T.filter(([a, b]) => b > a); }
function intento(G) { const s = G.m.s, ys = G.traza.slice(); if (!ys.length) return null; return { n0: G.n0, ys, xs: ys.map((_, i) => G.nv.x((G.n0 + i) * DT)), toques: toquesDe(G), muerte: s.muerto ? { x: G.nv.x(s.n * DT), y: s.y, causa: s.causa } : null, llega: !!s.fin }; }
function vuelve(aviso) {
  const G = Juego.G; if (!c) { Juego.para(); return lista(); } if (G?.modo === 'prueba') { const i = intento(G); if (i && (!ultimo || i.ys.length + i.n0 >= ultimo.ys.length + ultimo.n0)) ultimo = i; } Juego.para(); if (ultimo) rastro = ultimo; ver('e-lista', false); ver('e-mesa', true); Menu.ir('editor'); mide(); rotula(); const m = !ultimo || ultimo.llega ? null : ultimo.muerte || { x: ultimo.xs.at(-1), y: ultimo.ys.at(-1) };
  // se enseña dónde ha acabado el intento. Si venía de la línea amarilla y caben los dos, la línea no se mueve; si no, queda un poco antes: así «Probar desde aquí» va derecho a lo que ha fallado
  if (m) { const w = R.w / V.px, h = R.h / V.px, xa = nv.x(aguja), junto = ultimo.n0 > 1 && m.x >= xa && m.x - xa < w * .8; if (m.x < V.x + w * .1 || m.x > V.x + w * .92) V.x = junto ? xa - w * .1 : m.x - w * .6; if (m.y < V.y + .5 || m.y > V.y + h - 1) V.y = m.y - h * .45; if (!junto) aguja = Math.max(0, Math.floor(nv.b(m.x)) - 3); limita(); }
  arranca(); cv.focus({ preventScroll: true }); if (aviso) di(aviso, 4200);
}
{ const o = Juego.oye, antesMuere = o.muere, antesGana = o.gana;
  o.muere = (G, f) => { antesMuere?.(G, f); if (G.modo === 'prueba') { const i = intento(G); if (i) ultimo = i; } }; o.saleEditor = () => vuelve();
  for (const k of ['carga', 'error']) { const antes = o[k]; o[k] = q => { if (Menu.pant === 'juego') antes?.(q); }; } // si se ha vuelto sin esperar a la canción, sus avisos ya no vienen a cuento
  // al probar desde en medio, se empieza en el mismo sitio en que se ve al personaje en la mesa
  for (const k of ['empieza', 'intento']) { const antes = o[k]; o[k] = G => { if (G.modo === 'prueba' && G.desde) { const y = salida(G.nv, G.desde).s.y; G.m.s.y = G.yA = G.yB = y; } antes?.(G); }; }
  const comprueba = (q, G) => { const t = toquesDe(G); if (!juegaSolo(q, t).llega) return false; q.t = t; q.sup = true; guarda(); return true; }; // se repite en silencio con los toques apuntados: así el robot nunca falla
  o.probado = G => { if (!c) return lista(); ultimo = intento(G); if (G.desde) return vuelve('Has llegado al final. Para dejarlo comprobado, pruébalo desde el principio.'); vuelve(comprueba(c, G) ? '¡Superado! El nivel queda comprobado y el robot ya sabe jugarlo.' : 'Superado, pero no se han podido guardar los toques. Pruébalo otra vez.'); };
  o.gana = G => { const q = G.def.propio && G.modo === 'normal' && !G.desde && delId(G.def.id); if (q && !q.sup) comprueba(q, G); antesGana?.(G); }; }
$('e-probar').onclick = () => prueba(0); $('e-desde').onclick = () => prueba(aguja);

// ---------- al jugar un nivel propio, los botones de salir vuelven a «Mis niveles» y no a los niveles del juego
const jugandoMio = () => { const G = Juego.G; return Menu.pant === 'juego' && G && !G.demo && G.def.propio && G.modo !== 'prueba' ? G : null; };
// con «atrás» en el teclado o en el mando: desde el final, o mientras juega el robot
function sal() { const G = jugandoMio(), q = Menu.abierta(); if (!G || q !== 'fin' && (q || !G.robot)) return false; Juego.para(); lista(`[data-id="${G.def.id}"] [data-q=juega]`); return true; }
{ const antes = Juego.oye.mando; Juego.oye.mando = k => { if (k !== 'atras' || !(dlg ? (cierra(), true) : sal())) antes?.(k); }; }
addEventListener('click', e => { if (cargando() && e.target.closest?.('#h-pausa')) { e.stopImmediatePropagation(); return vuelve(); } const b = e.target.closest?.('#p-sale,#h-salir,#f-niv,#f-sig'), G = b && jugandoMio(); if (!G) return; e.stopImmediatePropagation(); const id = G.def.id; clic(); if (b.id === 'f-sig' && G.modo !== 'normal') return Menu.entra(G.def, 'normal'); if (b.id === 'f-sig') { const q = delId(id); if (q) { Juego.para(); return edita(q); } } Juego.para(); lista(`[data-id="${id}"] [data-q=juega]`); }, true);
new MutationObserver(() => { if ($('fin').hidden) return; const G = jugandoMio(); $('f-niv').textContent = G ? 'Mis niveles' : 'Ver los niveles'; if (!G) return; if (G.modo === 'normal') $('f-sig').textContent = 'Editar el nivel'; const n = G.def.monedas; if (!n) ver('f-mon', false); [...$('f-mon').children].forEach((e, i) => { e.hidden = i >= n; }); /* un nivel propio puede no llevar las tres monedas */ }).observe($('fin'), { attributes: true, attributeFilter: ['hidden'] });

// ---------- teclado
const ATAJO = {
  KeyP: () => usa('pon'), KeyB: () => usa('borra'), KeyS: () => usa('elige'), KeyM: () => usa('mueve'), KeyG: giraTodo, KeyC: cambiaReja, KeyI: irse, KeyT: e => prueba(e.shiftKey ? aguja : 0), Space: oye, Delete: quitaSel, Backspace: quitaSel,
  Escape() { if (gesto) return suelta(); if (oyendo) return calla(); if (sel.size) { sel = new Set(); rotula(); } cursor = null; repinta(); }, Home: () => va(0, .1), End: () => va(c.fin - 1, .6), PageDown: () => va(Math.min(c.fin - 4, Math.floor(aguja / 4) * 4 + 4)), PageUp: () => va(Math.max(0, Math.ceil(aguja / 4) * 4 - 4)), Enter: usaCursor, NumpadEnter: usaCursor
}, CON_CTRL = { KeyZ: e => e.shiftKey ? rehaz() : deshaz(), KeyY: rehaz, KeyC: copia, KeyX: () => { copia(); quitaSel(); }, KeyV: pega, KeyD: repite, KeyA: () => { usa('elige'); sel = new Set(c.o); rotula(); repinta(); } };
// las flechas mueven lo seleccionado o un cursor por la rejilla
function flecha(dx, dy) { if (sel.size) return mueveSel(dx, dy); const s = rejaDe(), w = R.w / V.px, h = R.h / V.px; if (!cursor) cursor = { x: Math.floor(nv.x(aguja)), y: Math.max(0, Math.ceil(V.y)) }; else cursor = { x: lim(cursor.x + dx * s, 0, nv.x(c.fin) - 1), y: lim(cursor.y + dy * s, 0, 39) }; if (cursor.x < V.x + 1) V.x = cursor.x - 1; if (cursor.x > V.x + w - 3) V.x = cursor.x - w + 3; if (cursor.y < V.y + .5) V.y = cursor.y - .5; if (cursor.y > V.y + h - 2) V.y = cursor.y - h + 2; limita(); nota(donde(nv.b(cursor.x)) + `, altura ${String(cursor.y).replace('.', ',')}`, 1800); repinta(); }
function usaCursor(e) { if (!cursor || herr === 'mueve') return; empieza(herr, { x: cursor.x + .5, y: cursor.y + .5 }, false, e.shiftKey); acaba(); }
function grupoDe(n) { if (grupo === n && herr === 'pon') { const L = PALETA[n][1]; ultima[n] = (L.indexOf(pieza) + 1) % L.length; } toma(n, ultima[n]); }
const marcaFoco = si => cv.classList.toggle('tab', si); addEventListener('pointerdown', () => marcaFoco(false), true);
const escribe = t => t?.closest?.('input,textarea,select,[contenteditable]');
addEventListener('keydown', e => {
  if (e.code === 'Tab') marcaFoco(true); if (Menu.pant === 'juego' && e.code === 'Escape' && !e.repeat) { // de una prueba se vuelve con una sola tecla
    if (cargando() || Juego.G?.modo === 'prueba' && !Menu.abierta()) { e.preventDefault(); e.stopImmediatePropagation(); return vuelve(); } if (sal()) { e.preventDefault(); e.stopImmediatePropagation(); } return;
  }
  if (Menu.pant !== 'editor') return; if (dlg) { if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); cierra(); } return; } if (!enMesa()) { if (e.code === 'Escape' && !e.repeat) { e.preventDefault(); Menu.ir('inicio', 'i-crear'); } return; } if (escribe(e.target) || e.altKey) return;
  const enBoton = e.target.closest?.('button'), ctrl = e.ctrlKey || e.metaKey; if (enBoton && ['Space', 'Enter', 'NumpadEnter'].includes(e.code)) return; let f = null;
  if (ctrl) f = CON_CTRL[e.code]; else if (/^(Digit|Numpad)[1-7]$/.test(e.code)) f = () => grupoDe(+e.code.at(-1) - 1); else if (e.code.startsWith('Arrow')) f = () => flecha({ ArrowLeft: -1, ArrowRight: 1 }[e.code] || 0, { ArrowUp: 1, ArrowDown: -1 }[e.code] || 0); else if (e.key === '+' || e.code === 'NumpadAdd') f = () => acerca(1.25); else if (e.key === '-' || e.code === 'NumpadSubtract') f = () => acerca(.8); else if (e.key === '?') f = () => $('e-ayuda').click(); else f = ATAJO[e.code];
  if (!f) return; e.preventDefault(); if (e.repeat && !/^(Arrow|Page|Key[ZY])/.test(e.code) && !['+', '-'].includes(e.key)) return; f(e);
}, true);
// tras pulsar un botón con el ratón se suelta el foco, para que Espacio siga siendo «Oír»
$('e-mesa').addEventListener('click', e => { if (e.detail && !dlg && enMesa() && e.target.closest('button')) cv.focus({ preventScroll: true }); });
document.addEventListener('visibilitychange', () => { if (document.hidden && enMesa()) { calla(); suelta(); } }); addEventListener('pagehide', () => { if (c) Juego.guarda(); });

Object.assign(globalThis.Editor, { abre, mira: () => ({ ...V, ...R, herr, pieza: pieza.slice(), elegidas: sel.size, aguja, oyendo: oyendo && !oyendo.espera ? oyendo.b : null, rastro, piezas: c?.o.length, deshacer: pasado.length, ventana: dlg }) }); // mira: para las pruebas
 preparaCreados(); if (Menu.pant === 'editor') abre();
// si otra parte enseña el editor sin pasar por abre(), como al llegar una versión nueva del juego, se pinta la lista
new MutationObserver(() => { if (!$('editor').hidden && !c && !$('e-fichas').childElementCount) abre(); }).observe($('editor'), { attributes: true, attributeFilter: ['hidden'] });
})();
