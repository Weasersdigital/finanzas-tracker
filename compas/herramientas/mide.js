#!/usr/bin/env node
'use strict';
// MIDE: dice con números (y con un dibujo) cómo suena una canción, para quien no puede escucharla.
//
//   node mide.js ../musica/c1.mp3                      informe; si al lado está c1.json, lo usa para hablar en tiempos y secciones
//   node mide.js ../musica/c1.mp3 --png foto.png       además, dibujo: onda, espectrograma, energía y secciones
//   node mide.js algo.wav --desde 64 --hasta 80        solo ese tramo (en tiempos si hay json; si no, en segundos)
//
// Qué mirar: sonoridad -11 ±1 LUFS, pico real por debajo de -1 dB, pendiente de -4,5 ±2 dB por octava, correlación por encima de 0,2,
// ningún chasquido suelto, ningún tramo mudo, el drop al menos 5 LU por encima de la calma y el pulso por encima de 1,2 en un móvil.

const fs = require('fs'), path = require('path'), zlib = require('zlib'), { spawnSync } = require('child_process');
const S = require('./sinte.js');
const { SR, enDB } = S;

// =====================================================================================================
// LEER
// =====================================================================================================
function decodifica(ruta) { // cualquier audio que entienda ffmpeg -> { L, R, n }
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', ruta, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error('ffmpeg no puede leer ' + ruta + ': ' + r.stderr);
  const x = new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + (r.stdout.length & ~7)));
  const n = x.length >> 1, L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    L[i] = x[2 * i];
    R[i] = x[2 * i + 1];
  }
  return { L, R, n };
}

// La marca de sincronía: el pulso de cinco muestras que empieza a los 0,100 s. Devuelve la muestra en la que empieza.
function buscaMarca(a) {
  const fin = Math.min(a.n, Math.round(0.3 * SR));
  let m = 0, suma = 0, peso = 0;
  for (let i = 0; i < fin; i++) m = Math.max(m, Math.abs(a.L[i]));
  if (m < 0.3) return null;
  for (let i = 0; i < fin; i++) { // centro de gravedad de lo que pasa de la mitad del pico
    const v = Math.abs(a.L[i]);
    if (v <= m / 2) continue;
    suma += i * v;
    peso += v;
  }
  return suma / peso - 2;
}

// =====================================================================================================
// GOLPES Y CHASQUIDOS
// =====================================================================================================
// Dónde empieza de verdad cada bombo. El arranque se mira en el clic, sumando el de todos los golpes. La dispersión (cuánto se adelanta
// o se retrasa cada uno), comparando sus graves con los del golpe medio; si el bombo va afinado, antes se juntan los golpes por notas.
function mideGolpes(a, t0, mt, tiempos) {
  const W = Math.round(0.05 * SR), D = Math.round(0.012 * SR); // ventana a cada lado y desplazamiento máximo que se busca
  const pos = tiempos.map(b => Math.round(t0 + b * mt)).filter(p => p > W + D && p < a.n - 2 * W);
  if (pos.length < 4) return null;
  const mono = new Float32Array(a.n);
  for (let i = 0; i < a.n; i++) mono[i] = (a.L[i] + a.R[i]) / 2;

  const grave = Float32Array.from(mono), c = S.coefs('pb', 220); // paso bajo de ida y vuelta, para que no retrase nada
  for (let v = 0; v < 2; v++) {
    S.biquad(grave, 0, a.n, c);
    grave.reverse();
  }
  const desde = W - 200, hasta = 2 * W - D, err = [];
  const compara = (lista, modelos) => { // los golpes de la lista que se parecen a la media de los modelos, y cuánto se apartan de ella
    const medio = new Float64Array(2 * W), R = [];
    for (const p of modelos) for (let i = 0; i < 2 * W; i++) medio[i] += grave[p - W + i] / modelos.length;
    let em = 1e-9;
    for (let i = desde; i < hasta; i += 4) em += medio[i] * medio[i];
    for (const p of lista) {
      let mejor = -1, d = 0;
      for (let q = -D; q <= D; q++) {
        let s = 0, e = 1e-9;
        for (let i = desde; i < hasta; i += 4) {
          const v = grave[p - W + i + q];
          s += v * medio[i];
          e += v * v;
        }
        s /= Math.sqrt(e * em);
        if (s > mejor) [mejor, d] = [s, q];
      }
      if (mejor > 0.95) R.push([p, (d / SR) * 1000]);
    }
    return R;
  };
  let quedan = pos;
  for (let v = 0; v < 24 && quedan.length > 1; v++) { // los que se parecen al primero que queda forman un grupo
    const suyos = compara(quedan, quedan.slice(0, 1)).map(x => x[0]);
    if (suyos.length > 1) err.push(...compara(suyos, suyos).map(x => Math.abs(x[1]))); // uno solo va tapado por otra cosa: no sirve
    quedan = quedan.filter((p, i) => i && !suyos.includes(p));
  }

  const agudo = Float32Array.from(mono), e = new Float64Array(2 * W), s = new Float64Array(2 * W), v = 22; // energía media del clic
  S.biquad(agudo, 0, a.n, S.coefs('pa', 1200));
  for (const p of pos) for (let i = 0; i < 2 * W; i++) e[i] += agudo[p - W + i] ** 2;
  for (let i = v; i < 2 * W - v; i++) for (let k = -v; k <= v; k++) s[i] += e[i + k];
  let base = 0, alto = 0, j = W - 500;
  for (let i = W - 900; i < W - 300; i++) base = Math.max(base, s[i]);
  for (let i = W - 300; i < W + 700; i++) alto = Math.max(alto, s[i]);
  while (j < W + 700 && s[j] < base + (alto - base) * 0.35) j++;

  err.sort((x, y) => x - y);
  const mediana = err[err.length >> 1] ?? 0, peor = err[Math.floor(err.length * 0.98)] ?? 0;
  return { arranque: ((j - W) / SR) * 1000, mediana, peor, n: err.length, de: pos.length };
}

// Chasquidos: ráfagas cortísimas de agudos (por encima de 12 kHz) sin nada parecido ni justo antes ni justo después. Así suenan un
// corte, un salto de la onda o una muestra rota; un plato, una caja o el ataque de una nota siguen sonando un poco. Devuelve sus muestras.
function chasquidos(a, i0, i1) {
  const P = 16, CERCA = 40, LEJOS = 165, n = Math.floor((i1 - i0) / P), lista = []; // trozos de un tercio de milésima; 15 y 60 ms
  for (const canal of [a.L, a.R]) {
    const x = canal.slice(i0, i1), e = new Float64Array(n), suma = new Float64Array(n + 1), rafagas = [];
    for (let v = 0; v < 2; v++) S.biquad(x, 0, x.length, S.coefs('pa', 12000));
    for (let k = 0; k < n; k++) {
      for (let i = k * P; i < k * P + P; i++) e[k] += (x[i] * x[i]) / P;
      suma[k + 1] = suma[k] + e[k];
    }
    const media = (k, q) => (suma[q] - suma[k]) / (q - k);
    for (let k = CERCA; k < n - CERCA; k++) {
      if (e[k] < 1e-6 || e[k] < e[k - 1] || e[k] < e[k + 1]) continue;
      const veces = e[k] / (Math.max(media(k - CERCA, k - 3), media(k + 6, k + CERCA)) + 1e-12); // cuánto destaca, en energía
      if (veces > 9) rafagas.push({ k, veces });
    }
    for (const { k, veces } of rafagas) {
      if (veces < 30 || e[k] < 4e-6) continue;
      // si cerca hay otras tres parecidas, es la propia onda: un bajo que gruñe da una en cada vuelta
      if (rafagas.filter(r => r.k !== k && Math.abs(r.k - k) < LEJOS && e[r.k] > e[k] / 4).length >= 3) continue;
      const t = i0 + k * P;
      if (!lista.some(y => Math.abs(y - t) < 400)) lista.push(t);
    }
  }
  return lista.sort((p, q) => p - q);
}

// El pulso en un altavoz de móvil, que no da graves: cuánto más fuertes son los ataques en los tiempos que en los contratiempos.
// Un ataque es cuánto crecen de golpe todas las frecuencias entre 350 Hz y 9 kHz. Devuelve una cifra por sección.
function pulsos(a, t0, mt, secciones) {
  const N = 512, H = 110, n = Math.floor((a.n - N) / H), K = N / 2, x = new Float32Array(a.n), F = new Float32Array(n), ventana = [];
  for (let i = 0; i < a.n; i++) x[i] = (a.L[i] + a.R[i]) / 2;
  S.biquad(x, 0, a.n, S.coefs('pa', 350));
  S.biquad(x, 0, a.n, S.coefs('pb', 9000));
  let fuerte = 1e-9;
  const antes = [1, 2, 3, 4].map(() => new Float64Array(K)), re = new Float64Array(N), im = new Float64Array(N);
  for (let j = 0; j < N; j++) ventana.push(0.5 - 0.5 * Math.cos((2 * Math.PI * j) / N));
  for (let i = 0; i < a.n; i += H) fuerte = Math.max(fuerte, Math.abs(x[i]));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < N; j++) re[j] = x[i * H + j] * ventana[j];
    im.fill(0);
    S.fft(re, im);
    const viejo = antes[i % 4]; // el espectro de hace cuatro pasos, diez milésimas
    for (let k = 1; k < K; k++) {
      const v = Math.log1p((Math.hypot(re[k], im[k]) * 1.5) / fuerte);
      if (i >= 4 && v > viejo[k]) F[i] += v - viejo[k];
      viejo[k] = v;
    }
  }
  const ataque = b => {
    const c = Math.round((t0 + b * mt - N / 2) / H);
    let m = 0;
    for (let i = Math.max(0, c - 4); i < c + 10 && i < n; i++) m = Math.max(m, F[i]);
    return m;
  };
  return secciones.map(({ b, n: dura }) => {
    let en = 0, contra = 1e-9;
    for (let i = b; i < b + dura; i++) {
      en += ataque(i);
      contra += ataque(i + 0.5);
    }
    return en / contra;
  });
}

// Ratos sin sonido. Un silencio de hasta un tiempo es el hueco de antes de un drop y no cuenta.
function mudos(a, i0, i1, minimo) {
  const lista = [], P = Math.round(0.05 * SR);
  let desde = -1;
  for (let i = i0; i <= i1; i += P) {
    let s = 0;
    for (let j = i; j < Math.min(i + P, a.n); j++) s += a.L[j] ** 2 + a.R[j] ** 2;
    const callado = i + P <= i1 && enDB(Math.sqrt(s / 2 / P)) < -60;
    if (callado && desde < 0) desde = i;
    if (callado || desde < 0) continue;
    if (i - desde > minimo) lista.push([desde, i]);
    desde = -1;
  }
  return lista;
}

// =====================================================================================================
// EL INFORME
// =====================================================================================================
function tramo(a, e, i0, i1, off) { // medidas entre dos muestras; e: energía ponderada por décimas de segundo desde la muestra off
  let l = 0, r = 0, lr = 0, pico = 0, cl = 0, cr = 0;
  for (let i = i0; i < i1; i++) {
    const x = a.L[i], y = a.R[i], m = Math.max(Math.abs(x), Math.abs(y));
    l += x * x;
    r += y * y;
    lr += x * y;
    cl += x;
    cr += y;
    if (m > pico) pico = m;
  }
  const n = Math.max(1, i1 - i0), P = SR / 10, esp = S.espectro(a.L, a.R, i0, i1, false);
  const banda = (f, g) => { // energía total de las octavas entre f y g
    const suma = S.CENTROS.reduce((t, c, k) => (c > f && c < g ? t + Math.pow(10, esp[k] / 10) * c * 0.707 : t), 1e-9);
    return 10 * Math.log10(suma);
  };
  return {
    lufs: S.lufsDe(e, Math.ceil((i0 - off) / P), Math.floor((i1 - off) / P)),
    pico: enDB(pico), cresta: enDB(pico) - enDB(Math.sqrt((l + r) / 2 / n)),
    corr: lr / Math.sqrt(l * r + 1e-20), continua: Math.max(Math.abs(cl), Math.abs(cr)) / n,
    esp, grave: banda(40, 100), medio: banda(400, 3000), agudo: banda(6000, 20000)
  };
}
function pendiente(esp) { // la recta que mejor sigue las octavas de 125 Hz a 8 kHz, en dB por octava
  const x = S.CENTROS.slice(2, 9).map(Math.log2), y = esp.slice(2, 9), media = v => v.reduce((s, q) => s + q, 0) / v.length;
  const mx = media(x), my = media(y), m = media(x.map((v, i) => (v - mx) * (y[i] - my))) / media(x.map(v => (v - mx) ** 2));
  return { m, desvio: y.map((v, i) => v - my - m * (x[i] - mx)) };
}

// a: lo que devuelve decodifica. json: la ficha de la canción, si la hay. o: { desde, hasta, bombos: qué golpes medir }
function informe(a, json, o = {}) {
  const marca = buscaMarca(a), conMarca = marca !== null && !!json;
  const mt = json ? (60 / json.bpm) * SR : SR, t0 = conMarca ? marca + 0.25 * SR : 0; // muestras por tiempo y muestra del tiempo 0
  const en = b => Math.max(0, Math.min(a.n, Math.round(t0 + b * mt))), dentro = b => b >= desde && b < hasta;
  const desde = o.desde ?? 0, hasta = o.hasta ?? (json ? json.tiempos + json.cola : a.n / SR), i0 = en(desde), i1 = en(hasta);
  const e = S.trozosK(a.L, a.R, i0, i1), R = { marca, t0, mt, i0, i1, desde, hasta, secciones: [] };
  R.total = tramo(a, e, i0, i1, i0);
  R.total.picoReal = enDB(S.picoReal(a.L, a.R, i0, i1));
  R.pend = pendiente(S.espectro(a.L, a.R, i0, i1, true));
  const ataques = []; // un ataque no es un chasquido
  if (json) {
    for (const s of json.secciones)
      if (s.b < hasta && s.b + s.n > desde)
        R.secciones.push({ ...s, ...tramo(a, e, en(Math.max(desde, s.b)), en(Math.min(hasta, s.b + s.n)), i0) });
    const primero = L => L.map(x => x[0]);
    ataques.push(...json.bombo, ...json.caja, ...json.plato, ...primero(json.melodia), ...primero(json.bajo), json.tiempos);
    ataques.push(...json.secciones.map(s => s.b));
  }
  if (conMarca) {
    const sueltos = (b, i, L) => dentro(b) && !(b - L[i - 1] <= 0.4) && !(L[i + 1] - b <= 0.4); // sin otro bombo pegado
    R.bombo = mideGolpes(a, t0, mt, (o.bombos || json.bombo).filter(sueltos));
  }
  if (conMarca) pulsos(a, t0, mt, R.secciones).forEach((v, i) => (R.secciones[i].pulso = v));
  const esAtaque = i => ataques.some(b => Math.abs(i - t0 - b * mt) < 0.006 * SR), tiempo = i => (i - t0) / mt;
  R.chasquidos = chasquidos(a, i0, i1).map(i => ({ b: tiempo(i), suelto: !esAtaque(i) }));
  const fin = json ? Math.min(i1, en(json.tiempos)) : i1, minimo = Math.max(0.25 * SR, json ? 1.05 * mt : 0);
  R.mudos = mudos(a, i0, fin, minimo).map(x => x.map(tiempo));
  return R;
}

function texto(R) {
  const T = [], t = R.total, b = R.bombo, f = (x, n = 1) => x.toFixed(n), der = (x, n) => String(x).padStart(n);
  const nota = c => (c >= 1000 ? c / 1000 + 'k' : c), sueltos = R.chasquidos.filter(c => c.suelto);
  T.push(
    `Sonoridad ${f(t.lufs)} LUFS   pico real ${f(t.picoReal, 2)} dBTP   cresta ${f(t.cresta)} dB   ` +
      `correlación ${f(t.corr, 2)}   continua ${t.continua.toExponential(1)}`
  );
  T.push(`Pendiente ${f(R.pend.m, 2)} dB por octava entre 125 Hz y 8 kHz (densidad)`);
  const octavas = S.CENTROS.map((c, i) => `${nota(c)}:${f(t.esp[i] - t.esp[5])} (${f(S.OBJETIVO[i])})`);
  T.push('Octavas, en dB sobre la de 1 kHz (y lo que se busca): ' + octavas.join('  '));
  if (R.marca !== null)
    T.push(`Marca: empieza en la muestra ${f(R.marca, 2)} (debe ser 4410) -> error ${f(((R.marca - 4410) / SR) * 1000, 3)} ms`);
  if (b)
    T.push(
      `Bombo (${b.n} golpes medidos de ${b.de}): arranca a ${f(b.arranque, 2)} ms de su tiempo; ` +
        `dispersión mediana ${f(b.mediana, 2)} ms, peor ${f(b.peor, 2)} ms`
    );
  const donde = sueltos.slice(0, 12).map(c => f(c.b, 2)).join(', ');
  T.push(`Chasquidos sueltos: ${sueltos.length} ${donde}   (coinciden con un golpe: ${R.chasquidos.length - sueltos.length})`);
  T.push(`Tramos mudos: ${R.mudos.map(x => x.map(y => f(y, 2)).join('-')).join(', ') || 'ninguno'}`);
  if (!R.secciones.length) return T.join('\n');
  T.push('', 'sección         b    n    LUFS   pico  cresta  corr  graves  medios  agudos  pulso en un móvil');
  for (const x of R.secciones) {
    const v = [[f(x.lufs), 8], [f(x.pico), 7], [f(x.cresta), 8], [f(x.corr, 2), 6], [f(x.grave), 8], [f(x.medio), 8], [f(x.agudo), 8]];
    if (x.pulso) v.push([f(x.pulso, 2), 7]);
    T.push(x.nombre.padEnd(13) + der(x.b, 4) + der(x.n, 5) + v.map(y => der(...y)).join(''));
  }
  return T.join('\n');
}

// =====================================================================================================
// EL DIBUJO: onda, espectrograma con la frecuencia en octavas, energía y rótulos
// =====================================================================================================
function png(ruta, ancho, alto, rgb) { // escribe una imagen PNG a mano
  const tabla = new Int32Array(256).map((_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? -306674912 ^ (n >>> 1) : n >>> 1;
    return n;
  });
  const suma = b => {
    let c = -1;
    for (const x of b) c = tabla[(c ^ x) & 255] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  };
  const trozo = (tipo, d) => {
    const b = Buffer.alloc(12 + d.length);
    b.writeUInt32BE(d.length, 0);
    b.write(tipo, 4, 'latin1');
    d.copy(b, 8);
    b.writeUInt32BE(suma(b.subarray(4, 8 + d.length)), 8 + d.length);
    return b;
  };
  const cabecera = Buffer.alloc(13), fila = ancho * 3, datos = Buffer.alloc(alto * (1 + fila));
  cabecera.writeUInt32BE(ancho, 0);
  cabecera.writeUInt32BE(alto, 4);
  cabecera[8] = 8; // ocho bits por color
  cabecera[9] = 2; // rojo, verde y azul
  for (let y = 0; y < alto; y++) Buffer.from(rgb.buffer, y * fila, fila).copy(datos, y * (1 + fila) + 1);
  const firma = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), vacio = Buffer.alloc(0);
  fs.writeFileSync(ruta, Buffer.concat([firma, trozo('IHDR', cabecera), trozo('IDAT', zlib.deflateSync(datos)), trozo('IEND', vacio)]));
}

// Letras de 3 por 5 puntos: cinco cifras, una por fila, con los tres puntos en binario
const LETRA = {
  A: 25755, B: 65656, C: 34443, D: 65556, E: 74647, F: 74644, G: 34553, H: 55755, I: 72227, J: 11152, K: 55655, L: 44447, M: 57755,
  N: 65555, O: 25552, P: 65644, Q: 25563, R: 65655, S: 34216, T: 72222, U: 55557, V: 55522, W: 55775, X: 55255, Y: 55222, Z: 71247,
  0: 75557, 1: 26227, 2: 71747, 3: 71317, 4: 55711, 5: 74717, 6: 74757, 7: 71122, 8: 75757, 9: 75717,
  '-': 700, '.': 2, ':': 2020, '/': 11244, '+': 2720
};
const PALETA = [ // de lo que no suena a lo que más suena
  [0, 0, 4], [28, 16, 68], [79, 18, 123], [129, 37, 129], [181, 54, 122], [229, 80, 100], [251, 135, 97], [254, 194, 135], [252, 253, 191]
];

function dibuja(ruta, a, R, json) {
  const ANCHO = 1700, MARGEN = 46, ONDA = 90, ESPECTRO = 620, ENERGIA = 40, ALTO = ONDA + ESPECTRO + ENERGIA + 34;
  const img = new Uint8Array(ANCHO * ALTO * 3).fill(10), w = ANCHO - MARGEN, { i0, i1 } = R, paso = (i1 - i0) / w;
  const equis = b => MARGEN + (R.t0 + b * R.mt - i0) / paso; // columna en la que cae un tiempo
  const pon = (x, y, c, f = 1) => { // un punto; f: cuánto tapa lo que hay debajo
    x |= 0;
    y |= 0;
    if (x < 0 || y < 0 || x >= ANCHO || y >= ALTO) return;
    for (let j = 0, k = (y * ANCHO + x) * 3; j < 3; j++, k++) img[k] = img[k] * (1 - f) + c[j] * f;
  };
  const escribe = (txt, x, y, c, z = 2) => {
    const limpio = String(txt).normalize('NFD').toUpperCase().replace(/[^A-Z0-9\-.:/+ ]/g, '');
    for (const q of limpio) {
      const g = String(LETRA[q] ?? 0).padStart(5, '0');
      for (let f = 0; f < 5 * z; f++)
        for (let b = 0; b < 3 * z; b++) if ((Number(g[(f / z) | 0]) >> (2 - ((b / z) | 0))) & 1) pon(x + b, y + f, c);
      x += 4 * z;
    }
  };

  // --- la onda: en oscuro los picos y en claro el valor eficaz
  for (let x = 0; x < w; x++) {
    const p = Math.floor(i0 + x * paso), q = Math.floor(p + paso), c = ONDA / 2 + 12, h = ONDA / 2 - 4;
    let m = 0, M = 0, s = 0;
    for (let i = p; i < q; i++) {
      const v = (a.L[i] + a.R[i]) / 2;
      if (v < m) m = v;
      if (v > M) M = v;
      s += v * v;
    }
    s = Math.sqrt(s / (q - p));
    for (let y = c - M * h; y <= c - m * h; y++) pon(MARGEN + x, y, [70, 130, 190]);
    for (let y = c - s * h; y <= c + s * h; y++) pon(MARGEN + x, y, [150, 215, 255]);
  }

  // --- el espectrograma, con dos tamaños de ventana: larga para los graves (afina la nota) y corta para lo demás (afina el momento).
  // Se inclina 4,5 dB por octava, así una mezcla equilibrada se ve igual de clara de arriba abajo.
  const y0 = ONDA + 16, ventanas = [8192, 2048], columna = ventanas.map(n => new Float64Array(n / 2));
  const filas = Array.from({ length: ESPECTRO }, (_, y) => {
    const f = 30 * Math.pow(18000 / 30, 1 - y / ESPECTRO), t = f < 350 ? 0 : 1;
    return [t, (f * ventanas[t]) / SR, 4.5 * Math.log2(f / 1000)];
  });
  for (let x = 0; x < w; x++) {
    ventanas.forEach((n, t) => {
      const re = new Float64Array(n), im = new Float64Array(n), c = Math.floor(i0 + (x + 0.5) * paso - n / 2);
      for (let j = Math.max(0, -c); j < n && c + j < a.n; j++) {
        const v = 0.25 - 0.25 * Math.cos((2 * Math.PI * j) / n);
        re[j] = (a.L[c + j] + a.R[c + j]) * v;
        im[j] = (a.L[c + j] - a.R[c + j]) * v;
      }
      S.fft(re, im);
      for (let k = 1; k < n / 2; k++) columna[t][k] = (re[k] ** 2 + im[k] ** 2 + re[n - k] ** 2 + im[n - k] ** 2) / n / 2048;
    });
    filas.forEach(([t, k, sube], y) => {
      const j = k | 0, u = k - j, v = 10 * Math.log10(columna[t][j] * (1 - u) + columna[t][j + 1] * u + 1e-12) + sube;
      const z = Math.max(0, Math.min(0.999, (v + 82) / 58)) * 8, q = z | 0;
      pon(MARGEN + x, y0 + y, PALETA[q].map((c, i) => c + (PALETA[q + 1][i] - c) * (z - q)));
    });
  }

  // --- rótulos: frecuencias, energía, compases y secciones
  const gris = [170, 170, 190], verde = [120, 255, 170], blanco = [255, 255, 255];
  for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
    const y = y0 + ESPECTRO * (1 - Math.log(f / 30) / Math.log(600));
    for (let x = MARGEN; x < ANCHO; x += 6) pon(x, y, blanco, 0.25);
    escribe(f >= 1000 ? f / 1000 + 'K' : f, 6, y - 5, gris);
  }
  if (json) {
    const pie = y0 + ESPECTRO + 6 + ENERGIA, cada = R.hasta - R.desde > 60 ? 16 : 4;
    for (let x = 0; x < w && json.energia; x++) {
      const v = json.energia[Math.floor(((i0 + x * paso - R.t0) / R.mt) * 4)] ?? 0;
      for (let y = 0; y < v * ENERGIA; y++) pon(MARGEN + x, pie - y, [255, 190, 90], 0.8);
    }
    for (let b = Math.ceil(R.desde / 4) * 4; b <= R.hasta; b += 4) {
      for (let y = y0; y < y0 + ESPECTRO; y += 4) pon(equis(b), y, blanco, b % 16 ? 0.14 : 0.35);
      if (b % cada === 0) escribe(b, equis(b) + 2, ALTO - 12, gris);
    }
    for (const s of json.secciones) {
      const x = equis(s.b);
      if (x < MARGEN - 1 || x > ANCHO) continue;
      for (let y = 0; y < ALTO - 14; y++) pon(x, y, verde, 0.6);
      escribe(s.nombre, x + 4, 2, verde);
    }
  }
  png(ruta, ANCHO, ALTO, img);
}

module.exports = { decodifica, buscaMarca, mideGolpes, informe, texto, dibuja, png };

if (require.main === module) {
  const args = process.argv.slice(2), op = {}, sueltos = [];
  for (let i = 0; i < args.length; i++)
    if (args[i].startsWith('--')) op[args[i].slice(2)] = args[++i];
    else sueltos.push(args[i]);
  if (!sueltos.length) {
    const ayuda = fs.readFileSync(__filename, 'utf8').split('\n').slice(2, 11);
    console.log(ayuda.map(l => l.slice(3)).join('\n'));
    process.exit(1);
  }
  const ruta = sueltos[0], ficha = op.json || ruta.replace(/\.\w+$/, '.json'), numero = x => (x === undefined ? undefined : Number(x));
  const json = fs.existsSync(ficha) ? JSON.parse(fs.readFileSync(ficha, 'utf8')) : null;
  const a = decodifica(ruta), R = informe(a, json, { desde: numero(op.desde), hasta: numero(op.hasta) });
  console.log(`${path.basename(ruta)}: ${(a.n / SR).toFixed(2)} s` + (json ? `, «${json.titulo}», ${json.bpm} bpm` : ''));
  console.log(texto(R));
  if (op.png) {
    dibuja(op.png, a, R, json);
    console.log('Dibujo en ' + op.png);
  }
}
