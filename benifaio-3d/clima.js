// Partículas en el aire y clima: lluvia, motas a contraluz, humo de neumático, polvo y agua levantada.
import * as THREE from 'three';
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
// el canal alfa del fotograma guarda cuánto refleja el suelo: las partículas no lo tocan
const mezcla = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export class Caida { // cae en una caja que acompaña a la cámara; nunca dentro del coche
  constructor(n, caja, vel, ancho, largo, alfa) {
    const g = quad(), s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('sem', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n; this.n = n;
    this.u = { t: { value: 0 }, c: { value: new THREE.Vector3() }, B: { value: new THREE.Vector3(...caja) }, V: { value: new THREE.Vector3(...vel) }, w: { value: new THREE.Vector3(ancho, largo, alfa) }, co: { value: new THREE.Color() }, inv: { value: new THREE.Matrix4() }, pie: { value: 0 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...mezcla, uniforms: this.u, vertexShader: `attribute vec4 sem;uniform float t;uniform vec3 c,B,V,w;uniform mat4 inv;varying vec2 q;varying float a;
void main(){vec3 v=V*(.8+.4*sem.w),s=sem.xyz*B+v*t+(1.-step(.02,w.y-.02))*vec3(sin(t*.7+sem.x*40.),cos(t*.5+sem.y*40.),sin(t*.6+sem.z*40.))*.4;vec3 p=mod(s-c,B)-B*.5+c;vec3 d=normalize(V),e=normalize(cross(d,cameraPosition-p));float l=distance(p,cameraPosition);
vec3 k=(inv*vec4(p,1.)).xyz;float den=step(abs(k.x),2.5)*step(abs(k.z),1.1)*step(k.y,1.35)*step(-.3,k.y);
a=w.z*smoothstep(B.x*.5,B.x*.3,l)*smoothstep(.4,1.3,l)*(1.-den);q=position.xy;p+=e*position.x*w.x*max(1.,l*.34)-d*position.y*w.y;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform vec3 co;varying vec2 q;varying float a;void main(){float f=(1.-abs(q.x))*smoothstep(0.,.25,q.y)*smoothstep(1.,.6,q.y);gl_FragColor=vec4(co,a*f);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.m.frustumCulled = false; this.m.renderOrder = 20;
  }
  paso(dt, cam, inv, col) { this.u.t.value += dt; this.u.c.value.copy(cam.position); this.u.inv.value.copy(inv); this.u.co.value.copy(col); }
}
export class Bocanadas { // humo, polvo y agua que levantan las ruedas
  constructor(n) {
    const g = quad(); this.n = n; this.i = 0; this.P = Array.from({ length: n }, () => ({ v: 0, d: 1, p: new THREE.Vector3(), u: new THREE.Vector3(), c: [1, 1, 1], r: 1, a: 0 }));
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.C = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.A.setUsage(THREE.DynamicDrawUsage); this.C.setUsage(THREE.DynamicDrawUsage); g.setAttribute('pos', this.A); g.setAttribute('col', this.C); g.instanceCount = n; this.luz = { value: new THREE.Color(1, 1, 1) };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...mezcla, uniforms: { luz: this.luz }, vertexShader: 'attribute vec4 pos,col;varying vec2 q;varying vec4 k;varying float s;void main(){q=vec2(position.x,position.y*2.-1.);k=col;s=float(gl_InstanceID)*7.31;vec4 p=viewMatrix*vec4(pos.xyz,1.);p.xy+=q*pos.w;gl_Position=projectionMatrix*p;}',
      fragmentShader: `uniform vec3 luz;varying vec2 q;varying vec4 k;varying float s;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float r=length(q),z=n(q*2.2+s)*.6+n(q*5.+s)*.4,a=smoothstep(1.,.15,r+z*.55-.2)*k.a;if(a<.003)discard;gl_FragColor=vec4(k.rgb*luz*(.75+.35*q.y+.2*z),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.m.frustumCulled = false; this.m.renderOrder = 19;
  }
  echa(x, y, z, vx, vy, vz, c, r, a, d) { const o = this.P[this.i = (this.i + 1) % this.n]; o.v = o.d = d; o.p.set(x, y, z); o.u.set(vx, vy, vz); o.c = c; o.r = r; o.a = a; }
  paso(dt) { let viva = false; this.P.forEach((o, i) => { const j = i * 4; if (o.v <= 0) { this.C.array[j + 3] = 0; this.A.array[j + 3] = 0; return; } viva = true; o.v -= dt; o.p.addScaledVector(o.u, dt); o.u.multiplyScalar(Math.exp(-dt * 1.8)); const e = 1 - o.v / o.d; this.A.array.set([o.p.x, o.p.y, o.p.z, o.r * (.35 + 1.7 * Math.sqrt(Math.max(0, e)))], j); this.C.array.set([...o.c, o.a * Math.min(1, e * 8) * (1 - e) * (1 - e)], j); }); this.m.visible = viva; this.A.needsUpdate = this.C.needsUpdate = true; }
}
