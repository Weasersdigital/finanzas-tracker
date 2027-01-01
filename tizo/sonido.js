// Música y efectos originales, sintetizados al vuelo. Cada farol encendido añade un instrumento.
{
let ac, mus, fx, noise, sig = 0, paso = 0, tema = null, capas = 1, prisa = false, vol = { m: .7, e: .8 };
const hz = n => 440 * 2 ** ((n - 69) / 12);
const voz = (t, n, d, v, tipo, sal, f = 3000, at = .008) => { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter(); o.type = tipo; o.frequency.value = hz(n); l.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(l).connect(g).connect(sal); o.start(t); o.stop(t + d + .02); };
const soplo = (t, d, v, f, q, sal, f2) => { const b = ac.createBufferSource(), g = ac.createGain(), l = ac.createBiquadFilter(); b.buffer = noise; l.type = 'bandpass'; l.Q.value = q; l.frequency.setValueAtTime(f, t); if (f2) l.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + d); b.connect(l).connect(g).connect(sal); b.start(t, Math.random()); b.stop(t + d); };
const desliza = (a, b, d, v, tipo = 'triangle') => { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g).connect(fx); o.start(t); o.stop(t + d); };
// 0 silencio, 1 mantener. Compases de seis corcheas.
const TEMAS = {
  playa: { c: .19, ac: [[50, 57, 62, 65], [48, 55, 60, 64], [46, 53, 58, 62], [45, 52, 57, 61], [50, 57, 62, 65], [53, 57, 60, 65], [43, 50, 58, 62], [45, 52, 55, 61]], m: [74, 1, 77, 76, 1, 74, 72, 1, 67, 72, 1, 1, 70, 1, 74, 77, 1, 79, 76, 1, 1, 73, 1, 69, 74, 1, 81, 79, 1, 77, 77, 1, 72, 69, 1, 72, 70, 74, 79, 77, 74, 70, 73, 1, 76, 74, 1, 1] },
  tejados: { c: .165, ac: [[55, 59, 62, 67], [52, 59, 64, 67], [48, 55, 60, 64], [50, 57, 62, 66], [55, 59, 62, 67], [47, 54, 59, 62], [48, 55, 60, 67], [50, 54, 57, 60]], m: [79, 1, 74, 71, 74, 79, 76, 1, 71, 1, 67, 71, 72, 1, 76, 79, 76, 72, 74, 1, 1, 69, 72, 74, 71, 74, 79, 83, 1, 79, 78, 1, 74, 71, 1, 74, 76, 1, 79, 84, 1, 83, 81, 78, 74, 79, 1, 1] },
  muelle: { c: .18, ac: [[52, 55, 59, 64], [50, 57, 62, 66], [48, 55, 60, 64], [47, 54, 59, 63], [52, 55, 59, 64], [45, 52, 57, 60], [47, 54, 57, 63], [52, 55, 59, 64]], m: [71, 1, 1, 76, 1, 78, 74, 1, 69, 66, 1, 69, 67, 1, 72, 76, 1, 72, 75, 1, 1, 71, 1, 0, 79, 1, 76, 71, 1, 76, 72, 1, 69, 64, 1, 69, 66, 69, 75, 78, 1, 75, 76, 1, 1, 1, 0, 0] },
  faro: { c: .2, ac: [[48, 55, 60, 63], [44, 51, 56, 60], [46, 53, 58, 62], [43, 50, 55, 59]], m: [75, 1, 72, 1, 67, 1, 68, 1, 72, 75, 1, 72, 74, 1, 70, 65, 1, 70, 71, 1, 74, 79, 1, 1] },
  jefe: { c: .125, ac: [[40, 47, 52, 55], [40, 47, 52, 55], [41, 48, 53, 57], [39, 46, 51, 54]], m: [64, 0, 64, 67, 1, 64, 70, 1, 69, 67, 1, 64, 65, 0, 65, 69, 1, 72, 71, 1, 69, 66, 63, 1] }
};
function nota(t) {
  const T = TEMAS[tema]; if (!T) return; const c = T.c * (prisa ? .8 : 1), n = T.m.length, i = paso % n, a = T.ac[Math.floor(i / 6) % T.ac.length], k = i % 6, jefe = tema === 'jefe';
  if (k === 0) voz(t, a[0] - 12 + (jefe ? 12 : 0), c * 3, .34, 'triangle', mus, 900); if (k === 3) voz(t, a[1] - 12, c * 2.4, .22, 'triangle', mus, 900);
  voz(t, a[[1, 2, 3, 2, 3, 2][k]], c * 2.2, .085, 'sawtooth', mus, 1500);
  if (T.m[i] > 1) { let d = 1; while (T.m[(i + d) % n] === 1 && d < 7) d++; voz(t, T.m[i], c * d + .12, .15, 'triangle', mus, 5000, .015); if (capas > 1) voz(t, T.m[i] + 12, c * d * .7 + .05, .035, 'sine', mus); }
  if (capas > 1 || jefe) { soplo(t, .04, k % 3 ? .05 : .12, 7000, 1, mus); if (k === 0) soplo(t, .13, .5, 110, 1, mus, 55); if (k === 3) soplo(t, .1, .22, 1900, .8, mus); }
  if (capas > 2 && k === 0) for (const x of a.slice(1)) voz(t, x + 12, c * 6, .03, 'sawtooth', mus, 900, .25);
  paso++; return c;
}
globalThis.Sonido = {
  arranca() { if (ac) { ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); const l = ac.createDynamicsCompressor(); l.connect(ac.destination); mus = ac.createGain(); fx = ac.createGain(); mus.connect(l); fx.connect(l); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.volumen(vol.m, vol.e); setInterval(() => { if (document.hidden || ac.state !== 'running' || !tema) { sig = 0; return; } if (sig < ac.currentTime) sig = ac.currentTime + .05; while (sig < ac.currentTime + .18) sig += nota(sig) || .2; }, 40); },
  volumen(m, e) { vol = { m, e }; if (ac) { mus.gain.value = m * .75; fx.gain.value = e; } },
  musica(t, c, p) { if (t !== tema) { tema = t; paso = 0; } capas = c; prisa = p; },
  efecto(k, v) {
    if (!ac) return; const t = ac.currentTime;
    if (k === 'salto') desliza(240, 520, .14, .16); else if (k === 'pisa') { if (v > 6) soplo(t, .07, .18, 260, 1, fx); } else if (k === 'fogonazo') { soplo(t, .32, .6, 500, .8, fx, 2600); desliza(180, 760, .25, .18, 'sawtooth'); }
    else if (k === 'chispa') { const n = [74, 76, 79, 81, 84, 86, 88, 91][Math.min(7, v)]; voz(t, n, .16, .16, 'sine', fx, 9000); voz(t + .05, n + 7, .2, .1, 'sine', fx, 9000); }
    else if (k === 'plas') { soplo(t, .16, .6, 900, 1.5, fx, 260); desliza(420 + 70 * v, 130, .14, .16); } else if (k === 'caja') { soplo(t, .16, .7, 700, .7, fx, 200); } else if (k === 'cantaro') { soplo(t, .2, .5, 2600, 2, fx, 1200); voz(t, 91, .12, .1, 'triangle', fx, 9000); } else if (k === 'toc' || k === 'techo') soplo(t, .05, .35, 380, 2, fx);
    else if (k === 'golpe') { desliza(340, 90, .28, .26, 'square'); } else if (k === 'muere') { desliza(500, 60, .6, .2, 'sawtooth'); soplo(t, .6, .5, 3000, .6, fx, 300); } else if (k === 'agua') soplo(t, .5, .8, 1400, .7, fx, 200);
    else if (k === 'aviva') [62, 66, 69, 74].forEach((n, i) => voz(t + i * .06, n + (v === 'sal' ? 5 : 0), .3, .15, 'triangle', fx, 6000)); else if (k === 'farol') [57, 64, 69, 73, 76].forEach((n, i) => voz(t + i * .08, n + 12, .8, .12, 'sine', fx, 8000, .02)); else if (k === 'bote') [79, 83, 86, 91].forEach((n, i) => voz(t + i * .09, n, .4, .1, 'sine', fx, 8000));
    else if (k === 'cuerda') desliza(v ? 150 : 200, v ? 620 : 330, .26, .2, 'triangle'); else if (k === 'fuelle') { soplo(t, .4, .7, 400, .8, fx, 1800); } else if (k === 'bola') desliza(700, 300, .1, .12); else if (k === 'sal' || k === 'chorro') soplo(t, .14, .25, 3200, 1, fx); else if (k === 'pozo') desliza(420, 90, .4, .2);
    else if (k === 'campana') { [52, 64, 71.2, 76.4].forEach((n, i) => voz(t, n, 1.8 - i * .3, .2 / (i + 1), 'sine', fx, 6000)); soplo(t, .1, .5, 300, 1, fx); } else if (k === 'hiere') { [52, 58, 64, 75].forEach(n => voz(t, n, 1.2, .14, 'square', fx, 1800)); } else if (k === 'avisa') desliza(90, 150, .5, .25, 'sawtooth'); else if (k === 'prisa') [76, 76, 76].forEach((n, i) => voz(t + i * .14, n, .1, .16, 'square', fx));
    else if (k === 'fin' || k === 'vencido') [62, 66, 69, 74, 78, 81].forEach((n, i) => { voz(t + i * .11, n, 1.2, .15, 'triangle', fx, 7000, .02); voz(t + i * .11, n - 12, 1, .08, 'sine', fx); });
  }
};
}
