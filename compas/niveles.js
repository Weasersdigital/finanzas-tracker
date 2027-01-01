// Cómo se describe un nivel. Cada archivo de niveles/ llama a Niveles.registra({...}) con:
//   id, nombre, lados, cancion, bpm, fin (tiempos que dura)
//   vel: [[tiempo, casillas por tiempo], ...]  4 es lo normal
//   toques: [b, [b0, b1], ...]  la partitura: cuándo toca (b) o mantiene (b0 a b1) quien lo hace perfecto
//   hace(N): coloca los objetos, SIEMPRE de izquierda a derecha, con las funciones de abajo.
// El aspecto va aparte, en fondos/, con Niveles.viste(id, { paletas, colores, anima, fondo, trama, piso, polvo, adorna(N) }).
// Se coloca en casillas; N.x(b) da la casilla en la que estará el personaje en el tiempo b.
// N.y(b) juega el nivel con la partitura hasta ese tiempo y da la altura (del centro) a la que estará: así las cosas
// se ponen sobre la trayectoria de verdad.
(() => {
const { mete, prepara, crea, paso, DT, PASOS, FORMAS, radio } = Nucleo;
const lista = [], arte = {}, HIT = (s, r) => { const a = .14 * s, h = .275 * s, d = -.225 * s; return [[0, d, a, h], [d, 0, h, a], [0, -d, a, h], [-d, 0, h, a]][r]; }; // caja de daño de un pincho: más estrecha y baja que el dibujo
// un toque suelto dura 0,2 tiempos, unos 90 ms: lo que tarda un dedo
const tramos = toques => (toques || []).map(q => Array.isArray(q) ? q : [q, q + .2]).sort((a, b) => a[0] - b[0]);
function boton(T) { let i = 0; return b => { while (i < T.length && T[i][1] <= b + 1e-9) i++; return i < T.length && T[i][0] <= b + 1e-9; }; }

function compila(def) {
  const nv = { def, id: def.id, nombre: def.nombre, lados: def.lados, cancion: def.cancion, bpm: def.bpm, fin: def.fin, vel: def.vel || [[0, 4]], o: [], ev: [], toques: tramos(def.toques), cam: [], textos: [], arte: def.arte || def.id };
  prepara(nv); const m = crea(nv), pulsa = boton(nv.toques), ys = [.5], est = []; nv.ys = ys; nv.fallo = null;
  const juega = b => { const n = Math.min(Math.round(b * PASOS), Math.ceil(nv.fin * PASOS)); while (m.s.n < n && !m.s.muerto && !m.s.fin) { paso(m, pulsa(m.s.n * DT)); ys.push(m.s.y); for (const e of m.s.ev) est.push([m.s.n * DT, ...e]); m.s.ev.length = 0; } if (m.s.muerto && !nv.fallo) nv.fallo = { b: m.s.n * DT, x: nv.x(m.s.n * DT), y: m.s.y, causa: m.s.causa }; };
  const pon = (t, x, y, w, h, o = {}) => { const q = { t, x, y, w, h, ...o, i: nv.o.length }; nv.o.push(q); mete(nv, q); return q; };
  const cambio = e => { let i = nv.ev.length; while (i > 0 && nv.ev[i - 1].b > e.b) i--; nv.ev.splice(i, 0, e); return e; };
  const N = {
    nv, x: nv.x, v: nv.v, b: nv.b, y: b => { juega(b); return ys[Math.min(ys.length - 1, Math.round(b * PASOS))]; },
    estado: b => { juega(b); return m.s; }, // forma, gravedad, altura del suelo y del techo en ese momento
    // sólidos: (x, y) es la esquina de abajo a la izquierda
    bloque: (x, y, w = 1, h = 1, o) => pon('bloque', x + w / 2, y + h / 2, w, h, o), losa: (x, y, w = 1, o) => pon('bloque', x + w / 2, y + .25, w, .5, { losa: 1, ...o }),
    // pinchos: n seguidos desde la casilla x, apoyados a la altura y. o.r: 0 arriba, 1 derecha, 2 colgando (y = techo), 3 izquierda. o.s: tamaño
    pincho(x, y, n = 1, o = {}) { const s = o.s || 1, r = o.r || 0, L = []; for (let i = 0; i < n; i++) { const c = r === 0 ? [x + s * (i + .5), y + s / 2] : r === 2 ? [x + s * (i + .5), y - s / 2] : r === 1 ? [x + s / 2, y + s * (i + .5)] : [x - s / 2, y + s * (i + .5)]; L.push(pon('pincho', c[0], c[1], s, s, { ...o, s, r, hit: HIT(s, r) })); } return L; },
    sierra: (x, y, s = 1, o) => pon('sierra', x, y, s * 2, s * 2, { s, ...o }), moneda: (x, y, o) => pon('moneda', x, y, 1, 1, o),
    // aros (k): bajo, salto, alto, cohete, azul (gravedad), verde (gravedad y salto), negro (cae de golpe)
    aro: (x, y, k = 'salto', o) => pon('aro', x, y, 1.2, 1.2, { k, ...o }), aroEn(b, k = 'salto', o) { return N.aro(nv.x(b), N.y(b), k, o); },
    // trampolines (k): bajo, salto, alto, cohete, azul. x: casilla en la que se apoya, y: altura del apoyo. o.r = 2: pegado al techo
    tramp: (x, y, k = 'alto', o = {}) => pon('tramp', x + .5, y + (o.r === 2 ? -.15 : .15), 1, .3, { k, r: 0, ...o }),
    // cambios: afectan al cruzar ese tiempo, estés a la altura que estés. banda: [suelo, techo] del tramo, o null para quitarla
    forma(b, v, banda) { const e = { b, k: 'forma', v }; if (banda !== undefined) e.banda = banda; e.y = N.y(b); return cambio(e); },
    grav(b, v = 0, banda) { const e = { b, k: 'grav', v }; if (banda !== undefined) e.banda = banda; e.y = N.y(b); return cambio(e); },
    mini(b, v = 1) { return cambio({ b, k: 'mini', v, y: N.y(b) }); }, banda(b, banda) { return cambio({ b, k: 'banda', banda }); },
    // adornos sin choque. k: 'anillo', 'disco', 'poli' (o.lados), 'marco', 'linea', 'flecha', 'estrella', 'viga'...
    // o: s (tamaño) o w,h; rot (cuartos), gira (vueltas por tiempo), late (cuánto crece con el bombo), capa (-2..2), paral (0 pegado al mundo, 1 fijo a la pantalla), c ('forma','borde','acento','peligro','bloque'), a (opacidad), g (grosor del trazo; 0 = relleno)
    deco: (k, x, y, o = {}) => pon('deco', x, y, o.w || (o.s || 1) * 2, o.h || (o.s || 1) * 2, { k, ...o }),
    texto: (b, y, txt, o) => { nv.textos.push({ b, x: nv.x(b), y, txt, ...o }); },
    // cámara: [tiempo, {zoom, giro (grados), dy, dur}]
    camara: (b, q) => { nv.cam.push({ b, dur: 1, ...q }); },
    // pasillo que envuelve la trayectoria ideal entre dos tiempos. holgura: aire por encima y por debajo. paso: casillas por escalón
    tunel(b0, b1, o = {}) {
      const { holgura = 1.5, paso: p = 1, cuanto = .5, suelo = true, techo = true, dentro = [] } = o, s = N.estado(b0), y0 = o.y0 ?? s.y0, y1 = o.y1 ?? s.y1 ?? 10, X0 = nv.x(b0), X1 = nv.x(b1); juega(b1 + .5); const A = [], R = radio(s);
      for (let x = X0; x < X1 - 1e-6; x += p) { let lo = 1e9, hi = -1e9; for (let q = x - .6; q <= x + p + .6; q += .1) { const y = ys[lim(Math.round(nv.b(Math.max(0, q)) * PASOS), 0, ys.length - 1)]; lo = Math.min(lo, y); hi = Math.max(hi, y); } const h = typeof holgura === 'function' ? holgura(nv.b(x)) : holgura; A.push([x, Math.floor((lo - R - h - y0) / cuanto) * cuanto, Math.floor((y1 - hi - R - h) / cuanto) * cuanto]); }
      for (const [si, k] of [[suelo, 1], [techo, 2]]) if (si) for (let i = 0; i < A.length;) { let j = i; while (j < A.length && A[j][k] === A[i][k]) j++; const h = A[i][k], w = (j - i) * p; if (h > 0) N.bloque(A[i][0], k === 1 ? y0 : y1 - h, w, h, o.o); i = j; }
      return A;
    }
  };
  const lim = (v, a, b) => v < a ? a : v > b ? b : v;
  def.hace(N); juega(nv.fin); const A = arte[nv.arte]; if (A && A.adorna && !def.sinAdorno) A.adorna(N, nv); nv.suceso = est; nv.ideal = m.s; nv.o.forEach(o => { o.b = nv.b(o.x); }); return nv;
}
globalThis.Niveles = { lista, arte, registra: d => { lista.push(d); }, viste: (id, d) => { arte[id] = d; }, compila, tramos, boton, HIT };
})();
