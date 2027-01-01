// Canciones y efectos. La canción es el reloj del juego: Sonido.tiempo(ms) dice en qué tiempo de la canción estamos.
(() => {
let ctx = null, gm, ge, comp, ruido, sonando = null; const guardadas = new Map(), pidiendo = new Map(), A = { musica: .9, efectos: .7, ajuste: 0 }; // ajuste: milésimas que se suman al retraso del altavoz
const hz = m => 440 * 2 ** ((m - 69) / 12), lim = (v, a, b) => v < a ? a : v > b ? b : v;
function abre() { // hay que llamarla desde un toque o una tecla
  if (!ctx) { const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return null; try { ctx = new C({ latencyHint: 'interactive' }); } catch { return null; } try { navigator.audioSession.type = 'playback'; } catch {}
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -6; comp.ratio.value = 8; comp.attack.value = .002; comp.release.value = .12; comp.connect(ctx.destination); gm = ctx.createGain(); gm.connect(ctx.destination); ge = ctx.createGain(); ge.connect(comp); volumen();
    ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = ruido.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = s * 16807 % 2147483647; d[i] = s / 1073741823.5 - 1; } }
  if (ctx.state !== 'running') ctx.resume().catch(() => {}); return ctx;
}
function volumen(o = {}) { Object.assign(A, o); if (ctx) { gm.gain.setTargetAtTime(A.musica ** 1.6, ctx.currentTime, .02); ge.gain.setTargetAtTime(A.efectos ** 1.6, ctx.currentTime, .02); } }
// ---------- cargar. Los datos (.json) se pueden pedir sin haber abierto el audio
const base = () => globalThis.BASE_COMPAS || '', baja = async (u, av) => { const r = await fetch(base() + u); if (!r.ok) throw Error(u + ' ' + r.status); if (!av || !r.body) return r; const l = r.body.getReader(), t = []; let n = 0; for (;;) { const { done, value } = await l.read(); if (done) break; t.push(value); av(n += value.length); } return new Response(new Blob(t)); };
const datos = new Map(); const ficha = id => { if (!datos.has(id)) { const p = baja('musica/' + id + '.json').then(r => r.json()); datos.set(id, p); p.catch(() => datos.delete(id)); } return datos.get(id); };
const archivo = (id, av) => { if (!pidiendo.has(id)) { const p = baja('musica/' + id + '.mp3', av).then(r => r.arrayBuffer()); pidiendo.set(id, p); p.catch(() => pidiendo.delete(id)); } return pidiendo.get(id); };
async function carga(id, av) { // devuelve { buf, cero (segundo en que cae el tiempo 0), d (ficha) }
  if (guardadas.has(id)) { const c = guardadas.get(id); guardadas.delete(id); guardadas.set(id, c); return c; } const [ab, d] = await Promise.all([archivo(id, av), ficha(id)]); if (!ctx) return null;
  const buf = await new Promise((si, no) => { const p = ctx.decodeAudioData(ab.slice(0), si, no); if (p) p.then(si, no); }), x = buf.getChannelData(0), n = Math.min(x.length, buf.sampleRate * .25 | 0); let m = 0, k = 0; for (let i = 0; i < n; i++) { const v = Math.abs(x[i]); if (v > m) { m = v; k = i; } } // la marca: un chasquido a 0,100 s; el tiempo 0 va 0,250 s después
  const c = { id, buf, cero: m > .2 ? k / buf.sampleRate + .25 : .35, d }; guardadas.set(id, c); while (guardadas.size > 2) guardadas.delete(guardadas.keys().next().value); return c;
}
// ---------- tocar desde un tiempo cualquiera
function toca(c, b, o = {}) { // b puede ser negativo: la canción entra cuando llegue el 0
  para(.01); const seg = 60 / c.d.bpm, t0 = ctx.currentTime + .03, f = ctx.createBufferSource(), g = ctx.createGain(); f.buffer = c.buf; f.connect(g); g.connect(gm); const en = b < 0 ? t0 - b * seg : t0, de = c.cero + Math.max(0, b) * seg - (b > 0 ? .012 : 0); g.gain.setValueAtTime(b > 0 ? 0 : 1, 0); if (b > 0) { g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(o.vol ?? 1, t0 + (o.entra ?? .03)); } f.start(b > 0 ? en - .012 : en, Math.max(0, de));
  sonando = { f, g, c, seg, t0, b0: b, dif: null, ult: -1e9 }; return sonando;
}
function para(t = .06) { if (!sonando) return; const { f, g } = sonando, n = ctx.currentTime; try { g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, t / 3); f.stop(n + t + .05); } catch {} sonando = null; }
function cae() { if (!sonando) return; const { f, g } = sonando, n = ctx.currentTime; try { f.playbackRate.setValueAtTime(1, n); f.playbackRate.exponentialRampToValueAtTime(.25, n + .4); g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + .42); f.stop(n + .5); } catch {} sonando = null; }
const retraso = () => (ctx.outputLatency || ctx.baseLatency || .02) + A.ajuste / 1000;
// reloj: el del audio va a saltitos, así que se sigue el del navegador corrigiéndolo poco a poco
function mide(ms) { const s = sonando, e = ctx.currentTime - retraso() - (performance.now() - ms) / 1000 - (ms / 1000 + (s.dif ?? 0)); if (s.dif === null || Math.abs(e) > .09) s.dif = (s.dif ?? 0) + e; else s.dif += e * .05; }
const aTiempo = ms => sonando ? (ms / 1000 + sonando.dif - sonando.t0) / sonando.seg + sonando.b0 : 0;
function tiempo(ms) { const s = sonando; if (!s) return null; mide(ms); return s.ult = Math.max(s.ult, aTiempo(ms)); }

// ---------- efectos, siempre en el tono de la canción
const nota = (m, t, d, tipo, v, o = {}) => { const f = ctx.createOscillator(), g = ctx.createGain(); f.type = tipo; f.frequency.setValueAtTime(hz(m), t); if (o.a) f.frequency.exponentialRampToValueAtTime(hz(o.a), t + (o.ta ?? d)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0004, t + d); let s = f; if (o.pb) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(o.pb, t); q.frequency.exponentialRampToValueAtTime(Math.max(200, o.pb * .15), t + d); f.connect(q); s = q; } s.connect(g); g.connect(ge); f.start(t); f.stop(t + d + .02); };
const soplo = (t, d, v, f0, f1, q = 1, tipo = 'bandpass') => { const f = ctx.createBufferSource(), g = ctx.createGain(), b = ctx.createBiquadFilter(); f.buffer = ruido; f.loop = true; b.type = tipo; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, d * .2)); g.gain.exponentialRampToValueAtTime(.0004, t + d); f.connect(b); b.connect(g); g.connect(ge); f.start(t, Math.random() * .7); f.stop(t + d + .02); };
// nota de la melodía que suena en el tiempo b, llevada a la octava que se pida
function melodia(b, oct = 72) { const d = sonando?.c.d; if (!d || !d.melodia.length) return oct + 9; let m = d.melodia[0][1]; for (const n of d.melodia) { if (n[0] > b + .1) break; m = n[1]; } while (m < oct) m += 12; while (m >= oct + 12) m -= 12; return m; }
const EF = {
  aro(t, b, k) { const m = melodia(b, k === 'bajo' ? 64 : k === 'alto' ? 76 : 72); nota(m, t, .28, 'square', .1, { pb: 5200 }); nota(m + 12, t, .2, 'triangle', .22); nota(m + 7, t + .05, .22, 'triangle', .12); if (k === 'azul' || k === 'verde') soplo(t, .22, .12, 600, 3800, 2); },
  tramp(t, b, k) { const m = melodia(b, 60), s = { bajo: 7, salto: 12, alto: 12, cohete: 24, azul: 12 }[k] || 12; nota(m, t, .32, 'sawtooth', .12, { a: m + s, ta: .12, pb: 3600 }); nota(m + 12, t + .03, .25, 'triangle', .2, { a: m + 12 + s, ta: .1 }); },
  moneda(t, b) { const m = melodia(b, 72); [0, 4, 7, 12, 16].forEach((i, k) => nota(m + i, t + k * .045, .35, 'triangle', .2)); nota(m + 24, t + .2, .5, 'sine', .1); },
  forma(t, b) { soplo(t, .4, .22, 400, 5200, 1.2); nota(melodia(b, 48), t, .35, 'sawtooth', .1, { pb: 2400 }); }, grav(t) { soplo(t, .25, .14, 3000, 500, 1.5); }, mini(t, b) { nota(melodia(b, 72), t, .16, 'square', .07, { a: melodia(b, 72) + 12 }); }, rayo(t, b) { soplo(t, .12, .2, 5000, 1200, 1.2); nota(melodia(b, 72), t, .12, 'square', .09, { pb: 6000 }); },
  muere(t) { soplo(t, .55, .55, 2600, 160, .6, 'lowpass'); soplo(t, .12, .35, 6000, 2500, .8); nota(38, t, .5, 'sine', .7, { a: 22 }); nota(50, t, .28, 'square', .12, { a: 31, pb: 1800 }); [0, 1, 2].forEach(i => soplo(t + .06 + i * .05, .07, .14, 3800 - i * 700, 2400, 6)); },
  fin(t, b) { const d = sonando?.c.d, r = 48 + (d?.tono?.raiz ?? 9) % 12, m = (d?.tono?.escala || [0, 2, 3, 5, 7, 8, 10]).includes(4) ? 4 : 3; [0, 7, 12, 12 + m, 19, 24, 24 + m, 31].forEach((i, k) => { nota(r + i, t + k * .05, 1.6, 'triangle', .16); nota(r + i + 12, t + k * .05, .7, 'square', .035, { pb: 4200 }); }); soplo(t, 1.3, .2, 7000, 900, .7); },
  marca(t) { nota(79, t, .12, 'triangle', .18); nota(86, t + .06, .16, 'triangle', .16); }, quita(t) { nota(79, t, .12, 'triangle', .14, { a: 67 }); }, clic(t) { nota(84, t, .07, 'triangle', .16); soplo(t, .03, .08, 5000, 3000, 1); }, mueve(t) { nota(76, t, .06, 'triangle', .1); }, record(t) { [76, 81, 88].forEach((m, i) => nota(m, t + i * .07, .3, 'triangle', .16)); }
};
const efecto = (k, b = 0, d) => { if (!ctx || ctx.state !== 'running' || A.efectos <= 0 || !EF[k]) return; try { EF[k](ctx.currentTime + .002, b, d); } catch {} };
globalThis.Sonido = { abre, volumen, ficha, archivo, carga, toca, para, cae, tiempo, aTiempo, efecto, get activo() { return !!sonando; }, get listo() { return !!ctx && ctx.state === 'running'; }, get ctx() { return ctx; }, get retraso() { return ctx ? retraso() * 1000 : 0; }, A };
})();
