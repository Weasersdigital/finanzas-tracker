#!/usr/bin/env node
'use strict';
// GRABA: convierte una partitura en la canción del juego.
//
//   node graba.js c1                         graba canciones/c1.js, escribe ../musica/c1.mp3 y c1.json y comprueba todo
//   node graba.js c1 --png foto.png          lo mismo y además el dibujo de mide.js
//
// Para componer, sin tocar los archivos del juego (un tramo suena casi igual que dentro de la canción: la maestra mide lo que oye):
//   node graba.js c1 --wav prueba.wav --desde 64 --hasta 80      solo ese tramo, en un wav
//   node graba.js c1 --wav prueba.wav --solo voz,bombo           solo esas pistas (--sin: todas menos esas)
//   node graba.js c1 --pistas                                    volumen de cada pista por sección y si la melodía se oye sobre el resto
//
// El archivo lleva 0,1 s de silencio, la marca de sincronía (cinco muestras a 0,9), silencio hasta los 0,350 s y la música.
// La partitura exporta una función que devuelve una Cancion (ver la cabecera de sinte.js). Acaba con error si alguna comprobación falla.

const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const S = require('./sinte.js'), M = require('./mide.js');
const { SR, enDB } = S;
const INICIO = Math.round(0.35 * SR), MARCA = 4410; // muestras en las que empiezan la música y la marca
const LAME = 1 / 0.95; // el codificador baja siempre el volumen un 5 %: se sube antes lo mismo

// =====================================================================================================
// EL ARCHIVO
// =====================================================================================================
// Silencio, marca, silencio y música, con los dos canales intercalados
function conMarca(g, sube = 1) {
  const n = INICIO + (g.z - g.a), x = new Float32Array(2 * n);
  for (let i = MARCA; i < MARCA + 5; i++) x[2 * i] = x[2 * i + 1] = 0.9 * sube;
  for (let i = g.a, j = 2 * INICIO; i < g.z; i++, j += 2) {
    x[j] = g.L[i] * sube;
    x[j + 1] = g.R[i] * sube;
  }
  return Buffer.from(x.buffer);
}
function codifica(opciones, ruta, audio) {
  const entrada = ['-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-'];
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...entrada, ...opciones.split(' '), ruta], { input: audio, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('ffmpeg: ' + r.stderr);
}
const MP3 = '-c:a libmp3lame -b:a 160k -compression_level 2 -map_metadata -1 -id3v2_version 0 -write_id3v1 0';

// Energía: volumen de cada cuarto de tiempo comparado con el de los momentos fuertes de la canción (0 a 1)
function energias(a, t0, mt, tiempos) {
  const e = new Float64Array(a.n), y = new Float64Array(a.n), V = [];
  for (const x of [a.L, a.R]) {
    S.ponderaK(x, y);
    for (let i = 0; i < a.n; i++) e[i] += y[i] ** 2;
  }
  for (let q = 0; q < tiempos * 4; q++) {
    const i0 = Math.round(t0 + (q * mt) / 4), i1 = Math.min(a.n, Math.round(t0 + ((q + 1) * mt) / 4));
    let s = 0;
    for (let i = i0; i < i1; i++) s += e[i];
    V.push(Math.sqrt(s / Math.max(1, i1 - i0)));
  }
  const fuerte = [...V].sort((x, z) => x - z)[Math.floor(V.length * 0.93)];
  return V.map(v => redondea(Math.min(1, v / fuerte)));
}
const redondea = x => Math.round(x * 1000) / 1000;

// =====================================================================================================
// LO QUE SE PUEDE COMPROBAR EN LA PARTITURA SIN OÍR NADA
// =====================================================================================================
function revisaPartitura(c, d) {
  const avisos = new Set(), r2 = x => Math.round(x * 100) / 100, n = S.nombre;
  const clases = a => new Set([a.bajo, ...a.grados.map(g => (a.raiz + g) % 12)]);

  // --- la ficha: el juego necesita saber cómo se llama y en qué tono está
  if (!c.titulo) avisos.add('falta el titulo');
  if (!c.tono || !(c.tono.raiz >= 0 && c.tono.raiz < 12) || !Array.isArray(c.tono.escala))
    avisos.add('falta el tono: { raiz: de 0 (do) a 11 (si), escala: [semitonos desde la raíz] }');

  // --- estructura: las secciones van seguidas, en grupos de compases, y llenan la canción
  let b0 = 0;
  for (const s of c.secciones) {
    if (s.b !== b0 || s.n % 8) avisos.add(`sección «${s.nombre}»: empieza en ${s.b} y dura ${s.n}; van seguidas y en múltiplos de 8`);
    b0 = s.b + s.n;
  }
  if (b0 !== c.tiempos || c.tiempos % 16) avisos.add(`las secciones acaban en ${b0} y la canción en ${c.tiempos} (múltiplo de 16)`);

  // --- pistas: todas tienen algo que tocar y nada cae fuera de la canción
  for (const p of c.pistas) {
    if (!p.ev.length) avisos.add(`la pista «${p.nombre}» no tiene ninguna nota`);
    const fuera = p.ev.find(e => e.b < 0 || e.b >= c.tiempos + c.cola);
    if (fuera) avisos.add(`pista «${p.nombre}»: hay una nota en el tiempo ${r2(fuera.b)}, fuera de la canción`);
  }

  // --- melodía: en cada pulso cae en una nota del acorde, o resuelve por grado antes de un tiempo
  d.melodia.forEach(([b, m], i) => {
    if (Math.abs(b - Math.round(b)) > 0.01) return;
    const a = c.acordeEn(b), s = d.melodia[i + 1];
    if (clases(a).has(m % 12)) return;
    const paso = s ? Math.abs(s[1] - m) : 0;
    if (s && s[0] - b <= 1.01 && paso > 0 && paso <= 2 && clases(c.acordeEn(s[0])).has(s[1] % 12)) return;
    avisos.add(`melodía: ${n(m)} en el tiempo ${r2(b)} no es del acorde ${a.txt} ni resuelve`);
  });

  // --- bajo: cada acorde empieza con su fundamental o su quinta
  for (const a of c.acs) {
    const q = d.bajo.find(([b, , l]) => b + l > a.b + 0.05 && b < a.b + 1);
    if (q && ![a.raiz, a.bajo, (a.raiz + 7) % 12].includes(q[1] % 12))
      avisos.add(`bajo: ${n(q[1])} en el tiempo ${r2(q[0])} no es fundamental ni quinta de ${a.txt}`);
  }

  // --- choques: dos notas a un semitono (o a una octava y un semitono) más de un suspiro
  const notas = [];
  for (const p of c.pistas) {
    if (p.I.g || ['subida', 'bajada', 'inverso', 'caida', 'subgrave'].includes(p.instrumento)) continue;
    for (const e of p.ev) {
      if (e.m === null) continue;
      const pasos = [[0, e.m], ...e.liga]; // una nota ligada son varias seguidas
      pasos.forEach(([x, m], i) => notas.push({ p: p.nombre, b: e.b + x, f: e.b + (pasos[i + 1]?.[0] ?? e.d), m }));
    }
  }
  notas.sort((x, y) => x.b - y.b);
  for (let i = 0; i < notas.length; i++)
    for (let j = i + 1; j < notas.length && notas[j].b < notas[i].f; j++) {
      const x = notas[i], y = notas[j], q = Math.abs(x.m - y.m);
      if ((q === 1 || q === 13) && Math.min(x.f, y.f) - y.b > 0.3)
        avisos.add(`choque de semitono: ${x.p} ${n(x.m)} con ${y.p} ${n(y.m)} en el tiempo ${r2(y.b)}`);
    }
  return [...avisos];
}

// =====================================================================================================
// LA TABLA DE --pistas: para mezclar con la vista
// =====================================================================================================
function tablaPistas(c, g) {
  const P = SR / 10, sec = c.secciones, pistas = g.informe.pistas, T = [], der = (x, k) => String(x).padStart(k);
  const pot = (n, k, i) => Math.pow(10, (pistas[n].esp?.[k]?.[i] ?? -120) / 10); // energía de la pista n, en la sección k y la octava i
  const nota = c => (c >= 1000 ? c / 1000 + 'k' : c);

  T.push('LUFS por sección antes de la maestra'.padEnd(38) + sec.map(s => der(s.nombre.slice(0, 8), 9)).join(''));
  const fila = (n, e) => {
    const v = sec.map(s => S.lufsDe(e, Math.round((s.b * c.mt) / P), Math.round(((s.b + s.n) * c.mt) / P)));
    T.push(n.padEnd(38) + v.map(x => der(x < -60 ? '.' : x.toFixed(1), 9)).join(''));
  };
  for (const n in pistas) fila(n, pistas[n].e);
  fila('TODO', S.trozosK(g.L, g.R));

  T.push('', 'melodía frente a todo lo demás (dB; por encima de -3 se oye sin esfuerzo)   500   1k   2k   4k');
  sec.forEach((s, k) => {
    const suma = (mia, i) => Object.keys(pistas).reduce((t, n) => t + (s.melodia.includes(n) === mia ? pot(n, k, i) : 0), 1e-12);
    const v = [4, 5, 6, 7].map(i => 10 * Math.log10(suma(true, i) / suma(false, i)));
    if (s.melodia.length) T.push('  ' + s.nombre.padEnd(70) + v.map(x => der(x.toFixed(0), 5)).join(''));
  });

  sec.forEach((s, k) => { // quién pone la energía de cada octava: si dos pistas se reparten la misma, una tapa a la otra
    T.push('', `${s.nombre}: tanto por ciento de la energía de cada octava`.padEnd(54) + S.CENTROS.map(x => der(nota(x), 6)).join(''));
    const total = S.CENTROS.map((_, i) => Object.keys(pistas).reduce((t, n) => t + pot(n, k, i), 1e-12));
    for (const n in pistas) {
      const v = total.map((t, i) => (100 * pot(n, k, i)) / t);
      if (Math.max(...v) >= 3) T.push('  ' + n.padEnd(52) + v.map(x => der(x < 1 ? '.' : x.toFixed(0), 6)).join(''));
    }
  });
  return T.join('\n');
}

// =====================================================================================================
// LAS COMPROBACIONES DEL ENCARGO
// =====================================================================================================
function comprueba(R, avisos) {
  const t = R.total, b = R.bombo, de = r => R.secciones.filter(s => r.test(s.nombre));
  const drop = de(/drop/i), calma = de(/calma|pausa/i), subida = de(/subida/i);
  const media = (L, k) => L.reduce((s, x) => s + x[k], 0) / L.length;
  const salto = drop.length && calma.length ? Math.min(...drop.map(s => s.lufs)) - media(calma, 'lufs') : null;
  const crece = k => !drop.length || !subida.length || media(drop, k) > media(subida, k);
  const deMarca = R.marca === null ? null : ((R.marca - MARCA) / SR) * 1000; // milisegundos que se aparta de su sitio
  return [
    [Math.abs(t.lufs + 11) <= 1, `sonoridad ${t.lufs.toFixed(2)} LUFS (-11 ±1)`],
    [t.picoReal <= -1, `pico real ${t.picoReal.toFixed(2)} dBTP (≤ -1)`],
    [
      deMarca !== null && Math.abs(deMarca) < 1,
      deMarca === null ? 'no se encuentra la marca' : `marca a ${deMarca.toFixed(3)} ms de su sitio (< 1 ms)`
    ],
    [
      !b || (Math.abs(b.arranque) < 5 && b.peor < 5),
      b ? `bombo a ${b.arranque.toFixed(2)} ms, el peor a ${b.peor.toFixed(2)} ms (< 5 ms)` : 'sin bombo que medir'
    ],
    [t.corr > 0.2, `correlación ${t.corr.toFixed(2)} (> 0,2)`],
    [Math.abs(R.pend.m + 4.5) <= 2, `pendiente ${R.pend.m.toFixed(2)} dB por octava (-4,5 ±2)`],
    [t.continua < 0.002, `continua ${t.continua.toExponential(1)}`],
    [!R.chasquidos.some(x => x.suelto), 'sin chasquidos sueltos'],
    [!R.mudos.length, 'sin tramos mudos'],
    [
      salto === null || salto >= 5,
      salto === null ? 'no hay drop y calma que comparar' : `drop ${salto.toFixed(1)} LU por encima de la calma (≥ 5)`
    ],
    [crece('grave') && crece('agudo'), 'el drop tiene más graves y más agudos que la subida'],
    [!avisos.length, `partitura: ${avisos.length} avisos`]
  ];
}

// =====================================================================================================
// GRABAR
// =====================================================================================================
const t0 = Date.now(), reloj = () => ((Date.now() - t0) / 1000).toFixed(1) + ' s';

function ensaya(c, d, mezcla, op) { // un wav y cuatro números, sin tocar la carpeta del juego
  const g = c.remata(mezcla), m = g.informe.maestra, desde = op.desde ?? 0, hasta = op.hasta ?? c.tiempos + c.cola;
  console.log(`  sonoridad ${m.lufs.toFixed(1)}   pegamento ${m.pegado.toFixed(1)} dB   limitador ${m.limite.toFixed(1)} dB   ${reloj()}`);
  console.log(`  ecualización para llegar al balance pedido: ${m.ecual.map(v => v.toFixed(1)).join(' ')}`);
  if (op.wav) codifica('-c:a pcm_s16le', op.wav, conMarca(g));
  if (op.png) {
    const a = { L: g.L.slice(g.a, g.z), R: g.R.slice(g.a, g.z), n: g.z - g.a };
    const R = Object.assign(M.informe(a, null), { t0: -g.a, mt: c.mt, desde, hasta });
    M.dibuja(op.png, a, R, { ...d, secciones: d.secciones.filter(s => s.b >= desde && s.b < hasta) });
  }
}

function publica(c, d, mezcla, op, avisos) {
  const carpeta = path.join(__dirname, '..', 'musica'), mp3 = path.join(carpeta, c.id + '.mp3');
  const entero = b => p => p.mezcla.papel !== 'bombo' || !(p.valor('pa', b) > 45 || p.valor('pb', b) < 500);
  const bombos = d.bombo.filter(b => c.pistas.every(entero(b))); // filtrar un golpe le cambia la forma: esos no sirven para medir
  let techo = c.mas.techo, a, R;
  for (let v = 0; v < 5; v++) { // codificar mueve los picos: se baja el techo hasta que, ya decodificado, no pasen de -1 dB
    const g = c.remata(mezcla, { techo }), m = g.informe.maestra;
    codifica(MP3, mp3, conMarca(g, LAME));
    a = M.decodifica(mp3);
    R = M.informe(a, d, { bombos });
    const pico = R.total.picoReal, lufs = R.total.lufs, eq = m.ecual.map(x => x.toFixed(1)).join(' ');
    console.log(`  techo ${techo.toFixed(2)}: ${lufs.toFixed(2)} LUFS, pico real ${pico.toFixed(2)} dB, ecualización ${eq}   ${reloj()}`);
    if (pico <= -1.02) break;
    techo -= pico + 1.25;
  }
  d.energia = energias(a, R.t0, R.mt, c.tiempos + c.cola);
  for (const s of d.secciones) {
    const v = d.energia.slice(s.b * 4, (s.b + s.n) * 4);
    s.energia = redondea(v.reduce((x, y) => x + y, 0) / v.length);
  }
  const campos = Object.keys(d).map(k => `"${k}": ${JSON.stringify(d[k] ?? null)}`);
  fs.writeFileSync(path.join(carpeta, c.id + '.json'), `{\n${campos.join(',\n')}\n}\n`);
  if (op.png) M.dibuja(op.png, a, R, d);
  console.log(M.texto(R) + '\n');
  const P = comprueba(R, avisos), bien = P.every(x => x[0]);
  for (const [si, texto] of P) console.log((si ? '  bien   ' : '  FALLA  ') + texto);
  console.log(`${bien ? 'TODO BIEN' : 'HAY FALLOS'}: ${mp3} (${(fs.statSync(mp3).size / 1024).toFixed(0)} KB) en ${reloj()}`);
  return bien;
}

function lee(args) { // la línea de órdenes: { cancion, png, wav, desde, hasta, solo, sin, pistas }
  const op = {}, sabe = ['png', 'wav', 'desde', 'hasta', 'solo', 'sin', 'pistas'];
  for (let i = 0; i < args.length; i++) {
    const nombre = args[i].replace(/^--/, '');
    if (nombre === args[i]) op.cancion = nombre;
    else if (!sabe.includes(nombre)) throw new Error(`No existe la opción ${args[i]}. Hay: --${sabe.join(' --')}`);
    else op[nombre] = nombre === 'pistas' ? true : args[++i];
  }
  for (const k of ['desde', 'hasta']) if (op[k] !== undefined) op[k] = Number(op[k]);
  for (const k of ['solo', 'sin']) if (op[k] !== undefined) op[k] = op[k].split(',').map(n => n.trim());
  return op;
}

function carga(cancion) { // la partitura ya montada
  const ruta = path.resolve(__dirname, 'canciones', cancion + '.js');
  if (!fs.existsSync(ruta)) throw new Error('No existe ' + ruta);
  try {
    return require(ruta)();
  } catch (e) { // algo mal escrito: qué es y en qué línea, sin el resto de la traza
    const donde = String(e.stack).split('\n').find(l => l.includes(ruta)) || '';
    throw new Error(`La partitura no se puede tocar. ${e.message}\n  ${donde.trim()}`);
  }
}

function principal(args) { // devuelve si todo ha ido bien
  const op = lee(args);
  if (!op.cancion) {
    const ayuda = fs.readFileSync(__filename, 'utf8').split('\n').slice(2, 15);
    console.log(ayuda.map(l => l.slice(3)).join('\n'));
    return false;
  }
  const c = carga(op.cancion), nombres = c.pistas.map(p => p.nombre), ensayo = op.wav || op.solo || op.sin || op.desde || op.hasta;
  const rara = [...(op.solo || []), ...(op.sin || [])].find(n => !nombres.includes(n));
  if (rara) throw new Error(`No hay ninguna pista que se llame «${rara}». Hay: ${nombres.join(', ')}`);
  if (!ensayo && !op.pistas && c.id !== path.basename(op.cancion)) // escribiría encima de otra canción
    throw new Error(`La partitura ${op.cancion}.js dice que su id es «${c.id}»: tienen que ser iguales`);

  const d = c.datos(), avisos = revisaPartitura(c, d);
  console.log(`«${c.titulo}»: ${c.pistas.reduce((s, p) => s + p.ev.length, 0)} notas y golpes en ${c.pistas.length} pistas`);
  for (const x of avisos.slice(0, 20)) console.log('  AVISO ' + x);
  if (avisos.length > 20) console.log(`  ... y ${avisos.length - 20} avisos más`);
  const mezcla = c.graba({ sinMaestra: true, informe: !!op.pistas, solo: op.solo, sin: op.sin, desde: op.desde, hasta: op.hasta });
  console.log(`  mezcla lista en ${reloj()}`);
  if (op.pistas) console.log(tablaPistas(c, mezcla));
  if (ensayo) ensaya(c, d, mezcla, op);
  return ensayo || op.pistas ? true : publica(c, d, mezcla, op, avisos);
}

try {
  process.exitCode = principal(process.argv.slice(2)) ? 0 : 1;
} catch (e) {
  console.log(e.constructor === Error ? e.message : e.stack); // los avisos propios, sin traza; lo inesperado, con ella
  process.exitCode = 1;
}
