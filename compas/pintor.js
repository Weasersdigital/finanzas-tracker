// Dibujo con WebGL2. No sabe nada del juego: pinta un fondo, una lista de figuras y los efectos de luz.
//
// Todo son figuras definidas por su fórmula de distancia (SDF): bordes limpios a cualquier tamaño, borde y halo gratis.
// Orden de cada cuadro:  fondo (a menos resolución) → figuras en alto rango → resplandor de lo que pasa de 1 → final.
// Un color por encima de 1 es luz: resplandece. Por debajo es pintura plana.
(() => {
// smoothstep con los bordes al revés no está garantizado por la norma: aquí se hace a mano y vale en las dos direcciones
const CAB = '#version 300 es\nprecision highp float;\nprecision highp int;\n' + ['float', 'vec2', 'vec3'].flatMap(t => [['float', t], ...t === 'float' ? [] : [[t, t]]]).map(([e, t]) => `${t} suavePaso(${e} a, ${e} b, ${t} x){ x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }\n`).join('') + '#define smoothstep suavePaso\n';
// ---------- ayudas para los fondos y las tramas
const UTIL = `
#define PI 3.14159265
#define TAU 6.28318531
uniform float tiempo;   // tiempos de canción, sin saltos
uniform float bombo;    // 1 en el golpe de bombo y baja a 0 en medio tiempo
uniform float caja;     // lo mismo con la caja
uniform float pulso;    // lo mismo con cada nota de la melodía
uniform float nota;     // altura de la última nota, de 0 (grave) a 1 (aguda), suavizada
uniform float energia;  // fuerza de la canción ahora mismo, de 0 a 1
uniform float avance;   // parte del nivel recorrida, de 0 a 1
uniform float calma;    // 1 si quien juega ha pedido menos destellos
uniform vec2 cam;       // centro de la cámara en casillas
uniform float techo;    // altura en pantalla del techo del tramo, medida como «suelo»; 1.2 si no hay techo
uniform float giro;     // giro de la cámara, en radianes: el fondo no gira solo; puede girar con rota(giro) o con una parte
uniform vec3 cielo, cielo2, forma, forma2, luz, bloque, bloque2, borde, piso, piso2, linea, peligro, peligro2, acento; // paleta
uniform float anim[8];  // valores que anima el nivel (def.anima)
mat2 rota(float g){ float c = cos(g), s = sin(g); return mat2(c, -s, s, c); }
float azar(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float azar2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(azar2(i), azar2(i + vec2(1, 0)), f.x), mix(azar2(i + vec2(0, 1)), azar2(i + vec2(1, 1)), f.x), f.y); }
float sdCaja(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float sdTramo(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
float sdPoli(vec2 p, float n, float r){ float s = TAU / n, t = mod(atan(p.x, p.y), s) - s * .5; vec2 q = length(p) * vec2(sin(t), cos(t)) - vec2(0., r * cos(s * .5)); float h = r * sin(s * .5); q.x -= clamp(q.x, -h, h); return length(q) * sign(q.y); } // vértice arriba, r hasta el vértice
float sdTri(vec2 p, vec2 q){ p.x = abs(p.x); vec2 a = p - q * clamp(dot(p, q) / dot(q, q), 0., 1.), b = p - q * vec2(clamp(p.x / q.x, 0., 1.), 1.); float s = -sign(q.y); vec2 d = min(vec2(dot(a, a), s * (p.x * q.y - p.y * q.x)), vec2(dot(b, b), s * (p.y - q.y))); return -sqrt(d.x) * sign(d.y); } // isósceles con el pico en (0,0) y la base en y = q.y
float sdEstrella(vec2 p, float r, float n, float m){ float an = PI / n, en = PI / m; vec2 ac = vec2(cos(an), sin(an)), ec = vec2(cos(en), sin(en)); float bn = mod(atan(p.x, p.y), 2. * an) - an; p = length(p) * vec2(cos(bn), abs(sin(bn))); p -= r * ac; p += ec * clamp(-dot(p, ec), 0., r * ac.y / ec.y); return length(p) * sign(p.x); }
`;
// Lo que usa un nivel si no trae lo suyo
const BASE = {
  // vec3 fondo(vec2 p, float suelo, float an): p.y va de 0 (abajo) a 1 (arriba), p.x de 0 a an (ancho entre alto), suelo = altura en pantalla del suelo; px = tamaño de un píxel
  fondo: 'vec3 fondo(vec2 p, float suelo, float an){ return mix(cielo2, cielo, smoothstep(suelo, 1., p.y)); }',
  // color de los bloques: p en casillas del mundo, v de 0 (abajo) a 1 (arriba) dentro del bloque
  trama: 'vec3 trama(vec2 p, float v){ return mix(bloque2, bloque, v); }',
  // color del suelo: p en casillas, h = casillas por debajo de la línea
  piso: 'vec3 losas(vec2 p, float h){ vec2 q = fract(vec2(p.x / 4., h / 4.)) - .5; float l = smoothstep(.47, .49, max(abs(q.x), abs(q.y))); return mix(piso, piso2, l * .5) * (1. - .09 * h); }'
};
const VS_FONDO = CAB + 'layout(location=0) in vec2 q; out vec2 uv; void main(){ uv = q * .5 + .5; gl_Position = vec4(q, 0., 1.); }';
const FS_FONDO = n => CAB + UTIL + `uniform vec2 res; uniform float ySuelo; in vec2 uv; out vec4 sale; float px;
${n.fondo || BASE.fondo}
void main(){ px = 1. / res.y; vec3 c = fondo(vec2(uv.x * res.x / res.y, uv.y), ySuelo, res.x / res.y); sale = vec4(max(c, 0.), 1.); }`;

// ---------- figuras
const VS_FIG = CAB + `layout(location=0) in vec2 q; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; layout(location=3) in vec4 i2; layout(location=4) in vec4 i3; layout(location=5) in vec4 i4;
uniform vec4 vista; uniform vec2 gira; uniform float px; out vec2 p, wp; flat out vec2 h; flat out vec4 v1, v2, v3, v4;
void main(){ float m = max(i4.y, 0.) + px * 1.5; h = i0.zw; vec2 l = q * (h + m); p = l; float c = cos(i1.x), s = sin(i1.x); vec2 w = i0.xy + vec2(c * l.x - s * l.y, s * l.x + c * l.y); wp = w; vec2 v = w - vista.xy; v = vec2(gira.x * v.x - gira.y * v.y, gira.y * v.x + gira.x * v.y); v1 = i1; v2 = i2; v3 = i3; v4 = i4; gl_Position = vec4(v * vista.zw, 0., 1.); }`;
const FS_FIG = n => CAB + UTIL + `uniform float px; in vec2 p, wp; flat in vec2 h; flat in vec4 v1, v2, v3, v4; out vec4 sale;
${n.trama || BASE.trama}
${n.piso || BASE.piso}
void main(){ int t = int(v1.y + .5); float a0 = v1.z, a1 = v1.w, d, gr = v4.x; vec3 rel = v2.rgb; float ar = v2.a;
  if (t == 0) { d = sdCaja(p, h - a0) - a0; if (a1 > 0.) ar *= 1. - a1 * clamp(.5 - p.y / (2. * h.y), 0., 1.); }
  else if (t == 1) { d = sdTri(vec2(p.x, p.y - h.y + a0 * 1.6), vec2(h.x - a0 * 1.3, -2. * h.y + a0 * 2.6)) - a0; rel *= 1. + a1 * (p.y / h.y); }
  else if (t == 2) { float m = min(h.x, h.y), k0 = length(p / h), k1 = length(p / (h * h)); d = h.x == h.y ? length(p) - m : k0 < .001 ? -m : k0 * (k0 - 1.) / k1; rel *= 1. + a1 * (p.y / h.y); }
  else if (t == 3) { float g = atan(p.y, p.x) * a0 / TAU, r = length(p); d = (r - h.x + a1 * fract(g + r * .35)) * .8; }
  else if (t == 4) d = sdPoli(p, a0, h.x - a1) - a1;
  else if (t == 5) d = sdEstrella(p, h.x, a0, a1);
  else if (t == 6) { float g = a0; d = min(sdTramo(p, vec2(-h.x + g, h.y - g), vec2(h.x - g, 0.)), sdTramo(p, vec2(-h.x + g, -h.y + g), vec2(h.x - g, 0.))) - g; }
  else if (t == 7) { vec2 q = vec2(abs(p.x), p.y), s = vec2(sin(a0), cos(a0)); float r = h.x - a1; d = (s.y * q.x > s.x * q.y ? length(q - s * r) : abs(length(q) - r)) - a1; }
  else if (t == 8) { float l = clamp(1. - length(p / h), 0., 1.); sale = vec4(rel * ar * pow(l, a0), 0.); return; } // luz redonda
  else if (t == 9) { vec2 u = p / h; float l = pow(clamp(1. - abs(u.x), 0., 1.), a0) * mix(1., clamp(1. - u.y, 0., 2.) * .5, a1); sale = vec4(rel * ar * l, 0.); return; } // haz de luz; a1: se apaga hacia arriba
  else if (t == 10 || t == 16) { float u = v3.a < 0. ? clamp((wp.y - v3.x) / v3.y, 0., 1.) : p.y / (2. * h.y) + .5; if (t == 10) d = sdCaja(p, h) - px * .7; else { vec2 q = p; if (a0 > .5 && a0 < 2.5) q.x = -q.x; if (a0 > 1.5) q.y = -q.y; d = max(dot(q, normalize(h.yx)), max(-h.x - q.x, -h.y - q.y) - px * .7); } rel = trama(wp, u); if (t == 10) ar *= mix(1., smoothstep(-.5, 4.5, wp.y - a0), a1); } // bloque con trama (a1: se deshace al acercarse a la altura a0) o cuña (a0: esquina del ángulo recto). Si el borde tiene opacidad negativa, trae la base y el alto de la pieza a la que pertenece
  else if (t == 11) { float z = a1 > 0. ? wp.y - a0 : a0 - wp.y; if (z < 0.) discard; sale = vec4(losas(vec2(wp.x, a0 - z), z), 1.); return; } // suelo (a1 = 0) o techo (a1 = 1) que empieza en y = a0
  else if (t == 12) { d = min(sdCaja(p, vec2(h.x, a0)), sdCaja(p, vec2(a0, h.y))); }
  else if (t == 13) { d = max(length(p + vec2(0., h.y)) - h.x, -p.y - h.y); } // media luna apoyada
  else if (t == 15) { if (p.x < -h.x + p.y * a0 || p.x >= h.x - p.y * a1) discard; d = abs(p.y) - h.y - gr * p.x / h.x; } // cinta: trozos que se pegan sin que se note la junta. a0, a1: tangente de medio giro en cada punta, para cortarla al sesgo; gr: lo que engorda de la mitad a la punta
  else d = sdTramo(p, vec2(-h.x + h.y, 0.), vec2(h.x - h.y, 0.)) - h.y; // 14: tramo con puntas redondas
  float den = clamp(.5 - d / px, 0., 1.), bor = gr > 0. && v3.a > 0. ? clamp(.5 - (abs(d + gr * .5) - gr * .5) / px, 0., 1.) * v3.a : 0.;
  float al = max(ar * den * (1. - bor), 0.) ; vec3 c = rel * al + v3.rgb * bor * den; al += bor * den;
  if (v4.y > 0.) { float g = clamp(1. - max(d, 0.) / v4.y, 0., 1.); c += v3.rgb * v4.z * g * g * g * (1. - al); }
  if (al <= 0. && c.r + c.g + c.b <= .002) discard; sale = vec4(c, al * (1. - v4.w)); }`;

// ---------- resplandor y final
const FS_BAJA = CAB + `uniform sampler2D tex; uniform vec2 paso; uniform float corta, esc; in vec2 uv; out vec4 sale;
vec3 t(vec2 o){ vec3 c = texture(tex, uv + o * paso).rgb; if (corta > 0.) { c *= esc; float m = max(c.r, max(c.g, c.b)); c *= max(m - corta, 0.) / max(m, .0001); c = min(c, vec3(6.)); } return c; }
void main(){ sale = vec4((t(vec2(0.)) * 4. + t(vec2(-1., -1.)) * 1. + t(vec2(1., -1.)) + t(vec2(-1., 1.)) + t(vec2(1., 1.)) + (t(vec2(-2., 0.)) + t(vec2(2., 0.)) + t(vec2(0., -2.)) + t(vec2(0., 2.))) * .5) / 10., 1.); }`;
const FS_SUBE = CAB + `uniform sampler2D tex; uniform vec2 paso; uniform float peso; in vec2 uv; out vec4 sale;
void main(){ vec3 c = texture(tex, uv).rgb * 4.; c += texture(tex, uv + vec2(paso.x, 0.)).rgb * 2. + texture(tex, uv - vec2(paso.x, 0.)).rgb * 2. + texture(tex, uv + vec2(0., paso.y)).rgb * 2. + texture(tex, uv - vec2(0., paso.y)).rgb * 2.; c += texture(tex, uv + paso).rgb + texture(tex, uv - paso).rgb + texture(tex, uv + vec2(paso.x, -paso.y)).rgb + texture(tex, uv + vec2(-paso.x, paso.y)).rgb; sale = vec4(c / 16. * peso, 1.); }`;
const FS_FINAL = CAB + `uniform sampler2D tex, res1; uniform vec2 res, gira; uniform vec4 vista, onda[3]; uniform vec3 tinte; uniform float esc, croma, vineta, flash, vuelta, resp, ySuelo, yTecho, espejo, grano, pagina; in vec2 uv; out vec4 sale;
vec3 t(vec2 u){ return texture(tex, u).rgb * esc; }
float az(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec2 mundo(vec2 u){ vec2 v = (u * 2. - 1.) / vista.zw; return vista.xy + vec2(gira.x * v.x + gira.y * v.y, -gira.y * v.x + gira.x * v.y); }
vec2 pantalla(vec2 w){ vec2 v = w - vista.xy; v = vec2(gira.x * v.x - gira.y * v.y, gira.y * v.x + gira.x * v.y); return v * vista.zw * .5 + .5; }
void main(){ vec2 u = uv; float an = res.x / res.y;
  if (pagina > 0.) { vec2 q = uv * 2. - 1.; float s = sin(pagina) / 2.6, X = q.x / (cos(pagina) - q.x * s), Y = q.y * (1. + X * s); if (abs(X) > 1. || abs(Y) > 1. || 1. + X * s < 0.) { sale = vec4(texture(res1, uv).rgb * .3, 1.); return; } u = vec2(X, Y) * .5 + .5; } // la pantalla gira como una página: 0 del derecho, pi del revés
  for (int i = 0; i < 3; i++) if (onda[i].w > 0.) { vec2 d = (u - onda[i].xy) * vec2(an, 1.); float r = length(d), k = (r - onda[i].z) / .09; if (abs(k) < 1. && r > .001) u -= d / r * vec2(1. / an, 1.) * onda[i].w * (1. - k * k) * k; }
  vec2 o = (u - .5) * croma; vec3 c = croma > .0002 ? vec3(t(u + o).r, t(u).g, t(u - o).b) : t(u);
  if (espejo > 0.) { vec2 w = mundo(u); float y = w.y < ySuelo ? ySuelo : w.y > yTecho ? yTecho : 1e9; if (y < 1e8) { float h = abs(w.y - y), g = (az(gl_FragCoord.xy) - .5) * h * .22; vec2 m = pantalla(vec2(w.x + g, 2. * y - w.y)); if (m.y > 0. && m.y < 1.) c += t(m) * espejo * exp(-h * .75) * smoothstep(0., .04, m.y) * smoothstep(1., .96, m.y); } }
  c += texture(res1, u).rgb * resp; c = mix(c, tinte, flash); if (vuelta > 0.) c = mix(c, 1. - clamp(c, 0., 1.), vuelta);
  vec2 q = uv - .5; c *= 1. - vineta * dot(q, q) * 1.6; vec3 x = max(c - .86, 0.); c = min(c, .86) + .14 * (1. - exp(-x / .14)); c += (az(gl_FragCoord.xy + grano) - .5) / 200.; sale = vec4(c, 1.); }`;

const TIPO = { caja: 0, tri: 1, disco: 2, sierra: 3, poli: 4, estrella: 5, galon: 6, arco: 7, luz: 8, haz: 9, bloque: 10, suelo: 11, cruz: 12, media: 13, tramo: 14, cinta: 15, cuna: 16 };
const PAL = ['cielo', 'cielo2', 'forma', 'forma2', 'luz', 'bloque', 'bloque2', 'borde', 'piso', 'piso2', 'linea', 'peligro', 'peligro2', 'acento'];
const hex = s => { if (Array.isArray(s)) return s; const n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

function crea(lienzo) {
  const gl = lienzo.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', desynchronized: false }); if (!gl) return null;
  // todo lo que vive en la tarjeta gráfica se crea aquí dentro, porque puede perderse (al cambiar de aplicación en un móvil, por ejemplo) y hay que rehacerlo
  let par, vq, ib, vi, baja, sube, final; const TAM = 20, estilos = {}; let cap = 4096, dat = new Float32Array(cap * TAM), n = 0;
  const monta = () => { gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); par = gl.getExtension('KHR_parallel_shader_compile');
  const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  vq = gl.createVertexArray(); gl.bindVertexArray(vq); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  ib = gl.createBuffer(); vi = gl.createVertexArray();
  gl.bindVertexArray(vi); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, ib); for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, TAM * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1); } gl.bindVertexArray(null);
  baja = programa(VS_FONDO, FS_BAJA); sube = programa(VS_FONDO, FS_SUBE); final = programa(VS_FONDO, FS_FINAL); for (const id in estilos) estilos[id] = hazEstilo(estilos[id].n); ef = es = null; br = []; W = H = 0; };

  const programa = (vs, fs) => { const p = gl.createProgram(), S = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); return o; }); gl.linkProgram(p); return { p, S, u: null }; };
  const listo = P => !par || gl.getProgramParameter(P.p, par.COMPLETION_STATUS_KHR);
  const usa = P => { if (!P.u) { if (gl.isContextLost()) return {}; if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) throw new Error('Programa de dibujo: ' + (P.S.map(s => gl.getShaderInfoLog(s)).join('\n') || gl.getProgramInfoLog(P.p))); P.u = {}; const k = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < k; i++) { const c = gl.getActiveUniform(P.p, i).name.replace('[0]', ''); P.u[c] = gl.getUniformLocation(P.p, c); } } gl.useProgram(P.p); return P.u; };
  // un «estilo» por nivel: su fondo, la trama de sus bloques y su suelo
  const hazEstilo = n => ({ n, f: programa(VS_FONDO, FS_FONDO(n)), g: programa(VS_FIG, FS_FIG(n)) }), estilo = (id, n) => estilos[id] ||= hazEstilo(n || {});

  // texturas donde se dibuja, con media precisión si se puede
  let fmt = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], esc = 1;
  const tex = (w, h, f) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f[0], w, h, 0, f[1], f[2], null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, b, w, h, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE }; };
  const libera = o => { if (o) { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.b); } };
  let W = 0, H = 0, ef = null, es = null, br = [], pide = null; const cal = { esc: 1, fondo: .5, capas: 5, espejo: 1 }; monta();
  { const p = tex(4, 4, fmt); if (!p.ok) { fmt = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]; esc = 2; } libera(p); }
  lienzo.addEventListener('webglcontextlost', e => e.preventDefault()); lienzo.addEventListener('webglcontextrestored', () => { monta(); if (pide) mide(...pide); });
  function mide(w, h, c) { pide = [w, h]; Object.assign(cal, c); w = Math.max(16, Math.round(w * cal.esc)); h = Math.max(16, Math.round(h * cal.esc)); const fw = Math.max(8, Math.round(w * cal.fondo)), fh = Math.max(8, Math.round(h * cal.fondo)); if (w === W && h === H && ef && ef.w === fw && br.length === cal.capas) return; W = w; H = h; lienzo.width = w; lienzo.height = h; libera(ef); libera(es); br.forEach(libera); ef = tex(fw, fh, fmt); es = tex(w, h, fmt); br = []; let a = w, b = h; for (let i = 0; i < cal.capas; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); br.push(tex(a, b, fmt)); } }
  const a = { // lo que lee el que monta la escena
    gl, lienzo, TIPO, get W() { return W; }, get H() { return H; }, get n() { return n; }, cal, mide, estilo, perdido: () => gl.isContextLost(),
    preparado: id => { const e = estilos[id]; return !e || listo(e.f) && listo(e.g); },
    remata: id => { const e = estilos[id]; if (e && !par) for (const q of [e.f, e.g]) if (!q.u) { usa(q); return true; } return false; }, // sin preparación en paralelo: termina un programa ahora, que se está quieto, y dice si queda faena
    empieza() { n = 0; },
    // figura: tipo, centro, medio ancho, medio alto, giro, dos parámetros, relleno y opacidad, borde y opacidad, grosor del borde, radio y fuerza del halo, suma (1 = luz)
    fig(t, x, y, hw, hh, rot, p0, p1, c, ca, b, ba, g, r, f, s) { if (n === cap) { const d = new Float32Array((cap *= 2) * TAM); d.set(dat); dat = d; } let i = n++ * TAM; dat[i++] = x; dat[i++] = y; dat[i++] = hw; dat[i++] = hh; dat[i++] = rot; dat[i++] = t; dat[i++] = p0; dat[i++] = p1; dat[i++] = c[0]; dat[i++] = c[1]; dat[i++] = c[2]; dat[i++] = ca; dat[i++] = b[0]; dat[i++] = b[1]; dat[i++] = b[2]; dat[i++] = ba; dat[i++] = g; dat[i++] = r; dat[i++] = f; dat[i] = s; },
    // pinta: E = { estilo, cam: {x, y, px (píxeles por casilla), rot}, mus: {tiempo, bombo, caja, ...}, pal, ySuelo, yTecho, anima: [8], fx: {...} }, destino opcional para miniaturas
    pinta(E) {
      const S = estilos[E.estilo], esp = E.cam.px * (cal.px || 1) * cal.esc, k = 2 * esp, vx = k / W, vy = k / H, c = Math.cos(E.cam.rot), s = Math.sin(E.cam.rot), fx = E.fx, M = E.mus, suelo = .5 + (E.ySuelo - E.cam.y) * vy * .5, techo = Math.min(1.2, .5 + ((E.yTecho ?? 1e9) - E.cam.y) * vy * .5);
      const globales = u => { for (const q of ['tiempo', 'bombo', 'caja', 'pulso', 'nota', 'energia', 'avance', 'calma']) if (u[q]) gl.uniform1f(u[q], M[q] || 0); if (u.cam) gl.uniform2f(u.cam, E.cam.x, E.cam.y); if (u.giro) gl.uniform1f(u.giro, E.cam.rot); if (u.techo) gl.uniform1f(u.techo, techo); for (const q of PAL) if (u[q]) gl.uniform3fv(u[q], E.pal[q]); if (u.anim) gl.uniform1fv(u.anim, E.anima); };
      gl.disable(gl.BLEND); gl.bindVertexArray(vq); gl.bindFramebuffer(gl.FRAMEBUFFER, ef.b); gl.viewport(0, 0, ef.w, ef.h); let u = usa(S.f); globales(u); gl.uniform2f(u.res, ef.w, ef.h); if (u.ySuelo) gl.uniform1f(u.ySuelo, suelo); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, es.b); gl.viewport(0, 0, W, H); u = usa(sube); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ef.t); gl.uniform1i(u.tex, 0); { const q = cal.fondo < .5 ? .58 : .3; gl.uniform2f(u.paso, q / ef.w, q / ef.h); } gl.uniform1f(u.peso, 1 / esc); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (esc !== 1) for (let i = 0; i < n * TAM; i += TAM) for (const j of [8, 9, 10, 12, 13, 14]) dat[i + j] /= esc;
      gl.bindVertexArray(vi); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, dat.subarray(0, n * TAM), gl.STREAM_DRAW); u = usa(S.g); globales(u); gl.uniform4f(u.vista, E.cam.x, E.cam.y, vx, vy); gl.uniform2f(u.gira, c, s); gl.uniform1f(u.px, 1 / esp); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.disable(gl.BLEND); gl.bindVertexArray(vq); u = usa(baja); gl.uniform1i(u.tex, 0); let de = es; for (let i = 0; i < br.length; i++) { const d = br[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.b); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, de.t); gl.uniform2f(u.paso, 1 / de.w, 1 / de.h); gl.uniform1f(u.corta, i ? 0 : 1); gl.uniform1f(u.esc, esc); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); de = d; }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); u = usa(sube); gl.uniform1i(u.tex, 0); gl.uniform1f(u.peso, .9); for (let i = br.length - 1; i > 0; i--) { const d = br[i - 1], o = br[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.b); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, o.t); gl.uniform2f(u.paso, 1 / o.w, 1 / o.h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); u = usa(final); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, br[0].t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, es.t); gl.uniform1i(u.tex, 0); gl.uniform1i(u.res1, 1); gl.uniform2f(u.res, W, H); gl.uniform2f(u.gira, c, s); gl.uniform4f(u.vista, E.cam.x, E.cam.y, vx, vy);
      const O = new Float32Array(12); fx.ondas.slice(-3).forEach((o, i) => { const x = o.x - E.cam.x, y = o.y - E.cam.y; O.set([(c * x - s * y) * vx * .5 + .5, (s * x + c * y) * vy * .5 + .5, o.r, o.f], i * 4); }); gl.uniform4fv(u.onda, O);
      gl.uniform3fv(u.tinte, fx.tinte); gl.uniform1f(u.flash, fx.flash); gl.uniform1f(u.esc, esc); gl.uniform1f(u.croma, fx.croma); gl.uniform1f(u.vineta, fx.vineta); gl.uniform1f(u.vuelta, fx.vuelta || 0); gl.uniform1f(u.pagina, fx.pagina || 0); gl.uniform1f(u.resp, fx.resp); gl.uniform1f(u.ySuelo, E.ySuelo); gl.uniform1f(u.yTecho, E.yTecho ?? 1e9); gl.uniform1f(u.espejo, cal.espejo * fx.espejo); gl.uniform1f(u.grano, (M.tiempo * 7.13) % 50); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
  return a;
}
globalThis.Pintor = { crea, TIPO, PAL, hex };
})();
