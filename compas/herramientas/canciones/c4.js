'use strict';
// ÓRBITA (c4): hardstyle. 150 por minuto, si menor, 192 tiempos.
//
// La idea es una nota que hace de planeta: fa#. Es el pitido del satélite que se oye en la entrada, en la calma y en el silencio de antes de
// cada golpe. La melodía sale de ella, sube, pasa de largo por debajo y vuelve. El motivo son seis notas en dos compases, una por cada lado
// del hexágono, con el ritmo «larga, larga, corta» (1,5 + 1,5 + 1 tiempos), así que cada nota da tiempo justo para un salto:
//
//   «fa# RE si  | DO# la mi»       pregunta, sobre si menor y la
//   «sol RE si  | DO# la# fa#»     respuesta: el mismo giro con dos notas medio tono más arriba, sobre sol y fa# mayor
//   «fa# si re FA# re | MI do# la» el despegue: tres corcheas y ya está en lo más alto...
//   «RE si DO# la# | SI»           ...y cae por su peso hasta casa: fa#, mi, re, do#, si
//
// En el primer drop la gravedad gana: el bajo cae un escalón en cada compás (si, la, sol, fa#). En el segundo se da la vuelta: el motivo suena
// en espejo, con cada salto hacia el otro lado de fa# («FA# la do# | si re SOL»), y el espejo pide justo los acordes contrarios, fa#m, sol, la
// y si menor: el bajo sube. Después vuelve el himno del derecho, pero ahora con el bajo subiendo por debajo hasta el final.
//
// La subida trepa un escalón en cada compás y luego un peldaño por tiempo: «sol si re SOL | la# do# mi...» y el último fa# no lo toca nadie más
// que el satélite, solo en el silencio.
//
// El seis está en todas partes: los rellenos son seis golpes en dos tiempos (tresillos) y el arpegio da una vuelta de seis semicorcheas, un
// tiempo y medio, por cada nota larga de la melodía.

const { Cancion, Estereo, INSTRUMENTOS, SR, midi, hz, fft, biquad, coefs } = require('../sinte.js');

// =====================================================================================================
// TRES INSTRUMENTOS PROPIOS: el bombo de hardstyle, el bajo que le contesta y el chillido
// Los dos primeros se calculan a cuatro veces la frecuencia normal y se bajan al final, para que la distorsión no deje restos.
// =====================================================================================================
const VECES = 4, R4 = SR * VECES, VUELTA = 2 * Math.PI;
const cae = (t, c) => Math.exp(-t / c), suave = u => (u = Math.min(1, Math.max(0, u))) * u * (3 - 2 * u);
const pasa = (x, filtros) => { // filtros: [tipo, hercios, dB, anchura]
  for (const [tipo, f, db, q] of filtros) biquad(x, 0, x.length, coefs(tipo, f / VECES, db, q));
  return x;
};
function baja(x, n) { // de la frecuencia alta a la normal, tirando lo que pasa de 18 kHz; las últimas muestras se apagan
  let N = 1 << 15;
  while (N < x.length) N *= 2;
  const M = N / VECES, re = new Float64Array(N), im = new Float64Array(N), r = new Float64Array(M), q = new Float64Array(M);
  re.set(x);
  fft(re, im);
  const K = Math.floor((18000 / SR) * M);
  for (let k = 0; k <= K; k++) {
    const g = suave((K - k) / (K * .08));
    [r[k], q[k]] = [re[k] * g, im[k] * g];
    if (k) [r[M - k], q[M - k]] = [re[N - k] * g, im[N - k] * g];
  }
  fft(r, q, true);
  return Float32Array.from({ length: n }, (_, i) => r[i] / N * Math.min(1, (n - i) / 300));
}
// Junta la capa áspera con el seno limpio: por debajo del cruce solo suena el seno y por encima solo la áspera. El cruce es de cuarto orden
// porque así las dos quedan en fase; con un filtro cualquiera se restan y el golpe se queda sin fondo.
function junta(aspera, limpia, f, q) {
  const cruce = 1.45 * f;
  pasa(aspera, [['pa', cruce], ['pa', cruce]]);
  pasa(limpia, [['pb', cruce], ['pb', cruce]]);
  return aspera.map((v, i) => Math.tanh(v * q.arena + limpia[i] * q.fondo));
}

// BOMBO: un seno que se desploma en 50 ms y se queda en su nota (la cola), dos distorsiones con un ecualizador en medio y la maza. El golpe
// es siempre el mismo y solo la cola cambia de nota: por eso la caída va en hercios y no en proporción.
// fondo y arena: cuánto seno limpio y cuánta capa áspera; grano y aspero: las dos distorsiones; sesgo: las tuerce para que haya armónicos
// pares, que dan calor; oscuro: cuánto se apaga la cola para dejar sitio a la melodía; toc: el clic de la maza, lo que se oye en un móvil
const MAZA = { nota: 'B1', dur: .385, cola: 1, fondo: .72, arena: .85, grano: 5, sesgo: .35, aspero: 2.2, oscuro: .55, toc: .8, sube: 0 };
function maza(p, az) {
  const q = { ...MAZA, ...p }, n = Math.round(q.dur * SR), N = n * VECES, x = new Float64Array(N), limpio = new Float64Array(N);
  const f = hz(midi(q.nota) + q.sube);
  let w = 0;
  for (let i = 0; i < N; i++) {
    const t = i / R4, cola = q.cola * suave((t - .033) / .055) * (1 - .25 * t / q.dur) * suave((q.dur - t) / .03);
    const e = (Math.exp(-((t / .075) ** 2)) + cola) * Math.min(1, i / 30);
    w += VUELTA * (f + 210 * cae(t, .012) + 110 * cae(t, .045) + 1050 * cae(t, .0022)) / R4;
    limpio[i] = Math.sin(w) * e;
    x[i] = Math.tanh((Math.sin(w) + q.sesgo) * e * q.grano);
  }
  pasa(x, [['pa', f], ['campana', 165, 5, .9], ['campana', 430, -7, .9], ['campana', 1500, 12, .6]]);
  for (let i = 0; i < N; i++) x[i] = Math.tanh(x[i] * q.aspero);
  pasa(x, [['campana', 380, -4, 1], ['campana', 2800, 3, .8], ['pb', 7500], ['pb', 9800]]);
  const sordo = pasa(x.slice(), [['pb', 900], ['pb', 1400]]);
  for (let i = 0; i < N; i++) x[i] += (sordo[i] - x[i]) * q.oscuro * suave((i / R4 - .03) / .12);
  const y = baja(junta(x, limpio, f, q), n), m = Math.min(n, 1500), ruido = Float32Array.from({ length: m }, () => az() * 2 - 1);
  biquad(ruido, 0, m, coefs('pa', 2200));
  biquad(ruido, 0, m, coefs('pb', 10500));
  for (let i = 0; i < m; i++) {
    const t = i / SR, tono = Math.sin(VUELTA * (1500 + 1800 * cae(t, .003)) * t);
    y[i] += q.toc * (ruido[i] * cae(t, .0035) * .55 + tono * cae(t, .0045) * .5) * Math.min(1, i / 5);
  }
  return [y, y];
}

// BAJO INVERSO: sierras y seno que crecen hasta que llega el siguiente bombo. corte y abre: el filtro, en hercios y en octavas que se abre
const CONTRA = { nota: 'B1', dur: .2, fondo: .4, arena: 1.1, grano: 5, sesgo: .25, aspero: 1.8, corte: 1700, abre: 2.2 };
function contra(p, az) {
  const q = { ...CONTRA, ...p }, n = Math.round(q.dur * SR), N = n * VECES, x = new Float64Array(N), limpio = new Float64Array(N);
  const f = hz(midi(q.nota)), fase = [0, az() * .3, az() * .3, 0], s = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    const t = i / R4, e = (.15 + .85 * Math.min(1, t / .1) ** 1.4) * suave(t / .008) * suave((q.dur - .005 - t) / .022);
    const g = 1 - Math.exp(-VUELTA * q.corte * 2 ** (q.abre * (t / q.dur - .6)) / R4);
    let y = 0;
    for (let k = 0; k < 4; k++) {
      fase[k] = (fase[k] + f * [1, 1.006, .994, 2][k] / R4) % 1;
      y += (2 * fase[k] - 1) * [.8, .5, .5, .35][k];
    }
    for (let k = 0; k < 3; k++) y = s[k] += g * (y - s[k]);
    limpio[i] = Math.sin(VUELTA * f * t) * e;
    x[i] = Math.tanh((y + q.sesgo) * e * q.grano);
  }
  pasa(x, [['pa', f], ['campana', 420, -5, 1], ['campana', 1300, 8, .7]]);
  for (let i = 0; i < N; i++) x[i] = Math.tanh(x[i] * q.aspero);
  pasa(x, [['campana', 800, 4, .8], ['pb', 5200], ['pb', 7000]]);
  const y = baja(junta(x, limpio, f, q), n);
  return [y, y];
}

// CHILLIDO: sierras saturadas que pasan por una boca, dos bandas resonantes que se abren de golpe y se van cerrando, a ritmo.
// boca: hercios con la boca cerrada; abre: octavas que se abre; cada: tiempos entre mordisco y mordisco; filo: cuanto más bajo, más pita
const GRITO = {
  ...INSTRUMENTOS.chillido.p, filtro: null, lfo: null, deriva: 2, pasaAltos: 0, ref: 60, redispara: true, sensible: .5, azarFase: .5, fr: .1,
  ondas: [{ voces: 3, desafina: 14, octava: -1 }, { forma: 'pulso', octava: -1, vol: .7, pulso: .28 }, { voces: 2, desafina: 9, vol: .35 }],
  nivel: 0, empuje: .9, porta: .05, siempre: true, d: .4, s: .85, r: .04, boca: 560, abre: 2.2, cada: .5, muerde: .06, cierra: .1, queda: .1,
  filo: .08, segunda: 2.6, cuerpo: .25, aspero: 1
};
function grito(sal, i0, frase, p, az) {
  const n = Math.min(sal.n - i0, frase.n + Math.ceil(p.r * 1.7 * SR)), t = new Estereo(n), cada = p.cada * frase.mt;
  const base = p.boca * 2 ** ((frase.notas[0].m - 78) / 24), g = .9 * 10 ** (p.nivel / 20);
  INSTRUMENTOS.chillido.f(t, 0, frase, { ...p, nivel: 0 }, az);
  for (const x of [t.L, t.R]) {
    const e = [0, 0, 0, 0];
    let abierta = 0, grave = 0;
    for (let i = 0; i < n; i++) {
      const u = (i % cada) / SR;
      abierta += .004 * ((u < p.muerde ? u / p.muerde : p.queda + (1 - p.queda) * cae(u - p.muerde, p.cierra)) - abierta);
      const f = base * 2 ** (p.abre * abierta), s = x[i];
      let y = 0;
      for (let k = 0; k < 4; k += 2) { // dos filtros de estado variable en paralelo
        const G = Math.tan(Math.PI * Math.min(15000, k ? f * p.segunda : f) / SR), a = (e[k] + G * (s - e[k + 1])) / (1 + G * (G + p.filo));
        const b = e[k + 1] + G * a;
        e[k] = 2 * a - e[k];
        e[k + 1] = 2 * b - e[k + 1];
        y += a * p.filo * (k ? -2.1 : 3);
      }
      grave += .12 * (s - grave);
      x[i] = Math.tanh((y + grave * p.cuerpo) * p.aspero) * g;
    }
  }
  for (let i = 0; i < n; i++) {
    sal.L[i0 + i] += t.L[i];
    sal.R[i0 + i] += t.R[i];
  }
}
const nuevo = (f, opciones, resto) => ({ sabe: Object.keys(opciones).concat('nivel', 'pan'), ...f, ...resto }); // lo que el motor necesita saber
INSTRUMENTOS.maza = nuevo({ g: maza, papel: 'bombo' }, MAZA, { p: { nivel: -7 }, m: { grupo: 'bombos' } });
INSTRUMENTOS.contra = nuevo({ g: contra, papel: 'bajo' }, CONTRA, { p: { nivel: -6 }, m: { grupo: 'bajos', agacha: .5 } });
INSTRUMENTOS.grito = nuevo({ f: grito }, GRITO, { p: GRITO, m: { ...INSTRUMENTOS.chillido.m, satura: 0 } });

// =====================================================================================================
// MELODÍAS (nota:duración en tiempos; la duración se hereda; r es silencio)
// =====================================================================================================
const PREGUNTA = 'F#5:1.5 D6 B5:1 | C#6:1.5 A5 E5:.5 F#5 |', RESPUESTA = 'G5:1.5 D6 B5:1 | C#6:1.5 A#5 F#5:.5 E5 |';
const DESPEGUE = 'F#5:.5 B5 D6 F#6:1.5 D6:1 | E6:1.5 C#6 A5:1 |', CASA = 'D6:1.5 B5:.5 C#6:1 A#5 | B5:2';
const HIMNO = PREGUNTA + RESPUESTA + DESPEGUE + CASA;
const CALMA = PREGUNTA + RESPUESTA + 'F#5:1.5 D6 F#6:1 | E6:1.5 C#6 A5:1'; // desnudo, sin correr
const ESPEJO = 'F#6:1.5 A5 C#6:1 | B5:1.5 D6 G6:.5 F#6 | E6:1.5 A5 C#6:1 | B5:1.5 D6 F#6:.5'; // el himno reflejado en fa#
const FINAL = 'F#5:1.5 D6 B5:1/3 A5 B5 | C#6:1.5 A5 E5:.5 F#5 | G5:1.5 D6 B5:1/3 A5 B5 | C#6:1.5 A#5 F#5:.5 E5 |' +
  'F#5:.5 B5 D6 F#6:1.5 D6:1 | E5:.5 A5 C#6 E6:1.5 C#6:1 | D6:1.5 B5 G5:1 | C#6:1.5 A#5 F#5:1/3 A#5 C#6'; // y aquí despega dos veces
const GEMELA = 'D5:1.5 B5 G5:1/3 F#5 G5 | A5:1.5 E5 C#5:1 | D5:1.5 B5 G5:1/3 F#5 G5 | A#5:1.5 F#5 C#5:1 |' + // la segunda voz del final
  'D5:.5 F#5 B5 D6:1.5 B5:1 | C#5:.5 E5 A5 C#6:1.5 A5:1 | B5:1.5 G5 D5:1 | A#5:1.5 F#5 C#5:1/3 F#5 A#5';

// Estrofa: fa# grave da impulso y la otra nota vuelve cada vez desde más lejos
const ESTROFA = 'F#4:.5 B4:1 F#4:.5 D5:1 B4 | F#4:.5 E5:1 F#4:.5 D5:1 B4 | G4:.5 D5:1 G4:.5 E5:1 D5 | F#4:.5 C#5:1 F#4:.5';
const ESTROFA_2 = 'F#4:.5 D5:1 F#4:.5 F#5:1 D5 | F#4:.5 E5:1 F#4:.5 | r:2 | G4:.5 E5:1 G4:.5 G5:1 E5 | A#4:.5 E5:1 A#4:.5';
const SUBIDA = 'E5:1.5 B5 G5:1 | F#5:1.5 C#6 A5:1 | G5:1 B5 D6 G6 | A#5 C#6 E6'; // el siguiente peldaño es el pitido del tiempo 63
// El tramo crudo: lo mismo que la estrofa, pero a gritos, y la segunda nota se aleja hasta la octava
const CRUDO = 'F#5:.5 B5:1 F#5:.5 D6:1 F#5:.5 E6 | F#5:.5 F#6:1 E6:.5 D6:1 C#6:1/3 B5 A5 | G5:.5 B5:1 G5:.5 D6:1 G5:.5 E6 |' +
  'G5:.5 G6:1 E6:.5 A#5:1/3 C#6 E6 F#6 E6 C#6';

module.exports = () => {
  const c = new Cancion({
    id: 'c4', titulo: 'Órbita', bpm: 150, tiempos: 192, cola: 8, tono: { raiz: 11, escala: [0, 2, 3, 5, 7, 8, 10] }, semilla: 6
  });
  c.seccion(0, 16, 'entrada', ['campana', 'bip']).seccion(16, 16, 'estrofa', ['riff', 'chillido']);
  c.seccion(32, 16, 'estrofa 2', ['riff', 'chillido']).seccion(48, 16, 'subida', ['voz', 'bip']);
  c.seccion(64, 48, 'drop', ['voz', 'chillido']).seccion(112, 24, 'calma', 'teremin').seccion(136, 8, 'subida 2', 'bip');
  c.seccion(144, 48, 'drop 2', 'voz');

  c.armonia(0, 'Bm:8 Gmaj7:4 A:4').armonia(16, 'Bm:8 G:4 F#:4 | Bm:8 Em:4 F#:4').armonia(48, 'Em:4 F#m:4 G:4 F#7/A#:4');
  c.armonia(64, 'Bm:4 A:4 G:4 F#:4 | Bm:4 A:4 G:2 F#:2 Bm:4').armonia(96, 'Bm:8 G:4 Em:2 F#:2');
  c.armonia(112, 'Gmaj7:4 F#m7:4 Em7:4 F#:4 | D:4 A:4').armonia(136, 'F#5:8');
  c.armonia(144, 'F#m:4 G:4 A:4 Bm:4 | Gmaj7:4 A:4 G/B:4 F#/A#:4 | Bm:4 A/C#:4 G/D:4 F#:4 | Bm:8');

  const grave = b => 28 + (c.acordeEn(b).bajo + 8) % 12; // la nota del bajo en ese momento, de mi a re#, que es donde la cola del bombo pega
  const seis = (b, f) => [0, 1, 2, 3, 4, 5].forEach(i => f(b + i / 3, i)); // los rellenos: seis golpes en dos tiempos, los seis lados
  const gira = (b, n, vuelta, radio) => Array.from({ length: n * 4 / vuelta * 2 + 1 }, (_, i) => // el sonido da vueltas alrededor de quien oye
    [b + i * vuelta / 8, Math.round(radio * 100 * Math.sin(i * Math.PI / 4)) / 100]);
  c.grupo('bombos', { vol: 0 });

  // ===================================================================================================
  // BOMBO
  // ===================================================================================================
  const bombo = c.pista('bombo', 'maza'), seco = { cola: 0 }, crudo = { grano: 9, aspero: 5, oscuro: 0, arena: 1.2, fondo: .6, sesgo: .2 };
  bombo.ritmo(0, 56, 'x...', { mas: seco }).ritmo(56, 4, 'x.x.', { mas: seco, v: .85 });
  seis(60, b => bombo.nota(b, null, .3, .8, seco));
  bombo.ritmo(64, 30, 'x...');
  seis(94, (b, i) => bombo.nota(b, null, .3, 1, { ...crudo, sube: i }));
  bombo.ritmo(96, 14, 'x..xx...x...x.x.x..xx...x.x.x.x.', { mas: crudo });
  seis(110, (b, i) => bombo.nota(b, null, .3, 1, { ...crudo, sube: -i }));
  bombo.ritmo(112, 16, 'x.......', { v: .6, mas: seco }).ritmo(128, 12, 'x...', { v: .75, mas: seco }).ritmo(140, 2, 'x.x.', { v: .8, mas: seco });
  for (const i of [0, 1, 2]) bombo.nota(142 + i / 3, null, .3, .85, seco);
  bombo.ritmo(144, 14, 'x...x..x', { mas: { oscuro: .3 } }).nota(158);
  for (const i of [0, 1, 2]) bombo.nota(159 + i / 6, null, .15, .9, { ...crudo, sube: [0, 3, 7][i] });
  bombo.ritmo(160, 28, 'x...').ritmo(188, 2, 'x.x.');
  seis(190, (b, i) => bombo.nota(b, null, .3, 1, { ...crudo, sube: i }));
  bombo.nota(192, null, 3, 1, { dur: 1.1 });
  bombo.mueve('pb', [[0, 3200], [8, 6000], [15, 18000], [112, 18000], [112.1, 1500], [128, 2500], [136, 18000]]);
  bombo.mueve('pa', [[48, 20], [60, 140], [63.9, 140], [64, 20], [136, 20], [142, 150], [143.9, 150], [144, 20]]);
  // cada bombo se afina con el bajo de su acorde y su cola acaba justo antes del siguiente
  bombo.ev.sort((x, y) => x.b - y.b).forEach((e, i, L) => {
    const hueco = ((L[i + 1]?.b ?? 999) - e.b) * .4;
    e.m = grave(e.b);
    e.o = { dur: Math.min(e.o?.cola === 0 ? .2 : .385, hueco * .96), ...e.o };
  });

  // ===================================================================================================
  // BATERÍA
  // ===================================================================================================
  c.pista('palmada', 'palmada').ritmo(16, 32, '....x...').ritmo(64, 30, '....x...').ritmo(144, 46, '....x...');
  const caja = c.pista('caja', 'caja', { tipo: 'dnb' }, { vol: -1 }).ritmo(32, 14, '....x...', { v: .6 }).ritmo(80, 14, '....x...');
  caja.ritmo(96, 14, '....x...').ritmo(144, 46, '....x...');
  for (const b of [71, 87, 103, 151, 167, 183]) caja.nota(b + 1 / 3, null, .3, .45).nota(b + 2 / 3, null, .3, .7); // empujoncito cada dos compases
  const plato = c.pista('plato', 'plato').ritmo(8, 8, '..6.').ritmo(16, 32, '4.63').ritmo(64, 30, '4.63').ritmo(96, 14, '5363');
  plato.ritmo(144, 46, '5363');
  c.pista('abierto', 'abierto', {}, { vol: -2 }).ritmo(32, 14, '..x.').ritmo(64, 30, '..x.').ritmo(96, 14, '..x.').ritmo(144, 46, '..x.');
  c.pista('ride', 'ride', {}, { vol: -2 }).ritmo(80, 14, 'x...').ritmo(104, 6, 'x...').ritmo(160, 30, 'x.4.');
  c.pista('aro', 'aro', {}, { vol: 2 }).ritmo(112, 24, 'x...5...', { v: .8 });
  c.pista('agitador', 'agitador', {}, { pan: .3 }).ritmo(4, 12, '5373', { v: .7 }).ritmo(112, 30, '5373', { v: .8 });
  const choque = c.pista('choque', 'choque').nota(0, null, 1, .4);
  for (const b of [16, 32, 64, 80, 96, 112, 144, 160, 176, 192]) choque.nota(b);
  for (const b of [72, 88, 104, 152, 168, 184]) choque.nota(b, null, 1, .45);

  // redobles que se aceleran: negras, corcheas, tresillos, semicorcheas y seisillos
  const redoble = c.pista('redoble', 'caja', { tipo: 'redoble' }, { vol: -1 });
  redoble.redoble(48, 15, { pasos: [1, .5, 1 / 3, .25, 1 / 6], partes: [4, 4, 4, 2, 1], v0: .3, sube: 7 });
  redoble.redoble(136, 7, { pasos: [1, .5, 1 / 3, 1 / 6], partes: [2, 2, 2, 1], v0: .35, sube: 7 });
  const tom = c.pista('tom', 'tom', {}, { vol: -4 }), cuesta = ['E3', 'D3', 'B2', 'A2', 'F#2', 'E2'];
  for (const b of [14, 30, 46, 94, 110, 174, 190]) seis(b, (t, i) => tom.nota(t, cuesta[i], .3, i % 3 ? .75 : 1));
  for (const i of [0, 1, 2]) tom.nota(79 + i / 3, cuesta[2 * i], .3, .9).nota(158 + i / 3, cuesta[2 * i], .3, .9);

  // ===================================================================================================
  // EL SATÉLITE: un pitido en fa#, siempre en el mismo sitio. Va aparte para que siga sonando en los huecos.
  // ===================================================================================================
  const pitido = { ops: [{ x: 1, vol: 1, a: .002, d: .11, r: .05 }, { x: 2, vol: .12, d: .05, r: .03 }], alg: '', voces: 1 };
  const bip = c.pista('bip', 'cristal', pitido, { grupo: 'libre', vol: -6, eco: .3, salon: .3, agacha: 0 });
  for (const b of [4, 5, 6, 7]) bip.nota(b, 'F#6', .3);
  bip.nota(63, 'F#6', .3).ritmo(112, 24, 'x...', { nota: 'F#6', v: .5, d: .3 });
  bip.frase(136, 'F#6:1 F#6 F#6 F#6 F#6:.5 F#6 F#6 F#6 F#6:1/3 F#6 F#6 F#6', { art: .4 });
  for (const [b, v] of [[194, .6], [195, .4], [196, .25], [197, .12]]) bip.nota(b, 'F#6', .3, v); // y se va perdiendo de vista
  bip.mueve('pan', [[111.9, 0], ...gira(112, 24, 8, .6), [136.1, 0]]);
  // más fuerte cuando lleva él la voz (en la entrada y en la segunda subida) y, sobre todo, solo ante el vacío
  bip.mueve('vol', [[0, 3], [8, 3], [8.1, 0], [62.9, 0], [63, 6], [64, 0], [135.9, 0], [136, 3], [142.9, 5], [143, 6], [144, 0]]);

  // ===================================================================================================
  // MELODÍAS
  // ===================================================================================================
  c.pista('campana', 'campana', {}, { vol: -1, eco: .45 }).frase(0, 'F#5:1.5 D6 B5:1 | r:4 | F#5:1.5 D6 B5:1 | C#6:1.5 A5 E5:.5 F#5');
  const riff = c.pista('riff', 'punteo', { corte: 1800, fd: .22 }, { vol: -1, ecual: [['pa', 200], ['campana', 480, -3, .8]] });
  const riff2 = c.pista('riff cuadrada', 'cuadrada', { d: .2, s: .35 }, { vol: 1 });
  for (const p of [riff, riff2]) p.frase(16, ESTROFA, { art: .8 }).frase(32, ESTROFA_2, { art: .8 });
  const chillido = c.pista('chillido', 'grito', {}, { vol: 1 }); // contesta a la estrofa con seis mordiscos y se queda solo en el tramo crudo
  const vuelve = (b, notas) => seis(b, (t, i) => chillido.nota(t, notas.split(' ')[i], .31, 1, { cada: 1 / 3 }));
  vuelve(30, 'F#4 A#4 C#5 F#5 C#5 A#4');
  vuelve(38, 'B4 D5 F#5 B5 F#5 D5');
  vuelve(46, 'A#4 C#5 F#5 A#5 F#5 C#5');
  vuelve(94, 'B4 D5 F#5 B5 F#5 D5');
  const prisa = (lento, rapido) => b => (b < 104 ? lento : rapido); // en la segunda mitad la boca va al doble
  chillido.frase(96, CRUDO, { art: .92, mas: { cada: prisa(.5, .25), muerde: prisa(.06, .035), cierra: prisa(.1, .05) } });
  chillido.mueve('vol', [[95.9, 0], [96, 2], [111.9, 2], [112, 0]]);

  // el himno: cuatro capas que tocan lo mismo. Anchura, peso (una octava por debajo), definición y ataque (una octava por encima)
  const acento = b => b % 4 === 0 || b % 4 === 1.5 ? 1 : .92;
  const ancha = { ondas: [{ voces: 7, desafina: 19 }, { voces: 5, desafina: 24, octava: 1, vol: .45 }],
    corte: 8200, envCorte: 1.2, fd: .25, d: .6, s: .75, golpeTono: -2, golpeT: .02 };
  const voz = c.pista('voz', 'supersierra', ancha, { vol: 3, satura: .3, curva: 'dura', densidad: .45, salon: .26, eco: .2, agacha: .55, ancho: 1.3,
    ecual: [['pa', 170], ['campana', 1300, -2, .7], ['campana', 3200, -2, .8]] });
  const honda = c.pista('voz honda', 'sierra', { corte: 2600, reso: .25, envCorte: 1.6, golpeTono: -3, golpeT: .025 },
    { vol: -2, satura: .6, curva: 'dura', agacha: .6 });
  const centro = c.pista('voz centro', 'cuadrada', { d: .5, s: .7 },
    { vol: -3, satura: .3, curva: 'tubo', ecual: [['pa', 300], ['campana', 1100, -3, .9]] });
  const brillo = c.pista('voz brillo', 'punteo', { corte: 2400 }, { vol: -6, ancho: 1.4 });
  const seApaga = { d: 2.2, s: 0, r: .6, fd: 1.2 }; // para la última nota
  for (const p of [voz, honda, centro, brillo]) {
    const o = { art: .88, v: acento, sube: p === brillo ? 12 : 0 };
    p.frase(48, SUBIDA, o).frase(64, HIMNO, o);
    if (p !== brillo) p.frase(144, ESPEJO, o);
    p.frase(160, FINAL, o).nota(192, p === brillo ? 'B6' : 'B5', 3, 1, seApaga);
  }
  centro.frase(96, CRUDO, { art: .9 }); // apoya al chillido, para que se sepa qué nota grita
  for (const e of brillo.ev) if (e.m > 98) e.m -= 12; // por encima de re7 ya no brilla: pincha
  for (const p of [voz, centro]) p.mueve('pb', [[48, 900], [62.5, 11000], [64, 20000]]);
  brillo.mueve('vol', [[48, -14], [62.5, -2], [64, 0]]);
  c.pista('gemela', 'supersierra', { corte: 5200, d: .6, s: .7 }, { vol: -2, agacha: .6, ancho: 1.4 }).frase(160, GEMELA, { art: .88 })
    .nota(192, 'F#5', 3, 1, seApaga);

  // y en el final lo canta el público, una octava por debajo
  c.pista('publico', 'coro', { a: .03, r: .2, camino: 'oa', paso: .12 },
    { vol: -2, agacha: .5, ecual: [['pa', 200], ['campana', 1000, -3, .8]] }).frase(160, FINAL, { art: .92, sube: -12 })
    .nota(192, ['B3', 'F#4', 'B4'], 3);

  // la calma: el himno desnudo, con una onda que canta como un teremín y campanitas que marcan cada nota
  c.pista('cristal', 'cristal', {}, { vol: -1 }).frase(112, CALMA);
  const teremin = c.pista('teremin', 'silbido', { porta: .09, a: .04, r: .18 }, { salon: .4, eco: .25 }).frase(112, CALMA, { art: 1 });
  teremin.frase(176, 'F#6:4 E6 D6 C#6', { art: 1, v: .5 }); // vuelve al final, por encima de todos, bajando a casa mientras el bajo sube

  // ===================================================================================================
  // ACORDES: una pared que respira con el bombo y luego el mismo «larga, larga, corta» de la melodía
  // ===================================================================================================
  const LARGO = 'x---------------', LLC = 'x-----x-----x---';
  const acordes = c.pista('acordes', 'supersierra', { corte: 3200, d: .8, s: .8, a: .006 }, { vol: 0, agacha: .85, densidad: .5, ancho: 1.5 });
  acordes.acordes(64, 16, LARGO, { centro: 62, art: 1 }).acordes(80, 14, LLC, { centro: 62, art: .85 });
  acordes.acordes(144, 14, LLC, { centro: 62, art: .85 }).acordes(160, 16, LARGO, { centro: 64, art: 1 });
  acordes.acordes(176, 14, LLC, { centro: 64, art: .9 });
  acordes.nota(192, ['B3', 'D4', 'F#4', 'B4'], 3, 1, seApaga);
  const colchon = c.pista('colchon', 'colchon').acordes(0, 16, LARGO, { centro: 58, v: .7 }).acordes(32, 14, LARGO, { centro: 62, v: .6 });
  colchon.acordes(48, 15, LARGO, { centro: 62 }).acordes(112, 24, LARGO, { centro: 60 }).nota(136, ['F#3', 'C#4', 'F#4'], 7);
  colchon.mueve('pb', [[0, 500], [16, 2000], [48, 600], [62.5, 9000], [64, 20000], [112, 20000], [136, 1200], [143, 12000], [144, 20000]]);
  c.pista('coro', 'coro', { camino: 'u' }, { vol: -1, agacha: .6, ecual: [['pa', 250]] }).acordes(112, 24, LARGO, { centro: 60 });
  // el arpegio que da una vuelta de seis por cada nota larga, y que además gira de un oído al otro
  const giro = c.pista('giro', 'cristal', {}, { vol: -9 }), SEIS = '0 1 2 3 2 1 0 1 2 3 2 1 0 1 2 1', SIN_SOL = '0 1 2 4 2 1 0 1 2 4 2 1 0 1 2 1';
  giro.arpegio(32, 14, SEIS, { base: 'B5', paso: .25, v: .4 }).arpegio(80, 14, SEIS, { base: 'B5', paso: .25, v: .7 });
  giro.arpegio(120, 16, SEIS, { base: 'B5', paso: .25, v: .5 });
  giro.arpegio(160, 4, SIN_SOL, { base: 'B5', paso: .25, v: .7 }).arpegio(164, 26, SEIS, { base: 'B5', paso: .25, v: .7 });
  giro.mueve('pan', gira(32, 160, 6, .7));

  // ===================================================================================================
  // BAJO: al contratiempo, respondiendo a cada bombo. En los drops el fondo lo pone la cola del bombo y el bajo solo gruñe por encima
  // ===================================================================================================
  const inverso = c.pista('contra', 'contra'), alto = c.pista('contra alto', 'contra', { fondo: 0 }, { vol: -3, ecual: [['pa', 150], ['pa', 150]] });
  for (let b = 16; b < 46; b++) inverso.nota(b + .5, grave(b), .5, b % 4 === 3 ? 1 : .92);
  for (const [b0, n] of [[64, 30], [96, 14], [144, 14], [160, 30]]) for (let b = b0; b < b0 + n; b++) alto.nota(b + .5, grave(b), .5);
  const sub = c.pista('sub', 'subgrave', {}, { papel: 'bajo' });
  sub.linea(0, 16, 'R---', { v: .5 }).linea(48, 14, 'R---', { v: .6 }).linea(112, 24, 'R---------------', { v: .7 }).linea(136, 7, 'R---', { v: .5 });
  sub.nota(192, 'B1', 3, .6, { d: 2, s: 0, r: .5 });

  // ===================================================================================================
  // TRANSICIONES Y MEZCLA
  // ===================================================================================================
  const impacto = c.pista('impacto', 'impacto', { nota: 'B0' }, { vol: -3, agacha: .8 });
  for (const b of [64, 96, 112, 144, 160, 192]) impacto.nota(b);
  const soplo = c.pista('subida', 'subida', {}, { vol: -1.5 }).nota(48, 'F#4', 15).nota(136, 'F#4', 7);
  for (const [b, n] of [[8, 8], [40, 8], [152, 7]]) soplo.nota(b, 'B3', n, .33, { tono: 0 });
  c.pista('reves', 'inverso').nota(12, null, 4, .9).nota(28, null, 4, .6).nota(76, null, 4, .6).nota(108, null, 4, .7).nota(140, null, 3, .8)
    .nota(172, null, 4, .5).nota(92, null, 4, .5).nota(188, null, 4, .5); // los dos últimos tapan el hueco de los platos en los rellenos
  c.pista('bajada', 'bajada').nota(64, null, 8, .8).nota(96, null, 8, .6).nota(112, null, 8, .9).nota(144, null, 8, .8).nota(160, null, 8, .6);
  c.pista('caida', 'caida').nota(112, null, 6, .7);
  c.hueco(63, 1, .06).hueco(143, 1, .06).hueco(159.5, .5, .1);
  c.mueve('vol', [
    [0, -4.5], [16, -4], [31.9, -3.5], [32, -2.5], [47.9, -2], [48, -6], [56, -4.5], [63, -2.5], [64, 0], [111.9, 0],
    [112, -7.5], [128, -6.5], [136, -5], [143, -2.5], [144, 0]
  ]);
  return c;
};
