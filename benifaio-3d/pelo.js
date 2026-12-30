// Pelo y barba por capas de mechones: cada peinado es un campo de largos y direcciones sobre el cuero cabelludo.
import * as THREE from 'three';
const lim = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { v = lim((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
// q: altura 0 (nuca) a 1 (coronilla); f: -1 atrás, 1 delante; l: -1 a 1 lateral. Devuelve [largo m, tumba, dx, dy, dz]
export const CORTES = {
  'Rapado': { f: () => [.0035, 0, 0, 0, 0], c: 7 },
  'Degradado': { f: (q, f) => { const t = ss(.42, .82, q); return [.0022 + .034 * t, .55, 0, .25 * t, .75 * t]; }, c: 16 },
  'Corto clásico': { f: (q, f, l) => { const t = ss(.2, .8, q); return [.012 + .034 * t, .72, .55 * t + l * .15, -.25 * (1 - t), .5 * t - .25 * (1 - t)]; }, c: 16 },
  'Tupé': { f: (q, f, l) => { const t = ss(.45, .85, q), d = ss(-.4, .8, f); return [.004 + t * (.03 + .045 * d), .5, -l * .1, .95 * d * t, .5 * t - .9 * t * d]; }, c: 20 },
  'Rizado': { f: (q, f, l) => { const t = ss(.1, .7, q); return [.02 + .04 * t, .15, 0, .1, .05]; }, c: 16, riz: 1 },
  'Cresta': { f: (q, f, l) => { const t = ss(.34, .1, Math.abs(l)) * ss(.45, .7, q); return [.002 + .07 * t, .3, -l, 1 * t, .1]; }, c: 20 },
  'Media melena': { f: () => [.012, .8, 0, -.2, -.3], c: 9, mel: .3 },
  'Melena larga': { f: () => [.012, .8, 0, -.2, -.3], c: 9, mel: .46 },
  'Recogido': { f: (q, f) => [.012, .9, 0, .15, -.9], c: 9, mono: 1 } };
export const BARBAS = { 'Afeitada': 0, 'Barba de tres días': .0016, 'Barba corta': .006, 'Barba larga': .024 };
export const TINTES = { 'Negro': '#17120f', 'Castaño oscuro': '#2b1b12', 'Castaño': '#4a2e1c', 'Rubio oscuro': '#8a6a40', 'Rubio platino': '#d8c9a4', 'Pelirrojo': '#7c3216', 'Canoso': '#8c8b88', 'Azul': '#23479a' };
const VS = 'attribute float capa;attribute vec4 raizP;varying float vCa;varying vec4 vRa;';
function sombra(col, op) { // barba de tres días: velo sobre la piel, más denso donde nace más pelo
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: .8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VS).replace('#include <begin_vertex>', '#include <begin_vertex>\nvCa=capa;vRa=raizP;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCa;varying vec4 vRa;').replace('#include <map_fragment>', `vec3 q=vRa.xyz*620.;float n=.5+.5*sin(q.x*1.7+sin(q.y*1.3))*sin(q.y*1.9+sin(q.z*1.5))*sin(q.z*1.6+q.x);n=mix(.6,n,1./(1.+length(vViewPosition)*.8));diffuseColor.a*=${op.toFixed(2)}*smoothstep(.05,.85,vRa.w)*(.6+.65*n);`); };
  m.customProgramCacheKey = () => 'sombra' + op; return m;
}
function mat(col, riz) {
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: .5, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.uniforms.uRz = { value: riz ? 1 : 0 }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VS).replace('#include <begin_vertex>', '#include <begin_vertex>\nvCa=capa;vRa=raizP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uRz;varying float vCa;varying vec4 vRa;float hp(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}`).replace('#include <map_fragment>', `
float d=length(vViewPosition),es=1050./max(1.,d*.8);vec3 r=vRa.xyz;if(uRz>.5)r+=.0045*vec3(sin(vCa*11.+r.y*160.),cos(vCa*10.+r.x*150.),sin(vCa*12.+r.z*170.));vec3 ce=floor(r*es);float h=hp(ce),h2=hp(floor(r*150.)+7.);float al=.62+.38*h;al*=.8+.2*h2;if(vRa.w<(.35*hp(ce+3.)+.65*h2)*.8+.02)discard;if(vCa>.02){vec3 q=fract(r*es)-.5;if(vCa>al||(d<3.&&dot(q,q)>mix(.5,.16,vCa/al)))discard;}
diffuseColor.rgb*=(.35+.65*smoothstep(0.,.8,vCa))*(.75+.5*h)*(.85+.3*h2);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.75,.42,h);'); };
  m.customProgramCacheKey = () => 'pelo' + (riz ? 1 : 0); return m;
}
function capas(g0, n, tip, barba) { // tip(i) → [vec largo al final]
  const P = g0.attributes.position, N = P.count, K = ['skinIndex', 'skinWeight', 'normal'], g = new THREE.BufferGeometry(), po = new Float32Array(N * n * 3), ra = new Float32Array(N * n * 4), ca = new Float32Array(N * n), U = g0.attributes.uv, T = []; for (let i = 0; i < N; i++) T.push(tip(i));
  for (let c = 0; c < n; c++) for (let i = 0; i < N; i++) { const t = barba ? (c + 1) / n : n > 1 ? c / (n - 1) : 0, o = (c * N + i), [dn, dx, dy, dz] = T[i], nx = g0.attributes.normal; po[o * 3] = P.getX(i) + nx.getX(i) * (dn * t + .0006) + dx * t * t; po[o * 3 + 1] = P.getY(i) + nx.getY(i) * (dn * t + .0006) + dy * t * t; po[o * 3 + 2] = P.getZ(i) + nx.getZ(i) * (dn * t + .0006) + dz * t * t; ra[o * 4] = P.getX(i); ra[o * 4 + 1] = P.getY(i); ra[o * 4 + 2] = P.getZ(i); ra[o * 4 + 3] = U.getX(i); ca[o] = t; }
  g.setAttribute('position', new THREE.BufferAttribute(po, 3)); g.setAttribute('raizP', new THREE.BufferAttribute(ra, 4)); g.setAttribute('capa', new THREE.BufferAttribute(ca, 1));
  for (const k of K) { const a = g0.attributes[k], s = a.itemSize, A = new a.array.constructor(a.array.length * n); for (let c = 0; c < n; c++) A.set(a.array, c * a.array.length); g.setAttribute(k, new THREE.BufferAttribute(A, s, a.normalized)); }
  const I = g0.index.array, J = new Uint32Array(I.length * n); for (let c = 0; c < n; c++) for (let i = 0; i < I.length; i++) J[c * I.length + i] = I[i] + c * N; g.setIndex(new THREE.BufferAttribute(J, 1)); return g;
}
let tMel = null; function matMel(col) { // melena: láminas con mechones
  if (!tMel) { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); for (let i = 0; i < 2600; i++) { const X = Math.random() * 512, v = 105 + Math.random() * 150 | 0, l = 250 + Math.sqrt(Math.random()) * 262; x.strokeStyle = `rgba(${v},${v},${v},${.55 + Math.random() * .45})`; x.lineWidth = .8 + Math.random() * 2.2; x.beginPath(); x.moveTo(X, 0); x.bezierCurveTo(X + (Math.random() - .5) * 14, l * .3, X + (Math.random() - .5) * 16, l * .7, X + (Math.random() - .5) * 18, l); x.stroke(); } tMel = new THREE.CanvasTexture(c); tMel.colorSpace = THREE.SRGBColorSpace; tMel.wrapS = THREE.RepeatWrapping; tMel.anisotropy = 8; tMel.flipY = false; }
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(1.5), map: tMel, alphaTest: .45, side: THREE.DoubleSide, roughness: .46 });
}
function melena(P, largo, col) {
  const h = P.R.head, G = new THREE.Group(), y0 = P.alto - .004, cz = P.fem ? .035 : .045, rx = .083, rz = .098; const m = matMel(col); P.pelM.push(m);
  for (let L = 0; L < 5; L++) { const U = 64, W = 18, p = [], u = [], ix = [], e = L * .0045, fin = largo - L * .012; for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) { const a0 = i / U, t = j / W, s = t * fin, an = (a0 * 2 - 1) * (3.04 - .5 * ss(.02, .17, s)) + Math.PI, on = 1 + .03 * Math.sin(an * 9 + L * 2 + t * 3), R = (k) => (k + .010 + e) * on, bx = Math.sin(an), bz = Math.cos(an); // an = PI: atrás
      const arc = .145, f = Math.min(1, s / arc), th = f * Math.PI / 2, c = s > arc ? s - arc : 0, w = Math.sin(th), pull = 1 - .22 * ss(.05, .3, c) + .10 * ss(.12, .4, c) * (1 + .4 * Math.sin(an * 5 + L)), raya = bx * .012 * (1 - f); p.push(bx * R(rx) * w * pull + raya, y0 + .016 + e - (1 - Math.cos(th)) * .09 - c * 1.0, cz + bz * R(rz) * w * (bz > 0 ? 1.02 : pull) - (bz < 0 ? 0 : c * .06)); u.push(a0 * 3 + L * .37, .02 + t * .98); }
    for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) { const a = i * (W + 1) + j, b = a + W + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); g.translate(-h.x, -h.y, -h.z); const q = new THREE.Mesh(g, m); q.castShadow = L === 1; q.receiveShadow = true; G.add(q); }
  return G;
}
export function peina(P, corte, tinte = 'Castaño oscuro', barba = 'Afeitada', fino = 1) {
  if (P.pelG) for (const o of P.pelG) { o.removeFromParent(); o.traverse?.(q => q.geometry?.dispose()); } P.pelG = []; P.pelM = []; const g0 = P.geo.pelo; P.peinado = { corte, tinte, barba }; if (!g0) return; const col = TINTES[tinte] || tinte, C = CORTES[corte]; g0.computeBoundingBox(); const bb = g0.boundingBox, cz = (bb.min.z + bb.max.z) / 2;
  const piel = (g, m) => { const q = new THREE.SkinnedMesh(g, m); q.bind(P.esq, new THREE.Matrix4()); q.frustumCulled = false; q.castShadow = false; q.receiveShadow = true; P.raiz.add(q); P.pelG.push(q); P.pelM.push(m); };
  if (C) { const A = g0.attributes.position; piel(capas(g0, Math.max(5, Math.round(C.c * fino)), i => { const q = (A.getY(i) - bb.min.y) / (bb.max.y - bb.min.y), f = (A.getZ(i) - cz) / (bb.max.z - cz), l = A.getX(i) / bb.max.x, [L, tu, x, y, z] = C.f(q, f, l), bo = .35 + .65 * g0.attributes.uv.getX(i), n = L * (1 - tu * .55) * bo, k = L * tu * bo; return [n, x * k, y * k - L * .12, z * k]; }), mat(col, C.riz));
    if (C.mel) { const M = melena(P, C.mel, col); P.B.head.add(M); P.pelG.push(M); } if (C.mono) { const m = matMel(col), s = new THREE.Mesh(new THREE.TorusKnotGeometry(.022, .017, 60, 12, 2, 3), m), h = P.R.head; s.position.set(0, P.alto - .055 - h.y, bb.min.z - .028 - h.z); s.castShadow = true; P.B.head.add(s); P.pelG.push(s); P.pelM.push(m); } }
  const lb = BARBAS[barba]; if (lb && P.geo.barba) { const g = P.geo.barba, A = g.attributes.position; g.computeBoundingBox(); const y1 = g.boundingBox.max.y, y0 = g.boundingBox.min.y; piel(capas(g, 1, () => [0, 0, 0, 0]), sombra(col, lb > .005 ? .8 : .5)); if (lb > .005) piel(capas(g, lb > .02 ? 14 : 9, i => { const q = (y1 - A.getY(i)) / (y1 - y0), L = lb * (.45 + .75 * q); return [L * .55, 0, -L * (lb > .02 ? .75 : .3), 0]; }, 1), mat(new THREE.Color(col).multiplyScalar(2.4), false)); }
}
export function ponGafas(P, tipo) { // gafas a la medida de la cara
  P.gafas?.removeFromParent(); P.gafas = null; if (!tipo) return; const e = P.geo.ojos; e.computeBoundingBox(); const b = e.boundingBox, h = P.R.head, G = new THREE.Group(), y = (b.min.y + b.max.y) / 2 - .002, z = b.max.z + .014, sol = tipo === 'sol', m = new THREE.MeshStandardMaterial({ color: sol ? '#0b0b0c' : '#2a1a12', roughness: .25 }), v = new THREE.MeshStandardMaterial({ color: sol ? '#0c1012' : '#dfe8ea', roughness: .03, metalness: sol ? .4 : 0, transparent: true, opacity: sol ? .93 : .16 });
  for (const s of [-1, 1]) { const f = new THREE.Shape(); f.moveTo(-.024, .013); f.quadraticCurveTo(0, .019, .024, .014); f.quadraticCurveTo(.027, -.006, .016, -.017); f.quadraticCurveTo(0, -.022, -.016, -.017); f.quadraticCurveTo(-.026, -.006, -.024, .013); const pt = f.getPoints(10).map(q => new THREE.Vector3(q.x, q.y, 0)), t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pt, true), 48, .0017, 6, true), m), l = new THREE.Mesh(new THREE.ShapeGeometry(f, 10), v); for (const o of [t, l]) { o.position.set(s * .032, 0, 0); o.rotation.y = s * .12; G.add(o); } const pa = new THREE.Mesh(new THREE.BoxGeometry(.002, .004, .1), m); pa.position.set(s * .062, .008, -.052); pa.rotation.y = s * -.08; G.add(pa); } const pu = new THREE.Mesh(new THREE.CylinderGeometry(.0016, .0016, .017, 6).rotateZ(Math.PI / 2), m); pu.position.y = .008; G.add(pu); G.position.set(-h.x, y - h.y, z - h.z); P.B.head.add(G); P.gafas = G; }
