// Inventa niveles: a partir de un número (la semilla), una canción y una dificultad, compone un recorrido entero sobre sus notas.
// La misma semilla da siempre el mismo nivel. Primero decide cuándo se toca (en las notas de la melodía) y luego pone el mundo
// alrededor de la trayectoria. Las frases de la canción que se repiten se juegan igual. Cuando acaba, el nivel se examina:
// lo juega la partitura y lo juega «gente» con pulso humano; la frase que falla o que es demasiado cruel se vuelve a inventar.
(() => {
const { PASOS, DT, clona, paso, crea } = Nucleo, { dado } = Gente, lim = (v, a, b) => v < a ? a : v > b ? b : v, mezcla = (h, v) => Math.imul(h ^ v + 0x9E37, 16777619) >>> 0;
// por dificultad, de 0 a 4. vel: [parte tranquila, estrofa, golpe]. ms: margen de cada toque. hueco: aire de la onda. aire: el de la nave y el platillo.
// min: tiempos entre toques. pin: pinchos seguidos. cruel: parte de la gente (con 25 ms de error) que puede morir en una frase. acaba: la que, como poco, debe llegar al final
const DUREZA = [
  { lados: 3, vel: [4, 4, 4], ms: 150, hueco: 2.4, aire: 2.4, min: 1, pin: 1, cruel: .01, acaba: .9, formas: ['cubo', 'nave', 'bola'] },
  { lados: 4, vel: [4, 4, 5], ms: 105, hueco: 2, aire: 2, min: .75, pin: 2, cruel: .08, acaba: .78, formas: ['cubo', 'nave', 'bola', 'platillo'] },
  { lados: 5, vel: [4, 5, 5], ms: 80, hueco: 1.65, aire: 1.75, min: .5, pin: 2, cruel: .15, acaba: .55, formas: ['cubo', 'nave', 'bola', 'platillo', 'onda'] },
  { lados: 6, vel: [5, 5, 6], ms: 62, hueco: 1.35, aire: 1.5, min: .5, pin: 3, cruel: .22, acaba: .28, formas: ['cubo', 'nave', 'bola', 'platillo', 'onda', 'rayo'] },
  { lados: 8, vel: [5, 6, 6], ms: 50, hueco: 1.15, aire: 1.35, min: .5, pin: 3, cruel: .3, acaba: .08, formas: ['cubo', 'nave', 'bola', 'platillo', 'onda', 'rayo'] }
];
const BANDAS = { nave: [0, 10], onda: [0, 10], platillo: [0, 9], bola: [0, 4], rayo: [0, 5] }, INV = 9, G2 = 17.6, VUELA = new Set(['nave', 'platillo', 'onda']);
const PAUSA = Symbol('pausa'), vuelo = (v, h) => (v + Math.sqrt(Math.max(0, v * v - 2 * G2 * h))) / G2; // tiempos que se tarda en caer h casillas más arriba de donde se salta

// ---------- reparte la canción en tramos de 16 tiempos (o lo que dure la sección) y le da a cada uno forma, velocidad y alguna gracia
function reparte(C, D, k, az) {
  const L = []; for (const s of C.secciones) { const nom = s.nombre.toLowerCase(), n = s.n || 16, trozos = Math.max(1, Math.round(n / 16)); for (let i = 0; i < trozos; i++) L.push({ b: s.b + n * i / trozos, z: s.b + n * (i + 1) / trozos, golpe: /drop|golpe/.test(nom), suave: /entrada|calma|pausa/.test(nom), sube: /subida/.test(nom) }); }
  let antes = ''; const usadas = {};
  L.forEach((t, i) => {
    const F = D.formas.filter(f => f !== antes && (!t.suave || f !== 'onda' && f !== 'rayo') && (!t.sube || f === 'cubo' || f === 'bola')); let mejor = 'cubo', p = -1;
    for (const f of F) { const q = az() * (f === 'cubo' ? t.suave ? 1.6 : t.golpe ? .7 : 1.3 : t.golpe ? 1.6 : .9) / (1 + (usadas[f] || 0) * .8); if (q > p) { p = q; mejor = f; } }
    t.forma = i === 0 || i === L.length - 1 && t.z - t.b < 12 ? 'cubo' : mejor; usadas[t.forma] = (usadas[t.forma] || 0) + 1; antes = t.forma; t.v = D.vel[t.suave || t.sube && i < 5 ? 0 : t.golpe ? 2 : 1]; if (t.forma === 'onda' && t.v > 5) t.v = 5;
    const largo = t.z - t.b >= 15, u = az(), w = az(); // inv: se juega por el techo. gira: a mitad se da la vuelta la gravedad. gem: con gemelo. tunel: la segunda mitad, entre paredes
    t.inv = !D.rejilla && t.forma === 'cubo' && i > 0 && i < L.length - 1 && k > 0 && !t.suave && u < .4; t.gem = !D.rejilla && t.forma === 'nave' && k > 1 && largo && u < .34; t.gira = !t.gem && largo && k > 0 && (t.forma === 'nave' || t.forma === 'platillo') && w < .45; t.tunel = t.forma === 'nave' && !t.gem && !t.gira && largo && k > 0 && u > .55;
  });
  // pag: a mitad de un tramo tranquilo de dedos, la pantalla da la vuelta; en otro más adelante, vuelve a su sitio
  const V = L.filter((t, i) => i > 0 && i < L.length - 1 && t.z - t.b >= 15 && (t.forma === 'cubo' || t.forma === 'bola')); if (!D.rejilla && k > 0 && V.length > 1 && az() < .38) { const i = Math.floor(az() * (V.length - 1)); V[i].pag = 1; V[i + 1].pag = 0; }
  return L;
}

// ---------- para empezar un nivel en el editor: solo con sus piezas y en su rejilla de media casilla. Las apunta en P con el formato de editor.js
const medio = v => Math.round(v * 2) / 2;
function cuadricula(N, P) {
  const de = { ...N }, { x } = N, celdas = (a, y, z, t) => { const w = z - a, h = t - y; if (w < 1) { if (h < 1) return; for (let j = y; j < t; j++) P.push(['losa', a, Math.min(j, t - 1), 1]); return; } for (let i = a; i < z; i++) { const X = Math.min(i, z - 1); if (h < 1) P.push(['losa', X, y, 0]); else for (let j = y; j < t; j++) P.push(['bloque', X, Math.min(j, t - 1)]); } };
  N.bloque = (X, Y, w, h) => { const a = medio(X), z = medio(X + w), y = medio(Y), t = medio(Y + h); if (z - a < .5 || t - y < .5 || z - a < 1 && t - y < 1) return; celdas(a, y, z, t); return de.bloque(a, y, z - a, t - y); };
  N.pincho = (X, y, n = 1, { r = 0 } = {}) => { const a = medio(X); for (let i = 0; i < n; i++) P.push(['pincho', a + i, r === 2 ? y - 1 : y, r, 1]); return de.pincho(a, y, n, { r }); };
  N.sierra = (X, Y, s) => { s = Y < 1 ? .5 : s < 1.5 ? 1 : 1.5; const a = medio(X), y = Math.max(s, medio(Y)); P.push(['sierra', a - s, y - s, s]); return de.sierra(a, y, s); };
  N.aro = (X, Y, k) => { const a = medio(X), y = medio(Y); P.push(['aro', a - .5, y - .5, k]); return de.aro(a, y, k); };
  N.tramp = (X, y, k, { r = 0 } = {}) => { const a = medio(X); P.push(['tramp', a, r === 2 ? y - 1 : y, k, r]); return de.tramp(a, y, k, { r }); };
  N.forma = (b, v, banda) => { P.push(['forma', x(b), banda ? (banda[0] + banda[1]) / 2 : Math.max(1.5, medio(N.y(b))), v]); return de.forma(b, v, banda); }; N.grav = (b, v) => { P.push(['grav', x(b), Math.max(1.5, medio(N.y(b))), v]); return de.grav(b, v); };
  N.nv.vel.forEach(([b, v], i) => { if (i || v !== 4) P.push(['vel', x(b), 2, v]); });
}

// Genera por pasos, para no parar el dibujo: cada «yield» es un buen momento para dejar respirar al navegador
function* inventa(semilla, C, o = {}) {
  if (o.fin && o.fin < C.tiempos) { const z = o.fin, corta = L => L.filter(n => (n[0] ?? n) < z); C = { ...C, tiempos: z, secciones: C.secciones.filter(s => s.b < z).map(s => ({ ...s, n: Math.min(s.n || 16, z - s.b) })), melodia: corta(C.melodia), bombo: corta(C.bombo), caja: corta(C.caja) }; } // solo el principio de la canción
  const k = lim(o.dureza ?? 1, 0, 4), D = o.rejilla ? { ...DUREZA[k], rejilla: 1, formas: DUREZA[k].formas.filter(f => f !== 'onda') } : DUREZA[k], BANDA = o.rejilla ? { ...BANDAS, platillo: [0, 10], rayo: [0, 6] } : BANDAS, piezas = [], red = o.rejilla ? (v, d) => Math[d > 0 ? 'ceil' : 'floor'](v * 2 - d * 1e-6) / 2 : v => v, L = reparte(C, D, k, dado(semilla)), fin = C.tiempos, mg = D.ms * C.bpm / 60000, otra = { ...o.otra }, memo = new Map(); let cupo = 1e9; // otra: veces que se ha rehecho cada frase. memo: líneas de vuelo ya buscadas
  const vel = []; for (const t of L) if (!vel.length || vel[vel.length - 1][1] !== t.v) vel.push([vel.length ? t.b : 0, t.v]);
  // las notas que se pueden tocar: la melodía y, donde calla, los bombos y las cajas
  const mel = C.melodia.map(n => [n[0], n[1]]), tonos = mel.map(n => n[1]), lo = Math.min(...tonos), hi = Math.max(...tonos), tono = b => { let m = lo; for (const n of mel) { if (n[0] > b + .01) break; m = n[1]; } return (m - lo) / (hi - lo || 1); };
  const notas = (a, z) => {
    let r = mel.filter(n => n[0] >= a - 1e-6 && n[0] < z); const calla = r.some((n, i) => i && n[0] - r[i - 1][0] > 2.1); if (r.length < (z - a) * .6 || calla) r = [...r, ...[...C.bombo, ...C.caja].filter(b => b >= a && b < z && !r.some(n => Math.abs(n[0] - b) < .3)).map(b => [b, 60])].sort((p, s) => p[0] - s[0]);
    const u = []; for (const n of r) if (Math.abs(n[0] * 8 - Math.round(n[0] * 8)) < .02 && (!u.length || n[0] - u[u.length - 1] > .2) && !L.some(t => t.pag !== undefined && n[0] > t.b + 7.6 && n[0] < t.b + 9.3)) u.push(n[0]); return u;
  };
  // dado de cada frase de 4 tiempos: sale de sus notas, así que dos frases iguales se juegan igual
  const frase = b => Math.floor(b / 4 + 1e-6), claves = {}, clave = f => claves[f] ??= (() => { const r = mel.filter(n => n[0] >= f * 4 - 1e-6 && n[0] < f * 4 + 4 - 1e-6); let h = 2166136261; for (const n of r) h = mezcla(mezcla(h, Math.round((n[0] - f * 4) * 48)), n[1] - r[0][1] + 64); return h; })(), suerte = b => { const f = frase(b); return dado(mezcla(mezcla(mezcla(semilla, clave(f)), (otra[f] || 0) * 7919 + 1), Math.round((b - f * 4) * 480))); };

  const hace = N => {
    if (o.rejilla) { piezas.length = 0; cuadricula(N, piezas); }
    const nv = N.nv, { x } = N, T = nv.toques, toca = (a, z) => { T.push([a, z ?? a + .2]); };
    // un tramo que se ha rehecho ya unas cuantas veces y sigue siendo cruel va cediendo: de 0 a 1
    const cede = t => { let s = 0; for (let f = frase(t.b); f * 4 < t.z - .1; f++) s += otra[f] || 0; return lim((s - 3) / 6, 0, 1); };
    // ponen las cosas del derecho o, si se juega por el techo, del revés
    const pone = inv => !inv ? { bl: N.bloque, pi: N.pincho, ar: N.aro, tr: N.tramp, si: N.sierra } : { bl: (x, y, w, h) => N.bloque(x, INV - y - h, w, h), pi: (x, y, n) => N.pincho(x, INV - y, n, { r: 2 }), ar: (x, y, q) => N.aro(x, INV - y, q), tr: (x, y, q) => N.tramp(x, INV - y, q, { r: 2 }), si: (x, y, s) => N.sierra(x, INV - y, s) };

    // ---- cubo: suelo con pinchos, escalones, islas sobre un foso, cadenas de aros y trampolines
    const cubo = (t, ult, ant) => {
      const P = pone(t.inv), tope = t.inv ? 3 : 6; let pl = { b: t.b - 1, h: 0, suelo: true }, listo = !t.b ? 3.4 : t.b + (ant && VUELA.has(ant.forma) || t.inv || ant?.inv ? .8 : .45), modo = '', fr = -1, az = suerte(t.b), rep = 0, prev = .5, hoyo = null; const pines = Math.max(1, D.pin - (cede(t) > .5)); const E = notas(listo, t.z), fuera = ult ? fin - 1.2 : t.z - 1.9;
      const cierra = z => { const a = x(pl.b); if (!pl.suelo) P.bl(a, pl.isla ? pl.h - 1 : 0, z - a, pl.isla ? 1 : pl.h); }, llena = z => { if (hoyo !== null && z - hoyo > 1.2) { const n = Math.floor(z - hoyo); P.pi(hoyo + (z - hoyo - n) / 2, 0, n); } hoyo = null; };
      const pisa = (cae, h, isla) => { pl = { b: cae - .12, h, isla: isla && h > 1, suelo: !h }; if (!pl.isla) llena(x(pl.b) - .1); listo = cae + .02; };
      const MODOS = ['suelo', 'sube', 'islas', 'islas', 'aros', 'tramp']; if (k > 1) MODOS.push('aros', 'islas', 'suelo'); if (k > 0 && t.golpe) MODOS.push('aros', 'tramp');
      for (let i = 0; i < E.length; i++) {
        const b = E[i]; if (b < listo - 1e-6) continue; if (b > fuera) break;
        if (frase(b) !== fr) { fr = frase(b); az = suerte(b); let q = MODOS[Math.floor(az() * MODOS.length)]; if (q === modo) { if (++rep > 1) { q = MODOS[(MODOS.indexOf(q) + 2) % MODOS.length]; rep = 0; } } else rep = 0; if (pl.h >= tope - 2 && q === 'sube') q = 'islas'; modo = q; }
        const vb = N.v(b), u = tono(b), d = u - prev; prev = u;
        // trampolín: la nota lanza sola
        if (modo === 'tramp' && b > listo + .12 && b + 1.7 < fuera) { const h = lim(pl.h + (az() < .5 ? 1 : 2), 1, tope), cae = b + vuelo(13.2, h - pl.h); P.tr(x(b) + .4, pl.h, 'alto'); cierra(x(b) + 1.5); hoyo ??= x(b) + 1.7; pisa(cae, h, true); modo = 'islas'; continue; }
        // ¿hay otra nota en pleno salto? entonces, un aro; y otro, y otro
        if (modo === 'aros') {
          const A = []; let q = { b, y: pl.h + .5, v: 8.8 }; while (A.length < (k > 2 ? 3 : k > 0 ? 2 : 1)) { const s = E.find(n => n - q.b > .42 && n - q.b < (q.v > 9 ? 1.3 : .88)); if (!s || s > fuera - .7) break; const e = s - q.b, ya = q.y + q.v * e - G2 / 2 * e * e, alto = k > 0 && az() < .3 && ya < tope + 1; if (ya < 2 || ya + (alto ? 4.95 : 2.2) > (t.inv ? INV - .6 : 13)) break; A.push([s, ya, alto]); q = { b: s, y: ya, v: alto ? 13.2 : 8.8 }; }
          if (A.length) { const h = lim(Math.round(q.y - .5 + (az() < .5 ? 0 : -1) + (q.v > 9 ? 1 : 0)), 1, tope), cae = q.b + vuelo(q.v, h + .5 - q.y); toca(b); cierra(x(b) + .9); hoyo ??= x(b) + 1.1; for (const [s, y, alto] of A) { toca(s); P.ar(x(s), y, alto ? 'alto' : 'salto'); } pisa(cae, h, true); continue; }
        }
        let dh = modo === 'suelo' ? pl.h && az() < .5 ? -1 : 0 : modo === 'sube' ? 1 : d > .04 ? 1 : d < -.25 && pl.h > 3 ? -2 : d < -.04 ? -1 : az() < .5 ? 1 : 0; const isla = modo !== 'suelo' && modo !== 'sube'; if (isla && pl.h + dh < 2) dh = pl.h < 2 ? 1 : 0; if (pl.h + dh > tope) dh = -1; if (pl.h + dh < 0) dh = 0;
        const h = pl.h + dh, cae = b + vuelo(8.8, dh); toca(b);
        if (!isla && !dh && !pl.isla) { // mismo suelo: pinchos o media sierra en medio del salto
          const n = Math.min(pines, vb >= 6 ? 3 : vb >= 5 ? k > 2 ? 3 : 2 : k > 1 && az() < .5 ? 2 : 1), m = x(b) + vb * .5; if (k > 0 && n > 1 && az() < .3) P.si(m, pl.h, n > 2 ? 1.3 : 1); else P.pi(m - n / 2, pl.h, n); listo = cae + .02; if (!pl.suelo) pl.b = Math.min(pl.b, b); else llena(x(b) - .1);
        } else { const z = x(b) + .9; cierra(z); if (isla || pl.isla) hoyo ??= z + .2; else if (dh < 0) P.pi(z + .15, 0, lim(Math.floor(x(cae) - z - 1), 1, D.pin)); pisa(cae, h, isla); }
      }
      const z = ult ? x(fin) + 30 : x(Math.max(listo, Math.min(t.z - 1.5, listo + .6))) + .6; cierra(z); llena(z);
    };

    // ---- bola y rayo: de lado a lado. Un pincho donde se estaría si no se toca y otro donde se caería por tocar antes de tiempo
    const lados = (t, previo) => {
      const H = BANDA[t.forma][1], c = t.forma === 'bola' ? .5 : 0, E = notas(t.b + (VUELA.has(previo.forma) || previo.inv ? .9 : .25), t.z - 1.3), min = Math.max(D.min, c + .08), mt = mg * (1 + .6 * cede(t)), P = []; let lado = 1, ant = t.b - .5, mas = null; for (const b of E) { const az = suerte(b); if (b < ant + min || k < 3 && az() < .12 && b - ant < 1.2) continue; P.push([b, lado]); lado = -lado; ant = b; }
      P.forEach(([b, s], i) => {
        const az = suerte(b + .01), sigue = P[i + 1]?.[0] ?? t.z - .6, xa = red(x(b + mt + (c ? .13 : 0)) + .06, 1) + .5, n = 1 + (az() < .5) + (k > 2 && az() < .5), tope = x(sigue + c) - 1.3 - xa, cu = lim(Math.floor(tope), 1, n); toca(b); if (tope > .4) N.pincho(xa - .5, s > 0 ? 0 : H, cu, { r: s > 0 ? 0 : 2 });
        const desde = mas ?? x(t.b) + 1.5, hasta = red(x(b - mt * 1.2 + c * .7) - .06, -1) - .5; if (i && hasta - desde > .8 && az() < .8) { const q = Math.max(1, Math.min(2, Math.floor(hasta - desde))); N.pincho(hasta - q + .5, s > 0 ? H : 0, q, { r: s > 0 ? 2 : 0 }); } mas = xa + cu;
        const a = b + c, r = sigue - a; if (r > .6 && t.forma === 'bola' && az() < .3) N.sierra(x(a + r / 2), H / 2, .9); // una sierra en medio mientras se rueda
      });
    };

    // ---- vuelo: se dibuja una línea y se buscan los toques que mejor la siguen
    const sigueLinea = (t, a, z, meta, seña, puede) => {
      const e = N.estado(a), ll = [t.b, a, e.y.toFixed(3), e.vy.toFixed(2), e.g, e.puls, seña].join(), ya = memo.get(ll); if (ya) { for (const q of ya) toca(q[0], q[1]); return; } if (!cupo--) throw PAUSA;
      const cada = PASOS / 8, libre = { ...nv, col: [], o: [] }; let F = [{ m: { nv: libre, s: { ...e, usados: [], monedas: [], ev: [], sobre: -1, puls: false, pend: 0 } }, c: 0, p: false, d: 9, de: null }];
      for (let n = Math.round(a * PASOS); n < Math.round(z * PASOS); n += cada) { const S = new Map(), b = n * DT; for (const f of F) for (const p of [false, true]) { if (puede ? p && (f.p || !puede(b)) : p !== f.p && f.d < 2) continue; const q = clona(f.m); let c = f.c + (p !== f.p ? .04 : 0); for (let i = 0; i < cada; i++) { paso(q, p); c += (q.s.y - meta(q.s.n * DT)) ** 2 * DT; } q.s.ev.length = 0; const h = [Math.round(q.s.y * 6), Math.round(q.s.vy * 2), p].join(), w = S.get(h); if (!w || w.c > c) S.set(h, { m: q, c, p, d: p === f.p ? f.d + 1 : 1, de: f, b }); } F = [...S.values()].sort((p, q) => p.c - q.c).slice(0, 80); }
      const R = []; for (let f = F[0]; f && f.de; f = f.de) if (f.p) { if (!puede && R.length && Math.abs(R[R.length - 1][0] - f.b - .125) < 1e-6) R[R.length - 1][0] = f.b; else R.push([f.b, f.b + .125]); } memo.set(ll, R.reverse()); for (const q of R) toca(q[0], q[1]);
    };
    const linea = W => b => { let i = 1; while (i < W.length - 1 && W[i][0] < b) i++; const p = W[i - 1], q = W[i], s = lim((b - p[0]) / (q[0] - p[0] || 1), 0, 1); return p[1] + (q[1] - p[1]) * s * s * (3 - 2 * s); }; // sin senos ni cosenos: así sale idéntico en todos los navegadores
    const obstaculo = (t, b, s) => { // s: 1, estás arriba y cuelga algo del techo; -1, al revés
      const [y0, y1] = BANDA[t.forma], aire = D.aire + .6 * cede(t), az = suerte(b), ys = [-.22, 0, .22].map(d => N.y(b + d)), X = Math.round(x(b)) - 1, doble = k > 1 && az() < .5, alto = Math.max(...ys) + aire, bajo = Math.min(...ys) - aire, sierra = k > 0 && az() < .3, pin = az() < .5;
      if ((s > 0 || doble) && alto < y1 - .6) { const h = Math.ceil(alto * 2) / 2; if (sierra) N.sierra(x(b), alto + 1.25, 1.4); else if (pin && y1 - h > 2.4) { N.bloque(X, h + 1, 2, y1 - h - 1); N.pincho(X, h + 1, 2, { r: 2 }); } else N.bloque(X, h, 2, y1 - h); }
      if ((s < 0 || doble) && bajo > y0 + .6) { const h = Math.floor(bajo * 2) / 2; if (sierra) N.sierra(x(b), bajo - 1.25, 1.4); else if (pin && h - y0 > 2) { N.bloque(X, y0, 2, h - 1 - y0); N.pincho(X, h - 1, 2); } else N.bloque(X, y0, 2, h - y0); }
    };
    const vuela = t => {
      const [y0, y1] = BANDA[t.forma], a = t.b, z = t.z - .6, medio = t.b + 8, E = new Set(notas(a, z).map(n => Math.round(n * 8))), puede = t.forma === 'platillo' ? b => E.has(Math.round(b * 8)) || Math.abs(b * 2 - Math.round(b * 2)) < .01 : null, W = [];
      let sube = 1; for (let b = Math.ceil(a) + 2; b < z;) { const az = suerte(b), u = .5 * tono(b) + .5 * az(); if (!t.gira || Math.abs(b - medio - .5) > .9) { W.push([b, lim(sube > 0 ? y0 + 5.6 + u * (y1 - y0 - 7.8) : y0 + 2 + u * 2.4, y0 + 1.8, y1 - 1.8), sube]); sube = -sube; } b += az() < .6 ? 2 : 1.5; }
      const partes = t.gira ? [[a, medio], [medio, z]] : [[a, z]]; for (const [p, q] of partes) { if (p === medio && t.gira) N.grav(medio, -1); const V = [[p, N.y(p)], ...W.filter(w => w[0] > p && w[0] < q), [q, (y0 + y1) / 2 - (t.gira ? 0 : 1)]]; sigueLinea(t, p, q, linea(V), V.map(w => w[0] + ':' + w[1].toFixed(2)).join(), puede); N.y(q); }
      const hasta = t.tunel ? medio : z; for (let i = 0; i < W.length; i++) { const [b, , s] = W[i], g = W[i + 1]; if (b > hasta) break; obstaculo(t, b, s); if (!g || g[0] > hasta) continue; const m = (b + g[0]) / 2, az = suerte(m + .003); if (az() < .5) { const y = N.y(m), arr = y < (y0 + y1) / 2, q = arr ? y1 : y0, cerca = Math.min(...[-.45, -.25, 0, .25, .45].map(d => Math.abs(q - N.y(m + d)))); if (cerca > D.aire + 1.2) N.pincho(Math.round(x(m)) - 1, q, 2, { r: arr ? 2 : 0 }); } }
      if (t.tunel) N.tunel(medio + .5, z - .5, { holgura: b => D.aire + .5 * cede(t) - .15 + Math.max(0, 1 - (b - medio - .5) / 1.5) * 1.5, paso: 2 });
    };
    // con gemelo: los dos rodean por lados contrarios lo que hay en el centro, y entre medias los juntan las paredes
    const gemelos = t => {
      const [y0, y1] = BANDA.nave, c = (y0 + y1) / 2, a = t.b, z = t.z - .6, W = [], V = [[a, N.y(a)], [a + 1.5, c]], ce = cede(t), aire = D.aire + .4 * ce, cada = k > 2 && ce < .3 ? 2 : 3; let s = 1; N.gemelo(t.b - .25, 1); for (let b = Math.ceil(a) + 3; b < z - .4; b += cada) { const az = suerte(b), of = aire + .8 + (cada < 3 ? .4 : .7) * az(); W.push([b, of]); V.push([b, c + s * of]); if (b + cada / 2 < z) V.push([b + cada / 2, c]); s = -s; } V.push([z, c]); sigueLinea(t, a, z, linea(V), V.map(w => w[0] + ':' + w[1].toFixed(2)).join(), null); N.y(z);
      for (const [b] of W) { const az = suerte(b + .004), sep = Math.min(...[-.2, 0, .2].map(d => Math.abs(N.y(b + d) - c))), r = sep - aire + .55; if (r > .5) { if (az() < .6) N.sierra(x(b), c, Math.min(1.9, r + .3)); else { const q = Math.min(1.5, Math.floor(r * 2) / 2); N.bloque(x(b) - 1, c - q, 2, q * 2); } } const m = b + cada / 2; if (m < z - .3 && az() < .75) { const e = Math.max(...[-.2, 0, .2].map(d => Math.abs(N.y(m + d) - c))) + aire + (cada < 3 ? .75 : .2), h = Math.floor((c - y0 - e) * 2) / 2; if (h > .4) { N.bloque(x(m) - 1, y0, 2, h); N.bloque(x(m) - 1, y1 - h, 2, h); } } }
    };
    const onda = t => {
      const [y0, y1] = BANDA.onda, v = t.v, E = notas(t.b, t.z - .8), G = []; let y = N.y(t.b), arriba = false, ant = t.b, des = 0;
      E.forEach((b, i) => { const sig = E[i + 1] ?? t.z - .8; if (b - ant < .36 && i) return; const g = arriba ? 1 : -1, yb = Math.max(.2, y + g * (b - ant) * v), yk = yb + g * (sig - b) * v, az = suerte(b); y = yb; ant = b; if (arriba ? yk > y1 - 1.3 || az() < .6 : yk < y0 + 1.1 || az() < .6) { arriba = !arriba; if (arriba) des = b; else G.push([des, b]); } });
      if (arriba) G.push([des, t.z - .8]); for (const q of G) toca(q[0], q[1]); N.pasillo(t.b + 1, t.z - .7, { hueco: b => D.hueco + .5 * cede(t) + Math.max(0, 1 - (b - t.b - 1) / 2) * 1.5 });
    };

    L.forEach((t, i) => {
      const ult = i === L.length - 1, ant = L[i - 1]; if (i) { const q = t.b - .5, banda = t.inv ? [0, INV] : BANDA[t.forma] || null; if (ant.gem) N.gemelo(q, 0); const g = N.estado(q - .05).g, quiere = t.inv ? -1 : 1; if (t.forma !== ant.forma || BANDA[t.forma]) N.forma(q, t.forma, banda); else if (t.inv || ant.inv) N.banda(q, banda); if (g !== quiere) N.grav(q, quiere); }
      if (t.forma === 'cubo') cubo(t, ult, ant); else if (t.forma === 'bola' || t.forma === 'rayo') lados(t, ant); else if (t.forma === 'onda') onda(t); else if (t.gem) gemelos(t); else vuela(t); if (t.pag !== undefined) N.voltea(t.b + 8, t.pag);
    });
  };

  const def = { id: o.id || 'g' + semilla, nombre: o.nombre || nombre(semilla), lados: D.lados, cancion: C.id, bpm: C.bpm, fin, vel, toques: [], arte: o.arte || C.id.replace('c', 'n'), demo: 0, generado: 1, hace };
  // ---------- examen: lo juega la partitura y, tramo a tramo, gente con 25 ms de error. Devuelve las frases que hay que rehacer
  function* examen(nv) {
    const m = crea(nv), p = Niveles.boton(nv.toques), F = []; while (!m.s.muerto && !m.s.fin) { const b = m.s.n * DT; if (F.length < L.length && b >= L[F.length].b - 1.5 - 1e-9) F.push(clona(m)); paso(m, p(b)); m.s.ev.length = 0; } if (m.s.muerto) return [[frase(m.s.n * DT), 9]];
    const N = 14, llega = {}, cae = {}; for (const [i, t] of L.entries()) { for (let j = 0; j < N; j++) { const q = Gente.juega(nv, 25, { m: clona(F[i]), hasta: Math.min(t.z + .5, fin) * PASOS, az: dado(j * 131 + i) }), f = frase(q.s.n * DT); for (let g = frase(t.b); g <= Math.min(f, frase(t.z - .1)); g++) llega[g] = (llega[g] || 0) + 1; if (q.s.muerto) cae[f] = (cae[f] || 0) + 1; } yield; }
    const T = Object.entries(cae).map(([f, n]) => [+f, n / Math.max(4, llega[f] || N)]), mal = T.filter(q => q[1] > D.cruel); if (mal.length) return mal;
    return T.reduce((s, q) => s * (1 - q[1]), 1) < D.acaba ? T.sort((p, q) => q[1] - p[1]).slice(0, 2) : []; // ninguna es cruel, pero entre todas casi no dejan acabar a nadie: se rehacen las dos peores
  }
  // buscar las líneas de vuelo es lo que más tarda: cuando se va a ratos, se hace una por pasada y se vuelve a empezar con ella ya hecha
  function* compila() { for (;;) { cupo = o.aratos ? 1 : 1e9; try { return Niveles.compila({ ...def, sinAdorno: true }); } catch (e) { if (e !== PAUSA) throw e; yield; } } }
  if (o.otra) { const nv = yield* compila(), m = crea(nv), p = Niveles.boton(nv.toques); while (!m.s.muerto && !m.s.fin) { paso(m, p(m.s.n * DT)); m.s.ev.length = 0; } if (!nv.fallo && m.s.fin) { def.tramos = L; def.otra = { ...otra }; return def; } } // ya venía examinado
  const rehaz = f => { otra[f] = (otra[f] || 0) + 1; }; let mejor = null, vueltas = 0, fallos = 0, examenes = 0;
  for (; vueltas < 60; vueltas++) {
    const nv = yield* compila(); yield; if (nv.fallo) { const f = frase(nv.fallo.b); rehaz(fallos++ % 3 === 2 ? Math.max(0, f - 1) : f); continue; }
    const mal = yield* examen(nv), peso = mal.reduce((s, q) => s + q[1], 0); if (!mejor || peso < mejor.peso) mejor = { peso, peor: Math.max(0, ...mal.map(q => q[1])), otra: { ...otra } }; if (!mal.length || ++examenes > 12) break; for (const [f] of mal) rehaz(f);
  }
  if (!mejor || mejor.peso >= 9 || !o.vale && mejor.peor > Math.max(.4, D.cruel * 1.5)) return null; // no ha habido manera: mejor otra semilla
  for (const f in otra) delete otra[f]; Object.assign(otra, mejor.otra); def.tramos = L; def.vueltas = vueltas; def.peso = mejor.peso; def.otra = { ...otra }; if (o.rejilla) { yield; const nv = yield* compila(), ya = new Set(); def.piezas = piezas.filter(q => !ya.has(q + '') && ya.add(q + '')); def.partitura = nv.toques; } return def;
}
const FIGURAS = ['Arista', 'Ápice', 'Mediana', 'Secante', 'Cuerda', 'Lúnula', 'Espiral', 'Rombo', 'Prisma', 'Toro', 'Hélice', 'Cono', 'Elipse', 'Parábola', 'Hipérbola', 'Cicloide', 'Cardioide', 'Astroide', 'Lemniscata', 'Catenaria', 'Evoluta', 'Trébol', 'Nefroide', 'Trapecio', 'Tetraedro', 'Icosaedro', 'Radián', 'Cateto', 'Apotema', 'Sagita'], nombre = s => `${FIGURAS[mezcla(s, 77) % FIGURAS.length]} ${mezcla(s, 5) % 900 + 100}`;
const nivel = (s, C, o) => { const g = inventa(s, C, o); for (;;) { const r = g.next(); if (r.done) return r.value; } };
// igual, pero a ratos: deja que se dibuje entre paso y paso. sigue() dice si todavía hace falta
async function poco(s, C, o, sigue = () => true) { const g = inventa(s, C, { ...o, aratos: 1 }); for (;;) { const r = g.next(); if (r.done) return r.value; await new Promise(q => setTimeout(q, 8)); if (!sigue()) return null; } }
globalThis.Generador = { nivel, poco, nombre, DUREZA };
})();
