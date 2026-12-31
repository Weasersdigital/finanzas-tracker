// Materiales fotográficos (Poly Haven, CC0) y fachadas con huecos con profundidad real.
import * as THREE from 'three';
export const MAT = { uni: { noche: { value: 0 }, mojado: { value: 0 }, lluvia: { value: 0 }, reloj: { value: 0 }, tec: { value: new THREE.Vector4(1, 1, 1, 1) }, sol: { value: new THREE.Vector3(0, 1, 0) }, farolas: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, -999, 0, 0)) }, og: { value: null }, ot: { value: null }, ol: { value: null }, tx: { value: null }, rl: { value: null }, me: { value: Array.from({ length: 24 }, () => new THREE.Vector3(1, 1, 1)) } } };
const U = MAT.uni;
const pinta = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(u)); i.src = u; });
MAT.cargar = async (ren, S) => {
  await Promise.all([['og', 'orto'], ['ot', 'orto_pueblo'], ['ol', 'orto_lejos']].map(async ([k, f]) => { let i = await pinta(f + '.webp'); const m = S < 512 ? 2048 : Math.min(4096, ren.capabilities.maxTextureSize); if (i.width > m) { const c = document.createElement('canvas'); c.width = c.height = m; c.getContext('2d').drawImage(i, 0, 0, m, m); i = c; } const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy()); t.needsUpdate = true; U[k].value = t; }));
  const im = await Promise.all(['materiales.jpg', 'relieve.jpg'].map(pinta)), c = document.createElement('canvas'); c.width = 6 * S; c.height = 4 * S; const x = c.getContext('2d', { willReadFrequently: true });
  im.forEach((I, k) => {
    x.drawImage(I, 0, 0, c.width, c.height); const d = new Uint8Array(S * S * 4 * 24);
    for (let l = 0; l < 24; l++) {
      const q = x.getImageData(l % 6 * S, (l / 6 | 0) * S, S, S).data; d.set(q, l * S * S * 4);
      if (!k) { const m = [0, 0, 0]; let n = 0; for (let i = 0; i < q.length; i += 28) { for (let j = 0; j < 3; j++) m[j] += Math.pow(q[i + j] / 255, 2.2); n++; } U.me.value[l].set(m[0] / n, m[1] / n, m[2] / n); }
    }
    const t = new THREE.DataArrayTexture(d, S, S, 24); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy()); if (!k) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; (k ? U.rl : U.tx).value = t;
  });
};
const COMUN = `
precision highp sampler2DArray;uniform sampler2DArray uTx,uRl;uniform sampler2D uOg,uOt,uOl;uniform vec3 uMe[24];uniform vec4 uFa[14];uniform float uN,uMo,uLl,uTi;uniform vec4 uG;uniform vec3 uSol;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(.5,mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y),uG.x);}
// ondas de las gotas en los charcos
vec2 gota(vec2 p){vec2 c=floor(p),f=fract(p)-.5;float h=h21(c),t=uTi*1.3+h*7.,k=fract(t);f-=(vec2(h21(c+floor(t)),h21(c+floor(t)+3.7))-.5)*.5;float d=length(f)+1e-4,x=d-k*.42;return f/d*sin(x*52.)*smoothstep(.09,.0,abs(x))*(1.-k);}
float Rf=0.;
vec3 C=vec3(.5),E=vec3(0.),Nt=vec3(0,0,1);float Ro=.9,Su=1.,Vi=0.,Oc=1.;vec2 Dx,Dy;
// ortofoto PNOA: color real de cada metro del término
vec3 orto(vec2 w){vec2 t=(w-vec2(-650.,-620.))/1500.,g=(w-vec2(-1800.,-2000.))/vec2(3600.,4000.),l=(w+12000.)/24000.;vec2 a=dFdx(w),b=dFdy(w);vec3 c;
if(t.x>0.&&t.y>0.&&t.x<1.&&t.y<1.)c=textureGrad(uOt,t,a/1500.,b/1500.).rgb;else if(g.x>0.&&g.y>0.&&g.x<1.&&g.y<1.)c=textureGrad(uOg,g,a/vec2(3600.,4000.),b/vec2(3600.,4000.)).rgb;else c=textureGrad(uOl,l,a/24000.,b/24000.).rgb;
float y=dot(c,vec3(.3,.6,.1));return max(vec3(.004),mix(vec3(y),c,1.15))*.72;}
vec3 rel(vec4 r,float k){k*=uG.y;vec2 n=(r.xy*2.-1.)*k;return vec3(n,sqrt(max(.05,1.-dot(n,n))));}
// albedo = tono pedido × detalle de la foto; 'k' dosifica el detalle
void capa(float L,vec2 u,float s,vec3 tono,float k,float kr){vec3 q=vec3(u.x/s,-u.y/s,L);vec2 a=Dx/s*vec2(1,-1),b=Dy/s*vec2(1,-1);vec3 t=textureGrad(uTx,q,a,b).rgb/uMe[int(L)];t=mix(vec3(dot(t,vec3(.3333))),t,.55);vec4 r=textureGrad(uRl,q,a,b);C=tono*mix(vec3(1.),t,k);Nt=rel(r,kr);Ro=clamp(r.z,.05,1.);}
vec3 farolas(vec3 w,vec3 n){vec3 s=vec3(0.);for(int i=0;i<14;i++){vec4 f=uFa[i];if(f.w<=0.)continue;vec3 l=f.xyz-w;float d2=dot(l,l);if(d2>900.)continue;l*=inversesqrt(d2);float c=max(l.y,0.);s+=vec3(1.,.62,.28)*f.w*max(dot(n,l),0.)*smoothstep(.0,.55,c)/(d2+2.)*smoothstep(900.,300.,d2);}return s*48.*uN;}
`;
function conecta(s) { s.uniforms.uTx = U.tx; s.uniforms.uOg = U.og; s.uniforms.uOt = U.ot; s.uniforms.uOl = U.ol; s.uniforms.uRl = U.rl; s.uniforms.uMe = U.me; s.uniforms.uFa = U.farolas; s.uniforms.uN = U.noche; s.uniforms.uMo = U.mojado; s.uniforms.uLl = U.lluvia; s.uniforms.uTi = U.reloj; s.uniforms.uG = U.tec; s.uniforms.uSol = U.sol; }
const LUZ = `#include <aomap_fragment>
reflectedLight.directDiffuse*=Su;reflectedLight.directSpecular*=Su;reflectedLight.indirectDiffuse*=Oc;
if(Vi>.01){vec3 rw=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);reflectedLight.indirectSpecular*=mix(1.,mix(.16,1.,smoothstep(.02,.42,rw.y)),Vi);}else reflectedLight.indirectSpecular*=Oc*.8;
if(uN>.2){vec3 nw=inverseTransformDirection(normal,viewMatrix);reflectedLight.directDiffuse+=diffuseColor.rgb*farolas(vW,nw)*Oc;}`;

// nombre: [tono, capa, metros por baldosa, detalle, relieve]
const SU = { asphalt: ['#6a6a69', 0, 3.2, 1.1, .45], dirt: ['#a78d69', 6, 3.6, 1, 1], paving: ['#a7937d', 3, 3.4, 1, 1], sidewalk: ['#a39c90', 2, 3.3, .75, 1], ballast: ['#7f776d', 5, 1.6, 1.3, 1.4], water: ['#33504f', 4, 9, 0, 0], pool: ['#3fa3bd', 4, 9, 0, 0], pitch: ['#4a5c38', 8, 3, .6, .5], grass: ['#585c3a', 8, 2.6, .9, 1], park: ['#5d6039', 8, 2.8, .9, 1], orchard: ['#8a6a48', 7, 3.4, 1, 1.2], farm: ['#94794f', 7, 4.2, 1, 1.2], scrub: ['#6d6743', 8, 3.1, 1, 1], town: ['#a59a88', 4, 4, 1.2, 1], dry: ['#7d7150', 8, 3.4, 1, 1], sand: ['#cdb98f', 6, 2.6, .8, 1], fuel: ['#777672', 4, 4, 1.2, 1] };
export function matSuelo(kinds, doble) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, side: doble ? THREE.DoubleSide : THREE.FrontSide }), n = kinds.length + 1, K = [...kinds.map(k => SU[k] || SU.town), ['#b4afa4', 12, 2.2, .9, .8]]; // el último es el bordillo
  m.onBeforeCompile = s => {
    conecta(s); s.uniforms.uK = { value: K.map(k => new THREE.Color(k[0])) }; s.uniforms.uQ = { value: K.map(k => new THREE.Vector4(k[1], k[2], k[3], k[4])) };
    const id = k => kinds.indexOf(k);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK;flat varying int vK;varying vec3 vW;varying vec3 vNo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=int(aK+.5);vW=position;vNo=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying int vK;varying vec3 vW;varying vec3 vNo;uniform vec3 uK[${n}];uniform vec4 uQ[${n}];${COMUN}`)
      .replace('#include <color_fragment>', `vec2 p=vW.xz;Dx=dFdx(p);Dy=dFdy(p);float d=length(vViewPosition),F=length(fwidth(p));vec4 q=uQ[vK];vec3 to=uK[vK],ph=orto(p);float real=(vK==${id('asphalt')}||vK==${id('sidewalk')}||vK==${id('water')}||vK==${id('pool')}||vK==${n - 1})?0.:(vK==${id('town')}||vK==${id('paving')}||vK==${id('fuel')})?.55:.92;if(real>0.){vec2 z=vec2(ns(p*.9),ns(p*.9+40.))-.5;ph=mix(ph,orto(p+z*1.2),.5);ph*=.74;to=mix(to,ph,real);if(real>.9){float ve=smoothstep(-.005,.02,ph.g-max(ph.r,ph.b))+ns(p*.7)*.5-.25;q=ve>.5?vec4(8.,2.6,.8,1.):vec4(ns(p*.31)>.55?7.:6.,3.4,.95,1.1);}}
float n=ns(p*.11)*.6+ns(p*.47)*.4;bool urb=vK==${id('asphalt')}||vK==${id('sidewalk')}||vK==${id('town')}||vK==${id('paving')}||vK==${n - 1};
capa(q.x,p,q.y,to,q.z,q.w);
if(!urb||vK==${id('asphalt')}){vec3 c0=C,n0=Nt;vec2 g=mat2(.8,.6,-.6,.8)*p;vec2 ax=Dx,ay=Dy;Dx=mat2(.8,.6,-.6,.8)*Dx;Dy=mat2(.8,.6,-.6,.8)*Dy;capa(q.x,g+37.,q.y*1.73,to,q.z,q.w);float w=smoothstep(.35,.65,ns(p*.23+11.));C=mix(c0,C,w);Nt=normalize(mix(n0,Nt,w));Dx=ax;Dy=ay;}
if(vK==${id('asphalt')}){ // baches parcheados, desgaste y tapas de registro
 float pa=smoothstep(.70,.72,ns(p*.085+7.)),v=ns(p*.02+3.);C*=(.82+.28*n)*mix(1.,.78,pa)*mix(1.12,.9,v);Ro=mix(.86,.74,pa)-.1*ns(p*1.3);
 float gr=abs(ns(p*.55+4.)-.5)+abs(ns(p*2.7)-.5)*.35;C*=1.-.45*smoothstep(.022,.0,gr)*smoothstep(.06,.0,F)*smoothstep(.45,.6,v);
 C*=1.-.22*smoothstep(.62,.8,ns(p*.8+90.))*smoothstep(.55,.8,ns(p*6.));
 vec2 ce=floor(p/19.),ps=(vec2(h21(ce),h21(ce+9.1))*.7+.15)*19.;float rr=length(p-ce*19.-ps);if(h21(ce+3.3)<.55){float t=smoothstep(.34+F,.34,rr);vec2 z=p*22.;float re=step(.5,fract(z.x))*step(.5,fract(z.y));C=mix(C,vec3(.085,.08,.075)*(1.+.7*re*smoothstep(.04,.0,F)),t);Ro=mix(Ro,.45,t);C*=1.-.4*smoothstep(.05,.0,abs(rr-.36));}
}else if(vK==${id('sidewalk')}||vK==${id('paving')}){C*=.84+.3*n;C*=1.-.2*smoothstep(.6,.8,ns(p*1.1+20.));}
else if(vK==${id('water')}||vK==${id('pool')}){float t=ns(p*2.1)*.6+ns(p*5.3)*.4;Nt=normalize(vec3((ns(p*3.1)-.5)*.16,(ns(p*3.7+9.)-.5)*.16,1.));Ro=.06;C*=.8+.4*t;Vi=1.;}
else if(vK==${id('pitch')}){C*=.9+.12*step(.5,fract(p.x/9.));}
else if(real>.5){C*=.9+.2*n;float ve=smoothstep(.0,.03,ph.g-max(ph.r,ph.b));Nt=normalize(mix(Nt,vec3(0.,0.,1.),ve*.3));}
else if(vK==${id('orchard')}){C*=.8+.4*n;C=mix(C,vec3(.16,.21,.06)*(.7+.6*n),smoothstep(.55,.75,ns(p*.33+8.))*.55);vec2 g=mat2(.94,.34,-.34,.94)*p/4.6;float r=length(fract(g)-.5),le=smoothstep(110.,190.,d);C=mix(C,vec3(.05,.085,.022)*(.8+.6*n),max(smoothstep(.45,.3,r)*le,le*.55));}
else if(vK==${id('farm')}){float a=dot(p,vec2(.94,.34))*4.5,w=length(fwidth(vec2(a)));float r=sin(a);C*=(.75+.4*n)*(1.+.2*r*clamp(1.-w*.5,0.,1.));Nt=normalize(Nt+vec3(cos(a)*.35*clamp(1.-w*.5,0.,1.),0.,0.));C=mix(C,C*vec3(.55,.72,.5),smoothstep(.45,.6,ns(p*.008+3.)));}
else if(vK!=${n - 1}){C*=.72+.5*n;C=mix(C,C*vec3(.68,.8,.55),smoothstep(.4,.65,ns(p*.013))*.8);}
if(vK==${id('asphalt')}){float le=smoothstep(60.,220.,d)*.6;C=mix(C,ph,le);}Oc=urb?.72:.95;
if(Vi>.5)Rf=.7;
if(uMo>.001&&vNo.y>.5){ // suelo mojado: más oscuro, más liso y con charcos en las zonas hundidas
 float po=urb?1.:.45,ch=urb?smoothstep(.53,.64,ns(p*.19+5.)*.62+ns(p*.83)*.3+ns(p*3.1)*.08):0.;ch*=smoothstep(.15,.8,uMo);C*=mix(1.,.5,uMo*po);C=mix(C,C*.62,ch);Ro=mix(Ro,mix(Ro*.5,.04,ch),uMo*po);Nt=normalize(mix(Nt,vec3(0.,0.,1.),max(ch*.96,.45*uMo*po)));
 if(ch>.2&&uLl>.01&&d<26.)Nt=normalize(Nt+vec3(gota(p*2.6)+gota(p*3.7+9.),0.)*.22*ch*uLl*smoothstep(26.,8.,d));Rf=max(Rf,uMo*po*(.3+.7*ch));}
diffuseColor.rgb=C;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.75,Ro,uG.z);')
      .replace('#include <normal_fragment_maps>', 'if(vNo.y>.5){vec3 w=normalize(vec3(vNo.x,vNo.y,vNo.z)+vec3(Nt.x,0.,-Nt.y)*clamp(1.4-F*3.,.15,1.));normal=normalize((viewMatrix*vec4(w,0.)).xyz);}')
      .replace('#include <aomap_fragment>', LUZ).replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=1.+Rf;'); // alfa: cuánto refleja
  };
  return m;
}
export function matCasa(msaa) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, alphaToCoverage: msaa });
  m.onBeforeCompile = s => {
    conecta(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aU;attribute vec4 aT;attribute vec3 aC;varying vec2 vU;flat varying vec4 vT;varying vec3 vC;varying vec3 vW;varying vec3 vNo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=aU;vT=aT;vC=aC;vW=position;vNo=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vU;flat varying vec4 vT;varying vec3 vC;varying vec3 vW;varying vec3 vNo;${COMUN}
float F,Al=1.;vec3 Vt,St,Tv,Bv,Nv;
float caja(vec2 p,vec2 c,vec2 h){vec2 q=h-abs(p-c);return clamp(min(q.x,q.y)/F+.5,0.,1.);}
vec3 madera(float h){return h<.3?vec3(.10,.045,.02):h<.55?vec3(.21,.11,.055):h<.7?vec3(.025,.07,.045):vec3(.24,.23,.22);}
bool sola(vec2 g,vec2 ce,vec2 h,float d){if(St.z<.02)return true;vec2 q=abs(g+St.xy/St.z*d-ce)-h;return q.x<0.&&q.y<0.;}
struct S{vec3 C,E,Nt;float Ro,Su,Vi,Oc;};
S lee(){return S(C,E,Nt,Ro,Su,Vi,Oc);}
void mezcla(S a,float k){C=mix(a.C,C,k);E=mix(a.E,E,k);Nt=normalize(mix(a.Nt,Nt,k));Ro=mix(a.Ro,Ro,k);Su=mix(a.Su,Su,k);Vi=mix(a.Vi,Vi,k);Oc=mix(a.Oc,Oc,k);}
// recorre el rayo hasta el fondo del hueco; devuelve false si da en la jamba o el dintel
bool fondo(vec2 p,vec2 ce,vec2 h,float d,vec3 jamba,out vec2 g){vec2 o=-Vt.xy/max(Vt.z,.07)*d;g=p+o;vec2 k=abs(g-ce)-h;
 if(k.x<0.&&k.y<0.){Su=sola(g,ce,h,d)?1.:0.;Oc*=.8;return true;}
 vec2 t2=(sign(o)*h-(p-ce))/(o+sign(o)*1e-5+1e-6);float t=clamp(min(abs(t2.x),abs(t2.y)),0.,1.);bool lx=abs(t2.x)<abs(t2.y);Nt=lx?vec3(-sign(o.x),0.,.02):vec3(0.,-sign(o.y),.02);C=jamba;Ro=.9;Vi=0.;Oc*=mix(.85,.5,t);Su=sola(p+o*t,ce,h,d*t)?1.:0.;return false;}
void cristal(vec2 g,vec2 ce,vec2 h,float r,float corti){Vi=1.;Ro=.04;Nt=vec3((ns(g*1.3+r*50.)-.5)*.025,(ns(g*1.1+r*70.)-.5)*.025,1.);Nt=normalize(Nt);
 vec2 v=-Vt.xy/max(Vt.z,.12),a=g+v*.14-ce,b=g+v*1.6-ce;float vis=step(abs(a.x),h.x)*step(abs(a.y),h.y);
 float ab=mix(.15,1.,fract(r*31.));float tela=step(abs(h.x*ab*.95),abs(a.x))*step(r*1.,corti);vec3 cu=mix(vec3(.62,.6,.55),vec3(.5,.4,.28),step(.7,fract(r*13.)))*(.55+.3*cos(a.x*55.+sin(a.x*9.)*2.)*clamp(1.-F*9.,0.,1.));
 vec3 in_=vec3(.022,.02,.018)*(1.+1.5*smoothstep(.5,-1.,b.y/h.y))+vec3(.05,.045,.035)*step(.72,fract(b.x*1.3+r*9.))*step(b.y,-.1);
 C=mix(in_,cu*.6,tela*vis);float lu=uN*step(.6,fract(r*17.3));E+=mix(vec3(1.,.66,.32)*(.9+.5*b.y/h.y),cu*vec3(1.7,1.15,.65)*1.6,tela*vis)*lu*.34;Su*=.5;}
void ventana(vec2 p,vec2 ce,vec2 h,float ps,float r,float marco,float d){
 if(marco>.0){S z=lee();C=mix(C,vec3(.74,.71,.65),.62);Nt=vec3(0,0,1);mezcla(z,caja(p,ce+vec2(0,.02),h+marco));}
 vec2 al=p-vec2(ce.x,ce.y-h.y-.045);float s=caja(al,vec2(0),vec2(h.x+.1,.05));C=mix(C,vec3(.62,.59,.54),s);Nt=normalize(mix(Nt,vec3(0.,.55,.8),s*step(-.01,al.y)));float ba=caja(al,vec2(0,-.11),vec2(h.x+.1,.06));C*=1.-.3*ba;C*=1.-.16*smoothstep(-1.1,-.1,al.y)*step(al.y,0.)*step(abs(al.x),h.x+.1)*ns(vec2(al.x*9.+r*70.,p.y*.7));
 float a=caja(p,ce,h);if(a<=0.)return;S z=lee();vec2 g;
 if(fondo(p,ce,h,d,mix(vC,vec3(.7,.68,.62),.5)*.85,g)){vec2 q=h-abs(g-ce);float mk=max(1.-smoothstep(.05,.05+F,min(q.x,q.y)),1.-smoothstep(.028,.028+F,abs(g.x-ce.x)));float top=ce.y+h.y-2.*h.y*ps;
  vec3 mo=r<.45?vec3(.68,.67,.64):r<.75?vec3(.13,.07,.035):vec3(.3,.3,.3);
  if(g.y>top){vec3 pe=r<.45?vec3(.66,.65,.6):r<.75?vec3(.42,.36,.25):vec3(.17,.1,.055);float k=clamp(1.3-F*32.,0.,1.),f=fract(g.y/.048);C=pe*(1.-.3*smoothstep(.82,.98,f)*k);Nt=normalize(vec3(0.,(.5-f)*.9*k,1.));Ro=.55;}
  else{cristal(g,ce,h,r,.75);S c=lee();C=mo;E=vec3(0.);Nt=vec3(0,0,1);Ro=.4;Vi=0.;mezcla(c,mk);}
  C*=mix(.7,1.,smoothstep(0.,.1,h.y-abs(g.y-ce.y)+step(g.y,ce.y)));}
 mezcla(z,a);}
void puerta(vec2 p,vec2 ce,vec2 h,float r,float tipo){float a=caja(p,ce,h);{S z=lee();C=mix(C,vec3(.62,.58,.52),.75);mezcla(z,caja(p,ce,h+vec2(.13,.13)));}if(a<=0.)return;S z=lee();vec2 g;
 if(fondo(p,ce,h,tipo<.5?.22:.16,vec3(.6,.57,.5),g)){vec2 q=g-ce;
  if(tipo<.5){vec3 m=madera(r)*1.5;capa(16.,g.yx*vec2(1.,1.),1.3,m,.8,.8);float t=caja(q,vec2(0.,-h.y*.1),vec2(h.x*.68,h.y*.32))-caja(q,vec2(0.,-h.y*.1),vec2(h.x*.55,h.y*.27));C*=1.-.45*t;C*=1.-.7*caja(q,vec2(0),vec2(.008,h.y));Ro=.5;vec2 v=vec2(0.,h.y-.3);float vv=caja(q,v,vec2(h.x-.1,.2));if(vv>.5)cristal(g,ce+v,vec2(h.x-.1,.2),r,.2);else C=mix(C,vec3(.5,.38,.14),smoothstep(.045,.03,length(q-vec2(.12,-.15))));}
  else{vec3 m=r<.35?vec3(.52,.51,.48):r<.6?vec3(.17,.09,.045):r<.8?vec3(.08,.13,.1):vec3(.36,.37,.38);if(r<.6&&r>=.35)capa(16.,g.yx,1.6,m,.8,.8);else capa(17.,g,1.5,m,1.,1.);C*=1.-.5*caja(q,vec2(0),vec2(.01,h.y))*step(1.8,h.x*2.)*step(.35,r)*step(r,.6);Ro=.5;}
 }mezcla(z,a);}`)
      .replace('#include <color_fragment>', `
int ty=int(vT.x+.5);float sd=vT.y,ln=vT.w;vec2 p=vU;Dx=dFdx(p);Dy=dFdy(p);F=max(length(Dx),length(Dy))*.75+.002;
Nv=normalize((viewMatrix*vec4(vNo,0.)).xyz)*(gl_FrontFacing?1.:-1.);bool ver=abs(vNo.y)<.5;
if(ver){Bv=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);Tv=normalize(cross(Bv,Nv));}else{vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);float de=Dx.x*Dy.y-Dx.y*Dy.x;Tv=(a*Dy.y-b*Dx.y)*sign(de);Bv=(b*Dx.x-a*Dy.x)*sign(de);Tv=length(Tv)>1e-9?normalize(Tv):vec3(1,0,0);Bv=length(Bv)>1e-9?normalize(Bv):vec3(0,0,1);}
{vec3 v=normalize(vViewPosition),l=(viewMatrix*vec4(uSol,0.)).xyz;Vt=vec3(dot(v,Tv),dot(v,Bv),dot(v,Nv));St=vec3(dot(l,Tv),dot(l,Bv),dot(l,Nv));}
float g=ns(vW.xz*.6+vW.y*.37),g2=ns(vec2(p.x*1.7,p.y*.45)+sd*50.);
int b=ty>=30&&ty<40?ty-30:ty;bool tras=ty>=30&&ty<40;C=vC;Oc=mix(.52,1.,smoothstep(-1.,11.,p.y));
if(b==0||b==1||b==6){
 bool lad=b==1&&fract(sd*41.)<.62;vec2 pt=p+floor(sd*37.);
 if(lad)capa(11.,pt,1.35,mix(vC,vec3(.42,.2,.12),.45),.62,.9);else capa(fract(sd*29.)<.6?9.:20.,pt,2.6,vC,1.2,1.);
 float vi=smoothstep(.5,.95,ns(p*vec2(.35,.22)+sd*80.))*fract(sd*17.);C*=(.9+.16*g2)*(1.-.22*vi);
 float gh=b==0?3.4:3.8,fh=b==6?3.6:3.,alt_=gh+fh*(vT.z-1.);C*=1.-.3*smoothstep(1.4,0.,alt_+.9-p.y)*ns(vec2(p.x*5.+sd*90.,p.y*.35));
 float an=b==1?3.1:b==6?2.9:3.3;float nb=max(1.,floor(ln/an)),bw=ln/nb,bi=clamp(floor(p.x/bw),0.,nb-1.);float bx=p.x-(bi+.5)*bw;
 float fi=p.y<gh?0.:1.+floor((p.y-gh)/fh),fy=fi<.5?p.y:p.y-gh-(fi-1.)*fh;vec2 q=vec2(bx,fy);
 float r=h21(vec2(bi*3.7+sd*91.,fi*7.3+sd*37.)),rb=h21(vec2(sd*77.,bi+1.3));
 bool cabe=bw>1.7;if(p.y>alt_-.02&&vT.z<98.)cabe=false;
 if(!tras){
  if(b==0){float zo=.75+.5*fract(sd*13.);float zk=smoothstep(zo+F,zo-F,p.y);if(fract(sd*5.)<.8&&zk>0.){S z=lee();float t=fract(sd*7.);if(t<.35)capa(18.,p,2.2,vec3(.40,.35,.28),.9,1.);else if(t<.65)capa(19.,p,1.7,vec3(.23,.225,.22),1.,.8);else capa(14.,p,1.9,vec3(.33,.17,.11),1.,1.);mezcla(z,zk);C*=1.-.35*smoothstep(.04,.0,abs(p.y-zo+.02));}}
  if(b!=1){float co=p.y-gh+.06;S z=lee();C=min(C*1.12,vec3(.8));Nt=vec3(0.,co>0.?.5:-.5,.85);mezcla(z,smoothstep(.09+F,.09,abs(co))*step(.4,fract(sd*11.)));C*=1.-.25*smoothstep(-.32,-.1,co)*step(co,-.09)*step(.4,fract(sd*11.));}
  if(fi<.5&&cabe){
   if(b==0){bool gar=nb>1.5?bi==floor(sd*nb*.999):sd<.3;
    if(gar&&bw>2.7)puerta(q,vec2(0,1.24),vec2(1.3,1.32),rb,1.);
    else if(nb<1.5||bi==mod(floor(sd*nb*.999)+1.,nb))puerta(q,vec2(0,1.2),vec2(.56,1.3),fract(rb*3.),0.);
    else{ventana(q,vec2(0,1.65),vec2(.56,.68),r*.75,r,.1,.2);float w=clamp(1.-F*14.,0.,1.),re=smoothstep(.013+F,.013,abs(fract(p.x/.125)-.5)*.125)+smoothstep(.014+F,.014,abs(abs(q.y-1.65)-.45));float k=caja(q,vec2(0,1.65),vec2(.6,.74))*mix(.22,min(re,1.),w);C=mix(C,vec3(.018),k);Vi*=1.-k;Ro=mix(Ro,.5,k);E*=1.-k;}
   }else if(b==1){
    if(r<.22){puerta(q,vec2(0,1.3),vec2(.75,1.35),.8,0.);}
    else if(r<.55)puerta(q,vec2(0,1.52),vec2(bw*.5-.25,1.58),.1,1.);
    else ventana(q,vec2(0,1.72),vec2(bw*.5-.3,1.42),0.,r,.05,.22);
   }else ventana(q,vec2(0,1.9),vec2(.95,1.),r*.3,r,.1,.2);
  }else if(cabe){
   if(b==6)ventana(q,vec2(0,1.8),vec2(.9,.95),r*.35,r,.1,.2);
   else if(fract(sd*3.)<.66||b==1)ventana(q,vec2(0,1.2),vec2(b==1?.85:.55,1.17),r<.25?.0:r*.85,r,b==1?.0:.12,.22);
   else ventana(q,vec2(0,1.5),vec2(.55,.65),r*.8,r,.1,.2);
  }
 }else{C*=.95;if(cabe&&r<.62)ventana(q,vec2(0,1.6),vec2(.45,.55),r,r,.0,.14);}
 float hu=smoothstep(1.1,0.,p.y+g*.6);C*=1.-.3*hu;
}else if(b==2){float t=fract(sd*19.);if(t<.6)capa(15.,p,2.6,vC,1.,1.2);else capa(12.,p,3.2,vC*.95,.7,1.);C*=.92+.12*g2;
 float nb=max(1.,floor(ln/9.)),bw=ln/nb;float bi=floor(p.x/bw),r=h21(vec2(bi+sd*31.,sd*17.));vec2 q=vec2(p.x-(bi+.5)*bw,p.y);
 if(p.y<1.1){capa(12.,p,2.6,vec3(.4,.39,.37),1.,1.);}
 if(!tras&&bw>6.){if(r<.6)puerta(q,vec2(0,2.2),vec2(2.1,2.3),r<.3?.05:.9,1.);else ventana(q,vec2(0,2.),vec2(2.4,.8),0.,.9,.0,.12);}
 if(ln>4.){float bn=floor(p.x/1.5);ventana(vec2(p.x-(bn+.5)*1.5,p.y),vec2(0,5.2),vec2(.68,.4),0.,.9,.0,.08);}
}else if(b==3){C=mix(vec3(.72,.76,.74),vec3(.4),step(.95,fract(p.x/2.5)));Ro=.25;}
else if(b==5||b==10){capa(18.,p,3.,vC,.8,1.2);C*=.88+.2*g2;if(p.y<1.4)C*=.75;}
else if(b==7){vec2 q=vec2(p.x-ln*.5,p.y);float mk=max(max(step(ln*.5-.1,abs(q.x)),step(abs(abs(q.x)-ln*.17),.035)),max(step(2.42,p.y),step(p.y,.32)));
 if(mk<.5){vec2 v=-Vt.xy/max(Vt.z,.12),a=q+v*.5;Vi=1.;Ro=.04;vec2 z=vec2(a.x+sd*9.,a.y),ba=vec2(mix(.13,.4,fract(sd*8.)),.44),ce=floor(z/ba),f=fract(z/ba);float o=h21(ce+sd*40.),o2=h21(ce*1.7+3.);vec3 co=mix(vec3(.5,.46,.4),mix(vec3(.42,.16,.09),vec3(.1,.2,.3),step(.5,o2)),step(.6,fract(o*7.)));float ob=step(.12,f.x)*step(f.x,.88)*step(f.y,.35+.5*o)*step(.25,o);vec3 pr=mix(vec3(.13,.115,.095),co*(.6+.5*f.y),ob);pr=mix(pr,vec3(.2,.17,.13),step(.93,f.y));pr*=step(a.y,2.1)*.8+.2;C=pr*.55;E+=(pr*1.3+vec3(.1,.08,.05))*mix(.12,1.3,uN)*vec3(1.,.88,.68)*step(.25,sd);Su=.4;}
 else{C=vC;Ro=.4;}
}else if(b==8){float w=clamp(1.-F*13.,0.,1.),x=abs(fract(p.x/.12)-.5)*.12,ba=smoothstep(.009+F*.6,.009,x),ho=max(step(ln-.045,p.y),step(abs(p.y-.07),.018));Al=max(mix(.2,ba,w),ho);C=vC;Ro=.45;
}else if(b==9||b==11||b==12){float hi=p.y/.85;capa(6.,p,2.4,vC,.7,1.);{S z=lee();capa(18.,p,3.4,vC*.95,.9,1.3);mezcla(z,b==9?.35:.6);}C*=.76+.32*g2+.16*ns(p*3.+sd*9.);C*=1.-.3*smoothstep(.04,.0,abs(fract(hi)-.5)-.46)*clamp(1.-F*3.,0.,1.);
 vec2 ce=vec2(ln*.5,floor(p.y/5.2)*5.2+3.4);if(b==9&&p.y>4.){float a=caja(p,ce,vec2(.14,.55));if(a>0.){S z=lee();vec2 gg;if(fondo(p,ce,vec2(.14,.55),.5,vC*.8,gg)){C=vec3(.01);}mezcla(z,a);}}
}else if(b==20){vec3 ph=orto(vW.xz);capa(13.,p,4.6,mix(vC*.8,ph,.85),.62,1.35);C*=.85+.25*ns(vW.xz*.9);C=mix(C,vec3(.23,.2,.13),smoothstep(.6,.85,ns(vW.xz*1.7+30.))*.4);
}else if(b==21){vec3 ph=orto(vW.xz);if(fract(sd*7.)<.6)capa(14.,p,2.6,mix(vC,ph,.9),.5,.8);else capa(4.,p,4.,mix(vC,ph,.9),.9,1.);
}else if(b==22){capa(15.,p,2.2,mix(vC,orto(vW.xz),.9),.8,1.3);Ro=.55;
}else if(b==41){float h=ns(vec2(p.x+vW.x+vW.z,p.y)*9.)*.6+ns(vec2(p.x+vW.x+vW.z,p.y)*23.)*.4;C*=.3+1.2*h;Nt=normalize(vec3(ns(p*17.)-.5,ns(p*19.+5.)-.4,.55));Ro=.8;
}else if(b==50){if(fract(sd*23.)<.45)capa(11.,p,1.25,vec3(.44,.24,.15),.7,1.);else capa(fract(sd*31.)<.5?20.:10.,p,3.1,vC*.92,.75,1.);C*=.82+.26*g2;C*=1.-.25*ns(vec2(p.x*4.+sd*60.,p.y*.3));
}else if(b==60){E=vC*uN*6.;}
else if(b==42){Ro=.45;Oc=.9;} // metal y plástico pintados
else{capa(12.,ver?p:vW.xz,2.8,vC,.7,.8);C*=.9+.18*g2;}
if(uMo>.001&&ty!=60){C*=1.-(ver?.17:.42)*uMo;Ro=mix(Ro,Ro*.5,(ver?.35:1.)*uMo);}
if(ty!=8&&Al<.999)Al=1.;
${msaa ? '' : 'if(Al<.999&&h21(gl_FragCoord.xy)>Al)discard;'}
diffuseColor.rgb=C;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.75,Ro,uG.z);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(Tv*Nt.x+Bv*Nt.y+Nv*Nt.z);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor=mix(material.specularColor,vec3(.13,.135,.14),Vi);')
      .replace('#include <aomap_fragment>', LUZ).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=E;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=Al;');
  };
  return m;
}

// piedra o enlucido para piezas sueltas (proyección por el eje dominante)
export function matPiedra(color, capa, esc, k = .9) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1 });
  m.onBeforeCompile = s => { conecta(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vNo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vNo=mat3(modelMatrix)*normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vNo;${COMUN}`).replace('#include <color_fragment>', `vec3 aN=normalize(vNo);vec3 Tw=abs(aN.y)>.7?vec3(1,0,0):normalize(cross(vec3(0,1,0),aN)),Bw=cross(aN,Tw);vec2 p=vec2(dot(vW,Tw),dot(vW,Bw));Dx=dFdx(p);Dy=dFdy(p);capa(${capa.toFixed(1)},p,${esc.toFixed(2)},diffuseColor.rgb,${k.toFixed(2)},1.);C*=.8+.35*ns(p*.7);diffuseColor.rgb=C;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.75,Ro,uG.z);').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(Tw*Nt.x+Bw*Nt.y+aN*Nt.z,0.)).xyz);').replace('#include <aomap_fragment>', LUZ); }; return m;
}
export function matPintura(color) { // marcas viales gastadas
  const m = new THREE.MeshStandardMaterial({ color, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, side: THREE.DoubleSide, alphaToCoverage: true });
  m.onBeforeCompile = s => { conecta(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;${COMUN}`).replace('#include <color_fragment>', 'vec2 p=vW.xz;float ga=ns(p*.4)*.5+ns(p*7.)*.3+ns(p*31.)*.2;float al=1.-.85*smoothstep(.52,.68,ga);diffuseColor.rgb*=.75+.3*ns(p*2.);').replace('#include <aomap_fragment>', LUZ).replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=al;'); }; return m;
}

export function matSierra() { // relieve lejano: foto aérea hasta 12 km y tono de monte más allá
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  m.onBeforeCompile = s => { conecta(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;${COMUN}`).replace('#include <color_fragment>', 'vec2 q=abs(vW.xz);float k=smoothstep(11900.,10500.,max(q.x,q.y));vec3 ph=orto(clamp(vW.xz,vec2(-11990.),vec2(11990.)));diffuseColor.rgb=mix(vColor*(.7+.5*ns(vW.xz*.004)),ph,k);'); }; return m;
}
