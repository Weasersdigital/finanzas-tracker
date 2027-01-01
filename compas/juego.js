// La partida: junta reglas, dibujo, sonido y botón. Las pantallas están en menu.js y hablan con esto a través de Juego.
(() => {
const { crea, clona, coloca, paso, DT, PASOS } = Nucleo, { hex } = Pintor, lim = Nucleo.lim, $ = id => document.getElementById(id);
// ---------- lo que se guarda en este navegador
const VACIO = { v: 1, niveles: {}, aj: { musica: .9, efectos: .7, ajuste: 0, calma: false, calidad: 'auto', porciento: true, autopuntos: true, fps: false }, cara: 'vertice', estela: 'cinta', choque: 'trozos', c1: '#ffd53d', c2: '#ff3f6e', ultimo: 'n1', creados: [], vistos: {} };
// lo guardado puede venir roto, a medias o de otra versión: se queda lo que tenga sentido y lo demás, como nuevo
const D = structuredClone(VACIO); try { const g = JSON.parse(localStorage.getItem('compas') || 'null'), igual = (a, b) => typeof a === typeof b && Array.isArray(a) === Array.isArray(b) && (typeof a !== 'number' || isFinite(a)), num = (v, z = Infinity) => v > 0 && v <= z ? +v : 0;
  if (g && igual(g, {})) for (const k in g) { if (k === 'aj') { for (const j in D.aj) if (g.aj && igual(g.aj[j], D.aj[j])) D.aj[j] = g.aj[j]; } else if (k === 'niveles') { for (const [id, r] of Object.entries(g.niveles || {})) if (r && typeof r === 'object') D.niveles[id] = { ...r, n: num(r.n, 1), p: num(r.p, 1), mon: [0, 1, 2].map(i => r.mon?.[i] ? 1 : 0), int: num(r.int), toq: num(r.toq), hecho: !!r.hecho }; } else if (k === 'c1' || k === 'c2' ? /^#[0-9a-f]{6}$/i.test(g[k]) : !(k in VACIO) || igual(g[k], VACIO[k]) && g[k] !== null) D[k] = g[k]; } } catch {}
const guarda = () => { try { localStorage.setItem('compas', JSON.stringify(D)); } catch {} }, marca = id => D.niveles[id] ||= { n: 0, p: 0, mon: [0, 0, 0], int: 0, toq: 0, hecho: false };
if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches && !D.vistos.calma) { D.aj.calma = true; D.vistos.calma = 1; }

const P = Pintor.crea($('c')), oye = {}; let G = null, ms0 = 0, ven = { w: 1, h: 1 };
const avisa = (k, ...x) => oye[k]?.(...x);
// ---------- tamaño y calidad
const CAL = [{ esc: 1, fondo: .5, capas: 6, espejo: 1 }, { esc: .8, fondo: .42, capas: 5, espejo: 1 }, { esc: .62, fondo: .4, capas: 4, espejo: 0 }, { esc: .48, fondo: .4, capas: 3, espejo: 0 }]; let nivCal = { alta: 0, media: 1, baja: 2 }[D.aj.calidad] ?? lim((D.vistos.cal | 0) - 1, 0, 3), muestras = [], suma = 0, base = 0, nivel0 = 0, freno = false, tocado = false, fps = 0;
function mide() { const r = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight; ven = { w, h }; if (!P) return; if (G) G.pintar = true; const c = { ...CAL[nivCal] }, tope = Math.sqrt(3.2e6 / (w * r * h * r)); c.esc *= Math.min(1, tope); P.cal.px = r; P.mide(w * r, h * r, c); const q = $('c').style; q.width = w + 'px'; q.height = h + 'px'; }
addEventListener('resize', mide); $('c').addEventListener('webglcontextrestored', mide); mide();
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (!tocado) { tocado = true; muestras = []; suma = 0; } }, { capture: true, passive: true });
// Calidad automática: si va lento se baja escalón a escalón. Si abajo del todo sigue igual de lento, el freno lo pone el navegador (30 por segundo con ahorro de batería, o Safari hasta el primer toque) y se vuelve a la de antes.
// Se recuerda para la próxima vez, que empieza un escalón por encima
function vigila(dt) {
  fps += (1 / Math.max(dt, .001) - fps) * .05; if (D.aj.calidad !== 'auto' || dt > 1) return; muestras.push(dt); suma += dt; if (muestras.length < 12 || muestras.length < 90 && suma < 1.6) return;
  const S = muestras.sort((a, b) => a - b), med = S[S.length >> 1], va = S.filter(q => q > .0215).length < S.length * .44, antes = nivCal; muestras = []; suma = 0; if (!tocado && G?.demo && med < .04) return;
  if (va) { freno = false; base = 0; return; } if (freno) return; if (!base) { base = med; nivel0 = nivCal; }
  if (nivCal < 3) nivCal = Math.min(3, nivCal + (med > .05 ? 2 : 1)); else { if (med > base * .8 && med < .04) { nivCal = nivel0; freno = true; } base = 0; }
  if (nivCal !== antes) { D.vistos.cal = nivCal; guarda(); mide(); }
}

// ---------- niveles y escenas ya preparados
const hechos = new Map(); function prepara(def, ficha) { const k = def.id + (ficha ? '+' : ''); if (hechos.has(k) && !def.propio) return hechos.get(k); const nv = Niveles.compila(def), M = P ? Escena.monta(P, nv, ficha) : null, r = { nv, M, def, ficha }; hechos.set(k, r); const S = [...hechos].filter(([, q]) => q.def.generado); while (S.length > 6) hechos.delete(S.shift()[0]); return r; }
// mientras la tarjeta gráfica prepara un mundo nuevo se sigue viendo el de antes, sin tirones
const compilado = async id => { const t = performance.now(); while (P && !P.perdido() && !P.preparado(id) && performance.now() - t < 8000) await new Promise(si => setTimeout(si, 12)); };
const busca = id => typeof id === 'object' ? id : Niveles.lista.find(d => d.id === id) || D.creados.map(c => globalThis.Editor?.aNivel(c)).find(d => d && d.id === id);

// ---------- el botón. Cada pulsación se apunta con su hora exacta y se aplica en su paso, no en el cuadro siguiente
const abajo = new Set(), cola = []; let pulsado = false;
function boton(quien, si, ms) { const antes = abajo.size > 0; si ? abajo.add(quien) : abajo.delete(quien); const ahora = abajo.size > 0; if (antes !== ahora && G && !G.robot) cola.push([ms, ahora]); }
const suelta = () => { if (abajo.size) { abajo.clear(); cola.push([performance.now(), false]); } };

// ---------- empezar. o: { modo: 'normal' | 'practica' | 'robot' | 'demo' | 'prueba', b0 }
let turno = 0;
async function juega(id, o = {}) {
  const yo = ++turno, def = busca(id); if (!def) return false; const demo = o.modo === 'demo'; let ficha = null, C = null; try { ficha = await Sonido.ficha(def.cancion); } catch {} if (yo !== turno) return false;
  const R = prepara(def, ficha); if (demo) { const q = pronta(def.cancion); C = q; if (!q && Sonido.ctx) Sonido.carga(def.cancion).then(c => { if (c && G && G.nv === R.nv && G.demo && !G.C && o.musica) { G.C = c; arranca(o.b0 ?? def.demo ?? 0); } }, () => {}); } else { avisa('carga', 0); try { C = await Sonido.carga(def.cancion, n => avisa('carga', n)); } catch (e) { avisa('error', 'No se ha podido cargar la canción. Se juega sin música.'); } if (yo !== turno) return false; }
  await compilado(R.nv.arte); if (yo !== turno) return false;
  G = { ...R, C, modo: o.modo || 'normal', demo, robot: demo || o.modo === 'robot', musica: o.musica !== false, puntos: [], intento: 1, est: 'nada', b: 0, toques: 0, t0: performance.now(), desde: o.b0 || 0, mejor: 0 }; if (!demo) { Niveles.lista.includes(def) && (D.ultimo = def.id); cola.length = 0; }
  if (demo) arranca(o.b0 ?? def.demo ?? 0); else if (o.b0) arranca(o.b0); else arranca(0); avisa('empieza', G); return true;
}
let listas = {}; const pronta = id => listas[id] || null; const precarga = async (id, av) => { const c = await Sonido.carga(id, av); if (c) { listas = { [id]: c, ...Object.fromEntries(Object.entries(listas).filter(([k]) => k !== id).slice(0, 1)) }; } return c; };
// b: tiempo en el que se coge el mando. Se entra un poco antes, viendo lo que ya se había jugado
function arranca(b, punto = null) {
  const { nv, M } = G; G.m = punto ? clona(punto.m) : crea(nv); G.hist = punto ? punto.hist.slice() : []; G.auto = Niveles.boton(nv.toques); G.est = 'juega'; G.t = 0; cola.length = 0; pulsado = false; if (abajo.size && !G.robot) cola.push([performance.now(), true]); // si se mantiene pulsado al volver a empezar, cuenta desde el primer paso
  G.graba = []; G.gp = false; G.traza = []; G.n0 = 0; if (!punto && b > 0 && G.def.propio) G.m = coloca(nv, b); else if (!punto && b > 0) { const m = G.m; while (m.s.n * DT < b - 1e-9 && !m.s.muerto && !m.s.fin) { paso(m, G.auto(m.s.n * DT)); m.s.ev.length = 0; } }
  G.control = b; const previo = punto ? Math.min(1.5, punto.hist.length * DT) : b > 0 ? 0 : 1; G.b = b - previo; M.olvida(G.b); M.rot = punto?.rot || 0; G.yA = G.yB = G.m.s.y; G.ms = null; const s = G.m.s; if (M.estela) M.estela.length = 0; for (let i = 0; i < nv.o.length; i++) if (nv.o[i].t === 'moneda' && s.monedas[nv.o[i].m]) M.usados.set(i, -9);
  if (G.C && G.musica && Sonido.listo) Sonido.toca(G.C, G.b, { vol: G.demo ? .55 : 1, entra: G.demo ? .7 : punto ? .25 : .03 }); else Sonido.para(); G.sonando = Sonido.activo;
}
const reinicia = () => { if (!G) return; const u = G.puntos.at(-1); G.modo === 'practica' && u ? arranca(u.b, u) : G.desde ? arranca(G.desde) : arranca(0); avisa('intento', G); };

// ---------- práctica: puntos de control
function punto(auto) { if (!G || G.modo !== 'practica' || G.est !== 'juega' || G.b < G.control + .1) return false; const u = G.puntos.at(-1); if (u && G.m.s.n * DT - u.b < .5) return false; G.puntos.push({ b: G.m.s.n * DT, m: clona(G.m), hist: G.hist.slice(-180), rot: G.M.rot }); if (!auto) Sonido.efecto('marca'); avisa('puntos', G); return true; }
function quitaPunto() { if (!G || !G.puntos.length) return; G.puntos.pop(); Sonido.efecto('quita'); avisa('puntos', G); }
// uno automático cada compás, solo si desde ahí se puede seguir vivo con la partitura
function quizaPunto() { const s = G.m.s, b = s.n * DT, u = G.puntos.at(-1); if (!D.aj.autopuntos || b - (u ? u.b : 0) < 7.5 || b > G.nv.fin - 4 || s.forma !== 'nave' && s.forma !== 'onda' && !s.suelo) return; const q = G.nv.ys[s.n]; if (q === undefined || Math.abs(q - s.y) > .8) return; const m = clona(G.m); while (!m.s.muerto && !m.s.fin && m.s.n * DT < b + 3) { paso(m, G.auto(m.s.n * DT)); m.s.ev.length = 0; } if (!m.s.muerto) punto(true); }

// ---------- un paso del juego
function avanza(b) {
  const { m, M } = G, s = m.s, O = { c1: hex(D.c1), c2: hex(D.c2), choque: D.choque, calma: D.aj.calma };
  while ((s.n + 1) * DT <= b && !s.muerto && !s.fin) {
    const t = (s.n + 1) * DT; let p; if (G.robot) p = G.auto(s.n * DT); else { let c = false; while (cola.length) { const [ms, q] = cola[0]; if (G.sonando ? Sonido.aTiempo(ms) > t : ms > G.msDe(t)) break; if (q === pulsado) { cola.shift(); continue; } if (c) break; pulsado = q; c = true; cola.shift(); } p = pulsado; if (p !== G.gp) { p ? G.graba.push([+(t - DT).toFixed(3), +t.toFixed(3)]) : G.graba.at(-1)[1] = +(t - DT).toFixed(3); G.gp = p; } }
    G.yA = s.y; paso(m, p); G.yB = s.y; if (G.modo === 'prueba') { if (!G.traza.length) G.n0 = s.n; G.traza.push(s.y); } if (Math.abs(G.yB - G.yA) > 1) G.yA = G.yB; if (G.modo === 'practica' || !G.robot) { G.hist.push({ y: s.y, vy: s.vy, g: s.g, forma: s.forma, mini: s.mini, suelo: s.suelo, puls: s.puls, y0: s.y0, y1: s.y1, gem: s.gem, rampa: s.rampa, monedas: s.monedas }); if (G.hist.length > 400) G.hist.splice(0, 200); }
    for (const e of s.ev) { M.suceso(e, t, s, O); suena(e, t); } s.ev.length = 0;
  }
  if (G.modo === 'practica' && !s.muerto) quizaPunto();
}
function suena([k, y, v], b) { if (G.demo) return; if (k === 'aro' || k === 'tramp') Sonido.efecto(k, b, v); else if (k === 'moneda' || k === 'forma' || k === 'grav' || k === 'mini' || k === 'rayo') Sonido.efecto(k, b); else if (k === 'muere') { Sonido.efecto('muere', b); } else if (k === 'fin') Sonido.efecto('fin', b); }
function murio() { const b = G.m.s.n * DT, f = lim(b / G.nv.fin, 0, 1); G.est = 'muerto'; G.t = 0; G.pc = f; Sonido.cae(); G.sonando = false; if (!G.robot) cuenta(f, false); avisa('muere', G, f); }
function gano() { if (G.gp && G.graba.length) G.graba.at(-1)[1] = +(G.m.s.n * DT).toFixed(3); G.est = 'fin'; G.t = 0; if (!G.robot) cuenta(1, true); avisa('gana', G); }
// guarda el intento. Las monedas solo cuentan si se llega al final sin práctica
function cuenta(f, todo) { if (G.def.propio && G.modo === 'prueba') { if (todo) G.superado = true; return; } const r = marca(G.nv.id), pr = G.modo === 'practica', k = pr ? 'p' : 'n'; G.antes = r[k]; G.record = f > r[k] + .0005; if (G.record) r[k] = f; if (!pr) r.int++; if (!todo) { D.golpes = (D.golpes || 0) + 1; if (!pr && f >= .9) D.casi = 1; } r.toq += G.m.s.toques; G.toques += G.m.s.toques; G.monNuevas = []; if (todo && !pr && !G.desde) { G.m.s.monedas.forEach((v, i) => { if (v && !r.mon[i]) { r.mon[i] = 1; G.monNuevas.push(i); } }); G.primera = !r.hecho; if (G.primera) r.en = r.int; r.hecho = true; } guarda(); }

// si el sonido llega tarde (el navegador no dejaba todavía, o lo cortó una llamada), la canción entra por donde toque
function engancha() { if (!G.musica || !Sonido.listo) return; if (!G.C) { if (!G.pide) { const g = G; g.pide = true; Sonido.carga(g.def.cancion).then(c => { g.C = c; }, () => {}); } return; } Sonido.toca(G.C, G.b + (Sonido.retraso / 1000 + .03) * G.nv.bpm / 60, { entra: .3 }); G.sonando = true; }

// ---------- cada cuadro
let visto = false; const ensena = () => { if (!visto) { visto = true; $('c').classList.add('ya'); } }; // el lienzo aparece cuando ya hay algo pintado
const FANT = { usados: [], monedas: [], toques: 0, muerto: 0, fin: 0 };
function cuadro(ms) {
  requestAnimationFrame(cuadro); const dr = Math.max(0, (ms - ms0) / 1000), dt = Math.min(.1, dr); ms0 = ms; if (document.hidden || !G || !P || P.perdido()) return; mando(ms); if (!G || G.est === 'pausa' && !G.pintar) return; G.pintar = false; const { nv, M } = G, seg = 60 / nv.bpm, O = { ven, c1: hex(D.c1), c2: hex(D.c2), cara: D.cara, estela: D.estela, calma: D.aj.calma, monedas: G.demo ? null : D.niveles[nv.id]?.mon, puntos: G.puntos.length ? G.puntos : null };
  if (G.est === 'juega') {
    if (G.sonando && !Sonido.listo) { if (G.demo) { Sonido.para(); G.sonando = false; G.ms = null; } else { G.mudo = (G.mudo || 0) + dt; if (G.mudo > .25) { G.mudo = 0; return void pausa(); } } } else { G.mudo = 0; if (!G.sonando && !G.demo) engancha(); }
    if (G.sonando && Sonido.activo) G.b = Sonido.tiempo(ms); else { if (G.ms === null) G.ms = ms; G.b += Math.min(.1, (ms - G.ms) / 1000) / seg; G.ms = ms; const b = G.b; G.msDe = t => ms - (b - t) * seg * 1000; }
    if (G.b < G.control) { const i = G.hist.length - Math.round((G.control - G.b) * PASOS), h = G.hist[Math.max(0, i)], s = h && G.control > 0 ? { ...FANT, ...h } : { ...G.m.s, vy: 0 }; M.cuadro({ ...O, b: G.b, s, y: s.y }); ensena(); avisa('cuadro', G, M); return vigila(dr); }
    avanza(G.b); const s = G.m.s, f = lim((G.b - s.n * DT) / DT, 0, 1), y = G.yA + (G.yB - G.yA) * f; if (s.muerto) murio(); else if (s.fin) gano(); else if (G.demo && G.b > (G.def.demoFin || nv.fin - 1)) { arranca(G.def.demo || 0); return; }
    M.cuadro({ ...O, b: s.muerto ? s.n * DT : G.b, s, y: s.muerto ? s.y : y });
  } else if (G.est === 'muerto') { G.t += dt; M.cuadro({ ...O, b: G.m.s.n * DT, db: dt / seg * (G.t < .09 ? .15 : .8), s: G.m.s, y: G.m.s.y }); if (G.t > (G.robot ? 1.4 : .78)) { if (G.demo) arranca(G.def.demo || 0); else { G.intento++; reinicia(); } } }
  else if (G.est === 'fin') { G.t += dt; const b = nv.fin + G.t / seg; M.cuadro({ ...O, b: nv.fin + (1 - Math.exp(-G.t * 1.2)) * 2.2, db: dt / seg, s: G.m.s, y: G.m.s.y, oculto: true }); }
  else if (G.est === 'pausa') M.cuadro({ ...O, b: G.b, s: G.m.s, y: G.m.s.y, db: 0 });
  ensena(); avisa('cuadro', G, M); vigila(dr);
}
requestAnimationFrame(cuadro);
// ---------- pausa: al volver se ve un trocito de lo anterior antes de coger el mando
function pausa() { if (!G || G.demo || G.est !== 'juega') return false; G.est = 'pausa'; G.pintar = true; Sonido.para(.05); suelta(); avisa('pausa', G); return true; }
function sigue() { if (!G || G.est !== 'pausa') return; const b = G.m.s.n * DT; if (G.b < G.control || b < .05) { const u = G.puntos.at(-1); G.modo === 'practica' && u ? arranca(u.b, u) : arranca(G.desde || 0); } else arranca(b, { b, m: clona(G.m), hist: G.hist.slice(-180), rot: G.M.rot }); avisa('sigue', G); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!pausa() && G?.demo) Sonido.para(.05); } else { ms0 = performance.now(); if (G?.demo && G.est === 'juega') { G.sonando = false; G.ms = null; } } }); addEventListener('blur', () => { suelta(); });
// ---------- mando de consola
let mb = []; function mando(ms) { const g = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (!g) return; const b = g.buttons.map(q => q.pressed), eje = [g.axes[0] < -.6, g.axes[0] > .6, g.axes[1] < -.6, g.axes[1] > .6], ya = i => b[i] && !mb[i]; if (G && !G.robot && G.est !== 'pausa' && !oye.menu?.()) for (const i of G.modo === 'practica' ? [0, 1, 4, 5, 6, 7, 12] : [0, 1, 2, 3, 4, 5, 6, 7, 12]) { if (b[i] !== !!mb[i]) boton('m' + i, b[i], ms); } const pul = { ok: ya(0), atras: ya(1), pausa: ya(9), x: ya(2), y: ya(3), iz: ya(14) || eje[0] && !mb.eje?.[0], de: ya(15) || eje[1] && !mb.eje?.[1], ar: ya(12) || eje[2] && !mb.eje?.[2], ab: ya(13) || eje[3] && !mb.eje?.[3] }; mb = b; mb.eje = eje; for (const k in pul) if (pul[k]) avisa('mando', k); }

globalThis.Juego = { D, guarda, marca, get G() { return G; }, P, juega, arranca, reinicia, pausa, sigue, punto, quitaPunto, boton, suelta, precarga, busca, oye, mide, para() { turno++; Sonido.para(); G = null; }, calidad(k) { D.aj.calidad = k; nivCal = { alta: 0, media: 1, baja: 2 }[k] ?? 0; muestras = []; suma = base = 0; freno = false; mide(); guarda(); }, get fps() { return fps; }, get nivCal() { return nivCal; }, olvida: id => { for (const k of [...hechos.keys()]) if (k.startsWith(id)) hechos.delete(k); }, VACIO };
})();
