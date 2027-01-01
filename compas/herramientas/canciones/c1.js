'use strict';
// VÉRTICE (c1): electro-house luminoso. 130 por minuto, do mayor, 144 tiempos. La canción de referencia.
//
// La idea es un ángulo que se abre. En el primer drop la melodía sube un escalón en cada compás mientras el bajo se hunde (do, sol, la, fa);
// en el segundo el bajo sube con ella (fa, sol, la, do). Antes, en la estrofa, el mismo dibujo está en la menor: al llegar el drop sale el sol.
//
// El motivo dura dos compases y siempre lleva el mismo ritmo: golpes en 0, 0,75, 1,5 (largo), 2,5 y 3, o sea, 3 + 3 + 4 + 2 + 4 semicorcheas.
// Los acordes y el bajo del drop tocan ese mismo ritmo, y por eso se queda.
//
//   «do do LA sol mi  |  re re SI la sol»        pregunta: dos golpes y un salto de sexta hacia arriba
//   «mi mi DO si la   |  la sol fa mi re»        respuesta: un escalón más y la bajada, que se queda abierta en re
//   «do do LA sol mi  |  re re SI la sol»        otra vez la pregunta
//   «mi mi DO re mi   |  re do la si re»         y ahora la respuesta se va a lo más alto
//
// En el segundo drop lleva adornos («do do LA-do-la sol mi sol») y por fin llega a casa: «sol sol MI re do». Cierra con la escala entera,
// una nota por tiempo, y un sol que cae en el do final.

const { Cancion } = require('../sinte.js');

// =====================================================================================================
// MELODÍAS (nota:duración en tiempos; la duración se hereda; r es silencio)
// =====================================================================================================
const PREGUNTA = 'C5:.75 C5 A5:1 G5:.5 E5:1 | D5:.75 D5 B5:1 A5:.5 G5:1 |';
const RESPUESTA = 'E5:.75 E5 C6:1 B5:.5 A5:1 | A5:.75 G5 F5:1 E5:.5 D5:1 |';
const RESPUESTA_ALTA = 'E5:.75 E5 C6:1 D6:.5 E6:1 | D6:.75 C6 A5:1 B5:.5 D6:1 |';

const ENTRADA = 'C5:.75 C5 A5:1 r:1.5 | D5:.75 D5 B5:1 r:1.5 | E5:.75 E5 C6:1 r:1.5 | A5:.75 G5 F5:1 E5:.5 D5 C5';
const ESTROFA = 'A4:.75 A4 E5:1 r:1.5 | A4:.75 A4 F5:1 E5:.5 C5:1 | G4:.75 G4 E5:1 r:1.5 | G4:.75 G4 D5:1 C5:.5 B4:1';
const CONTESTA = 'r:2.5 C6:.5 D6 E6 | r:4 | r:2.5 G5:.5 C6 E6 | r:4'; // las campanitas, en los huecos de la estrofa
const ESTROFA_2 = 'A4:.75 A4 E5:1 D5:.5 C5:1 | A4:.75 A4 F5:1 E5:.5 C5:1 | G4:.75 G4 E5:1 D5:.5 C5:1 | G4:.75 G4 D5:1 C5:.5 B4:1';
const ESTROFA_2_ALTA = 'C5:.75 C5 G5:1 G5:.5 E5:1 | C5:.75 C5 A5:1 G5:.5 E5:1 | C5:.75 C5 G5:1 G5:.5 E5:1 | B4:.75 B4 G5:1 E5:.5 D5:1';
const SUBIDA = 'C5:.75 C5 A5:1 r:1.5 | D5:.75 D5 B5:1 r:1.5 | B4:1 C5 D5 E5 | F5 G5 A5 B5:.5'; // y sube un peldaño por tiempo
const DROP = PREGUNTA + RESPUESTA + PREGUNTA + RESPUESTA_ALTA;
const CALMA = PREGUNTA + 'E5:.75 E5 C6:1 B5:.5 A5:1 | A5:.75 G5 F5:1 E5:.5';
const DROP_2 =
  'C5:.75 C5 A5:.5 C6:.25 A5 G5:.5 E5 G5 | D5:.75 D5 B5:.5 D6:.25 B5 A5:.5 G5 A5 | E5:.75 E5 C6:.5 E6:.25 C6 B5:.5 A5 B5 |' +
  'G5:.75 G5 E6:1 D6:.5 C6:1 | E6:.75 D6 C6:1 A5:.5 C6:1 | D6:.75 C6 B5:1 G5:.5 B5:1';
const DROP_2_BAJA = // segunda voz, por debajo
  'A4:.75 A4 E5:.5 A5:.25 E5 E5:.5 C5 E5 | B4:.75 B4 G5:.5 B5:.25 G5 E5:.5 D5 E5 | C5:.75 C5 A5:.5 C6:.25 A5 G5:.5 E5 G5 |' +
  'E5:.75 E5 C6:1 B5:.5 G5:1 | C6:.75 A5 A5:1 E5:.5 A5:1 | B5:.75 A5 G5:1 D5:.5 G5:1';
const ESCALERA = 'C5:1 D5 E5 F5 | G5 A5 B5:1.5 G5:.5';

const DROPS = [[64, 31], [112, 24]]; // dónde empieza y cuánto dura el ritmo completo

module.exports = () => {
  const c = new Cancion({
    id: 'c1', titulo: 'Vértice', bpm: 130, tiempos: 144, cola: 8, tono: { raiz: 0, escala: [0, 2, 4, 5, 7, 9, 11] }, semilla: 3
  });
  c.seccion(0, 16, 'entrada', 'punteo').seccion(16, 16, 'estrofa', ['punteo', 'cristal']).seccion(32, 16, 'estrofa 2', 'punteo');
  c.seccion(48, 16, 'subida', 'voz').seccion(64, 32, 'drop', 'voz').seccion(96, 16, 'calma', 'cristal').seccion(112, 32, 'drop 2', 'voz');

  c.armonia(0, 'C:4 G/B:4 Am:4 F:4').armonia(16, 'Am:4 F:4 C:4 G:4 | Am:4 F:4 C:4 G:4').armonia(48, 'F:4 G:4 G7:8');
  c.armonia(64, 'C:4 G:4 Am:4 F:4 | C:4 G:4 Am:4 F:2 G:2').armonia(96, 'Am7:4 Em7:4 Fmaj7:4 G7:4');
  c.armonia(112, 'Fmaj7:4 G6:4 Am7:4 Cadd9:4 | Fmaj7:4 G:4 | C:1 G/B:1 Am:1 F:1 C/E:1 F:1 G:2 | C:8');

  // ===================================================================================================
  // BATERÍA: bombo a negras de principio a fin
  // ===================================================================================================
  const bombo = c.pista('bombo', 'bombo');
  bombo.ritmo(0, 47, 'x...').ritmo(48, 12, 'x...').ritmo(60, 3, 'x.x.', { v: .8 }).ritmo(64, 32, 'x...');
  bombo.ritmo(104, 7, 'x...', { v: .7 }).ritmo(112, 31, 'x...').nota(144);
  for (const b of [91.75, 119.75, 127.75, 131.75]) bombo.nota(b, null, .25, .7); // un tropezón de vez en cuando
  // En la entrada y en la calma suena detrás de una puerta que se abre, pero nunca se cierra del todo: el clic tiene que llegar al altavoz
  // de un móvil para que se sepa a qué velocidad se salta. En la subida pierde los graves y el drop los devuelve de golpe.
  bombo.mueve('pb', [[0, 2800], [8, 4500], [16, 18000], [96, 18000], [104, 1400], [111, 6000], [112, 18000]]);
  bombo.mueve('pa', [[48, 20], [60, 130], [63.9, 130], [64, 20]]);
  bombo.mueve('vol', [[0, -3], [15.9, -2.5], [16, -1.5], [63.9, -1.5], [64, 0]]);

  const palmada = c.pista('palmada', 'palmada').ritmo(16, 32, '....x...').ritmo(48, 8, 'x...', { v: .8 });
  const caja = c.pista('caja', 'caja', {}, { vol: -1 }).ritmo(32, 16, '....x...', { v: .6 });
  const plato = c.pista('plato', 'plato').ritmo(8, 8, '..7.').ritmo(16, 32, '4.734.754.734.77');
  const abierto = c.pista('abierto', 'abierto', {}, { vol: -1 }).ritmo(24, 23, '..x.');
  for (const [b, n] of DROPS) {
    palmada.ritmo(b, n, '....x...');
    caja.ritmo(b, n, '....x...');
    plato.ritmo(b, n, '5373537353735375', { swing: .06 });
    abierto.ritmo(b, n, '..x.');
  }
  c.pista('chasquido', 'chasquido', {}, { vol: 1, pan: -.1 }).ritmo(0, 16, '....x...').ritmo(96, 11, '....x...', { v: .8 });
  c.pista('agitador', 'agitador', {}, { pan: .3 }).ritmo(4, 44, '5373', { swing: .08 }).ritmo(96, 12, '5373', { v: .8, swing: .08 });
  c.pista('pandereta', 'pandereta', {}, { pan: -.3 }).ritmo(80, 15, '.3.x.3.5').ritmo(112, 24, '.3.x.3.5');
  c.pista('ride', 'ride', {}, { vol: -1 }).ritmo(80, 15, 'x...').ritmo(112, 24, 'x.5.');
  const choque = c.pista('choque', 'choque').nota(0, null, 1, .4);
  for (const b of [16, 32, 64, 80, 112, 128, 136, 144]) choque.nota(b);
  for (const b of [72, 88, 120]) choque.nota(b, null, 1, .45);

  // redobles que se aceleran
  const redoble = c.pista('redoble', 'caja', { tipo: 'redoble' }, { vol: -2 }), pasos = [.5, .25, .125];
  redoble.redoble(56, 7.5, { pasos, partes: [4, 2, 1.5], v0: .35, sube: 7 }).redoble(107, 4, { pasos, partes: [1, 2, 1], v0: .3, sube: 7 });
  redoble.redoble(136, 7.5, { pasos, partes: [4, 2, 1.5], v0: .3, v1: .9, sube: 5 });

  // rellenos: uno corto al final de cada frase, otro largo y sin bombo antes de la subida
  const tom = c.pista('tom', 'tom', {}, { vol: -2 });
  for (const b of [15, 31, 79, 95, 127]) {
    caja.nota(b + .25, null, .25, .6).nota(b + .5, null, .25, .85);
    tom.nota(b + .5, 'D3', .25, .9).nota(b + .75, 'A2', .25, 1);
  }
  for (const [x, v, n] of [[0, 1, 'D3'], [.25, .6, 'D3'], [.5, .9, 'B2'], [.75, 1, 'G2']]) {
    tom.nota(47 + x, n, .25, v);
    caja.nota(47 + x, null, .25, v * .8);
  }
  for (const b of [71.5, 87.5, 119.5]) caja.nota(b, null, .25, .5).nota(b + .25, null, .25, .7);

  // ===================================================================================================
  // TRANSICIONES
  // ===================================================================================================
  const impacto = c.pista('impacto', 'impacto', { nota: 'C1' });
  for (const b of [64, 112, 144]) impacto.nota(b);
  const soplo = c.pista('subida', 'subida');
  soplo.nota(8, 'C4', 8, .35, { tono: 0 }).nota(40, 'C4', 7, .4, { tono: 0 }).nota(48, 'C4', 15.5).nota(104, 'C4', 7);
  c.pista('inverso', 'inverso').nota(12, null, 4, .9).nota(28, null, 4, .6).nota(76, null, 4, .6).nota(108, null, 3, .8);
  c.pista('bajada', 'bajada').nota(64, null, 8, .8).nota(96, null, 8, .6).nota(112, null, 8, .8);

  // ===================================================================================================
  // MELODÍA DE LAS ESTROFAS Y DE LA CALMA
  // ===================================================================================================
  // Un punteo con una marimba pegada, que le da madera al ataque. En la entrada, lejos y con mucho eco.
  const punteo = c.pista('punteo', 'punteo', { corte: b => b < 16 ? 500 * Math.pow(2.4, b / 16) : 1100 });
  const marimba = c.pista('marimba', 'marimba', {}, { vol: -1 });
  for (const p of [punteo, marimba]) {
    p.frase(0, ENTRADA).frase(16, ESTROFA).frase(32, ESTROFA_2);
    p.mueve('eco', [[0, .7], [13, .5], [16, .2]]);
  }
  c.pista('sierra', 'sierra', { s: .4, d: .25 }, { vol: -5 }).frase(32, ESTROFA_2, { art: .7 });
  c.pista('punteo alto', 'punteo', { corte: 1400 }, { vol: -4, pan: .25 }).frase(40, ESTROFA_2_ALTA);

  // Campanitas: contestan en la estrofa, arpegian en los drops y se quedan solas en la calma con un piano eléctrico.
  const cristal = c.pista('cristal', 'cristal', {}, { vol: -3 }).frase(16, CONTESTA, { v: .8 }).frase(96, CALMA);
  cristal.arpegio(32, 15, '0 2 1 2 3 2 1 2', { base: 'A5', v: .25 });
  cristal.arpegio(80, 15, '0 1 2 3 4 3 2 1', { base: 'C6', v: .33 }).arpegio(112, 24, '0 1 2 3 4 3 2 1', { base: 'C6', v: .33 });
  cristal.mueve('vol', [[95.9, 0], [96, 1], [111, 1], [111.1, 0]]);
  c.pista('teclas', 'teclas', {}, { vol: -3 }).frase(96, CALMA, { art: 1.1 });

  // ===================================================================================================
  // MELODÍA DE LOS DROPS: cuatro capas que tocan lo mismo
  // ===================================================================================================
  const abre = b => b < 64 || b >= 96 ? 8400 : 5600 * Math.pow(1.5, (b - 64) / 32); // en el primer drop el filtro se va abriendo
  const voz = c.pista('voz', 'supersierra', { d: .4, s: .6, envCorte: 1.4, fd: .22, corte: abre }, { vol: 2.5 }); // cuerpo y anchura
  const centro = c.pista('voz centro', 'cuadrada', { d: .35, s: .6 }, { vol: -3 }); // definición
  const brillo = c.pista('voz brillo', 'punteo', { corte: 2400 }, { vol: -7 }); // ataque, una octava arriba
  const coro = c.pista('voz coro', 'coro', { a: .03, r: .2, camino: 'oa', paso: .12 }, { vol: -5 }); // gente, solo en el segundo
  const acento = b => b % 4 === 1.5 || b % 4 === 0 ? 1 : .88;
  const seApaga = { d: 2.2, s: 0, r: .6, fd: 1.2 }; // para la última nota
  for (const p of [voz, centro, brillo, coro]) {
    const o = { art: .8, v: acento, sube: p === brillo ? 12 : 0 };
    if (p !== coro) p.frase(48, SUBIDA, o).frase(64, DROP, o);
    p.frase(112, DROP_2, o).frase(136, ESCALERA, o).nota(144, p === brillo ? 'C7' : 'C6', 3, 1, p === coro ? null : seApaga);
  }
  voz.mueve('pb', [[48, 900], [63.5, 12000], [64, 20000]]);
  brillo.mueve('vol', [[48, -12], [63, 0]]);
  coro.frase(104, 'E5:.75 E5 C6:1 B5:.5 A5:1 | A5:.75 G5 F5:1 E5:.5', { v: .6, mas: { camino: 'u' } }); // asoma ya en la calma
  c.pista('segunda', 'supersierra', { d: .4, s: .6, corte: 5200 }, { vol: -5 }).frase(112, DROP_2_BAJA, { art: .8, v: acento });
  // una vocecita que empuja hacia el compás siguiente
  const gracia = c.pista('vocecita', 'canto', {}, { vol: -5, pan: .25, eco: .35 });
  gracia.frase(80, 'r:3.25 G5:.25 C6 E6 | r:3.25 B5:.25 D6 G6', { art: .8 });
  gracia.frase(124, 'r:3.25 G5:.25 C6 D6 | r:3.25 A5:.25 C6 E6', { art: .8 });

  // ===================================================================================================
  // ACORDES
  // ===================================================================================================
  const organo = c.pista('organo', 'organo', {}, { vol: 2, ecual: [['pa', 210]] });
  organo.acordes(24, 8, '..x.', { centro: 60, v: .7, art: .6 }).acordes(32, 15, '..x.', { centro: 60, v: .9, art: .7 });
  // en el drop llevan el ritmo de la melodía; en su segunda mitad, al contratiempo
  const acordes = c.pista('acordes', 'supersierra', { corte: 3200, d: .3, s: .6, envCorte: 1.5, fd: .2 }, { vol: .5, densidad: .5 });
  acordes.acordes(64, 16, 'x-.x-.x--.x.x-..', { centro: 60 }).acordes(80, 15, '..x...x...x.x.x.', { centro: 62 });
  acordes.acordes(128, 8, 'x-.x-.x--.x.x-..', { centro: 62 }).acordes(136, 7.5, 'x-..', { centro: 62 });
  acordes.nota(144, ['C4', 'E4', 'G4', 'C5'], 3, 1, seApaga);
  // en el segundo drop, además, una pared que respira con el bombo
  const pared = c.pista('pared', 'supersierra', { corte: 4200, d: 1, s: .9, a: .02, azarFase: 1 }, { vol: -1, agacha: .88, salon: .25, densidad: .4 });
  pared.acordes(112, 24, 'x---------------', { centro: 62, art: 1 });
  const colchon = c.pista('colchon', 'colchon').acordes(0, 16, 'x---------------', { centro: 60, v: .6 });
  colchon.acordes(48, 8, 'x---------------', { centro: 62 }).nota(56, ['G3', 'D4', 'G4', 'D5'], 7.5);
  colchon.acordes(80, 15, 'x---------------', { centro: 65, v: .5 }).acordes(96, 15, 'x---------------', { centro: 58, v: .7 });
  colchon.mueve('pb', [[0, 400], [16, 1500], [48, 500], [63.5, 9000], [64, 20000]]);

  // ===================================================================================================
  // BAJO: la capa que se oye y, debajo, el subgrave con las mismas notas
  // ===================================================================================================
  const bajo = c.pista('bajo', 'electro', {}, { vol: 1 }), sub = c.pista('sub', 'subgrave');
  sub.linea(8, 7.5, 'R---------------', { v: .6 }).linea(96, 8, 'R---------------', { v: .5 });
  for (const p of [bajo, sub]) {
    p.linea(16, 16, '..R...R...R..RO.').linea(32, 15, '..RR..RR..RR.RO.');
    p.linea(64, 16, 'R-.R-.R---R-R.O.').linea(80, 15, '..RR..RR..RR.RO.');
    p.linea(112, 24, '.RRO.RRO.RRO.RRO').linea(136, 7.5, 'R-R.').nota(144, 'C2', 3, 1, { d: 2, s: 0, r: .5 });
  }

  // ===================================================================================================
  // MEZCLA: el hueco de antes de cada drop y el volumen de cada parte
  // ===================================================================================================
  c.hueco(63.5, .5, .12).hueco(111, 1, .12);
  c.mueve('vol', [
    [0, -6], [16, -5], [31.9, -4.4], [32, -3.2], [47.9, -2.8], // entrada y estrofas, escalón a escalón
    [48, -6.5], [56, -5], [63.5, -.5], [64, 0], [95.9, 0], // la subida empieza abajo; el drop, arriba del todo
    [96, -5.5], [104, -7], [111, -1.5], [112, 0]
  ]);
  return c;
};
