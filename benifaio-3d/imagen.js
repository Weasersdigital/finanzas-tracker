// Imagen final: cielo HDR fotográfico, luz ambiente, oclusión, resplandor y revelado tipo cámara.
import * as THREE from 'three';
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-vFogDepth*fogDensity));
#endif`; // perspectiva aérea
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function hazCielo(ren, datos) {
  const pm = new THREE.PMREMGenerator(ren), L = [];
  for (const d of datos) { const i = new Image(); await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = d.bg; }); const t = new THREE.Texture(i); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.wrapS = THREE.RepeatWrapping; t.flipY = false; t.needsUpdate = true; L.push({ d, t, env: null }); }
  const u = { t: { value: null }, m: { value: 1 }, top: { value: .5 }, h: { value: new THREE.Color() }, ti: { value: new THREE.Color() } };
  const malla = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);}',
    fragmentShader: `varying vec3 d;uniform sampler2D t;uniform float m,top;uniform vec3 h,ti;void main(){vec3 q=normalize(d);float el=asin(clamp(q.y,-1.,1.))/3.14159265;vec2 uv=vec2(atan(q.z,q.x)/6.2831853+.5,min((.5-el)/top,.985));vec3 e=textureLod(t,uv,0.).rgb;vec3 c=m/8.*(exp2(e*log2(241.))-1.);c*=ti;c=mix(h,c,smoothstep(-.012,.035,q.y));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); malla.frustumCulled = false; malla.renderOrder = -10;
  return { malla, pon(k, H, esc) {
    const c = L[k], d = c.d; u.t.value = c.t; u.m.value = d.m * H.kb; u.top.value = d.top; u.h.value.setRGB(...d.hor).multiplyScalar(H.kb); const ti = H.ti || [1, 1, 1]; u.ti.value.set(...ti); u.h.value.multiply(u.ti.value);
    if (!c.env) { const q = b64(d.env), w = 256, h = 128, f = new Float32Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, e = Math.pow(2, q[s + 3] - 128) / 255 * H.ke; f[o] = q[s] * e * ti[0]; f[o + 1] = q[s + 1] * e * ti[1]; f[o + 2] = q[s + 2] * e * ti[2]; f[o + 3] = 1; } const t = new THREE.DataTexture(f, w, h, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = ren.extensions.has('OES_texture_float_linear') ? THREE.LinearFilter : THREE.NearestFilter; t.needsUpdate = true; c.env = pm.fromEquirectangular(t).texture; t.dispose(); }
    esc.environment = c.env; esc.fog.color.copy(u.h.value).multiplyScalar(H.kf || 1); esc.fog.density = H.dens;
  } };
}
const V = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Revelado {
  constructor(ren) {
    this.ren = ren; this.ao = true; const hf = { type: THREE.HalfFloatType, depthBuffer: false };
    this.A = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.A.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.O = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.O2 = this.O.clone(); this.B = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, hf));
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.e = new THREE.Scene(); this.e.add(this.q); this.c = new THREE.Camera();
    const M = (f, u) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 v;\n' + f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }), T = () => ({ value: null });
    const Z = 'uniform sampler2D z;uniform vec2 nf;float lz(vec2 u){float d=texture2D(z,u).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x));}\n';
    this.mO = M(Z + `uniform vec2 px,k,rs;vec3 P(vec2 u){u=(floor(u*rs)+.5)/rs;return vec3((u*2.-1.)*k,-1.)*lz(u);}
void main(){vec3 p=P(v);if(-p.z>260.){gl_FragColor=vec4(1.);return;}
vec3 a=P(v+vec2(px.x,0))-p,b=p-P(v-vec2(px.x,0)),c=P(v+vec2(0,px.y))-p,d=p-P(v-vec2(0,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
float R=1.5,r=clamp(R/(-p.z*k.y)*.5,.004,.16),f=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.;
for(int i=0;i<14;i++){float t=(float(i)+.5)/14.,w=f+float(i)*2.39996;vec2 u=v+vec2(cos(w)*k.y/k.x,sin(w))*r*t*t;vec3 q=P(u)-p;float l=dot(q,q);s+=max(0.,dot(q,n)-.012-.0012*-p.z)/(l+.06)*smoothstep(R*R*2.2,R*.4,l);}
float o=clamp(1.-s*.27,0.,1.);o=mix(1.,o,smoothstep(.6,3.2,-p.z));gl_FragColor=vec4(mix(o,1.,smoothstep(120.,260.,-p.z)));}`, { z: T(), nf: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, k: { value: new THREE.Vector2() }, rs: { value: new THREE.Vector2() } });
    this.mF = M(Z + 'uniform sampler2D t;uniform vec2 px;void main(){float c=lz(v),s=0.,w=0.;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 u=v+(vec2(i,j)+.5)*px;float k=max(.001,1.-abs(lz(u)-c)/(.02*c+.1));s+=texture2D(t,u).x*k;w+=k;}gl_FragColor=vec4(s/w);}', { z: T(), t: T(), nf: this.mO.uniforms.nf, px: { value: new THREE.Vector2() } });
    this.mB = M('uniform sampler2D t;uniform vec2 d;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)*.075);s+=min(texture2D(t,v+d*float(i)).rgb,vec3(40.))*k;w+=k;}gl_FragColor=vec4(s/w,1.);}', { t: T(), d: { value: new THREE.Vector2() } });
    this.mR = M(`uniform sampler2D t,o,b,c;uniform float ex,ao,ti;
vec3 agx(vec3 v){v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v;v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.);vec3 a=v*v,b=a*a;v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;
float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.36));l=dot(v,vec3(.2126,.7152,.0722));v=l+(v-l)*1.3;
v=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v;return clamp(v,0.,1.);}
void main(){vec3 k=texture2D(t,v).rgb;float a=mix(1.,texture2D(o,v).x,ao);k*=mix(vec3(a),vec3(1.),.12*(1.-a));k=mix(k,texture2D(b,v).rgb*.55+texture2D(c,v).rgb*.45,.055);
vec2 q=v-.5;k*=ex*(1.-.55*dot(q,q));k=agx(k);float g=fract(sin(dot(gl_FragCoord.xy+ti,vec2(12.9898,78.233)))*43758.5453)-.5;k+=g*.016;gl_FragColor=vec4(k,1.);}`, { t: T(), o: T(), b: T(), c: T(), ex: { value: 1 }, ao: { value: 1 }, ti: { value: 0 } });
  }
  tam(w, h) { const m = (a, k) => a.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0)); m(this.A, 1); m(this.O, 2); m(this.O2, 2); m(this.B[0], 4); m(this.B[1], 4); m(this.B[2], 16); m(this.B[3], 16); this.w = w; this.h = h; }
  pasa(m, r) { this.q.material = m; this.ren.setRenderTarget(r); this.ren.render(this.e, this.c); }
  render(esc, cam, ex) {
    const r = this.ren; r.setRenderTarget(this.A); r.render(esc, cam); const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (this.ao) { const u = this.mO.uniforms, t = Math.tan(cam.fov * Math.PI / 360); u.z.value = this.A.depthTexture; u.nf.value.set(cam.near, cam.far); u.px.value.set(2 / this.w, 2 / this.h); u.rs.value.set(this.w, this.h); u.k.value.set(t * cam.aspect, t); this.pasa(this.mO, this.O); const f = this.mF.uniforms; f.z.value = this.A.depthTexture; f.t.value = this.O.texture; f.px.value.copy(u.px.value); this.pasa(this.mF, this.O2); }
    const b = this.mB.uniforms, B = this.B, D = (a, z, x, y) => { b.t.value = a.texture; b.d.value.set(x, y); this.pasa(this.mB, z); }, w = this.w, h = this.h; D(this.A, B[1], 4 / w, 0); D(B[1], B[0], 0, 4 / h); D(B[0], B[3], 16 / w, 0); D(B[3], B[2], 0, 16 / h);
    const q = this.mR.uniforms; q.t.value = this.A.texture; q.o.value = this.O2.texture; q.b.value = B[0].texture; q.c.value = B[2].texture; q.ex.value = ex; q.ao.value = this.ao ? 1 : 0; q.ti.value = Math.random() * 90; this.pasa(this.mR, null); r.shadowMap.autoUpdate = au;
  }
}
