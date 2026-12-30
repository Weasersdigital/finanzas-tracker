// Mundo: convierte los datos reales (mapa.json, edificios.json) en geometría 3D y colisiones.
// Coordenadas: metros desde la Plaça Major. x = este, z = sur, y = altura.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT, matSuelo, matCasa, matPiedra, matPintura } from './materiales.js';
const Mundo = (() => {
const M = {}; let D;
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
M.hash = hash;
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;

// ---------- altura del terreno (malla de 50 m, mismos triángulos que el suelo)
M.alt = (x, z) => {
  const fx = Math.min(Math.max((x - D.x0) / D.g, 0), D.nx - 1.001), fz = Math.min(Math.max((z - D.z0) / D.g, 0), D.nz - 1.001);
  const i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, k = j * D.nx + i, h = D.h;
  return a + b <= 1 ? h[k] + (h[k + 1] - h[k]) * a + (h[k + D.nx] - h[k]) * b
    : h[k + D.nx + 1] + (h[k + D.nx] - h[k + D.nx + 1]) * (1 - a) + (h[k + 1] - h[k + D.nx + 1]) * (1 - b);
};

// ---------- rejillas espaciales
class Rejilla {
  constructor(c) { this.c = c; this.m = new Map(); }
  k(i, j) { return (i + 5000) * 10007 + j + 5000; }
  add(x0, z0, x1, z1, v) {
    const c = this.c;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
      const k = this.k(i, j); let l = this.m.get(k); if (!l) this.m.set(k, l = []); l.push(v);
    }
  }
  at(x, z) { return this.m.get(this.k(Math.floor(x / this.c), Math.floor(z / this.c))) || []; }
  caja(x0, z0, x1, z1, f) {
    const c = this.c;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) { const l = this.m.get(this.k(i, j)); if (l) for (const v of l) f(v); }
  }
}
M.Rejilla = Rejilla;
M.muros = new Rejilla(12);          // segmentos de colisión [ax,az,bx,bz,ymin,ymax]
const muro = (ax, az, bx, bz, y0, y1) => M.muros.add(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), [ax, az, bx, bz, y0, y1]);
M.muro = muro;
const suelo = new Rejilla(20), cintas = new Rejilla(12);
let GV, GI, GK;

const enTri = (x, z, ax, az, bx, bz, cx, cz) => {
  const d1 = (x - bx) * (az - bz) - (ax - bx) * (z - bz), d2 = (x - cx) * (bz - cz) - (bx - cx) * (z - cz), d3 = (x - ax) * (cz - az) - (cx - ax) * (z - az);
  return !((d1 < -.02 || d2 < -.02 || d3 < -.02) && (d1 > .02 || d2 > .02 || d3 > .02));
};
M.tipoSuelo = (x, z) => {
  for (const t of suelo.at(x, z)) {
    const a = GI[t] * 2, b = GI[t + 1] * 2, c = GI[t + 2] * 2;
    if (enTri(x * 10, z * 10, GV[a], GV[a + 1], GV[b], GV[b + 1], GV[c], GV[c + 1])) return D.kinds[GK[GI[t]]];
  }
  return null;
};
const enCinta = (x, z) => {
  const r = [];
  for (const q of cintas.at(x, z)) {
    const [p, n] = q;
    if (enTri(x, z, p[0], p[1], p[2], p[3], n[0], n[1]) || enTri(x, z, p[2], p[3], n[2], n[3], n[0], n[1])) {
      const mx = (p[0] + p[2]) / 2, mz = (p[1] + p[3]) / 2, dx = (n[0] + n[2]) / 2 - mx, dz = (n[1] + n[3]) / 2 - mz;
      const t = Math.min(1, Math.max(0, ((x - mx) * dx + (z - mz) * dz) / (dx * dx + dz * dz || 1)));
      r.push(p.y + (n.y - p.y) * t);
    }
  }
  return r;
};
// altura y tipo de superficie bajo un punto, eligiendo nivel (puente / calle / túnel)
M.piso = (x, z, yref) => {
  let y = -1e9, k = null, bajo = 1e9;
  const pon = (v, t) => { if (v <= yref + .9 && v > y) { y = v; k = t; } if (v < bajo) bajo = v; };
  for (const v of enCinta(x, z)) pon(v + .03, 'asphalt');
  const t = M.tipoSuelo(x, z), h = M.alt(x, z);
  if (t) pon(h + (t === 'sidewalk' ? .13 : 0), t);
  else if (!k && (Math.abs(x) > 1790 || z < -1990 || z > 1990)) pon(h, 'dry');
  if (k === null) return bajo < 1e9 ? { y: bajo, k: 'asphalt' } : { y: h, k: 'asphalt' };
  return { y, k };
};

// ---------- constructor de geometría
class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.t = []; this.c = []; this.i = []; this.v = 0; }
  // cuadrilátero a-b (abajo) c-d (arriba, c sobre b)
  quad(a, b, c, d, n, uv, t, col) {
    if (t[0] === 8 && this.rej) return this.rej.quad(a, b, c, d, n, uv, t, col);
    for (const q of [a, b, c, d]) this.p.push(q[0], q[1], q[2]);
    for (let k = 0; k < 4; k++) { this.n.push(n[0], n[1], n[2]); this.t.push(t[0], t[1], t[2], t[3]); this.c.push(col[0], col[1], col[2]); }
    this.u.push(uv[0], uv[1], uv[2], uv[3], uv[4], uv[5], uv[6], uv[7]);
    const v = this.v, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cara = (e[1] * w[2] - e[2] * w[1]) * n[0] + (e[2] * w[0] - e[0] * w[2]) * n[1] + (e[0] * w[1] - e[1] * w[0]) * n[2];
    if (cara >= 0) this.i.push(v, v + 1, v + 2, v, v + 2, v + 3); else this.i.push(v, v + 2, v + 1, v, v + 3, v + 2); this.v += 4;
  }
  caja(cx, cy, cz, lx, ly, lz, ang, t, col) {
    const s = Math.sin(ang), c = Math.cos(ang), P = (x, y, z) => [cx + x * c - z * s, cy + y, cz + x * s + z * c], N = (x, z) => [x * c - z * s, 0, x * s + z * c];
    const a = lx / 2, b = ly / 2, d = lz / 2, T = [t, .5, 1, lx], uv = (w, h) => [0, 0, w, 0, w, h, 0, h];
    this.quad(P(-a, -b, d), P(a, -b, d), P(a, b, d), P(-a, b, d), N(0, 1), uv(lx, ly), T, col); this.quad(P(a, -b, -d), P(-a, -b, -d), P(-a, b, -d), P(a, b, -d), N(0, -1), uv(lx, ly), T, col);
    this.quad(P(a, -b, d), P(a, -b, -d), P(a, b, -d), P(a, b, d), N(1, 0), uv(lz, ly), T, col); this.quad(P(-a, -b, -d), P(-a, -b, d), P(-a, b, d), P(-a, b, -d), N(-1, 0), uv(lz, ly), T, col);
    this.quad(P(-a, b, d), P(a, b, d), P(a, b, -d), P(-a, b, -d), [0, 1, 0], uv(lx, lz), T, col); this.quad(P(-a, -b, -d), P(a, -b, -d), P(a, -b, d), P(-a, -b, d), [0, -1, 0], uv(lx, lz), T, col);
  }
  malla(mat, sombra = true) {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('aU', f(this.u, 2)); g.setAttribute('aT', f(this.t, 4)); g.setAttribute('aC', f(this.c, 3));
    g.setIndex(new THREE.BufferAttribute(this.v > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = sombra; m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
  }
}

M.uni = MAT.uni;

// ---------- suelo
function hazSuelo(esc) {
  let nv = 0, ni = 0; const G = D.ground.map(q => { const v = new Int16Array(bytes(q.v)), i = new Uint32Array(bytes(q.i)); nv += v.length / 2; ni += i.length; return { k: D.kinds.indexOf(q.k), v, i }; });
  GV = new Int16Array(nv * 2); GI = new Uint32Array(ni); GK = new Uint8Array(nv);
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3); let a = 0, b = 0;
  const SW = D.kinds.indexOf('sidewalk');
  for (const q of G) {
    GV.set(q.v, a * 2);
    for (let j = 0; j < q.i.length; j++) GI[b + j] = q.i[j] + a;
    for (let j = 0; j < q.v.length / 2; j++) {
      const x = q.v[j * 2] / 10, z = q.v[j * 2 + 1] / 10, k = a + j; GK[k] = q.k;
      pos[k * 3] = x; pos[k * 3 + 1] = M.alt(x, z) + (q.k === SW ? .13 : 0); pos[k * 3 + 2] = z; nor[k * 3 + 1] = 1;
    }
    a += q.v.length / 2; b += q.i.length;
  }
  for (let t = 0; t < ni; t += 3) {
    const p = GI[t] * 2, q = GI[t + 1] * 2, r = GI[t + 2] * 2;
    suelo.add(Math.min(GV[p], GV[q], GV[r]) / 10, Math.min(GV[p + 1], GV[q + 1], GV[r + 1]) / 10, Math.max(GV[p], GV[q], GV[r]) / 10, Math.max(GV[p + 1], GV[q + 1], GV[r + 1]) / 10, t);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aK', new THREE.BufferAttribute(GK, 1)); g.setIndex(new THREE.BufferAttribute(GI, 1));
  const m = new THREE.Mesh(g, matSuelo(D.kinds)); m.receiveShadow = true; m.frustumCulled = false; esc.add(m);
  // campo alrededor del mapa
  const bx = 1800, bz = 2000, R = 4200, P = [], y = (x, z) => M.alt(x, z) - .02;
  const F = (x0, z0, x1, z1) => { const n = 24; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const u = t => x0 + (x1 - x0) * t, w = t => z0 + (z1 - z0) * t; const L = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? [[i / n, j / 2], [(i + 1) / n, j / 2], [(i + 1) / n, (j + 1) / 2], [i / n, (j + 1) / 2]] : [[j / 2, i / n], [(j + 1) / 2, i / n], [(j + 1) / 2, (i + 1) / n], [j / 2, (i + 1) / n]]; const q = L.map(([s, t]) => [u(s), y(u(s), w(t)), w(t)]); for (const k of [0, 2, 1, 0, 3, 2]) P.push(...q[k]); } };
  F(-R, -R, R, -bz); F(-R, bz, R, R); F(-R, -bz, -bx, bz); F(bx, -bz, R, bz);
  const e = new THREE.BufferGeometry(), nk = P.length / 3, ek = new Uint8Array(nk), eI = [], kF = D.kinds.indexOf('farm'), kO = D.kinds.indexOf('orchard'), kD = D.kinds.indexOf('dry');
  for (let i = 0; i < nk; i++) { const h = hash((i / 6) | 0, 4.7); ek[i] = h < .55 ? kO : h < .85 ? kF : kD; } for (let i = 0; i < nk; i += 3) { const c = (P[i * 3 + 5] - P[i * 3 + 2]) * (P[i * 3 + 6] - P[i * 3]) - (P[i * 3 + 3] - P[i * 3]) * (P[i * 3 + 8] - P[i * 3 + 2]); eI.push(i, c > 0 ? i + 1 : i + 2, c > 0 ? i + 2 : i + 1); }
  const eN = new Float32Array(nk * 3); for (let i = 1; i < eN.length; i += 3) eN[i] = 1; e.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); e.setAttribute('normal', new THREE.BufferAttribute(eN, 3)); e.setAttribute('aK', new THREE.BufferAttribute(ek, 1)); e.setIndex(eI);
  const w = new THREE.Mesh(e, m.material); w.receiveShadow = true; esc.add(w);
}

// ---------- marcas viales, bordillos
function hazMarcas(esc) {
  const P = [], I = []; let n = 0;
  const cinta = (ax, az, bx, bz, w, yf) => {
    const l = Math.hypot(bx - ax, bz - az) || 1, ox = -(bz - az) / l * w / 2, oz = (bx - ax) / l * w / 2, ya = yf(ax, az), yb = yf(bx, bz);
    P.push(ax + ox, ya, az + oz, ax - ox, ya, az - oz, bx - ox, yb, bz - oz, bx + ox, yb, bz + oz); I.push(n, n + 2, n + 1, n, n + 3, n + 2); n += 4;
  };
  const sy = (x, z) => M.alt(x, z) + .025, ry = (x, z) => { const c = enCinta(x, z); return c.length ? c[0] + .055 : sy(x, z); };
  for (const [ax, az, bx, bz] of D.zebra) {
    const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, k = Math.max(2, Math.round(l - .3)), s = l / k;
    for (let i = 0; i < k; i++) { const t = (i + .5) * s, x = ax + dx * t, z = az + dz * t; cinta(x - dz * 1.8, z + dx * 1.8, x + dz * 1.8, z - dx * 1.8, .5, sy); }
  }
  for (const r of M.vias) {
    const big = ['primary', 'secondary', 'tertiary', 'motorway'].includes(r.c), yf = r.rib ? ry : sy;
    if (!big && !(r.c === 'residential' && r.w >= 7.4 && !r.ow)) continue;
    const lineas = []; if (!r.ow) lineas.push([0, 2, 3.5]); if (big && !r.town) lineas.push([r.w / 2 - .3, 4, 0], [-r.w / 2 + .3, 4, 0]);
    if (r.c === 'motorway') lineas.push([0, 3, 6]);
    for (const [o, a, gap] of lineas) for (let s = gap ? 5 : 0; s < r.L - (gap ? 5 : .1); s += a + gap) {
      const e = Math.min(s + a, r.L), p = r.en(s), q = r.en(e); if (o && !gap && r.L < 12) continue;
      cinta(p.x - p.dz * o, p.z + p.dx * o, q.x - q.dz * o, q.z + q.dx * o, .12, yf);
    }
  }
  for (const s of D.signs) if (!s[7]) { const [t, x, z, dx, dz, w, ow] = s, h = ow ? w : w / 2, o = ow ? 0 : w / 4; if (t === 1) cinta(x - dz * (o - h / 2 + .2), z + dx * (o - h / 2 + .2), x - dz * (o + h / 2 - .2), z + dx * (o + h / 2 - .2), .4, sy); else for (let i = -h / 2 + .4; i < h / 2 - .2; i += .9) cinta(x - dz * (o + i), z + dx * (o + i), x - dz * (o + i + .5), z + dx * (o + i + .5), .3, sy); }
  for (const c of D.park) for (let i = 0; i + 3 < c.length; i += 2) cinta(c[i] / 10, c[i + 1] / 10, c[i + 2] / 10, c[i + 3] / 10, .1, sy);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); const N = new Float32Array(P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  const m = new THREE.Mesh(g, matPintura('#c9c8c2')); m.receiveShadow = true; esc.add(m);
  // bordillos
  const K = [], KI = [], KN = []; let k = 0; const cu = (p, n) => { for (const q of p) { K.push(...q); KN.push(...n); } KI.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; };
  for (const c of D.kerb) for (let i = 0; i + 3 < c.length; i += 2) {
    const ax = c[i] / 10, az = c[i + 1] / 10, bx = c[i + 2] / 10, bz = c[i + 3] / 10, a = M.alt(ax, az), b = M.alt(bx, bz), l = Math.hypot(bx - ax, bz - az) || 1; let ox = -(bz - az) / l, oz = (bx - ax) / l; if (M.tipoSuelo((ax + bx) / 2 + ox * .3, (az + bz) / 2 + oz * .3) !== 'sidewalk') { ox = -ox; oz = -oz; }
    cu([[ax, a - .1, az], [bx, b - .1, bz], [bx, b + .137, bz], [ax, a + .137, az]], [-ox, 0, -oz]); cu([[ax, a + .137, az], [bx, b + .137, bz], [bx + ox * .15, b + .137, bz + oz * .15], [ax + ox * .15, a + .137, az + oz * .15]], [0, 1, 0]);
  }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(K), 3)); q.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(KN), 3)); q.setAttribute('aK', new THREE.BufferAttribute(new Uint8Array(k).fill(D.kinds.length), 1)); q.setIndex(KI);
  const mk = matSuelo(D.kinds, true); mk.shadowSide = THREE.DoubleSide; const mb = new THREE.Mesh(q, mk); mb.receiveShadow = true; esc.add(mb);
}

// ---------- pasos inferiores y puentes
function hazCintas(esc, mat) {
  const g = new Geo(), A = lin('#55565a'), H = lin('#a9a59c'), HO = lin('#6f6c66'), T = [40, .5, 1, 4];
  for (const r of D.ribbons) {
    const R = r.r; let u = 0;
    R.forEach(p => { p.base = M.alt((p[0] + p[2]) / 2, (p[1] + p[3]) / 2); p.y = p.base + p[4]; });
    for (let i = 0; i + 1 < R.length; i++) {
      const p = R[i], n = R[i + 1], P = (q, s, y) => [q[s * 2], y, q[s * 2 + 1]]; const l = Math.hypot(n[0] - p[0], n[1] - p[1]) || .01;
      cintas.add(Math.min(p[0], p[2], n[0], n[2]), Math.min(p[1], p[3], n[1], n[3]), Math.max(p[0], p[2], n[0], n[2]), Math.max(p[1], p[3], n[1], n[3]), [p, n]);
      g.quad(P(p, 0, p.y + .03), P(p, 1, p.y + .03), P(n, 1, n.y + .03), P(n, 0, n.y + .03), [0, 1, 0], [0, u, 3, u, 3, u + l, 0, u + l], T, A);
      const tun = p[5] === 2 && n[5] === 2, pue = p[5] === 1 && n[5] === 1, h = (p[4] + n[4]) / 2;
      for (let s = 0; s < 2; s++) if (p[6 + s] && n[6 + s] && Math.abs(h) > .08) {
        const nx = (n[s * 2 + 1] - p[s * 2 + 1]) / l, nz = -(n[s * 2] - p[s * 2]) / l, N = h < 0 ? (s ? [-nx, 0, -nz] : [nx, 0, nz]) : (s ? [nx, 0, nz] : [-nx, 0, -nz]);
        const pa = Math.min(.9, Math.max(0, Math.abs(h) - .25) * 1.2);
        const y0 = h < 0 ? [p.y - .1, n.y - .1] : pue ? [p.y - .9, n.y - .9] : [p.base - .3, n.base - .3], y1 = h < 0 ? (tun ? [p.base - .5, n.base - .5] : [p.base + pa, n.base + pa]) : [p.y + pa, n.y + pa];
        g.quad(P(p, s, y0[0]), P(n, s, y0[1]), P(n, s, y1[1]), P(p, s, y1[0]), N, [u, 0, u + l, 0, u + l, y1[1] - y0[1], u, y1[0] - y0[0]], T, H);
        if (Math.abs(h) > .5) muro(p[s * 2], p[s * 2 + 1], n[s * 2], n[s * 2 + 1], h < 0 ? p.y - 1 : pue ? p.y - .6 : p.base - 1, h < 0 ? (tun ? p.y + 2.5 : p.base + 1) : p.y + 1);
      }
      if (tun) g.quad(P(p, 0, p.base - .5), P(p, 1, p.base - .5), P(n, 1, n.base - .5), P(n, 0, n.base - .5), [0, -1, 0], [0, 0, 4, 0, 4, l, 0, l], T, HO);
      if (pue) g.quad(P(p, 0, p.y - .9), P(p, 1, p.y - .9), P(n, 1, n.y - .9), P(n, 0, n.y - .9), [0, -1, 0], [0, 0, 4, 0, 4, l, 0, l], T, HO);
      const bo = (q, d) => { const w = [d * (n[1] - p[1]) / l, 0, 0]; if (q === 't') { const y = p.base; g.quad(P(p, 0, y - .5), P(p, 1, y - .5), P(p, 1, y + .9), P(p, 0, y + .9), [d * (n[0] - p[0]) / l, 0, d * (n[1] - p[1]) / l], [0, 0, 6, 0, 6, 1.4, 0, 1.4], T, H); muro(p[0], p[1], p[2], p[3], y - .3, y + 1.2); } else { g.quad(P(p, 0, p.base - .3), P(p, 1, p.base - .3), P(p, 1, p.y), P(p, 0, p.y), [d * (n[0] - p[0]) / l, 0, d * (n[1] - p[1]) / l], [0, 0, 6, 0, 6, 6, 0, 6], T, H); muro(p[0], p[1], p[2], p[3], p.base - 1, p.y - 2); } };
      const fin = (q0, q1, c) => q0[5] !== c && q1[5] === c;
      if (fin(p, n, 2) || (p[5] === 2 && n[5] !== 2)) bo('t', fin(p, n, 2) ? -1 : 1);
      if (fin(p, n, 1) || (p[5] === 1 && n[5] !== 1)) if (Math.abs(p[4]) > 2) bo('b', fin(p, n, 1) ? 1 : -1);
      u += l;
    }
  }
  esc.add(g.malla(mat));
}

// ---------- edificios
const PAL = ['#efe6d2', '#e9d9b6', '#e2c48f', '#f2ede2', '#d9b98a', '#e8cfae', '#dcae84', '#f0e4c8', '#cfd3cd', '#e6b98f', '#c98f63', '#f4efe4', '#d8c7a3', '#ead2b8'].map(lin);
const PAP = ['#b0673f', '#c08a5b', '#d9c3a0', '#9c5a3c', '#cbb591', '#e2d6c0', '#b77b52', '#c9c1b2'].map(lin);
const PAI = ['#cfcfc9', '#b9c1c4', '#ded8c8', '#a9b4ba', '#d8d3c6', '#c2b49a'].map(lin);
const TEJ = ['#b8694a', '#a95c40', '#c07a55', '#9f6148', '#b5704f'].map(lin), TER = ['#b08068', '#a9a49a', '#b7ab98', '#9c6f58'].map(lin), CHA = ['#b9bcba', '#a7a9a6', '#8f9da3', '#c7c2b4'].map(lin);
M.altoEdif = b => { const [t, f] = b; return t === 0 ? 3.4 + (f - 1) * 3 + .35 : t === 1 ? 3.8 + (f - 1) * 3 + .3 : t === 2 ? 6 + Math.min(f, 3) * 1.3 : t === 3 ? 3.6 : t === 4 ? 4.7 : t === 5 || t === 10 ? 13 : t === 9 ? 23 : t === 11 ? 14 : t === 12 ? 7 : 3.8 + (f - 1) * 3.6 + .4; };
function edificio(g, b, id) {
  const [t, f, tj, ang, hw, mx, mz, rings, rv, ri] = b, sd = hash(id, 3.3), H = M.altoEdif(b), y0 = M.alt(mx, mz) + .1;
  const pend = tj === 1 ? .34 : tj === 2 ? .13 : 0, ux = Math.cos(ang), uz = Math.sin(ang), dist = (x, z) => -(x - mx) * uz + (z - mz) * ux;
  const alto = (x, z) => y0 + H + (tj ? pend * Math.max(0, hw - Math.abs(dist(x, z))) : 0);
  const pret = tj || t === 2 || t === 3 || t === 4 ? 0 : t === 9 || t === 11 || t === 12 ? 1.1 : .9;
  const col = t === 1 ? PAP[id % PAP.length] : t === 2 ? PAI[id % 6] : t === 9 ? lin('#b8946b') : t === 11 || t === 12 ? lin('#ab8a68') : t === 10 ? lin('#e0c79c') : PAL[id * 7 % PAL.length];
  const med = hash(id, 9) < .5 ? lin('#c9a27e') : lin('#cfc4b2');
  for (const [r, fl] of rings) {
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = r[i * 2] / 10, az = r[i * 2 + 1] / 10, bx = r[j * 2] / 10, bz = r[j * 2 + 1] / 10, l = Math.hypot(bx - ax, bz - az); if (l < .05) continue;
      const nx = (bz - az) / l, nz = -(bx - ax) / l, ya = t === 4 ? y0 + 4 : Math.min(M.alt(ax, az), y0) - .3, yb = t === 4 ? y0 + 4 : Math.min(M.alt(bx, bz), y0) - .3, ta = alto(ax, az) + pret, tb = alto(bx, bz) + pret;
      const ex = fl[i], esp = t === 9 || t >= 10, ty = esp ? t : t === 4 ? 40 : ex === 0 ? 50 : ex === 2 && t < 7 && t !== 3 && t !== 5 ? 30 + t : t;
      // vistos desde fuera, a queda a la derecha: se invierte u para que el paramento lea de izquierda a derecha
      g.quad([bx, yb, bz], [ax, ya, az], [ax, ta, az], [bx, tb, bz], [nx, 0, nz], [0, yb - y0, l, ya - y0, l, ta - y0, 0, tb - y0], [ty, sd, f, l], ty === 50 ? med : col);
      if (t !== 4) muro(ax, az, bx, bz, Math.min(ya, yb), y0 + H);
      if (ex === 1 && l > 2 && (t === 0 || t === 1 || t === 6)) { // cornisa, cables, bajante
        const an = Math.atan2(bz - az, bx - ax), cx = (ax + bx) / 2, cz = (az + bz) / 2, Y = y0 + H, vu = tj ? .42 : .24, hh = hash(id, i);
        g.caja(cx + nx * vu / 2, Y + (tj ? -.02 : -.12), cz + nz * vu / 2, l, tj ? .09 : .16, vu, an, tj ? 40 : 40, tj ? TEJ[id % 5] : lin('#d6cdbd'));
        if (!tj) g.caja((ax + bx) / 2 + nx * .03, Y + pret + .03, (az + bz) / 2 + nz * .03, l + .04, .07, .32, an, 40, lin('#c9bfae'));
        if (t === 0 && hh < .8) { g.caja(cx + nx * .05, y0 + 3.13 + hh * .2, cz + nz * .05, l, .035, .035, an, 42, [.02, .02, .02]); if (hh < .5) g.caja(cx + nx * .04, y0 + 3.05 + hh * .2, cz + nz * .04, l, .022, .022, an, 42, [.03, .03, .03]); }
        if (hash(id, i + 40) < .45) g.caja(ax + (bx - ax) / l * .16 + nx * .07, y0 + (Y - y0) / 2 + .9, az + (bz - az) / l * .16 + nz * .07, .09, Y - y0 - 1.9, .09, an, 42, hh < .4 ? [.36, .35, .33] : [.12, .07, .05]);
      }
      if (ex > 0 && l > 3 && f > 1 && t < 2) { const an = Math.atan2(bz - az, bx - ax), nb = Math.max(1, Math.floor(l / 3.2)); for (let k = 0; k < nb; k++) for (let q = 1; q < f; q++) if (hash(id * 3 + q, k + i) < (ex === 2 ? .16 : .1)) { const u = (k + .04) * l / nb + .5, x = ax + (bx - ax) / l * u + nx * .19, z = az + (bz - az) / l * u + nz * .19, y = y0 + 3.4 + (q - 1) * 3 + .55; g.caja(x, y, z, .82, .56, .3, an, 42, [.62, .62, .6]); g.caja(x + nx * .155, y, z + nz * .155, .42, .42, .012, an, 42, [.05, .05, .05]); } }
      if (ex === 1 && (t === 0 || t === 1) && f > 1 && l > 2.2) { // balcones
        const an = t === 1 ? 3.1 : 3.3, nb = Math.max(1, Math.floor(l / an)), bw = l / nb; if (bw < 1.7) continue;
        const fr = sd * 3 % 1, bal = t === 1 ? sd * 19 % 1 < .8 : fr < .66; if (!bal) continue;
        const gh = t === 1 ? 3.8 : 3.4, ancho = Math.min(bw - .3, t === 1 ? 2.6 : 1.7), vo = t === 1 ? .95 : .5, dx = (ax - bx) / l, dz = (az - bz) / l, macizo = t === 1 && sd * 23 % 1 < .45, claro = lin('#d8d0c2');
        for (let k = 0; k < nb; k++) for (let q = 1; q < f; q++) {
          if (t === 0 && hash(id + q, k) < .2) continue;
          const u = (k + .5) * bw, cx = bx + dx * u, cz = bz + dz * u, y = y0 + gh + (q - 1) * 3, P = (s, o, h) => [cx + dx * s + nx * o, y + h, cz + dz * s + nz * o], a = ancho / 2, N = [nx, 0, nz], T = [40, sd, 1, 1];
          g.quad(P(-a, vo, -.14), P(a, vo, -.14), P(a, vo, .02), P(-a, vo, .02), N, [0, 0, 1, 0, 1, 1, 0, 1], T, claro); g.quad(P(-a, vo, .02), P(a, vo, .02), P(a, 0, .02), P(-a, 0, .02), [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], T, claro); g.quad(P(-a, 0, -.14), P(a, 0, -.14), P(a, vo, -.14), P(-a, vo, -.14), [0, -1, 0], [0, 0, 1, 0, 1, 1, 0, 1], T, claro);
          const B = macizo ? [40, sd, 1, 1] : [8, sd, 1, 1], C = macizo ? col : [.02, .02, .02], uv = w => [0, 0, w, 0, w, 1, 0, 1];
          g.quad(P(-a, vo, .02), P(a, vo, .02), P(a, vo, 1.02), P(-a, vo, 1.02), N, uv(ancho), B, C); g.quad(P(-a, 0, .02), P(-a, vo, .02), P(-a, vo, 1.02), P(-a, 0, 1.02), [-dx, 0, -dz], uv(vo), B, C); g.quad(P(a, vo, .02), P(a, 0, .02), P(a, 0, 1.02), P(a, vo, 1.02), [dx, 0, dz], uv(vo), B, C);
        }
      }
    }
  }
  if (t < 2 && hash(id, 71) < .75) { // chimeneas y antenas
    const h = hash(id, 72), x = mx + (h - .5) * 2, z = mz + (hash(id, 73) - .5) * 2, y = alto(x, z); if (h < .55) { g.caja(x, y + .5, z, .55, 1.3, .55, ang, 50, med); g.caja(x, y + 1.18, z, .7, .08, .7, ang, 40, lin('#b8a893')); }
    if (h > .3) { const X = x + 1.1, y2 = alto(X, z), G_ = [.4, .4, .4]; g.caja(X, y2 + 1.5, z, .035, 3, .035, 0, 42, G_); g.caja(X, y2 + 2.75, z, 1.3, .025, .025, h * 6, 42, G_); for (let k = -3; k < 4; k++) g.caja(X + Math.cos(h * 6) * k * .19, y2 + 2.75, z + Math.sin(h * 6) * k * .19, .016, .016, .5 - Math.abs(k) * .04, h * 6, 42, G_); }
  }
  // cubierta
  const v0 = g.v, ct = tj === 1 ? TEJ[id % 5] : t === 2 || t === 3 || t === 4 ? CHA[id % 4] : TER[id % 4], ty = tj === 1 ? 20 : t === 2 || t === 3 || t === 4 ? 22 : 21;
  for (let i = 0; i < rv.length; i += 2) {
    const x = rv[i] / 10, z = rv[i + 1] / 10, d = dist(x, z); let nx = 0, ny = 1, nz = 0;
    g.p.push(x, alto(x, z), z); g.u.push((x - mx) * ux + (z - mz) * uz, Math.abs(d)); g.t.push(ty, sd, 1, 1); g.c.push(...ct); g.n.push(nx, ny, nz); g.v++;
  }
  for (let i = 0; i < ri.length; i += 3) {
    const a = v0 + ri[i], b_ = v0 + ri[i + 1], c = v0 + ri[i + 2]; g.i.push(a, b_, c);
    if (tj) { const cx = (rv[ri[i] * 2] + rv[ri[i + 1] * 2] + rv[ri[i + 2] * 2]) / 30, cz = (rv[ri[i] * 2 + 1] + rv[ri[i + 1] * 2 + 1] + rv[ri[i + 2] * 2 + 1]) / 30, s = Math.sign(dist(cx, cz)) * pend, l = Math.hypot(s, 1); for (const k of [a, b_, c]) { g.n[k * 3] = -uz * s / l; g.n[k * 3 + 1] = 1 / l; g.n[k * 3 + 2] = ux * s / l; } }
  }
}
const PROPIA = (n, t) => t === 'iglesia' || n === 'Mercadona' || n === 'Pumping Iron';
function iglesia(esc) { // Sant Pere según fotos: piedra crema, dos torres iguales con balaustrada, portada con hornacinas y cúpula azul de nervios blancos
  const fx = -14.1, fz = -30.25, y = M.alt(-8, -27), G = new THREE.Group(), pi = matPiedra('#d8c8a6', 18, 3), cl = matPiedra('#e6dcc4', 18, 2.6, .6), la = matPiedra('#c08a5c', 11, 2), az = new THREE.MeshStandardMaterial({ color: '#2a62a8', roughness: .2 }), bl = new THREE.MeshStandardMaterial({ color: '#efe9da', roughness: .6 }), os = new THREE.MeshStandardMaterial({ color: '#1d1916', roughness: .6 }), ma = new THREE.MeshStandardMaterial({ color: '#5a3520', roughness: .55 }), vi = new THREE.MeshStandardMaterial({ color: '#2b3a4a', roughness: .12 });
  G.position.set(fx, y, fz); G.rotation.y = Math.atan2(.868, .497); esc.add(G); const L = new Map(), m4 = new THREE.Matrix4(), eu = new THREE.Euler(), on = (g, m, x, h, z, rx = 0, ry = 0, rz = 0) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m4.makeRotationFromEuler(eu.set(rx, ry, rz)).setPosition(x, h, z)); (L.get(m) || L.set(m, []).get(m)).push(g); }, B = (m, a, b, c, x, h, z, ry = 0) => on(new THREE.BoxGeometry(a, b, c), m, x, h, z, 0, ry), C = (m, a, b, h, x, yy, z, n = 16) => on(new THREE.CylinderGeometry(a, b, h, n), m, x, yy, z);
  const bala = (x0, x1, h, z, eje) => { const l = x1 - x0, c = (x0 + x1) / 2; for (const [t, q] of [[.16, 0], [.16, .95]]) eje ? B(cl, .3, t, l, z, h + q, c) : B(cl, l, t, .3, c, h + q, z); for (let u = x0 + .2; u < x1; u += .36) eje ? C(cl, .07, .1, .8, z, h + .47, u, 8) : C(cl, .07, .1, .8, u, h + .47, z, 8); }, pin = (x, h, z, k = 1) => { B(cl, .5 * k, 1.2 * k, .5 * k, x, h + .6 * k, z); C(cl, .12 * k, .3 * k, .5 * k, x, h + 1.45 * k, z, 10); on(new THREE.SphereGeometry(.24 * k, 12, 8), cl, x, h + 1.85 * k, z); C(cl, .02, .12 * k, .5 * k, x, h + 2.2 * k, z, 8); };
  const arco = (w, h, mt, x, yy, z, ry = 0, d = .3) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI); s.lineTo(-w / 2, 0); on(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 }), mt, x, yy, z, 0, ry); };
  for (const s of [-1, 1]) { const x = s * 7.9, z = -2.4; B(pi, 5.2, 17, 5.2, x, 8.5, z); B(cl, 5.5, 1.2, 5.5, x, .6, z); for (const h of [6.2, 12, 17]) { B(cl, 5.7, .28, 5.7, x, h, z); B(cl, 5.95, .16, 5.95, x, h + .22, z); } for (const a of [-1, 1]) for (const b of [-1, 1]) B(cl, .6, 17, .6, x + a * 2.4, 8.5, z + b * 2.4); B(pi, 4.7, 6.2, 4.7, x, 20.4, z); for (const a of [-1, 1]) for (const b of [-1, 1]) B(cl, .8, 6.2, .8, x + a * 2.1, 20.4, z + b * 2.1);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, X = Math.sin(a), Z = Math.cos(a); arco(1.9, 4.2, os, x + X * 2.2, 17.9, z + Z * 2.2, a, .22); on(new THREE.TorusGeometry(1.05, .13, 6, 20, Math.PI), cl, x + X * 2.42, 21.15, z + Z * 2.42, 0, a); B(cl, 1.9, .16, .3, x + X * 2.4, 18.5, z + Z * 2.4, a); C(M.bronce ||= new THREE.MeshStandardMaterial({ color: '#7a6236', roughness: .4, metalness: .8 }), .18, .5, .75, x, 20.3, z); } B(cl, 5.5, .35, 5.5, x, 23.65, z); B(cl, 5.8, .18, 5.8, x, 23.92, z); for (const b of [-2.6, 2.6]) { bala(x - 2.5, x + 2.5, 24.05, z + b, 0); bala(z - 2.5, z + 2.5, 24.05, x + b, 1); } for (const a of [-1, 1]) for (const b of [-1, 1]) pin(x + a * 2.6, 24, z + b * 2.6); arco(1, 2.4, vi, x, 8, z + 2.62, 0, .06); arco(.9, 2, vi, x, 2.6, z + 2.62, 0, .06); }
  C(bl, .85, .85, .12, 0, 0, 0); { const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'); q.fillStyle = '#f3efe2'; q.fillRect(0, 0, 256, 256); q.strokeStyle = q.fillStyle = '#17181a'; q.lineWidth = 6; q.beginPath(); q.arc(128, 128, 120, 0, 7); q.stroke(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; q.lineWidth = i % 3 ? 5 : 10; q.beginPath(); q.moveTo(128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92); q.lineTo(128 + Math.sin(a) * 110, 128 - Math.cos(a) * 110); q.stroke(); } for (const [a, l, w] of [[5.4, 56, 9], [1.1, 88, 6]]) { q.lineWidth = w; q.beginPath(); q.moveTo(128, 128); q.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); q.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const me = new THREE.MeshStandardMaterial({ map: t, roughness: .5 }); for (const [px, pz, r] of [[7.9, .28, 0], [5.24, -2.4, -Math.PI / 2]]) { const o = new THREE.Mesh(new THREE.CircleGeometry(.95, 40), me); o.position.set(px, 14.6, pz); o.rotation.y = r; G.add(o); on(new THREE.TorusGeometry(1, .1, 8, 36), cl, px, 14.6, pz, 0, r); } }
  B(pi, 10.8, 14, 4.6, 0, 7, -2.7); B(cl, 10.8, 1.1, .3, 0, .55, -.3); for (const x of [-5, -3, 3, 5]) { B(cl, .7, 11.6, .26, x, 5.8, -.3); B(cl, .95, .5, .36, x, 11.7, -.28); } B(cl, 10.9, .5, .7, 0, 12.3, -.2); B(cl, 11, .22, 1.0, 0, 12.7, -.1); { const s = new THREE.Shape(); s.moveTo(-3.6, 0); s.lineTo(3.6, 0); s.quadraticCurveTo(2.6, .4, 2.2, 1.3); s.lineTo(0, 2.6); s.lineTo(-2.2, 1.3); s.quadraticCurveTo(-2.6, .4, -3.6, 0); on(new THREE.ExtrudeGeometry(s, { depth: .7, bevelEnabled: true, bevelSize: .12, bevelThickness: .1 }), cl, 0, 12.85, -.9); B(os, .12, 1.7, .12, 0, 16.2, -.5); B(os, .9, .12, .12, 0, 16.5, -.5); } bala(-5.2, -3.7, 12.85, -.4, 0); bala(3.7, 5.2, 12.85, -.4, 0);
  arco(3.6, 5.4, cl, 0, 0, -.38, 0, .5); arco(2.7, 4.6, os, 0, 0, .05, 0, .09); for (const s of [-1, 1]) { B(ma, 1.28, 3.3, .1, s * .67, 1.7, .18); for (let i = 0; i < 4; i++) B(M.maderaO ||= new THREE.MeshStandardMaterial({ color: '#44260f', roughness: .6 }), .95, .62, .05, s * .67, .52 + i * .8, .24); B(cl, .5, 5.2, .55, s * 2.1, 2.6, -.05); C(cl, .2, .23, 4.4, s * 2.1, 2.5, .35); B(cl, .7, .4, .75, s * 2.1, 5.0, .1); arco(1.1, 2.6, os, s * 3.98, 5.6, -.28, 0, .1); on(new THREE.TorusGeometry(.6, .1, 6, 18, Math.PI), cl, s * 3.98, 7.65, -.15); C(bl, .2, .34, 1.5, s * 3.98, 6.45, -.1, 10); on(new THREE.SphereGeometry(.17, 10, 8), bl, s * 3.98, 7.38, -.08); B(cl, 1.4, .2, .5, s * 3.98, 5.55, -.12); } on(new THREE.TorusGeometry(1.4, .06, 6, 24, Math.PI), cl, 0, 3.4, .3); B(cl, 5.2, .45, 1, 0, 5.4, .05); B(cl, 5.4, .16, 1.15, 0, 5.7, .08);
  on(new THREE.CylinderGeometry(1.25, 1.25, .12, 32), vi, 0, 9, -.3, Math.PI / 2); on(new THREE.TorusGeometry(1.38, .2, 10, 40), cl, 0, 9, -.25); for (let i = 0; i < 4; i++) on(new THREE.BoxGeometry(2.4, .07, .08), cl, 0, 9, -.2, 0, 0, i * Math.PI / 4); for (let i = 0; i < 2; i++) B(cl, 4.6 - i * .8, .16, 1.6 - i * .5, 0, .08 + i * .16, .9 - i * .2);
  const dz = -27; B(la, 13.6, 13.6, 24, 0, 6.8, -14); B(la, 15, 15, 14, 0, 7.5, dz); B(cl, 15.4, .4, 14.4, 0, 15.1, dz); C(pi, 6.4, 6.4, 5, 0, 17.6, dz, 8); C(cl, 6.8, 6.6, .45, 0, 20.3, dz, 8); C(cl, 6.55, 6.6, .3, 0, 15.5, dz, 8); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, X = Math.sin(a), Z = Math.cos(a), q = a + Math.PI / 8; arco(1.5, 3, vi, X * 5.86, 16.3, dz + Z * 5.86, a, .1); on(new THREE.TorusGeometry(.85, .12, 6, 18, Math.PI), cl, X * 5.98, 18.55, dz + Z * 5.98, 0, a); C(cl, .32, .32, 4.8, Math.sin(q) * 6.3, 17.8, dz + Math.cos(q) * 6.3, 8); } // cimborrio
  on(new THREE.SphereGeometry(6.35, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.05, 1), az, 0, 20.5, dz); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8, P = []; for (let t = 0; t <= 12; t++) { const e = t / 12 * Math.PI / 2 * .95; P.push(new THREE.Vector3(Math.sin(a) * Math.cos(e) * 6.38, 20.5 + Math.sin(e) * 6.7, dz + Math.cos(a) * Math.cos(e) * 6.38)); } on(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 20, .17, 6), bl, 0, 0, 0); } C(cl, 1.1, 1.25, 2.4, 0, 28.2, dz, 8); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; B(os, .45, 1.4, .1, Math.sin(a) * 1.06, 28.2, dz + Math.cos(a) * 1.06, a); } C(cl, 1.4, 1.4, .2, 0, 29.45, dz); on(new THREE.SphereGeometry(1.15, 20, 10, 0, 7, 0, Math.PI / 2), az, 0, 29.5, dz); B(os, .12, 1.9, .12, 0, 31.5, dz); B(os, .9, .12, .12, 0, 31.8, dz);
  for (const [m, l] of L) { const o = new THREE.Mesh(mergeGeometries(l.map(g => { for (const n in g.attributes) if (!/^(position|normal|uv)$/.test(n)) g.deleteAttribute(n); return g; })), m); o.castShadow = o.receiveShadow = true; G.add(o); }
}
function fachadas(esc) { // Mercadona y Pumping Iron: fachadas propias según fotos
  const m = (c, r = .5, k = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k }), gr = m('#b9bcbd', .45), ne = m('#141517', .4), vi = m('#1d272b', .06), am = m('#e2b62a', .8), ml = m('#9aa39c', .25);
  const letr = (t, w, h, c) => { const q = document.createElement('canvas'); q.width = 1024; q.height = 1024 * h / w; const x = q.getContext('2d'); x.fillStyle = c; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${q.height * .85}px "Barlow Condensed",Arial`; x.fillText(t, 512, q.height * .54, 1000); const T = new THREE.CanvasTexture(q); T.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: T, transparent: true, emissive: c, emissiveMap: T, emissiveIntensity: .35 })); };
  for (const p of D.places) { if (p[0] !== 'Mercadona' && p[0] !== 'Pumping Iron') continue; const G = new THREE.Group(), [, , x, z, nx, nz] = p, B = (mt, a, b, c, X, Y, Z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), mt); o.position.set(X, Y, Z); o.castShadow = o.receiveShadow = true; G.add(o); }; G.position.set(x, M.alt(x, z) + .1, z); G.rotation.y = Math.atan2(nx, nz);
    if (p[0] === 'Mercadona') { for (let i = -6; i <= 6; i++) if (Math.abs(i) > 1) B(gr, 1.16, 2.6, .1, i * 1.18, 1.3, .08); B(ne, 15.4, .72, .22, 0, 2.92, .1); for (const s of [-1, 1]) { B(ne, .1, 2.6, .14, s * 1.75, 1.3, .1); B(vi, .82, 2.55, .05, s * 1.3, 1.28, .1); B(vi, .85, 2.55, .05, s * .44, 1.28, .13); B(ne, .05, 2.55, .08, s * .88, 1.28, .12); } const t = letr('MERCADONA', 4.4, .56, '#35b26a'); t.position.set(0, 2.92, .222); G.add(t); }
    else { for (const s of [-1, 1]) B(ml, .5, 3.2, .16, s * 3.1, 1.6, .06); B(ne, 6.7, .85, .18, 0, 3.05, .1); B(vi, 5.7, 2.6, .05, 0, 1.3, .04); for (let i = 0; i < 10; i++) for (const s of [-1, 1]) B(ne, 1.9, .06, .05, s * 1.85, .2 + i * .13, .09); for (const u of [-2.8, -.85, .85, 2.8]) B(ne, .07, 2.6, .09, u, 1.3, .07); const w = new THREE.Mesh(new THREE.BoxGeometry(5.8, .04, 1.1), am); w.position.set(0, 2.55, .6); w.rotation.x = .38; w.castShadow = true; G.add(w); const t = letr('PUMPING IRON · Sport Club', 5.6, .6, '#ffffff'); t.position.set(0, 3.05, .2); G.add(t); }
    esc.add(G); }
}
async function hazEdificios(esc, mat, prog) {
  const tr = new Map();
  M.edif.forEach((b, i) => { const k = Math.floor(b[5] / 240) + ',' + Math.floor(b[6] / 240); (tr.get(k) || tr.set(k, []).get(k)).push(i); });
  const tie = new Map(); D.places.forEach(p => { const b = M.edif[p[7]], k = Math.floor(b[5] / 240) + ',' + Math.floor(b[6] / 240); (tie.get(k) || tie.set(k, []).get(k)).push(p); });
  const mu = new Map(); D.walls.forEach(w => { const k = Math.floor(w[1][0] / 2400) + ',' + Math.floor(w[1][1] / 2400); (mu.get(k) || mu.set(k, []).get(k)).push(w); }); for (const k of mu.keys()) if (!tr.has(k)) tr.set(k, []);
  let c = 0; const VE = lin('#4d6330'), MU = ['#cdbfa6', '#d9d0bd', '#b9a88d'].map(lin), HI = [.12, .13, .12];
  for (const [k, l] of tr) {
    const g = new Geo(); g.rej = new Geo(); for (const i of l) edificio(g, M.edif[i], i);
    for (const [N, , x, z, nx, nz, w, , ti] of tie.get(k) || []) { if (PROPIA(N, ti)) continue; // escaparate bajo el rótulo
      const y = M.alt(x, z) + .13, dx = nz, dz = -nx, a = w / 2, P = (s, h) => [x + dx * s + nx * .06, y + h, z + dz * s + nz * .06], s = hash(x, z);
      g.quad(P(-a, 0), P(a, 0), P(a, 2.75), P(-a, 2.75), [nx, 0, nz], [0, 0, w, 0, w, 2.75, 0, 2.75], [7, s, 1, w], lin(['#2b2b2b', '#d8d4cb', '#5a2e1c', '#23402f'][(s * 4) | 0]));
    }
    for (const [t, q] of mu.get(k) || []) for (let i = 0; i + 3 < q.length; i += 2) {
      const ax = q[i] / 10, az = q[i + 1] / 10, bx = q[i + 2] / 10, bz = q[i + 3] / 10, L = Math.hypot(bx - ax, bz - az); if (L < .3) continue;
      const h = [2, 1.7, 1.6, .8][t], an = Math.atan2(bz - az, bx - ax), cx = (ax + bx) / 2, cz = (az + bz) / 2, y = M.alt(cx, cz);
      if (t === 1) { const N = [-(bz - az) / L, 0, (bx - ax) / L]; g.quad([ax, M.alt(ax, az), az], [bx, M.alt(bx, bz), bz], [bx, M.alt(bx, bz) + h, bz], [ax, M.alt(ax, az) + h, az], N, [0, 0, L, 0, L, h, 0, h], [8, .5, 1, h], HI); }
      else g.caja(cx, y + h / 2 - .2, cz, L, h + .4, t === 2 ? .8 : .2, an, t === 2 ? 41 : 40, t === 2 ? VE : t === 3 ? [.5, .5, .5] : MU[i % 3]);
      muro(ax, az, bx, bz, y - 1, y + h);
    }
    if (g.v) esc.add(g.malla(mat)); if (g.rej.v) esc.add(g.rej.malla(mat, false));
    if (++c % 6 === 0) { prog(c / tr.size); await new Promise(r => setTimeout(r)); }
  }
  iglesia(esc); fachadas(esc);
}

// ---------- rótulos reales de comercios, señales
function hazRotulos(esc) {
  const FO = ['#1d3b6f', '#8c1f1f', '#f2efe6', '#1f1f1f', '#1f5a3c', '#e8b93a', '#f2efe6', '#7a2f5c'], por = 128;
  for (let h = 0; h * por < D.places.length; h++) {
    const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d'), P = [], U = [], N = [], I = [];
    D.places.slice(h * por, (h + 1) * por).forEach((p, i) => {
      if (PROPIA(p[0], p[8])) return; const [t, cat, px, pz, nx, nz, w] = p, u = (i % 4) * 512, v = (i >> 2) * 64, far = /pharmacy/.test(cat), f = far ? '#1c7a3e' : FO[(hash(px, pz) * 8) | 0];
      x.fillStyle = f; x.fillRect(u, v, 512, 64); x.fillStyle = f === '#f2efe6' || f === '#e8b93a' ? '#1b1b1b' : '#fff'; let s = 40; do x.font = `700 ${s}px "Barlow Condensed",Arial,sans-serif`; while (x.measureText(t).width > 480 && --s > 14); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, u + 256, v + 34);
      const y = M.alt(px, pz) + 2.9, a = w / 2, dx = nz, dz = -nx, o = .14, h2 = w / 16, n = P.length / 3, Q = (s, yy) => P.push(px + dx * s + nx * o, yy, pz + dz * s + nz * o);
      Q(-a, y); Q(a, y); Q(a, y + h2 * 2); Q(-a, y + h2 * 2); const e = 1 / 2048; U.push((u + 1) * e, 1 - (v + 63) * e, (u + 511) * e, 1 - (v + 63) * e, (u + 511) * e, 1 - (v + 1) * e, (u + 1) * e, 1 - (v + 1) * e); for (let k = 0; k < 4; k++) N.push(nx, 0, nz); I.push(n, n + 1, n + 2, n, n + 2, n + 3);
    });
    const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setIndex(I);
    const m = new THREE.MeshStandardMaterial({ map: T, emissiveMap: T, emissive: '#fff', emissiveIntensity: 0, side: THREE.DoubleSide }); (M.luces = M.luces || []).push(m); esc.add(new THREE.Mesh(g, m));
  }
}

// ---------- vías del tren, pilonas eléctricas
function hazTren(esc, mat) {
  const g = new Geo(), AC = lin('#6d6660'), PO = lin('#8d9396');
  for (const c of D.rails) { let acc = 0;
    for (let i = 0; i + 3 < c.length; i += 2) {
      const ax = c[i] / 10, az = c[i + 1] / 10, bx = c[i + 2] / 10, bz = c[i + 3] / 10, L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 25)), an = Math.atan2(bz - az, bx - ax), ox = -(bz - az) / L, oz = (bx - ax) / L;
      for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = M.alt(x, z); for (const s of [-.83, .83]) g.caja(x + ox * s, y + .07, z + oz * s, L / n + .03, .14, .08, an, 40, AC); }
      for (; acc < L; acc += 50) { const x = ax + (bx - ax) * acc / L + ox * 3, z = az + (bz - az) * acc / L + oz * 3, y = M.alt(x, z); if (/asphalt|sidewalk/.test(M.tipoSuelo(x, z))) continue; g.caja(x, y + 3.6, z, .22, 7.2, .22, an, 40, PO); g.caja(x - ox * 1.6, y + 6.3, z - oz * 1.6, .1, .1, 3.2, an, 40, PO); }
      acc -= L;
    } }
  for (const [x, z] of D.pts.power_tower) { const y = M.alt(x, z); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let k = 0; k < 4; k++) g.caja(x + a * (2 - k * .45), y + 3.5 + k * 7, z + b * (2 - k * .45), .22, 7.2, .22, 0, 40, PO); for (const h of [18, 22, 26]) g.caja(x, y + h, z, 9, .25, .4, .4, 40, PO); }
  for (const [x, z] of D.pts.power_pole) g.caja(x, M.alt(x, z) + 4.5, z, .24, 9, .24, 0, 40, lin('#9a9184'));
  esc.add(g.malla(mat));
}

// ---------- vías (grafo de calles)
function hazVias() {
  M.vias = D.roads.map(([n, c, w, ow, a, b, p, town, rib], id) => {
    const P = []; let L = 0; for (let i = 0; i < p.length; i += 2) { const x = p[i] / 10, z = p[i + 1] / 10; if (i) L += Math.hypot(x - P[P.length - 1].x, z - P[P.length - 1].z); P.push({ x, z, s: L }); }
    return { id, n: D.names[n], c, w, ow, a, b, P, L, town, rib, en(s) { s = Math.min(Math.max(s, 0), L); let i = 1; while (i < P.length - 1 && P[i].s < s) i++; const q = P[i - 1], r = P[i], d = r.s - q.s || 1, t = (s - q.s) / d; return { x: q.x + (r.x - q.x) * t, z: q.z + (r.z - q.z) * t, dx: (r.x - q.x) / d, dz: (r.z - q.z) / d }; } };
  });
  M.nodos = Array.from({ length: D.nodes }, () => []); const R = M.rv = new Rejilla(40);
  for (const r of M.vias) { M.nodos[r.a].push(r); M.nodos[r.b].push(r); for (let i = 1; i < r.P.length; i++) { const p = r.P[i - 1], q = r.P[i]; R.add(Math.min(p.x, q.x) - 14, Math.min(p.z, q.z) - 14, Math.max(p.x, q.x) + 14, Math.max(p.z, q.z) + 14, [r, p, q]); } }
}
M.calle = (x, z, soloNombre = true) => {
  let m = 14, res = null;
  for (const [r, p, q] of M.rv.at(x, z)) { if (soloNombre && !r.n) continue; const dx = q.x - p.x, dz = q.z - p.z, t = Math.min(1, Math.max(0, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - p.x - dx * t, z - p.z - dz * t); if (d < m) { m = d; res = { r, d, s: p.s + (q.s - p.s) * t }; } }
  return res;
};

M.cargar = async (esc, datos, edif, prog) => {
  D = M.D = datos; M.edif = edif; hazVias(); prog(.05); hazSuelo(esc); prog(.2); await new Promise(r => setTimeout(r));
  const mat = M.mat = matCasa(true); hazCintas(esc, mat); hazMarcas(esc); hazTren(esc, mat); prog(.3); await new Promise(r => setTimeout(r));
  await hazEdificios(esc, mat, t => prog(.3 + t * .6)); hazRotulos(esc); prog(.95);
};
M.Geo = Geo; M.lin = lin;
return M;
})();
export default Mundo;
