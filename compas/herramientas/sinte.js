#!/usr/bin/env node
'use strict';
// SINTE: el estudio de grabación de Compás. Sintetizadores, batería, efectos, mezcla y maestra, todo calculado aquí: sin muestras,
// sin dependencias y sin azar (la misma partitura da siempre el mismo archivo). Para componer basta con leer esta cabecera;
// «node sinte.js» la imprime. Se graba con graba.js y se mide con mide.js. La canción de referencia es canciones/c1.js.
// Si se escribe mal una opción, una nota o un dibujo, se para y dice qué no entiende y qué vale en ese sitio.
//
// =====================================================================================================================
// EJEMPLO COMPLETO (canciones/cN.js). Todos los momentos y duraciones van en tiempos (negras) desde el 0.
// =====================================================================================================================
//   const { Cancion } = require('../sinte.js');
//   module.exports = () => {
//     const c = new Cancion({ id: 'c9', titulo: 'Prueba', bpm: 128, tiempos: 32, tono: { raiz: 9, escala: [0, 2, 3, 5, 7, 8, 10] } });
//     c.seccion(0, 16, 'subida', 'voz').seccion(16, 16, 'drop', 'voz');          // lo último: la pista que lleva la melodía
//     c.armonia(0, 'Am:4 F:4 C:4 G:4').armonia(16, 'Am:4 F:4 C:4 G:4  Am:8');    // de aquí salen el bajo, los acordes y los arpegios
//     c.pista('bombo', 'bombo').ritmo(0, 15, 'x...').ritmo(16, 16, 'x...').nota(32);
//     c.pista('caja', 'caja').redoble(8, 7.5, { pasos: [.5, .25, .125] }).ritmo(16, 16, '....x...');
//     c.pista('plato', 'plato').ritmo(16, 16, '5.x.');
//     for (const i of ['electro', 'subgrave']) c.pista(i, i).linea(16, 16, '..RR..RO');
//     c.pista('acordes', 'supersierra', { corte: 3000 }, { vol: -3, agacha: .7 }).acordes(16, 16, 'x-.x-.x-');
//     c.pista('voz', 'supersierra').frase(0, 'A4:.75 C5 E5:1 r:1.5 | A4:.75 C5 F5:1 r:1.5 | G4:.75 C5 E5:1 r:1.5 | B4:1 D5 G5 B5:.5')
//       .frase(16, 'A5:.75 E5 C6:1 B5:.5 A5:1 | A5:.75 F5 C6:1 A5:.5 F5:1 | G5:.75 E5 C6:1 B5:.5 G5:1 | B5:.75 A5 G5:1 D5:.5 G5:1 | A5:3');
//     c.pista('subida', 'subida').nota(0, 'C4', 15.5);
//     c.pista('choque', 'choque').nota(16).nota(32); c.pista('impacto', 'impacto').nota(16).nota(32);
//     c.hueco(15.5, .5);                                                         // medio tiempo de silencio y cae el drop
//     return c;
//   };
//
// =====================================================================================================================
// LA CANCIÓN. Casi todo devuelve this, así que se puede encadenar.
// =====================================================================================================================
//   new Cancion({ id, titulo, bpm, tiempos, cola: 8, tono: { raiz, escala }, semilla: 1 })
//   .seccion(b, n, nombre, melodia)   empieza en b y dura n. melodia: la pista que se tararea, o una lista; va al json. Usa «subida»,
//                                     «drop» y «calma» en los nombres: graba.js compara sus volúmenes.
//   .armonia(b, 'Am7:4 F/A:2 G')      acorde:duración (se hereda del anterior). Clases: nada (mayor) m 5 6 m6 7 m7 maj7 mmaj7 9 m9 maj9
//                                     add9 madd9 69 m11 sus2 sus4 7sus4 9sus4 dim dim7 m7b5 aug 7b9. «/A» cambia el bajo.
//   .pista(nombre, instrumento, { sonido }, { mezcla })     crea una pista y la devuelve
//   .kit({ bombo: [{ sonido }, { mezcla }], ... })          crea de una vez bombo, caja, palmada, plato, abierto, choque y tom
//   .hueco(b, n, resto = 0)           corta todo de golpe, ecos incluidos (resto: lo que queda). Solo sigue lo del grupo 'libre'.
//   .mueve('vol' | 'pa' | 'pb', puntos)       toda la mezcla: volumen en dB, paso alto o paso bajo en Hz (ver mueve en las pistas)
//   .agachado({ dura: .62, fijo: .07 })       lo que tarda la música en volver después de cada bombo, en tiempos
//   .fantasma(b, n, paso = 1, v = 1)          agacha la música como si hubiera un bombo que no suena
//   .eco({ tiempo: .75, realim: .42, pa, pb, vol })   .sala({ t60: .7, tam, vol })   .salon({ t60: 2.6, previo, brillo, vol })
//   .grupo('bateria' | 'bajos' | 'musica' | 'efectos' | 'libre', { mezcla })          trata juntas todas las pistas de un grupo;
//                                     con otro nombre crea un grupo nuevo, y las pistas entran con { grupo: 'nombre' } en su mezcla
//   .maestra({ ecual, iguala: .6, pegamento: .5, calor: .3 })       iguala: cuánto se acerca sola al balance pedido (0 nada, 1 del todo)
//
// =====================================================================================================================
// LAS PISTAS: maneras de escribir notas. n es lo que dura el tramo; los dibujos se repiten hasta llenarlo.
// =====================================================================================================================
//   .nota(b, 'C4', d, v, { sonido })          una nota suelta; también 60, ['C4', 'E4'] o null en la batería. d en tiempos, v de 0 a 1
//   .frase(b, 'C5:.75 D5 r:.5 E4+G4:1/3:.8 >F5:1 | ...', { v, art: .95, sube, mas })
//                                             nota:duración:fuerza. La duración se hereda; r silencio; + acorde; > llega deslizándose desde
//                                             la anterior (con porta); | adorno. art: parte de la nota que suena. sube: semitonos.
//   .ritmo(b, n, 'x..5', { paso: .25, v, d, nota, swing })            x fuerte, 1-9 más flojo, . nada. swing: retraso de los pasos pares
//   .linea(b, n, 'R.r.5O--', { paso, desde: 28, art: .9, v })         bajo sobre la armonía: R fundamental (o el bajo del acorde), 3, 5, 7
//                                             y 9, O octava, Q quinta alta, S octava baja; - alarga, . calla, minúscula flojo
//   .acordes(b, n, 'x-.x-.x-', { voces: 4, centro: 62, paso, art, v })  la armonía en bloque, moviendo cada voz lo menos posible
//   .arpegio(b, n, '0 1 2 . 3', { paso, base: 60, d, v, acento })     0 es la primera nota del acorde desde base; 3 o más sigue subiendo
//   .redoble(b, n, { pasos: [1, .5, .25, .125], partes, v0: .4, v1: 1, sube: 5 })     se acelera, crece de v0 a v1 y sube «sube» semitonos;
//                                             partes: cuánto dura cada paso (si no, todos igual). Los platos crecen, pero no suben
//   .copia(de, n, a, { v, sube })             repite en a lo escrito entre de y de + n
//   .mueve('vol' | 'pan' | 'pa' | 'pb' | 'eco' | 'sala' | 'salon', [[tiempo, valor], ...])
//                                             va en línea recta de punto a punto: para un salto, dos puntos casi juntos (63.9 y 64)
//   .puerta(b, n, 'x.xx', { paso, fondo: 0 }) corta a ritmo lo que esté sonando: acordes de trance, tartamudeos
//   Tresillos: paso: 1/3, y 1/3 en las frases. mas: opciones de sonido solo para ese tramo.
//   Salvo en nota y redoble, v puede ser una función del tiempo: b => b % 4 === 1.5 ? 1 : .8. Y cualquier opción de sonido, siempre:
//   { corte: b => 800 + b * 50 } abre el filtro nota a nota.
//
// =====================================================================================================================
// INSTRUMENTOS. Con vol: 0 cada uno ya queda en su sitio junto a un bombo a 0: se mezcla en pasos de 1 a 4 dB.
// =====================================================================================================================
//   Voces       supersierra  siete sierras abiertas y otras cinco a la octava: himnos y acordes de drop
//               sierra       dos sierras y un pulso debajo, con vibrato: voz principal más íntima
//               cuadrada     ancho variable, portamento y vibrato: consola de bolsillo con clase. Dobla muy bien a la supersierra (vol -3)
//               chip         pulso seco sin filtro: 8 bits        silbido   seno con aire y deslizamiento
//               punteo       filtro que se cierra rápido          marimba   golpe de madera, corta
//               campana      FM inarmónica, larga                 cristal   FM limpia y corta: arpegios y melodía desnuda
//               teclas       piano eléctrico                      organo    tiradores, clic y altavoz que gira
//               coro         seis voces, «aaa»: camino 'oa'       canto     una voz que dice vocales: camino 'uai', con portamento
//               colchon      fondo ancho y lento                  cuerdas   más vivas, para arpegios o líneas largas
//               metales      ataque que se abre, fanfarrias       golpe     orquesta entera de un martillazo: modo 'menor' 'mayor' 'quinta' 'sus'
//               chillido     escalera al borde del pitido con el filtro moviéndose: hardstyle y dubstep
//   Bajos       subgrave     seno en el centro: el suelo de todo  electro     sierra y pulso con pegada de filtro
//               desafinado   cuatro sierras que se pelean         habla       FM que gruñe y dice vocales a ritmo
//               acido        escalera resonante, con porta        sincopado   redondo y percusivo, funk
//               rueda        semicorcheas de trance
//               electro, desafinado, acido y habla no traen graves: ponles debajo un subgrave con las mismas notas.
//   Batería     bombo        tipo 'electro' 'hondo' 'seco' 'dub' 'chip' 'hard' (distorsionado, con cola). Se afina con la nota: .nota(0, 'F1')
//               caja         tipo 'electro' 'dnb' 'dub' 'redoble' 'chip'
//               palmada plato abierto pedal ride choque · tom (con nota, de 'E2' a 'E3')
//               cencerro aro clave conga bongo chasquido pandereta agitador
//   Transición  subida       ruido y sierras que suben una octava desde la nota; tono: 0 deja solo el ruido; late: n la hace temblar
//               bajada       ruido que se cierra, para después del golpe
//               inverso      un choque al revés que acaba donde acaba la nota
//               impacto      cañonazo grave, que se afina con la nota: .nota(64, 'F1')
//               caida        grave que se desploma (de: 'C4', a: 'C1')        zap     láser corto
//
// SONIDO de las voces de sierra, pulso y filtro (supersierra, sierra, cuadrada, chip, punteo, silbido, colchon, cuerdas, metales, chillido,
// electro, desafinado, acido, sincopado, rueda):
//   a d s r            ataque, caída y suelta en segundos; s, el volumen que se mantiene (0 a 1)
//   corte reso sigue   filtro: frecuencia en Hz, resonancia (0 a .9) y cuánto acompaña a la nota (0 a 1)
//   envCorte fa fd fs fr    cuántas octavas abre el filtro cada nota, y su envolvente
//   filtro             'pb24' 'pb12' 'escalera' 'banda' 'pa12' o null
//   ondas              [{ forma: 'sierra' | 'pulso' | 'triangulo' | 'seno' | 'ruido', voces, desafina (centésimas de semitono), ancho, octava,
//                      semis, vol, pulso }]
//   lfo                [{ a: 'corte' | 'vol' | 'tono' | 'pulso', paso (tiempos por vuelta) o hz, prof, forma: 'seno' | 'triangulo' | 'sierra' |
//                      'rampa' | 'cuadrada' | 'puntas', nota: true para que empiece con cada nota }]
//   porta siempre      segundos que tarda en deslizarse; siempre: true se desliza aunque la nota no lleve «>»
//   mono               true: cada nota corta a la anterior        vibrato   { prof (semitonos), vel (Hz), retardo, entra }
//   golpeTono golpeT   pellizco de tono al empezar: semitonos y segundos       empuje    saturación antes del filtro (0 a 1)
// SONIDO de los demás:
//   campana cristal teclas marimba   ops: [{ x: múltiplo de la nota, vol, a, d, s, r }], alg: '2>1 4>3' (quién modula a quién), voces, desafina
//   coro canto         camino: vocales, paso: segundos por vocal, escala: tamaño de la garganta (.85 grande, 1.15 pequeña), brillo (dB), soplo, voces
//   habla              vocales: 'aoi', ritmo: tiempos por vuelta (0 quieta), indice: gruñido, filo: agudos, razon, sierra, cuerpo,
//                      pegado: 0 sigue el compás en vez de empezar con cada nota
//   organo             tiradores: '888400003', percusion, giro
//   bombo              nota, cuerpo, clic, empuje, salto, dur, cola, sube (semitonos)
//   caja               f, tono, ruido, cola, brillo, dur, sube            subida  de, a (Hz), semis, ruido, reso, curva
//
// MEZCLA (cuarto argumento de pista; en grupo vale lo mismo, menos agacha, los envíos y papel):
//   vol pan            dB y de -1 a 1             grupo     a cuál va          papel    'bombo' 'caja' 'plato' 'bajo': en qué lista del json sale
//   agacha             cuánto se aparta con cada bombo (0 a 1)                 noAgacha true: este bombo no aparta a nadie
//   eco sala salon     envíos (0 a 1)
//   ecual final        [['pa', 200], ['campana', 900, -3, 1], ['agudo', 8000, 2], ['pb', 9000]] al principio o al final de la cadena
//   satura curva       0 a 1, con curva 'cinta' 'tubo' 'dura' 'pliegue'        rompe    { bits: 6, cada: 4 }
//   densidad           0 a 1: tres bandas que se aplastan. Da presencia        comprime 0 a 1, o { umbral, razon, ataque, suelta }
//   engorda gira ancho coro (0 a 1), fase (0 a 1) y apertura (1 igual, 0 mono, 1.4 más abierto)
//   El orden es ecual, satura, densidad, comprime, rompe, engorda, gira, ancho, final, automatización, vol y pan, puerta, agacha.
//
// CONSEJOS
//   La maestra lleva el conjunto a -11 LUFS: el contraste se hace bajando lo que no es drop, c.mueve('vol', [[0, -6], [63.9, -3], [64, 0]]).
//   Si la melodía no se oye, antes de subirla baja el corte de los acordes (3000) o agáchalos más (.8).
//   Antes de un drop: subida, redoble, filtro que se abre (voz.mueve('pb', ...)), hueco; y en el golpe choque, impacto y bajada.
//   Mucha gente jugará con el altavoz del móvil, que no da graves: el pulso lo llevan el clic del bombo, la caja y los platos. mide.js lo
//   mide en cada sección («pulso»: ataques en los tiempos frente a los de contratiempo; por encima de 1,2 se siente bien).
//   «graba.js cN --pistas» dice quién tapa a quién en cada octava y si la melodía asoma; «--png» enseña el espectrograma.

const SR = 44100, PI2 = Math.PI * 2;
const B = 32; // bloque de control: los mandos (tono, corte...) se calculan cada 0,7 ms y se interpolan muestra a muestra

// =====================================================================================================
// 1. UTILIDADES
// =====================================================================================================
const dB = x => Math.pow(10, x / 20); // decibelios a factor
const enDB = x => 20 * Math.log10(Math.max(1e-10, x)); // factor a decibelios
const hz = m => 440 * Math.pow(2, (m - 69) / 12); // nota midi a hercios
const lim = (x, a, b) => (x < a ? a : x > b ? b : x);
const suave = u => ((u = lim(u, 0, 1)), u * u * (3 - 2 * u)); // de 0 a 1 sin esquinas

// Azar con semilla: las mismas entradas dan siempre la misma canción.
function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function revuelve(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return h >>> 0;
}

const LETRAS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(n) {
  // 'C4' es 60, 'F#3', 'Bb2'; un número pasa tal cual
  if (typeof n === 'number') return n;
  const q = /^([A-G])([#b]*)(-?\d+)$/.exec(n);
  if (!q) throw new Error(`Nota mal escrita: «${n}»`);
  let v = LETRAS[q[1]] + 12 * (Number(q[3]) + 1);
  for (const s of q[2]) v += s === '#' ? 1 : -1;
  return v;
}
const NOMBRES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nombre = m => NOMBRES[((Math.round(m) % 12) + 12) % 12] + (Math.floor(Math.round(m) / 12) - 1);

// Acordes por su nombre: 'Am7', 'F', 'G/B', 'Csus4'...
const CALIDAD = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 69: [0, 4, 7, 9, 14],
  7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], mmaj7: [0, 3, 7, 11], '7b9': [0, 4, 7, 10, 13],
  9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14],
    m11: [0, 3, 7, 10, 14, 17],
  sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], '9sus4': [0, 5, 7, 10, 14],
  dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], aug: [0, 4, 8]
};
function acorde(txt) {
  // -> { txt, raiz, bajo, grados } con raiz y bajo de 0 a 11 y grados en semitonos desde la raíz
  const q = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(txt), g = q && CALIDAD[q[2]];
  if (!g) throw new Error(`Acorde mal escrito: «${txt}»`);
  const r = midi(q[1] + '4') % 12;
  return { txt, raiz: r, bajo: q[3] ? midi(q[3] + '4') % 12 : r, grados: g };
}

// Transformada rápida de Fourier en el sitio (tamaño potencia de dos). inversa: sin dividir entre n.
const GIROS = new Map();
function fft(re, im, inversa = false) {
  const n = re.length;
  let g = GIROS.get(n);
  if (!g) {
    g = [new Float64Array(n / 2), new Float64Array(n / 2)];
    for (let i = 0; i < n / 2; i++) {
      g[0][i] = Math.cos((PI2 * i) / n);
      g[1][i] = Math.sin((PI2 * i) / n);
    }
    GIROS.set(n, g);
  }
  const [co, se] = g, sg = inversa ? 1 : -1;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  for (let l = 2; l <= n; l <<= 1) {
    const h = l >> 1, p = n / l;
    for (let i = 0; i < n; i += l)
      for (let k = 0, t = 0; k < h; k++, t += p) {
        const wr = co[t], wi = sg * se[t], a = i + k, b = a + h, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
      }
  }
}

class Estereo {
  // dos canales en los que van sumando los instrumentos
  constructor(n) {
    this.n = n;
    this.L = new Float32Array(n);
    this.R = new Float32Array(n);
  }
  limpia(a = 0, b = this.n) {
    this.L.fill(0, a, b);
    this.R.fill(0, a, b);
  }
}

// =====================================================================================================
// 2. ONDAS SIN SOLAPAMIENTO
// Cada onda está guardada en 40 tablas, cuatro por octava, con los armónicos justos para no pasar de 20 kHz.
// =====================================================================================================
const TAM = 4096, MASC = TAM - 1, N_TABLAS = 40;
const SENO = new Float32Array(TAM + 1);
for (let i = 0; i <= TAM; i++) SENO[i] = Math.sin((PI2 * i) / TAM);
function tablas(amplitud) {
  // amplitud(h): la del armónico h
  const t = [];
  for (let k = 0; k < N_TABLAS; k++) {
    const H = Math.max(1, Math.min(TAM / 2 - 1, Math.floor(20500 / (20 * Math.pow(2, k / 4))))), re = new Float64Array(TAM),
      im = new Float64Array(TAM);
    for (let h = 1; h <= H; h++) {
      const a = amplitud(h) / 2;
      im[h] = -a;
      im[TAM - h] = a;
    }
    fft(re, im, true);
    const f = new Float32Array(TAM + 1);
    f.set(re);
    f[TAM] = f[0];
    t.push(f);
  }
  return t;
}
const SIERRA = tablas(h => 2 / (Math.PI * h));
const TRIANGULO = tablas(h => (h % 2 ? ((h % 4 === 1 ? 1 : -1) * 8) / (Math.PI * Math.PI * h * h) : 0));
const queTabla = f => {
  const k = Math.floor(4 * Math.log2(f / 20));
  return k < 0 ? 0 : k >= N_TABLAS ? N_TABLAS - 1 : k;
};

// Ruido blanco guardado: seis segundos. Cada uso empieza en un punto distinto.
const NR = 1 << 18, RUIDO = new Float32Array(NR);
{
  const a = azar(20240917);
  for (let i = 0; i < NR; i++) RUIDO[i] = a() * 2 - 1;
}

// Suma n muestras de un oscilador a la frecuencia f (Hz) en dos salidas. o: { forma, fase (0..TAM), gL, gR, pulso }
function sumaOnda(o, f, n, L, R) {
  const gL = o.gL, gR = o.gR;
  let x = o.fase;
  if (o.forma === 'ruido') {
    let j = x | 0;
    for (let i = 0; i < n; i++) {
      const s = RUIDO[j & (NR - 1)], q = RUIDO[(j + 77777) & (NR - 1)];
      L[i] += s * gL;
      R[i] += q * gR;
      j++;
    }
    o.fase = j;
    return;
  }
  const inc = (f * TAM) / SR, t = o.forma === 'seno' ? SENO : (o.forma === 'triangulo' ? TRIANGULO : SIERRA)[queTabla(f)];
  if (o.forma === 'pulso') {
    // un pulso es la resta de dos sierras: así el ancho se puede mover sin solapamiento
    const w = lim(o.pulso, 0.03, 0.97) * TAM;
    for (let i = 0; i < n; i++) {
      const a = x | 0;
      let y = x + w;
      if (y >= TAM) y -= TAM;
      const b = y | 0;
      const s = (t[a] + (x - a) * (t[a + 1] - t[a]) - t[b] - (y - b) * (t[b + 1] - t[b])) * 0.8;
      L[i] += s * gL;
      R[i] += s * gR;
      x += inc;
      if (x >= TAM) x -= TAM;
    }
  } else
    for (let i = 0; i < n; i++) {
      const a = x | 0, s = t[a] + (x - a) * (t[a + 1] - t[a]);
      L[i] += s * gL;
      R[i] += s * gR;
      x += inc;
      if (x >= TAM) x -= TAM;
    }
  o.fase = x;
}

// =====================================================================================================
// 3. ENVOLVENTES, TONO Y OSCILACIONES LENTAS
// =====================================================================================================
class Envolvente {
  // ataque, caída, sostenido y suelta. Los tiempos de caída y suelta son lo que tarda en bajar 40 dB.
  constructor(a, d, s, r, puerta) {
    this.nA = Math.max(20, a * SR);
    this.s = s;
    this.cD = Math.exp(-4.6 / Math.max(8, d * SR));
    this.cR = Math.exp(-4.6 / Math.max(8, r * SR));
    this.puerta = puerta;
    this.k = 0;
    this.j = 0;
    this.v = 0;
    this.v0 = 0;
  }
  redispara() {
    this.j = 0;
    this.v0 = this.v;
  }
  avanza(n) {
    for (let i = 0; i < n; i++) this.uno();
    return this.v;
  }
  uno() {
    if (this.k++ < this.puerta) {
      const j = this.j++;
      if (j < this.nA) {
        const x = j / this.nA;
        this.v = this.v0 + (1 - this.v0) * x * (2 - x);
      } else this.v = this.s + (this.v - this.s) * this.cD;
    } else this.v *= this.cR;
    return this.v;
  }
  llena(e, n) {
    for (let i = 0; i < n; i++) e[i] = this.uno();
  }
}
function ondaLfo(forma, x) {
  // de -1 a 1; x en vueltas
  x -= Math.floor(x);
  if (forma === 'triangulo') return 1 - 4 * Math.abs(x - 0.5);
  if (forma === 'rampa') return 2 * x - 1;
  if (forma === 'sierra') return 1 - 2 * x;
  if (forma === 'cuadrada') return x < 0.5 ? 1 : -1;
  if (forma === 'puntas') return 2 * Math.pow(1 - x, 3) - 1;
  return Math.sin(PI2 * x);
}
class Tono {
  // la nota en cada bloque: portamento, vibrato y el pellizco del ataque
  constructor(fr, p) {
    this.fr = fr;
    this.p = p;
    this.k = 0;
    this.nueva = false;
    this.meta = fr.notas[0].m;
    this.m = p.porta > 0 && fr.desde !== undefined ? fr.desde : this.meta;
    this.c = p.porta > 0 ? 1 - Math.exp((-3 * B) / (SR * p.porta)) : 1;
  }
  en(i) {
    const { fr, p } = this, t = i / SR;
    this.nueva = false;
    while (this.k < fr.notas.length && i + B / 2 >= fr.notas[this.k].i) {
      this.meta = fr.notas[this.k++].m;
      if (this.k > 1) this.nueva = true;
    }
    this.m += (this.meta - this.m) * this.c;
    let m = this.m + (p.afina || 0) / 100;
    if (p.golpeTono) m += p.golpeTono * Math.exp(-t / (p.golpeT || 0.02));
    if (p.vibrato) {
      const v = p.vibrato, u = t - (v.retardo || 0);
      if (u > 0) m += v.prof * Math.min(1, u / (v.entra || 0.15)) * Math.sin(PI2 * v.vel * u);
    }
    return m;
  }
}

// =====================================================================================================
// 4. FILTROS
// =====================================================================================================
const gDe = f => Math.tan((Math.PI * lim(f, 12, 20500)) / SR); // frecuencia a coeficiente
// Filtro de estado variable (dos polos). modo: 0 paso bajo, 1 paso banda, 2 paso alto. El corte va de g0 a g1 muestra a muestra.
function svf(b, n, e, j, g0, g1, k, modo) {
  let a = e[j], c = e[j + 1], g = g0;
  const dg = (g1 - g0) / n;
  for (let i = 0; i < n; i++) {
    g += dg;
    const x = b[i], v1 = (a + g * (x - c)) / (1 + g * (g + k)), v2 = c + g * v1;
    a = 2 * v1 - a;
    c = 2 * v2 - c;
    b[i] = modo === 0 ? v2 : modo === 1 ? k * v1 : x - k * v1 - v2;
  }
  e[j] = a;
  e[j + 1] = c;
}
const sat = x => (x > 3 ? 1 : x < -3 ? -1 : (x * (27 + x * x)) / (27 + 9 * x * x)); // tangente hiperbólica barata
// La misma saturación sin solapamiento y sin subir la frecuencia: se resta la integral de la curva entre dos muestras seguidas.
const IS = x => {
  x = Math.abs(x);
  return x < 3 ? (x * x) / 18 + (4 / 3) * Math.log(27 + 9 * x * x) : x + 3.7428443;
};
function satura1(b, n, e, j, emp) {
  let x0 = e[j], F0 = e[j + 1] || IS(x0);
  const g = 1 / Math.sqrt(emp);
  for (let i = 0; i < n; i++) {
    const x = b[i] * emp, d = x - x0, F = IS(x);
    b[i] = (d > 1e-3 || d < -1e-3 ? (F - F0) / d : sat(x0 + d / 2)) * g;
    x0 = x;
    F0 = F;
  }
  e[j] = x0;
  e[j + 1] = F0;
}
// Escalera de cuatro polos con saturación dentro: la de los sintetizadores de toda la vida. Trabaja al doble de frecuencia.
function escalera(b, n, e, j, g0, g1, reso, empuje) {
  let s1 = e[j], s2 = e[j + 1], s3 = e[j + 2], s4 = e[j + 3], ant = e[j + 4], g = g0 / 2;
  const dg = (g1 - g0) / 2 / n, r = reso * 4, emp = 1 + empuje * 3, sal = (1 + r * 0.45) / Math.pow(emp, 0.6);
  for (let i = 0; i < n; i++) {
    g += dg;
    const q = 1 / (1 + g), G = g * q, G2 = G * G, D = 1 / (1 + r * G2 * G2), x = b[i] * emp;
    let y = 0;
    for (let v = 0; v < 2; v++) {
      const en = v ? x : (x + ant) * 0.5, u = sat((en - r * q * (G2 * G * s1 + G2 * s2 + G * s3 + s4)) * D);
      let d = (u - s1) * G, z = d + s1;
      s1 = z + d;
      d = (z - s2) * G;
      z = d + s2;
      s2 = z + d;
      d = (z - s3) * G;
      z = d + s3;
      s3 = z + d;
      d = (z - s4) * G;
      z = d + s4;
      s4 = z + d;
      y += z;
    }
    ant = x;
    b[i] = y * 0.5 * sal;
  }
  e[j] = s1;
  e[j + 1] = s2;
  e[j + 2] = s3;
  e[j + 3] = s4;
  e[j + 4] = ant;
}

// Ecualizador: coeficientes de las recetas de Robert Bristow-Johnson.
// tipos: 'pa' paso alto, 'pb' paso bajo, 'campana', 'grave' y 'agudo' (estanterías), 'banda', 'muesca'
function coefs(tipo, f, db = 0, q = 0.707) {
  const w = (PI2 * lim(f, 5, 21000)) / SR, c = Math.cos(w), a = Math.sin(w) / (2 * q), A = Math.pow(10, db / 40);
  let b0, b1, b2, a0, a1, a2;
  if (tipo === 'pb') {
    b1 = 1 - c;
    b0 = b2 = b1 / 2;
    a0 = 1 + a;
    a1 = -2 * c;
    a2 = 1 - a;
  } else if (tipo === 'pa') {
    b1 = -1 - c;
    b0 = b2 = -b1 / 2;
    a0 = 1 + a;
    a1 = -2 * c;
    a2 = 1 - a;
  } else if (tipo === 'banda') {
    b0 = a;
    b1 = 0;
    b2 = -a;
    a0 = 1 + a;
    a1 = -2 * c;
    a2 = 1 - a;
  } else if (tipo === 'muesca') {
    b0 = b2 = 1;
    b1 = -2 * c;
    a0 = 1 + a;
    a1 = -2 * c;
    a2 = 1 - a;
  } else if (tipo === 'campana') {
    b0 = 1 + a * A;
    b1 = -2 * c;
    b2 = 1 - a * A;
    a0 = 1 + a / A;
    a1 = -2 * c;
    a2 = 1 - a / A;
  } else {
    const s = tipo === 'grave' ? 1 : -1, r = 2 * Math.sqrt(A) * a;
    if (tipo !== 'grave' && tipo !== 'agudo') throw new Error('Filtro desconocido: ' + tipo);
    b0 = A * (A + 1 - s * (A - 1) * c + r);
    b1 = s * 2 * A * (A - 1 - s * (A + 1) * c);
    b2 = A * (A + 1 - s * (A - 1) * c - r);
    a0 = A + 1 + s * (A - 1) * c + r;
    a1 = -s * 2 * (A - 1 + s * (A + 1) * c);
    a2 = A + 1 + s * (A - 1) * c - r;
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
function biquad(x, i0, i1, c, dest = x) {
  const [b0, b1, b2, a1, a2] = c;
  let p = 0, q = 0;
  for (let i = i0; i < i1; i++) {
    const u = x[i], y = b0 * u + p;
    p = b1 * u - a1 * y + q;
    q = b2 * u - a2 * y;
    dest[i] = y;
  }
}
function ecualiza(s, i0, i1, lista) {
  for (const [tipo, f, db, q] of lista) {
    const c = coefs(tipo, f, db, q);
    biquad(s.L, i0, i1, c);
    biquad(s.R, i0, i1, c);
  }
}

// =====================================================================================================
// 5. SATURACIÓN AL DOBLE O AL CUÁDRUPLE DE FRECUENCIA
// Distorsionar crea armónicos nuevos; los que no caben se doblarían hacia abajo y sonarían sucios. Por eso se sube antes la frecuencia.
// =====================================================================================================
const MEDIA = (() => {
  // filtro de media banda: solo los coeficientes impares son distintos de cero
  const M = 12, c = new Float64Array(M),
    I0 = x => {
      let s = 1, t = 1;
      for (let k = 1; k < 25; k++) {
        t *= (x / 2 / k) ** 2;
        s += t;
      }
      return s;
    };
  let suma = 0;
  for (let j = 0; j < M; j++) {
    const k = 2 * j + 1, w = I0(8 * Math.sqrt(1 - (k / (2 * M)) ** 2)) / I0(8);
    c[j] = (Math.sin((Math.PI * k) / 2) / (Math.PI * k)) * w;
    suma += c[j];
  }
  for (let j = 0; j < M; j++) c[j] *= 0.25 / suma;
  return c;
})();
function dobla(x, n) {
  // n muestras -> 2n
  const M = MEDIA.length, y = new Float32Array(2 * n), en = i => (i < 0 || i >= n ? 0 : x[i]);
  for (let i = 0; i < n; i++) {
    let s = 0;
    if (i >= M && i < n - M) for (let j = 0; j < M; j++) s += MEDIA[j] * (x[i - j] + x[i + 1 + j]);
    else for (let j = 0; j < M; j++) s += MEDIA[j] * (en(i - j) + en(i + 1 + j));
    y[2 * i] = x[i];
    y[2 * i + 1] = 2 * s;
  }
  return y;
}
function parte(y, n, x = new Float32Array(n)) {
  // 2n muestras -> n
  const M = MEDIA.length, N = 2 * n, en = i => (i < 0 || i >= N ? 0 : y[i]);
  for (let i = 0; i < n; i++) {
    const c = 2 * i;
    let s = 0.5 * y[c];
    if (i >= M && i < n - M) for (let j = 0; j < M; j++) s += MEDIA[j] * (y[c - 2 * j - 1] + y[c + 2 * j + 1]);
    else for (let j = 0; j < M; j++) s += MEDIA[j] * (en(c - 2 * j - 1) + en(c + 2 * j + 1));
    x[i] = s;
  }
  return x;
}
const CURVAS = {
  cinta: x => Math.tanh(x),                                              // redonda, para casi todo
  tubo: x => x > 0 ? Math.tanh(x) : Math.tanh(x * .8) * 1.1,             // asimétrica: añade armónicos pares, da calor
  dura: x => x > 1 ? 1 : x < -1 ? -1 : 1.5 * x - .5 * x * x * x,         // recorta: agresiva
  pliegue: x => Math.sin(x * 1.2)                                        // se dobla sobre sí misma: metálica
};
function deforma(x, n, curva, g, veces = 2) {
  // aplica curva(g * x) con sobremuestreo
  const f = typeof curva === 'function' ? curva : CURVAS[curva];
  let a = dobla(x, n), m = 2 * n;
  if (veces === 4) {
    a = dobla(a, m);
    m *= 2;
  }
  for (let i = 0; i < m; i++) a[i] = f(a[i] * g);
  if (veces === 4) a = parte(a, (m /= 2));
  return parte(a, n);
}

// =====================================================================================================
// 6. VOCES
// Todas reciben lo mismo: la salida, la muestra en la que empiezan, la frase, sus opciones y un azar propio.
// frase: { n: muestras con la tecla pulsada, notas: [{ i, m }] (varias si van ligadas), v, b: tiempo, mt: muestras por tiempo, desde }
// =====================================================================================================
const bL = new Float32Array(B), bR = new Float32Array(B), bE = new Float32Array(B);
const abre = (pan, g) => {
  const t = ((lim(pan, -1, 1) + 1) * Math.PI) / 4;
  return [g * Math.cos(t) * Math.SQRT2, g * Math.sin(t) * Math.SQRT2];
}; // reparto entre izquierda y derecha

// --- Voz sustractiva: osciladores -> paso alto -> filtro -> volumen. De aquí salen la supersierra, los punteos y casi todos los bajos.
const SUSTRACTIVA = {
  ondas: [{ forma: 'sierra' }], ancho: .6, deriva: 2, pasaAltos: 0, filtro: 'pb24', corte: 8000, reso: .1, sigue: .3, envCorte: 0, fa: .001,
    fd: .2, fs: 0, fr: .2,
  // azarFase: 0 todas las sierras arrancan juntas (pegada), 1 cada una a su aire (colchones)
  ref: 60, redispara: true, lfo: null, empuje: 0, a: .003, d: .3, s: .8, r: .1, sensible: .5, porta: 0, azarFase: .5
};
function sustractiva(sal, i0, fr, p, az) {
  const total = Math.min(sal.n - i0, fr.n + Math.ceil(p.r * 1.7 * SR));
  if (total <= 0) return;
  const amp = new Envolvente(p.a, p.d, p.s, p.r, fr.n), fil = new Envolvente(p.fa, p.fd, p.fs, p.fr, fr.n), tono = new Tono(fr, p),
    osc = [];
  let pot = 0;
  for (const o of p.ondas) {
    const U = o.voces || 1;
    for (let u = 0; u < U; u++) {
      // las voces de fuera se reparten a los dos lados: cada oído tiene una alta y una baja
      const x = U > 1 ? (2 * u) / (U - 1) - 1 : 0, g = (o.vol ?? 1) * (U > 1 && x ? (o.lados ?? 0.8) : 1),
        [gL, gR] = abre(x * (u % 2 ? -1 : 1) * (o.ancho ?? p.ancho) + (o.pan || 0), g);
      const cents = (o.desafina || 0) * x * (0.4 + 0.6 * Math.abs(x)) + (az() * 2 - 1) * p.deriva, forma = o.forma || 'sierra';
      osc.push({
        forma,
        k: Math.pow(2, (o.octava || 0) + ((o.semis || 0) + cents / 100) / 12),
        fase: forma === 'ruido' ? Math.floor(az() * NR) : (o.fase ?? az() * p.azarFase) * TAM,
        gL,
        gR,
        pulso: o.pulso ?? 0.5,
        pulso0: o.pulso ?? 0.5
      });
      pot += g * g;
    }
  }
  const gan = (dB(p.nivel || 0) * fr.v * (fr.k || 1)) / Math.sqrt(pot), m0 = fr.notas[0].m,
    lfos = (p.lfo || []).map(l => ({ prof: 1, fase: 0, ...l, per: l.paso ? l.paso * fr.mt : SR / l.hz, ini: l.nota ? 0 : fr.b * fr.mt }));
  const acento = (fr.v - 1) * p.sensible * 2, oct0 = Math.log2(p.corte) + (p.sigue * (m0 - p.ref)) / 12 + acento, e = new Float64Array(24),
    R2 = 1 - p.reso, emp = 1 + p.empuje * 4;
  let g = -1, h = -1, va = 1;
  for (let i = 0; i < total; i += B) {
    const n = Math.min(B, total - i);
    bL.fill(0);
    bR.fill(0);
    let m = tono.en(i), oct = 0, vol = 1, dp = 0;
    if (tono.nueva && p.redispara) fil.redispara();
    for (const l of lfos) {
      const y = ondaLfo(l.forma, (l.ini + i) / l.per + l.fase) * (l.entra ? Math.min(1, i / SR / l.entra) : 1);
      if (l.a === 'corte') oct += y * l.prof;
      else if (l.a === 'vol') vol *= 1 - l.prof * (0.5 - 0.5 * y);
      else if (l.a === 'tono') m += y * l.prof;
      else if (l.a === 'pulso') dp += y * l.prof;
    }
    const f = hz(m);
    for (const o of osc) {
      o.pulso = o.pulso0 + dp;
      sumaOnda(o, f * o.k, n, bL, bR);
    }
    if (p.empuje && p.filtro !== 'escalera') {
      satura1(bL, n, e, 14, emp);
      satura1(bR, n, e, 16, emp);
    }
    if (p.pasaAltos) {
      const a = gDe(f * p.pasaAltos);
      if (h < 0) h = a;
      svf(bL, n, e, 0, h, a, 1.3, 2);
      svf(bR, n, e, 2, h, a, 1.3, 2);
      h = a;
    }
    if (p.filtro) {
      const o1 = oct0 + oct + (p.sigue * (tono.m - m0)) / 12;
      if (g < 0) g = gDe(Math.pow(2, o1 + p.envCorte * fil.v));
      const g1 = gDe(Math.pow(2, o1 + p.envCorte * fil.avanza(n)));
      if (p.filtro === 'pb24') {
        const k = Math.max(0.04, 0.765 * R2);
        svf(bL, n, e, 4, g, g1, 1.848, 0);
        svf(bL, n, e, 6, g, g1, k, 0);
        svf(bR, n, e, 8, g, g1, 1.848, 0);
        svf(bR, n, e, 10, g, g1, k, 0);
      } else if (p.filtro === 'escalera') {
        escalera(bL, n, e, 4, g, g1, p.reso, p.empuje);
        escalera(bR, n, e, 9, g, g1, p.reso, p.empuje);
      } else {
        const k = Math.max(0.04, 1.414 * R2), modo = { pb12: 0, banda: 1, pa12: 2 }[p.filtro];
        svf(bL, n, e, 4, g, g1, k, modo);
        svf(bR, n, e, 6, g, g1, k, modo);
      }
      g = g1;
    }
    amp.llena(bE, n);
    const L = sal.L, R = sal.R, dv = (vol - va) / n;
    if (!i) va = vol;
    for (let j = 0, q = i0 + i; j < n; j++, q++) {
      const a = bE[j] * gan * (va + dv * j);
      L[q] += bL[j] * a;
      R[q] += bR[j] * a;
    }
    va = vol;
  }
}

// --- Modulación de frecuencia: operadores de seno que se modulan entre sí.
// alg '2>1 4>3': el 2 mueve al 1 y el 4 al 3; suenan los que no mueven a nadie.
// op: { x: múltiplo de la nota (o hz fijo), vol: volumen si suena, índice si modula, a, d, s, r, rea: realimentación }
const FM = { ops: [{ x: 1, vol: 1, d: 1 }], alg: '', voces: 1, desafina: 0, ancho: .5, deriva: 1, sensible: .5, claridad: .5, porta: 0 };
function fm(sal, i0, fr, p, az) {
  const N = p.ops.length, mueve = p.ops.map(() => []), suena = new Set(p.ops.map((_, i) => i)),
    hay = ({ a = 0.001, d = 1, s = 0, r = 0.2 }) => ({ a, d, s, r });
  for (const par of p.alg.split(' ').filter(Boolean)) {
    const [de, a] = par.split('>').map(x => x - 1);
    mueve[a].push(de);
    suena.delete(de);
  }
  const cola = Math.max(...[...suena].map(i => (p.ops[i].r ?? 0.2) * 1.7)), total = Math.min(sal.n - i0, fr.n + Math.ceil(cola * SR)),
    gan = (dB(p.nivel || 0) * fr.v * (fr.k || 1)) / Math.sqrt(p.voces);
  if (total <= 0) return;
  for (let u = 0; u < p.voces; u++) {
    const x = p.voces > 1 ? (2 * u) / (p.voces - 1) - 1 : 0, [gL, gR] = abre(x * p.ancho, gan), tono = new Tono(fr, p), m0 = fr.notas[0].m,
      cents = p.desafina * x + (az() * 2 - 1) * p.deriva;
    const env = p.ops.map(o => {
        const e = hay(o);
        return new Envolvente(e.a, e.d, e.s, e.r, fr.n);
      }),
      ph = new Float64Array(N), inc = new Float64Array(N), s = new Float64Array(N), ant = new Float64Array(N), niv = new Float64Array(N),
      e0 = new Float64Array(N), de = new Float64Array(N);
    const K = TAM / PI2;
    p.ops.forEach((o, i) => {
      ph[i] = (o.fase ?? u * 0.04) * TAM;
      niv[i] = suena.has(i) ? o.vol : o.vol * (1 - p.sensible * (1 - fr.v)) * Math.min(1.6, Math.pow(2, (-(m0 - 66) / 12) * p.claridad));
    });
    for (let i = 0; i < total; i += B) {
      const n = Math.min(B, total - i), f = hz(tono.en(i) + cents / 100);
      for (let q = 0; q < N; q++) {
        const o = p.ops[q];
        inc[q] = ((o.hz || f * o.x) * TAM) / SR;
        const v = env[q].avanza(n) * niv[q];
        de[q] = (v - e0[q]) / n;
      }
      for (let j = 0, d = i0 + i; j < n; j++, d++) {
        let y = 0;
        for (let q = N - 1; q >= 0; q--) {
          const mv = mueve[q], rea = p.ops[q].rea;
          let w = 0;
          for (let z = 0; z < mv.length; z++) w += s[mv[z]];
          if (rea) w += rea * (s[q] + ant[q]) * 0.5;
          const t = ph[q] + w * K, a = Math.floor(t), c = a & MASC, v = SENO[c] + (t - a) * (SENO[c + 1] - SENO[c]);
          e0[q] += de[q];
          ant[q] = s[q];
          s[q] = v * e0[q];
          ph[q] += inc[q];
          if (ph[q] >= TAM) ph[q] -= TAM;
          if (suena.has(q)) y += s[q];
        }
        sal.L[d] += y * gL;
        sal.R[d] += y * gR;
      }
    }
  }
}

// --- Formantes: lo que distingue una vocal de otra son cinco picos del espectro. Sirve para el coro y para la voz que canta sílabas.
const VOCALES = { // frecuencias, ganancias en dB y anchuras
  a: [[800, 1180, 2800, 3600, 4900], [0, -4, -15, -20, -32], [90, 100, 130, 150, 200]],
  e: [[420, 1950, 2750, 3500, 4900], [0, -12, -15, -24, -36], [70, 110, 130, 160, 200]],
  i: [[310, 2250, 3000, 3700, 4900], [0, -13, -16, -24, -36], [60, 110, 140, 160, 200]],
  o: [[480, 840, 2750, 3500, 4900], [0, -7, -20, -26, -40], [75, 90, 130, 160, 200]],
  u: [[340, 700, 2650, 3500, 4900], [0, -13, -28, -34, -46], [60, 80, 140, 170, 200]]
};
function vocalEn(camino, x) {
  // mezcla de vocales a lo largo de un camino como 'uai'; x en vocales
  const k = Math.min(camino.length - 1, Math.max(0, Math.floor(x))), A = VOCALES[camino[k]],
    Z = VOCALES[camino[Math.min(camino.length - 1, k + 1)]], u = suave(x - k), r = [];
  for (let i = 0; i < 5; i++)
    r.push([A[0][i] * Math.pow(Z[0][i] / A[0][i], u), A[1][i] + (Z[1][i] - A[1][i]) * u, A[2][i] + (Z[2][i] - A[2][i]) * u]);
  return r;
}
const CANTO = { voces: 5, desafina: 9, ancho: .9, camino: 'a', paso: .1, escala: 1, brillo: 0, soplo: .05, a: .12, d: .5, s: .9, r: .35,
  vibrato: null, vib: .2, porta: 0, retraso: .02 };
function canto(sal, i0, fr, p, az) {
  const total = Math.min(sal.n - i0, fr.n + Math.ceil(p.r * 1.7 * SR));
  if (total <= 0) return;
  const amp = new Envolvente(p.a, p.d, p.s, p.r, fr.n), tono = new Tono(fr, p),
    gan = (dB(p.nivel || 0) * fr.v * (fr.k || 1)) / Math.sqrt(p.voces), e = new Float64Array(40), gs = new Float64Array(5), cants = [],
    ruido = { forma: 'ruido', fase: Math.floor(az() * NR), gL: p.soplo * 1.6, gR: p.soplo * 1.6 };
  for (let u = 0; u < p.voces; u++) {
    const x = p.voces > 1 ? (2 * u) / (p.voces - 1) - 1 : 0, [gL, gR] = abre(x * p.ancho * (u % 2 ? -1 : 1), 1);
    cants.push({
      forma: 'sierra',
      fase: az() * TAM,
      gL,
      gR,
      des: (p.desafina * x + (az() * 2 - 1) * 3) / 100,
      vv: 4.9 + az() * 1.1,
      vf: az(),
      esp: az() * p.retraso * SR
    });
  }
  const fL = new Float32Array(B), fR = new Float32Array(B), sL = new Float32Array(B), sR = new Float32Array(B);
  for (let i = 0; i < total; i += B) {
    const n = Math.min(B, total - i), t = i / SR, m = tono.en(i);
    bL.fill(0);
    bR.fill(0);
    sL.fill(0);
    sR.fill(0);
    for (const c of cants)
      if (i >= c.esp) sumaOnda(c, hz(m + c.des + p.vib * Math.min(1, t / 0.35) * Math.sin(PI2 * (c.vv * t + c.vf))), n, bL, bR);
    sumaOnda(ruido, 0, n, bL, bR);
    vocalEn(p.camino, t / p.paso).forEach(([f0, db, w], k) => {
      // cinco filtros en paralelo con el signo alternado
      const f = f0 * p.escala, g = gDe(f), a = dB(db + (k > 1 ? p.brillo : 0)) * (f0 / 800) * (k % 2 ? -1 : 1), ga = gs[k] || g;
      gs[k] = g;
      fL.set(bL);
      fR.set(bR);
      svf(fL, n, e, k * 4, ga, g, w / f0, 1);
      svf(fR, n, e, k * 4 + 2, ga, g, w / f0, 1);
      for (let j = 0; j < n; j++) {
        sL[j] += fL[j] * a;
        sR[j] += fR[j] * a;
      }
    });
    amp.llena(bE, n);
    for (let j = 0, q = i0 + i; j < n; j++, q++) {
      const a = bE[j] * gan;
      sal.L[q] += sL[j] * a;
      sal.R[q] += sR[j] * a;
    }
  }
}

// --- Bajo que gruñe y habla: FM muy cargada que pasa por formantes que cambian de vocal a ritmo, y luego distorsión.
// vocales: camino que se recorre en cada vuelta ('aou' va y vuelve); ritmo: tiempos que dura la vuelta;
// pegado: 0 sigue a la canción, 1 empieza con cada nota; filo: los dientes, lo más agudo
const HABLA = { razon: 1, indice: 5, minimo: .8, rea: .35, sierra: .5, vocales: 'aoi', ritmo: .5, onda: 'seno', pegado: 1, q: 5,
  cuerpo: .35, filo: 1, empuje: 3, a: .003, d: .3, s: .95, r: .05, porta: .03, escala: .85 };
function habla(sal, i0, fr, p, az) {
  const total = Math.min(sal.n - i0, fr.n + Math.ceil(p.r * 1.7 * SR));
  if (total <= 0) return;
  const M = Math.ceil(total / B) * B, x = new Float32Array(2 * M), tono = new Tono(fr, p), e = new Float64Array(12), fila = [0, 0, 0, 0],
    V = p.vocales.length - 1, K = TAM / PI2, vez = [];
  let f1 = 0, f2 = 0, y = 0, ya = 0, ia = -1;
  for (let i = 0; i < M; i += B) {
    // la fuente, al doble de frecuencia
    const f = hz(tono.en(i)), fase = ((p.pegado ? 0 : fr.b * fr.mt) + i) / (p.ritmo * fr.mt),
      w = p.ritmo ? 0.5 - 0.5 * ondaLfo(p.onda === 'seno' ? 'seno' : p.onda, fase + (p.onda === 'seno' ? 0.25 : 0)) : 0;
    vez.push(w);
    const ind = p.minimo + (p.indice - p.minimo) * w * (0.6 + 0.4 * fr.v), inc = (f * TAM) / SR / 2, t = SIERRA[queTabla(f)];
    if (ia < 0) ia = ind;
    const di = (ind - ia) / (2 * B);
    for (let j = 0, q = 2 * i; j < 2 * B; j++, q++) {
      ia += di;
      let a = f2 + p.rea * (y + ya) * 0.5 * K, b = Math.floor(a), c = b & MASC;
      const mo = SENO[c] + (a - b) * (SENO[c + 1] - SENO[c]);
      a = f1 + ia * mo * K;
      b = Math.floor(a);
      c = b & MASC;
      ya = y;
      y = SENO[c] + (a - b) * (SENO[c + 1] - SENO[c]);
      b = f1 | 0;
      x[q] = Math.tanh((y + p.sierra * (t[b] + (f1 - b) * (t[b + 1] - t[b]))) * 1.5);
      f1 += inc;
      if (f1 >= TAM) f1 -= TAM;
      f2 += inc * p.razon;
      if (f2 >= TAM) f2 -= TAM;
    }
  }
  const s = parte(x, M), sal2 = new Float32Array(M), amp = new Envolvente(p.a, p.d, p.s, p.r, fr.n), ult = [0, 0, 0];
  for (let i = 0, k = 0; i < M; i += B, k++) {
    // las vocales
    const form = vocalEn(p.vocales, vez[k] * V);
    for (let c = 0; c < 3; c++) {
      const g = gDe(form[c][0] * p.escala), a = [1, 1.1, 0.9][c];
      bL.set(s.subarray(i, i + B));
      svf(bL, B, e, c * 2, ult[c] || g, g, 1 / p.q, 1);
      ult[c] = g;
      for (let j = 0; j < B; j++) sal2[i + j] += bL[j] * a;
    }
    bL.set(s.subarray(i, i + B));
    svf(bL, B, e, 6, gDe(260), gDe(260), 1.4, 0);
    for (let j = 0; j < B; j++) sal2[i + j] += bL[j] * p.cuerpo;
    bL.set(s.subarray(i, i + B));
    svf(bL, B, e, 8, gDe(2400), gDe(2400), 1, 2);
    const filo = p.filo * (0.3 + 0.7 * vez[k]);
    for (let j = 0; j < B; j++) sal2[i + j] += bL[j] * filo; // los dientes: lo más agudo, tanto más cuanto más abierta la boca
  }
  const d = deforma(sal2, M, 'cinta', p.empuje), gan = dB(p.nivel || 0) * fr.v * (fr.k || 1) * 0.7;
  for (let i = 0; i < total; i++) {
    const v = d[i] * amp.uno() * gan;
    sal.L[i0 + i] += v;
    sal.R[i0 + i] += v;
  }
}

// --- Subgrave: un seno limpio en el centro. armonicos añade lo justo para que se adivine en un altavoz pequeño.
const SUBGRAVE = { armonicos: .25, a: .004, d: .5, s: .9, r: .03, porta: 0, golpeTono: 0 };
function subgrave(sal, i0, fr, p) {
  const total = Math.min(sal.n - i0, fr.n + Math.ceil(p.r * 1.7 * SR)), amp = new Envolvente(p.a, p.d, p.s, p.r, fr.n),
    tono = new Tono(fr, p), gan = dB(p.nivel || 0) * fr.v * (fr.k || 1), h = p.armonicos;
  let x = 0;
  for (let i = 0; i < total; i += B) {
    const n = Math.min(B, total - i), inc = (hz(tono.en(i)) * TAM) / SR;
    for (let j = 0, q = i0 + i; j < n; j++, q++) {
      const s = Math.sin((x * PI2) / TAM), c2 = 1 - 2 * s * s,
        s2 = 2 * s * Math.sqrt(Math.max(0, 1 - s * s)) * (x > TAM / 4 && x < TAM * 0.75 ? -1 : 1), s3 = s * (1 + 2 * c2),
        v = (s + h * (0.5 * s2 + 0.28 * s3)) * amp.uno() * gan;
      sal.L[q] += v;
      sal.R[q] += v;
      x += inc;
      if (x >= TAM) x -= TAM;
    }
  }
}

// --- Órgano de tiradores: nueve senos, el clic de la tecla, la percusión y el altavoz que gira.
const ORGANO = { tiradores: '888400003', clic: .25, percusion: .5, giro: 6.4, prof: .5, a: .002, d: 1, s: 1, r: .04, porta: 0 };
const TUBOS = [0.5, 1.5, 1, 2, 3, 4, 5, 6, 8];
function organo(sal, i0, fr, p, az) {
  const total = Math.min(sal.n - i0, fr.n + Math.ceil(p.r * 1.7 * SR)), amp = new Envolvente(p.a, p.d, p.s, p.r, fr.n),
    tono = new Tono(fr, p), gan = dB(p.nivel || 0) * fr.v * (fr.k || 1) * 0.5,
    t = TUBOS.map((x, i) => ({ x, g: Number(p.tiradores[i] || 0) / 8, f: az() * TAM })).filter(q => q.g && 1), gf = az();
  let j0 = Math.floor(az() * NR), pf = 0;
  if (total <= 0) return;
  for (let i = 0; i < total; i += B) {
    const n = Math.min(B, total - i), f = hz(tono.en(i) + 0.07 * p.prof * Math.sin(PI2 * ((p.giro * i) / SR + gf))),
      g1 = Math.sin(PI2 * ((p.giro * i) / SR + gf)), aL = gan * (1 + 0.28 * p.prof * g1), aR = gan * (1 - 0.28 * p.prof * g1);
    bL.fill(0);
    for (const q of t) {
      const inc = (f * q.x * TAM) / SR;
      if (f * q.x > 16000) continue;
      for (let j = 0; j < n; j++) {
        bL[j] += SENO[q.f & MASC] * q.g;
        q.f += inc;
        if (q.f >= TAM) q.f -= TAM;
      }
    }
    for (let j = 0, q = i0 + i; j < n; j++, q++) {
      const s = (i + j) / SR,
        y = bL[j] * 0.45 + p.percusion * SENO[pf & MASC] * Math.exp(-s / 0.09) + p.clic * RUIDO[j0++ & (NR - 1)] * Math.exp(-s / 0.0016),
        a = sat(y * 1.2) * amp.uno();
      pf += (f * 3 * TAM) / SR;
      if (pf >= TAM) pf -= TAM;
      sal.L[q] += a * aL;
      sal.R[q] += a * aR;
    }
  }
}

// --- Golpe orquestal sintético: cuerdas y metales en cinco octavas que atacan a la vez, timbal, platillo y un suspiro de tono que cae.
const GOLPE = { modo: 'menor', brillo: 1, timbal: 1, plato: .5, d: .5, r: .35 };
function golpe(sal, i0, fr, p, az) {
  const ter = { menor: 3, mayor: 4, quinta: 7, sus: 5 }[p.modo] ?? 3, m = fr.notas[0].m,
    capa = (semis, v, o) =>
      sustractiva(
        sal,
        i0,
        { ...fr, v: fr.v * v, notas: [{ i: 0, m: m + semis }] },
        { ...SUSTRACTIVA, nivel: p.nivel || 0, deriva: 5, golpeTono: 0.5, golpeT: 0.03, a: 0.004, r: p.r, d: p.d, s: 0.35, ...o },
        az
      );
  const cuerda = {
      ondas: [{ voces: 5, desafina: 16, ancho: 1 }],
      corte: 1500 * p.brillo,
      envCorte: 2.2,
      fd: 0.28,
      fs: 0.1,
      pasaAltos: 0.7,
      a: 0.006
    },
    metal = {
      ondas: [{ voces: 3, desafina: 9, ancho: 0.4 }],
      corte: 700 * p.brillo,
      envCorte: 2.8,
      fa: 0.025,
      fd: 0.22,
      fs: 0.15,
      a: 0.008,
      empuje: 0.3
    };
  for (const [s, v] of [
    [-24, 0.5],
    [-12, 0.75],
    [0, 1],
    [ter, 0.6],
    [7, 0.75],
    [12, 0.9],
    [12 + ter, 0.6],
    [19, 0.5],
    [24, 0.45]
  ])
    capa(s, v * 0.42, cuerda);
  for (const [s, v] of [
    [-12, 0.9],
    [0, 1],
    [7, 0.7],
    [12, 0.7]
  ])
    capa(s, v * 0.42, metal);
  const g = dB(p.nivel || 0) * fr.v * (fr.k || 1), n = Math.min(sal.n - i0, Math.round(0.9 * SR)), f = hz(m - 24 < 36 ? m - 12 : m - 24);
  let x = 0, j = Math.floor(az() * NR), a = 0, c = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    x += (PI2 * f * (1 + 0.6 * Math.exp(-t / 0.02))) / SR;
    const r = RUIDO[j++ & (NR - 1)], r2 = RUIDO[(j + 999) & (NR - 1)];
    a += 0.25 * (r - a);
    c += 0.25 * (r2 - c);
    const tb = p.timbal * (Math.sin(x) + 0.35 * Math.sin(x * 1.5) * Math.exp(-t / 0.08)) * Math.exp(-t / 0.2) * Math.min(1, i / 60) * 0.9,
      pl = p.plato * Math.exp(-t / 0.07) * Math.min(1, i / 30) * 0.5;
    sal.L[i0 + i] += g * (tb + (r - a) * pl);
    sal.R[i0 + i] += g * (tb + (r2 - c) * pl);
  }
}

// =====================================================================================================
// 7. BATERÍA
// Cada golpe se fabrica una vez y se guarda. Devuelven [izquierda, derecha] con el pico en 1. Los que se repiten mucho llevan
// variantes, para que una fila de platos no suene a ametralladora.
// =====================================================================================================
const ex = (t, c) => Math.exp(-t / c);
function pico1(L, R = L) {
  let m = 1e-9;
  for (let i = 0; i < L.length; i++) {
    const a = Math.abs(L[i]), b = Math.abs(R[i]);
    if (a > m) m = a;
    if (b > m) m = b;
  }
  m = 1 / m;
  for (let i = 0; i < L.length; i++) L[i] *= m;
  if (R !== L) for (let i = 0; i < R.length; i++) R[i] *= m;
  return [L, R];
}
const ruidoDe = (az, n) => {
  const x = new Float32Array(n), j = Math.floor(az() * NR);
  for (let i = 0; i < n; i++) x[i] = RUIDO[(i + j) & (NR - 1)];
  return x;
};
const pasa = (x, lista) => {
  for (const [t, f, db, q] of lista) biquad(x, 0, x.length, coefs(t, f, db, q));
  return x;
};
const remata = (x, ms = 8) => {
  const m = Math.min(x.length, Math.round((ms * SR) / 1000));
  for (let i = 0; i < m; i++) x[x.length - 1 - i] *= i / m;
  return x;
}; // que acabe en cero

// f: hercios en los que se queda; salto, t1, t2: barrido de tono; pico, tp: latigazo del ataque; cuerpo, forma: cómo se apaga.
// clic: la maza. Es lo único del bombo que se oye en el altavoz de un móvil, por eso va alto.
const BOMBOS = {
  electro: { f: 49, salto: 2.9, t1: .016, t2: .052, pico: 16, tp: .0026, cuerpo: .158, forma: 1.9, empuje: 2.1, clic: 1.2, dur: .4,
    eq: [['campana', 320, -4, 1], ['campana', 3600, 2, .8]] },
  hondo: { ajuste: -2.5, f: 45, salto: 2.2, t1: .02, t2: .08, pico: 9, tp: .003, cuerpo: .42, forma: 1.5, empuje: 1.5, clic: .12, dur: .95,
    eq: [['campana', 300, -3, 1]] },
  seco: { ajuste: .5, f: 56, salto: 3.6, t1: .012, t2: .034, pico: 18, tp: .002, cuerpo: .1, forma: 1.7, empuje: 2.6, clic: 1.2, dur: .26,
    eq: [['campana', 380, -4, 1], ['campana', 4200, 3, .8]] },
  dub: { ajuste: -2, f: 46, salto: 3.4, t1: .014, t2: .045, pico: 20, tp: .0025, cuerpo: .2, forma: 2.2, empuje: 3, clic: 1.1, dur: .48,
    eq: [['campana', 300, -4, 1], ['campana', 110, 2, 1], ['campana', 3800, 3, .8]] },
  chip: { ajuste: 2.5, f: 52, salto: 5, t1: .02, t2: .05, pico: 4, tp: .004, cuerpo: .11, forma: 1.4, empuje: 1, clic: .15, dur: .24,
    eq: [], escalon: 16 },
  hard: { ajuste: 3, f: 49, salto: 5, t1: .017, t2: .055, pico: 16, tp: .0022, cuerpo: .07, forma: 2.2, empuje: 7, clic: .35, dur: .39,
    cola: .85, eq: [] }
};
function bombo(p, az) {
  const q = { ...BOMBOS[p.tipo || 'electro'], ...p }, n = Math.round(q.dur * SR), x = new Float32Array(n),
    f = (q.nota ? hz(midi(q.nota)) : q.f) * Math.pow(2, (q.sube || 0) / 12);
  let w = 0;
  const sub = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR,
      vol =
        Math.exp(-Math.pow(t / q.cuerpo, q.forma)) +
        (q.cola ? q.cola * suave((t - 0.05) / 0.03) * (1 - suave((t - q.dur + 0.06) / 0.05)) : 0);
    w += (PI2 * f * (1 + q.salto * (0.7 * ex(t, q.t1) + 0.3 * ex(t, q.t2)) + q.pico * ex(t, q.tp))) / SR;
    x[i] = Math.sin(w) * vol * Math.min(1, i / 12);
    sub[i] = x[i];
  }
  let y;
  if (q.cola) {
    // hardstyle: dos distorsiones con un ecualizador en medio, y el seno limpio debajo para que no pierda el suelo
    y = deforma(x, n, 'tubo', q.empuje, 4);
    pasa(y, [
      ['pa', 60],
      ['campana', 155, 4, 1],
      ['campana', 420, -5, 1],
      ['campana', 1300, 13, 0.7]
    ]);
    y = deforma(y, n, 'cinta', q.empuje * 0.45, 4);
    pasa(y, [
      ['pa', 42],
      ['campana', 2600, 5, 0.6],
      ['pb', 8500],
      ['pb', 10500]
    ]);
    for (let i = 0; i < n; i++) y[i] = y[i] * 0.62 + sub[i] * 0.5;
  } else if (q.escalon) {
    y = x;
    let v = 0;
    for (let i = 0; i < n; i++) {
      if (i % 4 === 0) v = Math.round(x[i] * q.escalon) / q.escalon;
      y[i] = v;
    }
  } else y = deforma(x, n, 'tubo', q.empuje, 4);
  pico1(y);
  const r = pasa(ruidoDe(az, n), [
    ['pa', 1700],
    ['campana', 3800, 4, 0.8],
    ['pb', 11000]
  ]); // el clic de la maza: un soplo de ruido y un toque agudo
  for (let i = 0; i < Math.min(n, 1400); i++) {
    const t = i / SR;
    y[i] += q.clic * (r[i] * ex(t, 0.0036) * 0.9 + Math.sin(PI2 * 2600 * t) * ex(t, 0.0018) * 0.5) * Math.min(1, i / 6);
  }
  if (q.eq.length) pasa(y, q.eq);
  biquad(y, 0, n, coefs('pa', 24));
  remata(y, 14);
  const aj = dB(q.ajuste || 0);
  for (let i = 0; i < n; i++) y[i] *= aj;
  return [y, y]; // el cuerpo queda en 1 y el clic asoma por encima: así subirlo no hunde el golpe
}

// f y razon: los dos modos del parche; tono: su volumen; r1 y r2: caídas del ruido (golpe y bordonera); pa y brillo: su color
const CAJAS = {
  electro: { f: 186, razon: 1.76, salto: .8, ts: .01, tono: .62, t1: .045, t2: .03, ruido: 1.7, r1: .014, r2: .085, cola: .42, pa: 1000,
    brillo: 4600, clic: .5, dur: .36, empuje: 1.6 },
  dnb: { f: 208, razon: 1.84, salto: .9, ts: .008, tono: .95, t1: .042, t2: .034, ruido: 1.7, r1: .012, r2: .065, cola: .42, pa: 1500,
    brillo: 5600, clic: .7, dur: .28, empuje: 2.1 },
  dub: { f: 176, razon: 1.7, salto: 1, ts: .012, tono: 1, t1: .07, t2: .045, ruido: 1.9, r1: .018, r2: .14, cola: .46, pa: 800,
    brillo: 3800, clic: .6, dur: .55, empuje: 2.4 },
  redoble: { f: 200, razon: 1.8, salto: .6, ts: .008, tono: .5, t1: .03, t2: .022, ruido: 1.7, r1: .012, r2: .042, cola: .4, pa: 1200,
    brillo: 5200, clic: .4, dur: .16, empuje: 1.4 },
  chip: { f: 220, razon: 1.5, salto: .8, ts: .012, tono: .5, t1: .04, t2: .03, ruido: 1, r1: .02, r2: .06, cola: .5, pa: 500, brillo: 3000,
    clic: .2, dur: .2, empuje: 1, escalon: 4 }
};
function caja(p, az) {
  const q = { ...CAJAS[p.tipo || 'electro'], ...p }, n = Math.round(q.dur * SR), sube = Math.pow(2, (q.sube || 0) / 12),
    x = new Float32Array(n), c = ruidoDe(az, n), a = ruidoDe(az, n), b = ruidoDe(az, n), L = new Float32Array(n), R = new Float32Array(n);
  let w1 = 0, w2 = 0, v = 0;
  if (q.escalon)
    for (let i = 0; i < n; i++) {
      if (i % q.escalon === 0) v = c[i];
      c[i] = v;
      a[i] = b[i] = 0;
    }
  for (const r of [c, a, b])
    pasa(r, [
      ['pa', q.pa * sube],
      ['campana', q.brillo * sube, 5, 0.8],
      ['agudo', 11000, -4]
    ]);
  for (let i = 0; i < n; i++) {
    const t = i / SR, m = sube * (1 + q.salto * ex(t, q.ts));
    w1 += (PI2 * q.f * m) / SR;
    w2 += (PI2 * q.f * q.razon * m) / SR;
    x[i] = q.tono * (Math.sin(w1) * ex(t, q.t1) + 0.55 * Math.sin(w2) * ex(t, q.t2)) + q.clic * RUIDO[i + 500] * ex(t, 0.0012);
    const e = q.ruido * ((1 - q.cola) * ex(t, q.r1) + q.cola * ex(t, q.r2)) * 0.8;
    L[i] = x[i] + (c[i] * 0.85 + a[i] * 0.5) * e;
    R[i] = x[i] + (c[i] * 0.85 + b[i] * 0.5) * e;
  }
  const fin = x => remata(pasa(deforma(x, n, 'cinta', q.empuje), [['pa', q.f * 0.6]]));
  return pico1(fin(L), fin(R));
}

// Varias palmas que no caen del todo a la vez (separadas unos 10 ms) y la cola de la habitación
const PALMADA = { manos: 4, separa: .0105, color: 1250, cola: .07, dur: .4, abierta: 1 };
function palmada(p, az) {
  const q = { ...PALMADA, ...p }, n = Math.round(q.dur * SR), c = ruidoDe(az, n), T = [], color = q.color * Math.pow(2, (q.sube || 0) / 12),
    canal = () => {
      const r = ruidoDe(az, n);
      for (let i = 0; i < n; i++) r[i] = r[i] * 0.75 * q.abierta + c[i] * 0.6;
      const alto = Float32Array.from(r);
      pasa(r, [
        ['banda', color, 0, 0.9],
        ['pa', 600]
      ]);
      pasa(alto, [
        ['pa', 3200],
        ['pb', 12000]
      ]);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let e = 0;
        T.forEach((t0, k) => {
          if (t >= t0)
            e +=
              ex(t - t0, k === T.length - 1 ? 0.007 : 0.0042) * (k === T.length - 1 ? 1 : 0.75) +
              (k === T.length - 1 ? 0.42 * ex(t - t0, q.cola) : 0);
        });
        r[i] = (r[i] * 1.9 + alto[i] * 0.42) * e * Math.min(1, i / 10);
      }
      return remata(pasa(deforma(r, n, 'cinta', 1.8), [['pa', 380]]));
    };
  for (let k = 0; k < q.manos; k++) T.push(k * q.separa + (k ? (az() - 0.5) * 0.0026 : 0));
  return pico1(canal(), canal());
}

// Platos: seis cuadradas que no casan entre sí, como en las cajas de ritmos clásicas, más ruido; solo lo de arriba
const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];
const PLATOS = {
  plato: { tono: 1.7, t1: .006, t2: .024, e1: .55, pa: 7600, ruido: .8, dur: .12 },
  abierto: { tono: 1.7, t1: .02, t2: .13, e1: .35, pa: 6800, ruido: .9, dur: .5 },
  pedal: { tono: 1.5, t1: .01, t2: .04, e1: .5, pa: 6200, ruido: .6, dur: .16 }
};
function plato(p, az, tipo = 'plato') {
  const q = { ...PLATOS[tipo], ...p }, n = Math.round(q.dur * SR), x = new Float32Array(n), a = ruidoDe(az, n), b = ruidoDe(az, n);
  for (const f of METAL)
    sumaOnda({ forma: 'pulso', pulso: 0.5, fase: az() * TAM, gL: 0.5, gR: 0 }, f * q.tono * (1 + (az() - 0.5) * 0.012), n, x, x);
  pasa(x, [
    ['pa', q.pa, 0, 0.8],
    ['pa', q.pa * 0.9],
    ['campana', 10000, 3, 0.8]
  ]);
  pasa(a, [
    ['pa', q.pa * 1.1],
    ['pa', q.pa]
  ]);
  pasa(b, [
    ['pa', q.pa * 1.1],
    ['pa', q.pa]
  ]);
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR, e = (q.e1 * ex(t, q.t1) + (1 - q.e1) * ex(t, q.t2)) * Math.min(1, i / 16);
    L[i] = (x[i] + a[i] * q.ruido) * e;
    R[i] = (x[i] + b[i] * q.ruido) * e;
  }
  return pico1(remata(L), remata(R));
}
// Choque: lavado de ruido que se oscurece mientras cae, con un enjambre de parciales metálicos debajo
const CHOQUE = { dur: 2.8, cola: .75, pa: 3000, metal: .4, brillo: 1 };
function choque(p, az) {
  const q = { ...CHOQUE, ...p }, n = Math.round(q.dur * SR), m = new Float32Array(n), N = 90;
  for (let k = 0; k < N; k++) {
    const f = 1700 * Math.pow(8.5, (k + az()) / N), c = q.cola * (1.4 - (0.8 * k) / N) * (0.5 + az()), d = Math.exp(-B / SR / c);
    let v = 0.07 + (0.08 * k) / N;
    const o = { forma: 'seno', fase: az() * TAM, gL: 0, gR: 0 };
    for (let i = 0; i < n; i += B) {
      o.gL = v;
      sumaOnda(o, f, Math.min(B, n - i), m.subarray(i, i + B), bR);
      v *= d;
      if (v < 1e-4) break;
    }
  }
  const canal = s => {
    const r = ruidoDe(az, n), e = new Float64Array(4);
    pasa(r, [
      ['pa', q.pa],
      ['campana', 9000, 3, 0.7]
    ]);
    for (let i = 0; i < n; i += B) {
      const t = i / SR, g = gDe((5200 + 11500 * ex(t, q.cola * 0.7)) * q.brillo);
      svf(r.subarray(i, i + B), Math.min(B, n - i), e, 0, g, g, 1.4, 0);
    }
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      r[i] = (r[i] * 1.5 * (0.5 * ex(t, 0.05) + 0.5 * ex(t, q.cola)) + m[Math.max(0, i - s)] * q.metal * 0.35) * Math.min(1, i / 30);
    }
    return remata(r, 120);
  };
  return pico1(canal(0), canal(23));
}
const RIDE = { dur: .9, cola: .3, campana: .6 };
function ride(p, az) {
  const q = { ...RIDE, ...p }, n = Math.round(q.dur * SR), m = new Float32Array(n), x = new Float32Array(n),
    a = pasa(ruidoDe(az, n), [
      ['pa', 7000],
      ['pa', 6000]
    ]),
    b = pasa(ruidoDe(az, n), [
      ['pa', 7000],
      ['pa', 6000]
    ]),
    L = new Float32Array(n), R = new Float32Array(n);
  [3120, 3890, 4470, 5210, 6230, 7340, 8410, 9700, 11250].forEach((f, k) => {
    const c = q.cola * (1.3 - k * 0.08), g = (k < 3 ? q.campana : 0.5) * 0.3, w = az() * 6;
    for (let i = 0; i < n; i++) m[i] += Math.sin((PI2 * f * i) / SR + w) * ex(i / SR, c) * g;
  });
  for (const f of METAL)
    sumaOnda({ forma: 'pulso', pulso: 0.5, fase: az() * TAM, gL: 0.4, gR: 0 }, f * 2.63 * (1 + (az() - 0.5) * 0.01), n, x, x);
  pasa(x, [
    ['pa', 5200],
    ['pa', 4600]
  ]);
  for (let i = 0; i < n; i++) {
    const t = i / SR, e = Math.min(1, i / 10), r = 0.7 * ex(t, 0.008) + 0.3 * ex(t, q.cola * 0.7),
      w = x[i] * (0.6 * ex(t, 0.012) + 0.4 * ex(t, q.cola));
    L[i] = (m[i] * 0.22 + w + a[i] * r) * e;
    R[i] = (m[Math.max(0, i - 11)] * 0.22 + w + b[i] * r) * e;
  }
  return pico1(remata(L, 60), remata(R, 60));
}
const TOM = { nota: 'A2', salto: .9, ts: .028, cuerpo: .15, dur: .5, empuje: 1.7, pan: 0 };
function tom(p, az) {
  const q = { ...TOM, ...p }, n = Math.round(q.dur * SR), x = new Float32Array(n), f = hz(midi(q.nota) + (q.sube || 0)),
    r = pasa(ruidoDe(az, n), [
      ['pa', 500],
      ['pb', 5000]
    ]);
  let w = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    w += (PI2 * f * (1 + q.salto * ex(t, q.ts))) / SR;
    x[i] =
      (Math.sin(w) * ex(t, q.cuerpo) + 0.3 * Math.sin(w * 1.59) * ex(t, q.cuerpo * 0.35) + r[i] * 0.5 * ex(t, 0.008)) * Math.min(1, i / 16);
  }
  return pico1(remata(pasa(deforma(x, n, 'tubo', q.empuje), [['pa', 40]]), 30));
}
// Percusión menuda: unos parciales con su caída y una pizca de ruido. [hercios, volumen, caída]
const MENUDA = {
  aro: { par: [[1720, .8, .006], [480, 1, .012], [960, .4, .008]], ruido: .25, tr: .002, pa: 300, dur: .09 },
  clave: { par: [[2450, 1, .022], [4900, .15, .01]], ruido: .05, tr: .001, pa: 500, dur: .16 },
  conga: { par: [[210, 1, .09], [318, .35, .05], [520, .2, .02]], ruido: .25, tr: .004, pa: 100, dur: .4, salto: .25 },
  bongo: { par: [[390, 1, .055], [610, .35, .03], [940, .2, .015]], ruido: .25, tr: .003, pa: 200, dur: .28, salto: .2 },
  chasquido: { par: [[1900, .35, .008], [2600, .25, .012]], ruido: 1, tr: .016, pa: 1500, pb: 7000, dur: .2, dobla: .011 },
  pandereta: { par: [[6900, .3, .05], [8300, .3, .06], [9650, .3, .045], [11400, .25, .05]], ruido: .8, tr: .035, pa: 5200, dur: .3,
    entra: .004 },
  agitador: { par: [], ruido: 1, tr: .03, pa: 5200, pb: 12500, dur: .18, entra: .018 }
};
function menuda(p, az, tipo) {
  const q = { ...MENUDA[tipo], ...p }, n = Math.round(q.dur * SR), tn = Math.pow(2, (q.sube || 0) / 12),
    canal = () => {
      const x = new Float32Array(n),
        r = pasa(ruidoDe(az, n), [
          ['pa', q.pa],
          ['pb', q.pb || 14000]
        ]);
      for (const [f, g, c] of q.par) {
        let w = 0;
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          w += (PI2 * f * tn * (1 + (q.salto || 0) * ex(t, 0.015))) / SR;
          x[i] += Math.sin(w) * g * ex(t, c);
        }
      }
      const d = q.dobla ? Math.round(q.dobla * SR) : 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR, en = q.entra ? Math.min(1, t / q.entra) : Math.min(1, i / 8);
        x[i] =
          x[i] * Math.min(1, i / 8) +
          r[i] * q.ruido * en * (ex(Math.max(0, t - (q.entra || 0)), q.tr) + (d && i >= d ? 1.3 * ex(t - q.dobla, q.tr) : 0));
      }
      return remata(x);
    };
  return pico1(canal(), canal());
}
const CENCERRO = { tono: 1, dur: .42, cola: .11 };
function cencerro(p, az) {
  // dos cuadradas a la quinta torcida y un paso banda
  const q = { ...CENCERRO, ...p }, n = Math.round(q.dur * SR), x = new Float32Array(n), tono = q.tono * Math.pow(2, (q.sube || 0) / 12);
  for (const f of [562, 845]) sumaOnda({ forma: 'pulso', pulso: 0.5, fase: 0, gL: 0.6, gR: 0 }, f * tono, n, x, x);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    x[i] *= (0.55 * ex(t, 0.012) + 0.45 * ex(t, q.cola)) * Math.min(1, i / 12);
  }
  const y = Float32Array.from(x);
  pasa(y, [['banda', 2200 * tono, 0, 1.1]]);
  pasa(x, [['banda', 900 * tono, 0, 1.2]]);
  for (let i = 0; i < n; i++) x[i] += y[i] * 0.9;
  return pico1(remata(deforma(x, n, 'cinta', 1.6), 20));
}

// =====================================================================================================
// 8. TRANSICIONES: subidas, bajadas, impactos
// =====================================================================================================
const SUBIDA = { de: 350, a: 9500, reso: .45, tono: .5, nota: null, semis: 12, late: 0, ruido: 1, curva: 1.6, ancho: 1 };
function subida(sal, i0, fr, p, az) {
  // ruido que se abre y sierras que suben; al final corta en seco para dejar el hueco
  const n = Math.min(fr.n, sal.n - i0), g0 = dB(p.nivel || 0) * fr.v * (fr.k || 1), e = new Float64Array(8), jL = Math.floor(az() * NR),
    jR = Math.floor(az() * NR),
    osc = [-1, -0.5, 0, 0.5, 1].map(x => {
      const [gL, gR] = abre(x * p.ancho, 0.4);
      return { forma: 'sierra', fase: az() * TAM, gL, gR, k: Math.pow(2, (x * 14) / 1200) };
    }),
    tL = new Float32Array(B), tR = new Float32Array(B), m0 = p.nota === null ? fr.notas[0].m : midi(p.nota);
  let g = 0, h = 0;
  for (let i = 0; i < n; i += B) {
    const m = Math.min(B, n - i), x = i / n, c = p.de * Math.pow(p.a / p.de, Math.pow(x, 1.1)), g1 = gDe(c), h1 = gDe(c * 0.9),
      late = p.late ? 1 - 0.6 * (0.5 - 0.5 * ondaLfo('cuadrada', x * x * p.late)) : 1, vol = Math.pow(x, p.curva) * g0 * late;
    if (!i) {
      g = g1;
      h = h1;
    }
    for (let j = 0; j < m; j++) {
      bL[j] = RUIDO[(i + j + jL) & (NR - 1)] * p.ruido;
      bR[j] = RUIDO[(i + j + jR) & (NR - 1)] * p.ruido;
    }
    svf(bL, m, e, 0, g, g1, 1.2 - p.reso, 1);
    svf(bR, m, e, 2, g, g1, 1.2 - p.reso, 1);
    g = g1;
    tL.fill(0);
    tR.fill(0);
    if (p.tono) for (const o of osc) sumaOnda(o, hz(m0 + p.semis * x) * o.k, m, tL, tR);
    svf(tL, m, e, 4, h, h1, 1.2, 0);
    svf(tR, m, e, 6, h, h1, 1.2, 0);
    h = h1;
    for (let j = 0, q = i0 + i; j < m; j++, q++) {
      const fin = Math.min(1, (n - i - j) / 260);
      sal.L[q] += (bL[j] * 1.6 + tL[j] * p.tono) * vol * fin;
      sal.R[q] += (bR[j] * 1.6 + tR[j] * p.tono) * vol * fin;
    }
  }
}
const BAJADA = { de: 11000, a: 180, reso: .35, curva: 1.5 };
function bajada(sal, i0, fr, p, az) {
  // ruido que se cierra y se aleja después del golpe
  const n = Math.min(fr.n, sal.n - i0), g0 = dB(p.nivel || 0) * fr.v * (fr.k || 1), e = new Float64Array(4), jL = Math.floor(az() * NR),
    jR = Math.floor(az() * NR);
  let g = gDe(p.de);
  for (let i = 0; i < n; i += B) {
    const m = Math.min(B, n - i), x = i / n, g1 = gDe(p.de * Math.pow(p.a / p.de, Math.pow(x, 0.7))), v = Math.pow(1 - x, p.curva) * g0;
    for (let j = 0; j < m; j++) {
      bL[j] = RUIDO[(i + j + jL) & (NR - 1)];
      bR[j] = RUIDO[(i + j + jR) & (NR - 1)];
    }
    svf(bL, m, e, 0, g, g1, 1.2 - p.reso, 0);
    svf(bR, m, e, 2, g, g1, 1.2 - p.reso, 0);
    g = g1;
    for (let j = 0, q = i0 + i; j < m; j++, q++) {
      const en = Math.min(1, (i + j) / 60);
      sal.L[q] += bL[j] * v * en;
      sal.R[q] += bR[j] * v * en;
    }
  }
}
const IMPACTO = { f: 36, salto: 2.6, cuerpo: .5, ruido: .6, oscuro: 1800, empuje: 1.8, dur: 2.2 };
function impacto(p, az) {
  // el cañonazo del drop: un seno que se hunde, ruido oscuro y distorsión
  const q = { ...IMPACTO, ...p }, n = Math.round(q.dur * SR), x = new Float32Array(n), f = q.nota ? hz(midi(q.nota)) : q.f;
  let w = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    w += (PI2 * f * (1 + q.salto * ex(t, 0.07) + 4 * ex(t, 0.008))) / SR;
    x[i] = Math.sin(w) * ex(t, q.cuerpo) * Math.min(1, i / 20);
  }
  const y = deforma(x, n, 'tubo', q.empuje),
    canal = () => {
      const r = ruidoDe(az, n), e = new Float64Array(4);
      for (let i = 0; i < n; i += B) {
        const g = gDe(200 + q.oscuro * 3 * ex(i / SR, 0.16));
        svf(r.subarray(i, i + B), Math.min(B, n - i), e, 0, g, g, 1.3, 0);
      }
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        r[i] = y[i] * 0.8 + r[i] * q.ruido * (1.4 * ex(t, 0.05) + 0.7 * ex(t, 0.45)) * Math.min(1, i / 20);
      }
      return remata(r, 200);
    };
  return pico1(canal(), canal());
}
function inverso(sal, i0, fr, p, az) {
  // un choque del revés que termina justo donde acaba la nota
  const [L, R] = choque({ dur: Math.min(3.5, fr.n / SR), cola: Math.max(0.3, (fr.n / SR) * 0.3), metal: 0.35, ...p }, az), n = L.length,
    g = dB(p.nivel || 0) * fr.v * (fr.k || 1), d = i0 + fr.n - n;
  for (let i = 0; i < n; i++) {
    const q = d + i, c = g * Math.min(1, (n - i) / 300);
    if (q >= 0 && q < sal.n) {
      sal.L[q] += L[n - 1 - i] * c;
      sal.R[q] += R[n - 1 - i] * c;
    }
  }
}
const CAIDA = { de: 'C4', a: 'C1', curva: .5, armonicos: .2, r: .08 };
function caida(sal, i0, fr, p) {
  // un grave que se desploma: para el hueco de antes de un drop o el final
  const n = Math.min(fr.n, sal.n - i0), a = midi(p.de), z = midi(p.a), g = dB(p.nivel || 0) * fr.v * (fr.k || 1);
  let w = 0;
  for (let i = 0; i < n; i++) {
    const x = i / n;
    w += (PI2 * hz(a + (z - a) * Math.pow(x, p.curva))) / SR;
    const v = (Math.sin(w) + p.armonicos * Math.sin(2 * w)) * g * Math.min(1, i / 80) * Math.min(1, (1 - x) / 0.25);
    sal.L[i0 + i] += v;
    sal.R[i0 + i] += v;
  }
}
const ZAP = { de: 5000, a: 120, caida: .05, dur: .25 };
function zap(p) {
  const q = { ...ZAP, ...p }, n = Math.round(q.dur * SR), x = new Float32Array(n);
  let w = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    w += (PI2 * (q.a + (q.de - q.a) * ex(t, q.caida))) / SR;
    x[i] = Math.sin(w) * Math.min(1, i / 20) * Math.exp(-Math.pow((t / q.dur) * 2, 2));
  }
  return pico1(remata(deforma(x, n, 'cinta', 1.5)));
}

// =====================================================================================================
// 9. EFECTOS DE PISTA Y ENVÍOS
// Trabajan sobre la canción entera, entre las muestras a y z. Los que dependen del nivel (saturar, comprimir) miden antes la pista:
// así «satura: 0.3» suena igual de saturado con una pista floja que con una fuerte, y el volumen no cambia.
// =====================================================================================================
function niveles(s, a, z) {
  // pico habitual (el que supera uno de cada diez trozos con sonido) y valor eficaz
  const P = [];
  let e = 0, c = 0;
  for (let i = a; i < z; i += 1024) {
    let m = 0, q = 0;
    const f = Math.min(z, i + 1024);
    for (let j = i; j < f; j++) {
      const l = s.L[j], r = s.R[j], x = Math.max(Math.abs(l), Math.abs(r));
      if (x > m) m = x;
      q += l * l + r * r;
    }
    if (m > 1e-4) {
      P.push(m);
      e += q;
      c += 2 * (f - i);
    }
  }
  P.sort((x, y) => x - y);
  return { pico: P.length ? P[Math.floor(P.length * 0.9)] : 1, ef: c ? Math.sqrt(e / c) : 1 };
}
function escalaA(s, a, z, ef) {
  const n = niveles(s, a, z), g = ef / n.ef;
  for (let i = a; i < z; i++) {
    s.L[i] *= g;
    s.R[i] *= g;
  }
}
function satura(s, a, z, cuanto, curva = 'cinta') {
  const n = niveles(s, a, z), g = (0.5 + 5 * Math.pow(cuanto, 1.4)) / n.pico;
  for (const c of ['L', 'R']) s[c].set(deforma(s[c].subarray(a, z), z - a, curva, g), a);
  if (curva === 'tubo') for (const c of ['L', 'R']) biquad(s[c], a, z, coefs('pa', 20));
  escalaA(s, a, z, n.ef);
}
function comprime(s, a, z, o) {
  // umbral en dB por debajo del pico habitual. El detector no oye los graves (sordo, en Hz) para que el bombo no mande en todo
  if (typeof o === 'number') o = { umbral: -6 - 12 * o, razon: 2 + 3 * o };
  const { umbral = -12, razon = 3, ataque = 0.01, suelta = 0.14, rodilla = 6, sordo = 90, iguala = true } = o;
  const n = niveles(s, a, z), u = enDB(n.pico) + umbral, P = 8, ca = 1 - Math.exp(-P / SR / ataque), cs = 1 - Math.exp(-P / SR / suelta),
    h = 1 - Math.exp((-PI2 * sordo) / SR);
  let gr = 0, ga = 1, l = 0, r = 0, mayor = 0;
  for (let i = a; i < z; i += P) {
    const f = Math.min(z, i + P);
    let m = 1e-9;
    for (let j = i; j < f; j++) {
      l += h * (s.L[j] - l);
      r += h * (s.R[j] - r);
      const x = Math.abs(s.L[j] - l), y = Math.abs(s.R[j] - r);
      if (x > m) m = x;
      if (y > m) m = y;
    }
    const d = 8.6859 * Math.log(m) - u,
      q = d <= -rodilla / 2 ? 0 : d >= rodilla / 2 ? d * (1 - 1 / razon) : ((1 - 1 / razon) * (d + rodilla / 2) ** 2) / (2 * rodilla);
    gr += (q - gr) * (q > gr ? ca : cs);
    if (gr > mayor) mayor = gr;
    const g = Math.exp(-gr / 8.6859), dg = (g - ga) / (f - i);
    for (let j = i; j < f; j++) {
      ga += dg;
      s.L[j] *= ga;
      s.R[j] *= ga;
    }
    ga = g;
  }
  if (iguala) escalaA(s, a, z, n.ef);
  return mayor;
}
// Compresión en tres bandas hacia arriba y hacia abajo: lo flojo sube y lo fuerte baja.
// Da el brillo y la densidad de la electrónica actual.
function densidad(s, a, z, cuanto) {
  const n = z - a, f1 = 160, f2 = 2400, ban = [];
  const dos = (x, t, f) => {
      const c = coefs(t, f);
      biquad(x, 0, n, c);
      biquad(x, 0, n, c);
      return x;
    },
    todo = (x, f) => {
      const l = Float32Array.from(x), h = Float32Array.from(x);
      dos(l, 'pb', f);
      dos(h, 'pa', f);
      for (let i = 0; i < n; i++) x[i] = l[i] + h[i];
      return x;
    };
  for (const c of ['L', 'R']) {
    const x = s[c].subarray(a, z), g = todo(dos(Float32Array.from(x), 'pb', f1), f2), r = dos(Float32Array.from(x), 'pa', f1),
      m = dos(Float32Array.from(r), 'pb', f2), h = dos(r, 'pa', f2);
    ban.push([g, m, h]);
  }
  s.L.fill(0, a, z);
  s.R.fill(0, a, z);
  const P = 16;
  for (let b = 0; b < 3; b++) {
    const t = { L: ban[0][b], R: ban[1][b] }, nv = niveles(t, 0, n), u = enDB(nv.ef) + 2,
      ca = 1 - Math.exp(-P / SR / [0.02, 0.008, 0.004][b]), cs = 1 - Math.exp(-P / SR / [0.2, 0.12, 0.09][b]);
    let e = 1e-9, ga = 1;
    for (let i = 0; i < n; i += P) {
      const f = Math.min(n, i + P);
      let m = 0;
      for (let j = i; j < f; j++) m += t.L[j] * t.L[j] + t.R[j] * t.R[j];
      m /= 2 * (f - i);
      e += (m - e) * (m > e ? ca : cs);
      const d = 4.343 * Math.log(e + 1e-12) - u,
        g = Math.exp((cuanto * (d > 0 ? -d * 0.66 : Math.min(12, -d * 0.5) * suave((d + 46) / 14))) / 8.6859), dg = (g - ga) / (f - i);
      for (let j = i; j < f; j++) {
        ga += dg;
        s.L[a + j] += t.L[j] * ga;
        s.R[a + j] += t.R[j] * ga;
      }
      ga = g;
    }
  }
}
function engorda(s, a, z, mezcla) {
  // coro: dos copias que se retrasan y adelantan un poco, distintas en cada lado
  const n = z - a, xL = Float32Array.from(s.L.subarray(a, z)), xR = Float32Array.from(s.R.subarray(a, z)),
    lee = (x, p) => {
      if (p < 1) return 0;
      const k = p | 0;
      return x[k] + (p - k) * ((k + 1 < n ? x[k + 1] : 0) - x[k]);
    },
    g = mezcla * 0.7;
  let d = [0, 0, 0, 0];
  for (let i = 0; i < n; i += B) {
    const t = i / SR,
      D = [
        [0.0094, 0.0021, 0.61, 0],
        [0.0143, 0.0027, 0.43, 0.4],
        [0.0102, 0.0021, 0.61, 0.5],
        [0.0157, 0.0027, 0.43, 0.9]
      ].map(([b, p, v, f]) => (b + p * Math.sin(PI2 * (v * t + f))) * SR);
    if (!i) d = D;
    for (let j = 0; j < B && i + j < n; j++) {
      const q = i + j, u = j / B, e = k => q - d[k] - (D[k] - d[k]) * u;
      s.L[a + q] = xL[q] * (1 - mezcla * 0.2) + g * (lee(xL, e(0)) + lee(xR, e(1))) * 0.7;
      s.R[a + q] = xR[q] * (1 - mezcla * 0.2) + g * (lee(xR, e(2)) + lee(xL, e(3))) * 0.7;
    }
    d = D;
  }
}
function gira(s, a, z, mezcla, { hz: v = 0.18, reso = 0.5 } = {}) {
  // fase: seis filtros pasatodo que se pasean
  for (const [c, f0] of [
    ['L', 0],
    ['R', 0.25]
  ]) {
    const x = s[c], e = new Float64Array(12);
    let y = 0;
    for (let i = a; i < z; i += B) {
      const g = gDe(300 * Math.pow(18, 0.5 + 0.5 * Math.sin(PI2 * ((v * (i - a)) / SR + f0)))), q = (g - 1) / (g + 1);
      for (let j = i; j < Math.min(z, i + B); j++) {
        let u = x[j] + y * reso;
        for (let k = 0; k < 6; k++) {
          const o = q * u + e[2 * k];
          e[2 * k] = u - q * o;
          u = o;
        }
        y = u;
        x[j] += (u - x[j]) * mezcla * 0.5;
      }
    }
  }
}
function rompe(s, a, z, { bits = 6, cada = 4 }) {
  const n = niveles(s, a, z), P = Math.pow(2, bits - 1) / n.pico;
  for (const x of [s.L, s.R]) {
    let v = 0;
    for (let i = a; i < z; i++) {
      if ((i - a) % cada === 0) v = Math.round(x[i] * P) / P;
      x[i] = v;
    }
  }
}
function ensancha(s, a, z, k) {
  for (let i = a; i < z; i++) {
    const m = (s.L[i] + s.R[i]) * 0.5, d = (s.L[i] - s.R[i]) * 0.5 * k;
    s.L[i] = m + d;
    s.R[i] = m - d;
  }
}

// Eco de ida y vuelta a tiempo: la primera repetición a un lado, la segunda al otro, cada vez más apagadas.
const ECO = { tiempo: .75, realim: .42, pa: 320, pb: 5200, vol: 0, agacha: .5, salon: .18 };
function eco(s, N, o, mt) {
  const d = Math.round(o.tiempo * mt), L = new Float32Array(N), R = new Float32Array(N), ch = 1 - Math.exp((-PI2 * o.pa) / SR),
    cl = 1 - Math.exp((-PI2 * o.pb) / SR);
  let h1 = 0, h2 = 0, l1 = 0, l2 = 0;
  for (let i = d; i < N; i++) {
    const k = i - d, x = (s.L[k] + s.R[k]) * 0.5 + o.realim * R[k], y = L[k] * o.realim;
    h1 += ch * (x - h1);
    l1 += cl * (x - h1 - l1);
    L[i] = l1;
    h2 += ch * (y - h2);
    l2 += cl * (y - h2 - l2);
    R[i] = l2 * 1.25;
  }
  s.L.set(L);
  s.R.set(R);
}
// Reverberación: difusores y una red de dieciséis retardos que se realimentan entre sí (matriz de Hadamard),
// con los agudos muriendo antes.
// t60: segundos en apagarse; tam: tamaño; previo: silencio antes de la cola; brillo: proporción de t60 en los agudos
const SALA = { t60: .7, tam: .45, previo: .004, brillo: .45, pa: 260, pb: 9500, vol: 0, agacha: .25 },
  SALON = { t60: 2.6, tam: 1, previo: .028, brillo: .38, pa: 320, pb: 8000, vol: 0, agacha: .55 };
function reverbera(s, N, o) {
  const LAR = [1453, 1637, 1811, 1931, 1381, 2377, 2617, 2719, 2999, 3137, 3259, 3499, 3671, 3967, 4289, 4493], T = 1 << 13, MK = T - 1,
    mem = new Float32Array(16 * T), len = LAR.map(l => lim(Math.round(l * o.tam), 40, T - 20)), g = new Float64Array(16),
    p = new Float64Array(16), lp = new Float64Array(16), v = new Float64Array(16), pos = new Float64Array(16);
  for (let k = 0; k < 16; k++) {
    const d = len[k] / SR, g0 = Math.pow(10, (-3 * d) / o.t60), r = Math.pow(10, -3 * d * (1 / (o.t60 * o.brillo) - 1 / o.t60));
    p[k] = (1 - r) / (1 + r);
    g[k] = g0 * (1 - p[k]);
  }
  const dif = [
      [142, 107, 379, 277],
      [149, 113, 367, 269]
    ].map(l => l.map(n => ({ n: Math.max(7, Math.round(n * (0.6 + 0.4 * o.tam))), b: new Float32Array(1024), g: n < 200 ? 0.75 : 0.62 }))),
    prev = Math.round(o.previo * SR), cc = [coefs('pa', o.pa), coefs('pb', o.pb)];
  for (const x of [s.L, s.R]) for (const c of cc) biquad(x, 0, N, c);
  const L = new Float32Array(N), R = new Float32Array(N), des = new Float64Array(16), paso = new Float64Array(16);
  for (let i = 0; i < N; i++) {
    if ((i & 63) === 0)
      for (let k = 0; k < 16; k += 2) {
        const t = len[k] - 9 - 8 * Math.sin(PI2 * (((0.31 + 0.07 * k) * i) / SR + k * 0.13));
        if (!i) des[k] = t;
        paso[k] = (t - des[k]) / 64;
      } // la mitad de los retardos respira un poco: quita el tono metálico
    let a = i >= prev ? s.L[i - prev] : 0, b = i >= prev ? s.R[i - prev] : 0;
    for (let c = 0; c < 2; c++) {
      let x = c ? b : a;
      for (let k = 0; k < 4; k++) {
        const q = dif[c][k], j = i & 1023, w = q.b[(i - q.n) & 1023], u = x - q.g * w;
        q.b[j] = u;
        x = w + q.g * u;
      }
      if (c) b = x;
      else a = x;
    }
    for (let k = 0; k < 16; k++) {
      let w;
      if (k & 1) w = mem[k * T + ((i - len[k]) & MK)];
      else {
        des[k] += paso[k];
        const q = des[k], e = q | 0, f = q - e, c = k * T, j = i - e;
        w = mem[c + (j & MK)] * (1 - f) + mem[c + ((j - 1) & MK)] * f;
      }
      lp[k] = g[k] * w + p[k] * lp[k];
      v[k] = lp[k];
    }
    L[i] = (v[0] - v[2] + v[4] - v[6] + v[8] - v[10] + v[12] - v[14] + 0.5 * (v[1] + v[5] - v[9] - v[13])) * 0.32;
    R[i] = (v[1] - v[3] + v[5] - v[7] + v[9] - v[11] + v[13] - v[15] + 0.5 * (v[2] + v[6] - v[10] - v[14])) * 0.32;
    for (let h = 1; h < 16; h <<= 1)
      for (let x = 0; x < 16; x += h << 1)
        for (let j = x; j < x + h; j++) {
          const t = v[j], u = v[j + h];
          v[j] = t + u;
          v[j + h] = t - u;
        }
    for (let k = 0; k < 16; k++) mem[k * T + (i & MK)] = v[k] * 0.25 + (k & 1 ? b : a) * (k & 2 ? -0.5 : 0.5) + 1e-18;
  }
  s.L.set(L);
  s.R.set(R);
}

// =====================================================================================================
// 10. MEDIR Y MAESTRA
// =====================================================================================================
const K1 = (() => {
  // los dos filtros de la norma BS.1770, calculados para 44100 Hz
  const q = Math.tan((Math.PI * 1681.974450955533) / SR), Q = 0.7071752369554196, V = Math.pow(10, 3.999843853973347 / 20),
    W = Math.pow(V, 0.4996667741545416), a = 1 + q / Q + q * q, h = Math.tan((Math.PI * 38.13547087602444) / SR), Z = 0.5003270373238773,
    b = 1 + h / Z + h * h;
  return [
    [(V + (W * q) / Q + q * q) / a, (2 * (q * q - V)) / a, (V - (W * q) / Q + q * q) / a, (2 * (q * q - 1)) / a, (1 - q / Q + q * q) / a],
    [1, -2, 1, (2 * (h * h - 1)) / b, (1 - h / Z + h * h) / b]
  ];
})();
const ponderaK = (x, y) => {
  biquad(x, 0, x.length, K1[0], y);
  biquad(y, 0, y.length, K1[1]);
};
function trozosK(L, R, a = 0, z = L.length) {
  // energía ponderada de cada décima de segundo
  const P = SR / 10, n = Math.floor((z - a) / P), e = new Float64Array(n);
  for (const x of [L, R]) {
    const y = new Float64Array(z - a);
    biquad(x.subarray(a, z), 0, z - a, K1[0], y);
    biquad(y, 0, z - a, K1[1]);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = i * P; j < (i + 1) * P; j++) s += y[j] * y[j];
      e[i] += s / P;
    }
  }
  return e;
}
function lufsDe(e, a = 0, z = e.length) {
  // sonoridad integrada con sus dos puertas, de los trozos a..z
  const b = [];
  for (let i = a; i + 4 <= z; i++) b.push((e[i] + e[i + 1] + e[i + 2] + e[i + 3]) / 4);
  const L = x => -0.691 + 10 * Math.log10(x + 1e-15), med = v => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);
  const c = b.filter(x => L(x) > -70);
  if (!c.length) return -70;
  const u = L(med(c)) - 10;
  return L(med(c.filter(x => L(x) > u)));
}
const lufs = (L, R, a, z) => lufsDe(trozosK(L, R, a, z));
const ENTRE = (() => {
  const T = [];
  for (let f = 1; f < 4; f++) {
    const c = new Float64Array(16);
    let s = 0;
    for (let k = 0; k < 16; k++) {
      const x = k - 7 - f / 4, w = 0.5 + 0.5 * Math.cos((Math.PI * x) / 8.5);
      c[k] = (Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * w * w;
      s += c[k];
    }
    for (let k = 0; k < 16; k++) c[k] /= s;
    T.push(c);
  }
  return T;
})();
function picos(L, R, a, z) {
  // pico real alrededor de cada muestra, mirando también entre muestras (a cuatro veces la frecuencia)
  const p = new Float32Array(z - a);
  for (const x of [L, R])
    for (let i = a; i < z; i++) {
      let m = Math.abs(x[i]);
      if (i >= a + 8 && i < z - 9 && m > 0.25)
        for (let f = 0; f < 3; f++) {
          const c = ENTRE[f];
          let s = 0;
          for (let k = 0; k < 16; k++) s += c[k] * x[i - 7 + k];
          s = Math.abs(s);
          if (s > m) m = s;
        }
      if (m > p[i - a]) p[i - a] = m;
    }
  return p;
}
const picoReal = (L, R, a = 0, z = L.length) => {
  const p = picos(L, R, a, z);
  let m = 0;
  for (let i = 0; i < p.length; i++) if (p[i] > m) m = p[i];
  return m;
};
// Limitador con anticipación: mira 2 ms por delante, así baja antes de que llegue el pico y nunca recorta.
function limita(L, R, a, z, techo, { mira = 0.002, suelta = 0.08 } = {}) {
  const n = z - a, W = 2 * Math.round((mira * SR) / 2), p = picos(L, R, a, z), g = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = p[i] > techo ? techo / p[i] : 1;
  const V = 2 * W + 1, m = new Float32Array(n), pre = new Float32Array(n + 2 * V), suf = new Float32Array(n + 2 * V),
    en = i => (i < W || i >= n + W ? 1 : g[i - W]), T = n + 2 * W; // mínimo de la ventana centrada
  for (let i = 0; i < T; i++) pre[i] = i % V ? Math.min(pre[i - 1], en(i)) : en(i);
  for (let i = T - 1; i >= 0; i--) suf[i] = i === T - 1 || (i + 1) % V === 0 ? en(i) : Math.min(suf[i + 1], en(i));
  for (let i = 0; i < n; i++) m[i] = Math.min(suf[i], pre[i + 2 * W]);
  const c = 1 - Math.exp(-1 / SR / suelta);
  let v = 1;
  for (let i = 0; i < n; i++) {
    v += (1 - v) * c;
    if (m[i] < v) v = m[i];
    m[i] = v;
  }
  const H = W + 1,
    caja = x => {
      const y = new Float32Array(n);
      let s = 0;
      const d = W >> 1;
      for (let k = -H; k < 0; k++) s += 1;
      const at = i => (i < 0 ? 1 : i >= n ? x[n - 1] : x[i]);
      for (let i = -d - 1; i < n; i++) {
        s += at(i + d) - at(i + d - H);
        if (i >= 0) y[i] = s / H;
      }
      return y;
    };
  const q = caja(caja(m));
  let menos = 1;
  for (let i = 0; i < n; i++) {
    const u = Math.min(q[i], 1);
    if (u < menos) menos = u;
    L[a + i] *= u;
    R[a + i] *= u;
  }
  return enDB(menos);
}

// Curva a la que se acerca la mezcla: cae 4,5 dB por octava, con los graves firmes, los medios-agudos un pelo por debajo
// y el aire que se apaga.
const CENTROS = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000], OBJETIVO = [13, 20, 13.5, 9, 4.5, 0, -4.7, -9.7, -13.6, -21];
function espectro(L, R, a, z, fuertes = true, maximo = 400) {
  // densidad media en dB de cada octava. fuertes: solo cuenta la mitad más sonora
  const n = 8192, paso = Math.max(4096, Math.round((z - a) / maximo)), T = [];
  for (let i = a; i + n <= z; i += paso) {
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let j = 0; j < n; j++) {
      const w = 0.5 - 0.5 * Math.cos((PI2 * j) / n);
      re[j] = L[i + j] * w;
      im[j] = R[i + j] * w;
    }
    fft(re, im);
    const P = new Float64Array(n / 2);
    let e = 0;
    for (let k = 1; k < n / 2; k++) {
      P[k] = re[k] ** 2 + im[k] ** 2 + re[n - k] ** 2 + im[n - k] ** 2;
      e += P[k];
    }
    if (e > 1e-6) T.push([e, P]);
  }
  T.sort((x, y) => y[0] - x[0]);
  const U = fuertes ? T.slice(0, Math.max(1, T.length >> 1)) : T;
  return CENTROS.map(c => {
    const k0 = Math.max(1, Math.round(((c / Math.SQRT2) * n) / SR)), k1 = Math.min(n / 2 - 1, Math.round((c * Math.SQRT2 * n) / SR));
    let s = 0;
    for (const [, P] of U) for (let k = k0; k <= k1; k++) s += P[k];
    return 10 * Math.log10(s / (k1 - k0 + 1) / Math.max(1, U.length) + 1e-12);
  });
}
const respuesta = (c, f) => {
  const w = (PI2 * f) / SR, [b0, b1, b2, a1, a2] = c,
    r = (x, y, z) => {
      const re = x + y * Math.cos(w) + z * Math.cos(2 * w), im = -y * Math.sin(w) - z * Math.sin(2 * w);
      return re * re + im * im;
    };
  return 10 * Math.log10(r(b0, b1, b2) / r(1, a1, a2));
};
function acerca(s, a, z, fuerza, tope = 4) {
  // ecualizador de diez bandas que acerca el espectro al objetivo. Devuelve lo que ha corregido
  const e = espectro(s.L, s.R, a, z), d = e.map((x, i) => OBJETIVO[i] - x), pesos = [0, 0.5, 1, 1, 1, 1, 1, 1, 1, 0],
    m = d.reduce((t, x, i) => t + x * pesos[i], 0) / pesos.reduce((t, x) => t + x, 0),
    q = d.map((x, i) => lim((x - m) * fuerza, -tope, i && i < 9 ? tope : tope * 0.6)), g = q.slice(),
    hace = () => g.map((x, i) => coefs('campana', CENTROS[i], x, 1.1));
  for (let v = 0; v < 12; v++) {
    const c = hace();
    for (let i = 0; i < 10; i++) {
      const r = c.reduce((t, k) => t + respuesta(k, CENTROS[i]), 0);
      g[i] = lim(g[i] + 0.6 * (q[i] - r), -tope * 1.5, tope * 1.5);
    }
  }
  for (const c of hace()) {
    biquad(s.L, a, z, c);
    biquad(s.R, a, z, c);
  }
  return q;
}
// lufs: sonoridad final; techo: pico real antes de codificar (graba.js lo ajusta); iguala: cuánto se acerca a la curva;
// pegamento: compresión del conjunto; calor: saturación; mono: por debajo de qué frecuencia va todo al centro
const MAESTRA = { lufs: -11, techo: -2.6, iguala: .6, pegamento: .5, calor: .3, mono: 120, ecual: [] };
function maestra(s, a, z, o) {
  const inf = {};
  for (const x of [s.L, s.R]) biquad(x, a, z, coefs('pa', 26));
  const lado = new Float32Array(z - a);
  for (let i = a; i < z; i++) {
    const d = (s.L[i] - s.R[i]) * 0.5;
    lado[i - a] = d;
    s.L[i] = s.R[i] = (s.L[i] + s.R[i]) * 0.5;
  }
  biquad(lado, 0, z - a, coefs('pa', o.mono, 0, 0.54));
  biquad(lado, 0, z - a, coefs('pa', o.mono, 0, 1.31));
  for (let i = a; i < z; i++) {
    s.L[i] += lado[i - a];
    s.R[i] -= lado[i - a];
  } // graves al centro
  ecualiza(s, a, z, o.ecual);
  inf.pegado = o.pegamento
    ? comprime(s, a, z, { umbral: -4 - 8 * o.pegamento, razon: 1.5 + o.pegamento, ataque: 0.025, suelta: 0.2, rodilla: 8, sordo: 110 })
    : 0;
  if (o.calor) satura(s, a, z, o.calor * 0.5, 'cinta');
  inf.ecual = o.iguala ? acerca(s, a, z, o.iguala) : [];
  ecualiza(s, a, z, [
    ['pb', 17300, 0, 0.54],
    ['pb', 17300, 0, 1.31]
  ]); // el mp3 tira lo que pasa de ahí: quitarlo antes evita que los picos crezcan al codificar
  const suave2 = x => {
      const u = Math.abs(x);
      return u < 0.75 ? x : Math.sign(x) * (0.75 + 0.25 * Math.tanh((u - 0.75) / 0.25));
    },
    techo = dB(o.techo), L = s.L.slice(a, z), R = s.R.slice(a, z), n = z - a;
  let g = o.lufs - lufs(L, R), y;
  for (let v = 0; v < 4; v++) {
    // busca la ganancia que deja la sonoridad pedida: recorte suave y limitador
    y = { L: deforma(L, n, suave2, dB(g) / techo), R: deforma(R, n, suave2, dB(g) / techo) };
    for (let i = 0; i < n; i++) {
      y.L[i] *= techo;
      y.R[i] *= techo;
    }
    inf.limite = limita(y.L, y.R, 0, n, techo);
    inf.lufs = lufs(y.L, y.R);
    if (Math.abs(inf.lufs - o.lufs) < 0.08) break;
    g += (o.lufs - inf.lufs) * 1.15;
  }
  s.L.set(y.L, a);
  s.R.set(y.R, a);
  inf.ganancia = g;
  return inf;
}

// =====================================================================================================
// 11. INSTRUMENTOS DE FÁBRICA
// f: función que dibuja notas; g: función que fabrica un golpe. p: opciones del sonido. m: cómo entra en la mezcla.
// nivel (dB) está ajustado para que, con vol: 0, cada uno quede en su sitio junto a un bombo también a 0.
// =====================================================================================================
const INSTRUMENTOS = {
  // ---- voces
  supersierra: { f: sustractiva,
    p: { ondas: [{ voces: 7, desafina: 17 }, { voces: 5, desafina: 22, octava: 1, vol: .34 }], ancho: .9, pasaAltos: .8, corte: 7600,
    sigue: .35, reso: .08, envCorte: .8, fd: .35, a: .003, d: .5, s: .8, r: .14, golpeTono: .35, golpeT: .012 },
    m: { agacha: .45, sala: .1, salon: .2, eco: .14, densidad: .3, ecual: [['pa', 170]] } },
  sierra: { f: sustractiva,
    p: { ondas: [{ voces: 2, desafina: 7, ancho: .35 }, { forma: 'pulso', octava: -1, vol: .45, pulso: .5 }], corte: 5200, envCorte: 1,
    fd: .3, reso: .15, a: .003, d: .4, s: .75, r: .1, porta: .03, vibrato: { prof: .16, vel: 5.5, retardo: .25, entra: .2 } },
    m: { agacha: .4, sala: .1, salon: .15, eco: .14, satura: .12, ecual: [['pa', 150]] } },
  cuadrada: { f: sustractiva,
    p: { ondas: [{ forma: 'pulso', voces: 2, desafina: 5, ancho: .4 }, { forma: 'pulso', pulso: .25, octava: 1, vol: .16 }],
    lfo: [{ a: 'pulso', hz: .45, prof: .14 }], corte: 6800, sigue: .5, envCorte: .5, a: .003, d: .3, s: .8, r: .06, porta: .045,
    siempre: true, mono: true, vibrato: { prof: .24, vel: 5.7, retardo: .16, entra: .18 } },
    m: { agacha: .35, sala: .12, salon: .1, eco: .16, ecual: [['pa', 180]] } },
  chip: { f: sustractiva,
    p: { ondas: [{ forma: 'pulso', pulso: .25 }], filtro: null, deriva: 0, a: .001, d: .2, s: .6, r: .015, mono: true },
    m: { agacha: .2, sala: .06, eco: .1, ecual: [['pa', 160], ['pb', 14000]] } },
  punteo: { f: sustractiva,
    p: { ondas: [{ voces: 3, desafina: 10 }, { forma: 'pulso', vol: .5, pulso: .4 }], ancho: .7, corte: 620, sigue: .6, envCorte: 3.5,
    fd: .2, reso: .28, a: .001, d: .5, s: 0, r: .28, fr: .28 },
    m: { agacha: .35, sala: .15, salon: .2, eco: .25, ecual: [['pa', 200]] } },
  campana: { f: fm,
    p: { alg: '2>1 4>3', ops: [{ x: 1, vol: 1, d: 2.4, r: 1.1 }, { x: 3.5, vol: 1.5, d: .9, r: .6 }, { x: 2.003, vol: .38, d: 1.3, r: .8 },
    { x: 7.07, vol: .9, d: .3, r: .3 }], voces: 2, desafina: 3, ancho: .5 },
    m: { agacha: .25, sala: .1, salon: .34, eco: .25, ecual: [['pa', 220]] } },
  cristal: { f: fm,
    p: { alg: '2>1 4>3', ops: [{ x: 1, vol: 1, d: .7, r: .5 }, { x: 4, vol: 1.1, d: .18, r: .2 }, { x: 3, vol: .3, d: .35, r: .3 },
    { x: 5, vol: .8, d: .1, r: .1 }], voces: 2, desafina: 5, ancho: .8 },
    m: { agacha: .25, sala: .1, salon: .32, eco: .32, ecual: [['pa', 300]] } },
  teclas: { f: fm,
    p: { alg: '2>1 4>3 6>5', ops: [{ x: 1, vol: 1, d: 1.9, r: .25 }, { x: 1, vol: 1.1, d: 1.2, r: .3 }, { x: 1, vol: .6, d: 1.3, r: .25 },
    { x: 14, vol: .55, d: .12, r: .1 }, { x: 2, vol: .22, d: .9, r: .2 }, { x: 1, vol: .6, d: .6, r: .2 }], voces: 2, desafina: 4,
    ancho: .6 },
    m: { agacha: .35, sala: .12, salon: .18, eco: .08, ecual: [['pa', 130]] } },
  marimba: { f: fm,
    p: { alg: '2>1', ops: [{ x: 1, vol: 1, d: .42, r: .3 }, { x: 4, vol: 1.3, d: .05, r: .05 }, { x: 9.9, vol: .12, d: .04, r: .04 }],
    voces: 1 },
    m: { agacha: .2, sala: .18, salon: .14, eco: .12, ecual: [['pa', 120]] } },
  coro: { f: canto,
    p: { voces: 6, desafina: 10, ancho: .95, camino: 'a', a: .14, r: .45, brillo: 3 },
    m: { agacha: .4, salon: .4, ecual: [['pa', 200]] } },
  canto: { f: canto,
    p: { voces: 2, desafina: 6, ancho: .35, camino: 'ua', paso: .07, a: .012, d: .4, s: .85, r: .08, porta: .05, vib: .16, soplo: .08,
    brillo: 8, retraso: 0, mono: true },
    m: { agacha: .25, sala: .12, salon: .16, eco: .2, densidad: .4, ecual: [['pa', 200]] } },
  colchon: { f: sustractiva,
    p: { azarFase: 1, ondas: [{ voces: 7, desafina: 13 }, { forma: 'triangulo', octava: -1, vol: .4 }], ancho: 1, corte: 1500, sigue: .2,
    envCorte: .8, fa: .7, fd: 2, fs: .6, a: .28, d: 1, s: .9, r: .9, lfo: [{ a: 'corte', hz: .14, prof: .25 }] },
    m: { agacha: .6, salon: .3, engorda: .4, ecual: [['pa', 190]] } },
  cuerdas: { f: sustractiva,
    p: { azarFase: 1, ondas: [{ voces: 6, desafina: 11 }], ancho: 1, corte: 3600, envCorte: .5, fa: .1, fd: .8, fs: .6, a: .07, d: .8,
    s: .9, r: .3, vibrato: { prof: .07, vel: 5.2, retardo: .2, entra: .4 } },
    m: { agacha: .4, sala: .1, salon: .3, ecual: [['pa', 170]] } },
  metales: { f: sustractiva,
    p: { ondas: [{ voces: 4, desafina: 8 }], ancho: .6, corte: 900, sigue: .5, envCorte: 2.4, fa: .035, fd: .35, fs: .55, fr: .15,
    reso: .15, a: .012, d: .4, s: .85, r: .1, golpeTono: -.4, golpeT: .03, empuje: .2 },
    m: { agacha: .35, sala: .14, salon: .18, ecual: [['pa', 150]] } },
  organo: { f: organo, p: {}, m: { agacha: .35, sala: .12, salon: .12, ecual: [['pa', 120]] } },
  golpe: { f: golpe, p: {}, m: { agacha: 0, sala: .15, salon: .25 } },
  silbido: { f: sustractiva,
    p: { ondas: [{ forma: 'seno' }, { forma: 'triangulo', vol: .25 }, { forma: 'ruido', vol: .05 }], deriva: 0, filtro: null, a: .025,
    d: .3, s: .9, r: .08, porta: .05, siempre: true, mono: true, vibrato: { prof: .3, vel: 5.4, retardo: .12, entra: .2 } },
    m: { agacha: .25, sala: .1, salon: .22, eco: .2, ecual: [['pa', 250]] } },
  chillido: { f: sustractiva,
    p: { ondas: [{ voces: 3, desafina: 12 }, { forma: 'pulso', vol: .6, pulso: .3 }], ancho: .5, filtro: 'escalera', corte: 900, sigue: .7,
    reso: .84, envCorte: 2, fa: .08, fd: .3, fs: .4, empuje: .7, a: .003, d: .3, s: .9, r: .06, porta: .05, mono: true,
    lfo: [{ a: 'corte', paso: .5, prof: .5, forma: 'sierra' }] },
    m: { agacha: .4, satura: .6, sala: .12, salon: .16, eco: .14, densidad: .3, ecual: [['pa', 260], ['campana', 3200, -3, 1]] } },
  // ---- bajos
  subgrave: { f: subgrave, p: { mono: true }, m: { grupo: 'bajos', agacha: .85 } },
  electro: { f: sustractiva, papel: 'bajo',
    p: { ondas: [{ voces: 2, desafina: 9, ancho: .25 }, { forma: 'pulso', vol: .7, pulso: .4 },
    { octava: 1, voces: 2, desafina: 12, ancho: .6, vol: .34 }], ref: 36, corte: 1100, sigue: .4, envCorte: 2.8, fd: .12, fs: .35,
    reso: .45, empuje: .5, a: .002, d: .3, s: .75, r: .035, mono: true },
    m: { grupo: 'bajos', agacha: .75, satura: .6, curva: 'dura', sala: .03, ecual: [['pa', 120], ['pa', 100], ['campana', 1800, 4, .6]],
    final: [['pb', 9000]] } },
  desafinado: { f: sustractiva, papel: 'bajo',
    p: { ondas: [{ voces: 4, desafina: 24, ancho: .7 }, { octava: 1, voces: 2, desafina: 14, vol: .4, ancho: .9 }], ref: 36, corte: 1500,
    sigue: .4, envCorte: .9, fd: .5, fs: .5, reso: .25, empuje: .4, a: .004, d: .4, s: .95, r: .05, mono: true,
    lfo: [{ a: 'corte', paso: 8, prof: .6 }] },
    m: { grupo: 'bajos', agacha: .7, satura: .5, densidad: .3, gira: .25, ecual: [['pa', 120], ['pa', 100], ['campana', 1500, 3, .6]],
    final: [['pb', 9000]] } },
  sincopado: { f: sustractiva, papel: 'bajo',
    p: { ondas: [{ forma: 'pulso', pulso: .42 }, { vol: .7 }, { forma: 'seno', vol: .6 }], ref: 36, ancho: 0, filtro: 'escalera',
    corte: 420, sigue: .5, envCorte: 3.7, fd: .12, fs: .1, reso: .5, empuje: .4, a: .001, d: .22, s: .55, r: .03, golpeTono: 1.5,
    golpeT: .008, mono: true },
    m: { grupo: 'bajos', agacha: .5, satura: .3, sala: .03, ecual: [['pa', 42], ['campana', 90, -2, .8], ['campana', 1500, 6, .6]] } },
  rueda: { f: sustractiva, papel: 'bajo',
    p: { ondas: [{ voces: 2, desafina: 6, ancho: .15 }, { forma: 'pulso', vol: .5, pulso: .45 }, { forma: 'seno', vol: .6 }], ref: 36,
    filtro: 'escalera', corte: 420, sigue: .4, envCorte: 3, fd: .11, fs: .1, reso: .35, empuje: .4, a: .002, d: .2, s: .6, r: .025,
    mono: true },
    m: { grupo: 'bajos', agacha: .6, satura: .3, ecual: [['pa', 42], ['campana', 90, -2, .8], ['campana', 1400, 6, .6]] } },
  acido: { f: sustractiva, papel: 'bajo',
    p: { ondas: [{ forma: 'sierra' }], ref: 36, ancho: 0, filtro: 'escalera', corte: 420, sigue: .3, envCorte: 3, fd: .26, reso: .84,
    empuje: .45, a: .002, d: .8, s: .6, r: .025, porta: .055, sensible: 1.3, mono: true },
    m: { grupo: 'bajos', agacha: .45, satura: .5, sala: .05, eco: .06, ecual: [['pa', 110], ['campana', 1600, 5, .6]],
    final: [['pb', 9500]] } },
  habla: { f: habla, papel: 'bajo', p: { mono: true }, m: { grupo: 'bajos', agacha: .5, densidad: .5, sala: .05, ecual: [['pa', 85]] } },
  // ---- batería
  bombo: { g: bombo, papel: 'bombo', p: { tipo: 'electro' }, m: { grupo: 'bateria' } },
  caja: { g: caja, papel: 'caja', variantes: 3, p: { tipo: 'electro' }, m: { grupo: 'bateria', sala: .14, salon: .04 } },
  palmada: { g: palmada, papel: 'caja', variantes: 4, p: {}, m: { grupo: 'bateria', sala: .2, salon: .06 } },
  plato: { g: plato, papel: 'plato', variantes: 6, p: {}, m: { grupo: 'bateria', agacha: .15, sala: .04 } },
  abierto: { g: (p, a) => plato(p, a, 'abierto'), papel: 'plato', variantes: 4, p: {}, m: { grupo: 'bateria', agacha: .25, sala: .05 } },
  pedal: { g: (p, a) => plato(p, a, 'pedal'), papel: 'plato', variantes: 4, p: {}, m: { grupo: 'bateria', sala: .04 } },
  ride: { g: ride, papel: 'plato', variantes: 3, p: {}, m: { grupo: 'bateria', agacha: .2, sala: .06 } },
  choque: { g: choque, variantes: 3, p: {}, m: { grupo: 'bateria', agacha: .35, salon: .08 } },
  tom: { g: tom, variantes: 2, p: {}, m: { grupo: 'bateria', sala: .16, salon: .05 } },
  cencerro: { g: cencerro, p: {}, m: { grupo: 'bateria', sala: .1 } },
  ...Object.fromEntries(Object.keys(MENUDA).map(k => [k,
    { g: (p, a) => menuda(p, a, k), variantes: 4, p: {}, m: { grupo: 'bateria', sala: k === 'agitador' ? .04 : .12 } }])),
  // ---- transiciones
  subida: { f: subida, p: SUBIDA, m: { grupo: 'efectos', salon: .12, agacha: .25 } },
  bajada: { f: bajada, p: BAJADA, m: { grupo: 'efectos', salon: .15, agacha: .4, ecual: [['pa', 170]] } },
  impacto: { g: impacto, p: {}, m: { grupo: 'efectos', salon: .2 } },
  inverso: { f: inverso, p: {}, m: { grupo: 'efectos', salon: .1 } },
  caida: { f: caida, p: CAIDA, m: { grupo: 'efectos' } },
  zap: { g: zap, p: {}, m: { grupo: 'efectos', sala: .1, eco: .15 } }
};
// Ajuste de volumen de cada instrumento en dB, medido con ocho notas seguidas: con vol: 0 el bombo queda en -13 LUFS, los bajos en -16,
// las voces en -16,5, los acordes y colchones en -18,5, caja y palmada en -19,5 y los platos sobre -25.
const NIVEL = {
  supersierra: -13.3, sierra: -13.3, cuadrada: -15.7, chip: -12.7, punteo: -6.5, campana: -14, cristal: -9.3, teclas: -16.5, marimba: -7.8,
  coro: -3.9, canto: -5.7, colchon: -14.1, cuerdas: -15.2, metales: -10.7, organo: -8.9, golpe: -12.5, silbido: -15.2, chillido: -10.4,
  subgrave: -11.9, electro: -1.7, desafinado: -1.8, sincopado: -5.5, rueda: -4.9, acido: -4.5, habla: -7.6,
  bombo: -5.2, caja: -7.8, palmada: -4, plato: -5.6, abierto: -10, pedal: -8, ride: -10, choque: -13.5, tom: -8.5, cencerro: -12, aro: -3.5,
  clave: -13.8, conga: -7, bongo: -6, chasquido: -6.8, pandereta: -12, agitador: -12,
  subida: -14.6, bajada: -13.8, impacto: -6.4, inverso: -5.9, caida: -12.8, zap: -18
};
for (const k in NIVEL) INSTRUMENTOS[k].p = { nivel: NIVEL[k], ...INSTRUMENTOS[k].p };
const BASES = new Map([[sustractiva, SUSTRACTIVA], [fm, FM], [canto, CANTO], [habla, HABLA], [subgrave, SUBGRAVE], [organo, ORGANO],
  [golpe, GOLPE]]);

// =====================================================================================================
// 12. LO QUE ENTIENDE CADA COSA
// Una opción mal escrita no se queja por sí sola: no hace nada, y quien compone sin oír no se entera. Por eso se revisa todo.
// =====================================================================================================
const claves = (...tablas) => [...new Set(tablas.flatMap(t => Object.keys(t)))];
const DE_VOZ = ['porta', 'siempre', 'mono', 'afina', 'golpeTono', 'golpeT', 'vibrato'], BOMBO = claves(...Object.values(BOMBOS));
const DE_GOLPE = {
  bombo: [...BOMBO, 'nota', 'sube'], caja: [...claves(...Object.values(CAJAS)), 'sube'], palmada: [...claves(PALMADA), 'sube'],
  tom: [...claves(TOM), 'sube'], cencerro: [...claves(CENCERRO), 'sube'], plato: claves(PLATOS.plato), abierto: claves(PLATOS.plato),
  pedal: claves(PLATOS.plato), ride: claves(RIDE), choque: claves(CHOQUE), inverso: claves(CHOQUE), impacto: [...claves(IMPACTO), 'nota'],
  zap: claves(ZAP)
};
for (const k in MENUDA) DE_GOLPE[k] = [...claves(...Object.values(MENUDA)), 'sube'];
for (const k in INSTRUMENTOS) {
  const I = INSTRUMENTOS[k], base = BASES.get(I.f), voz = base && I.f !== golpe ? DE_VOZ : [];
  I.sabe = [...new Set([...claves(base || {}, I.p), ...voz, ...(DE_GOLPE[k] || []), ...(I.g ? ['pan'] : [])])];
}
const DENTRO = { // las opciones que llevan otras opciones dentro
  ondas: ['forma', 'voces', 'vol', 'lados', 'ancho', 'pan', 'desafina', 'octava', 'semis', 'fase', 'pulso'],
  lfo: ['a', 'paso', 'hz', 'prof', 'forma', 'nota', 'fase', 'entra'], vibrato: ['prof', 'vel', 'retardo', 'entra'],
  ops: ['x', 'hz', 'vol', 'a', 'd', 's', 'r', 'rea', 'fase']
};
const VALE = { // las que solo admiten unas palabras
  filtro: ['pb24', 'pb12', 'escalera', 'banda', 'pa12'], modo: ['menor', 'mayor', 'quinta', 'sus'],
  'ondas.forma': ['sierra', 'pulso', 'triangulo', 'seno', 'ruido'], 'lfo.a': ['corte', 'vol', 'tono', 'pulso'],
  'lfo.forma': ['seno', 'triangulo', 'sierra', 'rampa', 'cuadrada', 'puntas']
};
const MEZCLA = ['vol', 'pan', 'grupo', 'papel', 'agacha', 'noAgacha', 'eco', 'sala', 'salon', 'ecual', 'satura', 'curva', 'densidad',
  'comprime', 'rompe', 'engorda', 'gira', 'ancho', 'final'];
const MUEVE = ['vol', 'pan', 'pa', 'pb', 'eco', 'sala', 'salon'];

// Comprueba que todo lo que trae o (o una palabra suelta) está en la lista; si no, lo dice y enseña lo que hay
function revisa(donde, o, buenas, que = 'la opción') {
  for (const k of typeof o === 'string' ? [o] : Object.keys(o || {}))
    if (!buenas.includes(k)) throw new Error(`${donde}: no existe ${que} «${k}». Hay: ${buenas.join(', ')}`);
  return o;
}
function revisaSonido(donde, o, instrumento) {
  revisa(donde, o, INSTRUMENTOS[instrumento].sabe);
  for (const k in o) {
    const v = o[k];
    if (typeof v === 'function' || v === null || v === undefined) continue; // las funciones dan su valor nota a nota
    if (VALE[k]) revisa(donde, v, VALE[k], k);
    if (k === 'tipo') revisa(donde, v, Object.keys(instrumento === 'bombo' ? BOMBOS : CAJAS), 'el tipo');
    if (k === 'camino' || k === 'vocales') for (const c of v) revisa(donde, c, Object.keys(VOCALES), 'la vocal');
    if (!DENTRO[k]) continue;
    for (const x of [].concat(v)) {
      revisa(`${donde}, en ${k}`, x, DENTRO[k]);
      for (const q in x) if (VALE[k + '.' + q]) revisa(`${donde}, en ${k}`, x[q], VALE[k + '.' + q], q);
    }
  }
}
function revisaDibujo(donde, patron, buenas) { // un dibujo de ritmo: devuelve sus letras sin los adornos
  const P = patron.replace(/[\s|]/g, '');
  const rara = [...P].find(c => !buenas.includes(c));
  if (rara) throw new Error(`${donde}: no entiendo «${rara}» en '${patron}'. Vale ${[...buenas].join(' ')}`);
  return P;
}
function revisaPuntos(donde, que, puntos) {
  for (const p of puntos)
    if (!Array.isArray(p) || !p.every(Number.isFinite) || ((que === 'pa' || que === 'pb') && p[1] <= 0))
      throw new Error(`${donde}, mueve '${que}': los puntos son [[tiempo, valor], ...], y no ${JSON.stringify(p)}`);
  return puntos;
}

// =====================================================================================================
// 13. PARTITURA
// =====================================================================================================
const numero = t => {
  const [a, b] = t.split('/');
  return b ? a / b : Number(a);
};
const curva = (P, b, log) => {
  if (b <= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++)
    if (b < P[i][0]) {
      const [x0, y0] = P[i - 1], [x1, y1, forma] = P[i], u = Math.pow((b - x0) / (x1 - x0), forma || 1);
      return log ? y0 * Math.pow(y1 / y0, u) : y0 + (y1 - y0) * u;
    }
  return P[P.length - 1][1];
};
function reparte(ac, centro, voces, antes) {
  // coloca un acorde cerca de «centro» moviendo lo menos posible las voces del anterior y sin semitonos pegados
  const todas = [...new Set(ac.grados.map(g => (ac.raiz + g) % 12))], juegos = [todas];
  let mejor = null, coste = 1e9;
  if (todas.length > 3)
    juegos.push(
      todas.filter(c => c !== ac.raiz),
      todas.filter(c => c !== (ac.raiz + 7) % 12)
    ); // la fundamental ya la lleva el bajo; la quinta es la que menos se echa en falta
  for (const cl of juegos)
    for (let s = centro - 10; s <= centro + 6; s++) {
      if (!cl.includes(((s % 12) + 12) % 12)) continue;
      const v = [s];
      for (let m = s + 1; v.length < voces; m++) if (cl.includes(m % 12)) v.push(m);
      let c =
        Math.abs(v.reduce((a, x) => a + x, 0) / voces - centro) * 0.8 +
        (new Set(v.map(x => x % 12)).size < Math.min(voces, cl.length) ? 9 : 0);
      if (antes) c += v.reduce((a, x) => a + Math.min(...antes.map(y => Math.abs(x - y))), 0);
      for (let i = 1; i < voces; i++) if (v[i] - v[i - 1] < 2) c += 20;
      if (c < coste) {
        coste = c;
        mejor = v;
      }
    }
  return mejor;
}

// La fuerza (v) puede ser un número o una función del tiempo, para acentuar a ritmo
const fuerza = (v, b) => (typeof v === 'function' ? v(b) : v);

class Pista {
  constructor(cancion, nom, instrumento, sonido, mezcla) {
    const I = INSTRUMENTOS[instrumento];
    if (!I) throw new Error(`No existe el instrumento «${instrumento}». Hay: ${Object.keys(INSTRUMENTOS).join(', ')}`);
    if (cancion.pistas.some(p => p.nombre === nom)) throw new Error(`Ya hay una pista que se llama «${nom}»`);
    this.c = cancion;
    this.nombre = nom;
    this.instrumento = instrumento;
    this.I = I;
    this.quien = `Pista «${nom}» (${instrumento})`;
    revisaSonido(this.quien, sonido, instrumento);
    revisa(this.quien, mezcla, MEZCLA, 'la opción de mezcla');
    if (mezcla.curva) revisa(this.quien, mezcla.curva, Object.keys(CURVAS), 'la curva');
    this.sonido = { ...(BASES.get(I.f) || {}), ...I.p, ...sonido };
    this.mezcla = { vol: 0, pan: 0, grupo: 'musica', agacha: 0, eco: 0, sala: 0, salon: 0, papel: I.papel, ...I.m, ...mezcla };
    this.ev = [];
    this.mov = {};
    this.puertas = [];
  }
  // Una nota o un acorde: b tiempo, n nota ('C4', 60 o lista), d duración en tiempos, v fuerza de 0 a 1, o opciones de sonido
  // solo para ella. Un acorde suena tan fuerte como una nota.
  nota(b, n = null, d = 1, v = 1, o = null) {
    const N = Array.isArray(n) ? n : [n];
    if (![b, d, v].every(Number.isFinite) || d <= 0 || v < 0)
      throw new Error(`${this.quien}: nota imposible en el tiempo ${b}: duración ${d} y fuerza ${v}`);
    if (o) revisaSonido(this.quien, o, this.instrumento);
    for (const x of N) this.ev.push({ b, m: x === null ? null : midi(x), d, v, k: 1 / Math.sqrt(N.length), o, liga: [] });
    return this;
  }
  // Melodía escrita: 'C5:.75 D5 r:.5 E4+G4:1:.8 >F5:.5' -> nota:duración:fuerza. «r» silencio, «+» acorde,
  // «>» ligada desde la anterior, «|» adorno.
  // o: { v, art: parte de la nota que suena, sube: semitonos, mas: opciones de sonido }.
  frase(b, texto, o = {}) {
    const { v = 1, art = 0.95, sube = 0, mas = null } = revisa(this.quien + ', frase', o, ['v', 'art', 'sube', 'mas']);
    let d = 1, ult = null, x = b;
    for (const t of texto.split(/[\s|]+/)) {
      if (!t) continue;
      const [n, dd, vv] = t.split(':');
      if (dd) d = numero(dd);
      if (n !== 'r') {
        if (n[0] === '>') {
          if (ult) {
            ult.liga.push([x - ult.b, midi(n.slice(1)) + sube]);
            ult.d = x - ult.b + d * art;
          }
        } else {
          this.nota(
            x,
            n.split('+').map(q => midi(q) + sube),
            d * art,
            fuerza(v, x) * (vv ? Number(vv) : 1),
            mas
          );
          ult = this.ev[this.ev.length - 1];
        }
      }
      x += d;
    }
    return this;
  }
  // Ritmo: un carácter por paso (1/4 de tiempo). x fuerte, 1-9 más flojo, . silencio. El dibujo se repite hasta llenar n tiempos.
  ritmo(b, n, patron, o = {}) {
    const { paso = 0.25, v = 1, nota = null, d = paso, swing = 0, mas = null } = o, T = Math.round(n / paso);
    revisa(this.quien + ', ritmo', o, ['paso', 'v', 'd', 'nota', 'swing', 'mas']);
    const P = revisaDibujo(this.quien + ', ritmo', patron, 'x123456789.-');
    for (let i = 0; i < T; i++) {
      const c = P[i % P.length];
      if (c === '.' || c === '-') continue;
      this.nota(b + (i + (i % 2) * swing) * paso, nota, d, fuerza(v, b + i * paso) * (c === 'x' ? 1 : Number(c) / 10), mas);
    }
    return this;
  }
  // Línea de bajo escrita sobre la armonía: R fundamental (o el bajo del acorde), 3, 5, 7 y 9 grados, O octava, Q quinta de arriba,
  // S octava de abajo, - alarga, . silencio. En minúscula (r, o, q), flojo.
  linea(b, n, patron, o = {}) {
    const { paso = 0.25, desde = 28, art = 0.9, v = 1, debil = 0.65, mas = null } = o, T = Math.round(n / paso);
    revisa(this.quien + ', linea', o, ['paso', 'desde', 'art', 'v', 'debil', 'mas']);
    const P = revisaDibujo(this.quien + ', linea', patron, 'RO3579QSroqs.-');
    let ult = null;
    for (let i = 0; i < T; i++) {
      const c = P[i % P.length], t = b + i * paso;
      if (c === '-') {
        if (ult) ult.d = t - ult.b + paso * art;
        continue;
      }
      if (c === '.') {
        ult = null;
        continue;
      }
      const a = this.c.acordeEn(t), r = desde + ((((a.bajo - desde) % 12) + 12) % 12),
        sobre = g => r + ((((a.raiz + g - r) % 12) + 12) % 12), G = c.toUpperCase(), g = a.grados,
        m = {
          R: r,
          O: r + 12,
          5: sobre(7),
          Q: sobre(7) + 12,
          3: sobre(g[1] === 7 ? 0 : g[1]),
          7: sobre(g[3] ?? 10),
          S: r - 12,
          9: sobre(2) + 12
        }[G];
      this.nota(t, m, paso * art, fuerza(v, t) * (c !== G ? debil : 1), mas);
      ult = this.ev[this.ev.length - 1];
    }
    return this;
  }
  // Acordes de la armonía con conducción de voces. patron: x ataca, 1-9 más flojo, - alarga, . silencio.
  // o: { voces, centro, paso, art, v }
  acordes(b, n, patron, o = {}) {
    const { paso = 0.25, voces = 4, centro = 62, art = 0.92, v = 1, mas = null } = o, T = Math.round(n / paso);
    revisa(this.quien + ', acordes', o, ['paso', 'voces', 'centro', 'art', 'v', 'mas']);
    const P = revisaDibujo(this.quien + ', acordes', patron, 'x123456789.-');
    let ult = [], antes = null, ac = null;
    for (let i = 0; i < T; i++) {
      const c = P[i % P.length], t = b + i * paso;
      if (c === '-') {
        for (const e of ult) e.d = t - e.b + paso * art;
        continue;
      }
      if (c === '.') {
        ult = [];
        continue;
      }
      const a = this.c.acordeEn(t);
      if (a !== ac) {
        antes = reparte(a, midi(centro), voces, antes);
        ac = a;
      }
      const k = this.ev.length;
      this.nota(t, antes, paso * art, fuerza(v, t) * (c === 'x' ? 1 : Number(c) / 10), mas);
      ult = this.ev.slice(k);
    }
    return this;
  }
  // Arpegio de la armonía: patron es una lista de escalones ('0 1 2 3 . 2'); 0 es la primera nota del acorde a partir de «base»
  arpegio(b, n, patron, o = {}) {
    const { paso = 0.25, base = 60, d = paso * 0.9, v = 1, acento = [1, 0.75, 0.85, 0.75], mas = null } = o,
      P = patron.trim().split(/[\s|]+/), T = Math.round(n / paso), b0 = midi(base);
    revisa(this.quien + ', arpegio', o, ['paso', 'base', 'd', 'v', 'acento', 'mas']);
    for (let i = 0; i < T; i++) {
      const c = P[i % P.length];
      if (c === '.') continue;
      if (!Number.isInteger(Number(c))) throw new Error(`${this.quien}, arpegio: no entiendo «${c}»: números sueltos ('0 1 2 . 3')`);
      const t = b + i * paso, a = this.c.acordeEn(t), cl = [...new Set(a.grados.map(g => (a.raiz + g) % 12))], N = [];
      for (let m = b0; N.length < cl.length; m++) if (cl.includes(m % 12)) N.push(m);
      const k = Number(c), q = Math.floor(k / N.length);
      this.nota(t, N[k - q * N.length] + 12 * q, d, fuerza(v, t) * acento[i % acento.length], mas);
    }
    return this;
  }
  // Redoble que se acelera: pasos en tiempos, uno por tramo; crece de v0 a v1 y sube «sube» semitonos
  redoble(b, n, o = {}) {
    const { pasos = [1, 0.5, 0.25, 0.125], v0 = 0.4, v1 = 1, sube = 5, partes = pasos.map(() => n / pasos.length), mas = {} } = o;
    const conTono = this.I.sabe.includes('sube'); // los platos no tienen nota que subir
    revisa(this.quien + ', redoble', o, ['pasos', 'partes', 'v0', 'v1', 'sube', 'mas']);
    let x = b;
    pasos.forEach((p, k) => {
      const fin = x + partes[k];
      for (let t = x; t < fin - 1e-6; t += p) {
        const u = (t - b) / n, fuerte = Math.abs(((t - b) * 2) % 1) < 1e-6 ? 1 : 0.8;
        this.nota(t, null, p, (v0 + (v1 - v0) * u) * fuerte, conTono ? { ...mas, sube: Math.round(sube * u * 2) / 2 } : mas);
      }
      x = fin;
    });
    return this;
  }
  // Automatización: que es 'vol' (dB), 'pan', 'pb' y 'pa' (filtros en Hz) o los envíos 'eco', 'sala' y 'salon'.
  // puntos: [[tiempo, valor, forma], ...]; forma curva el tramo que llega a ese punto (1 recta, 2 arranca despacio)
  mueve(que, puntos) {
    revisa(this.quien + ', mueve', que, MUEVE);
    this.mov[que] = [...(this.mov[que] || []), ...revisaPuntos(this.quien, que, puntos)].sort((x, y) => x[0] - y[0]);
    return this;
  }
  valor(que, b) {
    return this.mov[que] ? curva(this.mov[que], b, que === 'pa' || que === 'pb') : undefined;
  } // lo que vale una automatización en el tiempo b
  // Corta el sonido a ritmo: patron como en ritmo()
  puerta(b, n, patron, o = {}) {
    const quien = this.quien + ', puerta', P = revisaDibujo(quien, patron, 'x123456789.');
    this.puertas.push({ b, n, patron: P, paso: 0.25, blando: 0.004, fondo: 0, ...revisa(quien, o, ['paso', 'blando', 'fondo']) });
    return this;
  }
  copia(de, n, a, o = {}) {
    const { v = 1, sube = 0 } = revisa(this.quien + ', copia', o, ['v', 'sube']);
    for (const e of this.ev.filter(e => e.b >= de - 1e-6 && e.b < de + n - 1e-6))
      this.ev.push({ ...e, b: e.b - de + a, v: e.v * v, m: e.m === null ? null : e.m + sube, liga: e.liga.map(([x, m]) => [x, m + sube]) });
    return this;
  }
}

class Cancion {
  constructor(o) {
    // { id, titulo, bpm, tiempos, cola, tono: { raiz, escala }, semilla }
    revisa('Cancion', o, ['id', 'titulo', 'bpm', 'tiempos', 'cola', 'tono', 'semilla', 'inicio']);
    Object.assign(this, { cola: 8, semilla: 1, inicio: 0.35 }, o);
    if (!(this.bpm > 0 && this.tiempos > 0)) throw new Error('Cancion: faltan bpm o tiempos');
    this.mt = (60 / this.bpm) * SR;
    this.N = Math.ceil((this.tiempos + this.cola) * this.mt);
    this.secciones = [];
    this.pistas = [];
    this.acs = [];
    this.fantasmas = [];
    this.mov = {};
    this.huecos = [];
    this.env = { eco: { ...ECO }, sala: { ...SALA }, salon: { ...SALON } };
    this.mas = { ...MAESTRA };
    this.agach = { dura: 0.62, fijo: 0.07, antes: 0.0025 };
    this.grupos = {
      bateria: { vol: 0, comprime: 0.25, satura: 0.1 },
      bajos: { vol: 0 },
      musica: { vol: 0 },
      efectos: { vol: 0 },
      libre: { vol: 0 }
    };
  }
  seccion(b, n, nom, melodia) {
    this.secciones.push({ b, n, nombre: nom, melodia: melodia ? [].concat(melodia) : [] });
    return this;
  }
  // Armonía: 'C:4 G/B:4 Am7:4 F:4' desde el tiempo b.
  armonia(b, texto) {
    let d = 4;
    for (const t of texto.split(/\s+/)) {
      if (!t || t === '|') continue;
      const [n, dd] = t.split(':');
      if (dd) d = numero(dd);
      this.acs.push({ ...acorde(n), b, d });
      b += d;
    }
    this.acs.sort((x, y) => x.b - y.b);
    return this;
  }
  acordeEn(b) {
    let r = null;
    for (const a of this.acs)
      if (a.b <= b + 1e-6) r = a;
      else break;
    if (!r) throw new Error(`No hay armonía en el tiempo ${b}: escribe c.armonia(...) antes de usar linea, acordes o arpegio`);
    return r;
  }
  pista(nom, instrumento, sonido = {}, mezcla = {}) {
    const p = new Pista(this, nom, instrumento, sonido, mezcla);
    this.pistas.push(p);
    return p;
  }
  // Batería completa de una vez: c.kit({ bombo: [{ tipo: 'seco' }, { vol: -1 }], caja: [...] })
  // -> { bombo, caja, palmada, plato, abierto, choque, tom }
  kit(o = {}) {
    const k = {}, piezas = ['bombo', 'caja', 'palmada', 'plato', 'abierto', 'choque', 'tom'];
    revisa('kit', o, piezas, 'la pieza');
    for (const i of piezas) k[i] = this.pista(i, i, ...(o[i] || []));
    return k;
  }
  eco(o) {
    Object.assign(this.env.eco, revisa('eco', o, Object.keys(ECO)));
    return this;
  }
  sala(o) {
    Object.assign(this.env.sala, revisa('sala', o, Object.keys(SALA)));
    return this;
  }
  salon(o) {
    Object.assign(this.env.salon, revisa('salon', o, Object.keys(SALA)));
    return this;
  }
  grupo(g, o) {
    this.grupos[g] = { vol: 0, ...this.grupos[g], ...revisa(`grupo '${g}'`, o, MEZCLA) };
    return this;
  }
  maestra(o) {
    Object.assign(this.mas, revisa('maestra', o, Object.keys(MAESTRA)));
    return this;
  }
  agachado(o) {
    Object.assign(this.agach, revisa('agachado', o, Object.keys(this.agach)));
    return this;
  } // dura: tiempos que tarda en volver
  fantasma(b, n, paso = 1, v = 1) {
    for (let t = b; t < b + n - 1e-6; t += paso) this.fantasmas.push([t, v]);
    return this;
  } // agacha la música sin que suene bombo
  mueve(que, puntos) {
    revisa('mueve', que, ['vol', 'pan', 'pa', 'pb']);
    this.mov[que] = [...(this.mov[que] || []), ...revisaPuntos('La canción', que, puntos)].sort((x, y) => x[0] - y[0]);
    return this;
  } // 'vol', 'pan', 'pa' o 'pb' de toda la mezcla
  hueco(b, n, resto = 0) {
    this.huecos.push([b, n, resto]);
    return this;
  } // silencio de golpe antes de un drop: corta también ecos y colas. Lo del grupo 'libre' sigue sonando

  // ---------- grabar
  dibuja(p, s, desde, hasta) {
    const evs = p.ev.filter(e => e.b + e.d > desde && e.b < hasta).sort((x, y) => x.b - y.b || (x.m || 0) - (y.m || 0)), I = p.I,
      guardado = new Map();
    let ant;
    evs.forEach((e, k) => {
      const i0 = Math.round(e.b * this.mt), az = azar(revuelve(`${this.semilla}/${p.nombre}/${Math.round(e.b * 960)}/${e.m}`));
      let q = { ...p.sonido, ...e.o };
      for (const x in q) if (typeof q[x] === 'function') q[x] = q[x](e.b, az);
      if (i0 >= this.N || e.v <= 0) return;
      if (I.g) {
        if (e.m !== null && I.sabe.includes('nota')) q.nota = e.m;
        const v = k % (I.variantes || 1), ll = JSON.stringify(q) + v;
        let x = guardado.get(ll);
        if (!x) {
          x = I.g(q, azar(revuelve(`${this.semilla}/${p.nombre}/${v}`)));
          guardado.set(ll, x);
        }
        const [gL, gR] = abre(q.pan || 0, e.v * dB(q.nivel || 0)), n = Math.min(x[0].length, this.N - i0);
        for (let i = 0; i < n; i++) {
          s.L[i0 + i] += x[0][i] * gL;
          s.R[i0 + i] += x[1][i] * gR;
        }
        return;
      }
      let n = Math.round((e.b + e.d) * this.mt) - i0;
      if (q.mono && k + 1 < evs.length && evs[k + 1].b > e.b) n = Math.min(n, Math.round(evs[k + 1].b * this.mt) - i0);
      const fr = {
        n: Math.max(32, n),
        v: e.v,
        k: e.k || 1,
        b: e.b,
        mt: this.mt,
        notas: [{ i: 0, m: e.m ?? 60 }, ...e.liga.map(([x, m]) => ({ i: Math.round(x * this.mt), m }))]
      };
      if (q.siempre && ant !== undefined) fr.desde = ant;
      ant = fr.notas[fr.notas.length - 1].m;
      I.f(s, i0, fr, q, az);
    });
    let a = 0, z = this.N;
    while (a < z && s.L[a] === 0 && s.R[a] === 0) a++;
    while (z > a && s.L[z - 1] === 0 && s.R[z - 1] === 0) z--;
    return [a, z];
  }
  curvaAgachado(desde, hasta) {
    // 1 normal, 0 agachado del todo; la misma para todas las pistas
    const g = new Float32Array(this.N).fill(1), { dura, fijo, antes } = this.agach, h = fijo * this.mt, D = dura * this.mt,
      A = Math.round(antes * SR), T = [...this.fantasmas];
    for (const p of this.pistas)
      if (p.mezcla.papel === 'bombo' && !p.mezcla.noAgacha) for (const e of p.ev) T.push([e.b, Math.min(1, e.v * 1.1)]);
    for (const [b, v] of T) {
      if (b < desde - 2 || b > hasta) continue;
      const c = Math.round(b * this.mt);
      for (let i = -A; i < D; i++) {
        const q = c + i;
        if (q < 0 || q >= this.N) continue;
        const u = i < 0 ? -i / A : i < h ? 0 : (i - h) / (D - h), x = 1 - v * (1 - (i < 0 ? u : 0.4 * u + 0.6 * suave(u)));
        if (x < g[q]) g[q] = x;
      }
    }
    return g;
  }
  canal(s, a, z, m, mov, puertas, agacha) {
    // cadena de una pista, en este orden
    if (m.ecual) ecualiza(s, a, z, m.ecual);
    if (m.satura) satura(s, a, z, m.satura, m.curva || 'cinta');
    if (m.densidad) densidad(s, a, z, m.densidad);
    if (m.comprime) comprime(s, a, z, m.comprime);
    if (m.rompe) rompe(s, a, z, m.rompe);
    if (m.engorda) engorda(s, a, z, m.engorda);
    if (m.gira) gira(s, a, z, m.gira);
    if (m.ancho !== undefined) ensancha(s, a, z, m.ancho);
    if (m.final) ecualiza(s, a, z, m.final);
    for (const [que, modo] of [
      ['pa', 2],
      ['pb', 0]
    ])
      if (mov[que]) {
        const e = new Float64Array(8), r = mov[que].reso || 0.15;
        let g = -1;
        for (let i = a; i < z; i += B) {
          const n = Math.min(B, z - i), g1 = gDe(curva(mov[que], (i + n) / this.mt, true));
          if (g < 0) g = gDe(curva(mov[que], i / this.mt, true));
          const l = s.L.subarray(i, i + n), d = s.R.subarray(i, i + n);
          svf(l, n, e, 0, g, g1, 1.8, modo);
          svf(l, n, e, 2, g, g1, 0.765 * (1 - r), modo);
          svf(d, n, e, 4, g, g1, 1.8, modo);
          svf(d, n, e, 6, g, g1, 0.765 * (1 - r), modo);
          g = g1;
        }
      }
    const P = 64,
      en = i => {
        const b = i / this.mt;
        return abre(mov.pan ? curva(mov.pan, b) : m.pan, dB(m.vol + (mov.vol ? curva(mov.vol, b) : 0)));
      };
    let [l0, r0] = en(a);
    for (let i = a; i < z; i += P) {
      const f = Math.min(z, i + P), [l1, r1] = mov.vol || mov.pan ? en(f) : [l0, r0];
      for (let j = i; j < f; j++) {
        const u = (j - i) / P;
        s.L[j] *= l0 + (l1 - l0) * u;
        s.R[j] *= r0 + (r1 - r0) * u;
      }
      l0 = l1;
      r0 = r1;
    }
    for (const q of puertas) {
      const i0 = Math.round(q.b * this.mt), n = Math.round(q.n * this.mt), w = Math.max(1, q.blando * SR);
      let v = null;
      for (let i = 0; i < n && i0 + i < z; i++) {
        const c = q.patron[Math.floor(i / (q.paso * this.mt)) % q.patron.length],
          meta = c === '.' ? q.fondo : c === 'x' ? 1 : Number(c) / 10;
        if (v === null) v = meta;
        v += ((meta - v) / w) * 3;
        const j = i0 + i;
        if (j >= a) {
          s.L[j] *= v;
          s.R[j] *= v;
        }
      }
    }
    if (m.agacha && agacha)
      for (let i = a; i < z; i++) {
        const g = 1 - m.agacha * (1 - agacha[i]);
        s.L[i] *= g;
        s.R[i] *= g;
      }
  }
  // o: { solo: [nombres], sin: [nombres], desde, hasta, informe, sinMaestra }. Devuelve { L, R, N, informe }
  graba(o = {}) {
    const N = this.N, desde = o.desde ?? 0, hasta = o.hasta ?? this.tiempos + this.cola, s = new Estereo(N), suma = new Estereo(N), G = {},
      E = { eco: new Estereo(N), sala: new Estereo(N), salon: new Estereo(N) }, agacha = this.curvaAgachado(desde, hasta),
      inf = { pistas: {} }, medir = o.informe;
    for (const g in this.grupos) G[g] = null;
    const nombres = this.pistas.map(p => p.nombre);
    for (const p of this.pistas) revisa(p.quien, p.mezcla.grupo, Object.keys(this.grupos), 'el grupo');
    for (const s of this.secciones) for (const n of s.melodia) revisa(`Sección «${s.nombre}»`, n, nombres, 'la pista');
    for (const p of this.pistas) {
      if (!p.ev.length || (o.solo && !o.solo.includes(p.nombre)) || (o.sin && o.sin.includes(p.nombre))) continue;
      const t0 = Date.now(), [a, z] = this.dibuja(p, s, desde, hasta);
      if (z <= a) continue;
      const m = p.mezcla, z2 = Math.min(N, z + (m.engorda || m.gira ? 1400 : 0));
      this.canal(s, a, z2, m, p.mov, p.puertas, agacha);
      const g = (G[m.grupo] ||= new Estereo(N));
      for (let i = a; i < z2; i++) {
        g.L[i] += s.L[i];
        g.R[i] += s.R[i];
      }
      for (const k in E) {
        const cte = m[k], mv = p.mov[k];
        if (!cte && !mv) continue;
        const e = E[k];
        if (mv)
          for (let i = a; i < z2; i += 64) {
            const c = curva(mv, i / this.mt), f = Math.min(z2, i + 64);
            for (let j = i; j < f; j++) {
              e.L[j] += s.L[j] * c;
              e.R[j] += s.R[j] * c;
            }
          }
        else
          for (let i = a; i < z2; i++) {
            e.L[i] += s.L[i] * cte;
            e.R[i] += s.R[i] * cte;
          }
      }
      if (medir)
        inf.pistas[p.nombre] = {
          e: trozosK(s.L, s.R),
          ms: Date.now() - t0,
          pico: niveles(s, a, z2).pico,
          esp: this.secciones.map(q => {
            const i = Math.round(q.b * this.mt), f = Math.round((q.b + q.n) * this.mt);
            return f <= a || i >= z2 ? null : espectro(s.L, s.R, i, f, false, 40);
          })
        };
      s.limpia(a, z2);
    }
    // ecos y salas: el eco también entra un poco en el salón; todo vuelve agachado por el bombo
    const vuelve = (e, v, ag) => {
      for (let i = 0; i < N; i++) {
        const g = v * (1 - ag * (1 - agacha[i]));
        suma.L[i] += e.L[i] * g;
        suma.R[i] += e.R[i] * g;
      }
    };
    eco(E.eco, N, this.env.eco, this.mt);
    for (let i = 0; i < N; i++) {
      E.salon.L[i] += E.eco.L[i] * this.env.eco.salon;
      E.salon.R[i] += E.eco.R[i] * this.env.eco.salon;
    }
    vuelve(E.eco, dB(this.env.eco.vol), this.env.eco.agacha);
    for (const k of ['sala', 'salon']) {
      reverbera(E[k], N, this.env[k]);
      if (medir) inf.pistas['(' + k + ')'] = { e: trozosK(E[k].L, E[k].R), ms: 0, pico: 0 };
      vuelve(E[k], dB(this.env[k].vol), this.env[k].agacha);
    }
    if (medir) inf.pistas['(eco)'] = { e: trozosK(E.eco.L, E.eco.R), ms: 0, pico: 0 };
    for (const g in G)
      if (G[g] && g !== 'libre') {
        const m = this.grupos[g];
        this.canal(G[g], 0, N, { pan: 0, ...m }, {}, [], null);
        for (let i = 0; i < N; i++) {
          suma.L[i] += G[g].L[i];
          suma.R[i] += G[g].R[i];
        }
      }
    this.canal(suma, 0, N, { vol: 0, pan: 0 }, this.mov, [], null);
    for (const [b, n, resto] of this.huecos) {
      const a = Math.round(b * this.mt), z = Math.round((b + n) * this.mt), w = Math.round(0.006 * SR), c = 90;
      for (let i = a; i < z; i++) {
        const v = resto + (1 - resto) * Math.max(0, 1 - (i - a) / w, 1 - (z - i) / c);
        suma.L[i] *= v;
        suma.R[i] *= v;
      }
    }
    if (G.libre) {
      const m = this.grupos.libre;
      this.canal(G.libre, 0, N, { pan: 0, ...m }, {}, [], null);
      for (let i = 0; i < N; i++) {
        suma.L[i] += G.libre.L[i];
        suma.R[i] += G.libre.R[i];
      }
    }
    const g = {
      L: suma.L,
      R: suma.R,
      N,
      a: Math.max(0, Math.round(desde * this.mt)),
      z: Math.min(N, Math.round(hasta * this.mt)),
      informe: inf
    };
    return o.sinMaestra ? g : this.remata(g, o.maestra);
  }
  remata(g, o = {}) {
    // pasa la maestra a una copia de la mezcla: { techo, lufs } cambian lo escrito en la canción
    const { a, z } = g, s = { L: g.L.slice(), R: g.R.slice() }, m = maestra(s, a, z, { ...this.mas, ...o });
    if (z >= this.N - 2) {
      const w = Math.round(0.5 * SR);
      for (let i = 0; i < w; i++) {
        const v = suave(i / w);
        s.L[z - 1 - i] *= v;
        s.R[z - 1 - i] *= v;
      }
    }
    return { ...g, ...s, informe: { ...g.informe, maestra: m } };
  }

  // ---------- lo que sale en el json: sacado de las notas de verdad
  datos() {
    const r = x => Math.round(x * 1000) / 1000,
      golpes = papel =>
        [
          ...new Set(
            this.pistas
              .filter(p => p.mezcla.papel === papel)
              .flatMap(p => p.ev.filter(e => e.v >= 0.2 && e.b < this.tiempos + this.cola).map(e => r(e.b)))
          )
        ].sort((a, b) => a - b),
      sueltas = e => [[0, e.m], ...e.liga].map(([x, m], i, L) => [r(e.b + x), m, r((i + 1 < L.length ? L[i + 1][0] : e.d) - x)]),
      // si dos suenan a la vez, la de arriba
      porTiempo = (a, b) => a[0] - b[0] || b[1] - a[1], una = L => L.sort(porTiempo).filter((x, i) => !i || x[0] !== L[i - 1][0]);
    const mel = [];
    for (const s of this.secciones) {
      const fin = s.b + s.n >= this.tiempos ? Infinity : s.b + s.n - 1e-6, ps = this.pistas.filter(p => s.melodia.includes(p.nombre));
      mel.push(...una(ps.flatMap(p => p.ev.filter(e => e.m !== null && e.b >= s.b - 1e-6 && e.b < fin).flatMap(sueltas))));
    } // la última sección se queda también con la nota final
    return {
      id: this.id,
      titulo: this.titulo,
      bpm: this.bpm,
      tiempos: this.tiempos,
      cola: this.cola,
      inicio: this.inicio,
      tono: this.tono,
      secciones: this.secciones.map(s => ({ b: s.b, n: s.n, nombre: s.nombre })),
      bombo: golpes('bombo'),
      caja: golpes('caja'),
      plato: golpes('plato'),
      melodia: una(mel),
      bajo: una(this.pistas.filter(p => p.mezcla.papel === 'bajo').flatMap(p => p.ev.filter(e => e.m !== null).flatMap(sueltas)))
    };
  }
}

module.exports = {
  Cancion, INSTRUMENTOS, SR, midi, nombre, hz, acorde, dB, enDB, lim, azar, fft, biquad, coefs, Estereo,
  lufs, ponderaK, trozosK, lufsDe, picoReal, espectro, CENTROS, OBJETIVO
};

if (require.main === module) {
  // node sinte.js: la ayuda es esta misma cabecera
  const lineas = require('fs').readFileSync(__filename, 'utf8').split('\n').slice(2);
  console.log(lineas.slice(0, lineas.findIndex(l => !l.startsWith('//'))).map(l => l.slice(3)).join('\n'));
}
