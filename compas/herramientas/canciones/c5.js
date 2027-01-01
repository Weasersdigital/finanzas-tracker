'use strict';
// FRACTAL (c5): dubstep a medio tiempo. 140 por minuto, si bemol menor, 176 tiempos.
//
// Toda la canción es una sola figura copiada a muchos tamaños. La forman dos voces que se buscan: la grave sube, la aguda baja, y cada
// salto es más corto que el anterior (12, 9, 7, 5, 3 y 1 semitonos) hasta que se encuentran en la misma nota.
//
//      SIb       LAb   SOLb
//                             FA          pregunta: «sib SIB reb LAB mib SOLB fa», dos notas largas, cuatro cortas y otra larga
//      sib       reb   mib
//
//   «mib REB solb DO fa SIB la»           respuesta: la misma figura, más arriba y sin cerrarse: se queda colgada de la sensible
//   «fa SOLB mib LAB reb SIB do»          en la calma, al revés: las dos voces salen juntas y se separan
//
// Los acordes cambian con la voz grave (si bemol menor, re bemol, mi bemol menor, fa), así que la armonía es la misma figura, más despacio.
// Y la canción también. En la entrada dura 16 tiempos. En la estrofa, 8. En la subida, 8 en sib, 4 en reb, 2 en mib y 1 en fa: la espiral se
// cierra en un punto y cae el drop. El final hace lo mismo en grande: 16, 8, 4, 2, 1 y medio tiempo, y el último golpe es adonde iba todo.
//
// En el primer drop la figura la dicen dos bestias: la grave ladra «oa», la aguda contesta «ei» y, al juntarse, gritan «uaaa-uaa-ua». En el
// segundo la canta entera un himno, con otros acordes y subiendo a sol bemol y la bemol, y las bestias la repiten en miniatura en los huecos.
// En el final suena a la vez en tres tamaños: el himno la dice una vez mientras las bestias la dicen dos y el cristal, cuatro.

const { Cancion, INSTRUMENTOS, SR, midi, hz, dB, lim, azar } = require('../sinte.js');

// =====================================================================================================
// INSTRUMENTOS PROPIOS
// =====================================================================================================
const PI2 = Math.PI * 2, NT = 16384, COSENO = Float32Array.from({ length: NT }, (_, i) => Math.cos(PI2 * i / NT));
const co = x => COSENO[((x - Math.floor(x)) * NT) | 0]; // coseno con la vuelta entera en 1
const blanda = x => x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x); // distorsión suave

// --- Gruñido: un bajo que habla. Cada vocal son tres formantes, y cada formante es un coseno a su frecuencia, encerrado en una campana que
// se repite con la nota (síntesis de formantes en fase). Se mezcla con FM sucia, se retuerce a media frecuencia, como una garganta rota, y se
// distorsiona. Trabaja a cuatro veces la frecuencia normal para que la distorsión no deje restos.
const VOCAL = { // de cada formante: frecuencia en Hz, volumen en dB y anchura en Hz
  u: [[300, 0, 90], [620, -7, 110], [2300, -26, 220]], o: [[460, 0, 110], [820, -3, 130], [2500, -20, 220]],
  a: [[780, 0, 140], [1260, -2, 160], [2650, -11, 260]], e: [[500, 0, 120], [1800, -5, 180], [2600, -9, 260]],
  i: [[300, 0, 90], [2200, -6, 190], [3050, -9, 280]]
};
const BOCA = { // cuánto se abre la boca a lo largo de cada sílaba (de 0 a 1). Todas nacen abiertas, para que el golpe caiga en su sitio
  ola: x => .5 + .5 * Math.cos(PI2 * x), cierra: x => Math.pow(1 - x, 1.4), respira: x => .5 - .5 * Math.cos(PI2 * x)
};
const GRUÑIDO = {
  vocales: 'oa', silaba: .5, boca: 'ola', // camino de vocales que recorre en cada sílaba; lo que dura cada una, en tiempos (o una lista); y la forma
  garganta: .9, filo: 5, sucio: .5, rota: .25, empuje: 3.2, hueco: .35, // tamaño; índice de la FM; su volumen; ronquera; distorsión; lo que baja al cerrar
  a: .004, r: .03, porta: .02, entra: 0, entraT: .03, cae: 0, // entra: semitonos desde los que se resbala al empezar; cae: los que cae al acabar
  nivel: -10, mono: true
};
const FINO = 4, LARGO = 64, DIEZMA = []; // filtro para volver a la frecuencia normal
for (let i = 0; i < LARGO; i++) {
  const x = (i - 31.5) / FINO, v = (i - 31.5) / LARGO;
  DIEZMA.push(Math.sin(Math.PI * x * .92) / (Math.PI * x) * (.42 + .5 * co(v) + .08 * co(2 * v)) / FINO);
}
function gruñido(sal, i0, fr, p) {
  const BLOQUE = 32, total = Math.min(sal.n - i0, fr.n + Math.ceil(p.r * 1.6 * SR)), M = total + LARGO;
  if (total <= 0) return;
  const lados = [new Float32Array(M * FINO), new Float32Array(M * FINO)], silabas = [].concat(p.silaba), camino = [...p.vocales].map(v => VOCAL[v]);
  let fase = 0, antes = 0, vuelta = 0, m = fr.notas[0].m, k = 0, s = 0, desde = 0, de = null;
  const mandos = i => { // tono, apertura y formantes en la muestra i
    const t = i / SR, b = Math.min(i, fr.n - 1) / fr.mt; // al soltar la nota, la boca se queda como estaba
    while (k < fr.notas.length - 1 && i >= fr.notas[k + 1].i) k++;
    m += (fr.notas[k].m - m) * (1 - Math.exp(-3 * BLOQUE / SR / p.porta));
    while (b >= desde + silabas[s % silabas.length] - 1e-9) desde += silabas[s++ % silabas.length];
    const calla = lim((fr.n - i) / Math.min(.05 * SR, fr.n / 4), 0, 1); // y justo antes de soltarla se cierra
    const w = BOCA[p.boca]((b - desde) / silabas[s % silabas.length]) * calla, fin = lim(1 - (fr.n - i) / (.25 * SR), 0, 1);
    const f = hz(m + p.entra * Math.exp(-t / p.entraT) + p.cae * fin * fin);
    const u = w * (camino.length - 1), q = Math.min(camino.length - 1, Math.floor(u)), A = camino[q], Z = camino[Math.min(camino.length - 1, q + 1)];
    const x = (u - q) * (u - q) * (3 - 2 * (u - q)), formas = A.map(([f0, v0, a0], j) => {
      const [f1, v1, a1] = Z[j], cae = Math.pow(.5, 1.54 * f / (a0 + (a1 - a0) * x)), pico = (1 + cae) / (1 - cae); // cae: lo que baja cada armónico
      return [f0 * Math.pow(f1 / f0, x) * p.garganta / f, dB(v0 + (v1 - v0) * x) * Math.sqrt(1 - cae * cae) * pico, pico * pico - 1];
    });
    return { paso: f / SR / FINO, filo: .6 + (p.filo - .6) * w, vol: 1 - p.hueco * (1 - w), formas };
  };
  for (let i = 0; i < M; i += BLOQUE) {
    const a = mandos(i), N = BLOQUE * FINO;
    de ||= a;
    for (let n = 0; n < N && i * FINO + n < M * FINO; n++) {
      const g = n / N;
      fase += de.paso + (a.paso - de.paso) * g;
      if (fase >= 1) {
        fase -= 1;
        vuelta ^= 1; // una vuelta sí y otra no: la ronquera
      }
      const se = co(fase / 2 - .25), fm = co(fase - .25 + (de.filo + (a.filo - de.filo) * g) / PI2 * co(fase - .25 + .064 * antes));
      const vol = (de.vol + (a.vol - de.vol) * g) * (1 - p.rota * (.5 - .5 * co((fase + vuelta) / 2))) * p.empuje;
      let izq = 0, der = 0;
      for (let j = 0; j < 3; j++) {
        const A = de.formas[j], Z = a.formas[j], r = A[0] + (Z[0] - A[0]) * g;
        const campana = .55 * (A[1] + (Z[1] - A[1]) * g) / (1 + (A[2] + (Z[2] - A[2]) * g) * se * se);
        const r1 = r * .97, h1 = Math.floor(r1), r2 = r * 1.03, h2 = Math.floor(r2); // cada oído oye la boca un pelo distinta
        izq += campana * ((1 - r1 + h1) * co(h1 * fase) + (r1 - h1) * co((h1 + 1) * fase));
        der += campana * ((1 - r2 + h2) * co(h2 * fase) + (r2 - h2) * co((h2 + 1) * fase));
      }
      antes = fm;
      lados[0][i * FINO + n] = blanda((izq + fm * p.sucio) * vol);
      lados[1][i * FINO + n] = blanda((der + fm * p.sucio) * vol);
    }
    de = a;
  }
  const gan = dB(p.nivel) * fr.v * (fr.k || 1), nA = Math.max(20, p.a * SR), cR = Math.exp(-4.6 / (p.r * SR));
  [sal.L, sal.R].forEach((y, l) => {
    for (let i = 0, suelta = 1; i < total; i++) {
      let v = 0;
      for (let j = Math.max(0, 31 - i * FINO); j < LARGO; j++) v += lados[l][i * FINO + j - 31] * DIEZMA[j];
      if (i >= fr.n) suelta *= cR;
      y[i0 + i] += v * gan * Math.min(1, i / nA) * suelta;
    }
  });
}
INSTRUMENTOS.gruñido = { f: gruñido, p: GRUÑIDO, sabe: Object.keys(GRUÑIDO), m: { grupo: 'bajos', agacha: .6, sala: .05, ecual: [['pa', 95]] } };

// --- Vidrio: una copa que se golpea. Cada parcial es un seno que se apaga a su ritmo; los de arriba no afinan y duran un suspiro: dan el «tin».
const PARCIALES = [[1, 1, 1], [2.004, .22, .6], [3.01, .09, .4], [4.21, .2, .13], [6.79, .14, .06], [10.1, .07, .03]]; // múltiplo, volumen y duración
const VIDRIO = { dura: 1.1, brillo: 1, aire: .25, ancho: .7, r: .35, nivel: -9 };
function vidrio(sal, i0, fr, p, az) {
  const f = hz(fr.notas[0].m), g = dB(p.nivel) * fr.v * (fr.k || 1), sitio = (az() * 2 - 1) * .25, ruido = azar(Math.floor(az() * 1e9));
  for (const [x, v, c] of PARCIALES)
    for (const lado of [-1, 1]) { // dos copias a medio hercio de distancia, una a cada lado: el sonido gira despacio y en mono no se anula
      const w = PI2 * (f * x + lado * .25) / SR, cw = Math.cos(w), sw = Math.sin(w), t = p.dura * c * Math.pow(440 / f, .35);
      const n = Math.min(sal.n - i0, Math.round(Math.min(fr.n / SR + p.r * 1.7, t * 6.5) * SR)), sigue = Math.exp(-1 / (t * SR));
      const suelta = sigue * Math.exp(-4.6 / (p.r * SR)), vol = f * x > 17000 ? 0 : g * v * (x > 1 ? p.brillo : 1) * .5, pan = lado * p.ancho + sitio;
      for (let i = 0, a = 1, b = 0; i < n; i++) { // el seno sale de girar un punto muestra a muestra
        const e = vol * b * Math.min(1, i / 50), d = i < fr.n ? sigue : suelta, a1 = (a * cw - b * sw) * d;
        sal.L[i0 + i] += e * (1 - pan);
        sal.R[i0 + i] += e * (1 + pan);
        b = (a * sw + b * cw) * d;
        a = a1;
      }
    }
  for (let i = 0, y = 0; i < 900 && i0 + i < sal.n; i++) { // el roce del golpe
    const r = ruido() * 2 - 1;
    y += .5 * (r - y);
    const v = (r - y) * p.aire * g * Math.exp(-i / 160) * Math.min(1, i / 12);
    sal.L[i0 + i] += v;
    sal.R[i0 + i] += v;
  }
}
INSTRUMENTOS.vidrio = { f: vidrio, p: VIDRIO, sabe: Object.keys(VIDRIO), m: { agacha: .2, sala: .08, salon: .34, eco: .3, ecual: [['pa', 250]] } };

// =====================================================================================================
// LA FIGURA
// =====================================================================================================
const RITMO = { // lo que dura cada nota, en tiempos, según el tamaño de la copia
  16: [3, 3, 1.5, 1.5, 1.5, 1.5, 4], 8: [1.5, 1.5, .75, .75, .75, .75, 2], 4: [.75, .75, .5, .5, .5, .5, .5],
  2: Array(8).fill(.25), 1: Array(8).fill(.125), .5: Array(4).fill(.125)
};
const DIBUJO = { 8: 'x-----x-----x--x--x--x--x-------', 4: 'x--x--x-x-x-x-x-' }; // lo mismo, para los acordes
const FIGURAS = { // las notas (grave, aguda, grave, aguda...); el acorde de cada pareja; y el bajo de cada acorde
  Bb: ['Bb4 Bb5 Db5 Ab5 Eb5 Gb5 F5', 'Bbm Db Ebm F', 'Bb1 Db2 Eb2 F1'],
  vuelta: ['Eb5 Db6 Gb5 C6 F5 Bb5 A5', 'Ebm7 Ab7 Db6 F7', 'Eb2 Ab1 Db2 F1'],
  Db: ['Db5 Db6 F5 C6 Gb5 Bb5 Ab5', 'Db Fm Gb Ab', 'Db2 F1 Gb1 Ab1'],
  Eb: ['Eb5 Eb6 Gb5 Db6 Ab5 C6 Bb5', 'Ebm Gb Ab Bbm', 'Eb2 Gb1 Ab1 Bb1'],
  F: ['F5 F6 A5 Eb6 Bb5 Db6 C6', 'F7 F7/A Bbm F7/C', 'F1 A1 Bb1 C2'],
  Gb: ['Gb5 Gb6 Bb5 F6 Cb6 Eb6 Db6', 'Gb Bbm Cb Db', 'Gb1 Bb1 B1 Db2'],
  Ab: ['Ab5 Ab6 C6 Gb6 Db6 F6 Eb6', 'Ab Ab7/C Db F7/A', 'Ab1 C2 Db2 A1'],
  A: ['A5 A6 C6 Gb6 Eb6 F6 Eb6 A6', 'F7/A F7/A F7/A F7/A', 'A1 A1 A1 A1'],
  // en la calma el bajo baja paso a paso mientras la voz grave sube; en la respuesta, los dos suben a la vez por semitonos
  'calma 1': ['Bb4 Bb5 Db5 Ab5 Eb5 Gb5 F5', 'Gb Db/F Ebm Db', 'Gb2 F2 Eb2 Db2'],
  'calma 2': ['Eb5 Db6 Gb5 C6 F5 Bb5 A5', 'Cb Ab7/C Bbm/Db F7/Eb', 'B1 C2 Db2 Eb2'],
  reves: ['F5 Gb5 Eb5 Ab5 Db5 Bb5 C6', 'Db:1.5 Gb/Db:1.5 Ab/C:1.5 Bbm:1.5 Ab:2', 'Db2 C2 Bb1 Ab1']
};
const COPIAS = [ // dónde empieza cada copia, cuál es, cuánto dura y, si se aparta de los de la tabla, sus acordes
  [0, 'Bb', 16], [16, 'Bb', 8], [24, 'vuelta', 8], // entrada y estrofa
  [32, 'Bb', 8], [40, 'Db', 4], [44, 'Eb', 2], [46, 'F', 1], // subida
  [48, 'Bb', 8], [56, 'vuelta', 8], [64, 'Bb', 4], [68, 'Db', 4], [72, 'Eb', 4], [76, 'F', 4], // drop
  [80, 'calma 1', 8], [88, 'calma 2', 8], [96, 'reves', 8], [104, 'Gb', 4], [108, 'Ab', 2], [110, 'A', 1], // calma y otra subida
  [112, 'Bb', 8, 'Bbm7:3 Db6:1.5 Ebm7:1.5 F7sus4:1 F7:1'], [120, 'vuelta', 8], [128, 'Gb', 8], [136, 'Ab', 8], // segundo drop
  [144, 'Bb', 16, 'Bbm:6 Db6:3 Ebm7:3 F7sus4:2 F7:2'], [160, 'Db', 8], [168, 'Eb', 4], [172, 'F', 2], [174, 'F', 1], [175, 'F', .5] // el final
];
const copias = (b, n) => COPIAS.filter(x => x[0] >= b - 1e-6 && x[0] < b + n - 1e-6);

// Lo que dura cada pareja de notas: es lo que dura cada acorde y cada nota del bajo
const parejas = tam => [0, 2, 4, 6].map(i => (RITMO[tam][i] || 0) + (RITMO[tam][i + 1] || 0));
// Escribe una copia en una pista. voz: 'todo', 'grave' o 'aguda' (la nota en la que se juntan la tocan las dos); grave, aguda y junta: su sonido
function toca(p, [b, cual, tam], { voz = 'todo', sube = 0, art = .95, v = 1, grave = null, aguda = null, junta = null } = {}) {
  RITMO[tam].forEach((d, i) => { // v y art pueden ser una función del número de la nota
    const quien = i > 5 ? 'junta' : i % 2 ? 'aguda' : 'grave', N = FIGURAS[cual][0].split(' ');
    const n = N[i] ? midi(N[i]) : midi(N[6]) + 12; // en las copias rápidas la octava nota repite la séptima, una octava arriba
    if (voz === 'todo' || quien === voz || quien === 'junta')
      p.nota(b, n + sube, d * (typeof art === 'function' ? art(i) : art), typeof v === 'function' ? v(i) : v, { grave, aguda, junta }[quien]);
    b += d;
  });
}
function bajos(p, [b, cual, tam], { art = .98, v = 1, sube = 0, mas = null } = {}) {
  parejas(tam).forEach((d, i) => {
    if (d) p.nota(b, midi(FIGURAS[cual][2].split(' ')[i]) + sube, d * art, v, mas);
    b += d;
  });
}

module.exports = () => {
  const c = new Cancion({
    id: 'c5', titulo: 'Fractal', bpm: 140, tiempos: 176, cola: 8, tono: { raiz: 10, escala: [0, 2, 3, 5, 7, 8, 10] }, semilla: 8
  });
  c.seccion(0, 16, 'entrada', 'vidrio').seccion(16, 16, 'estrofa', 'boca').seccion(32, 16, 'subida', ['boca', 'punto']);
  c.seccion(48, 32, 'drop', ['gruñido', 'grito']).seccion(80, 24, 'calma', 'vidrio').seccion(104, 8, 'subida 2', ['himno', 'punto']);
  c.seccion(112, 32, 'drop 2', ['himno', 'punto']).seccion(144, 32, 'drop final', ['himno', 'gruñido', 'grito']);

  for (const [b, cual, tam, otros] of COPIAS) {
    const texto = otros || FIGURAS[cual][1];
    c.armonia(b, texto.includes(':') ? texto : parejas(tam).map((d, i) => d ? `${texto.split(' ')[i]}:${d}` : '').join(' '));
  }
  c.armonia(176, 'Bbm:8');

  // ===================================================================================================
  // BATERÍA: bombo en el primer tiempo, caja en el tercero. El bombo pisa las notas graves de la figura (0, 3 y 4,5)
  // ===================================================================================================
  const bombo = c.pista('bombo', 'bombo', { tipo: 'dub', f: 52 }, { vol: -1 });
  const caja = c.pista('caja', 'caja', { tipo: 'dub', f: 174.6 }, { vol: 2, sala: .2, salon: .18 });
  const palmada = c.pista('palmada', 'palmada', {}, { salon: .22 }), ride = c.pista('ride', 'ride', {}, { vol: 1 });
  const plato = c.pista('plato', 'plato', {}, { vol: 1.5 }), abierto = c.pista('abierto', 'abierto', {}, { vol: -2 });
  const chasquido = c.pista('chasquido', 'chasquido', {}, { vol: 1 }), agitador = c.pista('agitador', 'agitador', {}, { pan: .3 });
  const choque = c.pista('choque', 'choque'), tom = c.pista('tom', 'tom', {}, { vol: -5 });
  const redoble = c.pista('redoble', 'caja', { tipo: 'redoble' }, { vol: -2 });

  // El plato lleva las corcheas de principio a fin y pisa, además, las notas de la figura que caen a contratiempo
  const PLATO = { 8: 'x.5.|x.5.|x.5.|x.5x|x.5.|xx5.|x.5.|x.5.', 4: 'x.5x|x.5.|x.5.|x.5.' };

  // entrada: el pulso, de lejos
  bombo.ritmo(0, 16, 'x...............', { v: .8 });
  chasquido.ritmo(0, 15, '........x.......', { v: .9 });
  plato.ritmo(0, 15, 'x.5.', { v: .9 });
  agitador.ritmo(8, 7, '5373', { v: .8 });
  // estrofa
  bombo.ritmo(16, 15, 'x...|....|....|x...|..x.|....|....|..x.');
  for (const p of [caja, palmada]) p.ritmo(16, 15, '........x.......', { v: .8 });
  plato.ritmo(16, 8, PLATO[8]).ritmo(24, 7, 'x.53|x.53|x.53|x.5x|x.53|xx53|x.53');
  abierto.ritmo(24, 7, '....|....|....|..x.', { v: .7 });
  // subida: la batería también se copia a la mitad: un golpe de bombo y otro de palmada cada 2 tiempos, cada 1 y cada medio
  bombo.ritmo(32, 8, 'x.......').ritmo(40, 4, 'x...').ritmo(44, 2, 'x.');
  palmada.ritmo(32, 8, '....x...').ritmo(40, 4, '..x.').ritmo(44, 2, '.x');
  plato.ritmo(32, 8, PLATO[8]).ritmo(40, 4, PLATO[4]).ritmo(44, 2, 'x.5.');
  redoble.redoble(32, 15, { pasos: [1, .5, .25, .125], partes: [8, 4, 2, 1], v0: .3, v1: 1, sube: 7 });
  // primer drop: dos frases enteras y cuatro copias al doble de velocidad
  bombo.ritmo(48, 8, 'x...|....|....|x...|..x.|....|....|..x.').ritmo(56, 8, 'x...|....|....|x...|..x.|....|....|x.x.');
  bombo.ritmo(64, 12, 'x..x|..x.|....|..x.').ritmo(76, 3, 'x..x|..x.|....');
  for (const p of [caja, palmada]) p.ritmo(48, 32, '........x.......');
  plato.ritmo(48, 16, 'x.6.|x.6.|x.6.|x.6x|x.6.|xx6.|x.6.|x363').ritmo(64, 15.5, 'x363');
  abierto.ritmo(64, 15, '..x.', { v: .8 });
  ride.ritmo(64, 15, 'x...', { v: .7 });
  // calma: queda el latido
  bombo.ritmo(80, 16, 'x...............', { v: .7 }).ritmo(96, 8, 'x...|....|....|x...|..x.|....|....|....', { v: .7 });
  chasquido.ritmo(80, 24, '........x.......', { v: .9 });
  plato.ritmo(80, 24, 'x.5.', { v: b => b < 84 ? .4 : .7 });
  // segunda subida
  bombo.ritmo(104, 4, 'x...').ritmo(108, 2, 'x.');
  palmada.ritmo(104, 4, '..x.').ritmo(108, 2, '.x');
  plato.ritmo(104, 4, PLATO[4]).ritmo(108, 2, 'x.5.');
  redoble.redoble(104, 7, { pasos: [.5, .25, .125], partes: [4, 2, 1], v0: .3, v1: 1, sube: 7 });
  // segundo drop: el bombo pisa también la segunda nota y, a partir de la mitad, la figura entera. Los platos van al doble
  bombo.ritmo(112, 16, 'x...|..x.|....|x...|..x.|....|....|x.x.').ritmo(128, 15, 'x...|..x.|....|x..7|..x.|.7..|....|x.x.');
  for (const p of [caja, palmada]) p.ritmo(112, 32, '........x.......');
  caja.ritmo(112, 31, '....|...x|....|.x..|....|..x.|....|.x..', { v: .17 }); // golpecitos sueltos, casi sin tocar
  plato.ritmo(112, 31, 'x464');
  ride.ritmo(112, 31, 'x...', { v: .8 });
  redoble.redoble(142, 1.5, { pasos: [.25, .125], v0: .5, v1: 1, sube: 5 });
  abierto.ritmo(128, 15, '..x.', { v: .8 });
  // el final: otra vez a medio tiempo, luego al doble, al cuádruple... hasta que los golpes se juntan
  bombo.ritmo(144, 16, 'x...|....|....|x...|..x.|....|....|x.x.').ritmo(160, 8, 'x...|....|x..x|....').ritmo(168, 4, 'x...').ritmo(172, 2, 'x.');
  for (const p of [caja, palmada]) p.ritmo(144, 16, '........x.......').ritmo(160, 8, '....x...').ritmo(168, 4, '..x.').ritmo(172, 2, '.x');
  plato.ritmo(144, 28, 'x464');
  ride.ritmo(144, 28, 'x...');
  abierto.ritmo(160, 8, '..x.', { v: .8 });
  redoble.redoble(168, 7.5, { pasos: [.5, .25, .125], partes: [4, 2, 1.5], v0: .4, v1: 1, sube: 7 });
  bombo.nota(176);
  caja.nota(176);

  // el agitador va en semicorcheas y acentúa todas las notas de la figura
  for (const x of [...copias(16, 30), ...copias(88, 22)]) {
    let b = 0;
    const notas = RITMO[x[2]].map(d => (b += d) - d), dibujo = Array.from({ length: x[2] * 4 }, (_, i) => notas.includes(i / 4) ? 'x' : '4262'[i % 4]);
    agitador.ritmo(x[0], x[2], dibujo.join(''), { v: x[0] < 48 ? .9 : .75 });
  }

  choque.nota(0, null, 1, .4);
  for (const b of [16, 48, 64, 112, 128, 144, 160, 176]) choque.nota(b);
  for (const b of [32, 80, 104, 168]) choque.nota(b, null, 1, .6);
  // rellenos: los toms bajan y la caja tartamudea
  for (const [b, v] of [[15, .7], [31, .9], [63, 1], [79, 1], [103, .6], [142.5, 1]])
    ['F3', 'D3', 'Bb2', 'F2'].forEach((n, i) => tom.nota(b + i / 4, n, .25, v * (.7 + i * .1)));
  for (const b of [31, 55.5, 71.5, 119.5, 127.5, 135.5, 151.5]) caja.nota(b, null, .25, .4).nota(b + .25, null, .25, .6);

  // ===================================================================================================
  // BAJO: el suelo. El subgrave lleva la fundamental de cada acorde; encima, unas sierras desafinadas con el filtro cerrado
  // ===================================================================================================
  const sub = c.pista('sub', 'subgrave', {}, { vol: 2.5, papel: 'bajo' }), suelo = c.pista('suelo', 'desafinado', { corte: 500 }, { vol: -2, papel: null });
  for (const x of [...copias(16, 16), ...copias(48, 32), ...copias(112, 64)]) for (const p of [sub, suelo]) bajos(p, x);
  for (const x of copias(32, 8)) for (const p of [sub, suelo]) bajos(p, x, { v: .8 });
  suelo.mueve('vol', [[16, -2], [47.9, -2], [48, 0], [111, 0], [112, 2]]);
  sub.nota(8, 'Bb1', 1, .5).nota(9, 'Eb2', 2.9, .5).nota(12, 'F1', 3.5, .6);
  for (const x of copias(80, 24)) bajos(sub, x, { v: .6 });
  sub.nota(176, 'Bb1', 5, 1, { d: 1, s: 0 });
  suelo.nota(176, 'Bb1', 4, 1, { d: .8, s: 0 });

  // ===================================================================================================
  // LAS DOS BESTIAS. En la estrofa son cachorros y cantan bajito la figura entre las dos
  // ===================================================================================================
  const boca = c.pista('boca', 'gruñido', { boca: 'cierra', silaba: 2, filo: 1.5, sucio: .15, rota: 0, empuje: 1.3, garganta: 1.05, r: .08 },
    { grupo: 'musica', vol: 0, eco: .25, sala: .1, salon: .15, agacha: .4, ecual: [['pa', 180]] });
  const cachorros = { grave: { vocales: 'uo' }, aguda: { vocales: 'ui', entra: -5 }, junta: { vocales: 'ua' } };
  for (const x of copias(16, 32)) toca(boca, x, { sube: -12, art: .85, ...cachorros });
  for (const x of copias(96, 8)) toca(boca, x, { sube: -12, v: .6, ...cachorros }); // en la calma, mansa, canta con el cristal la figura que se abre

  const gru = c.pista('gruñido', 'gruñido', { entra: 12, entraT: .012, filo: 6, sucio: .6, rota: .3 },
    { vol: 3, densidad: .5, sala: .08, ancho: 1.3, ecual: [['pa', 95], ['agudo', 2500, 3]], final: [['pb', 9000], ['pb', 10000]] });
  const grito = c.pista('grito', 'gruñido', { garganta: .95, filo: 2.4, sucio: .4, rota: 0, entra: -12, vocales: 'ei', boca: 'cierra' },
    { vol: -1.5, grupo: 'musica', eco: .2, sala: .12, salon: .2, engorda: .3, ecual: [['pa', 200], ['campana', 2600, -3, .8]] });
  // También las sílabas se parten por la mitad: la nota larga en la que se juntan dice «uaaa-uaa-ua-uaua»; en la respuesta, al revés
  const ENCOGE = [1, .5, .25, .125, .125], CRECE = [.125, .125, .25, .5, 1];
  const ladra = { vocales: 'oa', silaba: .5, boca: 'cierra' }, RAPIDA = { silaba: .25, entra: 0 }; // las notas cortas no tienen tiempo de resbalar
  const frases = [ // [copia, sílabas de la grave, sílabas de las dos juntas]
    [[48, 'Bb', 8], { vocales: 'oa', silaba: .75 }, { vocales: 'oa', silaba: ENCOGE }],
    [[56, 'vuelta', 8], { vocales: 'uoa', silaba: [.75, .375, .375] }, { vocales: 'oai', silaba: CRECE }],
    [[64, 'Bb', 4], ladra, { vocales: 'oa', silaba: .25 }],
    [[68, 'Db', 4], ladra, { vocales: 'oa', silaba: .25 }],
    [[72, 'Eb', 4], { ...ladra, vocales: 'oe' }, { vocales: 'oa', silaba: .25 }],
    [[76, 'F', 4], { ...ladra, vocales: 'oi' }, { vocales: 'oa', silaba: .125, cae: -24 }],
    [[144, 'Bb', 8], { vocales: 'oa', silaba: .75 }, { vocales: 'oa', silaba: ENCOGE }],
    [[152, 'Bb', 8], { vocales: 'uoa', silaba: [.75, .375, .375] }, { vocales: 'oai', silaba: CRECE }],
    ...copias(160, 16).map(x => [x, ladra, { vocales: 'oa', silaba: .25 }])
  ];
  for (const [x, grave, junta] of frases) {
    const art = i => x[2] === 4 && i > 5 ? .65 : .95; // en las copias cortas, un respiro antes de la siguiente
    toca(gru, x, { voz: 'grave', sube: -36, art, grave, junta });
    toca(grito, x, { voz: 'aguda', sube: -12, art, aguda: x[2] < 4 ? RAPIDA : { silaba: x[2] < 8 ? .75 : [.75, .375, .375] },
      junta: { ...junta, vocales: 'ea', entra: x[2] < 4 ? 0 : -5 } });
  }
  // segundo drop: la voz la lleva el himno. La bestia grave ladra en los huecos y, mientras dura la última nota, las dos dicen la figura en miniatura
  for (const [b, cola] of [[112, 'F'], [120, 'F'], [128, 'Db'], [136, 'A']]) {
    gru.linea(b, 3, '..R-R-|..R---', { desde: 29, mas: ladra });
    toca(gru, [b + 6, cola, 2], { voz: 'grave', sube: -36, grave: RAPIDA, junta: RAPIDA });
    toca(grito, [b + 6, cola, 2], { voz: 'aguda', sube: -12, aguda: RAPIDA, junta: RAPIDA });
  }
  gru.nota(176, 'Bb1', 2, 1, { vocales: 'uoa', silaba: 2, boca: 'cierra', r: .5 });
  grito.nota(176, 'Bb4', 1, .8, { vocales: 'oa', silaba: 1, r: .4 });
  // en la entrada la bestia duerme: respira detrás de un filtro casi cerrado, y se despierta al final
  gru.nota(6, 'Bb1', 2, .5, { vocales: 'uo', silaba: 2, boca: 'respira', a: .4, r: .3, entra: 0 });
  gru.nota(14, 'F1', 1.9, .7, { vocales: 'uoa', silaba: ENCOGE, boca: 'respira', a: .2, entra: 0 });
  gru.mueve('pb', [[6, 300], [8, 500], [14, 300], [16, 1500], [16.1, 20000]]);
  // en el segundo drop contesta; en el primero y en el final manda. La aguda, debajo del himno, tiene que gritar más
  gru.mueve('vol', [[111, 0], [112, -3.5], [143.9, -3.5], [144, -.5]]);
  grito.mueve('vol', [[143, 0], [144, 1.5], [160, 1.5], [161, .5]]);

  // ===================================================================================================
  // EL HIMNO: la figura entera en una voz
  // ===================================================================================================
  const himno = c.pista('himno', 'supersierra', { d: .4, s: .7, corte: 6500 }, { vol: 4 });
  const himnoCoro = c.pista('himno coro', 'coro', { a: .02, r: .2, camino: 'oa', paso: .1 }, { vol: -3.5 });
  const himnoVoz = c.pista('himno voz', 'gruñido', { filo: 1.5, sucio: .2, rota: 0, empuje: 1.6, vocales: 'oa', boca: 'cierra', silaba: 2, entra: -5 },
    { vol: -7, grupo: 'musica', eco: .12, sala: .1, salon: .12, ecual: [['pa', 200]] });
  const altura = b => (b >= 128 && b < 144) || b < 112 ? -12 : 0; // las copias en solb y lab, una octava abajo
  const suelta = { d: .5, s: .35 }; // en el final sus notas son muy largas: se retiran después del golpe y dejan oír a las bestias
  for (const x of copias(104, 72)) {
    const largo = x[0] === 144 ? { grave: suelta, aguda: suelta, junta: suelta } : {};
    toca(himno, x, { sube: altura(x[0]), art: .9, ...largo });
    toca(himnoCoro, x, { sube: altura(x[0]) + (x[0] === 144 ? 12 : 0), art: .9, ...largo });
    toca(himnoVoz, x, { sube: altura(x[0]), art: .9 });
  }
  himno.mueve('pb', [[104, 1300], [111, 12000], [112, 20000]]);
  const seApaga = { d: 1.4, s: 0, r: .8 };
  himno.nota(176, 'Bb5', 4, 1, { ...seApaga, fd: .8 });
  himnoCoro.nota(176, 'Bb5', 4, 1, seApaga);
  himnoVoz.nota(176, 'Bb5', 1.5, 1, { r: .6 });

  // ===================================================================================================
  // CRISTALES
  // ===================================================================================================
  const cristal = c.pista('vidrio', 'vidrio');
  for (const x of [...copias(0, 16), ...copias(80, 24)]) toca(cristal, x, { art: 1 });
  for (const x of [...copias(16, 32), ...copias(104, 8)]) toca(cristal, x, { v: x[0] === 104 ? .7 : x[0] < 104 ? .5 : .3 }); // da filo al ataque de las voces
  // la espiral: la misma cuña en semicorcheas, sobre el acorde que toque
  const espiral = c.pista('espiral', 'vidrio', { dura: .5 }, { vol: -6 }), CUÑA = '0 7 1 6 2 5 3 4';
  espiral.arpegio(4, 12, CUÑA, { base: 'Bb4', v: b => .3 + b / 32 }).arpegio(80, 24, CUÑA, { base: 'Bb4', v: .85 });
  // en los drops da la vuelta cada seis semicorcheas, un tiempo y medio, como el arranque de la figura
  for (let b = 112; b < 144; b += 8) espiral.arpegio(b, 8, '0 5 1 4 2 3', { base: 'Bb5', v: .5 });
  // y en el final toca la figura más pequeña: cuatro copias mientras las bestias dicen dos y el himno, una
  for (let b = 144; b < 168; b += 4) toca(espiral, [b, b < 160 ? 'Bb' : 'Db', 4], { sube: 12, art: .35, v: .7 });
  for (const b of [168, 170]) toca(espiral, [b, 'Eb', 2], { sube: 12, v: .6 });
  for (const x of [[22, 'F', 2], [30, 'A', 2], [54, 'F', 2], [62, 'A', 2]]) toca(espiral, x, { v: .5, sube: x[0] < 48 ? 0 : 12 });
  // en la cola, la figura sigue haciéndose pequeña hasta que no se oye
  toca(espiral, [177, 'Bb', 4], { v: .6 });
  toca(espiral, [181, 'Bb', 2], { v: .3, sube: 12 });
  // y el punto en el que se cierra la espiral: una sola nota en el silencio de antes de cada drop
  c.pista('punto', 'vidrio', { dura: .3, aire: .6 }, { grupo: 'libre', vol: 2 }).nota(47, 'F6', .9).nota(111, 'A6', .9).nota(143.5, 'Bb6', .45);

  // ===================================================================================================
  // ACORDES
  // ===================================================================================================
  // dibujo que ataca en cada cambio de acorde, para las notas largas
  const manta = (b, n) => Array.from({ length: n * 4 }, (_, i) => c.acs.some(a => Math.abs(a.b - b - i / 4) < 1e-6) ? 'x' : '-').join('');
  const colchon = c.pista('colchon', 'colchon', {}, { vol: -1 });
  colchon.acordes(0, 16, manta(0, 16), { centro: 58, v: .6 }).acordes(16, 31, manta(16, 31), { centro: 58, v: .8 });
  colchon.acordes(80, 31, manta(80, 31), { centro: 60, v: .8 });
  colchon.mueve('pb', [[0, 500], [15, 1800], [16, 1200], [32, 700], [47, 9000], [48, 20000], [104, 20000]]);
  const coro = c.pista('coro', 'coro', { camino: 'uo', paso: .6 }, { vol: -2 }).acordes(80, 24, manta(80, 24), { centro: 66, v: .8 });
  coro.nota(54, ['F4', 'A4', 'C5'], 1.9, 1, { camino: 'oa', paso: .1, a: .03 }).nota(62, ['F4', 'A4', 'C5', 'Eb5'], 1.9, 1, { camino: 'oa', paso: .1, a: .03 });
  const pared = c.pista('pared', 'supersierra', { corte: 3000, d: .6, s: .8 }, { vol: 3, agacha: .75, densidad: .5 });
  for (const [b] of copias(112, 16)) pared.acordes(b, 8, DIBUJO[8], { centro: 60 }); // con la figura
  pared.acordes(128, 15, 'x-.x-.x-', { centro: 60 }); // y luego latiendo como arranca su copia pequeña: 3 + 3 + 2
  // en el final la voz aguda canta la figura más deprisa que los acordes: estos dejan libre la nota que le estorba
  for (const [b, d, ...n] of [[144, 6, 'Bb3', 'Db4', 'Bb4', 'Db5'], [150, 3, 'Ab3', 'Db4', 'F4', 'Db5'], [153, 3, 'Bb3', 'Eb4', 'Gb4', 'Db5'],
    [156, 2, 'Bb3', 'Eb4', 'Bb4', 'C5'], [158, 2, 'A3', 'Eb4', 'A4', 'C5']]) pared.nota(b, n, d * .98);
  pared.acordes(160, 8, DIBUJO[8], { centro: 61 }).acordes(168, 4, DIBUJO[4], { centro: 61 });
  pared.acordes(172, 3.5, 'x', { centro: 62 }).nota(176, ['Bb3', 'F4', 'Bb4', 'Db5'], 4, 1, { ...seApaga, fd: .8 });

  // ===================================================================================================
  // TRANSICIONES
  // ===================================================================================================
  const impacto = c.pista('impacto', 'impacto', { nota: 'Bb0' }, { vol: -2 });
  for (const b of [48, 112, 144, 176]) impacto.nota(b);
  c.pista('subida', 'subida').nota(32, 'F3', 15).nota(104, 'F3', 7).nota(168, 'F3', 7.5, .8).nota(8, 'F3', 8, .3, { tono: 0 });
  c.pista('inverso', 'inverso').nota(13, null, 3, .8).nota(29, null, 3, .5).nota(77, null, 3, .5).nota(109, null, 2, .8).nota(141, null, 3, .6);
  c.pista('bajada', 'bajada').nota(48, null, 8, .7).nota(80, null, 8, .7).nota(112, null, 8, .7).nota(144, null, 8, .5);

  // ===================================================================================================
  // MEZCLA
  // ===================================================================================================
  c.fantasma(50, 30, 4, .6).fantasma(114, 46, 4, .6); // la caja también se hace sitio
  c.hueco(47, 1).hueco(111, 1).hueco(143.5, .5).hueco(175.5, .5);
  c.maestra({ techo: -3.2, ecual: [['campana', 1000, -2.5, .7], ['agudo', 9000, .5]] });
  c.mueve('vol', [[0, -4.5], [15.9, -4.5], [16, -5], [31.9, -4], [32, -7], [46.9, -1.5], [48, 0], [79.9, 0], [80, -6], [104, -7], [110.9, -2], [112, 0]]);
  return c;
};
