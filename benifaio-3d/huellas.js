// Marcas de neumático: rodadas hundidas en la tierra y goma negra en el asfalto.
// Se dibujan multiplicando lo que hay debajo por (luz sobre el surco / luz sobre el suelo llano), así valen para cualquier suelo.
import * as THREE from 'three';
const TIERRA = { dirt: 1, farm: 1, orchard: 1, sand: 1, dry: .8, scrub: .7, park: .5, grass: .5 }, DURO = { asphalt: 1, paving: 1, sidewalk: 1, town: 1, fuel: 1 }, AN = .2;
export class Huellas {
  constructor(n, W, U) {
    this.n = n; this.W = W; this.i = 0; this.r = [null, null]; const g = new THREE.BufferGeometry(), A = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * 4 * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.p = A('position', 3); this.q = A('uvs', 4); this.d = A('dir', 3); const I = new Uint32Array(n * 6); for (let i = 0; i < n; i++) I.set([0, 1, 2, 2, 1, 3].map(k => k + i * 4), i * 6); g.setIndex(new THREE.BufferAttribute(I, 1)); g.setDrawRange(0, 0);
    this.u = { sol: U.sol, G: U.tec, mo: U.mojado, luz: { value: 1 }, cab: { value: 0 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `attribute vec4 uvs;attribute vec3 dir;uniform float cab;varying vec4 q;varying vec2 D;varying float di;
void main(){q=uvs;q.z*=smoothstep(0.,${(n * .12).toFixed(1)},mod(dir.z-cab,${n}.));D=dir.xy;vec4 p=viewMatrix*vec4(position,1.);di=-p.z;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform vec3 sol;uniform vec4 G;uniform float mo,luz;varying vec4 q;varying vec2 D;varying float di;
float h(vec2 p,float de){float x=abs(p.x),r=smoothstep(.132,.108,x),b=exp(-pow((x-.155)/.018,2.))*.35,t=smoothstep(.3,.42,abs(fract(p.y/.075+x*2.6)-.5))*.55+smoothstep(.012,.006,abs(x-.045))*.5;return -r*(1.-t*.42*de)+b;}
void main(){float x=q.x*${AN},s=q.y,k=q.z,de=1.-smoothstep(.012,.04,fwidth(s)),lej=smoothstep(130.,60.,di);vec3 c;
if(q.w>.5){vec2 p=vec2(x,s);float e=.004,a=h(p,de),hx=(h(p+vec2(e,0.),de)-a)/e,hs=(h(p+vec2(0.,e),de)-a)/e;vec2 g=vec2(hx,hs)*.055*k*G.y;vec3 n=normalize(vec3(-(g.x*vec2(-D.y,D.x)+g.y*D),1.).xzy);
float l0=.38+luz*max(sol.y,.08),l=.38*(.55+.45*n.y)+luz*max(dot(n,sol),0.),hu=clamp(-a,0.,1.);
c=vec3(clamp(l/l0,.22,1.8))*mix(vec3(1.),vec3(.56,.52,.48)*(1.-.25*mo),hu*k);}
else{float b=smoothstep(.13,.1,abs(x)),t=smoothstep(.012,.005,abs(abs(x)-.045))*.6*de;b*=(1.-t)*(.82+.18*sin(s*3.1+x*19.));c=vec3(1.-b*k*(1.-.5*mo));}
gl_FragColor=vec4(mix(vec3(1.),c,lej),1.);}` })); this.m.frustumCulled = false; this.m.renderOrder = 2;
  }
  corta() { this.r = [null, null]; }
  // j: coche · fz: cuánto patina o frena (0-1), sólo cuenta en suelo duro
  paso(j, fz) {
    if (j.aire || j.vy < -1) return this.corta(); const c = Math.cos(j.a), s = Math.sin(j.a);
    [-.78, .78].forEach((l, i) => {
      const x = j.x - c * 1.236 - s * l, z = j.z - s * 1.236 + c * l, a = this.r[i]; if (!a) { this.r[i] = this.borde(x, z, c, s, 0, 0, 0, j.y); return; }
      const dx = x - a.x, dz = z - a.z, L = Math.hypot(dx, dz); if (L < .22) return; if (L > 9) { this.r[i] = null; return; }
      const n = Math.ceil(L / .8); let b = a; for (let k = 1; k <= n; k++) { const e = this.borde(a.x + dx * k / n, a.z + dz * k / n, dx / L, dz / L, b.s + L / n, null, fz, j.y); if (b.k + e.k > 0 && (b.t === e.t || !b.k)) this.trozo(b, e); b = e; } this.r[i] = b;
    });
  }
  borde(x, z, dx, dz, s, k, fz, y) { const g = this.W.piso(x, z, y), t = TIERRA[g.k] || 0; return { x, z, y, dx, dz, s, t: t ? 1 : 0, k: k ?? (t || (DURO[g.k] ? fz : 0)), Y: [-1, 1].map(o => this.W.piso(x - dz * o * AN, z + dx * o * AN, y).y + .012) }; }
  trozo(a, b) {
    const i = this.i % this.n, P = this.p.array, Q = this.q.array, D = this.d.array; let v = i * 4; const t = b.k ? b.t : a.t;
    for (const e of [a, b]) for (const o of [0, 1]) { const w = o * 2 - 1; P.set([e.x - e.dz * w * AN, e.Y[o], e.z + e.dx * w * AN], v * 3); Q.set([w, e.s % 600, e.k, t], v * 4); D.set([e.dx, e.dz, i], v * 3); v++; }
    for (const q of [this.p, this.q, this.d]) { q.addUpdateRange(i * 4 * q.itemSize, 4 * q.itemSize); q.needsUpdate = true; }
    this.i++; this.u.cab.value = this.i > this.n * .88 ? this.i % this.n : -this.n * .12; this.m.geometry.setDrawRange(0, Math.min(this.i, this.n) * 6);
  }
}
