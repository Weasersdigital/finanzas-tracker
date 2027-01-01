// Vértice: amanece sobre una cordillera de triángulos. El sol también es un triángulo, y sube con la canción.
(() => {
const m = { entrada: 0, estrofa: 16, estrofa2: 32, subida: 48, drop: 64, calma: 96, drop2: 112, final: 136 }; // momentos de la canción
Niveles.viste('n1', {
  momentos: m,
  paletas: {
    alba: { cielo: '#1a1147', cielo2: '#8a3a86', forma: '#3a1b5e', forma2: '#6a2c7c', luz: '#ffb08a', bloque: '#43206b', bloque2: '#1f0f3d', borde: '#ffe6d2', piso: '#1b0d37', piso2: '#341758', linea: '#ffe6d2', peligro: '#130727', peligro2: '#fff4ea', acento: '#ffd53d' },
    manana: { cielo: '#4a1f78', cielo2: '#ff8c6b', forma: '#5d2270', forma2: '#b4446f', luz: '#ffdba6', bloque: '#5b2468', bloque2: '#290f3f', borde: '#ffeeda', piso: '#260e3c', piso2: '#47195a', linea: '#ffeeda', peligro: '#1a0729', peligro2: '#ffffff', acento: '#ffd53d' },
    sol: { cielo: '#ff3f5e', cielo2: '#ffc65a', forma: '#a11d5c', forma2: '#f0603f', luz: '#fff3c4', bloque: '#7a1750', bloque2: '#3a0b38', borde: '#fff6e0', piso: '#3a0b38', piso2: '#68134c', linea: '#fff6e0', peligro: '#22061f', peligro2: '#ffffff', acento: '#ffe45e' },
    nieve: { cielo: '#10355e', cielo2: '#8fd3d6', forma: '#1d5a7c', forma2: '#57a3b5', luz: '#f4fff9', bloque: '#184a70', bloque2: '#0b2744', borde: '#eafff8', piso: '#0b2744', piso2: '#154266', linea: '#eafff8', peligro: '#071a30', peligro2: '#ffffff', acento: '#ffd53d' }
  },
  colores: [[0, 'alba'], [m.estrofa, 'manana', 8], [m.drop, 'sol', .15], [m.calma, 'nieve', 3], [m.drop2, 'sol', .15]],
  anima: { sol: [[0, .05], [m.estrofa, .35, 16], [m.subida, .7, 15], [m.drop, 1, .4], [m.calma, .45, 4], [m.drop2, 1.1, .4], [m.final, 1.4, 8]], rayos: [[0, 0], [m.drop, 1, .3], [m.calma, .15, 2], [m.drop2, 1, .3]] },
  polvo: { n: 26 }, espejo: .3,
  adorna(N, nv) {
    const { x } = N, al = (() => { let s = 11; return () => (s = s * 16807 % 2147483647) / 2147483647; })(), suelo = X => N.tramo(nv.b(X))[0];
    // las islas son picos vueltos del revés
    for (const o of nv.o.filter(o => o.t === 'bloque')) { const a = o.y - o.h / 2, c = o.y + o.h / 2; if (a > suelo(o.x) + .9 && o.h <= 1 && o.w >= 3) { N.deco('tri', o.x, a - o.w * .16, { w: o.w * .94, h: o.w * .32, rot: 2, c: 'bloque2', a: .96, capa: -1, sal2: 1, mv: o.mv, an: o.an, sal: o.sal }); N.deco('tri', o.x + o.w * .12, a - o.w * .1, { w: o.w * .55, h: o.w * .2, rot: 2, c: 'bloque', a: .9, capa: -1, sal2: 1, mv: o.mv, an: o.an, sal: o.sal }); } }
    // cristales que asoman entre los bloques y el suelo, y triángulos que laten detrás
    for (let X = 10; X < x(nv.fin); X += 5 + al() * 7) { const y = suelo(X), s = .5 + al() * 1.1; for (const [d, k] of [[0, 1], [.55 * s, .6], [-.5 * s, .7]]) N.deco('tri', X + d, y + s * k * .95, { w: s * k, h: s * k * 1.9, c: 'forma', a: .85, capa: -2, paral: .12, py: 0 }); }
    for (let b = 2; b < nv.fin; b += 4) { const g = b >= m.drop && b < m.calma || b >= m.drop2 && b < m.final; N.deco('poli', x(b) + al() * 5, 6.2 + al() * 3 + suelo(x(b)), { s: .5 + al() * (g ? 1.1 : .7), lados: 3, g: .07, c: 'luz', a: g ? .55 : .3, gira: (al() - .5) * .25, late: .25, capa: -2, paral: .25 }); }
    // en el vuelo, flechas que marcan el camino y marcos que se abren al pasar
    const F = nv.ev.filter(e => e.k === 'forma'); for (const [i, e] of F.entries()) if (e.v === 'nave') for (let b = Math.ceil(e.b) + 2, z = (F[i + 1]?.b ?? nv.fin) - .5; b < z; b += 2) N.deco('poli', x(b), N.y(b), { s: 1.9, lados: 3, rot: (b / 2) % 2 * 2, g: .05, c: 'luz', a: .32, late: .22, capa: -1, sal2: 1 });
    for (const b of [m.drop, m.drop2]) for (let i = 0; i < 5; i++) N.deco('haz', x(b) + i * 3.2 - 6, 6, { w: 1.4, h: 26, rot: .12 * (i - 2), p0: 2, c: 'luz', a: .22, capa: -2, pul: 'bombo', brillo: .6 });
    // y por delante, sombras que pasan rápido
    for (let X = 30; X < x(nv.fin); X += 34 + al() * 30) { const b = nv.b(X); if (N.tramo(b - 2)[1] !== null || N.tramo(b + 2)[1] !== null) continue; const s = 1.6 + al() * 1.6; N.deco('tri', X, -1 - s, { w: s * 2.6, h: s * 2, c: 'peligro', a: .7, capa: 2, paral: -.35, py: 0 }); }
  },
  fondo: `
float picos(float x, float esc, float alto, float sem, out float cara){ float u = x * esc, i = floor(u), m = -1.; cara = 0.; for (float k = -2.; k <= 2.; k++) { float j = i + k, c = j + .5 + (azar(j + sem) - .5) * .7, y = alto * (.4 + .6 * azar(j * 1.7 + sem + 3.)) - abs(u - c) / esc * .95; if (y > m) { m = y; cara = u < c ? 0. : 1.; } } return m; }
vec3 fondo(vec2 p, float suelo, float an){
  float y = (p.y - suelo) / (1. - suelo); vec3 c = mix(cielo2, cielo, pow(clamp(y, 0., 1.), .75));
  vec2 s = vec2(an * .62 - cam.x * .0004, suelo + .1 + .2 * sol), q = p - s; float r = .2 + .16 * sol + .014 * bombo;
  // rayos en cuñas, que giran muy despacio
  float g = atan(q.x, q.y) / TAU * 18. + tiempo * .05, f = abs(fract(g) - .5) * 2.; c = mix(c, luz, smoothstep(.5, .5 + .02 / max(length(q), .05), f) * (.05 + .13 * rayos + .06 * bombo * rayos) * smoothstep(1.3, .1, length(q)));
  // triángulos que salen del sol con cada tiempo
  for (float i = 0.; i < 3.; i++) { float e = fract(tiempo) + i, d = abs(sdPoli(q, 3., r + e * .17)) - .004 * (3. - e); c = mix(c, luz, smoothstep(px, -px, d) * .4 * (1. - e / 3.) * (.3 + .7 * energia)); }
  // el sol: una pirámide vista desde arriba. El pico se pasea despacio y en cada tiempo se enciende una de sus tres caras
  float d = sdPoli(q, 3., r); vec2 A = vec2(.2 * sin(tiempo * .11), .1 * cos(tiempo * .083) - .02) * r, u = q - A, v0 = vec2(0., r) - A, v1 = vec2(.866, -.5) * r - A, v2 = vec2(-.866, -.5) * r - A;
  float k0 = v0.x * u.y - v0.y * u.x, k1 = v1.x * u.y - v1.y * u.x, k2 = v2.x * u.y - v2.y * u.x, ca3 = k0 <= 0. && k1 > 0. ? 0. : k1 <= 0. && k2 > 0. ? 1. : 2.;
  vec3 k = mix(luz, cielo2, ca3 < .5 ? .3 : ca3 < 1.5 ? .48 : .1); k = mix(k, luz * 1.1, (1. - step(.5, abs(ca3 - mod(floor(tiempo), 3.)))) * exp(-fract(tiempo) * 2.5) * .75 * energia);
  float ar = min(abs(k0) / length(v0) + 9. * step(dot(u, v0), 0.), min(abs(k1) / length(v1) + 9. * step(dot(u, v1), 0.), abs(k2) / length(v2) + 9. * step(dot(u, v2), 0.))); k = mix(k, luz * 1.15, smoothstep(px * 1.5, 0., ar - .0016) * .8); k += luz * .5 * exp(-length(u) * 26.) * (.5 + .8 * bombo);
  c = mix(c, k, smoothstep(px, -px, d)); c += luz * .25 * exp(-max(d, 0.) * 9.) * (.6 + .4 * bombo) * step(0., d);
  // cordillera en cuatro planos
  for (float i = 0.; i < 4.; i++) { float u = i / 3., ca, x = p.x + cam.x * (.0022 + .0062 * u * u), m = picos(x + i * 7.3, mix(2.1, 3.4, azar(i + 2.)), mix(.5, .16, u) * (1. + .05 * pulso * (1. - u)), i * 31., ca), h = p.y - suelo; vec3 b = mix(mix(forma2, cielo2, .55 * (1. - u)), mix(forma, cielo2, .42 * (1. - u)), ca); b = mix(b, mix(cielo2, forma, u * .75), smoothstep(.16, -.05, h) * .6); c = mix(c, b, smoothstep(px * 1.2, -px * 1.2, h - m)); }
  return c;
}`,
  trama: `
vec3 trama(vec2 p, float v){ vec2 i = floor(p), f = fract(p); float par = mod(i.x + i.y, 2.), s = par < .5 ? step(f.x, f.y) : step(1. - f.x, f.y), n = azar2(i + s * 17.3); vec3 c = mix(bloque2, bloque, .25 + .75 * v) * (.84 + .36 * n); float e = step(.86, azar2(i * 1.3 + s * 5.1 + floor(tiempo * 2.) * .37)); return c + borde * e * pulso * .16 * (1. - .5 * calma); }`,
  piso: `
vec3 losas(vec2 p, float h){ float u = p.x / 4., i = floor(u), f = fract(u), g = abs(f - .5) * 2., l = step(h / 3.2, g); float n = azar(i * 2. + l); return mix(piso, piso2, (.25 + .55 * n) * (l > .5 ? 1. : .45)) * (1. - .1 * h) + linea * .05 * bombo * exp(-h * 1.4); }`
});
})();
