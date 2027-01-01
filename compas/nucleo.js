// Reglas de Compás. No dibuja ni suena: por eso se puede probar a solas con node.
//
// Unidades: el espacio en casillas y el tiempo en TIEMPOS DE LA CANCIÓN (un tiempo = 60 / bpm segundos).
// «y» crece hacia arriba y el suelo está en y = 0. La posición de todo es su centro.
// La «x» del personaje depende solo del tiempo, nunca de lo que haga quien juega: música y nivel no se separan.
(() => {
const PASOS = 120, DT = 1 / PASOS; // pasos por tiempo: divisible entre 2, 3, 4, 5, 6 y 8

const K = {
  g: 17.6, v0: 8.8, vmax: 15,       // un salto dura un tiempo justo y sube 2,2 casillas
  sube: .3,                         // si al borde de un bloque te faltan 0,3 casillas, te sube
  dentro: .2,                       // solo te estrellas si el muro llega casi al centro
  peligro: .8,                      // para los pinchos eres un 20 % más pequeño de lo que se ve
  memoria: .12, coyote: .08,        // margen para quien toca un pelín antes de caer o después del borde
  mini: .6,
  aire: { bajo: .75, salto: 1, alto: 1.5, cohete: 2 }, // tiempos en el aire de cada aro o trampolín
  invierte: 1.6                     // velocidad al darse la vuelta la gravedad: 3 casillas en medio tiempo
};
// r: medio lado. g: gravedad. techo: puede deslizarse por un techo sin estrellarse.
const FORMAS = {
  cubo: { r: .5, g: 17.6, vmax: 15, techo: false },
  nave: { r: .42, g: 0, arriba: 12, abajo: 10.5, vmax: 5.8, techo: true },
  bola: { r: .5, g: 12, vmax: 12, giro: 3, techo: true },       // cruza un pasillo de 4 casillas en medio tiempo
  platillo: { r: .45, g: 11.2, vmax: 9, aleteo: 5.6, techo: true }, // un toque por tiempo mantiene la altura
  onda: { r: .2, g: 0, techo: true },                           // diagonal exacta: una casilla arriba por cada una adelante
  rayo: { r: .45, g: 17.6, vmax: 15, techo: true }
};

const lim = (v, a, b) => v < a ? a : v > b ? b : v, suave = u => (u = lim(u, 0, 1), u * u * (3 - 2 * u));

// ---------- posición de un objeto en cada momento (todo lo que se mueve depende solo del tiempo)
function desvio(o, b) { // casillas que se aparta de su sitio
  let x = 0, y = 0; const m = o.mv, a = o.an, z = o.sal;
  if (m) {
    const u = b / m.per + (m.f || 0);
    if (m.c === 'orbita') { x += Math.cos(u * 6.283185307) * m.dx; y += Math.sin(u * 6.283185307) * m.dx; }
    else { let k; if (m.c === 'golpe') { const w = u - Math.floor(u); k = w < .5 ? suave(w / .14) : 1 - suave((w - .5) / .14); } else k = .5 - .5 * Math.cos(u * 6.283185307); x += m.dx * k; y += m.dy * k; }
  }
  if (a && b < a[1]) { const k = 1 - suave((b - a[0]) / (a[1] - a[0])); x += a[2] * k; y += a[3] * k; }
  if (z && b > z[0]) { const k = suave((b - z[0]) / (z[1] - z[0])); x += z[2] * k; y += z[3] * k; }
  return [x, y];
}
const quieto = o => !o.mv && !o.an && !o.sal;

// ---------- recorrido: de tiempos a casillas y al revés
function recorrido(vel) { // vel: [[tiempo, casillas por tiempo], ...]
  const t = []; let x = 0; vel.forEach(([b, v], i) => { if (i) x += (b - vel[i - 1][0]) * vel[i - 1][1]; t.push([b, x, v]); });
  const en = b => { let i = t.length - 1; while (i > 0 && t[i][0] > b + 1e-9) i--; return t[i]; };
  return { x: b => { const q = en(b); return q[1] + (b - q[0]) * q[2]; }, v: b => en(b)[2], b: x => { let i = t.length - 1; while (i > 0 && t[i][1] > x + 1e-9) i--; return t[i][0] + (x - t[i][1]) / t[i][2]; } };
}

// ---------- preparar un nivel: nv = { bpm, fin, vel, o: objetos, ev: cambios por tiempo }
// Objetos: t = 'bloque' | 'cuna' | 'pincho' | 'sierra' | 'aro' | 'tramp' | 'moneda' (el resto no choca). r = cuartos de vuelta.
const CHOCA = { bloque: 1, cuna: 1, pincho: 1, sierra: 1, aro: 1, tramp: 1, moneda: 1 };
function mete(nv, o) { // añade un objeto al índice por columnas, contando todo el sitio por el que se mueve
  if (!CHOCA[o.t]) return; if (o.t === 'moneda') o.m = nv.nMonedas++; let a = o.w / 2, c = a;
  if (o.mv) { if (o.mv.c === 'orbita') { a += Math.abs(o.mv.dx); c += Math.abs(o.mv.dx); } else { a += Math.max(0, -o.mv.dx); c += Math.max(0, o.mv.dx); } }
  for (const q of [o.an, o.sal]) if (q) { a += Math.max(0, -q[2]); c += Math.max(0, q[2]); }
  for (let i = Math.max(0, Math.floor(o.x - a - 1.2)); i <= Math.floor(o.x + c + 1.2); i++) { const c = nv.col[i] ||= []; c.push(o); if (o.t === 'cuna') c.cunas = 1; }
}
function prepara(nv) {
  const r = recorrido(nv.vel); nv.x = r.x; nv.v = r.v; nv.b = r.b; nv.ev.sort((a, b) => a.b - b.b); nv.col = []; nv.nMonedas = 0;
  nv.o.forEach((o, i) => { o.i = i; mete(nv, o); }); return nv;
}
function crea(nv) { if (!nv.col) prepara(nv); return { nv, s: { n: 0, iev: 0, y: .5, vy: 0, g: 1, forma: 'cubo', mini: 0, y0: 0, y1: null, suelo: true, sobre: -1, coy: 0, pend: 0, tp: 9, puls: false, usados: [], monedas: Array(nv.nMonedas).fill(0), gem: 0, rampa: 0, muerto: 0, causa: '', fin: 0, toques: 0, ev: [] } }; }
// personaje puesto en el tiempo b sin haber jugado lo anterior: con la forma y la gravedad que tocan, de pie sobre lo que haya debajo
function coloca(nv, b) {
  const m = crea(nv), s = m.s; s.n = Math.round(b * PASOS); while (s.iev < nv.ev.length && nv.ev[s.iev].b <= b + 1e-9) cambia(s, nv.ev[s.iev++]); s.ev.length = 0; s.vy = 0; const R = radio(s), x = nv.x(b); let y = s.g > 0 ? s.y0 + R : (s.y1 ?? 8) - R;
  for (let k = 0; k < 40; k++) { const o = (nv.col[Math.floor(x)] || []).find(o => o.t === 'bloque' && Math.abs(o.x - x) < o.w / 2 + R * .9 && Math.abs(o.y - y) < o.h / 2 + R - .01); if (!o) break; y = o.y + s.g * (o.h / 2 + R); } for (const o of nv.col[Math.floor(x)] || []) if (o.t === 'cuna' && (o.r < 2 ? 1 : -1) === s.g) { const a = apoyo(o, x - o.x, R), c = a && o.y + s.g * (a[0] - o.h / 2); if (a && (c - y) * s.g > 0 && (c - y) * s.g < o.h + 1) y = c; } s.y = s.y1 !== null && s.forma !== 'cubo' && s.forma !== 'bola' && s.forma !== 'rayo' ? (s.y0 + s.y1) / 2 : y; return m;
}
const clona = m => ({ nv: m.nv, s: { ...m.s, usados: m.s.usados.slice(), monedas: m.s.monedas.slice(), ev: [] } });
const radio = s => FORMAS[s.forma].r * (s.mini ? K.mini : 1);
const suena = (s, k, y, v, i) => { if (s.ev.length < 40) s.ev.push([k, y, v, i]); }; // sucesos para el dibujo y el sonido: qué, a qué altura, dato, objeto

function cambia(s, e) {
  if (e.k === 'forma') { s.forma = e.v; s.pend = 0; s.coy = 0; if (e.v === 'onda') s.vy = 0; else s.vy *= .5; }
  else if (e.k === 'grav') { const g = e.v || -s.g; if (g !== s.g) { s.g = g; s.vy *= .5; s.suelo = false; s.coy = 0; } }
  else if (e.k === 'mini') s.mini = e.v;
  else if (e.k === 'gemelo') s.gem = e.v;
  if (e.banda !== undefined) { s.y0 = e.banda ? e.banda[0] : 0; s.y1 = e.banda ? e.banda[1] : null; }
  suena(s, e.k, s.y, e.v);
}
// impulso que te deja en el aire «t» tiempos si vuelves a caer a la misma altura
const impulso = (s, t) => { const f = FORMAS[s.forma]; return t / 2 * (f.g || 11) * (s.mini ? .85 : 1); };
function activa(s, o, aro) { // un aro o un trampolín
  const k = o.k; s.usados.push(o.i); s.suelo = false; s.coy = 0; s.sobre = -1;
  if (k === 'azul') { s.g = -s.g; s.vy = -s.g * K.invierte; } else if (k === 'verde') { s.g = -s.g; s.vy = s.g * impulso(s, 1); } else if (k === 'negro') s.vy = -s.g * 14; else s.vy = s.g * impulso(s, K.aire[k]);
  suena(s, aro ? 'aro' : 'tramp', s.y, k, o.i);
}
const muere = (s, c) => { if (!s.muerto) { s.muerto = 1; s.causa = c; suena(s, 'muere', s.y, c); } };

// ---------- cuñas: bloques cortados en diagonal. r = esquina del ángulo recto: 0 abajo a la izquierda, 1 abajo a la derecha, 2 arriba a la derecha, 3 arriba a la izquierda
// Para algo redondo de radio R que se apoya en la diagonal: a qué distancia de la base queda su centro y cuánto sube por casilla. Las esquinas se doblan sin saltos.
function apoyo(o, dx, R) {
  const { w, h } = o, s = o.r === 1 || o.r === 2 ? 1 : -1, u = w / 2 + dx * s, L = Math.hypot(w, h); if (u > w + 1e-9 || u < -R * h / (L + w)) return null;
  if (u > w - R * h / L) { const k = Math.max(0, w - u), e = Math.sqrt(R * R - k * k); return [h + e, s * k / e]; } return [u * h / w + R * L / w, s * h / w];
}
const junto = (c, o, x) => c.t === 'cuna' && Math.abs(c.x - x) <= c.w / 2 && Math.abs(Math.abs(c.x - o.x) - (c.w + o.w) / 2) < .02 && Math.abs(c.r < 2 ? c.y + c.h / 2 - o.y - o.h / 2 : c.y - c.h / 2 - o.y + o.h / 2) < .02; // la cuña c acaba justo en el canto del bloque o
function diagonales(m, lista, x, b, R, antes) { // devuelve true si se estrella
  const { nv, s } = m, F = FORMAS[s.forma], v = nv.v(b - DT), A = [null, null];
  for (const o of lista) { if (o.t !== 'cuna') continue; const [mx, my] = quieto(o) ? [0, 0] : desvio(o, b), q = o.r < 2 ? 1 : -1, dx = x - o.x - mx, y = (s.y - o.y - my) * q + o.h / 2; // y: distancia del centro a la base
    if (s.forma === 'onda') { const a = apoyo(o, dx, R * .7); if (a && y < a[0] && y > -R * .7) return true; continue; }
    const a = apoyo(o, dx, R), lado = K.dentro * (s.mini ? K.mini : 1);
    if (!a) { if ((o.r === 0 || o.r === 3) && dx < -o.w / 2 && dx > -o.w / 2 - lado && y > -lado && y - R < o.h - K.sube && !lista.some(c => c.t === 'bloque' && Math.abs(c.x + c.w / 2 - o.x + o.w / 2) < .02 && Math.abs(c.y + q * c.h / 2 - o.y - q * o.h / 2) < .02)) return true; continue; } // la pared del lado recto
    if (y <= 0) { if (y > -R) { if (F.techo) { s.y = o.y + my - q * (o.h / 2 + R); if (s.vy * q > 0) s.vy = 0; if (s.g * q < 0) s.suelo = true; } else if (y > -lado) return true; } continue; } // por detrás, es un bloque
    if (q * s.g < 0 && !F.techo) { const c = apoyo(o, dx, lado); if (c && y < c[0]) return true; continue; }
    const k = q > 0 ? 0 : 1, vq = a[1] * v + (my - (quieto(o) ? 0 : desvio(o, b - DT)[1])) * q / DT; if (!A[k] || (a[0] - y) > A[k].falta) A[k] = { falta: a[0] - y, vq, o, q, m: a[1] };
  }
  for (const a of A) { if (!a) continue; const { falta, vq, o, q } = a, cae = q * s.g > 0;
    if (falta > 0) { if (falta > K.sube + Math.abs(vq) * DT + .05) return true; s.y += q * falta; if (s.vy * q < vq) s.vy = vq * q; }
    else if (cae && antes && -falta < Math.abs(vq) * DT * 2 + .02) { s.y += q * falta; s.vy = vq * q; } else continue; // pegado al bajar
    if (cae) { s.suelo = true; s.sobre = quieto(o) ? -1 : o.i; s.rampa = a.m * q; }
  }
  return false;
}

// ---------- un paso de tiempo. «pulsa»: el botón está apretado durante este paso
function paso(m, pulsa) {
  const { nv, s } = m; if (s.muerto || s.fin) return; const b0 = s.n * DT, b = ++s.n * DT, x = nv.x(b);
  while (s.iev < nv.ev.length && nv.ev[s.iev].b <= b0 + 1e-9) cambia(s, nv.ev[s.iev++]);
  const F = FORMAS[s.forma], R = radio(s), lista = nv.col[Math.floor(x)];
  // el botón: un toque sigue vivo mientras lo mantienes o un instante después de soltarlo
  if (pulsa && !s.puls) { s.pend = 1; s.tp = 0; s.toques++; } s.puls = pulsa; s.tp += DT; if (!pulsa && s.tp > K.memoria) s.pend = 0;
  if (s.suelo) s.coy = K.coyote; else s.coy -= DT;
  // la plataforma que pisas te lleva
  if (s.suelo && s.sobre >= 0 && !quieto(nv.o[s.sobre])) s.y += desvio(nv.o[s.sobre], b)[1] - desvio(nv.o[s.sobre], b0)[1];
  // aros: se activan tocando mientras los cruzas
  let hecho = false; if (s.pend && lista) for (const o of lista) if (o.t === 'aro' && !o.gem && !s.usados.includes(o.i)) { const [dx, dy] = desvio(o, b); if (Math.abs(o.x + dx - x) < 1.1 && Math.abs(o.y + dy - s.y) < 1.1) { activa(s, o, 1); s.pend = 0; hecho = true; break; } }
  // lo que hace el botón en cada forma
  if (!hecho) {
    if (s.forma === 'cubo') { if ((pulsa || s.pend) && s.coy > 0) { s.vy = s.g * K.v0 * (s.mini ? .75 : 1); s.pend = 0; s.coy = 0; s.suelo = false; suena(s, 'salto', s.y); } }
    else if (s.forma === 'nave') { s.vy = lim(s.vy + (pulsa ? F.arriba : -F.abajo) * s.g * DT, -F.vmax, F.vmax); }
    else if (s.forma === 'bola') { if (s.pend && s.coy > 0) { s.g = -s.g; s.vy = -s.g * F.giro; s.pend = 0; s.coy = 0; s.suelo = false; suena(s, 'vuelta', s.y); } }
    else if (s.forma === 'platillo') { if (s.pend) { s.vy = s.g * F.aleteo * (s.mini ? .85 : 1); s.pend = 0; s.suelo = false; suena(s, 'aleteo', s.y); } }
    else if (s.forma === 'rayo') { if (s.pend && s.coy > 0) { const y = enfrente(nv, s, x, b, R); if (y !== null) { const a = s.y; s.y = y; s.g = -s.g; s.vy = 0; s.pend = 0; s.coy = 0; suena(s, 'rayo', y, a); } } }
  }
  if (s.forma === 'onda') { s.vy = (pulsa ? 1 : -1) * s.g * nv.v(b0) * (s.mini ? 2 : 1); s.y += s.vy * DT; }
  else if (s.forma === 'nave') s.y += s.vy * DT;
  else { const g = F.g * s.g; s.y += s.vy * DT - g * DT * DT / 2; s.vy -= g * DT; if (s.vy * s.g < -F.vmax) s.vy = -F.vmax * s.g; }
  // suelo y techo del tramo
  const antes = s.suelo; s.suelo = false; s.sobre = -1; s.rampa = 0; const cae = s.vy;
  if (s.y - R <= s.y0 + 1e-6) { s.y = s.y0 + R; if (s.vy < 0) s.vy = 0; if (s.g > 0) s.suelo = true; }
  if (s.y1 !== null && s.y + R >= s.y1 - 1e-6) { s.y = s.y1 - R; if (s.vy > 0) s.vy = 0; if (s.g < 0) s.suelo = true; }
  if (lista) {
    for (const o of lista) { if (o.t !== 'bloque') continue; const [mx, my] = quieto(o) ? [0, 0] : desvio(o, b), dx = Math.abs(o.x + mx - x), dy = s.y - o.y - my, w = o.w / 2, h = o.h / 2; if (dx >= w + R - .001 || Math.abs(dy) > h + R + 1e-6 || dx > w && s.forma !== 'onda' && lista.some(c => junto(c, o, x))) continue;
      const vp = quieto(o) ? 0 : (my - desvio(o, b0)[1]) / DT, pies = dy * s.g - R, cabeza = dy * s.g + R, v = (s.vy - vp) * s.g;
      if (s.forma !== 'onda' && v <= 1e-6 && pies >= h - K.sube) { s.y = o.y + my + s.g * (h + R); s.vy = 0; s.suelo = true; s.sobre = o.i; continue; }
      if (F.techo && s.forma !== 'onda' && v >= -1e-6 && cabeza <= -h + K.sube) { s.y = o.y + my - s.g * (h + R); s.vy = 0; continue; }
      const d = s.forma === 'onda' ? R * .7 : K.dentro * (s.mini ? K.mini : 1); if (dx < w + d && Math.abs(s.y - o.y - my) < h + d) return muere(s, 'bloque');
    }
    if (lista.cunas && diagonales(m, lista, x, b, R, antes)) return muere(s, 'bloque');
    const Q = R * (s.forma === 'onda' ? .9 : K.peligro);
    for (let g = 0; g <= (s.gem && s.y1 !== null ? 1 : 0); g++) for (const o of lista) { if (o.t === 'bloque' || o.t === 'aro' || o.t === 'cuna' || g && o.t === 'tramp') continue; const [mx, my] = quieto(o) ? [0, 0] : desvio(o, b), dx = o.x + mx - x, dy = o.y + my - (g ? s.y0 + s.y1 - s.y : s.y); // g = 1: el gemelo, que va reflejado al otro lado
      if (o.t === 'pincho') { const c = o.hit; if (Math.abs(dx + c[0]) < c[2] + Q && Math.abs(dy + c[1]) < c[3] + Q) return muere(s, 'pincho'); }
      else if (o.t === 'sierra') { const ax = Math.max(0, Math.abs(dx) - Q), ay = Math.max(0, Math.abs(dy) - Q); if (ax * ax + ay * ay < (o.s * .84) ** 2) return muere(s, 'sierra'); }
      else if (o.t === 'tramp') { if (!o.gem && !s.usados.includes(o.i) && Math.abs(dx) < .4 + R && Math.abs(dy) < .22 + R) activa(s, o, 0); }
      else if (o.t === 'moneda') { if (!s.monedas[o.m] && Math.abs(dx) < .5 + R && Math.abs(dy) < .5 + R) { s.monedas[o.m] = 1; suena(s, 'moneda', o.y + my, o.m, o.i); } }
    }
  }
  if (s.suelo && !antes) suena(s, 'pisa', s.y, Math.abs(cae)); if (s.usados.length > 6) s.usados.splice(0, s.usados.length - 6);
  if (s.y > 60 || s.y < -20) return muere(s, 'fuera'); if (b >= nv.fin - 1e-9) { s.fin = 1; suena(s, 'fin', s.y); }
}
// la superficie que hay enfrente, para el rayo
function enfrente(nv, s, x, b, R) {
  const d = s.g; let y = d > 0 ? s.y1 : s.y0; for (const o of nv.col[Math.floor(x)] || []) { if (o.t !== 'bloque') continue; const [mx, my] = desvio(o, b); if (Math.abs(o.x + mx - x) >= o.w / 2 + R * .7) continue; const c = o.y + my - d * o.h / 2; if ((c - s.y) * d > R * .5 && (y === null || (c - y) * d < 0)) y = c; }
  for (const o of nv.col[Math.floor(x)] || []) { if (o.t !== 'cuna' || (o.r < 2 ? 1 : -1) === d) continue; const [mx, my] = desvio(o, b), a = apoyo(o, x - o.x - mx, R); if (!a) continue; const c = o.y + my + d * (o.h / 2 - a[0]) + d * R; if ((c - s.y) * d > R * .5 && (y === null || (c - y) * d < 0)) y = c; }
  return y === null ? null : y - d * R;
}

globalThis.Nucleo = { apoyo, K, PASOS, DT, FORMAS, prepara, mete, crea, coloca, clona, paso, desvio, quieto, radio, recorrido, lim, suave };
})();
