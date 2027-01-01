// La cuadratura del círculo: un cartel a tres tintas (papel, negro y rojo) que se vuelve a componer en cada momento de la canción.
// El cuadrado es el pulso: avanza a golpes. El círculo es la melodía: va y viene con las notas. La caja es la tijera: corta, abre y empuja.
// Se persiguen toda la canción sin encajar y cada cartel recuerda a un nivel anterior; al final coinciden y todo se vuelve luz.
(() => {
const m = { entrada: 0, estrofa: 16, subida: 48, drop: 64, calma: 96, subida2: 128, drop2: 144, final: 176 }; // momentos de la canción: todo lo demás cuelga de aquí. Puede faltar cualquiera de los de después de la entrada
const { PI, sin, cos, abs, acos, atan2, hypot, max, min, floor, sqrt } = Math, TAU = PI * 2;
const M = { ...m, caida: m.subida2 > m.calma && m.subida2 < m.drop2 ? m.subida2 : max((m.calma + m.drop2) / 2, m.drop2 - 16) }; // la segunda subida, que aquí es una caída; si no se dice cuándo empieza, los 16 tiempos de antes del segundo drop, o media calma si es corta
const TODOS = ['entrada', 'estrofa', 'subida', 'drop', 'calma', 'caida', 'drop2', 'final'], orden = TODOS.filter(k => M[k] >= 0), hay = L => L.filter(q => q[0] >= 0);
const tercios = (a, z) => [1, 2].map(k => Math.round((z - a) * k / 3) || 0), SUBE = tercios(M.subida, M.drop), BAJA = tercios(M.caida, M.drop2); // las dos subidas doblan la velocidad a un tercio y a dos tercios, siempre sobre el golpe
const fase = (t, v, S) => t * v - (v > 1 ? S[0] : 0) - (v > 2 ? S[1] * 2 : 0), faseGL = S => `((tiempo - desde) * u - step(1.5, u) * ${S[0]}. - step(3., u) * ${S[1] * 2}.)`; // pasos dados en t tiempos, con v pasos por tiempo: al doblar sigue por donde iba

// ---------- tintas. Lo que se pisa va siempre en la tinta contraria al campo; los peligros, en la que más corta con él, con el filo en la tercera. Lo que es solo dibujo va en rojo o a media tinta, para que nada se tome por un bloque o un pincho
const sobreClaro = { luz: '#fffaf0', bloque: '#2a231d', bloque2: '#15110e', borde: '#15110e', piso: '#15110e', piso2: '#2b241e', linea: '#15110e', peligro: '#0d0a08', peligro2: '#d8291a', acento: '#d8291a' };
const sobreOscuro = { luz: '#fff4e4', bloque: '#f1e8d8', bloque2: '#e4d8c4', borde: '#120f0d', piso: '#f1e8d8', piso2: '#e2d6c0', linea: '#120f0d', peligro: '#d8291a', peligro2: '#dcd2c2', acento: '#d8291a' };
const nieve = { ...sobreClaro, luz: '#ffffff', piso: '#f0e5d0', piso2: '#e6dac2' };
const paletas = {
  papel: { cielo: '#f8eedb', cielo2: '#eadfca', forma: '#d4c8b1', forma2: '#6b5d4b', ...sobreClaro },
  bandera: { cielo: '#f8eeda', cielo2: '#d8291a', forma: '#cfc0a5', forma2: '#15110e', ...sobreClaro },
  tinta: { cielo: '#120f0d', cielo2: '#221c18', forma: '#3a302a', forma2: '#c9b899', ...sobreOscuro },
  brasa: { cielo: '#120f0d', cielo2: '#2a1512', forma: '#6b1a10', forma2: '#c9b899', ...sobreOscuro }, // la tinta al final de la subida
  silencio: { cielo: '#120f0d', cielo2: '#120f0d', forma: '#120f0d', forma2: '#c9b899', ...sobreOscuro }, // y en el hueco de antes del drop
  roja: { cielo: '#d8291a', cielo2: '#b01c10', forma: '#120f0d', forma2: '#7d120a', ...sobreOscuro, peligro: '#120f0d', acento: '#120f0d' },
  blanca: { cielo: '#fff6e4', cielo2: '#f0e5d0', forma: '#e6dac2', forma2: '#8f806a', ...nieve },
  sombra: { cielo: '#f1e2c6', cielo2: '#d6c19c', forma: '#b39a72', forma2: '#6f5f49', ...nieve, piso: '#e3d3b4', piso2: '#d5c29f' }, // se hace tarde
  vacio: { cielo: '#fff6e4', cielo2: '#fff6e4', forma: '#fff6e4', forma2: '#6f5f49', ...nieve }, // el hueco de antes del segundo drop
  noche: { cielo: '#120f0e', cielo2: '#d8291a', forma: '#241d19', forma2: '#8e150b', ...sobreOscuro },
  luz: { cielo: '#fff4de', cielo2: '#f3dfbb', forma: '#e3c596', forma2: '#8e150b', ...sobreClaro, luz: '#ffffff' }
};

// ---------- piezas pequeñas y líneas finas, que se dibujan a toda resolución. Aquí (x, y) son medidas del cartel, las mismas que en «fondo»: 1 = el alto de la pantalla, o menos dentro de un pasillo
const lim = (v, a, b) => v < a ? a : v > b ? b : v, mez = (a, b, k) => a + (b - a) * k, suave = (a, b, x) => { x = lim((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
let G, an, v, fx, fy, ox, oy, esc, ras, pas, tenue, seguido; // el cuadro actual: ancho del cartel, 0 si es apaisado y 1 si es alto (un móvil de pie), foco, casilla de su esquina, casillas que mide una unidad, altura del suelo, 1 si hay techo (en los pasillos el cartel queda en medio del camino y baja la voz), cuánto tapan entonces las piezas, y si se ha pedido que nada vaya a golpes
const lejos = y => suave(ras + .06, ras + .2, y); // las piezas se borran cerca del suelo: por ahí va el juego
const salta = t => { const f = min((t - floor(t)) / .4, 1); return seguido ? t * .3 : floor(t) + 1 - (1 - f) ** 3 * cos(f * 2); }; // estas dos, como en GLSL
const cae = t => seguido ? t : floor(t) + (max(t - floor(t) - .4, 0) / .6) ** 2.6;
const X = x => ox + x * esc, Y = y => oy + y * esc;
const pieza = (tipo, x, y, r, giro, c, a) => G.fig(tipo, X(x), Y(y), r * esc, r * esc, giro, 0, 0, c, a * tenue, G.BL, 0, 0, 0, 0, 0);
const raya = (tipo, x0, y0, x1, y1, g, c, a) => { const dx = (x1 - x0) * esc, dy = (y1 - y0) * esc; G.fig(tipo, X((x0 + x1) / 2), Y((y0 + y1) / 2), hypot(dx, dy) / 2 + (tipo === G.T.tramo ? g : g * .3) * esc, g * esc, atan2(dy, dx), 0, 0, c, a * tenue, G.BL, 0, 0, 0, 0, 0); };

// entrada: cuatro tumbos ladera arriba, cuatro tiempos empujando, y al octavo resbala. El círculo, en la punta, da un salto con cada nota, más alto cuanto más aguda
function sisifo(t, { T, mus, p }) {
  const ax = an * mez(.68, .6, v), ay = mez(.72, .8, v), ex = .819, ey = .574, a = mez(.064, .042, v), R = mez(.108, .068, v), u = t - floor(t / 8) * 8, w = min(cae(u), 4), f = (w - floor(w)) * PI / 2, y = suave(7, 8, u), q = sqrt(mus.pulso);
  const l = a * (2 * floor(w) - 8 * y * y - 8.4 - cos(f) + sin(f)) - .1, n = a * (sin(f) + cos(f)); // por la ladera y hacia fuera de ella
  const y1 = ay + ey * l + ex * n; raya(T.tramo, ax, ay, ax + ex, ay + ey, .0014, p.forma2, .8); pieza(T.caja, ax + ex * l - ey * n, y1, a, .611 - f, G.mezcla(p.forma, p.forma2, suave(ras + .16, ras + .36, y1)), 1);
  pieza(T.disco, ax + .012, ay + R * .98 + (.02 + .06 * mus.nota) * 4 * q * (1 - q), R * (1 + .05 * mus.pulso), 0, p.acento, 1);
}
// subida: el cuadrado quiere ser rueda. Las correas le rozan las esquinas y mueven la rueda por el eje, lejos del suelo; por la de arriba corre la melodía
function correas(t, lleva, { T, mus, p }) { // lleva: tiempos desde que empezó la subida
  const marcha = seguido || lleva < SUBE[0] ? 1 : lleva < SUBE[1] ? 2 : 4, R = .34 / 3 * mez(1, .52, v), cx = an * .14, cy = mez(.84, .9, v), a = mez(.08, .05, v), g = -salta(fase(t, marcha, SUBE)) * PI / 4;
  let w0 = 0;
  for (let z = 1; z > -2; z -= 2) {
    let x0 = 0, y0 = 0, x1 = 0, y1 = 0, w1 = 0, mej = -9;
    for (let j = 0; j < 4; j++) { const q = g + PI / 4 + j * PI / 2, x = cx + cos(q) * a * 1.414, y = cy + sin(q) * a * 1.414, w = atan2(y - fy, x - fx) - z * acos(R / hypot(x - fx, y - fy)), ex = cos(w), ey = sin(w), s = (x - cx) * ex + (y - cy) * ey; if (s > mej) { mej = s; x0 = x; y0 = y; x1 = fx + ex * R; y1 = fy + ey * R; w1 = w; } }
    raya(T.tramo, x0, y0, x1, y1, .003, p.forma2, 1); if (z > 0) w0 = w1; else G.fig(T.arco, X(fx), Y(fy), (R + .003) * esc, (R + .003) * esc, (w0 + w1) / 2 + PI / 2, PI - (w1 - w0) / 2, .003 * esc, p.forma2, tenue, G.BL, 0, 0, 0, 0, 0);
    if (z > 0) { const k = .12 + .76 * mus.nota; pieza(T.disco, mez(x0, x1, k), mez(y0, y1, k), .017 * (1 + .35 * mus.pulso), 0, p.acento, 1); }
  }
  pieza(T.caja, cx, cy, a, g, p.forma2, 1); pieza(T.caja, cx, cy, a * .45, g, p.cielo, 1);
}
// calma: la melodía dibuja su órbita en rojo y el cuadrado la sigue desde lejos, un paso por tiempo
const N = 96, px = new Float32Array(N), py = new Float32Array(N); let n = 0, i = 0, b0 = -9, r = 0, vr = 0; // por dónde ha pasado (desde el centro de la órbita), y el muelle que suaviza los saltos de nota
function orbita(b, { T, mus, p }) {
  const rojo = pas > 0 ? G.mezcla(p.acento, p.cielo2, .5 * pas) : p.acento, e = mez(1, .6, v), g = -b * TAU / 8, meta = .18 + .2 * mus.nota, db = lim(b - b0, 0, .12), R = mez(.02, .015, v); if (b < b0 - .5 || b > b0 + 1) { n = 0; r = meta; vr = 0; } b0 = b;
  vr += ((meta - r) * 16 - 8 * vr) * db; r += vr * db; const x = cos(g) * r, y = sin(g) * r * (sin(g) < 0 ? .6 : 1); if (!n || hypot(x - px[i], y - py[i]) > .018) { i = (i + 1) % N; px[i] = x; py[i] = y; n = min(n + 1, N); }
  for (let j = 0; j < 16; j++) { const q = j * TAU / 16, a = (j % 4 ? .585 : .565) * e, y2 = fy + sin(q) * .6 * e; raya(T.tramo, fx + cos(q) * a, fy + sin(q) * a, fx + cos(q) * .6 * e, y2, .0012, p.forma2, .9 * lejos(y2)); }
  let x1 = x, y1 = y; for (let j = 0; j < n; j++) { const q = (i - j + N) % N, s = j ? (q + 1) % N : q, w = j < n - 1 ? (q + N - 1) % N : q, x2 = (px[s] + 2 * px[q] + px[w]) / 4, y2 = (py[s] + 2 * py[q] + py[w]) / 4; raya(T.cinta, fx + x2 * e, fy + y2 * e, fx + x1 * e, fy + y1 * e, .0042 * (1 - j / N), rojo, 1); x1 = x2; y1 = y2; } // cada punto, promediado con sus vecinos: sin codos
  pieza(T.disco, fx + x * e, fy + y * e, R * (1 + .25 * mus.pulso), 0, rojo, 1); const q = -(salta(b) - 8.5) * TAU / 16, y2 = fy + sin(q) * .6 * e; pieza(T.caja, fx + cos(q) * .6 * e, y2, R * 1.1, q, p.forma2, lejos(y2));
}
// caída: la órbita se rompe. El círculo cae en espiral hacia el centro, cada tercio el doble de deprisa, y el cuadrado lo persigue a saltos
const vuelta = (u, n) => (u < 1 / 3 ? u * 3 : u < 2 / 3 ? 1 + (u - 1 / 3) * 6 : 3 + (u - 2 / 3) * 12) / 7 * n * TAU;
function persigue(t, dura, { T, mus, p }) { // t: tiempos desde que empezó; dura: los que tarda en llegar
  const e = mez(1, .6, v), K = mez(1, .7, v), m = max(Math.round(dura / 5), 1), u = lim(t / dura, 0, 1), w = seguido ? u : lim(salta(t) / dura, 0, 1);
  const r0 = mez(.33 * e, .032 * K, u ** .8), r1 = mez(.33 * e, .032 * K, w ** .8), a0 = -vuelta(u, m), a1 = PI - vuelta(w, m), y0 = fy + sin(a0) * r0 * (sin(a0) < 0 ? .55 : 1), y1 = fy + sin(a1) * r1 * (sin(a1) < 0 ? .55 : 1);
  pieza(T.caja, fx + cos(a1) * r1, y1, mez(.025, .0195, u) * K, a1 * (1 - w), p.forma2, lejos(y1)); pieza(T.disco, fx + cos(a0) * r0, y0, mez(.028, .022, u) * K * (1 + .15 * mus.pulso), 0, p.acento, lejos(y0));
}

Niveles.viste('n6', {
  momentos: m, paletas,
  colores: hay([[0, 'papel'], [m.estrofa, 'bandera', 0], [m.subida, 'tinta', 0], [m.subida, 'brasa', m.drop - m.subida], [m.drop - 1, 'silencio', .15], [m.drop, 'roja', 0], [m.calma, 'blanca', 0], [M.caida, 'sombra', m.drop2 - 1 - M.caida], [m.drop2 - 1, 'vacio', .15], [m.drop2, 'noche', 0], [m.final, 'luz', 0]]),
  anima: {
    cartel: orden.map(k => [M[k], TODOS.indexOf(k)]),                                             // qué composición se ve
    desde: orden.map(k => [M[k], M[k]]),                                                          // en qué tiempo empezó
    parte: orden.flatMap((k, i) => [[M[k], 0], [M[k], 1, (M[orden[i + 1]] ?? M[k] + 8) - M[k]]]), // cuánto lleva, de 0 a 1
    marcha: hay([[0, 1], [M.subida + SUBE[0], 2], [M.subida + SUBE[1], 4], [M.drop, 1], [M.caida + BAJA[0], 2], [M.caida + BAJA[1], 4], [M.drop2, 1]]), // pasos por tiempo de las dos subidas
    hueco: hay([[0, 0], [m.drop - 1, 1, .15], [m.drop, 0], [m.drop2 - 1, 1, .15], [m.drop2, 0]]), // el silencio de antes de cada drop
    abre: hay([[0, 1], [m.drop, 0], [m.drop, 1, .4], [m.drop2, 0], [m.drop2, 1, .8]]),            // y el estallido de su primer golpe
    une: hay([[0, 0], [m.final - 2, 1, 2], [m.final, 2, .5], ...Array.from({ length: 64 }, (_, i) => [m.final + 1 + i, 3 + i])]) // de 0 a 1 la luz se acerca; de 1 a 2 se lo traga todo; y desde ahí, uno más por cada tiempo del final
  },
  polvo: { n: 0 }, espejo: 0, vineta: .12, resp: .5, portada: 0,

  adorna(N, nv) {
    const peligros = nv.o.filter(o => o.t === 'pincho' || o.t === 'sierra'), bloques = nv.o.filter(o => o.t === 'bloque' && !o.mv);
    // las islas llevan debajo media luna, si no hay nada que se clave en ella
    for (const o of bloques) if (o.h <= 1 && o.w >= 3 && o.y - o.h / 2 > N.tramo(nv.b(o.x))[0] + .9) { const R = o.w * .36, y = o.y - o.h / 2; if (!peligros.some(z => abs(z.x - o.x) < R + z.s && z.y < y && z.y > y - R - z.s)) N.deco('media', o.x, y - R / 2, { w: R * 2, h: R, rot: 2, c: 'forma', a: .7, capa: -1, sal2: 1, an: o.an, sal: o.sal }); }
    // cada peligro va recortado sobre un margen del color del campo: su filo nunca toca otra forma del cartel. Si está delante de un bloque, el margen también
    for (const o of peligros) {
      const q = { c: 'cielo', sal2: 1, capa: bloques.some(z => abs(z.x - o.x) < z.w / 2 && abs(z.y - o.y) < z.h / 2) ? 0 : -1, mv: o.mv, an: o.an, sal: o.sal };
      if (o.t === 'sierra') N.deco('disco', o.x, o.y, { s: o.s + .17, ...q }); else { const d = .17 * o.s, [dx, dy] = [[0, d], [d, 0], [0, -d], [-d, 0]][o.r]; N.deco('tri', o.x + dx, o.y + dy, { w: o.s * 1.36, h: o.s * 1.36, rot: -o.r, p0: .08, ...q }); }
    }
  },

  fondo: `
float tin(float d){ return clamp(.5 - d / px, 0., 1.); } // 1 dentro de la figura, 0 fuera
vec2 tin(vec2 d){ return clamp(.5 - d / px, 0., 1.); }
float cae(float t){ float f = fract(t); return floor(t) + mix(pow(max(f - .4, 0.) / .6, 2.6), f, calma); } // coge carrera y cae justo sobre el golpe
float golpe(float t, float c, float d){ t /= c; float f = min(fract(t) * c / d, 1.); return mix(floor(t) + 1. - pow(1. - f, 3.) * cos(f * 2.), t * .3, calma); } // un paso cada «c» tiempos: sale disparado con el golpe y llega en «d». Con «menos destellos» va seguido y despacio
#define salta(t) golpe(t, 1., .4)
float lineal(float y){ return clamp(.5 - sin(asin(1. - 2. * clamp(y, 0., 1.)) / 3.), 0., 1.); } // deshace la suavidad de «parte». Recortado: en algunas tarjetas se pasa de 1 por unas milésimas, y pow() de un negativo no es un número
float cuadrada(vec2 q){ return max(abs(q.x), abs(q.y)) / .8862; } // distancia al centro en un cuadrado con el área del círculo de ese radio
float mixta(vec2 q){ q *= q; return sqrt(sqrt(dot(q, q))) / .9204; } // y en la figura que está a medio camino entre los dos
float ras, pas; // altura del suelo en el cartel, y 1 si hay techo: en los pasillos el cartel queda en medio del camino y baja la voz
float lejos(float a, float b, float y){ return smoothstep(ras + a, ras + b, y); } // por abajo, cerca del suelo, también
vec2 foco(float an, float v){ return vec2(an * mix(.62, .5, v), mix(.6, .64, v)); } // v: 0 si el cartel es apaisado, 1 si es alto (un móvil de pie)

// 0 · entrada, triángulos: la montaña de Sísifo. El círculo hace equilibrio en la punta y el cuadrado sube a tumbos (los dibuja «detras»)
vec3 triangulos(vec2 p, float an, float v){
  vec3 c = cielo; vec2 A = vec2(an * mix(.68, .6, v), mix(.72, .8, v)), e = vec2(.819, .574), n = vec2(-e.y, e.x), b = vec2(.906, .423), q = p - A;
  vec2 B = p - vec2(an * .2 - cam.x * .0006, 1.12); c = mix(c, cielo2, tin(max(dot(B, vec2(-.9, .436)), dot(B, vec2(.574, .819))))); // detrás, una que se sale de la hoja
  vec2 D = p - vec2(an * 1.08 - cam.x * .0012, .58); c = mix(c, mix(cielo2, forma, .45), tin(max(dot(D, n), dot(D, b)))); // y otra que asoma
  // la grande: una cara en luz y la otra grabada con líneas que engordan hacia la arista y se oscurecen hacia la punta, sin llegar al negro, que es de los pinchos; deja sombra en las de detrás
  float w = dot(q, vec2(.94, .342)) / .046, k = clamp(1. + (floor(w) + .5) * .07, 0., .94), l = max(dot(q, n), dot(q, b));
  vec3 t = mix(mix(cielo2, forma, .4), mix(forma, forma2, smoothstep(ras + .1, A.y - .08, p.y)), tin((abs(fract(w) - .5) - .5 * k) * .046));
  c *= .88 + .12 * smoothstep(-.02, .05, l); c = mix(c, mix(t, mix(cielo, cielo2, .55), tin(-w * .046)), tin(l));
  // franjas en la esquina: el bombo las empuja
  q = (p - vec2(0., mix(.6, .8, v))) / mix(1., .62, v); float x = dot(q, e) - .03 * bombo, z = dot(q, n), g = mix(1., .62, v); c = mix(c, acento, tin(max(abs(z - .158) - .018, x - .33) * g));
  return mix(c, peligro, max(tin(max(abs(z - .07) - .05, x - .46) * g), tin(max(abs(z - .2) - .006, x - .6) * g)));
}
// 1 · estrofa, bisectriz: el papel se dobla por una recta que da un cuarto de vuelta en cada compás; todo lo que la cruza cambia de tinta, y la caja corre una mitad sobre la otra
vec3 bisectriz(vec2 p, float an, float v){
  float T = tiempo - desde, e = mix(1., .62, v); vec2 q = rota(.72 + PI * .5 * golpe(T, 4., .8)) * (p - vec2(an * .5, mix(.64, .7, v))) / e; float l = tin(-q.y * e), y = q.y * e, z = l * 2. - 1.; q.x += .035 * caja * z;
  z *= 1. - 2. * tin((length(q - vec2(.15 + .2 * nota, 0.)) - .16 - .008 * pulso) * e); // el círculo va y viene con la melodía
  vec2 r = abs(q - vec2(-.42 + .07 * abs(mod(cae(T), 8.) - 4.), 0.)); z *= 1. - 2. * tin((max(r.x, r.y) - .14) * e); // el cuadrado, un paso por tiempo
  z *= 1. - 2. * tin(min(abs(length(q - vec2(0., .3)) - .5), abs(length(q + vec2(0., .3)) - .5)) * e - .0013); // dos vueltas de compás: la recta pasa por donde se cortan
  return mix(cielo2, cielo, z * .5 + .5) * (1. - (.16 + .14 * caja) * l * exp(-max(y, 0.) * 16.)); // el doblez hace sombra
}
// 2 · subida, tangentes: una rueda de medios anillos que se encienden de dentro afuera; las vueltas se doblan y la caja los ensancha. En el hueco no queda nada
vec3 tangentes(vec2 p, float an, float v){
  float R = .34 * mix(1., .52, v), w = R / 6., u = mix(marcha, 1., calma); vec2 q = p - foco(an, v); float ro = length(q), i = floor(ro / w), d = 1.;
  if (i < 5.5) { float g = i * 1.57 + (mod(i, 2.) * 2. - 1.) * salta(${faseGL(SUBE)}) * .785; d = max(i < .5 ? ro - w * .83 : abs((fract(ro / w) - .5) * w) - w * (.33 + .1 * caja), -dot(q, vec2(cos(g), sin(g)))); }
  return mix(mix(mix(cielo, cielo2, tin(ro - R)), mix(forma, acento, step(i, lineal(parte) * 7. - 1.) * lejos(.02, .2, p.y)), tin(d)), cielo, hueco);
}
// 3 · drop, los dos a la vez: media figura es círculo y resbala con la melodía; la otra media es cuadrado y se corre a golpes. Las bandas salen de ella, y a mitad del drop el doble de deprisa
vec3 mitades(vec2 p, float an, float v, float ancho){ // ancho: cuánto la abre la caja; en los pasillos la figura queda en medio del camino, así que la mitad, y nada si son estrechos
  float T = tiempo - desde, ab = .0155 * caja * ancho, R = .215 + .012 * bombo, x = pow(1. - lineal(abre), 3.), e = mix(1., .6, v) * (1.02 - x), k = .26 * (1. + .3 * step(8., mod(T, 16.))); // estalla desde un punto, con las bandas claras aún finas, y cada ocho tiempos las bandas engordan o adelgazan
  mat2 g = rota(PI * (.25 + .5 * golpe(T, 4., .8))); vec2 q = g * (p - foco(an, v)) / e, a = vec2(.12 * (nota - .5), ab), b = vec2(-.035 * sin(PI * .5 * salta(T)), -ab), q2 = q - g * vec2(.02, -.034) / e;
  #define figura(q) min(max(length(q - a) - R, -q.y - s), max(cuadrada(q - b) - R, q.y - s))
  float s = .5 * px / e, t = tin(-q.y * e); vec2 r = vec2(cuadrada(q - b), length(q - a)), d = tin((abs(fract((r - .22) / k - .5 * salta(T * (1. + step(.5, parte)))) - .5) - .25 - .16 * x - .07 * caja) * k * e); vec3 c = mix(cielo, cielo2, mix(.5 + .32 * x, mix(d.x, d.y, t), clamp(.07 * e / px - 1., 0., 1.))); // mientras las bandas no caben en un píxel, su tono medio
  vec2 t2 = tin((abs(fract((.215 - r) / .072 + .5 * salta(T)) - .5) - .25) * .072 * e);
  d = tin(abs(r - .24 - .2 * (1. - caja)) * e - .004 * caja); c = mix(c, luz, mix(d.x, d.y, t) * smoothstep(.1, .6, caja) * (1. - calma) * ancho * lejos(.02, .16, p.y)); // con la caja suelta un aro con su silueta
  c *= .6 + .4 * smoothstep(-.03, .06, figura(q2)); c = mix(c, mix(forma, forma2, .15 + .35 * pas) + .016 * mix(t2.x, t2.y, t), tin(figura(q) * e)); // la cartulina negra, con su sombra; dentro siguen las bandas, negro sobre negro
  return mix(c, luz * 1.3, tin(max(abs(q.y) - ab, abs(q.x) - .25) * e) * smoothstep(0., .1, caja) * ancho); // y se abre la raja
}
// 4 · calma, órbitas: discos de papel blanco, uno encima de otro; el último llega despacio y se centra. El dúo, diminuto, da vueltas lejos (lo dibuja «detras»)
vec3 orbitas(vec2 p, float an, float v){
  float e = mix(1., .6, v); vec2 q = (p - foco(an, v)) / e, o = vec2(.014, -.022), w = q - vec2(.3, .16) * (1. - lineal(parte)); vec3 c = cielo;
  for (float i = 0.; i < 4.; i++) { float r = .5 - i * .1; c *= 1. - .13 * (1. - smoothstep(-.02, .035, length(q - o) - r)); c = mix(c, mix(cielo, cielo2, .5 * mod(i, 2.)), tin((length(q) - r) * e)); }
  c *= 1. - .16 * (1. - smoothstep(-.02, .04, length(w - o * 1.4) - .15)); c = mix(c, forma, tin((length(w) - .15) * e));
  return mix(c, forma2, tin(abs(length(q) - .6) * e - .0012) * .6);
}
// 5 · caída, el embudo: los discos de la calma se descentran y se abren uno dentro de otro sin fin, girando; cada tercio, el doble de deprisa y con más sombra
vec3 embudo(vec2 p, float an, float v){
  float e = mix(1., .6, v), u = mix(marcha, 1., calma), z = .5 * salta(${faseGL(BAJA)}), k = lineal(parte), J = floor(z), r = 2.6 * pow(.72, J - z); vec2 q = (p - foco(an, v)) / e, o = vec2(.05, -.08), D = vec2(cos(J * .55), sin(J * .55)); mat2 g = rota(-.55); vec3 c = cielo;
  for (int i = 0; i < 12; i++) { vec2 w = q - .45 * r * D; c *= 1. - mix(.16, .34, k) * (1. - smoothstep(-.03, .09, length(w / r - o) - 1.)); c = mix(c, mix(cielo, cielo2, mod(J, 2.)), tin((length(w) - r) * e)); J++; r *= .72; D = g * D; }
  return mix(c, cielo, hueco);
}
// 6 · segundo drop, fractal: cuadrado dentro de círculo dentro de cuadrado, sin fin. Con cada tiempo se cae un piso y las piezas giran a la contra; por debajo, todo el pozo se retuerce despacio
vec3 pozo(vec2 p, float an, float v, vec3 N, vec3 R1, vec3 R2){
  float T = tiempo - desde, cr = caja * (1. - calma); vec2 q = p - foco(an, v), t = vec2(.819, .574); float la = dot(q, vec2(-t.y, t.x)); q += t * .022 * cr * sign(la); // la caja da un tajo y las dos mitades se corren
  float ro = max(length(q), 1e-4), z = salta(T) - 3. * pow(1. - lineal(abre), 3.), i = floor(z - log(ro) / .34657), R = exp(.34657 * (z - i)), L = R * .7071, par = mod(i, 2.), k = mod(i, 4.); // i: en qué piso cae el punto; R: radio de su círculo; L: medio lado del cuadrado que lleva dentro
  mat2 g = rota(PI * .25 * salta((T + par) * .5) * (par * 2. - 1.) + .3 * sin(TAU * T / 16.) * (i - z)); vec2 r = abs(g * q), o = vec2(.05, -.08) * R, h = abs(g * (q - o)); float den = tin(max(r.x, r.y) - L);
  vec3 c = mix(k < 1.5 ? N : R2, k < 1.5 ? R1 : N, den); c *= 1. - .42 * smoothstep(-.03, .07, mix(length(q - o) - R, max(h.x, h.y) - L, den) / R); // cada cartulina deja sombra en la siguiente
  c = mix(c, mod(i + 1., 4.) < 1.5 ? N : R2, tin(ro - L)); c = mix(mod(i - 1., 4.) < 1.5 ? R1 : N, c, tin(ro - R)); // los bordes con los pisos de al lado
  c *= mix(1., .42, smoothstep(.2, .95, ro / mix(1., .6, v))) * mix(.5, 1., lejos(0., .26, p.y)); // lejos de la luz y cerca del suelo, el pozo se apaga: por ahí va el juego
  float w = .006 * cr * max(1. - ro * 2.4, 0.); return mix(c, luz, tin(abs(la) - max(w, .6 * px)) * smoothstep(0., .0012, w)); // filo de luz: donde mediría menos de un píxel pierde fuerza, no grosor
}
// 7 · final: el cuadrado y el círculo, uno encima del otro. Donde coinciden es luz y lo que sobra hace sombra; cada tiempo sobra menos. A mitad del final encajan,
// la corona se queda con las dos tintas y de la luz salen, uno a uno, los niveles de antes: ocho lados, seis, cinco, cuatro y tres, cada uno girando dentro del siguiente
const float LADOS[5] = float[5](3., 4., 5., 6., 8.), HUECO[5] = float[5](2.1848, 1.5449, 1.2499, 1.0824, 1.);
vec3 cuadratura(vec2 p, float an, float v){
  float e = mix(1., .6, v), t = max(une - 2., 0.) + fract(tiempo), dura = max(floor(tiempo * (1. / max(avance, .01) - 1.) + t + .37), 2.), h = dura < 16. ? max(2. * floor(dura * .25 + .5), 2.) : 8. * floor(dura / 16. + .5), ya = avance < 1. ? t - h : 99., S = salta(t), n = floor(t) - pow(1. - min(fract(t) / .4, 1.), 3.); // t: tiempos de final; dura: los que tiene en este nivel; h: cuándo encajan, a mitad y al empezar una frase (o, si es corto, en un tiempo par, para que el giro case); ya: cuánto hace de eso
  float u = ya > 1. ? 1. : .7 * clamp(n / max(h - 1., 1.), 0., 1.) + .3 * clamp(n - h + 1., 0., 1.), paso = clamp(min(dura / 16., (dura - h - .5) * .25), .05, 2.); if (paso > 1.) paso = floor(paso + .3);
  float R = mix(.25, .2, smoothstep(0., 4. * paso + .5, ya)) * (1. + .03 * bombo), G = mix(.03, .022, u), sol = avance < 1. ? smoothstep(h + 4. * paso + .5, max(dura, h + 4. * paso + 1.), t) : 1.; vec2 q = (p - foco(an, v)) / e, w = rota(PI * .25 * S * (calma > .5 ? 0. : ya < 0. ? 2. : 1.)) * q;
  float ro = length(q), cu = cuadrada(w), x = mixta(w), a = mix(ro, x, u) - R, b = mix(cu, x, u) - R, esq = tin((cu - ro) * 1.9 * e), A = atan(q.x, q.y + step(ro, 0.));
  vec3 c = mix(mix(cielo2, forma, .7 * tin(sin(A * 12. + .1 * tiempo) * ro * e / 12.)), mix(mix(cielo, acento, .1), forma, esq), 1. - u);
  vec3 halo = mix(-vec3(.18, .23, .3), vec3(.17, -.1, -.44), sol); // al final, también las sombras se vuelven luz
  float PASO[5] = float[5](0., golpe(t, 4., .5), golpe(t, 2., .5), -S, S); // el triángulo no se mueve; el cuadrado da un paso por compás; el pentágono, dos; los demás, uno por tiempo
  for (int i = 0; i < 5; i++) { float k = clamp((ya - float(4 - i) * paso) / .5, 0., 1.); if (k <= 0.) continue; k = 1. - pow(1. - k, 3.) * cos(k * 2.);
    float N = TAU / LADOS[i], r = R * 1.12 * mix(1., HUECO[i], k), d = ro * cos(mod(A + PASO[i] * N, N) - N * .5) - r;
    c *= 1. + halo * (1. - smoothstep(-.03, .05, d)); c = mix(c, mix(cielo, luz, float(i) * .25), tin(d * e)); if (i == 0) c = mix(c, acento, tin(abs(d + .008) * e - .004) * smoothstep(.04, .3, p.y - max(ras, .12))); }
  c += luz * mix(.3, .05 + .09 * sol, smoothstep(0., 1., ya)) * exp(-max(x - R, 0.) * 9.);
  c = mix(c, mix(acento, peligro, esq), tin(min(a, b) * e)); return mix(c, luz * 1.35, tin((max(a, b) + G) * e));
}
vec3 fondo(vec2 p, float suelo, float an){
  vec2 m = vec2(an, 1.) * .5, q = floor(p / px); p = rota(giro) * (p - m) + m; // el cartel gira con la cámara
  float pie = max(suelo, 0.), z = clamp((techo - pie) / .84, .2, 1.); an /= z; // y se compone en el hueco que dejan el suelo y el techo: en los pasillos se encoge hasta caber
  float v = 1. - smoothstep(.75, 1.25, an), e = mix(1., .6, v); vec2 f = foco(an, v); float y = min(f.y, (pie + techo) * .5); p = vec2(p.x, f.y * z + p.y - y) / z; px /= z; int k = int(cartel + .5); vec3 c; pas = 1. - smoothstep(1.02, 1.18, techo); ras = f.y + (suelo - y) / z;
  if (k == 0) c = triangulos(p, an, v);
  else if (k == 1) c = bisectriz(p, an, v);
  else if (k == 2) c = tangentes(p, an, v);
  else if (k == 3) c = mitades(p, an, v, smoothstep(.5, .8, z) * (1. - .5 * pas));
  else if (k == 4) c = orbitas(p, an, v);
  else if (k == 5) c = embudo(p, an, v);
  else if (k == 6) { c = pozo(p, an, v, cielo, cielo2, forma2); float r = length(p - f) - (.03 + .05 * lineal(parte)) * (1. + .25 * pulso) * e - .22 * une * une; c = mix(c + luz * .5 * exp(-max(r, 0.) * 22.), luz * 1.9, tin(r)); } // la luz del fondo late con las notas y se acerca
  else { c = cuadratura(p, an, v); if (une < 2.) { float r = mixta(p - f) - .3 - 1.4 * (une - 1.); c = mix(pozo(p, an, v, peligro, acento, forma2) + luz * .5 * exp(-max(r, 0.) * 12.), c, tin(r)); } } // y se traga el pozo
  c = mix(c, k == 2 ? cielo2 : cielo, pas * (k == 0 || k == 7 ? .4 : k == 2 ? .5 : k == 6 ? .35 : 0.)); float g = azar(azar2(q) * 9. + dot(q, vec2(.7548777, .5698403))); return c * (1. + (ruido(p * 5.) - .5) * .03) + (g - .5) * .022 + step(.994, g) * (.45 - c) * .25; // tinta desigual, grano del papel y alguna mota
}`,

  // los bloques: un cuarto de círculo en cada casilla; con cada tiempo gira una de cada ocho
  trama: `
vec3 trama(vec2 p, float v){ vec2 i = floor(p), f = fract(p) - .5; float u = (tiempo + floor(azar2(i + 9.) * 8.)) / 8., g = floor(azar2(i) * 4.) + floor(u) + smoothstep(0., .04, fract(u)); return mix(bloque2, bloque, clamp(.5 - (length(rota(g * PI * .5) * f + .5) - .8) / px, 0., 1.)); }`,
  // el suelo: filas de medios círculos al tresbolillo; en la primera, uno de cada dos lleva la tinta de acento, salvo en la estrofa y en la calma.
  // se repite cada 19,56 casillas, lo que mide de ancho una pantalla de 16:9: así, al correr, siempre se ve la misma cantidad de tinta y la luz media no oscila
  piso: `
vec3 losas(vec2 p, float h){ vec2 q = vec2(p.x, h) / 4.89, i = floor(q), f = fract(q); float y = mod(i.y, 2.); if (mod(i.x + y, 2.) > .5) f.x = 1. - f.x;
  float a = (1. - mod(floor((i.x + 1. - y) * .5), 2.)) * step(i.y, .5) * step(.5, abs(cartel - 1.)) * step(.75, abs(cartel - 4.5)); return mix(piso, mix(piso2, acento, a), clamp(.5 - (length(f) - .86) * 4.89 / px, 0., 1.)); }`,

  detras(E) {
    const { b, ba, p, cam } = E, s = abs(sin(cam.rot)), d = E.x1 - E.x0 - (E.y1 - E.y0 - 2), q = orden.length - 1; let k = orden[q]; for (let j = q; j > 0 && M[k] > ba; j--) k = orden[j - 1]; // b: tiempo de la canción, para el ritmo; ba: el mismo en mis «momentos», para saber qué cartel toca
    const h = (E.y1 - E.y0 - 2 - d * s) / (2 - cos(cam.rot) + s), suelo = (E.suelo - cam.y) / h + .5, pie = max(suelo, 0), techo = min(((E.techo ?? 1e9) - cam.y) / h + .5, 1.2), z = lim((techo - pie) / .84, .2, 1); // z: cuánto se encoge el cartel en los pasillos, igual que en «fondo»
    G = E; an = (h + d) / h / z; v = 1 - suave(.75, 1.25, an); fx = an * mez(.62, .5, v); fy = mez(.6, .64, v); seguido = !!E.calma; pas = 1 - suave(1.02, 1.18, techo); tenue = k === 'calma' ? 1 : 1 - .6 * pas;
    const y = min(fy, (pie + techo) / 2); esc = h * z; ox = cam.x - an / 2 * esc; oy = cam.y + (y - .5) * h - fy * esc; ras = fy + (suelo - y) / z;
    if (k === 'entrada') return sisifo(b - m.entrada, E); if (k === 'calma') return orbita(b, E); if (k !== 'subida' && k !== 'caida') return;
    const fin = k === 'subida' ? m.drop : m.drop2, calla = ba >= fin - 1; // en el hueco de antes de cada drop no quedan más que ellos dos, cada vez más cerca
    if (!calla) return k === 'subida' ? correas(b - m.subida, ba - m.subida, E) : persigue(ba - M.caida, fin - 1 - M.caida, E);
    const K = mez(1, .7, v), c = (k === 'subida' ? .05 : .032) * K; pieza(E.T.disco, fx + c, fy, .022 * K, 0, p.acento, 1); pieza(E.T.caja, fx - c, fy, .0195 * K, 0, p.forma2, 1);
  }
});
})();
