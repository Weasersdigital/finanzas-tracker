// Reglas del juego, sin nada de dibujo: así se puede probar a solas con node.
// Unidades: casillas y segundos. «y» crece hacia abajo; la «y» de un personaje es la de sus pies.
{
const K = { dt: 1 / 120, andar: 5.5, correr: 9.5, alto: 4.2, sube: .42, cae: 1.5, suelta: 3, max: 17, acel: 26, acelAire: 21, frena: 24, derrape: 46, coyote: .1, memoria: .12, fogonazo: 17.5, rebote: 27.5 };
K.g = 2 * K.alto / K.sube ** 2; K.v0 = K.g * K.sube;
const AIRE = 0, SUELO = 1, CAJA = 2, CANTARO = 3, TABLON = 4, PUAS = 5, CUERDA = 6;
const lim = (v, a, b) => v < a ? a : v > b ? b : v, hacia = (v, o, d) => v < o ? Math.min(o, v + d) : Math.max(o, v - d);

// ---------- construir un nivel
function crea(def) {
  const n = { W: def.W, H: def.H || 15, tema: def.tema, nombre: def.nombre, tiempo: def.tiempo, agua: def.agua ?? 13.9, zonas: def.zonas || [{ x0: 0, x1: def.W }], jefe: def.jefe }, g = new Uint8Array(n.W * n.H), d = { q: [], e: [], faroles: [], botes: [], plat: [], pozos: [], cant: {}, fin: null, ini: [3, 11] };
  const pon = (x, y, w, h, t) => { for (let j = Math.max(0, y); j < Math.min(n.H, y + h); j++) for (let i = x; i < x + w; i++) if (i >= 0 && i < n.W) g[j * n.W + i] = t; };
  def.hace({
    S: (x, w, y = 11, h = n.H) => pon(x, y, w, Math.min(h, n.H - y), SUELO), vacia: (x, y, w, h) => pon(x, y, w, h, AIRE), C: (x, y, w = 1, h = 1) => pon(x, y, w, h, CAJA), T: (x, y, w) => pon(x, y, w, 1, TABLON), K: (x, y, w) => pon(x, y, w, 1, CUERDA), U: (x, y, w) => pon(x, y, w, 1, PUAS),
    J: (x, y, que = 'chispas') => { pon(x, y, 1, 1, CANTARO); d.cant[x + ',' + y] = que; },
    Q: (x, y, w = 1, arco = 0) => { for (let i = 0; i < w; i++) d.q.push([x + .5 + i, y + .5 - arco * Math.sin(Math.PI * (i + .5) / w)]); },
    E: (k, x, y = 11, o = {}) => d.e.push({ k, x: x + .5, y, ...o }), F: (x, y = 11) => d.faroles.push([x + .5, y]), B: (x, y) => d.botes.push([x + .5, y + .5]),
    P: (x, y, w, dx, dy, per, fase = 0) => d.plat.push({ x, y, w, dx, dy, per, fase }), pozo: (x, y, a, b) => d.pozos.push({ x: x + 1, y, a: a + 1, b }), fin: (x, y = 11) => { d.fin = [x + .5, y]; }, ini: (x, y) => { d.ini = [x, y]; }
  });
  n.d = d; n.g = g; return { n, s: estado(n) };
}
const TAM = { gota: [.8, .85], caracol: [1.15, .95], polilla: [1, .8], erizo: [1.1, .75], anguila: [.7, 2.4], campanon: [3, 2.9], onda: [.6, .55], chorro: [.7, .3] };
const bicho = o => ({ vx: 0, vy: 0, dir: -1, t: 0, vivo: true, w: TAM[o.k][0], h: TAM[o.k][1], x0: o.x, y0: o.y, ...o });
const jugador = (x, y) => ({ x, y, vx: 0, vy: 0, w: .74, h: .8, dir: 1, suelo: false, coyote: 0, mem: 0, llama: 0, inv: 0, destello: 0, fog: false, reb: false, sostiene: false, plat: -1, agacha: false, sAnt: false, cAnt: false, derrapa: false, cadena: 0, tira: 0 });
function estado(n) { return { t: 0, reloj: n.tiempo, p: jugador(n.d.ini[0], n.d.ini[1]), g: n.g.slice(), q: n.d.q.map(() => 1), e: n.d.e.map(bicho), faroles: n.d.faroles.map(() => false), botes: n.d.botes.map(() => false), bolas: [], cosas: [], chispas: 0, ult: -1, muerto: 0, fin: 0, jefe: null, zona: 0, pozo: 0, ev: [], sem: 7, muertes: 0, sinReloj: false, eterna: false }; }
const azar = s => (s.sem = (s.sem * 16807) % 2147483647) / 2147483647;
const clona = m => ({ n: m.n, s: structuredClone(m.s) });

// ---------- choques
const casilla = (m, x, y) => { const z = m.n.zonas[m.s.zona]; if (x < z.x0 || x >= z.x1) return SUELO; if (y < 0 || y >= m.n.H) return AIRE; return m.s.g[y * m.n.W + x]; };
const duro = t => t === SUELO || t === CAJA || t === CANTARO;
const libre = (m, x, y, w, h) => { for (let j = Math.floor(y - h + .01); j <= Math.floor(y - .01); j++) for (let i = Math.floor(x - w / 2 + .001); i <= Math.floor(x + w / 2 - .001); i++) if (duro(casilla(m, i, j))) return false; return true; };
const posPlat = (q, t) => { const k = .5 - .5 * Math.cos(6.283185 * (t / q.per + q.fase)); return [q.x + q.dx * k, q.y + q.dy * k]; };
function mueve(m, o, dt, P) { // devuelve contra qué ha chocado
  const r = { muro: 0, techo: null, cuerda: 0 }, h = o.h, hw = o.w / 2; let x = o.x + o.vx * dt;
  if (o.vx && !libre(m, x, o.y, o.w, h)) { const borde = Math.ceil(o.y - 1e-4) - 1; // trepa un escalón mínimo al rozar una esquina
    if (P && !o.suelo && o.vy > -4 && o.y - borde < .3 && libre(m, x, borde, o.w, h)) { o.y = borde; o.vy = Math.min(o.vy, 0); } else { x = o.vx > 0 ? Math.floor(x + hw) - hw - .001 : Math.ceil(x - hw) + hw + .001; if (!libre(m, x, o.y, o.w, h)) x = o.x; r.muro = Math.sign(o.vx); o.vx = 0; } }
  o.x = x; const y0 = o.y; let y = y0 + o.vy * dt; const a = Math.floor(x - hw + .001), b = Math.floor(x + hw - .001); o.suelo = false; if (P) o.plat = -1;
  if (o.vy >= 0) {
    const f = Math.floor(y); let pisa = false; for (let i = a; i <= b; i++) { const t = casilla(m, i, f); if (duro(t) || ((t === TABLON || t === CUERDA) && y0 <= f + .02 && !(o.baja > 0))) { if (t === CUERDA) r.cuerda = 1; else pisa = true; } }
    if ((pisa || r.cuerda) && y >= f && y0 <= f + .3) { y = f; if (pisa) r.cuerda = 0; r.vy = o.vy; o.vy = 0; o.suelo = true; }
    m.n.d.plat.forEach((q, i) => { const [px, py] = posPlat(q, m.s.t), [, pa] = posPlat(q, m.s.t - dt); if (!o.suelo && x + hw > px && x - hw < px + q.w && y0 <= pa + .06 && y >= py - .02 && !(o.baja > 0)) { y = py; r.vy = o.vy; o.vy = 0; o.suelo = true; if (P) o.plat = i; else o.x += posPlat(q, m.s.t)[0] - posPlat(q, m.s.t - dt)[0]; } });
  } else if (!libre(m, x, y, o.w, h)) {
    let ok = false; if (P) for (let k = .04; k <= .34 && !ok; k += .05) for (const s of [1, -1]) if (libre(m, x + k * s, y, o.w, h) && libre(m, x + k * s, y0, o.w, h)) { o.x = x + k * s; ok = true; break; } // si rozas una esquina con la cabeza, te aparta
    if (!ok) { const f = Math.floor(y - h + .01); let c = null; for (let i = a; i <= b; i++) if (duro(casilla(m, i, f)) && (c === null || Math.abs(i + .5 - x) < Math.abs(c + .5 - x))) c = i; r.techo = c === null ? null : [c, f]; y = f + 1 + h; if (!libre(m, x, y, o.w, h)) y = y0; o.vy = 1; }
  }
  o.y = y; return r;
}
const ev = (s, k, x, y, v) => { if (s.ev.length < 60) s.ev.push([k, x, y, v]); };
const toca = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && a.y > b.y - b.h && b.y > a.y - a.h;

// ---------- golpes y premios
function altura(m) { const p = m.s.p, h = p.llama && !p.agacha ? 1.25 : .8; if (h > p.h && !libre(m, p.x, p.y, p.w, h)) return; p.h = h; }
function golpe(m, fuerte) { const s = m.s, p = s.p; if (!fuerte && (p.inv > 0 || p.destello > 0 || s.fin)) return; if (!fuerte && s.eterna) { p.inv = 1.4; ev(s, 'golpe', p.x, p.y); return; } if (fuerte || !p.llama) { s.muerto = .9; ev(s, 'muere', p.x, p.y); return; } p.llama--; p.inv = 1.6; p.vy = -8; p.vx = -p.dir * 4; ev(s, 'golpe', p.x, p.y); }
function rompe(m, x, y) {
  const s = m.s, i = y * m.n.W + x, t = s.g[i]; if (t === CAJA) { if (!s.p.llama) { ev(s, 'toc', x + .5, y + .5); return; } s.g[i] = AIRE; ev(s, 'caja', x + .5, y + .5); }
  else if (t === CANTARO) { s.g[i] = AIRE; const q = m.n.d.cant[x + ',' + y]; ev(s, 'cantaro', x + .5, y + .5); if (q === 'chispas') { s.chispas += 5; ev(s, 'chispa', x + .5, y, 5); } else s.cosas.push({ k: q === 'sal' && !s.p.llama ? 'pina' : q, x: x + .5, y: y + .9, vx: 0, vy: -9, w: .7, h: .7, t: 0 }); }
}
function aviva(m, k) { const s = m.s, p = s.p; if (k === 'rayo') p.destello = 10; else p.llama = Math.max(p.llama, k === 'sal' ? 2 : 1); altura(m); ev(s, 'aviva', p.x, p.y - .6, k); }
function enciende(m, i) { const s = m.s; if (s.faroles[i]) return; s.faroles[i] = true; s.chispas = Math.max(s.chispas, 3); ev(s, 'farol', ...m.n.d.faroles[i]); }
function mata(m, e, pts = 1) { e.vivo = false; m.s.chispas += pts; ev(m.s, 'plas', e.x, e.y - e.h / 2, pts); }
function vuelve(m) { // al último farol; los enemigos vuelven a su sitio
  const s = m.s, n = m.n, [x, y] = s.ult >= 0 ? n.d.faroles[s.ult] : n.d.ini; s.p = jugador(x, y); s.e = n.d.e.map(bicho); s.bolas = []; s.cosas = []; s.muerto = 0; s.muertes++; s.zona = Math.max(0, n.zonas.findIndex(z => x >= z.x0 && x < z.x1)); if (s.reloj < 60) s.reloj = 120; for (let i = 0; i < n.g.length; i++) if (n.g[i] === CANTARO || n.g[i] === CAJA || n.jefe) s.g[i] = n.g[i]; s.jefe = null; s.chispas = Math.max(s.chispas, 3);
}

// ---------- un paso de tiempo
function paso(m, I) {
  const s = m.s, n = m.n, p = s.p, dt = K.dt; s.t += dt;
  if (s.fin) { s.fin += dt; return; }
  if (s.muerto > 0) { s.muerto -= dt; if (s.muerto <= 0) vuelve(m); return; }
  if (s.pozo > 0) { s.pozo -= dt; if (s.pozo <= .35 && s.va) { p.x = s.va[0]; p.y = s.va[1]; p.vx = p.vy = 0; s.zona = n.zonas.findIndex(z => p.x >= z.x0 && p.x < z.x1); s.va = null; } return; }
  if (!s.sinReloj && !s.jefe) { const a = s.reloj; s.reloj -= dt; if (a > 30 && s.reloj <= 30) ev(s, 'prisa'); if (s.reloj <= 0) return golpe(m, true); }
  p.inv -= dt; p.destello -= dt; p.baja = (p.baja || 0) - dt; p.tira -= dt;
  // plataforma que te lleva
  if (p.plat >= 0) { const q = n.d.plat[p.plat], a = posPlat(q, s.t - dt), b = posPlat(q, s.t), nx = p.x + b[0] - a[0]; if (libre(m, nx, p.y + b[1] - a[1], p.w, p.h)) { p.x = nx; p.y += b[1] - a[1]; } }
  const pulsa = I.salto && !p.sAnt, lanza = I.corre && !p.cAnt; p.sAnt = I.salto; p.cAnt = I.corre; const quiere = (I.de ? 1 : 0) - (I.iz ? 1 : 0), antes = p.suelo;
  p.agacha = p.suelo ? !!I.ab : p.agacha && !!I.ab; altura(m);
  // correr, frenar y derrapar
  const top = I.corre ? K.correr : K.andar, dir = p.agacha && p.suelo ? 0 : quiere; p.derrapa = p.suelo && dir && dir * p.vx < -2;
  if (dir) { const ac = p.suelo ? p.derrapa ? K.derrape : Math.abs(p.vx) > top ? 10 : K.acel : K.acelAire; p.vx = hacia(p.vx, dir * top, ac * dt); p.dir = dir; } else if (p.suelo) p.vx = hacia(p.vx, 0, K.frena * dt); else p.vx = hacia(p.vx, 0, 5 * dt);
  // salto
  p.coyote = p.suelo ? K.coyote : p.coyote - dt; p.mem = pulsa ? K.memoria : p.mem - dt;
  if (p.suelo && I.ab) { const z = n.d.pozos.find(z => Math.abs(z.x - p.x) < .7 && Math.abs(z.y - p.y) < .1); if (z) { s.pozo = .7; s.va = [z.a, z.b]; ev(s, 'pozo', p.x, p.y); return; } }
  if (p.mem > 0 && p.coyote > 0) {
    if (I.ab && p.suelo && [0, 1].some(k => [TABLON, CUERDA].includes(casilla(m, Math.floor(p.x - .2 + k * .4), Math.floor(p.y + .1))))) { p.baja = .2; p.mem = 0; }
    else { p.vy = -K.v0 * (.95 + .05 * lim((Math.abs(p.vx) - K.andar) / 4, 0, 1)); p.mem = p.coyote = 0; p.sostiene = true; p.reb = false; p.suelo = false; ev(s, 'salto', p.x, p.y); }
  } else if (pulsa && !p.suelo && !p.fog && s.chispas >= 3) { // fogonazo, salvo que estés a punto de pisar
    let cerca = false; if (p.vy > 0) for (let k = .1; k < p.vy * K.memoria + .2; k += .25) { const t = casilla(m, Math.floor(p.x), Math.floor(p.y + k)); if (duro(t) || t === TABLON || t === CUERDA) cerca = true; for (const q of n.d.plat) { const a = posPlat(q, s.t); if (p.x > a[0] - .3 && p.x < a[0] + q.w + .3 && a[1] >= p.y && a[1] < p.y + k) cerca = true; } }
    if (!cerca) { s.chispas -= 3; p.fog = true; p.vy = -K.fogonazo; p.sostiene = false; p.reb = true; p.mem = 0; ev(s, 'fogonazo', p.x, p.y); }
  }
  if (!I.salto) p.sostiene = false;
  let g = K.g; if (p.vy > 0) g *= K.cae; else if (!p.sostiene && !p.reb) g *= K.suelta; if (p.sostiene && Math.abs(p.vy) < 2) g *= .5; p.vy = Math.min(K.max, p.vy + g * dt);
  const r = mueve(m, p, dt, true);
  if (r.techo) { rompe(m, ...r.techo); ev(s, 'techo', p.x, p.y - p.h); }
  if (r.cuerda) { const alto = I.salto; p.vy = alto ? -K.rebote : -14; p.suelo = false; p.reb = true; p.fog = false; p.coyote = p.mem = 0; ev(s, 'cuerda', p.x, p.y, alto); }
  if (p.suelo) { if (!antes) ev(s, 'pisa', p.x, p.y, r.vy); p.fog = false; p.reb = false; p.cadena = 0; }
  // púas, agua y salidas
  const tp = casilla(m, Math.floor(p.x), Math.floor(p.y - .05)); if (tp === PUAS && p.y % 1 > .35 || casilla(m, Math.floor(p.x), Math.floor(p.y + .02)) === PUAS && p.suelo) golpe(m);
  if (p.y > n.agua + .6) { ev(s, 'agua', p.x, n.agua); return golpe(m, true); }
  n.d.q.forEach((q, i) => { if (s.q[i] && Math.abs(q[0] - p.x) < .75 && q[1] > p.y - p.h - .45 && q[1] < p.y + .4) { s.q[i] = 0; s.chispas++; ev(s, 'chispa', q[0], q[1], 1); } });
  n.d.botes.forEach((q, i) => { if (!s.botes[i] && Math.abs(q[0] - p.x) < .85 && Math.abs(q[1] - p.y + p.h / 2) < 1) { s.botes[i] = true; ev(s, 'bote', q[0], q[1], i); } });
  n.d.faroles.forEach((f, i) => { if (Math.abs(f[0] - p.x) < .8 && p.y <= f[1] + .1 && p.y > f[1] - 2.4) { enciende(m, i); s.ult = i; } });
  if (n.d.fin && (!n.jefe || s.jefe === 'vencido') && Math.abs(n.d.fin[0] - p.x) < .9 && p.y > n.d.fin[1] - 3 && p.y <= n.d.fin[1] + .1) { s.fin = .001; ev(s, 'fin', ...n.d.fin); return; }
  for (const c of s.cosas) { c.t += dt; c.vy = Math.min(12, c.vy + 30 * dt); if (c.suelo) c.vx *= .9; mueve(m, c, dt); if (c.t > .25 && toca(c, p)) { c.fuera = true; aviva(m, c.k); } if (c.y > n.agua + 1) c.fuera = true; } s.cosas = s.cosas.filter(c => !c.fuera);
  // bolas de sal
  if (lanza && p.llama === 2 && s.bolas.length < 2 && p.tira <= 0) { p.tira = .18; s.bolas.push({ x: p.x + p.dir * .5, y: p.y - .5, vx: p.dir * 13, vy: 2, w: .36, h: .36, t: 0 }); ev(s, 'bola', p.x, p.y); }
  for (const b of s.bolas) { b.t += dt; b.vy += 42 * dt; const d = b.vx, q = mueve(m, b, dt); if (b.suelo || q.cuerda) b.vy = -9; if (q.muro || b.t > 2.2) b.fuera = true; b.vx = d; n.d.faroles.forEach((f, i) => { if (Math.abs(f[0] - b.x) < .6 && b.y < f[1] && b.y > f[1] - 2.2) enciende(m, i); }); for (const e of s.e) if (e.vivo && !b.fuera && toca(b, e) && !['campanon', 'onda', 'chorro'].includes(e.k)) { b.fuera = true; if (e.k === 'erizo') ev(s, 'toc', e.x, e.y); else mata(m, e); } if (b.fuera) ev(s, 'sal', b.x, b.y); }
  s.bolas = s.bolas.filter(b => !b.fuera);
  for (const e of s.e) if (e.vivo && Math.abs(e.x - p.x) < 22 && Math.abs(e.y - p.y) < 16 && !s.muerto) BICHO[e.k](m, e, dt);
  s.e = s.e.filter(e => e.vivo || !e.suelto);
  if (n.jefe && !s.jefe && p.suelo && p.y <= n.jefe.y + .1) { s.jefe = 'lucha'; for (const [x, w] of n.jefe.cierra) for (let i = x; i < x + w; i++) s.g[n.jefe.y * n.W + i] = SUELO; s.e.push(bicho({ k: 'campanon', x: p.x < 14 ? 21 : 7, y: n.jefe.y, modo: 'avisa', vida: 3, dir: p.x < 14 ? -1 : 1, suelto: true })); ev(s, 'jefe'); }
}
// pisotón si caes sobre la mitad de arriba; si no, golpe
function roce(m, e, pisable, alPisar) {
  const s = m.s, p = s.p; if (!toca(p, e)) return; if (p.destello > 0 && !['campanon', 'onda', 'chorro'].includes(e.k)) return mata(m, e, 2);
  if (pisable && p.vy > 0 && p.y < e.y - e.h * .35) { p.y = e.y - e.h; p.fog = false; p.reb = true; p.cadena++; alPisar(); return; } golpe(m);
}
const bota = (m, v = 14, alto = 20) => { m.s.p.vy = m.s.p.sAnt ? -alto : -v; };
const anda = (m, e, v, dt, borde) => { e.vx = e.dir * v; e.vy = Math.min(14, e.vy + 45 * dt); const r = mueve(m, e, dt); if (r.muro) e.dir = -r.muro; if (r.cuerda) e.vy = -7; if (borde && e.suelo) { const t = casilla(m, Math.floor(e.x + e.dir * (e.w / 2 + .1)), Math.floor(e.y + .1)); if (t === AIRE || t === PUAS) e.dir *= -1; } if (e.y > m.n.agua + 1) { e.vivo = false; ev(m.s, 'agua', e.x, m.n.agua); } };
const BICHO = {
  gota(m, e, dt) { e.t += dt; anda(m, e, 1.7, dt, e.listo); roce(m, e, true, () => { mata(m, e, Math.min(5, m.s.p.cadena)); bota(m); }); },
  caracol(m, e, dt) { e.t += dt; e.fuelle = (e.fuelle || 0) - dt; anda(m, e, e.fuelle > 0 ? 0 : .9, dt, true); if (e.fuelle > 1) return; roce(m, e, true, () => { e.fuelle = 1.6; m.s.p.vy = -K.rebote; ev(m.s, 'fuelle', e.x, e.y - 1); }); },
  polilla(m, e, dt) { e.t += dt; const s = m.s, p = s.p; let o = null, l = 9; m.n.d.faroles.forEach((f, i) => { const d = Math.hypot(f[0] - e.x, f[1] - 1.6 - e.y); if (s.faroles[i] && d < l) { l = d; o = [f[0], f[1] - 1.9]; } }); if (!o && Math.hypot(p.x - e.x, p.y - e.y) < 8) o = [p.x, p.y - .2]; if (!o) o = [e.x0 + Math.sin(e.t) * 2, e.y0]; const d = Math.hypot(o[0] - e.x, o[1] - e.y) || 1, v = 2.3; e.vx = hacia(e.vx, (o[0] - e.x) / d * v, 5 * dt); e.vy = hacia(e.vy, (o[1] - e.y) / d * v + Math.sin(e.t * 5) * 1.4, 9 * dt); e.x += e.vx * dt; e.y += e.vy * dt; if (e.vx) e.dir = Math.sign(e.vx); roce(m, e, true, () => { mata(m, e, Math.min(5, p.cadena)); bota(m); }); },
  erizo(m, e, dt) { e.t += dt; const c = (e.t + (e.fase || 0)) % 6; e.sale = lim(c < 3 ? c * 5 : (6 - c < 3 ? 1 - (c - 3) * 5 : 0), 0, 1); e.avisa = c > 5.3; if (e.sale > .5) roce(m, e, false); },
  anguila(m, e, dt) { e.t += dt; const c = (e.t + (e.fase || 0)) % 4; e.sale = lim(c < .5 ? c * 2 : c < 2.3 ? 1 : 1 - (c - 2.3) * 2, 0, 1); e.hincha = c > .9 && c < 1.7 ? (c - .9) / .8 : 0; if (e.sale > .9 && c < 1.6) e.dir = m.s.p.x < e.x ? -1 : 1; const a = c - dt; if (a < 1.7 && c >= 1.7) { m.s.e.push(bicho({ k: 'chorro', x: e.x + e.dir * .7, y: e.y0 - 2, vx: e.dir * 7, suelto: true })); ev(m.s, 'chorro', e.x, e.y0 - 2); } e.y = e.y0 + (1 - e.sale) * (m.n.agua + 2.9 - e.y0); if (e.sale > .6) roce(m, e, false); },
  chorro(m, e, dt) { e.t += dt; e.x += e.vx * dt; if (e.t > 1.6 || duro(casilla(m, Math.floor(e.x), Math.floor(e.y - .1)))) { e.vivo = false; ev(m.s, 'sal', e.x, e.y); } else roce(m, e, false); },
  onda(m, e, dt) { e.t += dt; e.x += e.dir * 7.5 * dt; if (e.t > 3 || duro(casilla(m, Math.floor(e.x + e.dir * .3), Math.floor(e.y - .2)))) e.vivo = false; else roce(m, e, false); },
  // Campanón: cangrejo ermitaño con una campana de barco. Embiste, se estrella y queda aturdido.
  campanon(m, e, dt) {
    const s = m.s, p = s.p, f = 3 - e.vida; e.t += dt; e.vy += 45 * dt;
    if (e.modo === 'anda') { e.dir = p.x < e.x ? -1 : 1; e.vx = e.dir * (1.8 + f * .6); if (e.t > 1.7 - f * .3) { e.modo = 'avisa'; e.t = 0; ev(s, 'avisa', e.x, e.y); } }
    else if (e.modo === 'avisa') { e.vx = 0; if (e.t > .85 - f * .1) { e.modo = 'carga'; e.t = 0; } }
    else if (e.modo === 'carga') e.vx = e.dir * (10 + f * 1.3);
    else if (e.modo === 'mareado') { e.vx = e.t < .45 ? -e.dir * 5 : 0; if (e.t > 3) { e.modo = 'anda'; e.t = 0; } }
    else if (e.modo === 'herido') { e.vx = 0; if (e.t > 1.1) { if (f) for (const d of [-1, 1]) s.e.push(bicho({ k: 'onda', x: e.x + d * 1.8, y: e.y, dir: d, suelto: true })); ev(s, 'campana', e.x, e.y); e.modo = 'anda'; e.t = 0; } return; }
    else if (e.modo === 'cae') { if (e.t > 1.6) { e.vivo = false; s.jefe = 'vencido'; s.e.forEach(q => { if (q.suelto) q.vivo = false; }); ev(s, 'vencido', e.x, e.y); } return; }
    const v = e.vx, r = mueve(m, e, dt); if (r.muro && e.modo === 'carga') { e.modo = 'mareado'; e.t = 0; e.vy = -9; ev(s, 'campana', e.x, e.y, 1); for (let i = 0; i < f; i++) s.e.push(bicho({ k: 'gota', x: 6 + azar(s) * 16, y: 2, suelto: true, listo: true })); } else if (!r.muro) e.vx = v;
    if (!toca(p, e)) return; if (p.vy > 0 && p.y < e.y - e.h * .55) { p.y = e.y - e.h - .02; p.reb = true; p.fog = false; bota(m, 15, 20); if (e.modo === 'mareado') { e.vida--; e.t = 0; e.modo = e.vida ? 'herido' : 'cae'; p.vx = (e.x < m.n.W / 2 ? 1 : -1) * 9; ev(s, 'hiere', e.x, e.y - 3, e.vida); } else ev(s, 'campana', e.x, e.y); } else if (e.modo !== 'mareado') golpe(m);
  }
};
globalThis.Mundo = { K, crea, paso, clona, posPlat, casilla, lim, T: { AIRE, SUELO, CAJA, CANTARO, TABLON, PUAS, CUERDA } };
}
