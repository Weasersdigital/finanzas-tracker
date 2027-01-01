// La cuadratura del círculo: un cartel a tres tintas (papel, negro y rojo) que se vuelve a componer en cada momento de la canción.
// El cuadrado es el pulso: avanza a golpes. El círculo es la melodía: va y viene con las notas. La caja es la tijera: corta, abre y empuja.
// Se persiguen toda la canción sin encajar y cada cartel recuerda a un nivel anterior; al final coinciden y todo se vuelve luz.
(() => {
const m = { entrada: 0, estrofa: 16, subida: 32, drop: 44, calma: 60, drop2: 76, final: 100 }; // momentos de la canción: todo lo demás cuelga de aquí
const orden = ['entrada', 'estrofa', 'subida', 'drop', 'calma', 'drop2', 'final'], tercio = k => Math.round((m.drop - m.subida) * k / 3); // la subida dobla la velocidad a un tercio y a dos tercios, siempre sobre el golpe

// ---------- tintas. Lo que se pisa va siempre en la tinta contraria al campo; los peligros, en la que más corta con él, con el filo en la tercera
const sobreClaro = { luz: '#fffaf0', bloque: '#2a231d', bloque2: '#15110e', borde: '#15110e', piso: '#15110e', piso2: '#2b241e', linea: '#15110e', peligro: '#0d0a08', peligro2: '#d8291a', acento: '#d8291a' };
const sobreOscuro = { luz: '#fff4e4', bloque: '#f1e8d8', bloque2: '#e4d8c4', borde: '#120f0d', piso: '#f1e8d8', piso2: '#e2d6c0', linea: '#120f0d', peligro: '#d8291a', peligro2: '#dcd2c2', acento: '#d8291a' };
const nieve = { ...sobreClaro, luz: '#ffffff', piso: '#f0e5d0', piso2: '#e6dac2' };
const paletas = {
  papel: { cielo: '#f8eedb', cielo2: '#eadfca', forma: '#d4c8b1', forma2: '#6f655a', ...sobreClaro },
  bandera: { cielo: '#f8eeda', cielo2: '#d8291a', forma: '#cfc0a5', forma2: '#15110e', ...sobreClaro },
  tinta: { cielo: '#120f0d', cielo2: '#221c18', forma: '#3a302a', forma2: '#9c8c74', ...sobreOscuro },
  brasa: { cielo: '#120f0d', cielo2: '#2a1512', forma: '#6b1a10', forma2: '#c9b899', ...sobreOscuro }, // la tinta al final de la subida
  silencio: { cielo: '#120f0d', cielo2: '#120f0d', forma: '#120f0d', forma2: '#120f0d', ...sobreOscuro }, // y en el hueco de antes del drop
  roja: { cielo: '#d8291a', cielo2: '#b01c10', forma: '#120f0d', forma2: '#7d120a', ...sobreOscuro, peligro: '#120f0d', acento: '#120f0d' },
  blanca: { cielo: '#fff6e4', cielo2: '#f0e5d0', forma: '#e6dac2', forma2: '#8f806a', ...nieve },
  vacio: { cielo: '#fff6e4', cielo2: '#fff6e4', forma: '#fff6e4', forma2: '#fff6e4', ...nieve }, // el hueco de antes del segundo drop
  noche: { cielo: '#120f0e', cielo2: '#d8291a', forma: '#241d19', forma2: '#8e150b', ...sobreOscuro },
  luz: { cielo: '#fff4de', cielo2: '#f3e5c8', forma: '#e6d6b6', forma2: '#8e150b', ...sobreClaro, luz: '#ffffff' }
};

// ---------- piezas pequeñas y líneas finas, que se dibujan a toda resolución. Aquí (x, y) son medidas del cartel, las mismas que en «fondo»: 1 = el alto de la pantalla, o menos dentro de un pasillo
const { PI, sin, cos, abs, acos, atan2, hypot, max, min, floor, sqrt } = Math, TAU = PI * 2;
const lim = (v, a, b) => v < a ? a : v > b ? b : v, mez = (a, b, k) => a + (b - a) * k, suave = (a, b, x) => { x = lim((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
let G, an, v, fx, fy, ox, oy, esc, ras, seguido; // el cuadro actual: ancho del cartel, 0 si es apaisado y 1 si es alto (un móvil de pie), foco, casilla de su esquina, casillas que mide una unidad, altura del suelo, y si se ha pedido que nada vaya a golpes
const lejos = y => suave(ras + .06, ras + .2, y); // las piezas se borran cerca del suelo: por ahí va el juego
const salta = t => { const f = min((t - floor(t)) / .4, 1); return seguido ? t * .3 : floor(t) + 1 - (1 - f) ** 3 * cos(f * 2); }; // estas dos, como en GLSL
const cae = t => seguido ? t : floor(t) + (max(t - floor(t) - .4, 0) / .6) ** 2.6;
const X = x => ox + x * esc, Y = y => oy + y * esc;
const pieza = (tipo, x, y, r, giro, c, a) => G.fig(tipo, X(x), Y(y), r * esc, r * esc, giro, 0, 0, c, a, G.BL, 0, 0, 0, 0, 0);
const raya = (tipo, x0, y0, x1, y1, g, c, a) => { const dx = (x1 - x0) * esc, dy = (y1 - y0) * esc; G.fig(tipo, X((x0 + x1) / 2), Y((y0 + y1) / 2), hypot(dx, dy) / 2 + (tipo === G.T.tramo ? g : g * .3) * esc, g * esc, atan2(dy, dx), 0, 0, c, a, G.BL, 0, 0, 0, 0, 0); };

// entrada: un tumbo por tiempo ladera arriba, y al octavo resbala. El círculo, en la punta, da un salto con cada nota, más alto cuanto más aguda
function sisifo(t, { T, mus, p }) {
  const ax = an * mez(.68, .6, v), ay = mez(.7, .8, v), ex = .819, ey = .574, a = mez(.07, .045, v), R = mez(.1, .065, v), u = t - floor(t / 8) * 8, w = min(cae(u), 6), f = (w - floor(w)) * PI / 2, y = suave(7, 8, u), q = sqrt(mus.pulso);
  const l = a * (2 * floor(w) - 12 * y * y - 12.4 - cos(f) + sin(f)) - .11, n = a * (sin(f) + cos(f)); // por la ladera y hacia fuera de ella
  const y1 = ay + ey * l + ex * n; raya(T.tramo, ax, ay, ax + ex, ay + ey, .0014, p.forma2, .8); pieza(T.caja, ax + ex * l - ey * n, y1, a, .611 - f, p.forma2, lejos(y1));
  pieza(T.disco, ax + .012, ay + R * .98 + (.02 + .07 * mus.nota) * 4 * q * (1 - q), R * (1 + .05 * mus.pulso), 0, p.acento, 1);
}
// subida: el cuadrado quiere ser rueda. Las correas le rozan las esquinas, y por la de arriba corre la melodía
function correas(t, lleva, { T, mus, p }) { // lleva: tiempos desde que empezó la subida
  const marcha = seguido || lleva < tercio(1) ? 1 : lleva < tercio(2) ? 2 : 4, R = .38 * mez(1, .52, v), cx = an * .14, cy = mez(.8, .9, v), a = mez(.085, .05, v), g = -salta(t * marcha) * PI / 4;
  for (let z = 1; z > -2; z -= 2) {
    let x0 = 0, y0 = 0, x1 = 0, y1 = 0, mej = -9;
    for (let j = 0; j < 4; j++) { const q = g + PI / 4 + j * PI / 2, x = cx + cos(q) * a * 1.414, y = cy + sin(q) * a * 1.414, w = atan2(y - fy, x - fx) - z * acos(R / hypot(x - fx, y - fy)), ex = cos(w), ey = sin(w), s = (x - cx) * ex + (y - cy) * ey; if (s > mej) { mej = s; x0 = x; y0 = y; x1 = fx + ex * R; y1 = fy + ey * R; } }
    raya(T.tramo, x0, y0, x1, y1, .003, p.forma2, z > 0 ? 1 : .6); if (z > 0) { const k = .12 + .76 * mus.nota; pieza(T.disco, mez(x0, x1, k), mez(y0, y1, k), .017 * (1 + .35 * mus.pulso), 0, p.acento, 1); }
  }
  pieza(T.caja, cx, cy, a, g, p.forma2, 1); pieza(T.caja, cx, cy, a * .45, g, p.cielo, 1);
}
// calma: la melodía dibuja su órbita en rojo y el cuadrado la sigue desde lejos, un paso por tiempo
const N = 96, px = new Float32Array(N), py = new Float32Array(N); let n = 0, i = 0, b0 = -9, r = 0, vr = 0; // por dónde ha pasado (desde el centro de la órbita), y el muelle que suaviza los saltos de nota
function orbita(b, al, { T, mus, p }) {
  const e = mez(1, .6, v), cy = fy + .05, g = -b * TAU / 8, meta = .18 + .21 * mus.nota, db = lim(b - b0, 0, .12), R = mez(.034, .024, v); if (b < b0 - .5 || b > b0 + 1) { n = 0; r = meta; vr = 0; } b0 = b;
  vr += ((meta - r) * 16 - 8 * vr) * db; r += vr * db; const x = cos(g) * r, y = sin(g) * r * (sin(g) < 0 ? .8 : 1); if (!n || hypot(x - px[i], y - py[i]) > .018) { i = (i + 1) % N; px[i] = x; py[i] = y; n = min(n + 1, N); }
  for (let j = 0; j < 16; j++) { const q = j * TAU / 16, a = (j % 4 ? .585 : .565) * e; raya(T.tramo, fx + cos(q) * a, cy + sin(q) * a, fx + cos(q) * .6 * e, cy + sin(q) * .6 * e, .0012, p.forma2, .9 * al); }
  let x1 = x, y1 = y; for (let j = 0; j < n; j++) { const q = (i - j + N) % N, s = j ? (q + 1) % N : q, w = j < n - 1 ? (q + N - 1) % N : q, x2 = (px[s] + 2 * px[q] + px[w]) / 4, y2 = (py[s] + 2 * py[q] + py[w]) / 4; raya(T.cinta, fx + x2 * e, cy + y2 * e, fx + x1 * e, cy + y1 * e, .0042 * (1 - j / N), p.acento, al); x1 = x2; y1 = y2; } // cada punto, promediado con sus vecinos: sin codos
  pieza(T.disco, fx + x * e, cy + y * e, R * (1 + .2 * mus.pulso), 0, p.acento, al); const q = -(salta(b) - 8.5) * TAU / 16, y2 = cy + sin(q) * .6 * e; pieza(T.caja, fx + cos(q) * .6 * e, y2, R * .7, q, p.forma2, al * lejos(y2));
}

Niveles.viste('n6', {
  momentos: m, paletas,
  colores: [[0, 'papel'], [m.estrofa, 'bandera', 0], [m.subida, 'tinta', 0], [m.subida, 'brasa', m.drop - m.subida], [m.drop - 1, 'silencio', .15], [m.drop, 'roja', 0], [m.calma, 'blanca', 0], [m.drop2 - 1, 'vacio', .15], [m.drop2, 'noche', 0], [m.final, 'luz', 0]],
  anima: {
    cartel: orden.map((k, i) => [m[k], i]),                                                       // qué composición se ve
    desde: orden.map(k => [m[k], m[k]]),                                                          // en qué tiempo empezó
    parte: orden.flatMap((k, i) => [[m[k], 0], [m[k], 1, (m[orden[i + 1]] ?? m[k] + 8) - m[k]]]), // cuánto lleva, de 0 a 1
    marcha: [[0, 1], [m.subida + tercio(1), 2], [m.subida + tercio(2), 4]],                       // pasos por tiempo de la rueda de la subida
    hueco: [[0, 0], [m.drop - 1, 1, .15], [m.drop, 0], [m.drop2 - 1, 1, .15], [m.drop2, 0]],      // el silencio de antes de cada drop
    abre: [[0, 1], [m.drop, 0], [m.drop, 1, .4], [m.drop2, 0], [m.drop2, 1, .8], [m.final, 0], [m.final, 1, .8]], // y el estallido de su primer golpe
    une: [[0, 0], [m.final - 2, 1, 2], [m.final, 2, .8], [m.final + .8, 3, 4]]                    // de 0 a 1 la luz se acerca; de 1 a 2 se lo traga todo; de 2 a 3 el círculo se cuadra y el cuadrado se redondea
  },
  polvo: { n: 0 }, espejo: 0, vineta: .12, resp: .5, portada: 0,

  adorna(N, nv) {
    // las islas llevan debajo media luna
    for (const o of nv.o.slice()) if (o.t === 'bloque' && !o.mv && o.h <= 1 && o.w >= 3 && o.y - o.h / 2 > N.tramo(nv.b(o.x))[0] + .9) { const R = o.w * .36; N.deco('media', o.x, o.y - o.h / 2 - R / 2, { w: R * 2, h: R, rot: 2, c: 'forma', a: .7, capa: -1, sal2: 1 }); }
    // cada peligro va recortado sobre un margen del color del campo: su filo nunca toca otra forma del cartel. Si está delante de un bloque, el margen también
    const bloques = nv.o.filter(o => o.t === 'bloque' && !o.mv);
    for (const o of nv.o.slice()) if (o.t === 'pincho' || o.t === 'sierra') {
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
float lineal(float y){ return .5 - sin(asin(1. - 2. * clamp(y, 0., 1.)) / 3.); } // deshace la suavidad de «parte»
float cuadrada(vec2 q){ return max(abs(q.x), abs(q.y)) / .8862; } // distancia al centro en un cuadrado con el área del círculo de ese radio
float mixta(vec2 q){ q *= q; return sqrt(sqrt(dot(q, q))) / .9204; } // y en la figura que está a medio camino entre los dos
vec2 foco(float an, float v){ return vec2(an * mix(.62, .5, v), mix(.56, .58, v)); } // v: 0 si el cartel es apaisado, 1 si es alto (un móvil de pie)

// 0 · entrada, triángulos: la montaña de Sísifo. El círculo hace equilibrio en la punta y el cuadrado sube a tumbos (los dibuja «detras»)
vec3 triangulos(vec2 p, float s, float an, float v){
  vec3 c = cielo; vec2 A = vec2(an * mix(.68, .6, v), mix(.7, .8, v)), e = vec2(.819, .574), n = vec2(-e.y, e.x), b = vec2(.906, .423), q = p - A;
  vec2 B = p - vec2(an * .2 - cam.x * .0006, 1.12); c = mix(c, cielo2, tin(max(dot(B, vec2(-.9, .436)), dot(B, vec2(.574, .819))))); // detrás, una que se sale de la hoja
  vec2 D = p - vec2(an * 1.08 - cam.x * .0012, .58); c = mix(c, mix(cielo2, forma, .45), tin(max(dot(D, n), dot(D, b)))); // y otra que asoma
  // la grande: una cara en luz y la otra grabada con líneas que engordan hacia la arista y se oscurecen hacia la punta; deja sombra en las de detrás
  float w = dot(q, vec2(.94, .342)) / .046, k = clamp(1. + (floor(w) + .5) * .07, 0., .94), l = max(dot(q, n), dot(q, b));
  vec3 t = mix(mix(cielo2, forma, .4), mix(forma, forma2, .75 * smoothstep(s + .14, A.y, p.y)), tin((abs(fract(w) - .5) - .5 * k) * .046));
  c *= .9 + .1 * smoothstep(-.02, .045, l); c = mix(c, mix(t, mix(cielo, cielo2, .55), tin(-w * .046)), tin(l));
  // franjas en la esquina: la caja las empuja
  q = p - vec2(0., .74); float x = dot(q, e) + .035 * caja, z = dot(q, n); c = mix(c, acento, tin(max(abs(z - .17) - .014, x - .27)));
  return mix(c, peligro, max(tin(max(abs(z - .095) - .04, x - .4)), tin(max(abs(z - .215) - .005, x - .52))));
}
// 1 · estrofa, bisectriz: una recta parte la hoja en dos tintas y da un cuarto de vuelta en cada compás; todo lo que la cruza cambia de color y la caja la corta
vec3 bisectriz(vec2 p, float an, float v){
  float T = tiempo - desde, e = mix(1., .62, v); vec2 q = rota(.72 + PI * .5 * golpe(T, 4., .8)) * (p - vec2(an * .5, mix(.6, .7, v))) / e; float z = tin(-q.y) * 2. - 1.;
  z *= 1. - 2. * tin((length(q - vec2(.14 + .24 * nota, 0.)) - .17 - .008 * pulso) * e); // el círculo va y viene con la melodía
  vec2 r = abs(q - vec2(-.5 + .1 * abs(mod(cae(T), 8.) - 4.), 0.)); z *= 1. - 2. * tin((max(r.x, r.y) - .15) * e); // el cuadrado, un paso por tiempo
  z *= 1. - 2. * tin(min(abs(length(q - vec2(0., .3)) - .5), abs(length(q + vec2(0., .3)) - .5)) * e - .0013); // dos vueltas de compás: la recta pasa por donde se cortan
  return mix(mix(cielo2, cielo, z * .5 + .5), forma2, tin(abs(q.y) * e - .016 * caja) * smoothstep(0., .12, caja));
}
// 2 · subida, tangentes: una rueda de medios anillos que se encienden de dentro afuera; las vueltas se doblan y la caja los ensancha. En el hueco no queda nada
vec3 tangentes(vec2 p, float an, float v){
  float R = .38 * mix(1., .52, v), w = R / 6.; vec2 q = p - foco(an, v); float ro = length(q), i = floor(ro / w), d = 1.;
  if (i < 5.5) { float g = i * 1.57 + (mod(i, 2.) * 2. - 1.) * salta((tiempo - desde) * mix(marcha, 1., calma)) * .785; d = max(i < .5 ? ro - w * .83 : abs((fract(ro / w) - .5) * w) - w * (.33 + .1 * caja), -dot(q, vec2(cos(g), sin(g)))); }
  return mix(mix(mix(cielo, cielo2, tin(ro - R)), mix(forma, acento, step(i, lineal(parte) * 7. - 1.)), tin(d)), cielo, hueco);
}
// 3 · drop, los dos a la vez: media figura es círculo y resbala con la melodía; la otra media es cuadrado y se corre a golpes. Las bandas salen de ella
vec3 mitades(vec2 p, float an, float v){
  float T = tiempo - desde, ab = .0155 * caja, R = .24 + .012 * bombo, x = pow(1. - lineal(abre), 3.), e = mix(1., .6, v) * (1.02 - x) * (1. + .3 * step(8., mod(T, 16.))); // estalla desde un punto, con las bandas claras aún finas, y cada ocho tiempos se acerca o se aleja
  mat2 g = rota(PI * (.25 + .5 * golpe(T, 4., .8))); vec2 q = g * (p - foco(an, v)) / e, a = vec2(.16 * (nota - .5), ab), b = vec2(-.05 * sin(PI * .5 * salta(T)), -ab), q1 = q - g * vec2(.0035, -.0045) * (1. + bombo) / e, q2 = q - g * vec2(.02, -.034) / e;
  #define figura(q) min(max(length(q - a) - R, -q.y - s), max(cuadrada(q - b) - R, q.y - s))
  float s = .5 * px / e, t = tin(-q.y * e); vec2 r = vec2(cuadrada(q - b), length(q - a)), d = tin((abs(fract((r - .24) / .26 - .5 * salta(T)) - .5) - .25 - .16 * x - .07 * caja) * .26 * e); vec3 c = mix(cielo, cielo2, mix(.5 + .32 * x, mix(d.x, d.y, t), clamp(.07 * e / px - 1., 0., 1.))); // mientras las bandas no caben en un píxel, su tono medio
  d = tin(abs(r - .25 - .5 * (1. - caja)) * e - .004 * caja); c = mix(c, luz, mix(d.x, d.y, t) * smoothstep(0., .35, caja) * (1. - calma)); // con la caja suelta un aro con su silueta
  c *= .66 + .34 * smoothstep(-.03, .05, figura(q2)); c = mix(c, bloque, tin(figura(q1) * e)); c = mix(c, forma, tin(figura(q) * e)); // la cartulina negra, un pelo corrida: asoma el papel y deja sombra
  return mix(c, luz * 1.3, tin(max(abs(q.y) - ab, abs(q.x) - .27) * e) * smoothstep(0., .1, caja)); // y se abre la raja
}
// 4 · calma, órbitas: discos de papel blanco, uno encima de otro; el último llega despacio y se centra. El dúo, diminuto, da vueltas lejos (lo dibuja «detras»)
vec3 orbitas(vec2 p, float an, float v){
  float e = mix(1., .6, v), on = 1. - hueco; vec2 q = (p - foco(an, v) - vec2(0., .05)) / e, o = vec2(.014, -.022), w = q - vec2(.3, .16) * (1. - lineal(parte)); vec3 c = cielo;
  for (float i = 0.; i < 4.; i++) { float r = .5 - i * .1; c *= 1. - .13 * on * (1. - smoothstep(-.02, .035, length(q - o) - r)); c = mix(c, mix(cielo, cielo2, .5 * mod(i, 2.)), tin((length(q) - r) * e)); }
  c *= 1. - .16 * on * (1. - smoothstep(-.02, .04, length(w - o * 1.4) - .15)); c = mix(c, forma, tin((length(w) - .15) * e));
  return mix(c, forma2, tin(abs(length(q) - .6) * e - .0012) * .6);
}
// 5 · segundo drop, fractal: cuadrado dentro de círculo dentro de cuadrado, sin fin. Con cada tiempo se cae un piso y las piezas giran a la contra; por debajo, todo el pozo se retuerce despacio
vec3 pozo(vec2 p, float an, float v, vec3 N, vec3 R1, vec3 R2){
  float T = tiempo - desde, cr = caja * (1. - calma); vec2 q = p - foco(an, v), t = vec2(.819, .574); float la = dot(q, vec2(-t.y, t.x)); q += t * .022 * cr * sign(la); // la caja da un tajo y las dos mitades se corren
  float ro = max(length(q), 1e-4), z = salta(T) - 3. * pow(1. - lineal(abre), 3.), i = floor(z - log(ro) / .34657), R = exp(.34657 * (z - i)), L = R * .7071, par = mod(i, 2.), k = mod(i, 4.); // i: en qué piso cae el punto; R: radio de su círculo; L: medio lado del cuadrado que lleva dentro
  mat2 g = rota(PI * .25 * salta((T + par) * .5) * (par * 2. - 1.) + .3 * sin(TAU * T / 16.) * (i - z)); vec2 r = abs(g * q), o = vec2(.05, -.08) * R, h = abs(g * (q - o)); float den = tin(max(r.x, r.y) - L);
  vec3 c = mix(k < 1.5 ? N : R2, k < 1.5 ? R1 : N, den); c *= 1. - .42 * smoothstep(-.03, .07, mix(length(q - o) - R, max(h.x, h.y) - L, den) / R); // cada cartulina deja sombra en la siguiente
  c = mix(c, mod(i + 1., 4.) < 1.5 ? N : R2, tin(ro - L)); c = mix(mod(i - 1., 4.) < 1.5 ? R1 : N, c, tin(ro - R)); // los bordes con los pisos de al lado
  float w = .006 * cr * max(1. - ro * 2.4, 0.); return mix(c, luz, tin(abs(la) - max(w, .6 * px)) * smoothstep(0., .0012, w)); // filo de luz: donde mediría menos de un píxel pierde fuerza, no grosor
}
// 6 · final: el círculo se cuadra, el cuadrado se redondea, lo que sobraba desaparece y todo es luz. Alrededor, rayos de tinta que alargan el bombo
vec3 cuadratura(vec2 p, float an, float v){
  float T = tiempo - desde, e = mix(1., .6, v), u = clamp(une - 2., 0., 1.), R = .235 * e; vec2 q = p - foco(an, v); float x = mixta(q), k = x / e / .3 - .5 * salta(T);
  vec3 c = mix(cielo, cielo2, tin((abs(fract(k) - .5) - .25) * .3 * e)) + luz * .3 * exp(-max(x - R, 0.) * 9. / e);
  float n = atan(q.y, q.x + 1e-6) / TAU * 48., i = mod(floor(n), 4.), l = (i < .5 ? .2 : i < 1.5 ? .06 : i < 2.5 ? .12 : .06) * (.4 + .6 * u) * (1. + .3 * bombo) * e;
  c = mix(c, acento, tin(max(abs(fract(n) - .5) * length(q) * TAU / 48. - .0028, abs(x - R * 1.32 - l * .5) - l * .5)));
  float a = mix(length(q), x, u) - R, b = mix(cuadrada(rota(PI * .25 * salta(T)) * q), x, u) - R; c = mix(c, acento, tin(a)); c = mix(c, peligro, tin(b)); c = mix(c, luz * 1.35, tin(max(a, b)));
  return mix(c, acento, tin(abs(x - R) - .0028) * smoothstep(.8, 1., u)); // cuando coinciden queda un solo contorno: el de los dos
}
vec3 fondo(vec2 p, float suelo, float an){
  vec2 m = vec2(an, 1.) * .5, q = floor(p / px); p = rota(giro) * (p - m) + m; // el cartel gira con la cámara
  float pie = max(suelo, 0.), z = clamp((techo - pie) / .84, .2, 1.); an /= z; // y se compone en el hueco que dejan el suelo y el techo: en los pasillos se encoge hasta caber
  float v = 1. - smoothstep(.75, 1.25, an), e = mix(1., .6, v); vec2 f = foco(an, v); float y = min(f.y, (pie + techo) * .5); p = vec2(p.x, f.y * z + p.y - y) / z; px /= z; int k = int(cartel + .5); vec3 c;
  if (k == 0) c = triangulos(p, f.y + (suelo - y) / z, an, v);
  else if (k == 1) c = bisectriz(p, an, v);
  else if (k == 2) c = tangentes(p, an, v);
  else if (k == 3) c = mitades(p, an, v);
  else if (k == 4) c = orbitas(p, an, v);
  else if (k == 5) { c = pozo(p, an, v, cielo, cielo2, forma2); float r = length(p - f) - (.03 + .05 * lineal(parte)) * (1. + .25 * pulso) * e - .22 * une * une; c = mix(c + luz * .5 * exp(-max(r, 0.) * 22.), luz * 1.9, tin(r)); } // la luz del fondo late con las notas y se acerca
  else { c = cuadratura(p, an, v); if (une < 2.) { float r = mixta(p - f) - .3 - 1.4 * (une - 1.); c = mix(pozo(p, an, v, peligro, acento, forma2) + luz * .5 * exp(-max(r, 0.) * 12.), c, tin(r)); } } // y se traga el pozo
  float g = azar(azar2(q) * 9. + dot(q, vec2(.7548777, .5698403))); return c * (1. + (ruido(p * 5.) - .5) * .03) + (g - .5) * .022 + step(.994, g) * (.45 - c) * .25; // tinta desigual, grano del papel y alguna mota
}`,

  // los bloques: un cuarto de círculo en cada casilla; con cada tiempo gira una de cada ocho
  trama: `
vec3 trama(vec2 p, float v){ vec2 i = floor(p), f = fract(p) - .5; float u = (tiempo + floor(azar2(i + 9.) * 8.)) / 8., g = floor(azar2(i) * 4.) + floor(u) + smoothstep(0., .04, fract(u)); return mix(bloque2, bloque, clamp(.5 - (length(rota(g * PI * .5) * f + .5) - .8) / px, 0., 1.)); }`,
  // el suelo: filas de medios círculos al tresbolillo; en la primera, uno de cada dos lleva la tinta de acento, salvo en la estrofa y en la calma.
  // se repite cada 19,56 casillas, lo que mide de ancho una pantalla de 16:9: así, al correr, siempre se ve la misma cantidad de tinta y la luz media no oscila
  piso: `
vec3 losas(vec2 p, float h){ vec2 q = vec2(p.x, h) / 4.89, i = floor(q), f = fract(q); float y = mod(i.y, 2.); if (mod(i.x + y, 2.) > .5) f.x = 1. - f.x;
  float a = (1. - mod(floor((i.x + 1. - y) * .5), 2.)) * step(i.y, .5) * step(.5, abs(cartel - 1.)) * step(.5, abs(cartel - 4.)); return mix(piso, mix(piso2, acento, a), clamp(.5 - (length(f) - .86) * 4.89 / px, 0., 1.)); }`,

  detras(E) {
    const { b, ba, p, cam } = E, s = abs(sin(cam.rot)), d = E.x1 - E.x0 - (E.y1 - E.y0 - 2), k = max(orden.filter(n => m[n] <= ba).length - 1, 0); // b: tiempo de la canción, para el ritmo; ba: el mismo en mis «momentos», para saber qué cartel toca
    const h = (E.y1 - E.y0 - 2 - d * s) / (2 - cos(cam.rot) + s), suelo = (E.suelo - cam.y) / h + .5, pie = max(suelo, 0), techo = min(((E.techo ?? 1e9) - cam.y) / h + .5, 1.2), z = lim((techo - pie) / .84, .2, 1); // z: cuánto se encoge el cartel en los pasillos, igual que en «fondo»
    G = E; an = (h + d) / h / z; v = 1 - suave(.75, 1.25, an); fx = an * mez(.62, .5, v); fy = mez(.56, .58, v); seguido = !!E.calma;
    const y = min(fy, (pie + techo) / 2); esc = h * z; ox = cam.x - an / 2 * esc; oy = cam.y + (y - .5) * h - fy * esc; ras = fy + (suelo - y) / z;
    if (k === 0) return sisifo(b - m.entrada, E); if (k !== 2 && k !== 4) return;
    const fin = m[orden[k + 1]], calla = suave(fin - 1, fin - .85, ba); // 1 en el hueco de antes de cada drop: no quedan más que ellos dos, cada vez más cerca
    if (k === 2 && calla < .99) correas(b - m.subida, ba - m.subida, E); if (k === 4) orbita(b, 1 - calla, E);
    if (calla > 0) { const d = k === 2 ? .05 : .032; pieza(E.T.disco, fx + d, fy, .022, 0, p.acento, calla); pieza(E.T.caja, fx - d, fy, .0195, 0, k === 2 ? p.bloque : p.peligro, calla); }
  }
});
})();
