// Mundo: convierte los datos reales (mapa.json, edificios.json) en geometría 3D y colisiones.
// Coordenadas: metros desde la Plaça Major. x = este, z = sur, y = altura.
'use strict';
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

// ---------- materiales
const RUIDO = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
M.uni = { noche: { value: 0 } };
const COL = { asphalt: '#5d5e60', dirt: '#b39a75', paving: '#b9a48e', sidewalk: '#b3aea4', ballast: '#857b70', water: '#4d7072', pool: '#4bb3cc', pitch: '#5f9a57', grass: '#7f9a4c', park: '#7f9152', orchard: '#9c7c55', farm: '#a89362', scrub: '#8f8a55', town: '#aea08d', dry: '#a4935f', sand: '#dcc9a0', fuel: '#777' };
function matSuelo() {
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = s => {
    s.uniforms.uK = { value: D.kinds.map(k => new THREE.Color(COL[k])) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK;flat varying int vK;varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=int(aK+.5);vW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying int vK;varying vec3 vW;uniform vec3 uK[${D.kinds.length}];${RUIDO}
float rej(vec2 p,float t){vec2 q=fract(p/t),w=fwidth(p/t);vec2 a=smoothstep(vec2(.0),w+.03,q)*smoothstep(vec2(.0),w+.03,1.-q);return mix(1.,min(a.x,a.y),clamp(1.3-max(w.x,w.y)*2.5,0.,1.));}`)
      .replace('#include <color_fragment>', `vec3 c=uK[vK];vec2 p=vW.xz;float d=length(vW-cameraPosition),cer=clamp(1.-d/60.,0.,1.);
float n=ns(p*.11)*.6+ns(p*.47)*.4,g=ns(p*9.)*.5+ns(p*23.)*.5;
if(vK==0){c*=.86+.22*n;c*=1.+(g-.5)*.3*cer;float pa=smoothstep(.71,.73,ns(p*.09+7.));c*=1.-pa*.13;}
else if(vK==1){c*=.85+.3*n+(g-.5)*.25*cer;}
else if(vK==2){c*=(.88+.2*n)*mix(1.,rej(p*mat2(.8,.6,-.6,.8),.5),.3);}
else if(vK==3){c*=(.88+.2*n)*mix(1.,rej(p*mat2(.8,.6,-.6,.8),.4),.32)*(1.+(h21(floor(p*mat2(.8,.6,-.6,.8)/.4))-.5)*.1*cer);}
else if(vK==4){c*=.7+.6*g*cer+.3*(1.-cer);}
else if(vK==5||vK==6){c*=.9+.2*ns(p*.8);}
else if(vK==10){c*=.85+.3*n;vec2 q=mat2(.94,.34,-.34,.94)*p/4.6;float r=length(fract(q)-.5);float far=smoothstep(110.,190.,d);c=mix(c,vec3(.045,.085,.02)*(.8+.6*n),max(smoothstep(.45,.3,r)*mix(.0,1.,far),far*.55));}
else if(vK==11){float r=sin(dot(p,vec2(.94,.34))*4.5);float w=fwidth(dot(p,vec2(.94,.34))*4.5);c*=(.8+.35*n)*(1.+.13*r*clamp(1.-w*.5,0.,1.));c=mix(c,c*vec3(.72,1.,.5),smoothstep(.45,.6,ns(p*.008+3.)));}
else if(vK==13){c*=(.86+.22*n)*mix(1.,rej(p,.33),.12);}
else if(vK==14){c*=.75+.45*n;c=mix(c,c*vec3(.62,.86,.45),smoothstep(.4,.65,ns(p*.013)));c*=1.+(g-.5)*.25*cer;}
else{c*=.8+.35*n;c*=1.+(g-.5)*.3*cer;}
diffuseColor.rgb=c;`);
  };
  return m;
}
function matCasa() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uN = M.uni.noche;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aU;attribute vec4 aT;attribute vec3 aC;varying vec2 vU;flat varying vec4 vT;varying vec3 vC;varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=aU;vT=aT;vC=aC;vW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vU;flat varying vec4 vT;varying vec3 vC;varying vec3 vW;uniform float uN;${RUIDO}
float F;float caja(vec2 p,vec2 c,vec2 h){vec2 q=h-abs(p-c);return clamp(min(q.x,q.y)/F+.5,0.,1.);}
vec3 madera(float h){return h<.3?vec3(.09,.035,.015):h<.55?vec3(.2,.1,.045):h<.75?vec3(.02,.07,.04):vec3(.22,.22,.21);}
vec3 vid(vec2 p){float k=ns(vW.xz*.35+p.y*.6);return mix(vec3(.02,.03,.04),vec3(.16,.22,.28),k*k);}
// ventana con marco, cristal y persiana bajada hasta 'ps'
void hueco(inout vec3 c,inout vec3 e,vec2 p,vec2 ce,vec2 h,float ps,float r,float marco){
 c=mix(c,mix(c,vec3(.8,.77,.7),.65),caja(p,ce,h+marco));
 float a=caja(p,ce,h);if(a<=0.)return;
 vec2 q=(p-ce)/h;vec3 v=vid(p);float mr=step(.93,abs(q.x))+step(abs(q.x),.045);
 v=mix(v,vec3(.62,.6,.56),clamp(mr,0.,1.));
 float top=1.-2.*ps;vec3 pe=mix(vec3(.6,.52,.38),r<.5?vec3(.75,.74,.7):vec3(.16,.08,.04),step(.35,r));
 float sl=.85+.15*cos(p.y*62.8*2.)*clamp(1.2-F*12.,0.,1.);
 float en=step(q.y,top);v=mix(pe*sl,v,en);
 v*=mix(.45,1.,smoothstep(1.,.72,q.y))*mix(.7,1.,smoothstep(-1.,-.86,q.x));
 c=mix(c,v,a);e+=a*en*uN*step(.62,fract(r*17.3))*vec3(1.,.68,.32)*.75*(1.-clamp(mr,0.,1.)*.8);}`)
      .replace('#include <color_fragment>', `
int ty=int(vT.x+.5);float sd=vT.y,ln=vT.w;vec2 p=vU;F=max(fwidth(p.x),fwidth(p.y))*.9+.004;vec3 c=vC,e=vec3(0.);
float g=ns(vW.xz*.6+vW.y*.37),g2=ns(vec2(p.x*1.7,p.y*.45)+sd*50.);
int b=ty>=30&&ty<40?ty-30:ty;bool tras=ty>=30&&ty<40;
if(b==0||b==1||b==6){
 c*=.9+.16*g2;float gh=b==0?3.4:3.8,fh=b==6?3.6:3.;
 float an=b==1?3.1:b==6?2.9:3.3;float nb=max(1.,floor(ln/an)),bw=ln/nb,bi=floor(p.x/bw);float bx=p.x-(bi+.5)*bw;
 float fi=p.y<gh?0.:1.+floor((p.y-gh)/fh),fy=fi<.5?p.y:p.y-gh-(fi-1.)*fh;vec2 q=vec2(bx,fy);
 float r=h21(vec2(bi*3.7+sd*91.,fi*7.3+sd*37.)),rb=h21(vec2(sd*77.,bi+1.3));
 bool cabe=bw>1.7;
 if(p.y>gh+fh*(vT.z-1.)-.02&&vT.z<98.)cabe=false;
 if(!tras){
  if(b==0){float zo=.7+.5*fract(sd*13.);vec3 zc=fract(sd*7.)<.4?vec3(.32,.26,.2):fract(sd*7.)<.7?vec3(.17,.17,.17):vec3(.42,.2,.12);
   if(fract(sd*5.)<.8)c=mix(c,zc*(.85+.3*h21(floor(p/vec2(.4,.3)))),smoothstep(zo+F,zo-F,p.y));}
  if(fi<.5&&cabe){
   if(b==0){
    bool gar=nb>1.5?bi==floor(sd*nb*.999):sd<.3;
    if(gar&&bw>2.7){c=mix(c,vec3(.7,.66,.6),caja(q,vec2(0,1.3),vec2(1.42,1.42)));vec3 m=madera(rb)*1.3;m*=.8+.2*smoothstep(-.6,.6,cos(p.y*25.))*clamp(1.-F*4.,0.,1.);c=mix(c,m,caja(q,vec2(0,1.22),vec2(1.28,1.3)));}
    else if(nb<1.5||bi==mod(floor(sd*nb*.999)+1.,nb)){c=mix(c,vec3(.72,.68,.62),caja(q,vec2(0,1.25),vec2(.72,1.4)));vec3 m=madera(fract(rb*3.));float t=caja(q,vec2(0,.95),vec2(.36,.6))-caja(q,vec2(0,.95),vec2(.28,.52));m*=1.-.4*t;m=mix(m,vid(q),caja(q,vec2(0,2.25),vec2(.5,.2)));c=mix(c,m,caja(q,vec2(0,1.2),vec2(.56,1.28)));}
    else{hueco(c,e,q,vec2(0,1.6),vec2(.58,.68),r*.7,r,.1);float re=smoothstep(.025+F,.025,abs(fract(p.x/.14)-.5)*.14);c=mix(c,vec3(.02),caja(q,vec2(0,1.6),vec2(.62,.72))*re*clamp(1.-F*9.,.25,1.));}
   }else if(b==1){
    if(r<.22){c=mix(c,vec3(.6,.58,.54),caja(q,vec2(0,1.3),vec2(.8,1.45)));c=mix(c,mix(vid(q),vec3(.25,.2,.12),step(abs(abs(q.x)-.6),.05)+step(abs(q.x),.03)),caja(q,vec2(0,1.25),vec2(.68,1.32)));}
    else if(r<.6){vec3 m=vec3(.4,.41,.42)*(.8+.2*cos(p.y*42.)*clamp(1.-F*6.,0.,1.));c=mix(c,m,caja(q,vec2(0,1.5),vec2(bw*.5-.25,1.55)));}
    else{c=mix(c,mix(vid(q),vec3(.1),step(abs(q.x),.04)),caja(q,vec2(0,1.6),vec2(bw*.5-.25,1.4)));e+=caja(q,vec2(0,1.6),vec2(bw*.5-.25,1.4))*uN*step(.8,r)*vec3(.6,.5,.35);}
   }else hueco(c,e,q,vec2(0,1.9),vec2(.95,1.),r*.3,r,.1);
  }else if(cabe){
   if(b==6)hueco(c,e,q,vec2(0,1.8),vec2(.9,.95),r*.3,r,.1);
   else if(fract(sd*3.)<.66||b==1)hueco(c,e,q,vec2(0,1.2),vec2(b==1?.85:.55,1.16),r*.8,r,b==1?.03:.12);
   else hueco(c,e,q,vec2(0,1.5),vec2(.55,.65),r*.8,r,.1);
  }
  if(b!=1){float co=p.y-gh+.06;c=mix(c,min(c*1.25,vec3(.85)),smoothstep(.1+F,.1,abs(co))*.6*step(.4,fract(sd*11.)));}
 }else if(cabe){if(r<.62)hueco(c,e,q,vec2(0,1.6),vec2(.45,.55),r,r,.05);c*=.94;}
 c*=mix(.78,1.,smoothstep(0.,.8,p.y+g*.5));
}else if(b==2){c*=.92+.12*g2;c*=.9+.1*cos(p.x*20.)*clamp(1.-F*4.,0.,1.);
 float nb=max(1.,floor(ln/9.)),bw=ln/nb;float bi=floor(p.x/bw),r=h21(vec2(bi+sd*31.,sd*17.));vec2 q=vec2(p.x-(bi+.5)*bw,p.y);
 if(p.y<1.1)c=vec3(.42,.41,.39)*(.85+.2*g2);
 if(!tras&&bw>6.){if(r<.6){vec3 m=(r<.3?vec3(.12,.2,.3):vec3(.45,.45,.44))*(.8+.2*cos(p.y*12.)*clamp(1.-F*2.,0.,1.));c=mix(c,m,caja(q,vec2(0,2.2),vec2(2.1,2.25)));}else c=mix(c,vid(q),caja(q,vec2(0,2.),vec2(2.4,.8)));}
 c=mix(c,mix(vid(p),c,step(abs(fract(p.x/1.5)-.5),.44)*0.),caja(vec2(0,p.y),vec2(0,5.6),vec2(1.,.45))*step(1.,ln-4.));
}else if(b==3){c=mix(vec3(.75,.8,.78),vec3(.4),step(.95,fract(p.x/2.5)));}
else if(b==5||b==10){c*=.85+.25*g2;c=mix(c,vec3(.55,.43,.3),step(p.y,1.4)*.6);}
else if(b==7){ // escaparate
 vec2 q=vec2(p.x-ln*.5,p.y);vec3 v=vid(q)+vec3(.05,.045,.035);float mk=step(ln*.5-.1,abs(q.x))+step(abs(abs(q.x)-ln*.17),.035)+step(2.42,p.y)+step(p.y,.32);
 c=mix(v,vC,clamp(mk,0.,1.));c*=smoothstep(2.7,2.2,p.y)*.35+.65;e+=(1.-clamp(mk,0.,1.))*uN*vec3(1.,.82,.55)*.8*step(.35,sd);
}else if(b==8){ // barandilla
 float w=fwidth(p.x)/.12;float a=step(abs(fract(p.x/.12)-.5),.11)+step(ln-.05,p.y)+step(p.y,.05);if(w<.6){if(a<.5)discard;}else if(a<.5&&h21(gl_FragCoord.xy)>.13)discard;
}else if(b==9||b==11||b==12){ // tapial
 float hi=p.y/.85;float li=smoothstep(.06,.0,abs(fract(hi)-.5)-.44);c*=.74+.34*g2+.16*ns(p*3.+sd*9.);c*=1.-.2*step(.955,fract(hi))*clamp(1.-F*3.,0.,1.);
 vec2 q=vec2(p.x-ln*.5,mod(p.y,5.2)-3.4);if(b==9&&p.y>4.)c=mix(c,vec3(.03,.02,.015),caja(q,vec2(0),vec2(.13,.55)));
 if(b!=9)c*=.75+.4*ns(p*vec2(.8,.3));
}else if(b==20){ // teja
 float w=fwidth(p.x)/.22;float t=cos(p.x*28.56);c*=1.+t*.24*clamp(1.-w*1.6,0.,1.);c*=1.-.25*step(.9,fract(p.y/.36))*clamp(1.-fwidth(p.y)*6.,0.,1.);c*=.72+.4*ns(vW.xz*.9)+.22*h21(floor(vec2(p.x/.22,p.y/.36)));
}else if(b==21){c*=.8+.3*g;}
else if(b==22){c*=.88+.12*cos(p.x*9.)*clamp(1.-fwidth(p.x)*2.,0.,1.);c*=.85+.25*g;}
else if(b==41){c*=.5+.9*ns(vec2(p.x+vW.x+vW.z,p.y)*7.);}
else if(b==50){c*=.8+.28*g2;}
else if(b==60){e=vC*uN*3.;}
else c*=.88+.2*g2;
diffuseColor.rgb=c;`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=e;');
  };
  return m;
}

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
  const m = new THREE.Mesh(g, matSuelo()); m.receiveShadow = true; m.frustumCulled = false; esc.add(m);
  // campo alrededor del mapa
  const bx = 1800, bz = 2000, R = 9000, P = [], y = (x, z) => M.alt(x, z) - .02;
  const F = (x0, z0, x1, z1) => { const n = 24; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const u = t => x0 + (x1 - x0) * t, w = t => z0 + (z1 - z0) * t; const L = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? [[i / n, j / 2], [(i + 1) / n, j / 2], [(i + 1) / n, (j + 1) / 2], [i / n, (j + 1) / 2]] : [[j / 2, i / n], [(j + 1) / 2, i / n], [(j + 1) / 2, (i + 1) / n], [j / 2, (i + 1) / n]]; const q = L.map(([s, t]) => [u(s), y(u(s), w(t)), w(t)]); for (const k of [0, 2, 1, 0, 3, 2]) P.push(...q[k]); } };
  F(-R, -R, R, -bz); F(-R, bz, R, R); F(-R, -bz, -bx, bz); F(bx, -bz, R, bz);
  const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); e.computeVertexNormals();
  const w = new THREE.Mesh(e, new THREE.MeshLambertMaterial({ color: '#8f8a52', side: THREE.DoubleSide })); esc.add(w);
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
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#d9d8d2', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, side: THREE.DoubleSide })); m.receiveShadow = true; esc.add(m);
  // bordillos
  const K = [], KI = []; let k = 0;
  for (const c of D.kerb) for (let i = 0; i + 3 < c.length; i += 2) { const ax = c[i] / 10, az = c[i + 1] / 10, bx = c[i + 2] / 10, bz = c[i + 3] / 10, a = M.alt(ax, az), b = M.alt(bx, bz); K.push(ax, a - .1, az, bx, b - .1, bz, bx, b + .13, bz, ax, a + .13, az); KI.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(K), 3)); q.setIndex(KI); q.computeVertexNormals();
  esc.add(new THREE.Mesh(q, new THREE.MeshLambertMaterial({ color: '#c9c4ba', side: THREE.DoubleSide })));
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
  const col = t === 1 ? PAP[id % PAP.length] : t === 2 ? PAI[id % 6] : t === 9 ? lin('#d29a62') : t === 11 || t === 12 ? lin('#b98d62') : t === 10 ? lin('#e0c79c') : PAL[id * 7 % PAL.length];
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
function iglesia(esc) { // Sant Pere: fachada de dos torres a la Plaça Major y gran cúpula
  const y = M.alt(-25, -40), G = new THREE.Group(), pi = new THREE.MeshLambertMaterial({ color: '#dcc194' }), cl = new THREE.MeshLambertMaterial({ color: '#ece0c6' }), az = new THREE.MeshStandardMaterial({ color: '#2f5f8f', roughness: .35 }), os = new THREE.MeshLambertMaterial({ color: '#2a2420' });
  const A = Math.atan2(21.4, 37.4), ad = (g, m, x, yy, z, r = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, yy, z); q.rotation.y = r; q.castShadow = q.receiveShadow = true; G.add(q); return q; };
  const B = (a, b, c) => new THREE.BoxGeometry(a, b, c), rot = -A;
  const eje = [-37.4 / 43.1, -21.4 / 43.1];
  for (const [x, z] of [[-20.2, -24.6], [-12.2, -38]]) {
    ad(B(5.2, 19, 5.2), pi, x, y + 9.5, z, rot); ad(B(5.8, .6, 5.8), cl, x, y + 19, z, rot); ad(B(4.7, 6, 4.7), pi, x, y + 22, z, rot); ad(B(5.4, .5, 5.4), cl, x, y + 25.2, z, rot);
    for (let k = 0; k < 4; k++) { const a = -rot + k * Math.PI / 2; ad(B(1.4, 3.4, .2), os, x + Math.cos(a) * 2.32, y + 22, z + Math.sin(a) * 2.32, -a + Math.PI / 2); }
    ad(new THREE.CylinderGeometry(1.7, 2, 2, 8), pi, x, y + 26.4, z); const c = ad(new THREE.SphereGeometry(1.75, 12, 8, 0, 7, 0, Math.PI / 2), az, x, y + 27.4, z); c.scale.y = 1.2; ad(B(.12, 1.8, .12), os, x, y + 30.2, z); ad(B(.8, .12, .12), os, x, y + 30.4, z, rot);
  }
  const fx = -15.6, fz = -31.1; // puerta y frontón
  ad(B(.5, 14, 8), cl, fx - .2, y + 7, fz, rot); ad(B(.3, 4.6, 2.8), os, fx + .25, y + 2.3, fz + .15, rot); ad(new THREE.CylinderGeometry(1.1, 1.1, .3, 20), os, fx + .1, y + 10, fz, rot).rotation.set(0, rot, Math.PI / 2, 'YXZ');
  const tr = new THREE.Shape(); tr.moveTo(-5, 0); tr.lineTo(5, 0); tr.lineTo(0, 3); const fr = ad(new THREE.ExtrudeGeometry(tr, { depth: .5, bevelEnabled: false }), cl, fx - .2, y + 14, fz, rot + Math.PI / 2);
  const dx = fx + eje[0] * 27, dz = fz + eje[1] * 27; // cimborrio
  ad(B(14, 5, 14), pi, dx, y + 14.5, dz, rot); ad(new THREE.CylinderGeometry(6.3, 6.5, 4.5, 8), pi, dx, y + 19, dz); ad(new THREE.CylinderGeometry(6.8, 6.8, .5, 24), cl, dx, y + 21.4, dz); const cu = ad(new THREE.SphereGeometry(6.3, 28, 14, 0, 7, 0, Math.PI / 2), az, dx, y + 21.5, dz); cu.scale.y = 1.08;
  ad(new THREE.CylinderGeometry(1.1, 1.2, 2.4, 8), cl, dx, y + 29.2, dz); ad(new THREE.SphereGeometry(1.2, 10, 6, 0, 7, 0, Math.PI / 2), az, dx, y + 30.4, dz); ad(B(.14, 2, .14), os, dx, y + 32.4, dz);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; ad(B(1.2, 2.4, .2), os, dx + Math.cos(a) * 5.98, y + 19.2, dz + Math.sin(a) * 5.98, -a + Math.PI / 2); }
  esc.add(G);
}
async function hazEdificios(esc, mat, prog) {
  const tr = new Map();
  M.edif.forEach((b, i) => { const k = Math.floor(b[5] / 240) + ',' + Math.floor(b[6] / 240); (tr.get(k) || tr.set(k, []).get(k)).push(i); });
  const tie = new Map(); D.places.forEach(p => { const b = M.edif[p[7]], k = Math.floor(b[5] / 240) + ',' + Math.floor(b[6] / 240); (tie.get(k) || tie.set(k, []).get(k)).push(p); });
  const mu = new Map(); D.walls.forEach(w => { const k = Math.floor(w[1][0] / 2400) + ',' + Math.floor(w[1][1] / 2400); (mu.get(k) || mu.set(k, []).get(k)).push(w); }); for (const k of mu.keys()) if (!tr.has(k)) tr.set(k, []);
  let c = 0; const VE = lin('#4d6330'), MU = ['#cdbfa6', '#d9d0bd', '#b9a88d'].map(lin), HI = [.12, .13, .12];
  for (const [k, l] of tr) {
    const g = new Geo(); for (const i of l) edificio(g, M.edif[i], i);
    for (const [N, , x, z, nx, nz, w] of tie.get(k) || []) { // escaparate bajo el rótulo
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
    if (g.v) esc.add(g.malla(mat));
    if (++c % 6 === 0) { prog(c / tr.size); await new Promise(r => setTimeout(r)); }
  }
  iglesia(esc);
}

// ---------- rótulos reales de comercios, señales
function hazRotulos(esc) {
  const FO = ['#1d3b6f', '#8c1f1f', '#f2efe6', '#1f1f1f', '#1f5a3c', '#e8b93a', '#f2efe6', '#7a2f5c'], por = 128;
  for (let h = 0; h * por < D.places.length; h++) {
    const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d'), P = [], U = [], N = [], I = [];
    D.places.slice(h * por, (h + 1) * por).forEach((p, i) => {
      const [t, cat, px, pz, nx, nz, w] = p, u = (i % 4) * 512, v = (i >> 2) * 64, far = /pharmacy/.test(cat), f = far ? '#1c7a3e' : FO[(hash(px, pz) * 8) | 0];
      x.fillStyle = f; x.fillRect(u, v, 512, 64); x.fillStyle = f === '#f2efe6' || f === '#e8b93a' ? '#1b1b1b' : '#fff'; let s = 40; do x.font = `700 ${s}px "Barlow Condensed",Arial,sans-serif`; while (x.measureText(t).width > 480 && --s > 14); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, u + 256, v + 34);
      const y = M.alt(px, pz) + 2.9, a = w / 2, dx = nz, dz = -nx, o = .14, h2 = w / 16, n = P.length / 3, Q = (s, yy) => P.push(px + dx * s + nx * o, yy, pz + dz * s + nz * o);
      Q(-a, y); Q(a, y); Q(a, y + h2 * 2); Q(-a, y + h2 * 2); const e = 1 / 2048; U.push((u + 1) * e, 1 - (v + 63) * e, (u + 511) * e, 1 - (v + 63) * e, (u + 511) * e, 1 - (v + 1) * e, (u + 1) * e, 1 - (v + 1) * e); for (let k = 0; k < 4; k++) N.push(nx, 0, nz); I.push(n, n + 1, n + 2, n, n + 2, n + 3);
    });
    const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setIndex(I);
    const m = new THREE.MeshLambertMaterial({ map: T, emissiveMap: T, emissive: '#fff', emissiveIntensity: 0, side: THREE.DoubleSide }); (M.luces = M.luces || []).push(m); esc.add(new THREE.Mesh(g, m));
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
  const mat = M.mat = matCasa(); hazCintas(esc, mat); hazMarcas(esc); hazTren(esc, mat); prog(.3); await new Promise(r => setTimeout(r));
  await hazEdificios(esc, mat, t => prog(.3 + t * .6)); hazRotulos(esc); prog(.95);
};
M.Geo = Geo; M.lin = lin;
return M;
})();
