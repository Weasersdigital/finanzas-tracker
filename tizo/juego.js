// Pantalla, controles, cámara, menús y guardado. Las reglas están en mundo.js y el dibujo en arte.js.
{
const $ = i => document.getElementById(i), cv = $('c'), c = cv.getContext('2d'), C = Arte.C, H = 720, R = Math.random, lim = Mundo.lim, LETRA = '"Baloo 2","Trebuchet MS",sans-serif';
const DEF = { iz: 'ArrowLeft', de: 'ArrowRight', ab: 'ArrowDown', salto: 'Space', corre: 'ShiftLeft' };
const OTRAS = { KeyA: 'iz', KeyD: 'de', KeyS: 'ab', KeyW: 'salto', ArrowUp: 'salto', ShiftRight: 'corre', KeyX: 'corre', KeyZ: 'salto' };
const NOM = { iz: 'Izquierda', de: 'Derecha', ab: 'Agacharse y bajar', salto: 'Saltar', corre: 'Correr y lanzar sal' };
let G = { abierto: 0, niv: {}, visto: {}, m: .7, e: .8, sinReloj: false, eterna: false, calma: matchMedia('(prefers-reduced-motion:reduce)').matches, teclas: { ...DEF } };
try { const q = JSON.parse(localStorage.getItem('tizo')); if (q) G = { ...G, ...q, teclas: { ...DEF, ...q.teclas } }; } catch {}
const guarda = () => { try { localStorage.setItem('tizo', JSON.stringify(G)); } catch {} };
let m = null, k = -1, modo = 'menu', volver = 'menu', W = 1280, esc = 1, acu = 0, t0 = 0, t = 0, temb = 0, hitos = null, tAviso = 0, parado = 0, racha = 0, tRacha = 0, espera = null, calidad = 1, ritmo = 1 / 60, tLento = 0;
const V = { cx: 0, cy: 0, W, H, luz: 0, t: 0, esc: 1, trozos: {}, part: [], cuerdas: {}, estira: 0, calma: false, encendido: false }, tec = {}, sueltas = new Set(), hecha = () => !!G.niv[3];

function mide() { // 15 casillas de alto; el ancho depende de la ventana
  const w = innerWidth, h = innerHeight, d = Math.max(Math.min(1, devicePixelRatio || 1), Math.min(2, devicePixelRatio || 1) * calidad), e = Math.min(h / H, w / 960); W = Math.min(1700, Math.round(w / e)); cv.width = Math.round(W * e * d); cv.height = Math.round(H * e * d); cv.style.width = W * e + 'px'; cv.style.height = H * e + 'px'; esc = e * d; V.W = W;
  if (Math.abs(V.esc - esc) > .01) { V.esc = Math.max(.5, esc); V.trozos = {}; } if (m && modo === 'menu') encuadra();
}

function vigila(dt) { // si el equipo no llega a 48 imágenes por segundo, baja la resolución poco a poco
  if (dt > .2) return; ritmo += (dt - ritmo) * .04; tLento = ritmo > 1 / 48 ? tLento + dt : 0; if (tLento > 2 && calidad > .5 && (devicePixelRatio || 1) * calidad > 1) { calidad *= .8; tLento = 0; ritmo = 1 / 60; mide(); }
}

// ---------- pasar de una pantalla a otra
function carga(i) { k = i; m = Mundo.crea(NIVELES[i]); m.s.sinReloj = G.sinReloj; m.s.eterna = G.eterna; V.trozos = {}; V.part = []; V.cuerdas = {}; V.luz = 0; V.estira = 0; V.encendido = false; hitos = null; parado = acu = 0; camara(1, true); }
const CAPAS = ['menu', 'pausa', 'ajustes', 'resumen'], capa = id => { CAPAS.forEach(x => $(x).hidden = x !== id); document.body.style.cursor = id ? '' : 'none'; if (id) $(id).scrollTop = 0; };
function juega(i) { Sonido.arranca(); carga(i); modo = 'juego'; capa(null); document.activeElement?.blur(); aviso(NIVELES[i].nombre, 2.4); }
function escena() { // la playa que se ve detrás del menú: de noche o ya amanecida
  carga(0); const s = m.s, f = hecha(); s.sinReloj = true; s.p.x = f ? 176.6 : 68.4; s.p.y = 11; s.e = s.e.filter(e => e.k === 'polilla' && !f); for (const e of s.e) { e.x = e.x0 = 63; e.y = e.y0 = 7; } s.faroles = s.faroles.map((_, i) => f || i === 1); s.g.forEach((q, i) => { if (q === 2) s.g[i] = 0; }); s.q.fill(0); V.luz = f ? 1 : .12; V.encendido = f; s.ev.length = 0; encuadra();
}
function encuadra() { V.cx = m.s.p.x * C - W * (hecha() ? .7 : .8); V.cy = 0; }
function menu() { modo = 'menu'; escena(); $('aviso').hidden = true; pintaMenu(); capa('menu'); $('niv').querySelector('.p')?.focus(); }
function pausa(v) { if (modo !== 'juego' && modo !== 'pausa' || v === (modo === 'pausa') || v && m.s.fin) return; modo = v ? 'pausa' : 'juego'; capa(v ? 'pausa' : null); if (v) { Sonido.musica(null); $('p-si').focus(); } else document.activeElement?.blur(); }
function aviso(x, s = 4.5) { $('aviso').textContent = x; $('aviso').hidden = false; tAviso = s; }
function primera(q, x) { if (!G.visto[q]) { G.visto[q] = 1; guarda(); aviso(x, 5.5); } }
const tecla = q => ({ ArrowLeft: '←', ArrowRight: '→', ArrowDown: '↓', ArrowUp: '↑', Space: 'Espacio', ShiftLeft: 'Mayús', ShiftRight: 'Mayús der.', Enter: 'Intro', ControlLeft: 'Ctrl', ControlRight: 'Ctrl der.', AltLeft: 'Alt', Tab: 'Tab' })[q] || q.replace(/^Key|^Digit/, '');

// ---------- menús
function pintaMenu() {
  $('m-t').textContent = hecha() ? 'La Costa de Cuerdas vuelve a tener luz. Aún puedes buscar las botellas que faltan.' : 'Eres una brasa. Enciende los faroles, sube al faro y haz que amanezca en la Costa de Cuerdas, la primera de cuatro islas.';
  $('niv').replaceChildren(...NIVELES.map((n, i) => {
    const b = document.createElement('button'), g = G.niv[i], s = document.createElement('small'); b.textContent = n.nombre; b.disabled = i > G.abierto; s.textContent = b.disabled ? 'Aún a oscuras' : g ? `${g.botes.filter(Boolean).length} de 3 botellas${g.t ? `, ${g.t}\u00a0s` : ''}` : 'Sin encender'; if (i === (hecha() ? 0 : G.abierto)) b.className = 'p'; b.append(s); b.onclick = () => juega(i); return b;
  }));
  const q = G.teclas; $('teclas').replaceChildren(); for (const [a, b] of [[[q.iz, q.de], 'moverte'], [[q.salto], 'saltar'], [q.corre === 'ShiftLeft' && !Object.values(q).includes('KeyX') ? [q.corre, 'KeyX'] : [q.corre], 'correr'], [[q.ab], 'agacharte'], [['Esc'], 'pausa']]) { const s = document.createElement('span'); for (const x of a) { const e = document.createElement('kbd'); e.textContent = tecla(x); s.append(e, ' '); } s.append(b); $('teclas').append(s); }
}
function ajustes(de) { volver = de; espera = null; $('a-m').value = G.m; $('a-e').value = G.e; $('a-r').checked = G.sinReloj; $('a-l').checked = G.eterna; $('a-c').checked = G.calma; pintaTeclas(); capa('ajustes'); $('a-m').focus(); }
function pintaTeclas(foco) { $('a-t').replaceChildren(...Object.keys(NOM).map(a => { const l = document.createElement('div'), b = document.createElement('button'); l.className = 'f'; l.textContent = NOM[a]; b.className = 't'; b.dataset.a = a; b.setAttribute('aria-label', `${NOM[a]}: ${tecla(G.teclas[a])}. Cambiar`); b.textContent = espera === a ? 'Pulsa una tecla' : tecla(G.teclas[a]); b.onclick = () => { espera = a; pintaTeclas(a); }; l.append(b); return l; })); if (foco) $('a-t').querySelector(`[data-a=${foco}]`).focus(); }
for (const [i, a] of [['a-m', 'm'], ['a-e', 'e']]) { $(i).oninput = e => { G[a] = +e.target.value; Sonido.arranca(); Sonido.volumen(G.m, G.e); guarda(); }; } $('a-e').onchange = () => Sonido.efecto('chispa', 2);
for (const [i, a] of [['a-r', 'sinReloj'], ['a-l', 'eterna'], ['a-c', 'calma']]) $(i).onchange = e => { G[a] = e.target.checked; if (modo === 'pausa' && a !== 'calma') m.s[a] = G[a]; guarda(); };
$('a-ok').onclick = () => { espera = null; if (volver === 'menu') pintaMenu(); capa(volver); $(volver === 'menu' ? 'm-aj' : 'p-aj').focus(); };
$('m-aj').onclick = () => ajustes('menu'); $('p-aj').onclick = () => ajustes('pausa'); $('p-si').onclick = () => pausa(false); $('p-re').onclick = () => juega(k); $('p-me').onclick = $('r-me').onclick = menu;
$('m-pc').onclick = () => { const no = () => aviso('Aquí no se puede poner a pantalla completa.'); try { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); p?.catch?.(no); } catch { no(); } };
function foco(d) { const q = CAPAS.find(x => !$(x).hidden); if (!q) return; const L = [...$(q).querySelectorAll('button:not(:disabled),input')], i = L.indexOf(document.activeElement); L[i < 0 ? 0 : (i + d + L.length) % L.length]?.focus(); }
const atras = () => { if (!$('ajustes').hidden) $('a-ok').click(); else pausa(modo === 'juego'); };

// ---------- teclado y mando
addEventListener('keydown', e => {
  if (espera) { e.preventDefault(); const a = espera; espera = null; if (e.code && e.code !== 'Escape' && e.code !== 'KeyP') { for (const x in G.teclas) if (G.teclas[x] === e.code) G.teclas[x] = G.teclas[a]; G.teclas[a] = e.code; guarda(); } pintaTeclas(a); return; }
  const mia = Object.values(G.teclas).includes(e.code); if (e.code === 'Escape' || e.code === 'KeyP' && !mia) { if (!e.repeat) atras(); return; }
  if (modo === 'juego') { if (mia || /^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); if (!e.repeat) { tec[e.code] = 1; sueltas.delete(e.code); } return; }
  const r = e.target.type === 'range', d = { ArrowDown: 1, ArrowUp: -1, ArrowRight: r ? 0 : 1, ArrowLeft: r ? 0 : -1 }[e.code]; if (d) { e.preventDefault(); foco(d); }
});
addEventListener('keyup', e => { if (modo === 'juego') sueltas.add(e.code); else tec[e.code] = 0; }); // un toque muy corto también cuenta
addEventListener('pointerdown', () => Sonido.arranca()); addEventListener('keydown', () => Sonido.arranca());
const suelta = () => { for (const x in tec) tec[x] = 0; sueltas.clear(); }; addEventListener('blur', () => { suelta(); pausa(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { suelta(); pausa(true); } });
addEventListener('resize', mide);
let bot = {}; function mando() { // devuelve lo pulsado ahora y lo recién pulsado
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) return null; const b = i => !!g.buttons[i]?.pressed, x = g.axes[0] || 0, y = g.axes[1] || 0, a = { iz: x < -.35 || b(14), de: x > .35 || b(15), ab: y > .6 || b(13), ar: y < -.6 || b(12), salto: b(0) || b(1), corre: b(2) || b(3) || b(5) || b(7), ok: b(0), no: b(1), pa: b(9) }, n = {}; for (const q in a) n[q] = a[q] && !bot[q]; bot = a; return { a, n };
}
function lee(q) { const I = {}, u = Object.values(G.teclas); for (const a in G.teclas) if (tec[G.teclas[a]]) I[a] = 1; for (const x in OTRAS) if (tec[x] && !u.includes(x)) I[OTRAS[x]] = 1; for (const x of sueltas) tec[x] = 0; sueltas.clear(); if (q) for (const a in DEF) if (q.a[a]) I[a] = 1; return I; }
function mandoMenus(q) { if (!q) return; if (q.n.pa) atras(); else if (modo !== 'juego') { const e = document.activeElement; if (e?.type === 'range' && (q.n.iz || q.n.de)) { e.value = +e.value + (q.n.de ? .1 : -.1); e.dispatchEvent(new Event('input')); } else if (q.n.ab || q.n.de) foco(1); else if (q.n.ar || q.n.iz) foco(-1); else if (q.n.ok) { Sonido.arranca(); e?.click?.(); } else if (q.n.no && !$('ajustes').hidden) atras(); } }

// ---------- cámara: se adelanta hacia donde corres y sólo sube cuando pisas
let base = 0, mira = 0; function camara(dt, ya) {
  const p = m.s.p, z = m.n.zonas[m.s.zona], a = z.x0 * C, b = z.x1 * C, py = p.y * C; mira += ((lim(p.vx / 9.5, -1, 1) * 190 + p.dir * 50) - mira) * (ya ? 1 : 1 - Math.exp(-dt * 2.2));
  let x = p.x * C - W / 2 + mira, y; x = b - a < W ? (a + b - W) / 2 : lim(x, a, b - W);
  if (m.n.H <= 15) { if (p.suelo || p.plat >= 0 || ya || py < V.cy + 110) base = lim(py - 190, -170, 0); y = base; } // niveles de una pantalla de alto: sólo sube un poco en lo más alto
  else if (m.s.jefe) y = base = 0; else { if (p.suelo || ya || p.plat >= 0) base = py - H * .64; if (py > base + H * .84) base = py - H * .84; if (py < base + 150) base = py - 150; y = base = lim(base, 0, m.n.H * C - H); }
  if (ya || Math.abs(x - V.cx) > W || Math.abs(y - V.cy) > H * 1.5) { V.cx = x; V.cy = y; } else { V.cx += (x - V.cx) * (1 - Math.exp(-dt * 7)); if (b - a >= W) V.cx = lim(V.cx, a, b - W); else V.cx = x; V.cy += (y - V.cy) * (1 - Math.exp(-dt * 5)); }
}

// ---------- sucesos del mundo: sonido, partículas y avisos
function pa(x, y, n, f, o = {}) { for (let i = 0; i < n && V.part.length < 400; i++) { const a = o.a == null ? R() * 6.28 : o.a + (R() - .5) * (o.ab || 1), v = (o.v || 160) * (.4 + R() * .8), d = (o.d || .5) * (.6 + R() * .7); V.part.push({ x: x * C + (R() - .5) * (o.an || 10), y: y * C + (R() - .5) * (o.an || 10), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g ?? 500, v: d, d, r: (o.r || 6) * (.6 + R() * .8), f: Array.isArray(f) ? f[i % f.length] : f, est: o.est, cre: o.cre }); } }
const AR = -Math.PI / 2, tb = q => { if (!G.calma) temb = Math.max(temb, q); };
const SUCESO = {
  salto(x, y) { V.estira = .22; pa(x, y, 5, '#ffe3c2', { a: -AR, v: 60, g: -40, d: .3, an: 26, cre: 1, r: 5 }); },
  pisa(x, y, v) { if (v > 7) { V.estira = -.24; pa(x, y, 7, '#ffe3c2', { v: 90, g: -60, d: .3, an: 36, cre: 1, r: 5 }); } },
  fogonazo(x, y) { V.estira = .4; pa(x, y, 26, ['#ff6b4a', '#ffb45e', '#ffe08a'], { a: -AR, ab: .9, v: 420, g: -200, d: .5, r: 9 }); tb(4); },
  chispa(x, y) { pa(x, y, 6, '#ffe08a', { v: 130, g: 0, d: .35, est: 1, r: 7 }); },
  plas(x, y) { pa(x, y, 16, ['#6fd3ea', '#dff8ff', '#3a9fc4'], { v: 260, d: .5 }); tb(3); },
  caja(x, y) { pa(x, y, 12, ['#b27752', '#6b3f3a'], { v: 260, d: .7, r: 8 }); }, cantaro(x, y) { pa(x, y, 12, ['#e08a5a', '#b65a42', '#ffe3c2'], { v: 230, d: .6, r: 7 }); },
  golpe(x, y) { pa(x, y - .5, 14, ['#ff6b4a', '#4a3156'], { v: 260 }); tb(9); }, muere(x, y) { pa(x, y - .5, 30, ['#4a3156', '#8a7a94', '#cfc2d6'], { v: 150, g: -160, d: 1, r: 12, cre: 1 }); tb(8); },
  agua(x, y) { pa(x, y, 22, ['#9fe8ff', '#e6fff6'], { a: AR, ab: 1.3, v: 420, d: .8, r: 7 }); }, sal(x, y) { pa(x, y, 7, '#c8fff0', { v: 120, d: .3 }); },
  farol(x, y) { pa(x, y - 1.7, 30, ['#ffe08a', '#ffb45e', '#fff'], { v: 260, g: -30, d: .9, est: 1, r: 10 }); },
  aviva(x, y, v) { pa(x, y, 24, v === 'sal' ? ['#c8fff0', '#35b9b4'] : ['#ffb45e', '#ff6b4a'], { v: 240, g: -240, d: .7, r: 8 }); if (v === 'pina') primera('pina', 'Con la piña ardes más: aguantas un golpe y rompes las cajas con la cabeza.'); if (v === 'sal') primera('sal', `Llama de sal: pulsa ${tecla(G.teclas.corre)} para lanzar bolas. También encienden faroles.`); if (v === 'rayo') primera('rayo', 'Destello: durante diez segundos nada te apaga. ¡Corre!'); },
  bote(x, y, v) { pa(x, y, 14, '#c8fff0', { v: 170, g: 0, est: 1, r: 9 }); aviso(NIVELES[k].botes[v], 6); },
  cuerda(x, y) { const Y = Math.round(y); let q = Math.floor(x); for (const d of [0, -1, 1]) if (m.s.g[Y * m.n.W + q + d] === 6) { q += d; break; } while (q > 0 && m.s.g[Y * m.n.W + q - 1] === 6) q--; V.cuerdas[q + ',' + Y] = .6; V.estira = .3; },
  fuelle(x, y) { pa(x, y, 20, '#f3dfd2', { a: AR, ab: .6, v: 420, g: -50, d: .5, r: 9, cre: 1 }); V.estira = .4; },
  campana(x, y, v) { tb(v ? 14 : 5); pa(x, y - 2, 16, ['#ffe08a', '#d8a04a'], { v: 330, g: 0, d: .5, est: 1, r: 9 }); }, hiere(x, y) { tb(12); pa(x, y, 30, ['#ffe08a', '#ff6b4a'], { v: 380, d: .8, est: 1, r: 12 }); },
  jefe() { aviso('Campanón. Haz que se estrelle y salta encima.', 3.5); }, vencido(x, y) { pa(x, y - 1, 50, ['#ffe08a', '#d8a04a', '#fff'], { v: 420, d: 1.2, est: 1, r: 12 }); aviso('Campanón se rinde. Enciende el faro.'); },
  prisa() { aviso('Queda poco tiempo', 2); }, fin(x, y) { pa(x, y - 4, 60, ['#ffe08a', '#ffb45e', '#fff'], { v: 380, g: -60, d: 1.4, est: 1, r: 13 }); acaba(); }
};
function sucesos() { for (const [e, x, y, v] of m.s.ev) { let w = v; if (e === 'chispa') { racha = tRacha > 0 ? racha + 1 : 0; tRacha = .7; w = racha; } Sonido.efecto(e, w); SUCESO[e]?.(x, y, v); } m.s.ev.length = 0; }
function acaba() { const s = m.s, a = G.niv[k] || { chispas: 0, botes: [0, 0, 0] }, t = Math.round(s.t); G.niv[k] = { chispas: Math.max(a.chispas, s.chispas), botes: a.botes.map((v, i) => v || s.botes[i] ? 1 : 0), t: Math.min(a.t || 1e9, t) }; G.abierto = Math.max(G.abierto, Math.min(3, k + 1)); guarda(); hitos = 4.2; }
function resumen() {
  modo = 'resumen'; const s = m.s, u = k === 3, g = G.niv[k], P = (x, o) => { const q = document.createElement('p'); q.textContent = x; if (o) q.style.opacity = o; return q; };
  $('r-t').textContent = u ? 'Amanece en la Costa de Cuerdas' : 'Faro encendido'; $('r-x').textContent = `${s.chispas} chispas y ${s.faroles.filter(Boolean).length} de ${s.faroles.length} faroles en ${Math.round(s.t)} segundos.${s.muertes ? '' : ' Sin apagarte ni una vez.'}${u ? ' La primera isla vuelve a tener luz. Quedan tres a oscuras.' : ''}`;
  $('r-b').replaceChildren(...g.botes.map((b, i) => b ? P(NIVELES[k].botes[i]) : P('Una botella sigue escondida.', .7))); $('r-si').textContent = u ? 'Volver al menú' : 'Siguiente nivel'; $('r-me').hidden = u; $('r-si').onclick = u ? menu : () => juega(k + 1); $('aviso').hidden = true; if (u) { escena(); V.cx = m.s.p.x * C - W * .74; } capa('resumen'); $('r-si').focus();
}

// ---------- marcador, pistas y dibujo
function letrero(x, X, Y, al, f = '#fff3ea', w = 6) { c.textAlign = al; c.strokeStyle = 'rgba(42,24,51,.8)'; c.lineWidth = w; c.strokeText(x, X, Y); c.fillStyle = f; c.fillText(x, X, Y); }
function pistas() { // las teclas, dibujadas en el cielo del primer nivel
  const L = NIVELES[k].pistas; if (!L || m.s.zona) return; c.save(); c.translate(-V.cx, -V.cy); c.textBaseline = 'middle'; c.lineJoin = 'round'; for (const [x, y, as, tx] of L) { const d = Math.abs(m.s.p.x - x), al = lim((11 - d) / 4, 0, 1); if (al <= 0) continue; c.globalAlpha = al; c.font = `600 22px ${LETRA}`; const q = as.map(a => tecla(G.teclas[a])), ws = q.map(s => Math.max(38, c.measureText(s).width + 22)), wt = c.measureText(tx).width; let X = x * C - (ws.reduce((a, b) => a + b + 8, 4) + wt) / 2; q.forEach((s, i) => { c.fillStyle = '#c9a98c'; c.beginPath(); c.roundRect(X, y * C - 16, ws[i], 38, 9); c.fill(); c.fillStyle = '#ffe3c2'; c.beginPath(); c.roundRect(X, y * C - 20, ws[i], 38, 9); c.fill(); c.fillStyle = '#2a1833'; c.textAlign = 'center'; c.fillText(s, X + ws[i] / 2, y * C + 1); X += ws[i] + 8; }); letrero(tx, X + 4, y * C + 1, 'left', '#fff3ea', 5); } c.restore();
}
function marcador() {
  const s = m.s, ll = s.chispas >= 3; c.save(); c.font = `800 32px ${LETRA}`; c.textBaseline = 'middle'; c.lineJoin = 'round'; Arte.estrella(c, 42, 42, 17, '#ffe08a'); letrero(s.chispas, 68, 44, 'left'); const X = 68 + c.measureText(s.chispas).width + 30;
  c.globalAlpha = ll ? 1 : .35; Arte.en(c, X, 56, .5, .5, () => { Arte.L(c, 'M-18 0C-30-30-6-40 0-66 8-40 30-30 18 0Z', ll ? '#ff6b4a' : '#fff3ea'); if (ll) Arte.L(c, 'M-9 0C-14-18 0-24 0-38 8-22 14-16 9 0Z', '#ffe08a'); }); c.globalAlpha = 1; // llama encendida: hay Fogonazo
  s.botes.forEach((b, i) => Arte.en(c, 40 + i * 30, 104, .62, .62, () => { c.globalAlpha = b ? 1 : .3; Arte.L(c, 'M-11 0Q-13-26-5-32V-44H5V-32Q13-26 11 0Z', b ? '#7fe0c4' : '#fff3ea'); if (b) Arte.L(c, 'M-6-50H6V-42H-6Z', '#9a5f3c'); })); c.globalAlpha = 1;
  if (!s.sinReloj) letrero(Math.max(0, Math.ceil(s.reloj)), W - 32, 44, 'right', s.reloj < 30 ? '#ff9a80' : '#fff3ea');
  const e = s.jefe === 'lucha' && s.e.find(e => e.k === 'campanon'); if (e) for (let i = 0; i < 3; i++) Arte.en(c, W / 2 - 50 + i * 50, 62, .34, .34, () => { c.globalAlpha = i < e.vida ? 1 : .25; Arte.L(c, 'M-66 0C-52-20-54-92-26-108Q0-122 26-108C54-92 52-20 66 0Z', i < e.vida ? '#d8a04a' : '#fff3ea'); }); c.restore();
}
function dibuja() {
  const d = temb > .3 ? temb : 0; c.setTransform(esc, 0, 0, esc, d * (R() - .5) * esc, d * (R() - .5) * esc); V.t = t; V.calma = G.calma; Arte.mundo(c, m, V); if (modo === 'juego' || modo === 'pausa') pistas(); c.setTransform(esc, 0, 0, esc, 0, 0); const f = m.s.pozo > 0 ? 1 - Math.abs(m.s.pozo - .35) / .35 : m.s.muerto > 0 && m.s.muerto < .35 ? 1 - m.s.muerto / .35 : 0; if (f > 0) { c.fillStyle = `rgba(29,18,40,${f})`; c.fillRect(0, 0, W, H); }
  if (modo === 'menu') { const g = c.createLinearGradient(0, 0, W, 0); for (let i = 0; i <= 10; i++) { const u = i / 10; g.addColorStop(u * .85, `rgba(29,18,40,${.86 * (1 - u * u * (3 - 2 * u))})`); } c.fillStyle = g; c.fillRect(0, 0, W, H); } else if (modo !== 'resumen') marcador();
}
function avanza(dt, I) {
  t += dt; acu += dt; tRacha -= dt; if (parado > 0) { parado -= dt; acu = 0; }
  while (acu >= Mundo.K.dt) { Mundo.paso(m, I); acu -= Mundo.K.dt; if (m.s.ev.some(e => e[0] === 'plas' || e[0] === 'hiere')) { parado = .05; acu = 0; } }
  const s = m.s, p = s.p, o = s.faroles.filter(Boolean).length; if (modo === 'menu' || modo === 'resumen' && hitos == null) s.ev.length = 0; else { sucesos(); camara(dt); }
  const q = V.encendido || s.fin || s.jefe === 'vencido' ? 1 : modo === 'menu' ? .12 : s.jefe ? .8 : o / ((s.faroles.length || 1) + 1.2) * .75; V.luz += (q - V.luz) * (1 - Math.exp(-dt * (s.fin ? 1.3 : .9))); V.estira *= Math.exp(-dt * 11); temb *= Math.exp(-dt * 9); for (const x in V.cuerdas) V.cuerdas[x] = Math.max(0, V.cuerdas[x] - dt);
  for (const q of V.part) { q.v -= dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; } V.part = V.part.filter(q => q.v > 0);
  if (!s.muerto && !s.fin && R() < dt * (p.destello > 0 ? 40 : p.llama ? 16 : 8)) pa(p.x, p.y - p.h, 1, p.destello > 0 ? ['#fff0c4', '#ffe08a'] : p.llama === 2 ? ['#c8fff0', '#35b9b4'] : ['#ffb45e', '#ff6b4a'], { a: AR, ab: .8, v: 60, g: -60, d: .6, r: 4, an: 20 }); if (p.derrapa && R() < dt * 50) pa(p.x + p.dir * .2, p.y, 1, '#ffe3c2', { v: 60, g: -40, d: .35, cre: 1, r: 6 });
  if (modo === 'juego') Sonido.musica(s.fin ? null : s.jefe === 'lucha' ? 'jefe' : m.n.zonas[s.zona].cueva ? 'faro' : m.n.tema, 1 + o, !s.jefe && (p.destello > 0 || s.reloj < 30 && !s.sinReloj)); else Sonido.musica('playa', hecha() ? 3 : 1);
  if (hitos != null && (hitos -= dt) <= 0) { hitos = null; resumen(); } if (tAviso > 0 && (tAviso -= dt) <= 0) $('aviso').hidden = true;
}
globalThis.tizo = { get m() { return m; }, get modo() { return modo; }, V, G, juega, menu, avanza, dibuja, parar: false }; // para las pruebas
requestAnimationFrame(function bucle(a) { requestAnimationFrame(bucle); const dt = Math.min(.05, Math.max(0, (a - t0) / 1000) || 0); if (!tizo.parar) vigila((a - t0) / 1000); t0 = a; if (tizo.parar) return; const q = mando(); mandoMenus(q); if (modo !== 'pausa') avanza(dt, modo === 'juego' ? lee(q) : {}); dibuja(); });
mide(); menu(); Sonido.volumen(G.m, G.e); if (matchMedia('(hover:none) and (pointer:coarse)').matches) $('m-tactil').hidden = false;
}
