'use strict';
// BISECTRIZ (c2): electro-funk con alma de consola de 8 bits. 136 por minuto, sol dórico, 160 tiempos.
//
// La idea es un espejo. El modo dórico es el único que se lee igual hacia arriba que hacia abajo: si se refleja en su tónica, sale él
// mismo. Y el acorde de sol menor séptima, reflejado en el sol, da las notas de do mayor sexta: los dos acordes del funk de toda la vida.
// Así que la melodía sube en menor, se mira en el sol y baja en mayor, nota por nota, mientras el bajo cambia de acorde.
//
//   «re fa SOL sib sol  |  do la SOL mi sol»       pregunta y su reflejo: lo que sube una tercera menor, baja una tercera menor
//   «fa sol SIb re sib  |  la sol MI do mi»        las mismas notas empezando por la siguiente, y su reflejo
//   «re fa SOL sib sol  |  do la SOL mi sol»       otra vez la pregunta
//   «sol sib RE fa re   |  do la FA# re fa#»       el punto más alto; y el reflejo se tuerce (mi y sol son ahora re y fa#) y cae en sol
//
// En la segunda vuelta del drop, la pregunta y su reflejo suenan a la vez: salen casi de la misma nota, una sube, la otra baja y el ángulo
// se abre. En el segundo drop el tema se acompaña a sí mismo: cada frase lleva debajo la siguiente, y salen sextas.
//
// El ritmo también es capicúa: 4 + 2 + 4 + 2 + 4 semicorcheas, con la nota larga justo en el centro del compás. El bajo acompaña el
// principio y el centro, y entre medias salta a la octava; los huecos que quedan los llena el punteo de la mano derecha.
// La canción empieza sonando por el altavoz de una consola y se va haciendo grande.

const { Cancion, INSTRUMENTOS, SR, midi, fft, biquad, coefs } = require('../sinte.js');

// =====================================================================================================
// INSTRUMENTOS DE CONSOLA. El motor no los trae: una voz que se maneja como en los programas de música de las máquinas de 8 bits
// (ancho del pulso y volumen a saltos, sesenta veces por segundo, y acordes hechos con una sola voz que corre) y un platillo de un bit.
// =====================================================================================================
const N = 4096, B = 32;
function tablas(onda) { // una onda cualquiera (x de 0 a 1), guardada con los armónicos que caben en cada tercio de octava
  const re0 = Float64Array.from({ length: N }, (_, i) => onda(i / N) / N), im0 = new Float64Array(N);
  fft(re0, im0);
  return Array.from({ length: 30 }, (_, k) => {
    const re = new Float64Array(N), im = new Float64Array(N), t = new Float32Array(N + 1);
    const H = Math.min(N / 2 - 1, Math.floor(19500 / (20 * 2 ** ((k + 1) / 3))));
    for (let h = 1; h <= H; h++) for (const q of [h, N - h]) [re[q], im[q]] = [re0[q], im0[q]];
    fft(re, im, true);
    t.set(re);
    t[N] = t[0];
    return t;
  });
}
const SIERRA = tablas(x => 1 - 2 * x); // dos sierras restadas hacen un pulso: lo que las separa es el ancho
const ESCALERA = tablas(x => { // el triángulo de las consolas: dieciséis escalones para subir y dieciséis para bajar
  const e = Math.floor(x * 32);
  return (e < 16 ? e : 31 - e) / 7.5 - 1;
});
const tablaDe = (T, f) => T[Math.max(0, Math.min(29, Math.floor(3 * Math.log2(f / 20))))];

const CONSOLA = {
  nivel: -13, pulsos: [.5], cuadro: 1 / 60, // ancho del pulso en cada cuadro de la máquina; el último se queda
  pulso: 1, triangulo: 0, // cuánto suena cada onda; el triángulo va una octava por debajo
  arpa: null, pasoArpa: 1 / 16, // semitonos que va recorriendo la voz y tiempos que dura cada uno
  escalones: 15, corte: 9000, pan: 0, // escalones: cuántos volúmenes distintos tiene la máquina
  a: .002, d: .3, s: .6, r: .03, porta: 0, siempre: false, mono: true, golpeTono: 0, golpeT: .02, vibrato: null
};
function consola(sal, i0, fr, p) {
  const total = Math.min(sal.n - i0, fr.n + Math.ceil(p.r * 1.7 * SR));
  if (total <= 0) return;
  const gan = 10 ** (p.nivel / 20) * fr.v * (fr.k || 1), giro = ((p.pan + 1) * Math.PI) / 4;
  const gL = gan * Math.cos(giro) * Math.SQRT2, gR = gan * Math.sin(giro) * Math.SQRT2;
  const cD = Math.exp(-4.6 / (p.d * SR)), cR = Math.exp(-4.6 / (p.r * SR)), desliza = p.porta ? 1 - Math.exp((-3 * B) / (SR * p.porta)) : 1;
  const g = Math.tan((Math.PI * Math.min(p.corte, 20000)) / SR), q = 1 / (1 + g * (g + 1.414));
  let meta = fr.notas[0].m, m = p.porta && fr.desde !== undefined ? fr.desde : meta, k = 1, env = 0, vol = 0, x = 0, z = 0, e1 = 0, e2 = 0;
  for (let i = 0; i < total; i += B) {
    while (k < fr.notas.length && i >= fr.notas[k].i) meta = fr.notas[k++].m;
    m += (meta - m) * desliza;
    const t = i / SR, ancho = p.pulsos[Math.min(p.pulsos.length - 1, Math.floor(t / p.cuadro))] * N;
    let nota = m + p.golpeTono * Math.exp(-t / p.golpeT);
    if (p.arpa) nota += p.arpa[Math.floor(i / (p.pasoArpa * fr.mt)) % p.arpa.length];
    if (p.vibrato && t > p.vibrato.retardo) {
      const u = t - p.vibrato.retardo;
      nota += p.vibrato.prof * Math.min(1, u / .15) * Math.sin(2 * Math.PI * p.vibrato.vel * u);
    }
    const f = 440 * 2 ** ((nota - 69) / 12), S = tablaDe(SIERRA, f), E = tablaDe(ESCALERA, f / 2), paso = (f * N) / SR;
    for (let j = i; j < Math.min(total, i + B); j++) {
      env = j < fr.n ? (j < p.a * SR ? (j + 1) / (p.a * SR) : p.s + (env - p.s) * cD) : env * cR;
      vol += (Math.round(env * p.escalones) / p.escalones - vol) * .02; // el volumen va a saltos, limados lo justo para que no chasquen
      const y = x + ancho >= N ? x + ancho - N : x + ancho, a = x | 0, b = y | 0, c = z | 0;
      let s = p.pulso * .6 * (S[a] + (x - a) * (S[a + 1] - S[a]) - S[b] - (y - b) * (S[b + 1] - S[b]));
      if (p.triangulo) s += p.triangulo * (E[c] + (z - c) * (E[c + 1] - E[c]));
      const v1 = (e1 + g * (s - e2)) * q, v2 = e2 + g * v1; // un filtro suave, para que no rasque
      e1 = 2 * v1 - e1;
      e2 = 2 * v2 - e2;
      sal.L[i0 + j] += v2 * vol * gL;
      sal.R[i0 + j] += v2 * vol * gR;
      if ((x += paso) >= N) x -= N;
      if ((z += paso / 2) >= N) z -= N;
    }
  }
}
const SISEO = { nivel: -9, reloj: 2, cae: .012, dur: .09, pa: 5200 }; // ruido de un bit: reloj, cada cuántas muestras puede cambiar
function siseo(p, az) {
  const n = Math.round(p.dur * SR), x = new Float32Array(n);
  let v = 1;
  for (let i = 0; i < n; i++) {
    if (i % p.reloj === 0) v = az() < .5 ? -1 : 1;
    x[i] = v * Math.exp(-i / SR / p.cae) * Math.min(1, (n - i) / 200);
  }
  biquad(x, 0, n, coefs('pa', p.pa));
  const pico = x.reduce((m, y) => Math.max(m, Math.abs(y)), 0);
  return [x.map(y => y / pico), x.map(y => y / pico)];
}
INSTRUMENTOS.consola = {
  f: consola, p: CONSOLA, sabe: Object.keys(CONSOLA), m: { agacha: .3, sala: .08, salon: .08, eco: .14, ecual: [['pa', 160]] }
};
INSTRUMENTOS.siseo = { g: siseo, p: SISEO, sabe: Object.keys(SISEO), variantes: 4, papel: 'plato', m: { grupo: 'bateria', sala: .05 } };

// =====================================================================================================
// MELODÍAS (nota:duración en tiempos; la duración se hereda; r es silencio)
// =====================================================================================================
const PREGUNTA = 'D5:1 F5:.5 G5:1 Bb5:.5 G5:1 |', REFLEJO = 'C6:1 A5:.5 G5:1 E5:.5 G5:1 |', PREGUNTA_2 = 'F5:1 G5:.5 Bb5:1 D6:.5 Bb5:1 |';
const ALTO = 'G5:1 Bb5:.5 D6:1 F6:.5 D6:1 |', TORCIDO = 'C6:1 A5:.5 F#5:1 D5:.5 F#5:1 |';

const ENTRADA = // tres notas, y contesta la banda
  'D5:1 F5:.5 G5:1 r:1.5 | C6:1 A5:.5 G5:1 r:1.5 | F5:1 G5:.5 Bb5:1 r:1.5 | A5:1 G5:.5 E5:1 r:1.5';
// La estrofa es una conversación: la primera mitad del compás habla la izquierda y la segunda, la derecha
const IZQUIERDA = 'G4:.75 G4:.25 Bb4:1 r:2 | G4:.75 G4:.25 E4:1 r:2 | G4:.75 G4:.25 Bb4:1 r:2 | E5:.75 E5:.25 C5:1';
const DERECHA = 'r:2 F4:.75 F4:.25 D4:1 | r:2 A4:.75 A4:.25 C5:1 | r:2 D5:.75 D5:.25 F5:1 | r:2 A4:.75 A4:.25 F#4:1';
const SUBIDA = // los últimos dos compases rebotan de octava en octava
  'Bb4:1 D5:.5 Eb5:1 r:1.5 | C5:1 E5:.5 F5:1 r:1.5 | F#4:.5 F#5 A4 A5 C5 C6 D5 D6 | Eb5 Eb6 F#5 F#6 A5 A6';
const DROP = PREGUNTA + REFLEJO + PREGUNTA_2 + 'A5:1 G5:.5 E5:1 r:1.5 |' + PREGUNTA + REFLEJO + ALTO + TORCIDO;
const CALMA = PREGUNTA + REFLEJO + PREGUNTA_2 + 'A5:1 G5:.5 E5:1 C5:.5 D5:1';
// En el riff, los dos golpes del centro se juntan: el ángulo se cierra
const RIFF = 'G4:1 Bb4:.75 C5:.5 C#5:.75 D5:1 | F5:1 D5:.75 C5:.5 Bb4:.75 G4:1 |';
const GALOPE = 'G4:.5 G4:.25 G4 Bb4:.5 Bb4:.25 Bb4 A4:.5 A4:.25 A4 C5:.5 C5:.25 C5 | D5:.5 D5:.25 D5 Eb5:.5 Eb5:.25 Eb5 F#5:.5 F#5:.25 F#5';
const DROP_2 = // en el centro del compás la nota salta una octava; luego los acordes corren el doble y la melodía trepa al sol más alto
  'D5:1 F5:.5 G5 G6 Bb5 G5:1 | C6:1 A5:.5 G5 G6 E5 G5:1 | F5:1 G5:.5 Bb5 Bb6 D6 Bb5:1 | A5:1 G5:.5 E5 E6 D6:.25 C6 A5 G5 F5 A5 |' +
  'Bb5:1 D6:.5 C6:1 A5:.5 C6:1 | D6:1 F6:.5 E6:1 C6:.5 E6:1 | G6:1 F6:.5 D6:1 C6:.5 A5:1 | G5:1 A5:.5 C6:1 A5:.5 F#5:1 |';
const FINAL = 'G5:1 Bb5:.75 C6:.5 C#6:.75 D6:1 | F6:1 D6:.75 C6:.5 Bb5:.75 G5:1 |' + ALTO + TORCIDO;

// La segunda voz. En el primer drop es el espejo: el ángulo se abre en un compás, se cierra en el siguiente y en el tercero es el mayor
const ABIERTO = 'Bb4:1 G4:.5 F4:1 D4:.5 F4:1 | D4:1 F#4:.5 A4:1 C5:.5 A4:1 |';
const ESPEJO = 'C5:1 A4:.5 G4:1 E4:.5 G4:1 | D4:1 F4:.5 G4:1 Bb4:.5 G4:1 |' + ABIERTO;
const SEXTAS = 'F4:1 G4:.5 Bb4:1 D5:.5 Bb4:1 | A4:1 G4:.5 E4:1 C4:.5 E4:1 | G4:1 Bb4:.5 D5:1 F5:.5 D5:1 | C5:1 Bb4:.5 G4:1 r:1.5 |' +
  'G4:1 Bb4:.5 A4:1 F4:.5 A4:1 | Bb4:1 D5:.5 C5:1 A4:.5 C5:1 | Bb4:1 G4:.5 F4:1 A4:.5 C5:1 | C5:1 D5:.5 A4:1 C5:.5 A4:1 |';

// =====================================================================================================
// BAJOS: una casilla por semicorchea. R la fundamental, O su octava, «'» flojo, - alarga, . calla; los nombres de nota son de paso
// =====================================================================================================
const BAJO_ENTRADA = 'R - - . . . . . . . R . R - - . | R - - . . . . . . . R . R - - . |' +
  'R - - . . . . . . . R . R - - . | R - - . . . . . . . R . R . F1 F#1';
const BAJO_ESTROFA = 'R - . . . . F1 F#1 R - . . . . Bb1 B1 | R - . . . . Bb1 B1 R - . . . . F1 F#1 |' +
  'R - . . . . D2 F2 R - . O . . Bb1 B1 | R - . . . . C2 C#2 R - . O . . . .';
const BAJO_SUBIDA = 'R - - . R . R - - . R . R - - . | R - - . R . R - - . R . R - - . |' +
  'R . R . R . R . R . R . R . R . | R . R . R . R . R . R .';
const BAJO_CALMA = "Eb2 - - - - - Bb2' - - - Eb2 - - - - - | F2 - - - - - C3' - - - F2 - - - - - |" + // el mismo ritmo que la melodía
  "G2 - - - - - D3' - - - G2 - - - - - | A2 - - - - - E3' - - - A2 -";
const BAJO_DROP = "R . R O . . R - O . R O . Bb1 . B1 | R . R O . . R - O . R O . C2 . B1 |" +
  "R . R O . . R - O . R O . G1 . G#1 | R . R O . . R . R . . . . . . . |" +
  "R . R O . R' R - O . R O . Bb1 . B1 | R . R O . R' R - O . R O . C2 . D2 |" +
  "R . R O . R' R - O . R O . F2 . E2 | R . R O . . R . R O . . C2 . A1 .";
const BAJO_DROP_2 = 'R . R O . R . O R . R O . R . O | R . R O . R . O R . R O . R . F#1 |' +
  'R . R O . R . O R . R O . Bb1 . B1 | R . R O . R . O R . C2 . D2 . D#2 . |' +
  'R . R O . R . O R . R O . R . F#1 | R . R O . R . O R . R O . R . D2 |' +
  'R . R O . R . O R . R O . R . O | R . R O . R . O R . R O . C2 A1 F#1';
const BAJO_RIFF = 'G1 - - . Bb1 - . C2 . C#2 - . D2 - - . | F2 - - . D2 - . C2 . Bb1 - . G1 - - . |';
const BAJO_GALOPE = 'R . R R R . R R R . R R R . R R | R . R R R . R R R . R R';
const BAJO_FINAL = 'R . R O . R . O R . R O . F2 . E2 | R . R O . R . O R . R O . C2';

// Acordes para la mano derecha: al pasar de uno a otro casi ningún dedo se mueve (de Gm9 a C69, solo el fa, que baja al mi).
// Cuando se quedan sonando o coinciden con un si bemol de la melodía van sin el la, que rozaría: Gm7 y C9
const MANO = {
  Gm9: 'Bb3 D4 F4 A4', C69: 'Bb3 D4 E4 A4', Gm7: 'Bb3 D4 F4 G4', C9: 'Bb3 D4 E4 G4', Bb6: 'Bb3 D4 F4 G4', Am7: 'A3 C4 E4 G4',
  Ebmaj7: 'Bb3 D4 F4 G4', Ebmaj9: 'Bb3 D4 F4 G4', Eb69: 'Bb3 C4 F4 G4', Fmaj9: 'A3 C4 E4 G4', F69: 'A3 C4 D4 G4',
  D7sus4: 'A3 C4 D4 G4', D7: 'A3 C4 D4 F#4', D7b9: 'A3 C4 Eb4 F#4', 'D7b9/F#': 'A3 C4 Eb4 F#4'
};

const VAIVEN = .1; // el balanceo del funk: lo que se retrasan las semicorcheas débiles, en partes de una. La melodía va a la rejilla

module.exports = () => {
  const c = new Cancion({
    id: 'c2', titulo: 'Bisectriz', bpm: 136, tiempos: 160, cola: 8, tono: { raiz: 7, escala: [0, 2, 3, 5, 7, 9, 10] }, semilla: 4
  });
  c.seccion(0, 16, 'entrada', 'chip').seccion(16, 16, 'estrofa', 'charla').seccion(32, 16, 'subida', 'voz');
  c.seccion(48, 32, 'drop', ['voz', 'risa']).seccion(80, 16, 'calma', 'silbido').seccion(96, 16, 'subida 2', 'chip');
  c.seccion(112, 32, 'drop 2', 'voz').seccion(144, 16, 'final', 'voz');

  c.armonia(0, 'Gm9:4 C69:4 Bb6:4 Am7:4').armonia(16, 'Gm9:4 C69:4 Gm9:4 C69:2 D7:2').armonia(32, 'Eb69:4 F69:4 D7b9/F#:8');
  c.armonia(48, 'Gm9:4 C69:4 Bb6:4 Am7:4 | Gm9:4 C69:4 Ebmaj9:4 D7:4').armonia(80, 'Ebmaj9:4 Fmaj9:4 Gm7:4 Am7:3 D7sus4:1');
  c.armonia(96, 'Gm7:8 | Ebmaj7:2 F69:2 D7:1 D7b9:3').armonia(112, 'Ebmaj9:4 Fmaj9:4 Gm7:4 C9:4');
  c.armonia(128, 'Ebmaj7:2 F69:2 Gm7:2 C9:2 | Ebmaj9:2 F69:2 D7sus4:2 D7:2').armonia(144, 'Gm7:8 Ebmaj9:4 D7:4 Gm7:8');
  c.agachado({ dura: .5, fijo: .06 }).maestra({ techo: -3.4 });

  // un riff en casillas de semicorchea
  const riff = (p, b, texto, { v = 1, art = .9, sube = 0, vaiven = VAIVEN, mas } = {}) => {
    let ult = null;
    texto.split(/[\s|]+/).filter(Boolean).forEach((q, i) => {
      const t = b + i / 4 + (i % 2 ? vaiven / 4 : 0), flojo = q.endsWith("'"), n = q.replace("'", '');
      if (n === '.') return (ult = null);
      if (n === '-') return ult && (ult.d += .25);
      const r = 28 + ((c.acordeEn(b + i / 4).bajo - 28 + 120) % 12), m = n === 'R' ? r : n === 'O' ? r + 12 : midi(n);
      p.nota(t, m + sube, .25 * art, v * (flojo ? .6 : 1), mas?.(n));
      ult = p.ev[p.ev.length - 1];
    });
    return p;
  };
  // golpes de acorde: x fuerte, 1-9 más flojo, - alarga, . calla; «a» adelanta el acorde que viene (si trae fa# no, que roza con el fa).
  // arpa: los toca una sola voz que recorre las notas tan deprisa que parecen sonar a la vez, como en las consolas
  const mano = (p, b, n, dibujo, { v = 1, d = .2, sube = 0, arpa = false, mas } = {}) => {
    let ult = [];
    for (let i = 0; i < n * 4; i++) {
      const q = dibujo[i % dibujo.length], t = b + i / 4, k = p.ev.length;
      if (q === '-') for (const e of ult) e.d += .25;
      if (q === '-' || q === '.') continue;
      const viene = MANO[c.acordeEn(t + .5).txt], ahora = MANO[c.acordeEn(t).txt];
      const notas = (q === 'a' && !viene.includes('F#') ? viene : ahora).split(' ').map(x => midi(x) + sube);
      const o = arpa ? { ...mas, arpa: notas.map(x => x - notas[0]) } : mas;
      p.nota(t + (i % 2 ? VAIVEN / 4 : 0), arpa ? notas[0] : notas, d, v * (q === 'x' || q === 'a' ? 1 : q / 10), o);
      ult = p.ev.slice(k);
    }
    return p;
  };
  const LLENO = [[48, 14], [64, 15], [112, 15], [128, 15], [152, 6]]; // los tramos con la banda entera; entre medias, los rellenos

  // ===================================================================================================
  // BATERÍA
  // ===================================================================================================
  const bombo = c.pista('bombo', 'bombo', { tipo: 'seco', nota: 'G1', cuerpo: .115, clic: 1.6 }); // corto, para dejarle sitio al bajo
  bombo.ritmo(0, 16, 'x...', { mas: { tipo: 'chip', cuerpo: .11 } }).ritmo(16, 15, 'x...').ritmo(32, 15, 'x...').ritmo(96, 15, 'x...');
  for (const [b, n] of LLENO) bombo.ritmo(b, n, 'x...');
  bombo.nota(62).nota(158).nota(160);
  for (const b of [54.5, 58.5, 70.5, 74.5]) bombo.nota(b, null, .25, .7);
  for (const b of [112, 120, 128, 136]) bombo.nota(b + 2.75, null, .25, .7).nota(b + 6.5, null, .25, .75);
  for (const b of [0, 1, 1.75, 2.25, 3]) bombo.nota(144 + b).nota(148 + b);
  bombo.mueve('pa', [[32, 20], [44, 120], [47.9, 120], [48, 20], [104, 20], [110, 130], [111.9, 130], [112, 20]]);

  const palmada = c.pista('palmada', 'palmada', {}, { vol: 1 }).ritmo(16, 15, '....x...').ritmo(32, 8, '....x...');
  palmada.ritmo(40, 4, 'x...', { v: .8 }).ritmo(144, 8, '....x...');
  for (const b of [31, 79, 127, 143, 159]) palmada.nota(b); // en los rellenos se para el bombo y la palmada sujeta el pulso
  const caja = c.pista('caja', 'caja', {}, { vol: -1 }).ritmo(8, 8, '....x...', { mas: { tipo: 'chip' } });
  const fantasmas = c.pista('fantasmas', 'caja', { dur: .12 }, { vol: -1, papel: null }); // toques entre medias: no van al json
  const plato = c.pista('plato', 'plato', {}, { vol: 1.5 }).ritmo(16, 15, '5373637353736375', { swing: VAIVEN });
  const abierto = c.pista('abierto', 'abierto', {}, { vol: -.5 }).ritmo(24, 7, '..x.');
  for (const [b, n] of LLENO) {
    palmada.ritmo(b, n, '....x...');
    caja.ritmo(b, n, '....x...', { mas: { tipo: b < 112 ? 'electro' : 'dnb' } }); // en el segundo drop, una caja más seca y brillante
    fantasmas.ritmo(b, n, '.......2.2.....3', { swing: VAIVEN });
    plato.ritmo(b, n, '93748374937483759374837493847385', { swing: VAIVEN });
    abierto.ritmo(b, n, '..x.');
  }
  for (const b of [55.5, 71.5, 119.5, 135.5]) plato.ritmo(b, .5, '5678', { paso: .125 }); // un repique al acabar cada frase
  const siseo = c.pista('siseo', 'siseo').ritmo(0, 16, 'x.5.').ritmo(8, 8, '.3.3', { swing: VAIVEN });
  siseo.ritmo(80, 15, 'x.5.', { v: .7 }).ritmo(96, 15, 'x.5.');
  const cencerro = c.pista('cencerro', 'cencerro', { tono: 1.045 }, { vol: -1, pan: .2 }); // afinado en re y la
  for (const [b, n] of [[0, 16], [32, 8], [48, 14], [64, 15], [112, 15], [128, 15]]) cencerro.ritmo(b, n, 'x...7.x...8.7...');
  for (const b of [18.5, 19, 22.5, 23, 26.5, 27]) cencerro.nota(b, null, .25, .7);
  c.pista('chasquido', 'chasquido', {}, { pan: -.15 }).ritmo(0, 16, '....x...').ritmo(80, 15, '....x...').ritmo(96, 15, '....x...');
  const pandereta = c.pista('pandereta', 'pandereta', {}, { pan: -.3 }).ritmo(64, 15, '..5.');
  const conga = c.pista('conga', 'conga', {}, { pan: .3, vol: -1 });
  for (const b of [112, 128]) { // la percusión que se suma en el segundo drop
    pandereta.ritmo(b, 15, '5373', { swing: VAIVEN });
    conga.ritmo(b, 15, '...5..x...5.x.x.', { swing: VAIVEN });
  }
  const choque = c.pista('choque', 'choque');
  for (const b of [16, 48, 64, 112, 128, 144, 152, 160]) choque.nota(b);

  const redoble = c.pista('redoble', 'caja', { tipo: 'redoble' }, { vol: -2 });
  redoble.redoble(40, 7, { pasos: [.5, .25, .125], partes: [4, 2, 1], v0: .3, sube: 7 });
  redoble.redoble(104, 7, { pasos: [.5, .25, 1 / 6], partes: [4, 2, 1], v0: .3, sube: 7 }); // esta vez acaba en tresillos
  const tom = c.pista('tom', 'tom', { salto: 1.6, ts: .05 }, { vol: -9 });
  for (const b of [31, 127, 143, 158.5]) {
    tom.nota(b, 'D3', .25).nota(b + .25, 'D3', .25).nota(b + .5, 'Bb2', .25).nota(b + .75, 'G2', .25);
    caja.nota(b + .5, null, .25, .5).nota(b + .75, null, .25, .7);
  }
  tom.nota(79, 'D3', .5).nota(79.5, 'Bb2', .25).nota(79.75, 'G2', .25);

  // ===================================================================================================
  // TRANSICIONES
  // ===================================================================================================
  const impacto = c.pista('impacto', 'impacto', { nota: 'G1' });
  for (const b of [48, 112, 160]) impacto.nota(b);
  c.pista('subida', 'subida').nota(8, 'G3', 8, .35, { tono: 0 }).nota(32, 'D4', 15).nota(96, 'D4', 15);
  c.pista('inverso', 'inverso').nota(12, null, 4, .8).nota(62, null, 2, .6).nota(94, null, 2, .5).nota(108, null, 3, .8);
  c.pista('bajada', 'bajada').nota(48, null, 8, .8).nota(80, null, 8, .6).nota(112, null, 8, .8);
  // el golpe de orquesta de los discos de electro. En el 62 la banda se calla, él golpea y la consola se ríe
  const orquesta = c.pista('orquesta', 'golpe', { modo: 'menor' }, { vol: -2 }).nota(62, 'A3', .5);
  for (const b of [48, 112, 128, 144, 148, 160]) orquesta.nota(b, 'G3', .5, b === 160 ? 1 : .8);

  // ===================================================================================================
  // VOCES
  // ===================================================================================================
  const apaga = { d: 1.8, s: 0, r: .5 }; // la última nota se deshace sola
  // Entrada: dos pulsos y un triángulo, como los tres canales de una consola. Salen por un altavoz pequeño que va creciendo
  const chip = c.pista('chip', 'consola', {
    pulsos: [.125, .25], triangulo: .3, porta: .045, siempre: true, vibrato: { prof: .25, vel: 6, retardo: .16 }
  });
  chip.frase(0, ENTRADA, { art: .8 }).frase(96, RIFF + GALOPE, { art: .85 });
  const arpas = c.pista('arpas', 'consola', { pulsos: [.5, .25], d: .25, s: .5 }, { vol: -3, pan: -.15 }), CORRE = { arpa: true, sube: 12 };
  mano(arpas, 0, 16, '..........x-x--.', CORRE);
  mano(arpas, 32, 8, '..........x-x--.', CORRE);
  mano(arpas, 104, 7, 'x.xx', CORRE);
  mano(arpas, 128, 16, 'x.xx.xx.', { ...CORRE, v: .7 });
  mano(arpas, 160, .25, 'x', { ...CORRE, d: 4, mas: apaga });
  for (const p of [chip, arpas]) {
    p.mueve('pa', [[0, 420], [14, 420], [16, 60]]).mueve('pb', [[0, 2600], [8, 3400], [15, 9000], [16, 20000]]);
    p.mueve('eco', [[0, .4], [15, .4], [16, .14], [159, .14], [160, .4]]);
  }
  arpas.mueve('pan', [[127, -.5], [136, .5], [144, -.5], [159, -.5], [160, 0]]);
  // Estrofa: dos pulsos secos, uno a cada lado
  const charla = c.pista('charla', 'consola', { triangulo: .35, d: .16, s: .35, r: .02 }, { vol: 4 });
  charla.frase(16, IZQUIERDA, { art: .75, mas: { pan: -.4, pulsos: [.5, .25] } });
  charla.frase(16, DERECHA, { art: .75, mas: { pan: .4, pulsos: [.25, .125] } });

  // La voz del drop: una cuadrada en el centro que se desliza de nota en nota, otras siete abiertas a los lados y un brillo arriba
  const brilla = b => b < 80 ? 6000 + 80 * Math.max(0, b - 48) : 7500 + 90 * Math.max(0, b - 112); // cada drop se va abriendo
  const voz = c.pista('voz', 'cuadrada', {
    ondas: [{ forma: 'pulso', voces: 2, desafina: 5, ancho: .4, pulso: .33 }, { forma: 'pulso', pulso: .25, octava: 1, vol: .22 }],
    lfo: [{ a: 'pulso', hz: .45, prof: .1 }], porta: .06, d: .3, s: .6, corte: b => .8 * brilla(b), envCorte: 1.2, fd: .2
  }, { vol: 2.5, ecual: [['pa', 180], ['campana', 950, -2.5, .8]] });
  const ancha = c.pista('voz ancha', 'supersierra', {
    ondas: [{ forma: 'pulso', pulso: .25, voces: 7, desafina: 15 }], porta: .03, siempre: true, d: .25, s: .55,
    corte: b => .8 * brilla(b), envCorte: 1.6, fd: .18
  }, { vol: 1, ecual: [['pa', 170], ['campana', 1000, -2, .8]] });
  const brillo = c.pista('voz brillo', 'consola', { pulsos: [.125], porta: .03, siempre: true, d: .14, s: .2 }, { vol: 3 });
  for (const p of [voz, ancha, brillo]) {
    const o = { art: .84, sube: p === brillo ? 12 : 0, v: b => b % 4 === 1.5 || b % 4 === 0 ? 1 : .88 };
    if (p !== brillo) p.frase(32, SUBIDA, o);
    p.frase(48, DROP, o).frase(112, DROP_2, o).frase(144, FINAL, o).nota(160, 'G5', 4, 1, apaga);
  }
  voz.mueve('pb', [[32, 1300], [46, 9000], [48, 20000]]);
  ancha.frase(104, GALOPE, { art: .8 }).mueve('vol', [[32, -8], [47, 0], [103, 0], [104, -8], [111, 0]]);
  ancha.mueve('pb', [[32, 1300], [46, 9000], [48, 20000], [103, 20000], [104, 900], [111, 10000], [112, 20000]]);
  // la segunda voz pasa por una garganta: cada nota dice «ua», y en el segundo drop, «yeah»
  const garganta = c.pista('garganta', 'canto', { camino: 'ua', paso: .08, ancho: .8 }, { vol: -3 });
  garganta.frase(64, ESPEJO, { art: .84 }).frase(112, SEXTAS, { art: .84, mas: { camino: 'iea', paso: .05 } });
  garganta.frase(152, ABIERTO, { art: .84 }).nota(160, 'D5', 4, 1, apaga);
  // la risa: seis notas que bajan corriendo para llenar el silencio, y las dos que se cuelan en los huecos de antes del drop
  const risa = c.pista('risa', 'consola', { pulsos: [.125, .25], golpeTono: 2, golpeT: .018, d: .12, s: .3 }, { vol: -1, grupo: 'libre' });
  risa.frase(62.5, 'E6:.25 D6 C6 A5 G5 E5').frase(47.5, 'C5:.25 C#5', { art: .8 }).frase(111.5, 'C5:.25 C#5', { art: .8 });
  // la calma se silba
  c.pista('silbido', 'silbido', {}, { vol: -3 }).frase(80, CALMA, { art: .92 });
  c.pista('cristal', 'cristal', {}, { vol: -7 }).frase(88, PREGUNTA_2 + 'A5:1 G5:.5 E5:1 C5:.5 D5:1', { sube: 12 });

  // ===================================================================================================
  // ACORDES
  // ===================================================================================================
  const punteo = c.pista('mano', 'punteo', {
    ondas: [{ forma: 'pulso', pulso: .12, voces: 2, desafina: 6 }, { forma: 'pulso', pulso: .3, vol: .4 }],
    corte: b => 700 + 20 * Math.max(0, b - 112), envCorte: 2.6, fd: .07, reso: .45, d: .16, r: .05
  }, { pan: -.25, vol: -2 });
  mano(punteo, 16, 8, '..x....5.5....a.');
  mano(punteo, 24, 7, '..x....5.5....x.');
  for (const [b, n] of LLENO) mano(punteo, b, n, b < 112 ? '..x....x.6....a...x...4x.6.5..a.' : '..x....x.6....x...x...4x.6.5..x.');
  mano(c.pista('teclas', 'teclas', {}, { vol: -2 }), 80, 15, 'x.....5...7.....', { d: 1.3 });
  const colchon = c.pista('colchon', 'colchon', {}, { vol: -3 });
  for (const [b, n] of [[32, 15], [80, 15], [112, 32]]) mano(colchon, b, n, 'x-------', { d: .24 });

  // ===================================================================================================
  // BAJO
  // ===================================================================================================
  const triangulo = c.pista('triangulo', 'consola', { pulso: 0, triangulo: 1.6, corte: 3200, d: .2, s: .8 },
    { grupo: 'bajos', papel: 'bajo', agacha: .5, ecual: [], eco: 0, sala: 0, salon: 0 });
  riff(triangulo, 0, BAJO_ENTRADA, { sube: 24 });
  const bajo = c.pista('bajo', 'sincopado', {}, { vol: 2, ecual: [['pa', 85], ['campana', 1500, 6, .6]] });
  const sub = c.pista('sub', 'subgrave');
  const abre = n => n === 'O' ? { corte: 800, d: .14 } : null; // la octava salta: más abierta y más corta
  for (const p of [bajo, sub]) {
    const mas = p === bajo ? abre : undefined;
    riff(p, 16, BAJO_ESTROFA, { mas });
    riff(p, 32, BAJO_SUBIDA, { v: .8, vaiven: 0 });
    riff(p, 48, BAJO_DROP, { mas });
    riff(p, 96, BAJO_RIFF + BAJO_GALOPE, { vaiven: 0 });
    riff(p, 112, BAJO_DROP_2, { mas });
    riff(p, 144, BAJO_RIFF, { vaiven: 0 });
    riff(p, 152, BAJO_FINAL, { mas });
    p.nota(160, 'G1', 4, 1, apaga);
  }
  riff(sub, 80, BAJO_CALMA, { v: .7, art: .95 });

  // ===================================================================================================
  // MEZCLA
  // ===================================================================================================
  c.hueco(47, 1).hueco(111, 1).hueco(159.5, .5);
  c.mueve('vol', [[0, -5], [16, -4], [31.9, -3.5], [32, -6.5], [47, -2], [48, 0], [79.9, 0], [80, -4], [95.9, -4], [96, -5.5], [104, -5],
    [111, -2], [112, 0]]);
  return c;
};
