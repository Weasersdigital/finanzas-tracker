// Imagen final: cielo HDR fotográfico, luz ambiente, oclusión, resplandor y revelado tipo cámara.
import * as THREE from 'three';
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-vFogDepth*fogDensity));
#endif`; // perspectiva aérea
// sombras con penumbra: nítidas junto al objeto y difusas lejos (sólo la luz con radio > 50; el resto, como siempre)
{ const s = THREE.ShaderChunk.shadowmap_pars_fragment, a = '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', i = s.indexOf(a) + a.length, f = s.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', i), g = 'bool frustumTest';
  THREE.ShaderChunk.shadowmap_pars_fragment = (s.slice(0, i) + `
if(shadowRadius>50.){vec2 px=1./shadowMapSize;float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,b=0.,n=0.,z=shadowCoord.z,gp=length(gradP);
for(int i=0;i<10;i++){float w=ig+float(i)*2.39996;vec2 o=vec2(cos(w),sin(w))*sqrt((float(i)+.5)/10.)*18.*px;float d=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+o));if(d<z+dot(gradP,o)-.0006-.0005*gp){b+=d;n+=1.;}}
float pe=n<2.5?1.1:clamp((z-b/n)*(shadowRadius-50.),1.1,18.);shadow=0.;
for(int i=0;i<18;i++){float w=ig+float(i)*2.39996;vec2 o=vec2(cos(w),sin(w))*sqrt((float(i)+.5)/18.)*pe*px;shadow+=step(z+dot(gradP,o)-.00005*pe*(1.+2.*gp),unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+o)));}shadow/=18.;}else{` + s.slice(i, f) + `}
` + s.slice(f)).replace(g, `vec3 dX=dFdx(shadowCoord.xyz),dY=dFdy(shadowCoord.xyz);float dtP=dX.x*dY.y-dX.y*dY.x;vec2 gradP=abs(dtP)<1e-14?vec2(0.):clamp(vec2(dY.y*dX.z-dX.y*dY.z,dX.x*dY.z-dY.x*dX.z)/dtP,-3.5,3.5);
` + g); }
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function hazCielo(ren, datos) {
  const pm = new THREE.PMREMGenerator(ren), L = [];
  for (const d of datos) { const i = new Image(); await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = d.bg; }); const t = new THREE.Texture(i); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.wrapS = THREE.RepeatWrapping; t.flipY = false; t.needsUpdate = true; L.push({ d, t, env: null }); }
  const u = { t: { value: null }, m: { value: 1 }, top: { value: .5 }, gris: { value: 0 }, plano: { value: 0 }, h: { value: new THREE.Color() }, ti: { value: new THREE.Color() } };
  const malla = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);}',
    fragmentShader: `varying vec3 d;uniform sampler2D t;uniform float m,top,gris,plano;uniform vec3 h,ti;void main(){vec3 q=normalize(d);float el=asin(clamp(q.y,-1.,1.))/3.14159265;vec2 uv=vec2(atan(q.z,q.x)/6.2831853+.5,min((.5-el)/top,.985));vec3 e=textureLod(t,uv,0.).rgb;vec3 c=m/8.*(exp2(e*log2(241.))-1.);c*=ti;if(gris>0.){float nu=dot(textureLod(t,vec2(uv.x,uv.y*.8+.1),0.).rgb,vec3(.3333));c=mix(c,h*(.8+.45*nu)*mix(1.,.72,smoothstep(0.,.7,q.y)),gris);}c=mix(c,h,plano);c=mix(h,c,smoothstep(-.012,.035,q.y));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); malla.frustumCulled = false; malla.renderOrder = -10;
  return { malla, u, pon(k, H, esc, ll = 0) {
    const c = L[k], d = c.d; u.t.value = c.t; u.m.value = d.m * H.kb; u.top.value = d.top; u.h.value.setRGB(...d.hor).multiplyScalar(H.kb); const ti = H.ti || [1, 1, 1]; u.ti.value.set(...ti); u.h.value.multiply(u.ti.value); u.gris.value = ll ? .94 : 0; if (ll) { const y = (u.h.value.r + u.h.value.g + u.h.value.b) / 3 * .62; u.h.value.setRGB(y * .95, y, y * 1.06); } const ke = ll ? 'envLl' : 'env';
    if (!c[ke]) { const q = b64(d.env), w = 256, h = 128, f = new Float32Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, e = Math.pow(2, q[s + 3] - 128) / 255 * H.ke; f[o] = q[s] * e * ti[0]; f[o + 1] = q[s + 1] * e * ti[1]; f[o + 2] = q[s + 2] * e * ti[2]; f[o + 3] = 1; } if (ll) { let m = 0, n = 0; for (let i = 0; i < w * h / 2; i++) for (let j = 0; j < 3; j++) { m += Math.min(f[(i + w * h / 2) * 4 + j], 3); n++; } m /= n; for (let i = 0; i < w * h; i++) { const y = (f[i * 4] + f[i * 4 + 1] + f[i * 4 + 2]) / 3, g = Math.min(y, m * 1.4) * .5 + m * .5; f[i * 4] = f[i * 4] * .1 + g * .72; f[i * 4 + 1] = f[i * 4 + 1] * .1 + g * .76; f[i * 4 + 2] = f[i * 4 + 2] * .1 + g * .82; if (y > m * 3) f[i * 4] = f[i * 4 + 1] = f[i * 4 + 2] = m * .8; } } const t = new THREE.DataTexture(f, w, h, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = ren.extensions.has('OES_texture_float_linear') ? THREE.LinearFilter : THREE.NearestFilter; t.needsUpdate = true; c[ke] = pm.fromEquirectangular(t).texture; t.dispose(); }
    esc.environment = c[ke]; esc.fog.color.copy(u.h.value).multiplyScalar(H.kf || 1); esc.fog.density = H.dens * (ll ? 5 : 1);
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
    this.mF = M(Z + 'uniform sampler2D t;uniform vec2 px;void main(){float c=lz(v),w=0.;vec4 s=vec4(0.);for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 u=v+(vec2(i,j)+.5)*px;float k=max(.001,1.-abs(lz(u)-c)/(.02*c+.1));s+=texture2D(t,u)*k;w+=k;}gl_FragColor=s/w;}', { z: T(), t: T(), nf: this.mO.uniforms.nf, px: { value: new THREE.Vector2() } });
    const IG = 'float ig(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}\n', k = this.mO.uniforms.k, nf = this.mO.uniforms.nf, cw = { value: new THREE.Matrix4() }, V3 = () => ({ value: new THREE.Vector3() });
    this.mS = M(Z + IG + `uniform sampler2D t;uniform vec2 k;uniform vec3 up;uniform mat4 cw;uniform float tm,ll;vec3 P(vec2 u){return vec3((u*2.-1.)*k,-1.)*lz(u);}float rz(vec2 p){return sin(p.x*3.1+tm)*sin(p.y*2.7-tm*1.2)+.5*sin(p.x*7.3-tm*1.7+p.y*4.);}
void main(){float r=texture2D(t,v).a-1.;gl_FragColor=vec4(0.);if(r<.03)return;vec3 p=P(v);if(-p.z>220.)return;vec2 w=(cw*vec4(p,1.)).xz;vec3 e=vec3(rz(w),0.,rz(w.yx+4.))*(.004+.006*ll)*r;float j=ig();e.xz+=(vec2(j,fract(j*7.13))-.5)*(1.-r)*.1;vec3 n=normalize(up+(vec4(e,0.)*cw).xyz),i=normalize(p),d=reflect(i,n);if(dot(d,up)<.001)return;
float a=0.,b=.12*(1.+j),li=-p.z*.02+.06;vec2 u;vec3 q;bool hit=false;for(int s=0;s<34;s++){q=p+d*b;if(q.z>-.2)break;u=q.xy/-q.z/k*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float g=-q.z-lz(u);if(g>0.&&g<li+(b-a)*1.4){hit=true;break;}a=b;b*=1.19;b+=.05;}
if(!hit)return;for(int s=0;s<6;s++){float m=(a+b)*.5;q=p+d*m;u=q.xy/-q.z/k*.5+.5;if(-q.z-lz(u)>0.)b=m;else a=m;}
vec2 f=smoothstep(vec2(0.),vec2(.07),u)*smoothstep(vec2(1.),vec2(.93),u);float fr=mix(.07,1.,pow(1.-max(dot(-i,n),0.),4.));gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(24.)),clamp(r*fr*1.25,0.,.92)*f.x*f.y);}`, { z: T(), t: T(), nf, k, up: V3(), cw, tm: { value: 0 }, ll: { value: 0 } });
    this.mV = M('#include <packing>\n' + Z + IG + `uniform vec2 k;uniform mat4 cw,sM;uniform sampler2D sm;uniform vec3 cs,ds,cf,hp[2],hd,ch;uniform vec4 fa[14];
void main(){vec3 r=vec3((v*2.-1.)*k,-1.),D=mat3(cw)*r;float l=length(D),z=lz(v)*l,j=ig();D/=l;vec3 o=cw[3].xyz,s=vec3(0.);
if(cs.x+cs.y>0.){float L=min(z,95.),m=0.;for(int i=0;i<22;i++){float t=(float(i)+j)/22.;t*=t;vec4 q=sM*vec4(o+D*L*t,1.);vec3 c=q.xyz/q.w;float x=c.x<0.||c.x>1.||c.y<0.||c.y>1.?1.:step(c.z-.0006,unpackRGBAToDepth(texture2D(sm,c.xy)));m+=x*2.*sqrt(t)*L/22.;}float c=dot(D,ds);s+=cs*m*(.25+.9*pow(max(c,0.),5.)+2.2*pow(max(c,0.),40.));}
if(cf.x>0.){for(int i=0;i<14;i++){vec4 f=fa[i];if(f.w<=0.)continue;vec3 q=f.xyz-o;float b=dot(q,D),d=sqrt(max(dot(q,q)-b*b,.03)),y=(o+D*clamp(b,0.,z)-f.xyz).y;s+=cf*f.w*(atan((z-b)/d)+atan(b/d))/d*smoothstep(.25,-.5,y+.12*d)*exp(-d*.35);}}
if(ch.x>0.){float L=min(z,42.);for(int h=0;h<2;h++){float m=0.;for(int i=0;i<16;i++){float t=(float(i)+j)/16.*L;vec3 q=o+D*t-hp[h];float d=length(q);m+=smoothstep(.93,.992,dot(q/d,hd))*step(.1,d)/(1.+d*d*.035);}s+=ch*m*L/16.;}}
gl_FragColor=vec4(s,1.);}`, { z: T(), nf, k, cw, sm: T(), sM: { value: new THREE.Matrix4() }, cs: V3(), ds: V3(), cf: V3(), hp: { value: [new THREE.Vector3(), new THREE.Vector3()] }, hd: V3(), ch: V3(), fa: { value: Array.from({ length: 14 }, () => new THREE.Vector4()) } });
    this.mC = M(Z + `uniform sampler2D t,o,s,w;uniform vec2 k;uniform mat4 cw,inv;uniform float ao,ks,kv;uniform vec3 caja;void main(){vec3 c=texture2D(t,v).rgb;float a=mix(1.,texture2D(o,v).x,ao);c*=mix(vec3(a),vec3(1.),.12*(1.-a));if(ks>0.){vec4 r=texture2D(s,v);c=mix(c,r.rgb,r.a);}if(kv>0.)c+=texture2D(w,v).rgb;
vec3 p=(inv*cw*vec4(vec3((v*2.-1.)*k,-1.)*lz(v),1.)).xyz;vec3 q=abs(p-vec3(0.,.7,0.))-caja;gl_FragColor=vec4(c,max(q.x,max(q.y,q.z))<0.?0.:1.);}`, { z: T(), nf, k, cw, inv: { value: new THREE.Matrix4() }, t: T(), o: T(), s: T(), w: T(), ao: { value: 1 }, ks: { value: 0 }, kv: { value: 0 }, caja: V3() });
    this.mB = M('uniform sampler2D t;uniform vec2 d;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)*.075);s+=min(texture2D(t,v+d*float(i)).rgb,vec3(40.))*k;w+=k;}gl_FragColor=vec4(s/w,1.);}', { t: T(), d: { value: new THREE.Vector2() } });
    this.mR = M(Z + `uniform sampler2D t,b,c;uniform vec2 k;uniform mat4 cw,pv;uniform float ex,ti,mb;uniform vec3 gs,gl;uniform vec2 gc;
vec3 agx(vec3 v){v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v;v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.);vec3 a=v*v,b=a*a;v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;
float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.36));l=dot(v,vec3(.2126,.7152,.0722));v=l+(v-l)*1.3;
v=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v;return clamp(v,0.,1.);}
void main(){vec4 T0=texture2D(t,v);vec3 k_=T0.rgb;if(mb>0.&&T0.a>.5){vec4 h=pv*cw*vec4(vec3((v*2.-1.)*k,-1.)*min(lz(v),4000.),1.);vec2 e=(v-(h.xy/h.w*.5+.5))*mb;float l=length(e);e*=min(1.,.045/max(l,1e-5));if(l>.0008){float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),n=1.;for(int i=0;i<9;i++){vec4 q=texture2D(t,v+e*((float(i)+j)/9.-.5));k_+=min(q.rgb,vec3(60.))*q.a;n+=q.a;}k_/=n;}}k_=mix(k_,texture2D(b,v).rgb*.55+texture2D(c,v).rgb*.45,.055);
vec2 q=v-.5;k_*=ex*(1.-.55*dot(q,q));k_=agx(k_);float L=dot(k_,vec3(.2126,.7152,.0722));k_=mix(vec3(L),k_,gc.y);k_=mix(k_,k_*k_*(3.-2.*k_),gc.x);k_=clamp(k_+gs*(1.-L)*(1.-L)*L*4.+gl*L*L,0.,1.);float g=fract(sin(dot(gl_FragCoord.xy+ti,vec2(12.9898,78.233)))*43758.5453)-.5;k_+=g*.016;gl_FragColor=vec4(k_,1.);}`, { z: T(), nf, k, cw, pv: { value: new THREE.Matrix4() }, mb: { value: 0 }, gs: V3(), gl: V3(), gc: { value: new THREE.Vector2(0, 1) }, t: T(), b: T(), c: T(), ex: { value: 1 }, ti: { value: 0 } });
    this.S = this.B[0].clone(); this.S2 = this.B[0].clone(); this.W = this.B[0].clone(); this.W2 = this.B[0].clone(); this.C = this.B[0].clone(); this.fx = { ssr: true, vol: true, mb: true, color: true }; this.VP = new THREE.Matrix4(); this.hay = false; this.cp = new THREE.Vector3();
  }
  tam(w, h) { const m = (a, k) => a.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0)); m(this.A, 1); m(this.O, 2); m(this.O2, 2); for (const x of [this.S, this.S2, this.W, this.W2]) m(x, 2); m(this.C, 1); m(this.B[0], 4); m(this.B[1], 4); m(this.B[2], 16); m(this.B[3], 16); this.w = w; this.h = h; }
  pasa(m, r) { this.q.material = m; this.ren.setRenderTarget(r); this.ren.render(this.e, this.c); }
  render(esc, cam, ex, o = null) { // o: datos de la calle (sol, faros, coche); dentro de los locales no hay
    const r = this.ren, F = this.fx; r.setRenderTarget(this.A); r.render(esc, cam); const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    const u = this.mO.uniforms, t = Math.tan(cam.fov * Math.PI / 360), z = this.A.depthTexture, w = this.w, h = this.h, filtra = (a, b) => { const f = this.mF.uniforms; f.z.value = z; f.t.value = a.texture; f.px.value.set(2 / w, 2 / h); this.pasa(this.mF, b); };
    u.z.value = z; u.nf.value.set(cam.near, cam.far); u.px.value.set(2 / w, 2 / h); u.rs.value.set(w, h); u.k.value.set(t * cam.aspect, t); const c = this.mC.uniforms; c.cw.value.copy(cam.matrixWorld);
    if (this.ao) { this.pasa(this.mO, this.O); filtra(this.O, this.O2); }
    const ssr = o && F.ssr, vol = o && F.vol;
    if (ssr) { const s = this.mS.uniforms; s.z.value = z; s.t.value = this.A.texture; s.up.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse); s.tm.value = o.t; s.ll.value = o.ll; this.pasa(this.mS, this.S); filtra(this.S, this.S2); }
    if (vol) { const s = this.mV.uniforms; s.z.value = z; s.sm.value = o.sol.shadow.map?.texture; s.sM.value.copy(o.sol.shadow.matrix); s.cs.value.copy(s.sm.value ? o.cs : s.cs.value.set(0, 0, 0)); s.ds.value.copy(o.ds); s.cf.value.copy(o.cf); s.ch.value.copy(o.ch); s.hd.value.copy(o.hd); s.hp.value.forEach((p, i) => p.copy(o.hp[i])); s.fa.value.forEach((p, i) => p.copy(o.fa[i])); this.pasa(this.mV, this.W); filtra(this.W, this.W2); }
    c.z.value = z; c.t.value = this.A.texture; c.o.value = this.O2.texture; c.s.value = this.S2.texture; c.w.value = this.W2.texture; c.ao.value = this.ao ? 1 : 0; c.ks.value = ssr ? 1 : 0; c.kv.value = vol ? 1 : 0; if (o) { c.inv.value.copy(o.inv); c.caja.value.copy(o.caja); } this.pasa(this.mC, this.C);
    const b = this.mB.uniforms, B = this.B, D = (a, y, dx, dy) => { b.t.value = a.texture; b.d.value.set(dx, dy); this.pasa(this.mB, y); }; D(this.C, B[1], 4 / w, 0); D(B[1], B[0], 0, 4 / h); D(B[0], B[3], 16 / w, 0); D(B[3], B[2], 0, 16 / h);
    const q = this.mR.uniforms; q.z.value = z; q.t.value = this.C.texture; q.b.value = B[0].texture; q.c.value = B[2].texture; q.ex.value = ex; q.ti.value = Math.random() * 90;
    q.pv.value.copy(this.VP); this.VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); q.mb.value = o && F.mb && this.hay && this.cp.distanceTo(cam.position) < 4 ? Math.min(1, .0045 / Math.max(o.dt, .004)) : 0; this.hay = !!o; this.cp.copy(cam.position);
    const g = F.color && o?.g; if (g) { q.gs.value.fromArray(g[0]); q.gl.value.fromArray(g[1]); q.gc.value.set(g[2], g[3]); } else { q.gs.value.set(0, 0, 0); q.gl.value.set(0, 0, 0); q.gc.value.set(0, 1); }
    this.pasa(this.mR, null); r.shadowMap.autoUpdate = au;
  }
}
