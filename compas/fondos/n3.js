// Tangente: una máquina de una sola correa. Lo redondo es rueda y lo recto es tangente. El motivo es siempre el mismo, cinco franjas que engordan de 1 a 5: en la cinta, en las ruedas, en los rodillos del suelo.
(() => {
const m = { entrada: 0, estrofa: 16, subida: 32, drop: 44, calma: 60, drop2: 76, final: 100 }; // momentos de la canción
const otra = m.drop2 - Math.min(8, (m.drop2 - m.calma) / 2), doble = (m.drop2 + m.final) / 2; // la segunda subida, al final de la calma; y la mitad del segundo drop
const { PI, hypot, atan2, sqrt, cos, sin, abs, max, min, round } = Math, TAU = PI * 2, n = v => { const s = (+v).toFixed(4); return s.includes('.') ? s : s + '.'; };

// ---------- medidas de la correa, en altos de pantalla
const LEJOS = .8, CERCA = 1.35, FINA = .65, medioAncho = c => .0045 + .1455 * c; // encuadre de la estrofa y del drop; anchura de la cinta en la estrofa (el hilo es 0 y la cinta entera 1)
const CORRE = .045; // lo que corre la correa por cada casilla que se avanza (el suelo corre el doble)

// enhebra la correa por unas ruedas [x, y, radio, sentido], medidas desde el foco, y devuelve sus rectas (tangentes a dos ruedas) y sus arcos. Sentido 1: el centro queda a la izquierda
function enhebra(R) {
  const T = [], A = []; let s = 0, ant = null;
  for (let i = 0; i < R.length - 1; i++) {
    const [x, y, r, o] = R[i], [x2, y2, r2, o2] = R[i + 1], dx = x2 - x, dy = y2 - y, D = hypot(dx, dy), ex = dx / D, ey = dy / D, k = (o2 * r2 - o * r) / D, l = sqrt(1 - k * k), ux = ex * l + ey * k, uy = ey * l - ex * k;
    if (i) { const a0 = atan2(-o * ant.ux, o * ant.uy), a1 = atan2(-o * ux, o * uy), g = ((o * (a1 - a0)) % TAU + TAU) % TAU; A.push({ x, y, r, o, a0, g, s }); s += g * r; }
    const t = { x: x + o * r * uy, y: y - o * r * ux, ux, uy, l: D * l, s }; T.push(t); s += t.l; ant = t;
  }
  return { T, A, l: s };
}
const COR = enhebra([[-2.4, .45, 0, 1], [-.92, .62, .20, -1], [0, .43, .28, 1], [.86, .80, .20, -1], [2.4, .2, 0, 1]]), AGUJA = COR.T[2].s + .05; // AGUJA: donde se perfora cada nota
// la correa en GLSL, sin bucles: D, a qué distancia queda a un lado o al otro; S, a qué altura de la correa
const glCorrea = `void correa(vec2 q, out float D, out float S){ D = 9.; S = 0.; vec2 v; float s, d, r;\n` + COR.T.map(t => `  v = q - vec2(${n(t.x)}, ${n(t.y)}); s = dot(v, vec2(${n(t.ux)}, ${n(t.uy)})); d = dot(v, vec2(${n(-t.uy)}, ${n(t.ux)})) + cuerda * sin(PI * clamp(s / ${n(t.l)}, 0., 1.)); if (s > 0. && s < ${n(t.l)} && abs(d) < abs(D)) { D = d; S = ${n(t.s)} + s; }\n`).join('') + COR.A.map(a => `  v = q - vec2(${n(a.x)}, ${n(a.y)}); r = length(v); s = mod(${n(a.o)} * (atan(v.y, v.x) - ${n(a.a0)}), TAU); d = ${n(a.o)} * (${n(a.r)} - r); if (s < ${n(a.g)} && abs(d) < abs(D)) { D = d; S = ${n(a.s)} + s * ${n(a.r)}; }\n`).join('') + '}';
// y en JS: el punto de la correa a la altura s, apartado d hacia la izquierda
const Q = [0, 0]; function punto(s, d) {
  for (const t of COR.T) if (s >= t.s && s < t.s + t.l) { const u = s - t.s; Q[0] = t.x + t.ux * u - t.uy * d; Q[1] = t.y + t.uy * u + t.ux * d; return true; }
  for (const a of COR.A) if (s >= a.s && s < a.s + a.g * a.r) { const g = a.a0 + a.o * (s - a.s) / a.r, r = a.r - a.o * d; Q[0] = a.x + cos(g) * r; Q[1] = a.y + sin(g) * r; return true; }
  return false;
}

// ---------- el engranaje: ruedas que se tocan, con los dientes encajados. Cada una cuelga de otra: [de cuál, hacia dónde (grados), dientes]
const DIENTE = .0205, ENG = []; for (const [de, g, d] of [[-1, 90, 20], [0, 153, 12], [1, 196, 10], [0, 40, 9], [3, -62, 10]]) {
  const a = g * PI / 180, r = d * DIENTE; if (de < 0) { ENG.push({ x: .06, y: r, r, d, o: -1, f: 0 }); continue; } const p = ENG[de], l = p.r + r;
  ENG.push({ x: p.x + cos(a) * l, y: p.y + sin(a) * l, r, d, o: -p.o, f: (((-d * (a + PI) / TAU - p.d * a / TAU - p.f) % 1) + 1) % 1 });
}

// ---------- los papeles. cielo y cielo2: el papel y su segundo tono · forma y forma2: las dos tintas de la máquina · luz: lo que revienta antes del drop · en los claros, negro es lo que mata
const PALETAS = {
  noche: { cielo: '#0b0e07', cielo2: '#11150a', forma: '#1b230d', forma2: '#587612', luz: '#c8f51e', bloque: '#1d2711', bloque2: '#0f150a', borde: '#c8f51e', piso: '#070a04', piso2: '#1a2411', linea: '#e9ffc2', peligro: '#050703', peligro2: '#fbffee', acento: '#c8f51e' },
  musgo: { cielo: '#14210c', cielo2: '#19290f', forma: '#264013', forma2: '#688f15', luz: '#d2ff2e', bloque: '#2c4717', bloque2: '#16260c', borde: '#c8f51e', piso: '#0a1206', piso2: '#1f3410', linea: '#e9ffc2', peligro: '#050703', peligro2: '#fbffee', acento: '#c8f51e' },
  carbon: { cielo: '#060705', cielo2: '#171b11', forma: '#1f2518', forma2: '#525c46', luz: '#c8f51e', bloque: '#1e2318', bloque2: '#0c0e09', borde: '#e8f0d4', piso: '#040503', piso2: '#1a1e14', linea: '#f4fbe2', peligro: '#030402', peligro2: '#ffffff', acento: '#c8f51e' },
  lima: { cielo: '#c8f51e', cielo2: '#bfef0e', forma: '#b8ec04', forma2: '#f8ffdc', luz: '#fbffe9', bloque: '#9bcc08', bloque2: '#91c000', borde: '#0c1104', piso: '#0c1104', piso2: '#3d5400', linea: '#0c1104', peligro: '#000000', peligro2: '#406300', acento: '#0c1104' },
  menta: { cielo: '#dff7e6', cielo2: '#d8f3e0', forma: '#b9e3c8', forma2: '#8cc9a6', luz: '#ffffff', bloque: '#94cfaf', bloque2: '#82c2a0', borde: '#12382b', piso: '#bfe6cd', piso2: '#a9d9bb', linea: '#12382b', peligro: '#010f0a', peligro2: '#2f6b50', acento: '#12382b' },
  hueso: { cielo: '#060705', cielo2: '#171b11', forma: '#23291a', forma2: '#68735a', luz: '#f2f6e3', bloque: '#1e2318', bloque2: '#0c0e09', borde: '#e8f0d4', piso: '#040503', piso2: '#1a1e14', linea: '#f4fbe2', peligro: '#030402', peligro2: '#ffffff', acento: '#c8f51e' },
  papel: { cielo: '#f2f6e3', cielo2: '#e8f5b8', forma: '#c8f51e', forma2: '#fbffee', luz: '#ffffff', bloque: '#9bcc08', bloque2: '#91c000', borde: '#0c1104', piso: '#0c1104', piso2: '#4e6c00', linea: '#0c1104', peligro: '#000000', peligro2: '#406300', acento: '#0c1104' },
  acido: { cielo: '#c8f51e', cielo2: '#bfef0e', forma: '#b8ec04', forma2: '#fbffee', luz: '#ffffff', bloque: '#9bcc08', bloque2: '#91c000', borde: '#0c1104', piso: '#0c1104', piso2: '#4e6c00', linea: '#0c1104', peligro: '#000000', peligro2: '#406300', acento: '#0c1104' }
};
// cuánto hay ahora en pantalla de un papel (0 a 1): cada uno lleva sus propias figuras
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255), muestra = Object.fromEntries(Object.entries(PALETAS).map(([k, p]) => [k, [...hex(p.cielo), ...hex(p.luz)]]));
const hay = (p, k) => { const a = p.cielo, l = p.luz, b = muestra[k]; return max(0, 1 - 25 * hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], l[0] - b[3], l[1] - b[4], l[2] - b[5])); };

// ---------- las últimas notas de la melodía: cuándo, dónde y a qué altura sonaron
const NT = 48, nT = new Float32Array(NT).fill(-99), nX = new Float32Array(NT), nH = new Float32Array(NT); let nk = 0, nu = -99, nb = 0;
function apunta(b, x, M) { if (b < nb - .01) { nT.fill(-99); nu = -99; } nb = b; if (M.pulso > .01) { const t = b - .6 * (1 - sqrt(M.pulso)); if (t > nu + .05) { nk = (nk + 1) % NT; nT[nk] = nu = t; nX[nk] = x; } if (b - nu < .2) nH[nk] = M.nota; } }

Niveles.viste('n3', {
  momentos: m, paletas: PALETAS,
  colores: [[0, 'noche'], [m.estrofa, 'musgo', 4], [m.subida, 'carbon', 2], [m.drop, 'lima', 0], [m.calma, 'menta', 1.5], [otra, 'hueso', 0], [m.drop2, 'papel', 0], [doble, 'acido', 0], [m.final, 'noche', .3]],
  anima: {
    traza: [[0, .17], [0, 1, m.estrofa * .75]],                                                                      // cuánta correa se ha dibujado
    cinta: [[0, 0], [m.estrofa, FINA, 6], [m.drop, 1, 0], [m.calma, 0, 1.5]],                                        // de hilo a cinta de cinco franjas
    aprieta: [[0, 0], [m.subida, 1, m.drop - m.subida], [m.drop, 0, 0], [otra, 1, m.drop2 - otra], [m.drop2, 0, 0]], // se añaden franjas y anillos, y las tangentes se doblan
    boca: [[0, 0], [m.drop - .3, 1, .3], [m.drop, -1, 0], [m.drop, 0, .8], [m.drop2 - .3, 1, .3], [m.drop2, -1, 0], [m.drop2, 0, 1]], // de 0 a 1, la luz revienta desde el eje; de -1 a 0, asoma la máquina
    solo: [[0, 0], [m.calma, 1, 1.5], [m.drop2, 0, 0]],                                                              // la calma: un círculo y una tangente
    engrana: [[0, 0], [m.drop2, 1, 0]],                                                                              // el engranaje del segundo drop
    cerca: [[0, LEJOS], [m.subida, 1.5, m.drop - m.subida], [m.drop, CERCA, 0], [m.calma, 1, 3]],                    // encuadre
    junta: [[0, 0], [m.final, 1, 4]]                                                                                 // todos los círculos en uno
  },
  polvo: { n: 8 }, espejo: 0, vineta: .1, resp: .7, portada: 0,
  adorna(N, nv) { // las islas son cintas transportadoras: por debajo les asoma media rueda
    for (const o of nv.o.filter(o => o.t === 'bloque')) { const a = o.y - o.h / 2, r = min(o.w * .36, 1.5); if (a > N.tramo(nv.b(o.x))[0] + 1.4 && o.h <= 1 && o.w >= 3) for (const [k, c] of [[1, 'bloque'], [.74, 'bloque2'], [.5, 'bloque'], [.26, 'bloque2']]) N.deco('media', o.x, a - r * k / 2, { w: r * k * 2, h: r * k, rot: 2, c, a: .6, capa: -1, sal2: 1 }); }
  },
  fondo: `
float cuerda, cual, alto; // cuánto vibra la correa con la caja; en qué franja cae lo último que se ha medido; altura sobre el suelo
${glCorrea}
vec2 hacia(float g){ return vec2(cos(g), sin(g)); }
float salto(float x){ return floor(x) + smoothstep(.75, 1., fract(x)); } // de uno en uno, sin quedarse a medias
// franjas de dos tintas: 0 o 1, suavizadas; antes de hacer aguas se funden en un tono medio. a: cuánto cambia x por píxel; ancho: parte de tinta
float raya(float x, float a, float ancho){ float t = abs(fract(x) - .5) * 2.; return mix(smoothstep(1. - ancho - a * 1.5, 1. - ancho + a * 1.5, t), ancho, smoothstep(.2, .45, a)); }
// N franjas que engordan, de 1 a N: u va de 0 a 1 a lo ancho. a: cuánto cambia u por píxel
float franjas(float u, float a, float N, float ancho){ float j = 4. * N * (N + 1.), k = sqrt(1. + j * clamp(u, 0., 1.)); cual = k * .5; return raya(cual, a * j * .25 / k, ancho); }
// la franja de la nota que suena: las agudas, la pequeña; las graves, la grande
float tocada(){ return pulso * (1. - .5 * calma) * (1. - cual * .14) * smoothstep(.55, .45, abs(cual - 1. - floor((1. - nota) * 4.99))); }
// círculos que nacen en el punto «a» y acaban en el borde de una rueda de radio r: 0 en el punto, 1 en el borde. g: cuánto cambia por píxel
float anillos(vec2 v, float r, vec2 a, out float g){ vec2 w = v - a; float k = r * r - dot(a, a), b = dot(w, a), t = (b + sqrt(b * b + dot(w, w) * k)) / k; g = px / max(r - dot(v - a * (1. - t), a) / max(t * r, .001), .001); return t; }
// una rueda dentada, encima de lo que haya. v: desde su centro; R: radio; D: dientes; o: sentido; f: fase de los dientes; s: lo que ha rodado
void rueda(inout vec3 c, vec2 v, float R, float D, float o, float f, float s){
  float d = length(v) - R, gi = o * s / R, r = R - .05, golpe = 1. - sqrt(min(bombo * (1. + calma), 1.)), g; if (d > px * 4.) return;
  float t = anillos(v, r, r * mix(.5, 0., junta) * hacia(gi), g), z = franjas(t, g, 5., .5 + (.3 - .22 * calma) * (1. - golpe) * smoothstep(.3, 0., abs(t - golpe * 1.2))); // el bombo es una onda del eje al borde
  vec3 q = mix(o < 0. ? forma : forma2, mix(o < 0. ? forma2 : forma, borde, tocada() * smoothstep(-.9, -.3, v.y / R)), z);
  q = mix(q, mix(forma2, mix(forma, borde, .1), raya(D * (atan(v.y, v.x) - gi) / TAU + f, D * px / (TAU * R), .5)), smoothstep(-g, g, t - 1.)); // los dientes
  float l = .0045 * smoothstep(-.01, .08, alto); // el contorno engorda con la caja y se afina junto al suelo, donde están los pinchos
  c = mix(c, mix(q, borde, smoothstep(-px, px, d + l * (1. + 1.4 * caja)) * smoothstep(-.01, .03, alto)), smoothstep(px, -px, d - l));
}
vec3 fondo(vec2 p, float suelo, float an){
  vec2 medio = vec2(an, 1.) * .5; p = rota(giro) * (p - medio) + medio; px *= 1.5; cuerda = caja * mix(.02, .012, cinta) * sin(tiempo * TAU * 3.);
  float E = cerca * mix(.72, 1., smoothstep(.5, 1.4, an)), w = ${n(medioAncho(0))} + ${n(medioAncho(1) - medioAncho(0))} * cinta, vaiven = .012 * sin(tiempo * TAU), fase = cam.x * ${n(CORRE)} + vaiven, g, t; vec3 c = cielo;
  // al fondo, una rueda inmensa que apenas se distingue del papel
  t = anillos(p - vec2(an * .3, suelo * .3 + .8), 1.25, .6 * hacia(-.5 - fase * .25), g); c = mix(c, cielo2, franjas(t, g, 5., .5) * step(t, 1.) * (1. - solo));
  // desde aquí se mide desde el foco, donde la máquina toca el suelo
  vec2 q = (p - vec2(an * .64, suelo > 0. ? suelo : suelo * .4)) / E, eje = vec2(0., mix(.28 + w, .44, solo)); px /= E; alto = q.y;
  if (engrana > .5) { // ---------- el engranaje: la rueda grande rueda de verdad por el suelo y mueve a las demás
    fase = cam.x / (max(10.5, (an < 1. ? 13.5 : 16.5) / an) * E) + vaiven; eje = vec2(${n(ENG[0].x)}, ${n(ENG[0].y)});
${[1, 2, 3, 4, 0].map(i => { const w = ENG[i]; return `    rueda(c, q - ${i ? `mix(vec2(${n(w.x)}, ${n(w.y)}), eje, junta)` : 'eje'}, ${n(w.r)}, ${n(w.d)}, ${n(w.o)}, ${n(w.f)}, fase);\n`; }).join('')}
  } else { // ---------- la máquina de la correa
    // la turbina: todas las tangentes de un círculo, 5, 10 y 20, que se abre desde el eje
    vec2 o = q - eje; float l = length(o), r0 = mix(.2, .25, solo), nt = aprieta < .26 ? 5. : aprieta < .74 ? 10. : 20.;
    c = mix(c, mix(cielo, cielo2, smoothstep(-px, px, l - r0) * raya(nt * (atan(o.y, o.x) + acos(min(r0 / l, 1.)) + fase * 2.) / TAU, nt * px / (TAU * sqrt(max(l * l - r0 * r0, 1e-5))), .5)), smoothstep(px, -px, l - min(aprieta * 4., 1.) * 2.5 + .01));
    // las ruedas: se busca la más cercana. W: radio, a qué altura la toca la correa, sentido y giro de partida
    vec2 z = q + vec2(0., .15 - w), v, V; vec4 W; float d, dm, D, S; // la correa siempre pisa el suelo
${COR.A.map((a, i) => `    d = length(v = z - vec2(${n(a.x)}, ${n(a.y)})) - ${n(a.r)}; ${i ? 'if (d < dm) ' : ''}{ dm = d; V = v; W = vec4(${n(a.r)}, ${n(a.s)}, ${n(-a.o)}, ${n([.7, 1.9, 3.2][i])}); }\n`).join('')}
    float hilo = smoothstep(.2, 0., cinta), llena = smoothstep(.5, 1., cinta), toca = smoothstep(0., .25, traza * ${n(COR.l)} - W.y), R = W.x - mix(w * .9 + .006, w + .014, smoothstep(.7, 1., cinta));
    t = anillos(V, R, R * .45 * hacia(W.w + W.z * fase / W.x), g); d = franjas(t, g, 5. + salto(4. * aprieta), .5);
    c = mix(c, mix(forma, mix(mix(mix(cielo2, forma2, .26 + .3 * toca), forma2, llena), borde, tocada() * toca * .9), d), smoothstep(g, -g, t - 1.) * (1. - solo));
    // la cinta, con un bulto que la recorre en cada tiempo; cuando es hilo, el bulto es una luz, más tenue abajo, donde se juega
    correa(z, D, S); float bulto = smoothstep(.28, 0., abs(fract(S / 1.4 + tiempo + ${n(((.5 - AGUJA / 1.4) % 1 + 1) % 1)}) - .5)) * (1. - .6 * calma), ve = smoothstep(0., -.01, S - traza * ${n(COR.l)}) * (1. - solo);
    c = mix(c, mix(forma2, luz, hilo * .45), franjas((D / w + 1.) * .5, px * .5 / w, 5. + salto(6. * aprieta), mix(.52 + .22 * bulto, 1., hilo)) * smoothstep(px, -px, abs(D) - w) * ve);
    c += luz * hilo * (ve * bulto * mix(.3, .9, smoothstep(.08, .4, alto)) * smoothstep(.014, 0., abs(D)) + (1. - solo) * 1.2 * smoothstep(.03, 0., length(vec2(D, S - traza * ${n(COR.l)}))));
    // el pespunte negro, que corre con ella
    c = mix(c, borde, smoothstep(px, -px, length(vec2(D - w - .018, max(abs(fract((S + fase) / .1) - .5) * .1 - .031, 0.))) - .0055) * smoothstep(.7, 1., cinta) * ve);
  }
  float e = length(q - eje) * .5; return mix(c, boca > 0. ? luz : cielo, boca > 0. ? smoothstep(px, -px, e - boca) : boca < 0. ? smoothstep(-px, px, e - 1. - boca) : 0.);
}`,
  trama: `
// un rodillo de N franjas que engordan, con el eje descentrado y girando
float rodillo(vec2 v, float r, float N, float gi){ vec2 a = r * .42 * vec2(cos(gi), sin(gi)), w = v - a; float k = r * r - dot(a, a), b = dot(w, a), t = (b + sqrt(b * b + dot(w, w) * k)) / k, j = 4. * N * (N + 1.), s = sqrt(1. + j * min(t, 1.)), da = px * j * .25 / (s * r * .6);
  return mix(smoothstep(.5 - da * 2., .5 + da * 2., abs(fract((s - 1.) * .5) - .5) * 2.), .5, smoothstep(.2, .45, da)) * smoothstep(px, -px, length(v) - r); }
vec3 trama(vec2 p, float v){ vec2 c = (floor(p * .5) + .5) * 2.; return mix(bloque2, bloque, rodillo(p - c, 1., 3., tiempo * .8 + azar2(c) * TAU)); }`,
  piso: `
// rodillos de dos casillas de radio, apilados al tresbolillo; se apagan hacia lo hondo y se encienden un poco con el bombo, menos cuanto más claros
vec3 losas(vec2 p, float h){ float j = floor(h / 3.4641), x = p.x / 4. + .5 * mod(j, 2.); vec2 v = vec2((fract(x) - .5) * 4., h - 2. - 3.4641 * j); if (dot(v, v) > 4. && j > 0.) { j -= 1.; x = p.x / 4. + .5 * mod(j, 2.); v = vec2((fract(x) - .5) * 4., h - 2. - 3.4641 * j); }
  return mix(piso, piso2 * (1. + .4 * bombo * (1. - piso2.g)), rodillo(v, 2., 5., tiempo * .9 + floor(x) * 1.7) * smoothstep(0., .5, h) * mix(1., .4, smoothstep(3., 11., h))); }`,
  detras(G) {
    const { fig, T, b, mus, p, cam } = G; apunta(b, cam.x, mus);
    // el mismo foco y la misma escala del fondo, en casillas: w y h son el ancho y el alto de la pantalla sin girar
    const S = abs(sin(cam.rot)), C = cos(cam.rot), a = G.x1 - G.x0, z = G.y1 - G.y0 - 2, k = 2 - C + S, w = (a * (2 - C) - z * (1 - C)) / k, h = (z * (1 + S) - a * S) / k, an = w / h, su = .5 + (G.suelo - cam.y) / h, fx = cam.x + an * .14 * h, fy = cam.y + ((su > 0 ? su : su * .4) - .5) * h, u = min(1, max(0, (an - .5) / .9)), e0 = h * (.72 + .28 * u * u * (3 - 2 * u));
    const menta = hay(p, 'menta'), solo = max(menta, hay(p, 'hueso')), lima = hay(p, 'lima'), cinta = lima || hay(p, 'musgo');
    // la calma: un círculo, una tangente que se mece encima sin resbalar, el punto en que se rozan y una onda por nota; a oscuras, más apagado, que ahí lo blanco es lo que mata
    if (solo > 0) {
      const r = .25 * e0, o = solo * (menta ? 1 : .6), y = fy + .44 * e0, g = PI / 2 + .22 * sin(b * PI / 16), x1 = fx + cos(g) * r, y1 = y + sin(g) * r; fig(T.disco, fx, y, r, r, 0, 0, 0, menta ? p.cielo2 : p.cielo, solo, p.borde, o * .85, .065, 0, 0, 0);
      fig(T.tramo, x1, y1, 2.5 * h, .03, g + PI / 2, 0, 0, p.borde, o * .7, p.borde, 0, 0, 0, 0, 0); fig(T.disco, x1, y1, .16, .16, 0, 0, 0, p.borde, o, p.borde, 0, 0, 0, 0, 0);
      for (let i = 0; i < NT; i++) { const e = (b - nT[i]) / 3, q = (.3 + .7 * nH[i]) * r; if (e >= 0 && e < 1) fig(T.disco, fx, y, q, q, 0, 0, 0, p.forma, 0, p.forma2, solo * (1 - e) * .8, .05, 0, 0, 0); }
    }
    // la cinta: cada nota la perfora en la franja de su altura, primero tinta y luego agujero, y se va con ella
    if (cinta > 0) {
      const E = (lima ? CERCA : LEJOS) * e0, l = medioAncho(lima ? 1 : FINA);
      for (let i = 0; i < NT; i++) {
        const e = b - nT[i], j = 1 + round((1 - nH[i]) * 4); if (e < 0 || e > 24 || !punto(AGUJA - (cam.x - nX[i]) * CORRE, ((4 * j * j - 1) / 60 - 1) * l) || abs(Q[0]) * E > w) continue;
        const r = l * .03 * j * E * (1 + .5 * max(0, 1 - e * 2)), x = fx + Q[0] * E, y = fy + (Q[1] - .15 + l) * E; fig(T.disco, x, y, r, r, 0, 0, 0, p.cielo, cinta, p.cielo, 0, 0, 0, 0, 0); if (e < 1) fig(T.disco, x, y, r, r, 0, 0, 0, p.borde, cinta * .45 * (1 - e), p.borde, 0, 0, 0, 0, 0);
      }
    }
  }
});
})();
