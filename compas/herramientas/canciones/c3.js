'use strict';
// TANGENTE (c3): trance melódico. 140 por minuto, fa sostenido menor, 176 tiempos.
//
// La idea es una recta que roza un círculo. El motivo dura dos compases. En el primero la melodía da una vuelta: sale de una nota, salta una
// quinta, roza la de encima y regresa, con un ritmo que flota sobre el bombo (1,5 + 1,5 + ½ + ½ tiempos). En el segundo sale en línea recta:
// una nota por tiempo, clavada al bombo, de escalón en escalón.
//
//   «fa# DO# re do#  |  si sol# fa# mi»      la vuelta, y la recta que baja
//   «mi SI do# si    |  la fa# mi do#»       las dos, un escalón más abajo
//   «fa# DO# re do#  |  mi fa# sol# si»      otra vez la vuelta; pero ahora la recta sube...
//   «la MI fa# mi    |  re si sol# mi#»      ...hasta la vuelta más alta, y cae hasta la puerta de casa
//
// En la calma la figura baja un escalón más y se queda preguntando: «re LA si la | sol# mi# do# mi#».
// En el segundo drop las rectas se ondulan: bajan y vuelven a subir. Y al final de la frase se sale por la tangente: cuando toca caer de mi a
// re, el mi se queda quieto y es el mundo el que gira debajo. Toda la canción sube un tono y ya no vuelve. Se despide con la vuelta del revés,
// cayendo y trepando: «MI si do# re# | FA# do# mi fa# | SOL#».
//
// El bajo de la entrada no se mueve del fa#: es la recta. En los drops da vueltas: es el círculo. Y al final, mientras la melodía gira,
// los metales suben de escalón en escalón: «si do# re# | mi fa# | sol#».

const { Cancion, INSTRUMENTOS, SR, hz, dB, lim } = require('../sinte.js');

// =====================================================================================================
// UNA VOZ PROPIA: LA CUERDA DEL CLAVICORDIO
// En un clavicordio se llama «tangente» a la lámina de latón que golpea la cuerda. La cuerda es un retardo tan largo como la onda, que se
// escucha a sí mismo a través de un filtro: cada vuelta suena un poco más floja y más oscura (Karplus y Strong). Dos cuerdas casi iguales.
// dura: segundos que tarda en apagarse un la4; apaga: los que tardan sus agudos; pua: dónde se golpea (0 a 0,5); lamina: su grosor en
// muestras (fina, más brillante); brillo: cuánto hay de pellizco seco
// =====================================================================================================
const CUERDA = { dura: 3.2, apaga: .9, pua: .13, lamina: 5, brillo: .35, desafina: 3, ancho: .6, r: .6, nivel: -6 };
function cuerda(sal, i0, fr, p) {
  const total = Math.min(sal.n - i0, Math.ceil(fr.n + p.r * 1.7 * SR)), gan = dB(p.nivel) * fr.v * fr.k, suelta = Math.exp(-4.6 / (p.r * SR));
  for (const lado of [-1, 1]) {
    const f = hz(fr.notas[0].m) * 2 ** ((lado * p.desafina) / 1200), vuelta = SR / f, dura = p.dura * (440 / f) ** .6, w = (2 * Math.PI * 5000) / SR;
    const pierde = t => 10 ** ((-3 * vuelta) / (SR * t)), g = pierde(dura); // lo que queda tras una vuelta, en graves (g) y en agudos (g·h)
    const h = pierde(Math.min(p.apaga, dura * .9)) / g;
    const s = (1 - Math.sqrt(1 - 4 * Math.min(.25, (1 - h * h) / (2 - 2 * Math.cos(w))))) / 2; // filtro: mezcla con la muestra anterior
    const N = Math.floor(vuelta - s - .1), resto = vuelta - s - N, c = (1 - resto) / (1 + resto), mem = new Float32Array(N); // afina entre muestras
    const ancho = p.lamina * (1.6 - .6 * fr.v), q = p.pua * vuelta; // un golpe flojo es más blando
    const golpe = i => (i > 0 && i < 2 * ancho ? .5 - .5 * Math.cos((Math.PI * i) / ancho) : 0);
    const a = ((1 + lado * p.ancho) * Math.PI) / 4, gL = Math.cos(a) * gan, gR = Math.sin(a) * gan;
    let k = 0, x1 = 0, y1 = 0, e = 1, forma = 0;
    for (let i = 0; i < total; i++) {
      // la cuerda sale doblada en escalón por donde se golpea (redondo), más un pellizco seco (brillante)
      const t0 = golpe(i), t1 = golpe(i - q), x = mem[k], y = c * (x - y1) + x1;
      forma += ((1 - p.pua) * t0 - t1 + p.pua * golpe(i - vuelta)) / ancho;
      const v = forma + p.brillo * (t0 - t1) + g * ((1 - s) * y + s * y1);
      x1 = x;
      y1 = y;
      mem[k] = v;
      if (++k === N) k = 0;
      if (i > fr.n) e *= suelta;
      sal.L[i0 + i] += v * e * gL;
      sal.R[i0 + i] += v * e * gR;
    }
  }
}
INSTRUMENTOS.clavicordio = {
  f: cuerda, p: CUERDA, sabe: Object.keys(CUERDA),
  m: { agacha: .2, sala: .12, salon: .32, eco: .3, ecual: [['pa', 150], ['campana', 300, 2, 1.2], ['campana', 2800, -2, .8]] } // la caja de madera
};

// =====================================================================================================
// MELODÍAS (nota:duración en tiempos; la duración se hereda; r es silencio). F5 y F6 hacen de mi#
// =====================================================================================================
const VUELTA = 'F#5:1.5 C#6 D6:.5 C#6 |';
const FIGURA = VUELTA + 'B5:1 G#5 F#5 E5 |';
const MAS_ABAJO = 'E5:1.5 B5 C#6:.5 B5 | A5:1 F#5 E5 C#5 |';
const CUMBRE = 'E5:1 F#5 G#5 B5 | A5:1.5 E6 F#6:.5 E6 |'; // la recta que sube y la vuelta de arriba
const DROP = FIGURA + MAS_ABAJO + VUELTA + CUMBRE + 'D6:1 B5 G#5 F5';
const ESPIRAL = FIGURA + MAS_ABAJO + 'D5:1.5 A5 B5:.5 A5 | G#5:1 F5 C#5 F5';

// el salto de la figura, que se abre: quinta, sexta, séptima y octava. La nota de abajo no se mueve; la campana pone el final de la vuelta
const ENTRADA = 'F#4:1.5 C#5 r:1 | F#4:1.5 D5 r:1 | F#4:1.5 E5 r:1 | F#4:1.5 F#5 E5:.5 D5';
const ENTRADA_RESPONDE = 'r:3 D6:.5 C#6 | r:3 E6:.5 D6 | r:3 F#6:.5 E6';
// tres vueltas y una recta
const ESTROFA = 'C#5:1.5 B4:.5 A4:1 C#5 | A4:1.5 G#4:.5 F#4:1 A4 | G#4:1.5 F#4:.5 E4:1 G#4 | F#4 G#4 A4 B4';
// el salto sube un escalón en cada compás, con el bajo debajo: fa#, sol#, la, si, do#... y el drop cae en re
const SUBIDA = 'F#5:1.5 C#6 r:1 | G#5:1.5 D6 r:1 | A5:1.5 E6 r:1 | B5:.5 D6 F#6:1 C#6:.5 F6 G#6';
const SUBIDA_2 = 'F#5:1 C#6 G#5 D6 | A5 E6 B5 F#6 | C#6:1.5 G#6 A6:.5 G#6 | F#6:1 F6:2';
const CARRERA = 'F#5:.25 A5 C#6 F#6 A6 C#7'; // la campana, al acabar media vuelta
const RECOGIDA = 'E5:.5 F5'; // la cuerda sola, en el silencio de antes del segundo drop

const DROP_2 =
  'F#5:1 A5:.25 B5 C#6:1 E6:.5 D6 C#6 | B5:.5 G#5 F#5 E5 F#5 G#5 B5 C#6 |' +
  'E5:1 G#5:.25 A5 B5:1 E6:.5 C#6 B5 | A5:.5 F#5 E5 C#5 E5 F#5 A5 B5 |' +
  'F#5:1 A5:.25 B5 C#6:1 E6:.5 D6 C#6 | B5:.5 C#6 B5 G#5 F#5 G#5 B5 E6 |' +
  'A5:1 C#6:.25 D6 E6:1 G#6:.5 F#6 E6 | E6:1 C#6 A#5 G5';
const DROP_2_BAJA = // segunda voz, por debajo
  'D5:1 F#5:.25 G#5 A5:1 C#6:.5 B5 A5 | G#5:.5 E5 B4 B4 B4 E5 G#5 E5 |' +
  'C#5:1 E5:.25 F#5 G#5:1 C#6:.5 G#5 G#5 | F#5:.5 C#5 C#5 A4 C#5 C#5 F#5 F#5 |' +
  'D5:1 F#5:.25 G#5 A5:1 C#6:.5 B5 A5 | G#5:.5 E5 G#5 E5 B4 E5 G#5 B5 |' +
  'E5:1 A5:.25 B5 C#6:1 E6:.5 D6 C#6 | C#6:1 A#5 G5 D#5';
const FINAL = 'E6:1.5 B5 C#6:.5 D#6 | F#6:1.5 C#6 E6:.5 F#6'; // y cae en sol#
const FINAL_BAJA =
  'E5:1.5 B5 C#6:.5 B5 | A#5:1 F#5 C#5 A#4 | D#5:1.5 A#5 A#5:.5 A#5 | G#5:1 D#5 D#5 B4 |' +
  'B5:1.5 G#5 A#5:.5 B5 | C#6:1.5 A#5 C#6:.5 D#6';
const RECTA = 'B4:4 C#5 D#5:8 | E5:4 F#5'; // y llega a sol#
const SE_APAGA = { d: 3.2, s: 0, r: 1.2 }; // el último golpe no se corta: se va solo

// Acordes de los drops, de abajo arriba, uno por compás: en bloque y abiertos, para que suenen grandes y no embarren los graves
const PARED = 'D3+A3+D4+F#4+A4 E3+B3+E4+G#4+B4 C#3+G#3+B3+E4+G#4 F#3+C#4+E4+A4+C#5 |' +
  'D3+A3+D4+F#4+A4 E3+B3+E4+G#4+B4 A3+E4+A4+C#5+E5 F3+G#3+B3+D4+F4';
const PARED_2 = 'D3+A3+E4+F#4+A4 E3+B3+F#4+G#4+B4 C#3+G#3+B3+E4+G#4 F#3+C#4+E4+A4+C#5 |' + // más rica: con novenas y séptimas
  'F#3+B3+D4+F#4+A4 E3+B3+E4+G#4+B4 A3+C#4+E4+A4+B4 G3+A#3+C#4+E4+G4';
const PARED_FINAL = 'E3+B3+F#4+G#4+B4 F#3+C#4+G#4+A#4+C#5 D#3+A#3+C#4+F#4+A#4 G#3+D#4+F#4+B4+D#5 | E3+B3+C#4+G#4+B4 F#3+C#4+E4+A#4+C#5';
// 3 + 3 + 2, como la melodía, pero al doble de velocidad: el corte de los acordes, su versión ancha y el ritmo de la melodía tal cual
const CORTE = 'x.xx.xx.x.xx.xx.', ANCHO = 'x-.x-.x-x-.x-.x-', CON_LA_VOZ = 'x-----x-----x-x-', LARGO = 'x---------------';
// Cada compás, su acorde con el ritmo de su dibujo. Un compás de cada cuatro deja el último tiempo libre para el relleno
const bloques = (pista, b, texto, dibujos, v = 1) =>
  texto.split(/[\s|]+/).forEach((voces, i) => {
    const dibujo = dibujos[i % dibujos.length];
    for (const { index, 0: golpe } of dibujo.matchAll(/x-*/g))
      pista.nota(b + 4 * i + index / 4, voces.split('+'), golpe.length / 4 - .02, v);
  });
const respira = dibujo => [dibujo, dibujo, dibujo, dibujo.slice(0, 12)];

module.exports = () => {
  // el tono es el del último acorde, sol# mayor: el juego lo usa para la fanfarria de la meta, que suena encima
  const c = new Cancion({
    id: 'c3', titulo: 'Tangente', bpm: 140, tiempos: 176, cola: 8, tono: { raiz: 8, escala: [0, 2, 4, 5, 7, 9, 11] }, semilla: 5
  });
  c.seccion(0, 16, 'entrada', ['cuerda', 'campana']).seccion(16, 16, 'estrofa', 'cuerda').seccion(32, 16, 'subida', 'voz');
  c.seccion(48, 32, 'drop', 'voz').seccion(80, 24, 'calma', 'cuerda').seccion(104, 16, 'subida 2', ['voz', 'recogida']);
  c.seccion(120, 32, 'drop 2', 'voz').seccion(152, 24, 'drop final', 'voz');

  c.armonia(0, 'F#m:4 D/F#:4 E/F#:4 Bm7/F#:4 | F#m:4 D/F#:4 E/F#:4 Bm7/F#:4').armonia(32, 'F#m:4 E7/G#:4 A:4 Bm:2 C#7:2');
  c.armonia(48, 'D:4 E:4 C#m7:4 F#m7:4 | D:4 E:4 A:4 C#7b9:4').armonia(80, 'F#m:4 E/G#:4 Aadd9:4 Dmaj9:4 Bm7:4 C#7:4');
  c.armonia(104, 'F#m:2 E7/G#:2 A:2 Bm:2 C#7sus4:4 C#7:4').armonia(120, 'Dadd9:4 Eadd9:4 C#m7:4 F#m7:4 | Bm7:4 E:4 Aadd9:4 D#7b9:4');
  c.armonia(152, 'Eadd9:4 F#add9:4 D#m7:4 G#m7:4 | E6:4 F#7:4 | G#:8');

  // ===================================================================================================
  // BATERÍA
  // ===================================================================================================
  const bombo = c.pista('bombo', 'bombo', { f: 46.25 }); // afinado en fa#
  bombo.ritmo(0, 44, 'x...').ritmo(44, 3.5, 'x.', { v: .85 }).ritmo(48, 31, 'x...').ritmo(96, 8, 'x...', { v: .7 });
  bombo.ritmo(104, 12, 'x...', { v: .85 }).ritmo(116, 3, 'x.', { v: .85 }).ritmo(120, 30, 'x...').ritmo(152, 24, 'x...').nota(176);
  for (const b of [127.75, 135.5, 143.75, 159.75, 167.75, 173.5, 175.5]) bombo.nota(b, null, .25, .8);
  bombo.mueve('pb', [[0, 3000], [14, 9000], [16, 18000], [80, 18000], [96, 900], [103.9, 5000], [104, 18000]]);
  bombo.mueve('pa', [[32, 20], [44, 120], [47.9, 120], [48, 20], [104, 20], [116, 130], [119.9, 130], [120, 20]]);
  bombo.mueve('vol', [[0, -3], [15.9, -2], [16, -1], [47.9, -1], [48, 0]]);

  const palmada = c.pista('palmada', 'palmada', { color: 1450, cola: .09 }, { salon: .12 }); // palmas y caja con sala: aquí el sitio es grande
  const caja = c.pista('caja', 'caja', { f: 185, r2: .1, brillo: 4000 }, { vol: -1, salon: .1 });
  const plato = c.pista('plato', 'plato'), abierto = c.pista('abierto', 'abierto');
  palmada.ritmo(16, 15, '....x...').ritmo(32, 8, 'x...', { v: .7 }).ritmo(104, 8, 'x...', { v: .7 });
  plato.ritmo(8, 8, '4.6.').ritmo(16, 16, '5374').ritmo(96, 8, '6.4.', { v: .7 });
  abierto.ritmo(24, 7, '..x.');
  for (const [b, n] of [[48, 31], [120, 30], [152, 24]]) {
    palmada.ritmo(b, n, '....x...');
    caja.ritmo(b, n, '....x...');
    plato.ritmo(b, n, '5375');
    abierto.ritmo(b, n, '..x.');
  }
  caja.ritmo(120, 30, '.......2.2......', { v: .9 }).ritmo(152, 20, '.......2.2....2.', { v: .9 }); // golpes de paso, casi un roce
  c.pista('ride', 'ride', {}, { vol: -1, pan: .2 }).ritmo(64, 15, 'x...').ritmo(120, 30, 'x.5.').ritmo(152, 24, 'x.5.');
  c.pista('pandereta', 'pandereta', {}, { pan: -.3 }).ritmo(64, 15, '.3.x.3.5').ritmo(120, 30, '43.x43.5').ritmo(152, 24, '43.x43.5');
  c.pista('agitador', 'agitador', {}, { pan: .3 }).ritmo(4, 28, '7353').ritmo(88, 16, '7252', { v: .7 });
  const bongo = c.pista('bongo', 'bongo', {}, { vol: -1, pan: .25 }); // dos bongos, en fa# y do#, marcando el 3 + 3 + 2
  for (const [b, n] of [[16, 24], [120, 30]])
    bongo.ritmo(b, n, '...7..5....7..5.', { mas: { sube: -1 } }).ritmo(b, n, '.......4.......6', { mas: { sube: -6 } });
  c.pista('aro', 'aro', {}, { vol: -3, pan: -.15, papel: 'caja' }).ritmo(0, 16, '....x...');
  c.pista('chasquido', 'chasquido', {}, { vol: -3, pan: -.15, salon: .25, papel: 'caja' }).ritmo(80, 24, '....x...');
  const choque = c.pista('choque', 'choque').nota(0, null, 1, .4);
  for (const b of [16, 48, 64, 80, 120, 136, 152, 168, 176]) choque.nota(b);
  for (const b of [32, 56, 72, 104, 128, 144, 160, 173.5, 175]) choque.nota(b, null, 1, .5);

  const redoble = c.pista('redoble', 'caja', { tipo: 'redoble' }, { vol: -2 }), pasos = [1, .5, .25, .125];
  redoble.redoble(36, 11.5, { pasos, partes: [4, 4, 2, 1.5], v0: .3, sube: 7 });
  redoble.redoble(108, 11, { pasos, partes: [4, 4, 2, 1], v0: .3, sube: 8 });
  redoble.redoble(150, 1.5, { pasos: [.25, .125], partes: [1, .5], v0: .6, sube: 5 });

  const tom = c.pista('tom', 'tom', {}, { vol: -3.5 });
  for (const b of [15, 63, 103, 135]) // rellenos: los toms caen...
    for (const [x, n, v] of [[0, 'C#3', 1], [.25, 'C#3', .6], [.5, 'A2', .9], [.75, 'F#2', 1]]) tom.nota(b + x, n, .25, b === 103 ? v * .6 : v);
  for (const b of [31, 79, 167]) // ...o la caja corre
    for (const [x, v] of [[0, 1], [.25, .5], [.5, .7], [.625, .7], [.75, 1]]) caja.nota(b + x, null, .125, v);
  for (const b of [172, 173.5, 175.5]) caja.nota(b, null, .25, .8); // el último compás lo golpean todos con el ritmo de la melodía

  // ===================================================================================================
  // TRANSICIONES
  // ===================================================================================================
  const impacto = c.pista('impacto', 'impacto', { nota: 'F#1' });
  impacto.nota(48).nota(80, 'F#1', 1, .6).nota(120).nota(152, 'G#1').nota(176, 'G#1');
  c.pista('soplo', 'subida').nota(8, 'F#3', 8, .35, { tono: 0 }).nota(24, 'F#3', 8, .35, { tono: 0 }).nota(32, 'F#3', 15.5)
    .nota(104, 'F#3', 15).nota(148, 'G#3', 3.5, .8);
  c.pista('inverso', 'inverso').nota(12, null, 4, .8).nota(28, null, 4, .6).nota(60, null, 4, .6).nota(76, null, 4, .8).nota(132, null, 4, .6)
    .nota(164, null, 4, .6);
  // el suelo se hunde y la canción aparece un tono más arriba
  c.pista('caida', 'caida', { de: 'D#3', a: 'G#1' }, { vol: -3 }).nota(150, null, 1.9);
  c.pista('bajada', 'bajada').nota(48, null, 8, .8).nota(80, null, 8, .7).nota(120, null, 8, .8).nota(152, null, 8, .8);

  // ===================================================================================================
  // LA CUERDA: entrada, estrofa y calma
  // ===================================================================================================
  const cuerdas = c.pista('cuerda', 'clavicordio');
  // las notas de paso, más flojas: una cuerda floja también es más oscura
  const dedos = { v: b => (b % 4 === 0 || b % 4 === 1.5 ? 1 : b % 1 ? .8 : .92) };
  cuerdas.frase(0, ENTRADA, dedos).frase(16, ESTROFA, { v: b => (b % 1 ? .8 : 1) }).frase(80, ESPIRAL, dedos);
  ['G#3', 'D#4', 'G#4', 'C5', 'D#5', 'G#5', 'C6', 'G#6'].forEach((n, i) => cuerdas.nota(176 + i / 8, n, 6)); // y un rasgueo para cerrar
  cuerdas.mueve('eco', [[0, .5], [15, .5], [16, .2], [79, .2], [80, .45]]).mueve('salon', [[79, .32], [80, .5]]);
  cuerdas.mueve('vol', [[0, 0], [16, 1.5], [79, 1.5], [80, 3], [175, 3], [176, 0]]);
  const punteo = c.pista('punteo', 'punteo', { corte: 700 }, { vol: -4 });
  punteo.frase(0, ENTRADA).frase(16, ESTROFA).frase(80, ESPIRAL, { v: .6 });
  c.pista('campana', 'campana', {}, { vol: -5, pan: .25 }).frase(0, ENTRADA_RESPONDE)
    .frase(62.5, CARRERA, { v: .6 }).frase(134.5, CARRERA, { v: .6 }).frase(166.5, CARRERA, { v: .6, sube: 2 });
  c.pista('recogida', 'clavicordio', { brillo: .6 }, { vol: 2, grupo: 'libre' }).frase(119, RECOGIDA);

  // ===================================================================================================
  // ARPEGIOS: a la izquierda, grupos de tres contra el pulso de cuatro; a la derecha, su reflejo
  // ===================================================================================================
  const marea = b => (b < 48 ? 300 * 6 ** (b / 48) : 900 * 2 ** -Math.cos((b * Math.PI) / 16)); // el filtro se abre hasta el drop; luego sube y baja
  const arpegio = c.pista('arpegio', 'punteo', { corte: marea, envCorte: 2.7, a: .003, d: .25, fd: .12 },
    { vol: -5.5, pan: -.35, agacha: .6, ecual: [['pa', 200], ['pb', 8000]] });
  const tres = '0 1 2 0 1 2 0 1 2 0 1 2 3 4 3 1', acento = [1, .7, .7, 1, .7, .7, 1, .7, .7, 1, .7, .7, 1, .7, .85, .7];
  for (const [b, n, base] of [
    [8, 8, 'F#4'], [16, 16, 'F#5'], [32, 15.5, 'F#4'], [48, 15, 'F#4'], [64, 15, 'F#4'],
    [88, 31, 'F#4'], [120, 15, 'A4'], [136, 15.5, 'A4'], [152, 15, 'B4'], [168, 8, 'B4']
  ]) arpegio.arpegio(b, n, tres, { base, acento });
  arpegio.mueve('vol', [[79, 0], [80, -4], [104, -4], [112, 0]]);
  const reflejo = c.pista('reflejo', 'cristal', {}, { vol: -8, pan: .4 });
  for (const [b, n, base] of [[24, 8, 'F#5'], [64, 15, 'F#5'], [120, 31.5, 'A5'], [152, 24, 'B5']])
    reflejo.arpegio(b, n, '. . 2 . . 1 . . 2 . . 1 . 3 . 2', { base, acento: [1] });

  // ===================================================================================================
  // MELODÍA DE LAS SUBIDAS Y LOS DROPS
  // ===================================================================================================
  const voz = c.pista('voz', 'supersierra', {
    ondas: [{ voces: 7, desafina: 22 }, { voces: 5, desafina: 20, octava: 1, vol: .4 }], envCorte: 1.2, fd: .4, d: .7, s: .75, r: .18,
    porta: .03, siempre: true, corte: b => (b < 120 ? 5200 * 1.8 ** ((lim(b, 48, 80) - 48) / 32) : 9400) // se va abriendo a lo largo del primer drop
  }, { vol: 2, eco: .26, salon: .32 });
  const centro = c.pista('voz centro', 'cuadrada', { d: .5, s: .65 }, { vol: -4 });
  const puas = c.pista('voz puas', 'clavicordio', { brillo: .6, lamina: 3 }, { vol: -2 });
  const brillo = c.pista('voz brillo', 'punteo', { corte: 2200 }, { vol: -8 });
  for (const p of [voz, centro, puas, brillo]) {
    const sube = p === brillo ? 12 : 0, o = { art: .88, v: b => (b % 1 === 0 || b % 4 === 1.5 ? 1 : .9), sube };
    p.frase(32, SUBIDA, o).frase(48, DROP, o).frase(104, SUBIDA_2, o).frase(120, DROP_2, o);
    p.frase(152, FIGURA + MAS_ABAJO, { ...o, sube: sube + 2 }).frase(168, FINAL, o); // un tono más arriba
  }
  voz.nota(176, 'G#6', 6, 1, SE_APAGA).mueve('vol', [[151, 0], [152, 1]]);
  puas.nota(176, 'G#6', 6);
  voz.puerta(117, 1, 'x.', { fondo: .2 }).puerta(118, 1, 'x.', { paso: .125, fondo: .2 }); // tartamudea cada vez más deprisa
  voz.mueve('pb', [[32, 800], [47.5, 11000], [48, 20000], [103.9, 20000], [104, 1200], [119, 14000], [120, 20000]]);
  // la segunda mitad del primer drop y el final llevan además la melodía una octava más abajo
  c.pista('voz grave', 'supersierra', { corte: 4200 }, { vol: -5 }).frase(64, VUELTA + CUMBRE, { art: .88, sube: -12 })
    .frase(152, FIGURA + MAS_ABAJO, { art: .88, sube: -10 });
  c.pista('segunda', 'supersierra', { corte: 5200 }, { vol: -5 }).frase(120, DROP_2_BAJA, { art: .88 }).frase(152, FINAL_BAJA, { art: .88 })
    .nota(176, 'D#6', 6, 1, SE_APAGA);
  c.pista('metales', 'metales', {}, { vol: -4 }).frase(152, RECTA).nota(176, 'G#5', 6, 1, SE_APAGA);

  // ===================================================================================================
  // ACORDES
  // ===================================================================================================
  const acordes = c.pista('acordes', 'supersierra', {
    ondas: [{ voces: 5, desafina: 16 }, { voces: 3, desafina: 20, octava: 1, vol: .34 }], corte: 2600, d: .25, s: .5, envCorte: 1.6, fd: .16
  }, { vol: 1, densidad: .5, agacha: .8, ecual: [['pa', 130]] });
  const colchon = c.pista('colchon', 'colchon', {}, { agacha: .85 });
  for (const [b, texto, dibujos] of [
    [48, PARED, respira(CORTE)], [120, PARED_2, respira(ANCHO)], [152, PARED_FINAL, [...respira(CORTE), CORTE, CON_LA_VOZ]]
  ]) {
    bloques(acordes, b, texto, dibujos);
    bloques(colchon, b, texto, [LARGO], .65);
  }
  acordes.nota(176, ['G#3', 'D#4', 'G#4', 'C5', 'D#5'], 6, 1, SE_APAGA);
  colchon.acordes(0, 32, LARGO, { centro: 58, v: .8 }).acordes(32, 15.5, 'x-------', { centro: 61 });
  colchon.acordes(80, 24, LARGO, { centro: 58 }).acordes(104, 15, 'x-------', { centro: 61 });
  colchon.puerta(0, 32, CORTE, { fondo: .15 }).puerta(32, 15.5, CORTE);
  colchon.mueve('pb', [[0, 500], [32, 2000], [47.5, 9000], [48, 1000], [79.9, 1000], [80, 1200], [104, 1500], [119, 9000], [120, 1000]]);
  const teclas = c.pista('teclas', 'teclas', {}, { vol: -5, pan: .1 });
  teclas.acordes(80, 24, 'x--.7--.8--.7--.', { centro: 60, voces: 3 });
  c.pista('coro', 'coro', { camino: 'uo' }, { vol: -5, agacha: .6 }).frase(88, 'C#5:8 D5:4 C#5').acordes(136, 15.5, LARGO, { centro: 66, voces: 3 })
    .acordes(152, 24, LARGO, { centro: 66, voces: 3 });

  // ===================================================================================================
  // BAJO
  // ===================================================================================================
  // los graves los lleva solo el subgrave, siempre en la fundamental: dos ondas graves con la misma nota se comen la una a la otra
  const filtro = b => (b < 32 ? 180 * 2.4 ** ((b - 16) / 16) : 430 * 2 ** (-.4 * Math.cos((b * Math.PI) / 8))); // se abre; luego va y viene
  const bajo = c.pista('bajo', 'rueda', { corte: filtro }, { vol: 1, ecual: [['pa', 130], ['pa', 100], ['campana', 1400, 6, .6]] });
  const sub = c.pista('sub', 'subgrave', {}, { vol: 2 }), ultima = { d: 2.4, s: 0, r: .4 };
  for (const [b, n, vueltas] of [
    [16, 15, '.RRR'],
    [48, 31, '.RRR.RRR.RRR.RRO|.RRR.RRR.RRR.R5O|.RRR.RRR.RRR.RRO|.RRR.RRO.R5O.5RO'],
    [120, 30, '.RR5.RRO.RR5.RO5'],
    [152, 24, '.RRR.R5O.RRR.O5R']
  ]) {
    bajo.linea(b, n, vueltas, { desde: 30 });
    sub.linea(b, n, '.RRR', { desde: 30 });
  }
  bajo.nota(176, 'G#1', 6, 1, ultima);
  sub.nota(176, 'G#1', 6, 1, ultima);
  sub.linea(8, 7.5, 'R---------------', { v: .45, desde: 30 }).linea(80, 24, 'R---------------', { v: .35, desde: 30 });

  // ===================================================================================================
  // MEZCLA
  // ===================================================================================================
  c.agachado({ dura: .55 }).salon({ t60: 3.1 });
  c.hueco(47.5, .5, .1).hueco(119, 1, .1);
  c.mueve('vol', [
    [0, -6], [16, -4], [31.9, -3.5], [32, -6], [40, -5], [47.5, -.5], [48, 0], [79.9, 0],
    [80, -5.5], [96, -5.5], [104, -6], [112, -5], [119, -.5], [120, 0]
  ]);
  return c;
};
