// Bisectriz: la mesa de dibujo. Una recta parte la pantalla en dos papeles y gira a golpes secos.
// Sobre ella, una rueda graduada y cuatro cartabones 3-4-5 que bailan el teorema de Pitágoras: el hueco pasa de c² a a² + b² y vuelve.
(() => {
const m = { entrada: 0, estrofa: 16, subida: 32, drop: 48, calma: 80, subida2: 96, drop2: 112, final: 144 }; // momentos de la canción: todo lo demás cuelga de aquí
const { PI, sin, cos, abs, max, min, floor, exp, sqrt, atan2, hypot } = Math, TAU = PI * 2, GR = PI / 180, lim = (v, a, b) => v < a ? a : v > b ? b : v, suave = u => (u = lim(u, 0, 1), u * u * (3 - 2 * u)), mez = (a, b, k) => a + (b - a) * k;

// ---------- lo que cambia en cada momento
const TRAZOS = 15, intro = max(1, floor(m.estrofa - m.entrada)), otra = m.subida2 ?? (m.calma + m.drop2) / 2, media = (otra - m.calma) / 2;
// en las dos subidas se abre un ángulo, un diente por tiempo. El último tiempo, con la canción callada, se cierra de golpe: coge impulso
const dientes = max(1, floor(m.drop - m.subida) - 1), dientes2 = max(1, floor(m.drop2 - otra) - 1), abre1 = i => 1.25 * (i + 1) / dientes, abre2 = i => .92 * ((i + 1) / dientes2) ** 1.25;
const anima = {
  obra: [[0, 0], ...Array.from({ length: intro }, (_, i) => [m.entrada + i, min(1, Math.ceil((i + 1) * TRAZOS / intro - .01) / TRAZOS), .55]), [m.estrofa, 2, .6], [m.final, 3, 1]], // 0 a 1: el dibujo se traza, un golpe de lápiz por tiempo; 1 a 2: se rellena; 2 a 3: queda acabado y quieto
  abre: [[0, 0], ...Array.from({ length: dientes }, (_, i) => [m.subida + i, abre1(i), .4]), [m.drop - 1, .3, .25], [m.drop, -1.7, 0], [m.drop, -3.3, .6], [m.drop2, -1.7, 0], [m.drop2, -3.3, .6]], // el ángulo de la primera subida; en negativo, lo de fuera lo tapa todavía el papel anterior
  bruma: [[0, 0], [m.calma, 1, .1], ...[0, 1, 2, 3].map(i => [m.calma + i / 2, 1.25 + i / 4, .5]), [m.drop2, 0, 0]], // cianotipo. 0 a 1: papel en blanco; 1 a 2: se pinta la emulsión, un brochazo por medio tiempo, y salen las siluetas
  doble: [[0, 0], ...Array.from({ length: dientes2 }, (_, i) => [otra + i, abre2(i), .4]), [m.drop2 - 1, .06, .25], [m.drop2, 1, 0], [m.final, 0, 0]], // los dos papeles a la vez. De 0 a 1, en la segunda subida: el cianotipo se abre en ángulo y asoma el papel crema; 1: una mitad de cada
  // estas cuatro las calcula «detras» en cada cuadro, para que el relleno (GLSL) y el trazo fino salgan de los mismos números: hacia dónde mira la bisectriz, tamaño y centro del dibujo
  rumbo: [[0, .3]], radio: [[0, .38]], cx: [[0, -1]], cy: [[0, .6]]
};
const baile = {
  base: [[0, 35 * GR], [m.estrofa, 3 * GR, .4], [m.calma, 24 * GR, min(3, media)], [m.calma + media, -14 * GR, min(5, media)], [otra, 90 * GR, .6], [m.drop2, 2 * GR, 0], [m.final, 45 * GR, .5]], // hacia dónde mira la bisectriz
  vaiven: [[0, 0], [m.estrofa, 34 * GR, .4], [m.subida, 24 * GR, 2], [m.drop, 32 * GR, .3], [m.calma, 0, 2], [otra, 14 * GR, 1], [m.drop2 - 1, 0, .3], [m.drop2, 36 * GR, 0], [m.final, 0, .5]], // lo que se aparta a cada lado
  prisa: [[0, 0], [m.subida, 1, .3], [m.calma, 0, 2], [otra, 1, 0], [m.final, 0, .5]],                                                              // 0: un vaivén por compás; 1: dos
  tam: [[0, .88], [m.estrofa, 1, 1], [m.subida, 1.2, dientes], [m.drop, 1.85, 0], [m.drop, 1.5, .5], [m.calma, 1.25, 4], [otra, 1.08, dientes2], [m.drop2, 1.6, 0], [m.drop2, 1.22, .5], [m.final, .96, 1]],
  centro: [[0, 1], [m.drop2, 0, .5], [m.final, 1, 2]]                                                                                               // 1: el dibujo, algo a la derecha; 0: en medio
};
const val = (L, b) => { let v = L[0][1]; for (let i = 1; i < L.length && L[i][0] <= b; i++) { const d = L[i][2] ?? 0; v = mez(v, L[i][1], d > 0 ? suave((b - L[i][0]) / d) : 1); } return v; };

const paletas = {
  portada: { cielo: '#1440c4', cielo2: '#1286d4', forma: '#4a8cf0', forma2: '#d2ecff', luz: '#0f33a6', bloque: '#0b2078', bloque2: '#081650', borde: '#ffffff', piso: '#081650', piso2: '#1238a6', linea: '#ffffff', peligro: '#0a1a5e', peligro2: '#ffffff', acento: '#ffd53d' }, // solo para el menú y el editor: la tarjeta se tiñe con su «peligro» y su «acento»
  mesa: { cielo: '#1440c4', cielo2: '#1286d4', forma: '#4a8cf0', forma2: '#d2ecff', luz: '#0f33a6', bloque: '#0b2078', bloque2: '#081650', borde: '#ffffff', piso: '#081650', piso2: '#1238a6', linea: '#ffffff', peligro: '#f03a1e', peligro2: '#ffffff', acento: '#ffd53d' },
  plano: { cielo: '#0c2686', cielo2: '#1238b4', forma: '#2c56cc', forma2: '#a8ccff', luz: '#0a2070', bloque: '#0a1c66', bloque2: '#071349', borde: '#eaf4ff', piso: '#071349', piso2: '#0e2a8f', linea: '#eaf4ff', peligro: '#f03a1e', peligro2: '#ffffff', acento: '#ffd53d' },
  tension: { cielo: '#0a1a72', cielo2: '#0e2ea0', forma: '#2450bc', forma2: '#8fb8f5', luz: '#081358', bloque: '#0a1a66', bloque2: '#060f3e', borde: '#ffffff', piso: '#060f3e', piso2: '#0d2688', linea: '#ffffff', peligro: '#f03a1e', peligro2: '#ffffff', acento: '#ffd53d' },
  dia: { cielo: '#f8eed6', cielo2: '#ffdf7d', forma: '#ffc21f', forma2: '#2450d8', luz: '#8ebcff', bloque: '#2450d8', bloque2: '#16318f', borde: '#0b1a5e', piso: '#2450d8', piso2: '#1a3cb0', linea: '#0b1a5e', peligro: '#f03a1e', peligro2: '#050818', acento: '#2450d8' },
  cianotipo: { cielo: '#63a8e2', cielo2: '#86c0ee', forma: '#eef6fd', forma2: '#ffffff', luz: '#a8d3f5', bloque: '#123a78', bloque2: '#0b2858', borde: '#ffffff', piso: '#0b2858', piso2: '#1a4d94', linea: '#ffffff', peligro: '#f03a1e', peligro2: '#050a1e', acento: '#ffffff' },
  // los dos papeles a la vez: forma es la tinta que va sobre «cielo» y forma2 la que va sobre «cielo2»
  revelado: { cielo: '#f6ead0', cielo2: '#0d3478', forma: '#2a62c8', forma2: '#9cc6f0', luz: '#2a66b4', bloque: '#0a1f63', bloque2: '#071549', borde: '#dcecff', piso: '#071549', piso2: '#0f2f80', linea: '#ffffff', peligro: '#ff6650', peligro2: '#03050f', acento: '#ffd53d' },
  doble: { cielo: '#f9edcf', cielo2: '#1d50e6', forma: '#1d50e6', forma2: '#f9edcf', luz: '#ffc62e', bloque: '#0c1f74', bloque2: '#081650', borde: '#cfe2ff', piso: '#0c1f74', piso2: '#1738b0', linea: '#ffc62e', peligro: '#ff5a40', peligro2: '#03050f', acento: '#ffc62e' },
  fin: { cielo: '#74b6ff', cielo2: '#a9d5ff', forma: '#fff6df', forma2: '#1d50e6', luz: '#ffc62e', bloque: '#0c1f74', bloque2: '#081650', borde: '#ffffff', piso: '#0c1f74', piso2: '#1738b0', linea: '#ffffff', peligro: '#ee3f1e', peligro2: '#03050f', acento: '#1d50e6' }
};
// Con el bombo el motor enciende filos y líneas. En las secciones oscuras el papel se hunde lo mismo, y así la luz total de la pantalla no salta
const HUNDE = '(1. - .07 * bombo * smoothstep(.34, .27, dot(cielo, vec3(.2126, .7152, .0722))))';

// ---------- movimientos: nada ondula, todo llega de golpe, se pasa y rebota
let blando = 0; const mod = (a, n) => a - n * floor(a / n), seco = t => t <= 0 ? 0 : mez(1 - exp(-7 * t) * cos(12 * t), suave(t / .7), blando);
// vaivén de la bisectriz: cada n tiempos, al otro lado; entre medias, un diente por tiempo
const lado = k => (mod(k * 5, 8) - 3.5) / 3.5, meta = (k, n) => lado(floor(k / n)) * (1 - .11 * mod(k, n)), vuelta = (t, n) => { const k = floor(t); return mez(meta(k - 1, n), meta(k, n), seco(t - k)); };
// los cartabones se separan con la caja: el golpe llega en tres cuadros, y vuelven
const pega = x => x * suave((.6 - .6 * sqrt(x)) / .14);
// en el segundo golpe las dos mitades del papel resbalan por el corte
const corteDe = k => (mod(k * 3, 4) - 1.5) / 1.5, desliza = t => { const k = floor((t - 1) / 2); return mez(corteDe(k - 1), corteDe(k), seco(t - 1 - 2 * k)); };

// ---------- el trazo fino: figuras nítidas en coordenadas de pantalla (0 a 1 de alto), colocadas en el mundo
const V = { h: 1, x: 0, y: 0, cx: 0, cy: 0, ux: 0, uy: 1, co: 0 }, Z = { x: 0, y: 0, dx: 0, dy: 1, g: 0, e: 1 }; let F, T;
const fig = (t, x, y, a, b, g, p0, p1, c, o, br = 0, gr = 0) => F(t, V.x + x * V.h, V.y + y * V.h, a * V.h, b * V.h, g, p0, p1, c, br ? 0 : o, c, br, gr, 0, 0, 0);
const raya = (x0, y0, x1, y1, g, c, o) => { const dx = x1 - x0, dy = y1 - y0; fig(T.tramo, (x0 + x1) / 2, (y0 + y1) / 2, hypot(dx, dy) / 2 + g, g, atan2(dy, dx), 0, 0, c, o); };
// raya medida desde el centro del dibujo; si el papel está cortado, cada lado va con su mitad. Sin color, usa la tinta de ese lado
const TINTA = [null, null], rayaC = (x0, y0, x1, y1, g, c, o) => {
  const { cx, cy, ux, uy, co } = V, a = x0 * uy - y0 * ux, b = x1 * uy - y1 * ux, dos = a * b < 0 && (co || TINTA[0] !== TINTA[1]), t = dos ? a / (a - b) : 1, x = mez(x0, x1, t), y = mez(y0, y1, t), i = (dos ? a : a + b) > 0 ? 1 : 0, q = i ? co : -co;
  raya(cx + x0 + ux * q, cy + y0 + uy * q, cx + x + ux * q, cy + y + uy * q, g, c || TINTA[i], o); if (dos) raya(cx + x - ux * q, cy + y - uy * q, cx + x1 - ux * q, cy + y1 - uy * q, g, c || TINTA[1 - i], o);
};
let hecho = 0; const pz = k => lim(hecho - k, 0, 1); // cuánto lleva hecho el trazo k de la entrada
const AMARILLO = [1, .8, .14], CLARO = [1, .93, .5], MADERA = [1, .87, .7], GOMA = [1, .48, .5], LATA = [.82, .88, .95], SOMBRA = [.01, .03, .14], BLANCO = [.96, .98, 1];
const palo = (a, b, w, c) => fig(T.caja, Z.x + Z.dx * (a + b) / 2 * Z.e, Z.y + Z.dy * (a + b) / 2 * Z.e, (b - a) / 2 * Z.e, w * Z.e, Z.g, 0, 0, c, 1), punta = (l, w, c) => fig(T.tri, Z.x + Z.dx * l / 2 * Z.e, Z.y + Z.dy * l / 2 * Z.e, w * Z.e, l / 2 * Z.e, Z.g + PI / 2, 0, 0, c, 1);
// lápiz con la punta en (x, y): a = hacia dónde queda la goma, e = tamaño, al = lo que se levanta del papel; sil = en el cianotipo, solo su silueta
const lapiz = (x, y, a, e, al, sil) => {
  Z.dx = sin(a); Z.dy = cos(a); Z.g = atan2(Z.dy, Z.dx); Z.e = e; Z.x = x + Z.dx * al; Z.y = y + Z.dy * al; if (!sil) fig(T.caja, x + Z.dx * .135 * e + .012 + al * .5, y + Z.dy * .135 * e - .016 - al * .5, .1 * e, .013 * e, Z.g, 0, 0, SOMBRA, .22);
  punta(.05, .0125, sil ? BLANCO : MADERA); if (!sil) punta(.018, .0048, SOMBRA); palo(.048, sil ? .23 : .19, .0125, sil ? BLANCO : AMARILLO); if (!sil) { palo(.048, .19, .0042, CLARO); palo(.19, .205, .0125, LATA); palo(.205, .23, .0125, GOMA); }
};

Niveles.viste('n2', {
  momentos: m, paletas, anima, portada: 0,
  colores: [[0, 'plano'], [m.estrofa, 'mesa', .6], [m.subida, 'tension', dientes * .9], [m.drop, 'dia', 0], [m.calma, 'cianotipo', .15], [otra, 'revelado', .8], [m.drop2, 'doble', 0], [m.final, 'fin', .2]],
  polvo: { n: 12 }, espejo: .14, vineta: .2, resp: .35,

  fondo: `
// trazo de medio grosor w
float tz(float d, float w){ return clamp(.5 + (w - d) / px, 0., 1.); }
// papel cuadriculado de celda g
float cuad(vec2 p, float g, float w){ vec2 d = abs(fract(p / g + .5) - .5) * g; return tz(min(d.x, d.y), w); }
// cartabon con el angulo recto en (0,0) y catetos l: negativo dentro
float carta(vec2 z, vec2 l){ return max(max(-z.x, -z.y), (dot(z, l.yx) - l.x * l.y) / length(l)); }
// golpe seco: llega pasado, rebota y se queda
float seco(float t){ t = max(t, 0.); return mix(1. - exp(-7. * t) * cos(12. * t), smoothstep(0., .7, t), max(calma, min(bruma, 1.))); }
// el brochazo k de emulsion: 1 donde ya ha pasado, con las cerdas marcadas en la punta
float brocha(vec2 p, float an, float k){ float x = mod(k, 2.) < .5 ? p.x : an - p.x; return smoothstep(0., .06, clamp((bruma - 1.) * 4. - k, 0., 1.) * (an + .4) - x - .3 * ruido(vec2(x * 2.5 + k * 7., p.y * 90.))); }
float corte(float k){ return (mod(k * 3., 4.) - 1.5) / 1.5; }
float pega(float x){ return x * smoothstep(0., .14, .6 - .6 * sqrt(x)); } // la caja, sin el salto: llega en tres cuadros
vec3 fondo(vec2 p, float suelo, float an){
  vec2 me = vec2(an * .5, .5); p = rota(giro) * (p - me) + me; // la mesa gira con la camara
  float s0 = clamp(suelo, -.05, .45), lleno = clamp(obra - 1., 0., 1.), br = min(bruma, 1.), nit = 1. - br, mov = 1. - .8 * calma, bw = px + .003 * br, dos = step(.0001, doble), mitad = step(.999, doble);
  vec2 C = cx < 0. ? vec2(an * .5, .5 + .5 * s0) : vec2(cx, cy), q = p - C, u = vec2(sin(rumbo), cos(rumbo));
  // los dos papeles: L es 1 en el segundo. Con uno solo, el segundo es la mitad derecha, algo mas clara; con los dos, el azul, y el crema queda a la derecha de la raya o, en la segunda subida, dentro del angulo que se abre alrededor de ella
  float lejos = dot(q, vec2(u.y, -u.x)), ga = doble * PI * .5, raja = dos > mitad ? dot(q, u) * sin(ga) - abs(lejos) * cos(ga) : lejos, L = clamp(.5 + raja / px, 0., 1.); if (dos > .5) L = 1. - L;
  float azul = mix(1., L, dos - mitad); vec3 papel = mix(cielo, cielo2, L), suya = mix(forma, forma2, L), tinta = mix(forma2, suya, dos), c = papel;
  // en el segundo golpe el papel se corta por la raya y las dos mitades resbalan
  float kc = floor((tiempo - 1.) / 2.), co = mitad * .05 * mov * mix(corte(kc - 1.), corte(kc), seco(tiempo - 1. - 2. * kc)); vec2 res = u * (lejos > 0. ? -co : co); q += res; p += res;
  // cuadricula
  vec2 w = p + cam * .022; c = mix(c, tinta, (.07 * cuad(w, .025, .0006) + .15 * cuad(w, .125, .0012)) * (1. - .6 * br));
  // hojas sueltas, cada una con su figura
  for (float i = 0.; i < 2.; i++) { float X = p.x + cam.x * .034, j = floor(X / 1.1 - .5) + i; vec2 z = rota((azar(j + 3.) - .5) * .6) * (vec2(X, p.y) - vec2((j + .5 + .4 * (azar(j) - .5)) * 1.1, s0 + .2 + .6 * azar(j + 7.))), h = vec2(.26, .19);
    float d = sdCaja(z, h), s = sdCaja(z + vec2(-.008, .014), h), n = floor(3. + 5. * azar(j + 1.)), f = abs(sdPoli(z, n, .11)); vec3 k = papel + (1. - papel) * .42 * dot(papel, papel) / 3.; k = mix(k, tinta, .1 * cuad(z, .03, .0006) + .35 * max(tz(f, .0012), tz(abs(length(z) - .11), .0008)) * nit);
    c *= 1. - .25 * smoothstep(.02, -.01, s) * lleno * step(0., d) * nit; c = mix(c, k, smoothstep(px, -px, d) * lleno * (1. - .5 * br)); }
  c *= 1. - .3 * exp(-max(-lejos, 0.) * 46.) * clamp(.5 - lejos / px, 0., 1.) * nit; // la mitad derecha es una hoja encima de la otra: da sombra
  // el cuadrado: una hoja y cuatro cartabones que resbalan de uno en uno (Pitagoras). En el cianotipo no bailan: respiran, y al abrirse el angulo se van juntando
  float S = 1.4142 * (cx < 0. ? min(.38, an * .46) : radio); mat2 M = rota(.7854 - rumbo); vec2 z = M * q / S, so = M * vec2(-.008, .014) / S; float pz = bw / S, e0 = sdCaja(z, vec2(.5)), t = mod(tiempo, 8.), baila = nit * clamp(3. - obra, 0., 1.), sep = .047 * pega(caja) * mov + br * (.045 - .035 * cos(tiempo * .7854)) * (1. - doble);
  vec3 mm = vec3(seco(t - 1.) - seco(t - 5.), seco(t) - seco(t - 5.5), seco(t - 1.5) - seco(t - 4.)) * baila;
  c = mix(c, tinta, (tz(abs(abs(z.x) - .5) * S, .0007) + tz(abs(abs(z.y) - .5) * S, .0007)) * .28 * nit * min(obra, 1.)); // lineas de construccion
  c *= 1. - .3 * smoothstep(.03, -.02, sdCaja(z + so, vec2(.5))) * lleno * step(0., e0) * nit; c = mix(c, luz, smoothstep(pz, -pz, e0) * lleno * (1. - .65 * br - .35 * br * (1. - azul)));
  for (float i = 0.; i < 4.; i++) { vec2 s = vec2(i == 1. || i == 2. ? -1. : 1., i < 2. ? 1. : -1.), l = mod(i, 2.) < .5 ? vec2(.42857, .57143) : vec2(.57143, .42857), mv = i == 1. ? vec2(0., .57143) * mm.x : i == 2. ? -vec2(.57143, .42857) * mm.y : i == 3. ? vec2(.42857, 0.) * mm.z : vec2(0.);
    vec2 v = (z + .5 * s - mv) * s + sep; float d = carta(v, l), f = max(d, -d - .075), ds = carta(v + so * s, l); ds = max(ds, -ds - .075);
    vec3 k = mix(forma * (1. - .1 * nit * mod(i, 2.)), suya, dos);
    vec2 ma = abs(fract(v * 14. + .5) - .5) / 14. * S, lg = mix(vec2(.018), vec2(.036), step(abs(fract(v * 7. + .5) - .5), vec2(.2))); ma = smoothstep(vec2(px * 1.5), vec2(0.), ma) * smoothstep(vec2(pz), vec2(-pz), v.yx - lg); k = mix(k, mix(tinta, papel, dos), max(ma.x, ma.y) * .6 * nit); // marcas de regla: 3 y 4 partes
    c *= 1. - .3 * smoothstep(.02, -.01, ds) * lleno * step(0., f) * nit; c = mix(c, k, smoothstep(pz, -pz, f) * lleno * (1. - .4 * br)); }
  // el angulo que se abre a los dos lados de la bisectriz
  if (abs(abre) > .005 && abs(abre) < 3.14) { float r = length(q), e = abs(mod(atan(q.x, q.y) - rumbo + PI, TAU) - PI), d = (e - abs(abre)) * r;
    if (abre > 0.) c = mix(c, mix(c, min(forma * vec3(.85, 1.15, 1.6), vec3(.2, .42, 1.3)), .6) + acento * .3 * tz(abs(fract(lejos / .035) - .5) * .035, .0009), smoothstep(px, -px, d)); else { c *= 1. - .25 * smoothstep(-.05, 0., d); c = mix(c, bloque2, smoothstep(-px, px, d)); } }
  // el cianotipo se pinta a brocha, una pasada por medio tiempo, ahora hacia un lado y ahora hacia el otro. En los bordes de la hoja la brocha va casi seca
  if (bruma > 0.) { float v = ruido(vec2(p.x * 1.6 + 3., p.y * 40.)), lisa = 1.;
    if (bruma < 2.) { float al = max(2. * (C.y - s0), .1) / 4., f = (2. * C.y - s0 - p.y) / al + .12 * sin(p.x * 7.) + .08 * sin(p.x * 17. + 1.), k = clamp(floor(f), 0., 3.), j = f - k; lisa = mix(brocha(p, an, k), brocha(p, an, clamp(k + (j > .5 ? 1. : -1.), 0., 3.)), clamp(.5 - .5 * min(abs(j), abs(1. - j)) * al / px, 0., .5)); }
    c *= 1. - .25 * exp(-max(raja, 0.) * 40.) * (1. - azul); // la hoja azul da sombra en la crema que asoma
    c = mix(c, c * (.94 + .12 * v), br * azul); c = mix(c, vec3(.94, .93, .88), br * azul * (1. - lisa * mix(.78, 1., smoothstep(-.02, .14, min(p.x, an - p.x) - .05 * ruido(vec2(p.x * 2.5, p.y * 90.)))))); }
  return c * ${HUNDE};
}`,

  // los bloques van rayados a 45 grados, como el corte de una pieza. Cada medio tiempo la luz salta a la raya siguiente
  trama: `
vec3 trama(vec2 p, float v){ float u = (p.x + p.y) * 2., r = abs(fract(u + .5) - .5) * .3536, k = mod(floor(u) - floor(tiempo * 2.), 8.), l = step(k, .5);
  vec3 c = mix(bloque2, bloque, clamp(.45 + .07 * p.y, 0., 1.)); c += (bloque * .26 + .016) * l * (1. - .6 * calma); return mix(c, borde, smoothstep(px * 1.2, 0., r - .012) * (.1 + .12 * l)) * ${HUNDE}; }`,

  // el suelo es una regla: una raya por casilla y una larga cada cuatro, que son un tiempo. Debajo, una plantilla de dibujo con los huecos de las seis figuras del juego
  piso: `
vec3 losas(vec2 p, float h){ vec3 t = max(linea, cielo), c = mix(piso2, piso, smoothstep(0., 2.4, h)); float g = px, u = abs(fract(p.x + .5) - .5), u2 = abs(fract(p.x * 2. + .5) - .5) / 2., u4 = abs(fract(p.x / 4. + .5) - .5) * 4.;
  if (h > 1.25) { float f = floor((sqrt(2.89 + 1.2 * (h - .9)) - 1.7) / .6), x = p.x / 4. + .5 * mod(f, 2.), m = mod(floor(x) + f * 2., 6.), r = .42 + .2 * f; // fila f: cada una mas alta y con huecos mas grandes
    vec2 z = vec2((fract(x) - .5) * 4., 1.9 + f * (2. + .3 * f) - h), w = abs(fract(vec2(p.x, h) * 2.) - .5) / 2.; float d = m > 4.5 ? length(z) - r : sdPoli(z, m < 3.5 ? 3. + m : 8., r), ve = exp(-.22 * f);
    c = mix(c, mix(piso * .7, t, smoothstep(g, 0., min(w.x, w.y) - .002) * .1), smoothstep(g, -g, d) * .8 * ve); c = mix(c, t, smoothstep(g, 0., abs(d) - .016) * .3 * ve); }
  c = mix(c, t, smoothstep(g, 0., abs(h - 1.25) - .012) * .22);
  float k = max(smoothstep(g, 0., u2 - .012) * step(h, .26) * .4, max(smoothstep(g, 0., u - .018) * step(h, .45) * .6, smoothstep(g, 0., u4 - .035) * step(h, .9))); return mix(c * ${HUNDE}, t, k * (.68 + .27 * bombo)); }`,

  // el propio nivel va acotado como un plano: medidas bajo las islas y ejes en las sierras
  adorna(N, nv) {
    for (const o of [...nv.o]) { const mov = { mv: o.mv, an: o.an, sal: o.sal }, [su, te] = N.tramo(nv.b(o.x)), a = o.y - o.h / 2, x0 = o.x - o.w / 2, x1 = o.x + o.w / 2;
      if (o.t === 'bloque' && o.w >= 3 && o.h <= 1.2 && a > su + 1.4 && (te === null || a + o.h < te - .2)) { const q = { c: 'borde', a: .5, capa: -1, sal2: 1, ...mov }, y = a - .62; N.deco('linea', o.x, y, { w: o.w, h: .035, ...q }); for (const x of [x0, x1]) { N.deco('linea', x, a - .45, { w: .8, h: .03, rot: 1, ...q }); N.deco('linea', x, y, { w: .36, h: .06, rot: .5, ...q, a: .8 }); } }
      if (o.t === 'sierra') for (const r of [0, 1]) N.deco('linea', o.x, o.y, { w: o.s * 2 + 1.1, h: .035, rot: r, c: 'borde', a: .45, capa: -1, ...mov }); }
  },

  detras(G) {
    // medidas de la pantalla en casillas (con la cámara girada sobra margen y hay que descontarlo)
    const { cam, p, mus, b, ba } = G, s = abs(sin(cam.rot)), c = cos(cam.rot), A = G.x1 - G.x0, B = G.y1 - G.y0 - 2, det = 2 - c + s, w = (A * (2 - c) - B * (1 - c)) / det, h = (B * (1 + s) - A * s) / det, an = w / h;
    F = G.fig; T = G.T; V.h = h; V.x = cam.x - w / 2; V.y = cam.y - h / 2;
    const br = min(1, val(anima.bruma, ba)), doble = val(anima.doble, ba), obra = val(anima.obra, ba), abre = val(anima.abre, ba), nit = 1 - br, mov = G.calma ? .2 : 1, dos = doble > .999, raja = doble > 1e-4 && !dos, sil = br > .5 && !raja;
    blando = max(G.calma ? 1 : 0, raja ? 0 : br);
    // el dibujo se centra en lo que dejan libre el suelo y el techo. El bombo lo sacude: retroceso seco de la raya y del cuadrado
    const pie = lim(.5 + (G.suelo - cam.y) / h, -.05, .45), tope = G.techo == null ? 1 : lim(.5 + (G.techo - cam.y) / h, pie + .1, 1), tb = .5 * (1 - sqrt(mus.bombo)), gol = exp(-9 * tb) * sin(24 * tb) * mov, R = val(baile.tam, ba) * min(.38, an * .46, .9 * (tope - pie));
    const g = val(baile.base, ba) + val(baile.vaiven, ba) * mez(vuelta(b, 4), vuelta(b, 2), val(baile.prisa, ba)) * (G.calma ? .5 : 1) + .05 * gol, cx = V.cx = an * .5 + val(baile.centro, ba) * .16 * max(an - .9, 0), cy = V.cy = (pie + tope) / 2, ux = V.ux = sin(g), uy = V.uy = cos(g); V.co = dos ? .05 * mov * desliza(b) : 0;
    anima.rumbo[0][1] = g; anima.radio[0][1] = R * (1 + .03 * gol); anima.cx[0][1] = cx; anima.cy[0][1] = cy; TINTA[0] = p.forma2; TINTA[1] = doble > 1e-4 ? p.forma : p.forma2; // a cada lado, su tinta
    const f1 = max(.018, 1.1 / cam.px) / h, f2 = f1 * 1.5, e = min(1, an * 1.5); hecho = obra * TRAZOS;
    // la rueda graduada, que se traza en cuatro cuartos
    const r1 = R * 1.03, a0 = .8 - .2 * br, kr = (pz(3) + pz(4) + pz(5) + pz(6)) / 4, ga = raja ? doble * PI / 2 : PI / 2;
    if (kr < 1) { if (kr > 0) fig(T.arco, cx, cy, r1 + f1, r1 + f1, -PI * kr, PI * kr, f1 * h, p.forma2, a0); } else if (raja) { fig(T.arco, cx, cy, r1 + f1, r1 + f1, -g, ga, f1 * h, TINTA[1], a0); fig(T.arco, cx, cy, r1 + f1, r1 + f1, PI - g, PI - ga, f1 * h, TINTA[0], a0); } else for (let q = -1; q < 2; q += 2) fig(T.arco, cx + ux * V.co * q, cy + uy * V.co * q, r1 + f1, r1 + f1, -(g + q * PI / 2), PI / 2, f1 * h, TINTA[q > 0 ? 1 : 0], a0);
    for (let i = 0; i < 36; i++) { const q = i * TAU / 36, l = i % 9 ? i % 3 ? .018 : .03 : .05, x = sin(q), y = cos(q), k = lim(kr * 36 - i, 0, 1); if (k > 0) rayaC(x * r1, y * r1, x * (r1 + l * k), y * (r1 + l * k), i % 9 ? f1 * .8 : f1, raja ? TINTA[abs(mod(q - g + PI, TAU) - PI) < ga ? 1 : 0] : null, a0); }
    // el cuadrado y los cartabones, perfilados; en la entrada se trazan de uno en uno
    const S = 1.41421 * R * (1 + .03 * gol), fi = PI / 4 - g, cf = cos(fi) * S, sf = sin(fi) * S, t = mod(b, 8), baila = nit * lim(obra - 1, 0, 1) * lim(3 - obra, 0, 1), sep = .047 * pega(mus.caja) * mov + br * (.045 - .035 * cos(b * .7854)) * (1 - doble), m2 = (seco(t - 1) - seco(t - 5)) * baila, m3 = (seco(t) - seco(t - 5.5)) * baila, m4 = (seco(t - 1.5) - seco(t - 4)) * baila, ac = (dos ? 1 : .85) * nit; let lx = 0, ly = 0, traza = 0;
    if (ac > .01 && obra > 1) for (let i = 0; i < 4; i++) { const x0 = i < 2 ? -.5 : .5, y0 = i % 3 ? .5 : -.5, x1 = i % 3 ? .5 : -.5, y1 = i < 2 ? .5 : -.5; rayaC(cf * x0 - sf * y0, sf * x0 + cf * y0, cf * x1 - sf * y1, sf * x1 + cf * y1, f1, null, ac * lim(obra - 1, 0, 1)); }
    if (ac > .01) for (let i = 0; i < 4; i++) { const sx = i === 1 || i === 2 ? -1 : 1, sy = i < 2 ? 1 : -1, la = i % 2 ? .57143 : .42857, lb = 1 - la, vx = -.5 * sx + (i === 2 ? -.57143 * m3 : i === 3 ? .42857 * m4 : 0) - sx * sep, vy = -.5 * sy + (i === 1 ? .57143 * m2 : i === 2 ? -.42857 * m3 : 0) - sy * sep;
      for (let j = 0; j < 6; j++) { const k = lim(pz(7 + i * 2 + (j > 2 ? 1 : 0)) * 3 - j % 3, 0, 1); if (k <= 0) break; const z = j < 3 ? 1 : .475, I = .14286 * (1 - z), q = j % 3, ax = q === 1 ? la * z : 0, ay = q === 2 ? lb * z : 0, bx = q === 0 ? la * z : 0, by = q === 1 ? lb * z : 0, x0 = vx + sx * (I + ax), y0 = vy + sy * (I + ay), x1 = mez(x0, vx + sx * (I + bx), k), y1 = mez(y0, vy + sy * (I + by), k); lx = cf * x1 - sf * y1; ly = sf * x1 + cf * y1; traza = 1; rayaC(cf * x0 - sf * y0, sf * x0 + cf * y0, lx, ly, f1, null, ac); } }
    // la bisectriz: una raya fina y, encima, eje de raya y punto
    const D = S * .70711, largo = 1.2 * (pz(0) + pz(1) + pz(2)) / 3; if (largo > 0) raya(cx - ux * largo, cy - uy * largo, cx + ux * largo, cy + uy * largo, f1 * .7, p.forma2, .5); for (let i = -5; i < 5; i++) for (let j = 0; j < 2; j++) { const a = i * .24 + (j ? .205 : 0), z = a + (j ? .004 : .17); if (abs(a) < largo) raya(cx + ux * a, cy + uy * a, cx + ux * z, cy + uy * z, f2, (dos || obra > 2.5) && abs(a + .1) < D ? p.bloque : p.acento, .95); }
    // la cota viva: mide en cada momento lo que levanta el cuadrado (o, en vertical, lo que ocupa a lo ancho)
    if (obra > 1 && br < .5) { const k = lim(obra - 1, 0, 1) * .75, v = abs(ux) > uy, sg = ux > 0 ? 1 : -1, ax = v ? uy * sg * D : ux * D, ay = (v ? abs(ux) : uy) * D, W2 = .011, lados = an > 1.1;
      if (lados) { const x = min(r1 + .1, an - .045 - cx); rayaC(x, -ay, x, ay, f1 * .8, null, k); for (let q = -1; q < 2; q += 2) { rayaC(ax * q + .03, ay * q, x + .02, ay * q, f1 * .6, null, k * .6); rayaC(x - W2, ay * q - W2, x + W2, ay * q + W2, f2, null, k); } }
      else if (cy + r1 + .09 < tope) { const y = r1 + .07; rayaC(-ay, y, ay, y, f1 * .8, null, k); for (let q = -1; q < 2; q += 2) { rayaC(ay * q, -ax * q + .02, ay * q, y + .015, f1 * .6, null, k * .5); rayaC(ay * q - W2, y - W2, ay * q + W2, y + W2, f2, null, k); } } }
    // los lados del ángulo y las marcas de ángulos iguales
    const ab = raja ? ga : abs(abre); if (ab > .02 && ab < 3.1) for (let q = -1; q < 2; q += 2) { raya(cx, cy, cx + sin(g + q * ab) * 2, cy + cos(g + q * ab) * 2, f2, p.acento, .95); fig(T.arco, cx, cy, .2, .2, -(g + q * ab / 2), max(.01, ab / 2 - .03), f1 * h, p.acento, .9); }
    // el compás que traza la rueda
    if (kr > 0 && kr < 1) { const q = kr * TAU, x = sin(q) * r1, y = cos(q) * r1, vx = x * .5 - y * .62, vy = y * .5 + x * .62; raya(cx, cy, cx + vx, cy + vy, .008 * e, LATA, .95); raya(cx + x, cy + y, cx + vx, cy + vy, .008 * e, LATA, .95); raya(cx + vx, cy + vy, cx + vx * 1.16, cy + vy * 1.16, .006 * e, LATA, .95); fig(T.disco, cx + vx, cy + vy, .024 * e, .024 * e, 0, 0, 0, AMARILLO, 1); fig(T.disco, cx, cy, .009, .009, 0, 0, 0, AMARILLO, 1); }
    // el lápiz: primero dibuja; después toca la melodía, corriendo por la bisectriz hasta la altura de la nota y picando el papel
    if (obra > 0) { const toca = obra >= 1, dn = toca ? (.05 + .36 * mus.nota) * min(e, lim(((tope - pie) / 2 - .1) / .28, .2, 1)) : min(largo, .3), x = cx + (traza && !toca ? lx : ux * dn), y = cy + (traza && !toca ? ly : uy * dn), r = (.012 + .035 * (1 - mus.pulso)) * e; if (toca) fig(T.disco, x, y, r, r, 0, 0, 0, p.acento, 0, mus.pulso * .9 + .001, f2 * h); lapiz(x, y, g + .6 + .12 * mus.pulso * mov, e, toca ? .03 * (1 - mus.pulso) * e : .004, sil); }
  }
});
})();
