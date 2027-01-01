// Fractal: una alfombra de Sierpinski de octógonos. Cada placa es ocho copias de sí misma alrededor de un hueco, y por el hueco
// se ve la siguiente, tres veces más pequeña: se cae para siempre, sin saltos.
(() => {
const m = { entrada: 0, estrofa: 16, subida: 32, drop: 48, calma: 80, drop2: 112, final: 168 }; // momentos de la canción
// la caída: cada compás empuja un poco. Se cuenta en niveles: uno es hacerse tres veces más grande, y cada dos vuelve a verse lo mismo.
// El arranque y la calma se ajustan para que los dos drops caigan con una placa negra justo detrás del primer hueco
const cae = [[0, 0]]; {
  let z = 0; const tramo = (a, b, paso, dz) => { for (let t = a; t < b - .01; t += paso) { const d = Math.min(paso, b - t); cae.push([t, z += dz * d / paso, d]); } }, falta = t => ((1.5 - t / 28 - z) % 2 + 2) % 2;
  tramo(m.entrada, m.estrofa, 4, .12); tramo(m.estrofa, m.subida, 4, .35); tramo(m.subida, m.drop, 4, .3); const q = falta(m.drop); for (const e of cae) e[1] += q; z += q;
  tramo(m.drop, m.calma, 4, 1); tramo(m.calma, m.drop2, 4, falta(m.drop2) * 4 / Math.max(4, m.drop2 - m.calma)); tramo(m.drop2, m.final, 2, 1);
}
const largo = (a, b, menos) => Math.max(1, b - a - menos), mezclaN = (a, b, k) => a + (b - a) * k, lim = (v, a, b) => v < a ? a : v > b ? b : v, suave = u => (u = lim(u, 0, 1), u * u * (3 - 2 * u)), sube = largo(m.subida, m.drop, 2);

Niveles.viste('n5', {
  momentos: m,
  paletas: {
    pozo: { cielo: '#08020b', cielo2: '#c81a58', forma: '#1e0615', forma2: '#600d34', luz: '#fff0f5', bloque: '#3a0d26', bloque2: '#16050f', borde: '#ff5f99', piso: '#0b030a', piso2: '#1f0716', linea: '#ff5f99', peligro: '#09030a', peligro2: '#f3f8ff', acento: '#ffd53d' },
    garganta: { cielo: '#1c0616', cielo2: '#ff2f74', forma: '#4a0c2e', forma2: '#9c103f', luz: '#fff0f5', bloque: '#4a0f31', bloque2: '#1c0615', borde: '#ff6299', piso: '#10040d', piso2: '#2a081d', linea: '#ff6299', peligro: '#0a0308', peligro2: '#f3f8ff', acento: '#ffd53d' },
    ceniza: { cielo: '#07070f', cielo2: '#8fa2dc', forma: '#171930', forma2: '#464a76', luz: '#f6faff', bloque: '#3a0d26', bloque2: '#16050f', borde: '#ff5f99', piso: '#08050e', piso2: '#1b1830', linea: '#ff5f99', peligro: '#09030a', peligro2: '#f3f8ff', acento: '#ffd53d' },
    sangre: { cielo: '#6e0526', cielo2: '#ff4a78', forma: '#a80832', forma2: '#dd1445', luz: '#f4f8ff', bloque: '#3c071f', bloque2: '#14020c', borde: '#ff8aac', piso: '#16020d', piso2: '#3a061b', linea: '#ff8aac', peligro: '#0a0106', peligro2: '#f6faff', acento: '#ffd53d' },
    hielo: { cielo: '#c4dffc', cielo2: '#3f80d6', forma: '#aed1f8', forma2: '#83b5ed', luz: '#f3f9ff', bloque: '#6f9fdc', bloque2: '#3f6db4', borde: '#173a7a', piso: '#4f86c9', piso2: '#6fa3e0', linea: '#173a7a', peligro: '#ff1f5e', peligro2: '#0c0f2e', acento: '#e0003f' },
    grieta: { cielo: '#cbe0fa', cielo2: '#ec0f4f', forma: '#bcd2f6', forma2: '#f0a3bd', luz: '#fff6f8', bloque: '#6f9fdc', bloque2: '#3f6db4', borde: '#173a7a', piso: '#4f86c9', piso2: '#6fa3e0', linea: '#173a7a', peligro: '#ff1f5e', peligro2: '#0c0f2e', acento: '#e0003f' },
    fiebre: { cielo: '#6a0550', cielo2: '#ff5aa8', forma: '#a80a66', forma2: '#e81c80', luz: '#f2f7ff', bloque: '#460739', bloque2: '#170215', borde: '#ff8cc8', piso: '#11020f', piso2: '#33052a', linea: '#ff8cc8', peligro: '#0a0109', peligro2: '#f6faff', acento: '#ff6fae' },
    fondo: { cielo: '#0c0216', cielo2: '#f9459a', forma: '#330732', forma2: '#a8125f', luz: '#bfe2ff', bloque: '#460739', bloque2: '#170215', borde: '#ff66b0', piso: '#11020f', piso2: '#33052a', linea: '#ff66b0', peligro: '#0a0109', peligro2: '#f6faff', acento: '#ffd53d' }
  },
  colores: [[0, 'pozo'], [m.estrofa, 'garganta', 4], [m.subida, 'pozo', sube / 2], [m.subida + sube / 2, 'ceniza', sube / 2], [m.drop - .1, 'sangre', .1], [m.calma - .1, 'hielo', .2], [m.drop2 - 4, 'grieta', 3.8], [m.drop2 - .1, 'fiebre', .1], [m.final, 'fondo', 2]],
  anima: {
    cae,
    tuerce: [[0, 0], [m.subida, .5, largo(m.subida, m.drop, 1)], [m.drop - .1, 0, .2], [m.drop2 - .1, 1, .3]], // cuánto gira cada placa respecto a la de delante: 1 son 45 grados
    abre: [[0, 0], [m.estrofa, .75, 8], [m.subida, .1, sube], [m.drop - .1, .55, .15], [m.calma, .5, 2], [m.drop2 - .1, .6, .15]], // las ocho ventanas
    boca: [[0, .85], [m.estrofa, 1, 4], [m.subida, .5, largo(m.subida, m.drop, 1)], [m.drop - .1, 1, .15], [m.drop2 - 4, .55, 3.5], [m.drop2 - .1, 1, .15]], // el hueco del centro
    hondo: [[0, 3.5], [m.calma - 1, -.6, .9], [m.calma, 3, 4], [m.drop2 - .1, 3.5, .1], [m.final, 1.1, 3]], // cuántas placas se ven antes de la luz
    copo: [[0, 0], [m.calma, .9, 3], [m.calma + 3, 4, largo(m.calma, m.drop2, 6)], [m.drop2 - .1, 0, .1], [m.final, 4, 3]], // el copo de Koch y cuántos órdenes le han brotado
    furia: [[0, 0], [m.drop - .1, .7, .1], [m.calma - 1, 0, .9], [m.drop2 - .1, 1, .1], [m.final, 0, 2]] // los drops: placas negras y bocas que hablan
  },
  polvo: { n: 10 }, espejo: .34, vineta: .1, resp: .75, portada: 6,
  fondo: `
vec2 nor; // hacia dónde mira la cara que se ve
float oc(vec2 q, float r){ q = abs(q); return max(max(q.x, q.y), (q.x + q.y) * .65) - r; } // cuadrado con las esquinas cortadas
// un rayo entra en un hueco de radio r por l y avanza d: a qué hondura toca la pared, y qué cara es
float toca(vec2 l, vec2 d, float r){ vec2 s = sign(d), a = (r - s * l) / max(abs(d), 1e-4); float w = min(a.x, a.y); nor = a.x < a.y ? vec2(s.x, 0.) : vec2(0., s.y);
  vec2 e = vec2(d.x + d.y, d.x - d.y), t = sign(e), b = (r / .65 - t * vec2(l.x + l.y, l.x - l.y)) / max(abs(e), 1e-4); if (b.x < w) { w = b.x; nor = vec2(.7071, .7071) * t.x; } if (b.y < w) { w = b.y; nor = vec2(.7071, -.7071) * t.y; } return w; }
vec3 rampa(float u){ vec3 c = mix(cielo, forma, smoothstep(0., 1.5, u)); c = mix(c, forma2, smoothstep(1.3, 2.8, u)); c = mix(c, cielo2, smoothstep(2.6, 4., u)); return mix(c, luz, smoothstep(3.9, 5., u)); } // de lo más cercano a la luz del fondo
// copo de Koch que nace de un cuadrado: cada orden brota doblando sus lados de 0 a 60 grados. Negativo dentro
float talla; // luz de la cara del copo, de 0 a 1
float koch(vec2 p, float g, float aa){ talla = .5; p += 1e-5; float a = mod(atan(p.x, p.y) + .7853982, 1.5707963) - .7853982, S = 1.4142136, w = clamp(length(p) * (.7853982 - abs(a)) / aa, 0., 1.); p = (length(p) * vec2(sin(a), cos(a)) - vec2(0., .7071)) * S;
  for (float i = 0.; i < 4.; i++) { float t = 1.0471976 * clamp(g - i, 0., 1.), k = 1. / (1. + cos(t)); vec2 n = vec2(cos(t * .5), -sin(t * .5)); talla += clamp(p.x / (S * aa), -1., 1.) * w * .3 / (1. + i) * clamp(g - i, 0., 1.); w = 1.; p.x = abs(p.x) - k * cos(t); p -= 2. * min(0., dot(p, n)) * n; p.x -= k * .5; p *= 2. / k; S *= 2. / k; }
  return length(vec2(max(abs(p.x) - 1., 0.), p.y)) * sign(p.y) / S; }
vec3 fondo(vec2 p, float suelo, float an){
  // C: el punto de fuga. Arriba y lejos del camino; si hay techo, en medio del pasillo
  float ap = smoothstep(.6, 1.4, an), cl = smoothstep(.3, .7, cielo.g), pas = smoothstep(1.18, .95, techo);
  vec2 C = vec2(an * mix(.5, .61, ap), mix(mix(.58, .615, ap), mix(suelo, techo, .56), pas)), q = p - C; float r = length(q); q = rota(giro) * q;
  float e = mix(.62, 1.15, smoothstep(.46, 1.6, an)), fu = furia * (1. - .7 * calma), golpe = max(bombo, .85 * caja) * (1. - cl) * (.35 + .65 * fu);
  float zona = smoothstep(.15, .5, r) * max(smoothstep(suelo + .5, suelo + .12, p.y), pas * smoothstep(techo - .3, techo - .06, p.y)), ca = 1. - .6 * zona; // zona: donde se juega, con menos contraste
  float z = tiempo / 28. + cae + .03 * bombo * fu, f = fract(z), n = floor(z), lej = .8 * smoothstep(.15, 1.1, r);
  float onda = 3.6 * sqrt(pulso), trago = mix(4.5, -.5, sqrt(bombo)), pasa = 1.; vec3 c = vec3(0.); vec2 lz = vec2(.45, .8);
  for (float i = 0.; i < 5.; i++) { // placas, de la más cercana a la más honda. u: hondura; s: lo que mide una celda
    float u = i - f, s = e * exp(-1.0986123 * u), aa = .8 * px / s, al = smoothstep(hondo + .48, hondo + .04, u); if (al <= 0.) break; // al: una placa nace de la luz cerrando sus huecos y se deshace abriéndolos
    vec2 v = rota(tuerce * .7853982 * u + .09 * caja * fu * (u - .5)) * q / s, g = v - .05 * vec2(sin(tiempo * .2 + u), cos(tiempo * .17 + u * 1.3)), b = g - 3. * floor(g / 3. + .5), k = floor(b + .5), l = b - k, d = v * .2 * min(1., 2.4 / max(length(v), .01));
    float t = abs(k.x) + abs(k.y), cen = smoothstep(-.5, 1., u), med = smoothstep(.1, .8, u) * smoothstep(3., 2.3, u), fin = smoothstep(.02, .006, aa), fin2 = smoothstep(.05, .02, aa); // fin: 1 si caben los detalles
    float R = mix(.7, .47 * mix(boca, 1., smoothstep(0., -1., u)) * (1. - .2 * fu * cen * exp(-2.5 * (u - trago) * (u - trago))), al), h = oc(b, R); // cada golpe de bombo baja por los huecos como un trago
    float negra = mod(n + i, 2.) * furia * smoothstep(.15, 1.1, u) * smoothstep(3.1, 2.5, u); // en los drops, una placa sí y otra no es negra, y se enciende al llegar
    float o = u + .6 - lej + .9 * exp(-9. * (u - onda) * (u - onda)) * pulso * smoothstep(0., 1.5, u), hoyo = 0., ray = 0., pozo = 0., frio = .75 * bombo * min(1.2 * fu, 1.) * med; // cada nota: una ola de luz que baja
    if (t > .5) { // las ocho copias: cada celda con su ventana y, alrededor, otras ocho más pequeñas
      // en los drops, las ventanas son bocas que hablan: las de la cruz gritan con el bombo, las de las esquinas con la caja, y la nota les cambia la vocal
      float T = tiempo - .12 * u, habla = .5 - .5 * cos(TAU * T * (1. + step(.5, azar(floor(T))))), gol = t < 1.5 ? bombo : caja, gri = max(gol * mix(.6, 1., smoothstep(.3, 2., u)), .55 * habla); // las bocas grandes se abren menos: no tienen que dar fogonazos
      vec2 voz = mix(vec2(1.), vec2(mix(.85, 1.15, nota), .35 + .8 * gri), fu), lv = l / voz; float a = mix(.7, .25 * clamp(abre + .5 * gri * fu, .12, 1.45), al), w = oc(lv, a);
      vec2 j = floor(l * 3. + .5), y = l * 3. - j; float m = abs(j.x) + abs(j.y) > .5 ? oc(y, .17) : 9.;
      pozo = smoothstep(aa * 3., -aa * 3., m) * fin2 * al; { float g = toca(y, d * 1.6, .17); hoyo = pozo * (g < 1. ? .35 + .5 * dot(nor, lz) : -.35); }
      ray += .5 * smoothstep(aa * 9., aa * 3., abs(m - aa * 4.)) * fin; // filo de los huecos pequeños
      float bo = .5 - max(abs(l.x), abs(l.y)); hoyo -= .45 * smoothstep(aa * 2.5, aa * 1., bo) * fin; ray += .35 * smoothstep(aa * 1.5, 0., abs(bo - aa * 3.5)) * fin; // junta entre celdas
      if (w < h) { h = w; R = a; b = lv; d /= voz; frio = .8 * gol * min(1.2 * fu, 1.) * med; } }
    float af = smoothstep(-aa, aa, h), w = toca(b, d, R), co = max(dot(nor, d), 1e-3), ab = smoothstep(-aa, aa, (1. - w) * co) * smoothstep(.56, .48, R);
    float fi = smoothstep(aa * 3.5, aa * 1.2, h), de = exp(-max(h, 0.) * 9.); ray += (1.2 + frio) * fi; // filo de los huecos grandes: con el golpe, blanco frío
    float g3 = min(3. * aa / co, .5), x3 = clamp(w, 0., .999) * 3., i3 = floor(x3 + .5), esc = clamp(i3 + smoothstep(-g3, g3, x3 - i3), 1., 3.) / 3.; // la pared del hueco baja en tres escalones
    vec3 cara = rampa(min(o + (hoyo + ray + .5 * de) * ca, 3.9 + frio * fi)), canto = rampa(min(o + (.5 + 1.5 * esc + .5 * dot(nor, lz)) * ca, 4.3));
    cara = mix(cara, mix(bloque2, rampa(min(o + 1.3 + frio * fi, 4. + frio * fi)), clamp((pozo * .8 + ray * .8 + .22 * de) * ca, 0., 1.)), negra * (1. - .35 * zona));
    c += pasa * (1. - .24 * golpe * (1. - .75 * cen)) * (af * cara + (1. - af) * ab * canto); // con cada golpe lo cercano se apaga lo que lo lejano se enciende: la pantalla entera no da fogonazos
    pasa *= (1. - af) * (1. - ab); if (pasa < .01) break;
  }
  float hh = smoothstep(.5, 2.5, hondo), rl = r / (e * exp(-1.0986123 * max(hondo, 0.))); c += pasa * mix(mix(luz, cielo2, mix(.6 * (1. - hh * hh) * smoothstep(.1, .8, rl), .75 * zona * (1. - cl), min(copo, 1.))) * mix(.98, 1.2, hh) * (1. - .14 * calma), mix(cielo, luz, .5), cl * max(1. - hh, .7 * calma)); // la luz del fondo; cuando llena la pantalla, sin deslumbrar
  c += cielo2 * .14 * exp(-r * 6.) * (.7 + .3 * bombo);
  if (copo > 0.) { // el copo, tallado en dieciséis caras
    float k = .185 * e * smoothstep(-.3, .9, copo), al = smoothstep(0., .2, copo), a = px / k, g = copo + .2 * pulso * step(.01, copo); vec2 x = rota(tiempo * .03) * q / k;
    c = mix(c, cielo2, al * .32 * cl * smoothstep(.16, -.1, koch(x + vec2(-.05, .07), g, a))); float d = koch(x, g, a);
    c = mix(c, mix(mix(forma2, mix(luz, forma2, .6), cl), mix(cielo2, vec3(1.), cl), clamp(talla, 0., 1.)), al * smoothstep(a, -a, d)); }
  return c;
}`,
  trama: `
float cel(vec2 q){ q = abs(fract(q) - .5); return max(max(q.x, q.y), (q.x + q.y) * .65); }
vec3 trama(vec2 p, float v){ vec2 i = floor(p); float n = azar2(i), gr = abs(mod(i.x, 3.) - 1.) + abs(mod(i.y, 3.) - 1.) < .5 ? .36 : .17, a = cel(p), s = smoothstep(gr, gr + .015, a), lu = smoothstep(gr, gr + .015, cel(p + vec2(-.04, .055)));
  vec3 c = mix(bloque2, bloque, .25 + .75 * v) * (.86 + .22 * n); c *= .9 + .1 * smoothstep(.15, .19, cel(p * 3.)); c = mix(mix(bloque2, bloque * 1.15, lu), c, .25 + .75 * s); return c + borde * step(.75, azar2(i + floor(tiempo) * .37)) * pulso * .14 * (1. - s) * (1. - .5 * calma); }`,
  piso: `
// una hilera de alfombras de tres casillas, y debajo otra el triple de grande, y otra...
vec3 losas(vec2 p, float h){ float e = pow(3., floor(log(h * .6667 + 1.) / 1.0986123)), s = 3. * e; vec2 q = vec2(p.x, h - 1.5 * (e - 1.)) / s; float a = smoothstep(.17, .175, cel(q)), b = smoothstep(.17, .185, cel(q * 3.)), d = smoothstep(.477, .482, cel(q));
  return mix(piso, piso2, .25 + .5 * a * (.55 + .45 * b) + .25 * d) * max(1. - .07 * h, .5) * (1. - .3 * bombo * smoothstep(.7, .3, cielo.g)); }`,

  // de cada isla cuelga una copia tres veces más pequeña, y de la copia otra: como la alfombra, pero hacia abajo
  adorna(N, nv) {
    const libre = (x, z, y) => { for (; x <= z; x += .5) if (N.y(Math.max(0, nv.b(x))) < y) return false; return true; }; // libre: nadie pasa por debajo
    for (const o of nv.o.filter(o => o.t === 'bloque' && o.h <= 1 && o.w >= 2)) {
      const g = o.gem ? nv.o[o.par] : o, v = o.gem ? -1 : 1, bajo = g.y - g.h / 2, hueco = bajo - N.tramo(nv.b(o.x))[0]; if (hueco < 1 || !libre(o.x - o.w / 2, o.x + o.w / 2, bajo)) continue; // g: la isla de verdad, si esta es su reflejo
      const mov = { mv: o.mv, an: o.an, sal: o.sal }, n = Math.max(1, Math.round(o.w / 3)), paso = o.w / n, cuelga = (x, y, a, k) => { if (a < .1) return; N.deco('caja', x, y - v * a / 2, { w: a, h: a, c: 'bloque', a: .9, capa: -1, sal2: 1, ...mov }); N.deco('poli', x, y - v * a / 2, { s: a * .24, lados: 8, rot: .25, c: 'bloque2', capa: -1, sal2: 1, ...mov }); // si la isla se mueve, va con ella
        cuelga(x, y - v * a, a / 3, k + 1); if (!k) for (const q of [-1, 1]) cuelga(x + q * a, y, a / 3, k + 1); };
      for (let i = 0; i < n; i++) cuelga(o.x - o.w / 2 + paso * (i + .5), o.y - v * o.h / 2, Math.min(paso / 3, hueco * .6, 1), 0);
    }
  },
  detras(G) { huecos(G); copos(G); }
});

// los aros rojos y rosas se perderían en lo rojo y lo rosa: cada aro tiene detrás su hueco oscuro, que se va cuando ya ha pasado
function huecos({ fig, T, b, nv, p, x0, x1, X, BL }) {
  for (const o of nv.o) if (o.t === 'aro' && o.x > x0 - 9 && o.x < x1 + 9) {
    const [dx, dy] = Nucleo.desvio(o, b), x = o.x + dx, u = suave((x1 - x + .5) / 2.2), a = X - o.x > 10 ? 1 : lim((o.b + .5 - b) * 2, 0, 1); // crece al entrar en pantalla, como los aros
    if (a > 0 && u > 0) for (let s = .92; s > .75; s -= .12) fig(T.poli, x, o.y + dy, s * u, s * u, .3927, 8, .05 * u, p.bloque2, (s > .9 ? .3 : .7) * a, BL, 0, 0, 0, 0, 0);
  }
}

// en el hielo, cada nota de la melodía desprende del copo grande un cristal de agujas: las agudas, hacia arriba. Van lejos: se quedan atrás despacio y no se confunden con nada del camino
const N = 14, nx = new Float32Array(N), ny = new Float32Array(N), nc = new Float32Array(N), nb = new Float32Array(N).fill(-99); let sig = 0, antes = 0, ub = -99;
function copos({ fig, T, b, mus, p, cam, x0, x1, y0, y1, suelo, techo, BL }) {
  const frio = lim((p.cielo[1] - .3) / .5, 0, 1); if (b < ub - .3 || b > ub + 2) nb.fill(-99); ub = b;
  if (mus.pulso > antes + .2) { nb[sig] = b; sig = (sig + 1) % N; } antes = mus.pulso; if (frio <= 0) return;
  const h = y1 - y0 - 2, an = (x1 - x0) / h, ap = suave((an - .6) / .8), su = (suelo - cam.y) / h + .5, te = techo === null ? 1.2 : Math.min(1.2, (techo - cam.y) / h + .5), cx = an * h * .11 * ap; // el mismo punto de fuga que en el fondo
  const cy = cam.y + (mezclaN(mezclaN(.58, .615, ap), mezclaN(su, te, .56), suave((1.18 - te) / .23)) - .5) * h, R = .2 * h * (.62 + .53 * suave((an - .46) / 1.14));
  for (let j = 0; j < N; j++) { const t = b - nb[j]; if (t > 8 || t < 0) continue; if (t < .2) { const g = Math.PI * (1.04 - .46 * mus.nota); nx[j] = cx + Math.cos(g) * R; ny[j] = cy + Math.sin(g) * R; nc[j] = cam.x; }
    const a = .85 * frio * suave((8 - t) / 2), e = (1 - Math.exp(-t * 6) * Math.cos(t * 8)) * (.42 + .14 * Math.sin(j * 2.4)), x = cam.x + nx[j] - (cam.x - nc[j]) * .22, y = ny[j] - t * .07, g = t * .15 + j;
    fig(T.estrella, x, y, e, e, g, 8, 5.8, p.luz, a, BL, 0, 0, 0, 0, 0); fig(T.estrella, x, y, e * .6, e * .6, g + .3927, 8, 5, p.luz, a, BL, 0, 0, 0, 0, 0); fig(T.poli, x, y, e * .2, e * .2, g, 8, 0, p.forma2, a, BL, 0, 0, 0, 0, 0); }
}
})();
