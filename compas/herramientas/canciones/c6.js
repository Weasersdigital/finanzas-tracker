'use strict';
// LA CUADRATURA DEL CÍRCULO (c6): drumstep y drum & bass con coro y orquesta. 160 por minuto, 208 tiempos, de do menor a do mayor.
//
// EL CÍRCULO es la melodía. El motivo dura dos compases y es una vuelta entera: se lee igual del derecho que del revés, en las notas y en el
// ritmo (1, 1, ¾, ¾, 1, ¾, ¾, 1, 1 tiempos). En mayúsculas, las notas que pesan:
//
//   «sol DO si♭ la♭ FA la♭ si♭ DO sol»
//
// EL CUADRADO es el pulso: el lema de la orquesta, seis golpes («sol DO si♭ la♭ fa SOL») que abren la canción y la cierran, y una figura de
// cuatro notas iguales que en las subidas gira cada vez al doble de velocidad, hasta que de tan deprisa parece redonda.
//
// La armonía se acelera: dos compases por acorde en la estrofa; uno en los drops, donde recorre el círculo de quintas (do, fa, si♭, mi♭, la♭,
// re, sol y vuelta a do); y medio en el final. La batería alterna medio tiempo (caja en el 3) y tiempo doble (caja en el 2 y en el 4).
//
//   entrada    el lema, y una caja de música que marca el pulso
//   estrofa    media vuelta del motivo, cada vez más arriba; la otra mitad la contesta la caja de música
//   drop       la vuelta entera, y otras tres que se van abriendo: «sol DO si♭ la♭ FA la♭ si♭ DO sol | fa SI♭ la♭ sol MI♭ sol la♭ SI♭ sol |
//              do MI♭ re do LA♭ do re FA re | si RE fa mi♭ RE mi♭ fa SOL re»
//   calma      la misma vuelta en mi♭ mayor, primero a mitad de velocidad: «si♭ MI♭ re do LA♭ do re MI♭ si♭»
//   subida 2   una sombra: el motivo de Vértice (c1) en menor, «do do LA♭ sol mi♭ | re re SI♭ la♭ fa | mi♭ mi♭ DO si♭ sol»
//   drop 2     el motivo ya no vuelve al punto de partida, sube en espiral: «sol si♭ DO si♭ la♭ FA | la♭ si♭ do re MI♭ | re mi♭ FA mi♭ re SI♭ |
//              do re MI♭ re♭ | do re MI♭ re do LA♭ | do re FA fa# | SOL re fa mi♭ si | re mi♭ fa SOL». Su gemelo hace lo contrario: cuando uno
//              sube el otro baja, se cruzan en el do y se separan hasta la octava. Entre acorde y acorde se cuelan dominantes
//   final      la cuadratura. El motivo de Vértice vuelve en su tono, do mayor, «do do LA sol mi | re re SI la sol | mi mi DO si la |
//              la sol FA mi re», y sus cuatro compases dan la vuelta exacta al círculo de quintas; a la segunda, los metales le ponen debajo el
//              motivo de esta canción y encajan. Cierra el lema, con las notas del principio y otros acordes: el bajo sube mientras la melodía
//              baja, y el último golpe, que era un sol, cae en mi: do mayor

const { Cancion, INSTRUMENTOS, SR, midi, hz, dB, lim, azar } = require('../sinte.js');

// =====================================================================================================
// INSTRUMENTOS PROPIOS: coral, arcos, timbal, espiral y piano
// =====================================================================================================
const VUELTA = 2 * Math.PI, BLOQUE = 32, cae = (t, c) => Math.exp(-t / c), suave = u => (u = lim(u, 0, 1)) * u * (3 - 2 * u);
const RUIDO = (a => Float32Array.from({ length: 1 << 17 }, () => a() * 2 - 1))(azar(1882)), RN = RUIDO.length - 1;
const sierra = (f, d) => { // diente de sierra sin esquinas: f es la fase (0 a 1) y d lo que avanza en cada muestra
  const y = 2 * f - 1;
  if (f < d) return y + (1 - f / d) ** 2;
  return f > 1 - d ? y - (1 - (1 - f) / d) ** 2 : y;
};
const lados = x => [Math.cos((x + 1) * Math.PI / 4) * Math.SQRT2, Math.sin((x + 1) * Math.PI / 4) * Math.SQRT2]; // reparto de -1 a 1

// --- Coral: un coro cantante a cantante. Cada uno entra un pelo antes o después, con su garganta, su vibrato y su afinación.
// sierra: cuánto pasa de la onda sin boca, que convierte al coro en sintetizador. altas: cuántos cantan a la octava. consonante: el golpe de
// aire con el que empieza cada nota.
const BOCAS = { // los cinco picos que hacen cada vocal: hercios, decibelios y anchura
  a: [[720, 1180, 2650, 3150, 4500], [0, -4, -15, -16, -28], [90, 110, 150, 180, 280]],
  e: [[440, 1850, 2600, 3200, 4600], [0, -10, -16, -17, -30], [75, 120, 150, 180, 280]],
  i: [[300, 2200, 2850, 3400, 4700], [0, -13, -16, -18, -30], [60, 120, 160, 190, 280]],
  o: [[470, 820, 2600, 3100, 4500], [0, -7, -21, -20, -33], [75, 95, 150, 180, 280]],
  u: [[340, 680, 2500, 3050, 4500], [0, -12, -28, -26, -40], [60, 90, 150, 180, 280]],
  n: [[260, 1500, 2550, 3200, 4500], [-9, -25, -28, -30, -44], [70, 160, 200, 220, 300]] // boca cerrada
};
function coral(sal, i0, fr, p, az) {
  const m0 = fr.notas[0].m, talla = p.escala * (1 + .15 * lim((m0 - 57) / 12, 0, 1)), g0 = dB(p.nivel) * fr.v * fr.k / Math.sqrt(p.voces);
  const camino = p.letra + p.camino, x = new Float32Array(BLOQUE), y = new Float32Array(BLOQUE), e = new Float64Array(12);
  const cS = Math.exp(-4.6 / (p.d * SR)), cR = Math.exp(-4.6 / (p.r * SR)), aire = p.soplo * 1.5;
  for (let u = 0; u < p.voces; u++) {
    const [gL, gR] = lados(p.voces > 1 ? (2 * u / (p.voces - 1) - 1) * (u % 2 ? -1 : 1) * p.ancho : 0);
    const tarde = Math.round(az() * p.suelto * SR), afina = (az() * 2 - 1) * p.desafina / 100, vv = 4.9 + az() * 1.3, vf = az() * VUELTA;
    const vp = p.vib * (.6 + .8 * az()), cuerpo = talla * (1 + (az() * 2 - 1) * .05), va = .25 + az() * .5;
    const i1 = i0 + tarde, toca = Math.max(64, fr.n - tarde), n = Math.min(sal.n - i1, toca + Math.ceil(p.r * 1.7 * SR));
    const sube = u >= p.voces - p.altas ? 12 : 0, gan = g0 * (sube ? .6 : 1);
    let fase = az(), j = Math.floor(az() * RN), v = 0, k = 1, m = m0;
    e.fill(0);
    for (let i = 0; i < n; i += BLOQUE) {
      const t = i / SR, N = Math.min(BLOQUE, n - i);
      while (k < fr.notas.length && i + tarde >= fr.notas[k].i) k++;
      m += (fr.notas[k - 1].m - m) * .03;
      const f = hz(m + sube + afina + .05 * Math.sin(va * VUELTA * t + vf) - .5 * cae(t, .03) + vp * suave(t / .45) * Math.sin(VUELTA * vv * t + vf));
      const d = f / SR, sopla = aire + p.consonante * cae(t, .01);
      for (let q = 0; q < N; q++) { // las cuerdas vocales y el aire
        x[q] = sierra(fase, d) + RUIDO[j++ & RN] * sopla;
        fase += d;
        if (fase >= 1) fase--;
        e[10] += .06 * (x[q] - e[10]);
        e[11] += .2 * (x[q] - e[11]);
        y[q] = e[10] * p.pecho + (x[q] - e[11]) * p.sierra;
      }
      // la boca: de la letra con la que empieza a la primera vocal en 50 ms, y luego de vocal en vocal cada «paso» segundos
      const c = p.letra ? (t < .05 ? t / .05 : 1 + (t - .05) / p.paso) : t / p.paso, q0 = Math.min(camino.length - 1, Math.floor(c));
      const A = BOCAS[camino[q0]], Z = BOCAS[camino[Math.min(camino.length - 1, q0 + 1)]], w = suave(c - q0);
      for (let b = 0; b < 5; b++) {
        const fb = A[0][b] * Math.pow(Z[0][b] / A[0][b], w), R = (A[2][b] + (Z[2][b] - A[2][b]) * w) / fb;
        const g = Math.tan(Math.PI * Math.min(.45, fb * cuerpo / SR)), D = 1 / (1 + g * (g + R));
        const a = dB(A[1][b] + (Z[1][b] - A[1][b]) * w + (b > 1 ? p.brillo : 0)) * (fb / 800) * (b % 2 ? -1 : 1) * R;
        let s1 = e[2 * b], s2 = e[2 * b + 1];
        for (let q = 0; q < N; q++) {
          const v1 = (s1 + g * (x[q] - s2)) * D, v2 = s2 + g * v1;
          s1 = 2 * v1 - s1;
          s2 = 2 * v2 - s2;
          y[q] += v1 * a;
        }
        e[2 * b] = s1;
        e[2 * b + 1] = s2;
      }
      for (let q = 0, z = i1 + i; q < N; q++, z++) {
        const l = i + q;
        if (l >= toca) v *= cR;
        else if (l < p.a * SR) v = suave(l / (p.a * SR));
        else v = p.s + (v - p.s) * cS;
        sal.L[z] += y[q] * v * gan * gL;
        sal.R[z] += y[q] * v * gan * gR;
      }
    }
  }
}

// --- Arcos: una sección de cuerda. Cada atril toca por su cuenta, con el ruido de su arco y un pelo desafinado
function arcos(sal, i0, fr, p, az) {
  for (let a = 0; a < p.atriles; a++) {
    const pan = p.atriles > 1 ? (2 * a / (p.atriles - 1) - 1) * .8 : 0, tarde = Math.round(az() * p.suelto * SR), afina = (az() * 2 - 1) * .09;
    const ondas = [{ voces: 2, desafina: 9 + 5 * az(), ancho: .25, pan }, { forma: 'ruido', vol: p.arco, pan }];
    const suya = { n: Math.max(64, fr.n - tarde), v: fr.v * (.85 + .15 * az()), k: fr.k / Math.sqrt(p.atriles) };
    INSTRUMENTOS.cuerdas.f(sal, i0 + tarde, { ...fr, ...suya, notas: fr.notas.map(q => ({ ...q, m: q.m + afina })) }, { ...p, ondas }, az);
  }
}

// --- Timbal: un parche afinado. Sus modos casi hacen un acorde (1 : 1,5 : 2 : 2,5) y por eso se le oye una nota
const TIMBAL = { nota: 'G2', cola: .55, dur: 1.5, maza: .5, sube: 0 };
function timbal(p, az) {
  const q = { ...TIMBAL, ...p }, n = Math.round(q.dur * SR), x = new Float32Array(n), f = hz(midi(q.nota) + q.sube), j = Math.floor(az() * RN);
  let b = 0, r = 0, pico = 1e-9;
  for (const [k, vol, c] of [[1, 1, 1], [1.5, .5, .8], [1.98, .5, .6], [2.44, .25, .42], [2.9, .2, .3], [.62, .45, .12]]) {
    let w = az() * .6;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      w += VUELTA * f * k * (1 + .05 * cae(t, .05)) / SR;
      x[i] += Math.sin(w) * vol * cae(t, q.cola * c) * Math.min(1, i / 40);
    }
  }
  for (let i = 0; i < n; i++) { // la maza: un soplo corto y apagado
    const t = i / SR;
    b += .16 * (RUIDO[(j + i) & RN] - b);
    r += .5 * (b - r);
    x[i] = Math.tanh((x[i] * .5 + r * q.maza * 6 * cae(t, .009) * Math.min(1, i / 20)) * 1.3) * Math.min(1, (n - i) / 2000);
    pico = Math.max(pico, Math.abs(x[i]));
  }
  return [x.map(v => v / pico), x.map(v => v / pico)];
}

// --- Espiral: un tono de Shepard. Ocho voces separadas una octava suben a la vez; las de los extremos casi no se oyen, así que cuando una se
// va por arriba ya ha entrado otra por abajo. Sube siempre y nunca llega: el círculo de los sonidos.
function espiral(sal, i0, fr, p, az) {
  const n = Math.min(sal.n - i0, fr.n), K = 8, e = [0, 0, 0, 0], V = [], x = new Float32Array(BLOQUE), y = new Float32Array(BLOQUE);
  for (let k = 0; k < K; k++) for (const [semis, vol] of p.voces) V.push({ k: k + semis / 12, vol, a: az(), b: az(), v: 0 });
  for (let i = 0; i < n; i += BLOQUE) {
    const u = i / n, N = Math.min(BLOQUE, n - i), giro = p.vueltas * Math.pow(u, p.curva); // octavas subidas hasta ahora
    x.fill(0);
    y.fill(0);
    for (const o of V) {
      const alto = (o.k + giro) % K, f = 27.5 * Math.pow(2, alto), v = f > 15000 ? 0 : o.vol * Math.exp(-(((alto - p.centro) / p.campo) ** 2));
      const d1 = f * 1.003 / SR, d2 = f * .997 / SR, dv = (v - o.v) / N;
      if (v || o.v)
        for (let q = 0; q < N; q++) {
          o.v += dv;
          x[q] += sierra(o.a, d1) * o.v;
          y[q] += sierra(o.b, d2) * o.v;
          o.a = (o.a + d1) % 1;
          o.b = (o.b + d2) % 1;
        }
      o.v = v;
    }
    const g = dB(p.nivel) * fr.v * Math.pow(u, p.crece), c = Math.min(.9, 1 - Math.exp(-VUELTA * p.de * Math.pow(p.a / p.de, u) / SR));
    for (let q = 0, z = i0 + i; q < N; q++, z++) {
      const fin = g * Math.min(1, (n - i - q) / 200);
      e[0] += c * (x[q] - e[0]);
      e[1] += c * (e[0] - e[1]);
      e[2] += c * (y[q] - e[2]);
      e[3] += c * (e[2] - e[3]);
      sal.L[z] += (e[1] + .3 * e[3]) * fin;
      sal.R[z] += (e[3] + .3 * e[1]) * fin;
    }
  }
}

// --- Piano: la cuerda como suma de parciales un poco estirados, cada uno con su caída; dos cuerdas por nota y el golpe del macillo
function piano(sal, i0, fr, p, az) {
  const m = fr.notas[0].m, f0 = hz(m), rigida = .00035 * Math.pow(2, (m - 60) / 9), g = dB(p.nivel) * fr.v * fr.k;
  const n = Math.min(sal.n - i0, fr.n + Math.round(p.r * 2.2 * SR)), L = new Float32Array(n), R = new Float32Array(n);
  const larga = p.cola * Math.pow(2, (60 - m) / 14), dura = p.dureza * (.55 + .45 * fr.v), cR = Math.exp(-4.6 / (p.r * SR));
  for (const s of [-1, 1]) {
    const [gL, gR] = lados(lim((m - 66) / 40, -.5, .5) + s * .35);
    for (let k = 1; k <= 26; k++) {
      const f = f0 * k * Math.sqrt(1 + rigida * k * k) * (1 + s * .0005 * (1 + .6 * az())), w = VUELTA * f / SR, T = larga / (1 + .28 * (k - 1));
      if (f > 11000) break;
      const a = Math.abs(Math.sin(Math.PI * k * .118)) / k * Math.exp(-(k - 1) * f0 / (1900 * dura));
      for (const [parte, c] of [[.75, T * .28], [.25, T * 1.1]]) { // cae deprisa al principio y luego se queda
        const r = Math.exp(-4.6 / (c * SR)), c1 = 2 * r * Math.cos(w), c2 = r * r, fi = az() * .8;
        let y1 = a * parte * Math.sin(fi - w), y2 = a * parte * Math.sin(fi - 2 * w) / r;
        for (let i = 0; i < n; i++) {
          const y = c1 * y1 - c2 * y2;
          y2 = y1;
          y1 = y;
          L[i] += y * gL;
          R[i] += y * gR;
        }
      }
    }
  }
  let j = Math.floor(az() * RN), b = 0, v = 1;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    b += .22 * (RUIDO[j++ & RN] - b);
    if (i > fr.n) v *= cR;
    const golpe = p.macillo * (b * .5 * cae(t, .006) + Math.sin(VUELTA * 105 * t) * .12 * cae(t, .03)), en = Math.min(1, i / 30) * v * g;
    sal.L[i0 + i] += (L[i] + golpe) * en;
    sal.R[i0 + i] += (R[i] + golpe) * en;
  }
}

// Entran en el catálogo del motor como los de fábrica: qué función los toca, su sonido y cómo llegan a la mezcla
const inventa = (nombre, toca, p, m) => { INSTRUMENTOS[nombre] = { ...toca, p, m, sabe: Object.keys(p) }; };
inventa('coral', { f: coral }, { nivel: -5, voces: 5, altas: 0, letra: '', camino: 'a', paso: .15, escala: 1, brillo: 0, soplo: .05, pecho: .5,
  sierra: 0, consonante: 0, desafina: 9, vib: .3, ancho: .95, suelto: .02, a: .09, d: .6, s: .85, r: .35 },
  { agacha: .75, sala: .08, salon: .24, ecual: [['pa', 180], ['campana', 330, -2, 1]] });
inventa('arcos', { f: arcos }, { ...INSTRUMENTOS.cuerdas.p, nivel: -12, atriles: 4, suelto: .012, arco: .07, ancho: .3, deriva: 3, pasaAltos: .7,
  filtro: 'pb12', corte: 3200, reso: .1, sigue: .3, envCorte: .8, fa: .01, fd: .25, fs: .4, fr: .2, ref: 60, redispara: true, lfo: null, empuje: 0,
  a: .012, d: .35, s: .7, r: .14, sensible: .6, porta: 0, vibrato: { prof: .08, vel: 5.4, retardo: .15, entra: .3 } },
  { agacha: .5, sala: .12, salon: .18, ecual: [['pa', 170], ['campana', 2600, -2, .8]] });
inventa('timbal', { g: timbal, variantes: 3 }, { nivel: -8, ...TIMBAL }, { grupo: 'bateria', sala: .12, salon: .2 });
inventa('espiral', { f: espiral }, { nivel: -16, voces: [[0, 1], [7, .55]], vueltas: 3, curva: 1.7, centro: 4.6, campo: 1.9, crece: 1.2, de: 900,
  a: 14000 }, { grupo: 'efectos', salon: .2, agacha: .25, ecual: [['pa', 180]] });
inventa('piano', { f: piano }, { nivel: -9, cola: 3.4, dureza: 1, macillo: 1, r: .16 }, { agacha: .2, sala: .1, salon: .22, ecual: [['pa', 60]] });
// FIN DE LOS INSTRUMENTOS

// =====================================================================================================
// LAS NOTAS (nota:duración en tiempos; la duración se hereda de la anterior; r es silencio)
// =====================================================================================================
const CIRCULO = [1, 1, .75, .75, 1, .75, .75, 1, 1]; // el ritmo del motivo: capicúa
const LEMA = [1, 1, .75, .75, .5, 2]; // el de la orquesta: la primera mitad, y cae a plomo en el compás siguiente
const da = (ritmo, notas) => notas.split(' ').map((n, i) => `${n}:${ritmo[i]}`).join(' ') + ' | '; // reparte unas notas sobre un ritmo

// --- melodías
const ENTRADA = da(LEMA, 'G4 C5 Bb4 Ab4 F4 G4');
const TICTAC = ['D6 B5 G5', 'B5 D6 F6']; // la caja de música, entre lema y lema
const ESTROFA = ['G4 C5 Bb4 Ab4 F4 G4', 'Ab4 Eb5 D5 C5 Bb4 C5', 'C5 F5 Eb5 D5 Bb4 C5', 'D5 G5 F5 Eb5 C5 D5'];
const CONTESTA = ['C6 D6 Eb6 Bb5', 'Ab5 Bb5 C6 G5', 'C6 Eb6 F6 C6', 'B5 C6 D6 F6']; // la otra media vuelta
const GIRO = 'Eb4:1 Ab4 G4 F4 | F4 Bb4 Ab4 G4 | G4:.5 D5 C5 B4 G4 D5 C5 B4 | B4:.25 F5 Eb5 D5 B4 F5 Eb5 D5 D5 G5 F5 Eb5'; // el cuadrado que gira
const DROP = da(CIRCULO, 'G4 C5 Bb4 Ab4 F4 Ab4 Bb4 C5 G4') + da(CIRCULO, 'F4 Bb4 Ab4 G4 Eb4 G4 Ab4 Bb4 G4') +
  da(CIRCULO, 'C5 Eb5 D5 C5 Ab4 C5 D5 F5 D5') + da(CIRCULO, 'B4 D5 F5 Eb5 D5 Eb5 F5 G5 D5');
const CALMA = da(CIRCULO.map(d => 2 * d), 'Bb4 Eb5 D5 C5 Ab4 C5 D5 Eb5 Bb4') +
  da(CIRCULO, 'Ab4 D5 C5 Bb4 G4 Bb4 C5 D5 Bb4') + da(CIRCULO, 'G4 C5 Bb4 Ab4 F4 Ab4 Bb4 C5 Bb4');
const SOMBRA = 'C5:.75 C5 Ab5:1 G5:.5 Eb5:1 | D5:.75 D5 Bb5:1 Ab5:.5 F5:1 | Eb5:.75 Eb5 C6:1 Bb5:.5 G5:1 | ' +
  'B4:.25 F5 Eb5 D5 D5 G5 F5 Eb5 F5 B5 Ab5 G5';
const PASOS = [[.75, .25, 1, .75, .75, 1], [.75, .75, .75, .25, 1], [.75, .25, 1, .75, .75, 1], [.75, .75, 1, 1],
  [.75, .25, 1, .75, .75, 1], [.75, .75, 1, 1], [1, 1, .75, .75, 1], [.75, .75, 1, .5]]; // el ritmo de la espiral, medio motivo por línea
const ESPIRAL = ['G4 Bb4 C5 Bb4 Ab4 F4', 'Ab4 Bb4 C5 D5 Eb5', 'D5 Eb5 F5 Eb5 D5 Bb4', 'C5 D5 Eb5 Db5',
  'C5 D5 Eb5 D5 C5 Ab4', 'C5 D5 F5 F#5', 'G5 D5 F5 Eb5 B4', 'D5 Eb5 F5 G5'].map((t, i) => da(PASOS[i], t)).join('') + 'r:.5';
const GEMELO = ['Eb5 D5 C5 D5 Eb5 F5', 'F5 D5 C5 Bb4 A4', 'Bb4 Ab4 F4 G4 Bb4 D5', 'Eb5 Bb4 G4 G4',
  'Ab4 F4 G4 F4 Ab4 C5', 'Ab4 F4 Ab4 C5', 'B4 B4 D5 C5 G4', 'B4 C5 D5 B4'].map((t, i) => da(PASOS[i], t)).join('') + 'r:.5';
const VERTICE = 'C5:.75 C5 A5:1 G5:.5 E5:1 | D5:.75 D5 B5:1 A5:.5 G5:1 | '; // de la canción 1
const FINAL = VERTICE + 'E5:.75 E5 C6:1 B5:.5 A5:1 | A5:.75 G5 F5:1 E5:.5 D5:1';
const FINAL_2 = VERTICE + 'E5:.75 E5 C6:1 D6:.5 E6:1';
const DEBAJO = da(CIRCULO, 'G4 C5 B4 A4 F4 A4 B4 E5 B4') + 'E4:1 A4 G4:.5 F4 E4:1'; // el motivo de esta canción, debajo del de Vértice
const SE_APAGA = { a: .01, d: 2.6, s: 0, r: .8 }; // para el último acorde
const CIERRE = 'G5:1 C6 Bb5:.75 Ab5 F5:.5'; // el lema otra vez, que ahora acaba en mi

// --- acordes escritos voz a voz, sin estorbar a la melodía: los usan el coro, la cuerda, los metales y las sierras
const VOCES = {
  lema: 'C3+G3+C4+Eb4+G4:1 Ab2+Ab3+C4+Eb4+C5 G2+G3+Bb3+Eb4+Bb4:.75 F2+Ab3+C4+F4+Ab4 D3+Ab3+C4+F4:.5 G2+G3+B3+D4+G4:2',
  estrofa: 'F3+Ab3+C4+F4:8 | G3+B3+D4+F4:2 G3+F4+G4 G3+B3+D4+F4:4',
  subida: 'Ab2+Ab3+C4+Eb4:4 Bb2+Bb3+D4+F4 B2+G3+D4+G4 G3+D4+F4+B4:3',
  drop: 'C3+G3+C4+Eb4:2 C3+Bb3+Eb4 | F3+Ab3+C4+Eb4:4 | Bb2+F3+Bb3+D4:2 Bb2+F3+Ab3+C4 | Eb3+Bb3+Eb4 Eb3+G3+Bb3+D4 |' +
    'Ab2+C4+Eb4+G4:2 Ab2+C4+Eb4+F4 | D3+Ab3+C4+F4:4 | G3+B3+D4+F4:2 G3+B3+F4+G4:4 G3+B3+D4+F4:2',
  calma: 'Eb3+Bb3+Eb4+G4:4 Eb3+G3+Bb3+Eb4:3 Eb3+Ab3+C4+Eb4:1 | Ab2+Ab3+C4+Eb4:6 Bb2+F3+Ab3+D4:2 |' +
    'D3+Ab3+C4+F4:4 G2+G3+Bb3+D4 C3+G3+Bb3+Eb4:2 C3+Bb3+Eb4 F3+Ab3+C4+Eb4:4',
  sombra: 'Ab2+Ab3+C4+Eb4:4 Bb2+Bb3+D4+F4 C3+G3+Eb4+G4 B2+D4+F4+B4:3',
  espiral: 'C3+G3+C4+Eb4:2 C3+Bb3+C4+Eb4:1 E3+Bb3+C4+E4:.5 F3+Ab3+C4+Eb4:3.5 F3+A3+C4+Eb4:1 | Bb2+F3+Bb3+D4:2 Bb2+F3+Bb3+Eb4:.75 Bb2+F3+Ab3+D4:1.25' +
    ' Eb3+G3+Bb3+Eb4:3 G3+Bb3+Db4+Eb4:1 | Ab2+Ab3+C4+Eb4:2 Ab2+Ab3+C4+F4 D3+Ab3+C4+F4:3 F#3+A3+C4+D4:1 |' +
    ' G3+B3+D4+F4:2.75 G3+C4+Eb4+G4:.75 G3+B3+D4+F4:1.75 G3+C4+Eb4+G4:.75 G3+B3+D4+F4:1.5 r:.5',
  final: 'C3+G3+C4+E4:2 F3+A3+C4+E4 B2+F3+A3+D4 E3+G3+B3+D4 | A2+G3+C4+E4 D3+A3+C4+F4 G3+B3+D4+F4 C3+G3+C4+F4:.5 C3+G3+C4+E4:1.5',
  final2: 'C3+G3+C4+E4:2 F3+A3:.75 F3+A3+C4:1.25 B2+F3+A3+D4:2 E3+G3+B3+D4 | A2+C4+E4+G4 D3+A3+C4+F4:1 E3+G3+C4+E4',
  cierre: 'G2+G3+Bb3+Eb4+G4:1 Ab2+Ab3+C4+Eb4+C5 Bb2+Bb3+D4+F4+Bb4:.75 Bb2+Bb3+D4+F4+Ab4 B2+G3+D4+F4:.5'
};
const sinBajo = texto => texto.replace(/(^|\s)[A-G][b#]?\d\+/g, '$1'); // quita la voz más grave de cada acorde: en los drops esa la lleva el bajo
// Toca unos acordes escritos con un ritmo: cada golpe del dibujo coge las voces que toquen en ese momento (x fuerte, 1-9 más flojo, - alarga)
function rasguea(pista, b, texto, dibujo, { v = 1, art = .9, sube = 0, mas = null } = {}) {
  const P = dibujo.replace(/\s/g, ''), A = [];
  let t = 0, d = 4;
  for (const [n, q] of texto.split(/[\s|]+/).filter(Boolean).map(x => x.split(':'))) {
    d = Number(q || d);
    A.push([t, n]);
    t += d;
  }
  for (let i = 0; i < t * 4; i++) {
    if ('.-'.includes(P[i % P.length])) continue;
    const n = A.filter(a => a[0] <= i / 4).pop()[1], f = P[i % P.length];
    let k = 1;
    while (P[(i + k) % P.length] === '-' && i + k < t * 4) k++;
    if (n !== 'r') pista.nota(b + i / 4, n.split('+').map(m => midi(m) + sube), k / 4 * art, v * (f === 'x' ? 1 : f / 10), mas);
  }
}

// =====================================================================================================
// LA CANCIÓN
// =====================================================================================================
module.exports = () => {
  const c = new Cancion({
    id: 'c6', titulo: 'La cuadratura del círculo', bpm: 160, tiempos: 208, cola: 8, semilla: 6,
    // las dos escalas de do juntas, la menor y la mayor, porque va de una a otra. El juego mira si lleva el mi natural para tocar en mayor la
    // fanfarria de la meta, y aquí la meta es do mayor
    tono: { raiz: 0, escala: [0, 2, 3, 4, 5, 7, 8, 9, 10, 11] }
  });
  c.seccion(0, 16, 'entrada', ['metales', 'cajita']).seccion(16, 32, 'estrofa', ['trompas', 'cajita']).seccion(48, 16, 'subida', 'voz');
  c.seccion(64, 32, 'drop', 'voz').seccion(96, 32, 'calma', 'piano').seccion(128, 16, 'subida 2', 'voz');
  c.seccion(144, 32, 'drop 2', 'voz').seccion(176, 32, 'final', 'voz');

  for (const b of [0, 8]) c.armonia(b, 'Cm:1 Ab Eb/G:.75 Fm Dm7b5:.5 G7:4');
  c.armonia(16, 'Cm7:8 Abmaj7 Fm7 G7').armonia(48, 'Ab6:4 Bb6 G/B G7');
  c.armonia(64, 'Cm7:4 Fm7 Bb7 Ebmaj7 Abmaj7 Dm7b5 G7:8');
  c.armonia(96, 'Ebmaj7:7 Abmaj7/Eb:1 Abmaj7:6 Bb7:2 Dm7b5:4 Gm7 Cm7 Fm7').armonia(128, 'Abmaj7:4 Bb7 Cm7 G7');
  c.armonia(144, 'Cm7:3 C7/E:.5 Fm7:3.5 F7/A:1 Bb7:4 Ebmaj7:3 Eb7/G:1 Abmaj7:4 Dm7b5:3 D7/F#:1 G7:8');
  c.armonia(176, 'C:2 Fmaj7 Bm7b5 Em7 Am7 Dm7 G7 C').armonia(192, 'C:2 Fmaj7 Bm7b5 Em7 Am7 Dm7:1 C/E');
  c.armonia(204, 'Eb/G:1 Ab Bb:.75 Bb7 G7/B:.5 C:8');

  // ===================================================================================================
  // BATERÍA: medio() pone la caja en el tercer tiempo; doble(), en el segundo y en el cuarto
  // ===================================================================================================
  const bombo = c.pista('bombo', 'bombo', { tipo: 'seco' });
  const caja = c.pista('caja', 'caja', { tipo: 'dnb' }), palmada = c.pista('palmada', 'palmada', {}, { vol: -1 });
  const plato = c.pista('plato', 'plato'), abierto = c.pista('abierto', 'abierto', {}, { vol: -1 }), ride = c.pista('ride', 'ride', {}, { vol: 1 });
  const choque = c.pista('choque', 'choque'), tom = c.pista('tom', 'tom', {}, { vol: -3 }), aro = c.pista('aro', 'aro', {}, { vol: 1 });
  // la rotura: cajas de relleno y agitador aplastados juntos, como un trozo de disco viejo
  c.grupo('rotura', { comprime: .7, satura: .3, ecual: [['pa', 200]] });
  const rasgos = c.pista('rasgos', 'caja', { tipo: 'dnb', clic: .2 }, { papel: null, vol: -5, grupo: 'rotura' });
  const arena = c.pista('arena', 'agitador', {}, { vol: -1, grupo: 'rotura', pan: .25 });

  function medio(b, n, v = 1, dibujo = 'x..........x..x. x....x......x.5.') {
    bombo.ritmo(b, n, dibujo, { v, mas: { tipo: 'dub' } });
    caja.ritmo(b, n, '........x.......', { v, mas: { tipo: 'dub' } });
    palmada.ritmo(b, n, '........x.......', { v });
    plato.ritmo(b, n, 'x.4.x.4.x.4.x.4. x.4.x.4.x.4.x...', { v: .9 * v });
    plato.ritmo(b + 7, 1, 'x6x6x6', { paso: 1 / 6, v: .7 * v }); // un temblor a seisillos
    ride.ritmo(b, n, 'x...', { v: .8 * v });
    c.fantasma(b + 2, n - 2, 4, .7); // la música también se aparta de la caja
  }
  function doble(b, n, v = 1, dibujo = 'x.........x..... x.....5...x.....') {
    bombo.ritmo(b, n, dibujo, { v });
    caja.ritmo(b, n, '....x.......x...', { v });
    palmada.ritmo(b, n, '....x.......x...', { v: .8 * v });
    rasgos.ritmo(b, n, '.......3.2.....3 .......3.2....24', { v });
    arena.ritmo(b, n, 'x364x364x364x365', { v });
    plato.ritmo(b, n, 'x362x362x362x362', { v, swing: .05 });
    ride.ritmo(b, n, 'x...', { v });
    abierto.ritmo(b, n, '................ ..............x.', { v: .8 * v });
    c.fantasma(b + 1, n - 1, 2, .7);
  }

  // entrada: el bombo solo marca; el peso lo ponen los timbales
  bombo.ritmo(0, 16, 'x...', { v: .7, mas: { tipo: 'electro' } }).mueve('pa', [[0, 100], [15.9, 100], [16, 20]]);
  // estrofa: el mismo tiempo doble, primero de puntillas y con el aro en vez de la caja
  bombo.ritmo(16, 15, 'x.........x..... x.....5...x.....', { v: .7 });
  aro.ritmo(16, 15, '....x.......x...');
  plato.ritmo(16, 15, 'x362x362x362x362', { v: .8, swing: .05 });
  doble(32, 15, .9);
  // subida y primer drop
  bombo.ritmo(48, 8, 'x...', { v: .8 }).ritmo(56, 4, 'x.x.', { v: .7 });
  medio(64, 15);
  doble(80, 15);
  // calma: un latido
  const latido = { tipo: 'hondo', cuerpo: .16, dur: .5 };
  bombo.ritmo(96, 24, 'x.......', { v: .4, mas: latido }).ritmo(120, 7, 'x...', { v: .35, mas: latido });
  plato.ritmo(112, 15, '5.3.5.3.5.3.5.3.', { v: .7 });
  // segunda subida y segundo drop: cada ocho tiempos cambia, y el bombo sigue el ritmo de la espiral
  bombo.ritmo(128, 8, 'x...', { v: .8 }).ritmo(136, 4, 'x.x.', { v: .8 });
  const DOBLE_2 = 'x.x.......x..... x.....x...x..5..', MEDIO_2 = 'x..x.......x..x. x....x.....xx...';
  doble(144, 7, 1, DOBLE_2);
  medio(152, 7, 1, MEDIO_2);
  doble(160, 7, 1, DOBLE_2);
  medio(168, 6, 1, MEDIO_2);
  // final: himno a medio tiempo, luego a tiempo doble, y los seis golpes del lema
  bombo.ritmo(176, 15, 'x..x......x..... x..x......x..x..', { mas: { tipo: 'dub' } });
  caja.ritmo(176, 15, '........x.......', { mas: { tipo: 'dub' } });
  palmada.ritmo(176, 15, '........x.......');
  plato.ritmo(176, 15, 'x.4.x.4.x.4.x.4.', { v: .9 });
  ride.ritmo(176, 15, 'x...');
  c.fantasma(178, 13, 4, .7);
  doble(192, 12, 1, 'x..x......x..... x..x..x...x.....');
  for (const x of [0, 1, 2, 2.75, 3.5, 4]) {
    bombo.nota(204 + x, null, .25, 1, { tipo: 'dub' });
    if (x < 4) caja.nota(204 + x, null, .25, .7, { tipo: 'dub' });
  }

  // redobles de las subidas: cada tramo, el doble de rápido
  const redoble = c.pista('redoble', 'caja', { tipo: 'redoble' }, { vol: -2 });
  for (const b of [48, 128]) redoble.redoble(b, 15, { pasos: [1, .5, .25, .125], partes: [8, 4, 2, 1], v0: .35, sube: 7 });
  for (const b of [0, 16, 32, 64, 80, 144, 152, 160, 168, 176, 184, 192, 200, 204, 208]) choque.nota(b, null, 1, b % 16 ? .7 : 1);
  // un reloj: en la entrada, en la calma y a solas en el hueco del primer drop
  c.pista('tictac', 'clave', { sube: b => (b % 2 ? -5 : 0) }, { vol: -2, pan: -.2, grupo: 'libre' })
    .ritmo(0, 16, 'x...').ritmo(96, 32, '5...').nota(63, null, .5, 1, { sube: 0 }).nota(63.5, null, .5, 1, { sube: -5 });

  // rellenos de un tiempo: los toms bajan por las notas del acorde
  for (const b of [31, 47, 79, 95, 127, 151, 159, 167, 191]) {
    const a = c.acordeEn(b), baja = [52, 51, 50, 49, 48, 47, 46, 45, 44, 43, 42, 41].filter(m => a.grados.some(g => (a.raiz + g - m) % 12 === 0));
    [[.8, 0], [.6, 0], [.9, 1], [1, 2]].forEach(([v, k], i) => {
      tom.nota(b + i / 4, baja[k], .25, v);
      if (b !== 127) rasgos.nota(b + i / 4, null, .25, v * .6);
    });
  }
  // y el último antes del final, a tresillos: contra el cuadrado, el círculo
  tom.ritmo(174, 1.5, 'x67x', { paso: 1 / 3, nota: 'D3' });

  // ===================================================================================================
  // TRANSICIONES
  // ===================================================================================================
  const suelta = (pista, lista) => lista.forEach(([b, d, v = 1]) => pista.nota(b, null, d, v));
  suelta(c.pista('impacto', 'impacto', { nota: 'C1' }), [[0, 1, .6], [64, 1], [144, 1], [176, 1], [208, 1]]);
  suelta(c.pista('espiral', 'espiral'), [[48, 15], [128, 15]]);
  suelta(c.pista('soplo', 'subida', { tono: 0 }), [[8, 8, .4], [40, 8, .5], [48, 15, .8], [120, 8, .4], [128, 15]]);
  suelta(c.pista('inverso', 'inverso'), [[12, 4, .8], [76, 4, .7], [92, 4, .6], [156, 4, .6], [172, 3.5, .8], [188, 4, .7]]);
  suelta(c.pista('bajada', 'bajada'), [[64, 8, .8], [96, 8, .6], [144, 8, .8], [176, 8, .8]]);

  // ===================================================================================================
  // ORQUESTA Y CORO
  // ===================================================================================================
  const metales = c.pista('metales', 'metales', {}, { vol: 1 }), cuerda = c.pista('cuerda', 'arcos', { atriles: 3 }, { vol: 1 });
  const trompas = c.pista('trompas', 'metales', { corte: 700 }, { vol: 2.5 });
  const hondas = c.pista('trompas hondas', 'metales', { corte: 500 }, { vol: -1 });
  const ostinato = c.pista('ostinato', 'arcos', { a: .004, d: .12, s: .2, r: .06, atriles: 2, suelto: .004 }, { vol: 2, pan: .1 });
  const coro = c.pista('coro', 'coral'), silabas = c.pista('coro golpes', 'coral', { letra: 'n', a: .02, d: .25, s: .6, r: .2 });
  const timbales = c.pista('timbales', 'timbal');
  // el principio y el final suenan en una catedral; lo demás, más cerca
  for (const p of [metales, cuerda, silabas, timbales]) p.mueve('salon', [[0, .45], [15.9, .45], [16, .15], [203.9, .15], [204, .4]]);

  // entrada: el lema, todos a una, y el coro se queda respirando
  for (const b of [0, 8]) {
    metales.frase(b, ENTRADA, { art: .8 });
    for (const p of [cuerda, silabas]) p.frase(b, VOCES.lema, { art: .8 });
    timbales.frase(b, da(LEMA, 'C2 Ab1 G2 F2 D2 G1'));
  }
  coro.frase(4, 'G3+D4+G4:4', { v: .5, mas: { camino: 'u', a: .3 } });
  coro.frase(12, 'G3+D4+G4:4', { v: .6, mas: { camino: 'ua', paso: 1, a: .3 } });
  // estrofa: las trompas a dos alturas, y una cuerda que corre y vuelve en los tiempos dobles
  ESTROFA.forEach((t, i) => {
    trompas.frase(16 + 8 * i, da(LEMA, t), { art: .85 });
    hondas.frase(16 + 8 * i, da(LEMA, t), { art: .85, sube: -12 });
  });
  const girando = [1, .55, .55, 1, .55, .55, 1, .55, .55, 1, .55, .55, 1, .55, 1, .55];
  for (const [b, n] of [[8, 7], [16, 31], [80, 15], [144, 8], [160, 8], [192, 12]])
    ostinato.arpegio(b, n, '0 2 1 2 3 2 1 2', { base: 'G3', acento: girando, d: .18, v: x => (x < 16 ? .2 + (x - 8) / 10 : 1) });
  coro.frase(32, VOCES.estrofa, { v: .5, mas: { camino: 'u', a: .3 } });
  // subidas: el coro abre la boca poco a poco, y en el segundo hueco da un grito
  for (const [b, acordes] of [[48, VOCES.subida], [128, VOCES.sombra]]) coro.frase(b, acordes, { art: 1, mas: { camino: 'ua', paso: 1.2 } });
  hondas.frase(128, SOMBRA.split('|').slice(0, 3).join('|'), { art: .85, sube: -12 });
  silabas.nota(143, ['G3', 'B3', 'D4', 'F4', 'B4'], .5, 1);
  // drops: coro seguido en los medios tiempos y picado en los dobles; los metales y la cuerda subrayan el bombo
  coro.frase(64, sinBajo(VOCES.drop), { v: .8, art: 1 }).frase(144, sinBajo(VOCES.espiral), { v: .8, art: 1 });
  for (const [b, n] of [[80, 15], [144, 8], [160, 8]]) coro.puerta(b, n, 'x64x64x64x64x6x6');
  const primeros = VOCES.drop.split('|').slice(0, 4).join('|'), segundos = VOCES.drop.split('|').slice(4).join('|');
  rasguea(metales, 64, primeros, 'x-.........x-.x. x-...x-.....x-..', { v: .8 });
  rasguea(cuerda, 64, primeros, 'x--.............', { v: .9 });
  // calma: van entrando de puntillas detrás del piano
  coro.frase(104, VOCES.calma.split('|').slice(1).join('|'), { v: .45, art: 1, mas: { camino: 'u', a: .5 } });
  cuerda.frase(112, VOCES.calma.split('|')[2], { v: .35, art: 1, mas: { a: .4 } });
  // final: el himno, con la cuerda una octava arriba y campanas; luego, el motivo de esta canción debajo del de Vértice
  metales.frase(176, VOCES.final, { v: .8 }).frase(192, DEBAJO, { art: .85, v: 1.2 });
  cuerda.frase(176, sinBajo(VOCES.final), { v: .7, sube: 12 });
  coro.frase(176, sinBajo(VOCES.final), { art: 1 }).frase(192, sinBajo(VOCES.final2), { art: 1, v: .8 });
  hondas.frase(192, DEBAJO, { art: .85, v: .75, sube: -12 });
  c.pista('campanas', 'campana', {}, { vol: -3, salon: .4 }).frase(176, 'G5:4 D5 C5 G5 | G5 D5 C5 | r:4 | C5+G5:4');
  // cierre: el lema otra vez, todos a una, y el último acorde se apaga solo
  metales.frase(204, VOCES.cierre, { art: .85 });
  for (const p of [cuerda, silabas]) p.frase(204, sinBajo(VOCES.cierre), { art: .85 });
  coro.frase(204, sinBajo(VOCES.cierre));
  timbales.frase(204, da(LEMA, 'G1 Ab1 Bb1 Bb1 B1 C2'));
  for (const p of [cuerda, metales, silabas, coro]) p.nota(208, ['C3', 'G3', 'C4', 'E4', 'G4', 'C5'], 6, 1, SE_APAGA);
  // los timbales además redoblan antes de cada entrada y marcan el principio de las secciones grandes
  for (const [b, n] of [[14, 2], [60, 3], [140, 3]]) timbales.ritmo(b, n, 'x767', { nota: 'G2', v: x => .3 + .6 * (x - b) / n });
  for (const b of [64, 80, 144, 160, 176, 180, 184, 188, 192, 196, 200]) timbales.nota(b, c.acordeEn(b).raiz + 36);

  // ===================================================================================================
  // CAJA DE MÚSICA Y PIANO
  // ===================================================================================================
  const cajita = c.pista('cajita', 'cristal', { alg: '', ops: [ // cuatro senos sueltos: la lengüeta, sus dos parciales y el roce de la púa
    { x: 1, vol: 1, d: .9, r: .6 }, { x: 6.27, vol: .16, d: .12, r: .1 }, { x: 2.01, vol: .12, d: .5, r: .3 }, { x: 17.5, vol: .06, d: .02, r: .02 }
  ] }, { vol: .5 });
  TICTAC.forEach((t, i) => cajita.frase(5 + 8 * i, da([1, 1, 1], t)));
  CONTESTA.forEach((t, i) => cajita.frase(20.5 + 8 * i, da([.75, .75, 1, 1], t)));
  cajita.frase(105, 'C6:1.5 D6 Eb6:2 Bb5', { v: .5 }).frase(112, CALMA.split('|').slice(1).join('|'), { sube: 12, v: .5 }); // dobla al piano
  // y en los drops se queda dentro de la voz: es la chispa de cada ataque
  for (const [b, t] of [[64, DROP], [144, ESPIRAL], [176, FINAL], [192, FINAL_2]]) cajita.frase(b, t, { sube: 12, v: .43, art: .4 });

  c.pista('piano', 'piano').frase(96, CALMA, { art: 1 });
  c.pista('piano izquierda', 'piano', {}, { vol: -9 })
    .frase(96, 'Eb2:1 Bb2 G3 Bb2 | Eb2 Bb2 Eb3 C3 | Ab1 Eb2 C3 Eb2 | Ab1 Eb2 Bb1 D3', { art: 1.6 })
    .frase(112, 'D2:.5 Ab2 C3 F3 Ab3 F3 C3 Ab2 | G1 D2 Bb2 D3 F3 D3 Bb2 D2', { art: 1.2 })
    .frase(120, 'C2:.5 G2 Bb2 Eb3 G3 Eb3 Bb2 G2 | F1 C2 Ab2 C3 Eb3 C3 Ab2 C2', { art: 1.2 });

  // ===================================================================================================
  // LA VOZ
  // ===================================================================================================
  // un coro enorme medio convertido en sintetizador; detrás, sierras que le dan filo y anchura, y en el centro una más íntima
  const voz = c.pista('voz', 'coral', {
    voces: 9, altas: 3, sierra: .5, consonante: 1.5, a: .006, d: .45, s: .7, r: .12, paso: .09, desafina: 13, vib: .2, suelto: .008,
    camino: b => ['oa', 'a', 'ea', 'oa', 'a'][Math.round(b * 4) % 5] // cada nota, su vocal
  }, { vol: 3, sala: .1, salon: .2, eco: .14, agacha: .45, densidad: .3, satura: .15 });
  const filo = c.pista('voz filo', 'supersierra', {
    ondas: b => [{ voces: 7, desafina: 13 }, { voces: 5, desafina: 18, octava: 1, vol: b < 176 ? .8 : .5 }], corte: 6000, envCorte: 1.4, fd: .22,
    d: .4, s: .65, porta: .02, siempre: true, mono: true, vibrato: { prof: .15, vel: 5.6, retardo: .2, entra: .2 }
  }, { vol: 0 });
  const centro = c.pista('voz centro', 'sierra', { d: .35, s: .6 }, { vol: -3 });
  const o = { art: .8, v: b => (b % 1 ? .88 : 1) };
  for (const p of [voz, filo, centro]) {
    p.frase(48, GIRO, { art: .8 }).frase(64, DROP, o).frase(128, SOMBRA, o).frase(144, ESPIRAL, o);
    p.frase(176, FINAL, o).frase(192, FINAL_2, o).frase(204, CIERRE, o).nota(208, 'E5', 6, 1, SE_APAGA);
    p.mueve('pb', [[48, 700], [63, 12000], [64, 20000], [128, 900], [143, 14000], [144, 20000]]);
  }
  // el gemelo son trompetas, a un lado
  c.pista('gemelo', 'metales', { corte: 1300 }, { vol: 0, pan: -.3 }).frase(144, GEMELO, o);
  // y unos acordes cortados que empujan en los tiempos dobles
  const acordes = c.pista('acordes', 'supersierra', { corte: 3000, d: .25, s: .6 }, { vol: 1, agacha: .7, ecual: [['pa', 260]] });
  rasguea(acordes, 80, sinBajo(segundos), 'x-.x-.x-.x-.x-x-', { art: .75 });
  rasguea(acordes, 144, sinBajo(VOCES.espiral), 'x-.x-.x-.x-.x-x-', { art: .75 });
  rasguea(acordes, 176, sinBajo(VOCES.final), 'x-.x-.x-', { art: .75 });
  rasguea(acordes, 192, sinBajo(VOCES.final2), 'x-.x-.x-', { art: .75, v: .85 });

  // ===================================================================================================
  // BAJOS: el que gruñe, para el medio tiempo; el que da vueltas, para el doble. Debajo de los dos, un seno
  // ===================================================================================================
  const grune = c.pista('bajo', 'habla', { vocales: b => ['uao', 'oie', 'aou', 'uei'][Math.floor(b / 2) % 4], ritmo: b => (b % 8 === 4 ? .5 : 1) },
    { vol: 3, ecual: [['pa', 85], ['campana', 260, -4, 1]] });
  const rueda = c.pista('bajo ancho', 'desafinado', {}, { vol: 1.5, final: [['campana', 320, -3, 1], ['pb', 9000]] });
  const sub = c.pista('sub', 'subgrave');
  const GRUNE = 'R------....R--R- R---.R--....R.RR R--R---....R--R- R---.R--..R.R5RO', GRUNE_2 = 'R-.R--.....R-.R- R---.R--...RR-R-';
  const RUEDA = 'R---------R--.R- R-----R---R-O-R- R-----R---R--.R- R--R--R---5-R-O-', RUEDA_2 = 'R-R-------R-R-R- R-----R---R-O-R-';
  for (const p of [grune, sub]) p.linea(64, 15, GRUNE).linea(152, 8, GRUNE_2).linea(168, 7.5, GRUNE_2);
  for (const p of [rueda, sub]) {
    p.linea(16, 15, RUEDA, { v: .6 }).linea(32, 15, RUEDA).linea(80, 15, RUEDA).linea(144, 8, RUEDA_2).linea(160, 8, RUEDA_2);
    p.linea(176, 15, 'R-----R-').linea(192, 12, 'R---R-R-').linea(204, 4, 'R---R---R-.R-.R-');
    p.nota(208, 'C2', 6, 1, { d: 2.2, s: 0, r: .5 });
  }
  sub.frase(96, 'Eb2:8 | Ab1:6 Bb1:2 | D2:4 G1 | C2 F1', { v: .5 });

  // ===================================================================================================
  // MEZCLA
  // ===================================================================================================
  c.agachado({ dura: .75 });
  c.hueco(63, 1, .08).hueco(143.5, .5, .08).hueco(175.5, .5, .1);
  c.mueve('vol', [
    [0, -4], [16, -4.5], [31.9, -4], [32, -3], [47.9, -3], // entrada y estrofa
    [48, -6], [63, -2.5], [64, 0], [95.9, 0], [96, -3.5], [127, -3.8], // la subida no llega arriba: eso lo hace el drop
    [128, -5], [143, -2], [144, 0], [175.9, 0], [176, -.6], [191.9, -.4], [192, 0]
  ]);
  // las subidas se quedan sin graves justo antes del golpe
  c.mueve('pa', [[60, 20], [62.9, 280], [63.9, 280], [64, 20], [140, 20], [142.9, 280], [143.9, 280], [144, 20]]);
  return c;
};
