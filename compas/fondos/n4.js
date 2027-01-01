// Órbita: un atlas del cielo. Un planeta tallado en facetas, con sus anillos y cuatro lunas que dan la vuelta en
// 4, 8, 16 y 32 tiempos. La estrella viene de la derecha, estalla, pasa por detrás (el eclipse) y sale por el otro lado.
(() => {
const m = { entrada: 0, estrofa: 16, subida: 48, drop: 64, calma: 112, drop2: 144, final: 184 };

// malla de triángulos en la que están talladas todas las cosas: planeta, lunas y bloques
const MALLA = `
const vec2 HB = vec2(.5, .8660254), HC = vec2(-.5, .8660254);
float hexa(vec2 p){ p = abs(p); return max(p.x, dot(p, HB)); } // apotema del hexágono, con un vértice arriba, que pasa por p
float grada(float x, float w){ float i = floor(x + .5); return i - .5 + smoothstep(-w, w, x - i); } // escalones de uno en uno, con el canto suavizado
vec2 faceta(vec2 p, float w){ return (vec2(1., 0.) * grada(p.x, w) + HB * grada(dot(p, HB), w) + HC * grada(dot(p, HC), w)) / 1.5; } // centro del triángulo en el que cae p`;

// constelaciones: estrellas en una caja de -1 a 1 y qué estrella se une con cuál
const CIELO = [
  { p: [[0, .95], [-.16, .5], [.14, .48], [-.52, -.72], [.6, -.6], [.08, -.98]], l: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 5], [5, 4]] }, // el compás
  { p: [[0, .95], [.84, .44], [.78, -.5], [-.04, -.96], [-.82, -.46], [-.8, .5], [.02, -.04]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [6, 1], [6, 3], [6, 5]] }, // el cubo
  { p: [[1, .12], [-.9, .62], [-.5, .04], [-.74, -.5], [-.1, -.1]], l: [[1, 0], [0, 3], [3, 2], [2, 1], [2, 4], [4, 0]] }, // la nave
  { p: [[-1, -.06], [-.42, .12], [-.26, .58], [.24, .6], [.44, .14], [1, 0], [.4, -.34], [-.42, -.36]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [1, 4]] } // el platillo
];

Niveles.viste('n4', {
  momentos: m,
  paletas: {
    noche: { cielo: '#080a2b', cielo2: '#1b2466', forma: '#171d5e', forma2: '#68d3b8', luz: '#ffeed2', bloque: '#232b78', bloque2: '#0e113e', borde: '#a9f5dc', piso: '#080a28', piso2: '#1a2162', linea: '#a9f5dc', peligro: '#ee4a3a', peligro2: '#fff5e4', acento: '#7df0cd' },
    carta: { cielo: '#10175a', cielo2: '#235a8c', forma: '#1d2a7c', forma2: '#74dfc2', luz: '#fff0d6', bloque: '#26338c', bloque2: '#10164e', borde: '#b6fbe2', piso: '#0b0f3c', piso2: '#1d2f78', linea: '#b6fbe2', peligro: '#ee4a3a', peligro2: '#fff5e4', acento: '#7df0cd' },
    vispera: { cielo: '#15125a', cielo2: '#2a6a90', forma: '#232a82', forma2: '#78e2c5', luz: '#ff9a7c', bloque: '#2a3390', bloque2: '#12144e', borde: '#c4ffe9', piso: '#0c0e3c', piso2: '#21307c', linea: '#c4ffe9', peligro: '#ee4a3a', peligro2: '#fff5e4', acento: '#7df0cd' },
    menta: { cielo: '#35bb9b', cielo2: '#b2f3da', forma: '#4c58cc', forma2: '#cdf6ea', luz: '#fff7e4', bloque: '#2b2f8c', bloque2: '#15174e', borde: '#f1f0df', piso: '#14164c', piso2: '#2a2f86', linea: '#f1f0df', peligro: '#e03a2c', peligro2: '#14103f', acento: '#ffffff' },
    ocaso: { cielo: '#17165c', cielo2: '#3452a8', forma: '#161b5a', forma2: '#5c78c8', luz: '#ffefd8', bloque: '#1f2670', bloque2: '#0c0f3a', borde: '#f2efdc', piso: '#0a0c34', piso2: '#1a2160', linea: '#f2efdc', peligro: '#ee4a3a', peligro2: '#fff5e4', acento: '#ffefd8' },
    eclipse: { cielo: '#04051a', cielo2: '#0b0f38', forma: '#05061c', forma2: '#1a2258', luz: '#ffefd8', bloque: '#141a50', bloque2: '#080a28', borde: '#f2e8d2', piso: '#04051a', piso2: '#10153f', linea: '#f2e8d2', peligro: '#ee4a3a', peligro2: '#fff5e4', acento: '#ffefd8' },
    coral: { cielo: '#f4705a', cielo2: '#e4503e', forma: '#2fa79a', forma2: '#dcfff0', luz: '#fff0d8', bloque: '#2c2a8c', bloque2: '#15134a', borde: '#b8ffe6', piso: '#15123f', piso2: '#2c2a86', linea: '#b8ffe6', peligro: '#ffffff', peligro2: '#17103c', acento: '#ffffff' },
    alba: { cielo: '#141a62', cielo2: '#267c82', forma: '#22337f', forma2: '#84e9cb', luz: '#fff3dc', bloque: '#26338c', bloque2: '#10164e', borde: '#c4ffe9', piso: '#0b0f3c', piso2: '#1d3a78', linea: '#c4ffe9', peligro: '#ee4a3a', peligro2: '#fff5e4', acento: '#7df0cd' }
  },
  colores: [[0, 'noche'], [m.estrofa, 'carta', 6], [m.subida, 'vispera', 8], [m.drop, 'menta', .15], [m.calma, 'ocaso', 1], [m.calma + 1, 'eclipse', 2.5], [m.drop2, 'coral', .15], [m.final, 'alba', .6]],
  anima: {
    astro: [[0, 0], [m.estrofa, .42, m.subida - m.estrofa], [m.subida, .98, m.drop - m.subida], [m.drop, 1.5, .25], [m.calma, 1, 3], [m.final, 1.95, 3]], // por dónde va la estrella: 0 a la derecha, 1 justo detrás del planeta, 2 a la izquierda
    sol: [[0, .18], [m.estrofa, .34, 10], [m.subida, .62, m.drop - m.subida], [m.drop, 1, .25], [m.calma, .1, 2.5], [m.drop2 - 8, .5, 8], [m.drop2, 1.2, .25], [m.final, .34, 3]], // fuerza de la estrella y largo de su corona de rayos
    abre: [[0, .045], [m.estrofa, .24, 8], [m.subida, .36, m.drop - m.subida], [m.drop, .3, .4], [m.calma, .035, 3], [m.drop2, .44, .5], [m.final, .27, 4]], // cuánto se abren los anillos: 0 de canto, 1 de frente
    cerca: [[0, .5], [0, .62, m.estrofa], [m.estrofa, 1, 12], [m.subida, 1.2, m.drop - m.subida], [m.drop, .94, .25], [m.calma, 1.2, 3], [m.drop2, 1.06, .25], [m.final, .64, 4]], // lo cerca que está el planeta
    fila: [[0, 0], [m.drop2, 1, .75], [m.final, 0, 2]], // los planetas se alinean
    carta: [[0, .55], [m.estrofa, 1, 6], [m.subida, .35, 10], [m.drop, .6, .3], [m.calma, .45, 3], [m.drop2, 0, .3], [m.final, 1, 4]], // líneas finas de carta astronómica
    carga: [[0, 0], [m.subida, 1, 10], [m.drop, 0, .1], [m.drop2 - 8, 1, 8], [m.drop2, 0, .1]], // antes de cada drop, todo se aprieta contra la estrella
    estalla: [[0, 1], [m.drop - .5, 0, .01], [m.drop - .49, 1, 2.6], [m.drop2 - .5, 0, .01], [m.drop2 - .49, 1, 3]] // frente de luz que sale de detrás del planeta en cada drop: 0 en la estrella, 1 ya ha pasado
  },
  polvo: { n: 13 }, espejo: .3, vineta: .46, resp: .52, portada: 1,

  fondo: MALLA + `
float entre(float r, float a, float b, float w){ return smoothstep(a - w, a + w, r) * smoothstep(b + w, b - w, r); } // 1 entre a y b
float hilo(float d, float w){ return smoothstep(w * 1.5, w * .3, abs(d)); } // línea fina en d = 0
// punta de una rosa de los vientos de n puntas: a en vueltas, r distancia, l largo, w grueso. Devuelve (distancia al borde, lado)
vec2 punta(float a, float r, float n, float l, float w){ float t = (fract(a * n + .5) - .5) / n * TAU, g = r * t * (1. - t * t / 6.); return vec2(abs(g) - w * (1. - r / l), g); }
// piedra tallada: q en apotemas, n triángulos por lado, l de dónde viene la luz, g giro. Devuelve (claridad de la faceta, su centro)
vec3 piedra(vec2 q, float n, float w, vec3 l, float g){
  vec2 c = faceta(q * n, w * n) / n; vec3 k = vec3(c, sqrt(max(1.06 - dot(c, c), .03)));
  return vec3(clamp(max(dot(k, l), 0.) * 1.05 + .1 + .1 * sin(c.x * 4.3 + c.y * 2.1 + g) - .05 * c.y, 0., 1.), c);
}
vec3 fondo(vec2 p, float suelo, float an){
  p = vec2(an, 1.) * .5 + rota(giro) * (p - vec2(an, 1.) * .5);
  // con techo, el cielo entero se encoge para caber en el pasillo. pas: 1 si hay techo; alto: lo que mide el hueco; ky: cuánto encoge
  float pas = smoothstep(1.18, .95, techo), bajo = max(suelo, 0.), alto = max(min(techo, 1.) - bajo, .1), ky = mix(1., clamp(alto / .75, .2, 1.), pas), kz = mix(1., ky, .85);
  float hor = smoothstep(.7, 1.5, an), ver = mix(hor, smoothstep(.7, 1.5, an / max(alto, .1)), pas), dia = smoothstep(.8, .2, peligro2.g), fi = px * 1.35, go = sqrt(bombo), vivo = 1. - calma; // hor: 0 en pantallas verticales; ver: 0 si es vertical el hueco que queda. dia: 1 con las paletas claras (las de filo oscuro)
  float paso = floor(tiempo) + 1. - pow(1. - fract(tiempo), mix(4., 1., calma)); // los tiempos, a empujones
  float R0 = .235 * mix(.64, 1., ver) * cerca, R = mix(R0, min(R0, .36 * alto), pas), kp = R / R0;
  vec2 F = vec2(an * (mix(.55, .62, ver) + (1. - cerca) * .1 * ver + .03 * fila), mix(mix(.6, .605, ver) + (1. - cerca) * .05 - (cam.y - 2.75) * .004, bajo + alto * .52, pas)); // el planeta, de apotema R
  vec2 D = (1. - astro) * (astro < 1. ? mix(vec2(.17, .26), vec2(min(.56 * mix(1., kp, .6), an * .315), .27), ver) * vec2(1., ky) : mix(vec2(.22, -.24), vec2(.56, -.2), ver) * vec2(kp, ky)), S = F + D, q = p - F, s = p - S; // la estrella
  float r = length(q), rs = length(s), cer = smoothstep(.5, .0, length(D)), ecl = smoothstep(.34, .2, forma2.g);
  vec3 tinta = mix(luz, forma, dia);

  // cielo tallado en facetas enormes, inclinadas: cada una tira al tono de su centro
  vec2 ce = (rota(.36) * faceta(rota(-.36) * p * 2.1 + 5.2, px * 2.1) - rota(.36) * vec2(5.2)) / 2.1;
  vec3 c = mix(cielo2, cielo, pow(clamp((mix(p.y, ce.y, .4) - suelo) / max(mix(1., techo, pas) - suelo, .1), 0., 1.), .8));
  c = mix(c, mix(cielo2, luz, .75), .62 * mix(1., ky, .6 * dia) * min(sol, 1.) * exp(-mix(rs, length(ce - S), .45) / mix(1., ky, .95) * mix(5., 2.5, min(sol, 1.))));
  // estrellas fijas
  if (dia < 1.) { vec2 g = (q + vec2(cam.x * .0012, 0.)) * (16. - 2. * cerca) + 40., ig = floor(g); float az = azar2(ig), tam = px * (.2 + 1.5 * pow(azar(az * 7.), 3.));
    c += luz * (1. - dia) * (.25 + .7 * azar(az * 3.)) * step(.4, az) * smoothstep(tam + px, tam - px * .5, length(fract(g) - .15 - .7 * vec2(azar(az * 11.), azar(az * 17.))) / 15.); }
  // esfera graduada: 64 marcas, avanza una en cada tiempo y se estiran con la caja
  float dr = R * 2.05, da = carta * (1. - dia); if (da > 0. && r > dr - px * 3. && r < dr + .44 * R) { float gt = atan(q.x, q.y) / TAU * 64. - paso, im = floor(gt + .5), lar = (mod(im, 16.) < .5 ? .2 : mod(im, 4.) < .5 ? .125 : .065) * (1. + 1.1 * caja * vivo);
    c = mix(c, tinta, da * max(.5 * smoothstep(px * 1.6, px * .4, abs(gt - im) / 64. * TAU * r) * entre(r, dr, dr + lar * R, px), .3 * hilo(r - dr, px))); }

  // corona de la estrella, una rosa de los vientos: puntas largas con el bombo, medianas con la caja, cortas con la melodía
  float L = sol * mix(1.25, 1.9, ver); if (rs < L * 1.05) { float a = atan(s.x, s.y) / TAU + tiempo / 192., W = (.006 + .05 * sol * sol) * mix(.7, 1., ver) * kz, op = mix(.72, .92, dia) * mix(1., mix(.3, .5, dia), smoothstep(mix(.1, .2, dia), mix(.7, 1., dia), rs / kz)); vec3 os = mix(cielo2, luz, .42);
  vec2 d = punta(a + 1. / 24., rs, 12., L * (.32 + .1 * pulso), W * .8); c = mix(c, mix(luz, os, smoothstep(-fi, fi, d.y)), smoothstep(fi, -fi, d.x) * op);
  d = punta(a + 1. / 12., rs, 6., L * (.58 + .14 * caja), W * 1.2); c = mix(c, mix(luz, os, smoothstep(-fi, fi, d.y)), smoothstep(fi, -fi, d.x) * op);
  d = punta(a, rs, 6., L * (.92 + .12 * bombo), W * 1.5); c = mix(c, mix(luz, os, smoothstep(-fi, fi, d.y)), smoothstep(fi, -fi, d.x) * op); }
  // subida: hexágonos que se cierran sobre la estrella
  if (carga > 0.) for (float i = 0.; i < 3.; i++) { float f = fract(i / 3. - tiempo * .5); c = mix(c, luz, carga * hilo(hexa(s) - .06 - f * .6, px * 1.4) * (1. - f) * .8); }
  if (estalla < 1.) { float fe = 1. - (1. - estalla) * (1. - estalla), he = hexa(s.yx) - fe * 1.9; c = mix(c, luz * 1.15, (1. - fe) * smoothstep(fi, -fi, he) * smoothstep(-.34 * (1. - .6 * fe) - .02, 0., he) * mix(.9, .5, calma)); } // el estallido
  float ns = hexa(s) - (.014 + .056 * sol) * mix(.7, 1., ver) * kz * (1. + .1 * bombo); c = mix(c, luz * mix(1.35, 1.1, dia), smoothstep(fi, -fi, ns)); c = mix(c, mix(luz, forma, dia), hilo(ns - (.012 + .012 * sol) * kz, px * mix(1.2, 1., dia)) * (1. - .25 * dia));

  // el plano de los anillos, visto desde abajo. u: dónde cae el punto en ese plano, en apotemas del planeta; con u.y > 0 pasa por delante de él
  float gi = mix(.9, .3, ver) * (1. - .45 * pas * fila) * mix(1., -1., smoothstep(1.05, 1.45, astro)), co = sqrt(1. - abre * abre) / 13.; mat2 rg = rota(gi), ri = rota(-gi);
  vec2 qr = ri * q / R, u; float k = abre + qr.y * co, hay = smoothstep(.45, .62, k / abre); k = max(k, .3 * abre); u.y = qr.y / k; u.x = qr.x * (1. - u.y * co);
  float ro = length(u), pr = px / R / max(ro, .01), es = abre / (k * k), w = pr * length(vec2(u.x * (1. - u.y * co), (u.y - u.x * qr.x * co) * es)) + 1e-4, wt = pr * length(vec2(u.y, u.x * es)) + 1e-4; // w, wt: lo que mide un píxel en el plano, a lo ancho del anillo y a lo largo
  float ani = 0., vo = 1.2 + 11. * (1. - go), orb = (hilo(ro - 3.1, w) + hilo(ro - 4., w) + hilo(ro - 5.2, w)) * max(carta, fila) * mix(.26, .4, ver) * hay * smoothstep(.05, .16, abre); // órbitas
  float ond = entre(ro, vo - .5 - .5 * (1. - go), vo, w + .04) * go * hay * mix(.3, .46, dia) * vivo * smoothstep(.05, .16, abre); // el bombo: una ola de luz que sale del planeta por ese plano
  vec3 ca = luz; if (hay > 0. && ro > 1.36 - w && ro < 2.37 + w * 2.) {
    float ga = fract(atan(u.x, u.y) / TAU + paso / 48.) * 12., seg = smoothstep(-wt, wt, (abs(fract(ga) - .5) - .25) / 12. * TAU * ro);
    vec2 ls = normalize(vec2((ri * D).x, -.12 - .5 * cer)); float som = smoothstep(.05 + w, -w, abs(u.x * ls.y - u.y * ls.x) - 1.) * step(dot(u, ls), 0.) * (1. - dia) * (1. - ecl); // la sombra del planeta
    float b1 = entre(ro, 1.47, 1.8, w), b2 = entre(ro, 2.02, 2.28, w); ani = (entre(ro, 1.36, 1.42, w) * .4 + b1 * (.72 + .28 * seg) + entre(ro, 1.84, 1.9, w) * .5 + b2 * (.95 - .5 * seg) + entre(ro, 2.33, 2.37, w)) * hay * (1. - .75 * som) * mix(.62, .8 + .12 * dia, max(dia, ecl));
    // su color: la caja enciende un tramo sí y otro no; de día los demás se apagan a la vez y la luz total casi no cambia
    ca = mix(mix(forma2, luz, max(ecl, smoothstep(1.5, 2.3, ro))), forma, dia); float cj = caja * vivo, tr = max(b1 * (1. - seg), b2 * seg);
    ca = mix(ca * (1. - .18 * dia * cj * (1. - tr)), luz * 1.1, cj * (1. - .34 * dia) * tr);
  }

  // lunas: dan la vuelta en 4, 8, 16 y 32 tiempos. En el segundo drop se ponen en fila con el planeta y cada una se enciende en su tiempo del compás
  vec2 lF = vec2(0.), lB = vec2(0.), eje = rg * vec2(-1., 0.); // (claridad por opacidad, opacidad) de las que pasan por delante y de las que pasan por detrás
  if (qr.y > -3.9 * abre - .65 && qr.y < 9. * abre + .65) for (float i = 0.; i < 4.; i++) {
    float an4 = TAU * (tiempo / (4. * exp2(i)) + i * .31), ra = i < 1. ? 1.24 : 2.1 + 1.1 * i; vec2 po = vec2(cos(an4), sin(an4)) * ra;
    float f = 1. / (1. - po.y * co), en = step(abs(3. - i - mod(floor(tiempo + .01), 4.)), .1) * (1. - fract(tiempo)) * fila;
    vec2 sc = mix(F + rg * vec2(po.x, po.y * abre) * f * R, F + eje * R * (2.8 + .76 * i - .065 * i * i) * mix(.57, 1., hor), fila), z;
    float t = R * mix((i < 1. ? .1 : i < 2. ? .2 : i < 3. ? .17 : .32) * f, (.33 - .06 * i) * mix(.66, 1., hor), fila) * (1. + .14 * en), dl, ma; z = (p - sc) / t; dl = (hexa(z) - 1.) * t; ma = smoothstep(fi, -fi, dl - .004 * fila);
    if (dl < .012) { if (po.y > 0. && fila < .5) lF = mix(lF, vec2(0., 1.), smoothstep(fi, -fi, dl - .0055)); // las que pasan por delante llevan un cerco oscuro que las separa del planeta
      float cl = mix(piedra(z, 2., px / t, normalize(vec3((S - sc) / .3, .35 - .7 * ecl)), i + tiempo * TAU / 16.).x, 1., en * .85) * (.82 + .18 * dia) * (1. - .86 * ecl);
      cl = mix(cl, mix(.5, 1., fila), max(ecl * hilo(dl + px, px * 1.2), fila * smoothstep(-fi, fi, dl))); // en el eclipse son siluetas con el filo encendido; en fila llevan un cerco claro
      ma *= 1. - .4 * dia * (1. - fila); // de día, pálidas
      if (po.y > 0. || fila > .5) lF = mix(lF, vec2(cl, 1.), ma); else lB += (1. - lB.y) * ma * vec2(cl, 1.); // la de fuera tapa a la de dentro por delante, y al revés por detrás
    }
  }

  // de atrás adelante: mitad lejana de los anillos, luna lejana, planeta, mitad cercana, luna cercana
  float lejos = smoothstep(w, -w, u.y), dp = hexa(q) - R, fu = max(dp, 0.), cub = smoothstep(fi, -fi, dp), fuera = step(0., dp);
  c = mix(c, tinta, hilo(dot(q, vec2(eje.y, -eje.x)), px) * step(0., dot(q, eje)) * fila * .7);
  c = mix(c, tinta, orb * lejos); c = mix(c, ca, ani * lejos); c = mix(c, luz, ond * lejos); c = mix(c, mix(forma, luz, lB.x / max(lB.y, .001)), lB.y);
  // resplandor detrás del planeta; en el eclipse, la corona
  c += luz * fuera * (.03 + .15 * sol) * (1. - .6 * dia) * exp(-fu * 16.);
  if (ecl * fuera > 0.) { vec2 e6 = q / max(r, .001); float ve = ruido(e6 * (6.4 + fu * 3.) + 20. + tiempo * .06) * .55 + ruido(e6 * 15. + 50. - tiempo * .05) * .45, pi6 = .5 + .5 * (1. - 2. * pow(e6.x * (3. - 4. * e6.x * e6.x), 2.)); // cos 6a
    c += luz * ecl * (.5 * exp(-fu * 34.) + .42 * exp(-fu * mix(12., 4.5, pi6)) * (.15 + 1.1 * ve * ve)); }
  // el planeta: cada nota alumbra la franja de facetas que está a su altura
  if (cub > 0.) { vec3 lu = normalize(mix(vec3(D * vec2(2.4, 5.), mix(.5, mix(-1.3, .1, dia), cer)), vec3(-.55, .5, .35), dia * smoothstep(.6, .9, cer))), pk = piedra(q / R, 3., px / R, lu, tiempo * TAU / 16.);
    c = mix(c, mix(mix(forma, forma2, pk.x), forma2, mix(.52, .62, dia) * pulso * (1. - ecl) * smoothstep(.3, .0, abs(pk.z - mix(-.75, .75, nota)))), cub); }
  c = mix(c, mix(peligro, luz, .25), max(ecl, carga * cer) * hilo(dp, px * 1.3)); c = mix(c, forma, dia * hilo(dp - .011, px) * .8);
  c = mix(c, tinta, orb * (1. - lejos)); c = mix(c, ca, ani * (1. - lejos)); c = mix(c, luz, ond * (1. - lejos) * (1. - cub)); c = mix(c, mix(forma, luz, lF.x / max(lF.y, .001)), lF.y);
  // eclipse: un diamante de luz corre por el borde siguiendo la melodía
  if (ecl > 0.) { float na = mix(.62, -.12, nota) * TAU; vec2 ed = vec2(sin(na), cos(na)), dd = abs(q - ed * R / max(hexa(ed), .01));
    c += luz * ecl * (.25 + .75 * pulso) * (.9 * exp(-length(dd) * 46.) + .5 * exp(-dd.x * 130. - dd.y * 13.) + .5 * exp(-dd.y * 130. - dd.x * 13.)); }
  // bruma sobre el suelo y bajo el techo: donde se juega, el fondo se calla
  return mix(c, cielo2, (.6 - .45 * dia * cub) * max(smoothstep(suelo + .3 * ky, suelo, p.y), .7 * pas * smoothstep(techo - .2 * ky, techo, p.y)));
}`,

  trama: MALLA + `
// panal tallado: hexágonos de una casilla de alto, cada uno con sus seis caras
vec3 trama(vec2 p, float v){
  vec2 q = p.yx, s = vec2(1., 1.7320508), a = mod(q, s) - s * .5, b = mod(q - s * .5, s) - s * .5, g = dot(a, a) < dot(b, b) ? a : b; float n = azar2(floor((q - g) * 4. + .5));
  vec2 c = faceta(g * 2., px * 2.); float l = dot(c, vec2(.6, .35));
  vec3 k = mix(bloque2, bloque, clamp(.12 + .62 * v + .26 * l + .2 * (n - .5), 0., 1.)); k = mix(k, borde, .1 * smoothstep(px * 1.5, 0., .5 - hexa(g)));
  return k + borde * .14 * pulso * step(.84, azar(n + floor(tiempo) * .37)) * (1. - .5 * calma);
}`,

  piso: `
// el suelo es otro anillo visto casi de canto: bandas que se ensanchan al acercarse, con más brillo donde les da la estrella
vec3 losas(vec2 p, float h){
  float e = 1. + h * 1.5, g = log2(e) * 3.4, i = floor(g + .5), w = px * 7.4 / e, d = g - i, az = azar(i * 1.7 + 3.), x = (p.x + cam.x * (.14 + .12 * i)) / (5. + 4. * az) + az * 7., f = fract(x);
  vec3 c = mix(piso2, piso, smoothstep(0., 2.6, h)) * (1. + .5 * (mix(azar(i * 1.7 + 1.3), az, smoothstep(-w, w, d)) - .5));
  float br = exp(-pow((p.x - cam.x - 2.2) / 5., 2.)), tr = smoothstep(0., .3, f) * smoothstep(.62, .3, f); // brillo fijo y destello que corre por cada surco
  return mix(c, linea, (.08 + .16 * br + .22 * tr) * smoothstep(w * 1.6, w * .3, abs(d)) * exp(-h * .32)) + linea * .06 * bombo * exp(-h * 1.6);
}`,

  // adornos del camino: cada isla es una luna pequeña, con su casco tallado, su anillo y un satélite que lo recorre en cuatro tiempos
  adorna(N, nv) {
    const al = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(7), libre = (x, z, y) => { for (; x <= z; x += .5) if (N.y(Math.max(0, nv.b(x))) < y) return false; return true; }; // libre: nadie pasa por debajo
    for (const o of nv.o.filter(o => o.t === 'bloque' && o.h <= 1 && o.w >= 2)) {
      const g = o.gem ? nv.o[o.par] : o, v = o.gem ? -1 : 1, bajo = g.y - g.h / 2, s = o.w / 2, a = Math.min(.9, s * .5); if (bajo < N.tramo(nv.b(o.x))[0] + .9) continue; // g: la isla de verdad, si esta es su reflejo
      const mov = { mv: o.mv, an: o.an, sal: o.sal }; // si la isla se mueve, todo va con ella
      if (libre(o.x - s, o.x + s, bajo)) for (const [dx, rot, c] of [[-s / 2, 2, 'bloque2'], [s / 2, 2, 'bloque'], [0, 0, 'bloque2']]) N.deco('tri', o.x + dx, o.y - v * (o.h + a) / 2, { w: s, h: a, rot: v > 0 ? rot : 2 - rot, c, a: rot ? .95 : .8, capa: -1, sal2: 1, ...mov });
      N.deco('anillo', o.x, o.y, { w: o.w + 2, h: .62, rot: -.12 * v, g: .035, c: 'forma2', a: .55, capa: -1, sal2: 1, ...mov });
      N.deco('poli', o.x - s - .9, o.y + v * (.18 + s * .17), { s: .13, lados: 6, c: 'luz', a: .9, capa: -1, sal2: 1, ...mov, mv: o.mv || { per: 4, f: al(), dx: o.w + 1.8, dy: -v * (.36 + s * .34) } });
    }
  },

  // detrás de cada aro, un engaste hexagonal oscuro, que se va cuando ya ha pasado: sin él, su color se perdería en el coral y entre los rayos.
  // Y constelaciones que se trazan a golpe de compás (solo de noche): las herramientas y los personajes del juego
  detras(G) {
    const { fig, T, b, nv, p, cam, x0, x1, y0, y1, suelo, techo, mus, X, BL } = G, noche = Math.min(1, Math.max(0, p.peligro2[1] * 2 - 1));
    for (const o of nv.o) if (o.t === 'aro' && o.x > x0 - 9 && o.x < x1 + 9) {
      const [dx, dy] = Nucleo.desvio(o, b), x = o.x + dx, u = Nucleo.suave((x1 - x + .5) / 2.2), a = X - o.x > 10 ? 1 : Math.min(1, (o.b + .5 - b) * 2); // crece al entrar en pantalla, como los aros
      if (a > 0 && u > 0) for (let s = .92; s > .75; s -= .12) fig(T.poli, x, o.y + dy, s * u, s * u, 0, 6, .05 * u, p.bloque2, (s > .9 ? .3 : .7) * a, BL, 0, 0, 0, 0, 0);
    }
    if (noche <= 0) return;
    const sr = Math.abs(Math.sin(cam.rot || 0)), W = x1 - x0, H = y1 - y0 - 2, h = (H - (W - H) * sr) / (2 - Math.cos(cam.rot || 0) + sr), w = h + W - H, an = w / h;
    const te = techo === null ? 1.2 : Math.min(1.2, (techo - cam.y) / h + .5), su = Math.max(0, (suelo - cam.y) / h + .5), k = Math.min(1, Math.max(0, (1.18 - te) / .23)), pas = k * k * (3 - 2 * k), alto = Math.min(te, 1) - su; if (an < 1 && pas > .99) return; // como en el fondo: con techo, todo cabe en el pasillo; en vertical no queda sitio
    const e = h * (an > 1 ? .15 : .075) * (1 - pas + pas * Math.min(1, Math.max(.2, alto / .75)));
    const n = Math.floor(b / 16), t = b - n * 16, K = CIELO[((n % CIELO.length) + CIELO.length) % CIELO.length], cx = cam.x - w / 2 + w * (an > 1 ? .2 : .27), cy = cam.y - h / 2 + h * ((an > 1 ? .76 : .86) * (1 - pas) + (su + alto * .68) * pas), A = noche * (1 - (an > 1 ? .4 : 1) * pas) * Math.min(1, Math.max(0, (15.6 - t) / 1.2));
    for (let i = 0; i < K.l.length; i++) { // los trazos, uno cada medio tiempo
      const u = Math.min(1, Math.max(0, (t - 1 - i * .5) / .4)); if (u <= 0) break; const a = K.p[K.l[i][0]], z = K.p[K.l[i][1]], f = 1 - (1 - u) * (1 - u), dx = (z[0] - a[0]) * e, dy = (z[1] - a[1]) * e, l = Math.hypot(dx, dy);
      fig(T.tramo, cx + a[0] * e + dx * f / 2, cy + a[1] * e + dy * f / 2, l * f / 2, .018, Math.atan2(dy, dx), 0, 0, p.luz, .5 * A, p.luz, 0, 0, 0, 0, 0);
    }
    for (let i = 0; i < K.p.length; i++) { // las estrellas, que titilan con la melodía
      const u = Math.min(1, Math.max(0, (t - .5 - i * .5) / .3)); if (u <= 0) break; const q = K.p[i], r = (.06 + .035 * (i * 7 % 3)) * (2 - u) * (1 + .25 * mus.pulso * (i % 3 === Math.floor(b) % 3 ? 1 : 0));
      fig(T.poli, cx + q[0] * e, cy + q[1] * e, r, r, 0, 6, 0, p.luz, A * u, p.luz, 0, 0, .22, .35 * A, 0);
    }
  },

  // el bombo corre también por la línea del suelo, a los dos lados del personaje
  delante(G) {
    const { fig, T, mus, p, X, suelo, techo, calma, por } = G; if (calma || mus.bombo < .02) return; const k = Math.sqrt(mus.bombo), a = k * (.35 + .45 * p.peligro2[1]), d = .9 + (1 - k) * 8.5, c = por(p.linea, 1.4); // de día, la línea ya es blanca: menos
    for (let s = -1; s < 2; s += 2) for (const y of [suelo, techo]) if (y !== null) fig(T.tramo, X + s * d, y, .3 + d * .15, .045, 0, 0, 0, c, a, p.linea, 0, 0, .25, .4 * a, .5);
  }
});
})();
