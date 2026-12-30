# Persona para el gimnasio a partir de MakeHuman (CC0): cuerpo musculado, ropa, zapatillas, piel pintada y esqueleto reducido.
# Uso: cuerpo.py <carpeta makehuman/makehuman/data> <salida> [f]   (f: cuerpo de mujer)
import json,sys,base64,io,os,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,zoom
R=sys.argv[1].rstrip('/')+'/';OUT=sys.argv[2];MU=len(sys.argv)>3
V=[];UV=[];G={};g=None
for l in open(R+'3dobjs/base.obj'):
    if l[:2]=='v ':V.append([float(x) for x in l.split()[1:4]])
    elif l[:3]=='vt ':UV.append([float(x) for x in l.split()[1:3]])
    elif l[:2]=='g ':g=l[2:].strip()
    elif l[:2]=='f ':G.setdefault(g,[]).append([[int(q) if q else 0 for q in p.split('/')[:2]] for p in l.split()[1:]])
B=np.array(V);V=B.copy();UV=np.array(UV)
def tg(f,k):
    for l in open(R+'targets/'+f+'.target'):
        if l[0]=='#' or not l.strip():continue
        i,x,y,z=l.split();V[int(i)]+=np.array([float(x),float(y),float(z)])*k
M='macrodetails/'
SX,KM='female' if MU else 'male',.1 if MU else .62
tg(M+f'caucasian-{SX}-young',1);tg(M+f'universal-{SX}-young-maxmuscle-averageweight',KM);tg(M+f'universal-{SX}-young-averagemuscle-averageweight',1-KM)
if MU:tg('breast/female-young-averagemuscle-averageweight-averagecup-averagefirmness',1) if os.path.exists(R+'targets/breast/female-young-averagemuscle-averageweight-averagecup-averagefirmness.target') else None
for m,k in(('maxmuscle',KM),('averagemuscle',1-KM)):
    tg(M+f'height/{SX}-young-{m}-averageweight-maxheight',.18);
    try: tg(M+f'proportions/{SX}-young-{m}-averageweight-idealproportions',.7)
    except FileNotFoundError: print('sin proporciones',m)
bf=[[p for p in f] for f in G['body']];bi=np.unique([p[0]-1 for f in bf for p in f]);y0=V[bi,1].min();S=(1.67 if MU else 1.79)/(V[bi,1].max()-y0)
V=(V-[0,y0,0])*S
rig=json.load(open(R+'rigs/default.mhskel'));J={k:V[v].mean(0) for k,v in rig['joints'].items()};bo=rig['bones']
H=lambda b:J[bo[b]['head']]
SUP=['root','spine05','spine04','spine03','spine02','spine01','neck01','neck03','head'];LAD=['clavicle','shoulder01','upperarm01','upperarm02','lowerarm01','lowerarm02','wrist']+[f'finger{i}-{j}' for i in range(1,6) for j in(1,2,3)]+['upperleg01','upperleg02','lowerleg01','lowerleg02','foot']
KE=SUP+[b+s for s in('.L','.R') for b in LAD];
def sube(b):
    while b not in KE:b=bo[b]['parent']
    return b
KI={b:i for i,b in enumerate(KE)};W=np.zeros((len(V),len(KE)))
for b,l in json.load(open(R+'rigs/default_weights.mhw'))['weights'].items():
    k=KI[sube(b)] if b!='root' else 0
    for i,w in l:W[int(i),k]+=w
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
par=[-1 if b=='root' else KI[sube(bo[b]['parent'])] for b in KE]
# ---------- mallas
def tri(F):
    T=[]
    for f in F:
        T.append([f[0],f[1],f[2]])
        if len(f)==4:T.append([f[0],f[2],f[3]])
    return np.array(T)
def quad(k):return np.array([[p[0]-1 for p in (f if len(f)==4 else f+[f[-1]])] for f in G[k]])
Q=quad('helper-tights');u,inv=np.unique(Q,return_inverse=True);Q=inv.reshape(-1,4);P=V[u];Wp=W[u];Bp=B[u]
def subd(Q,A): # subdivisión de cuadriláteros: puntos de cara y de arista
    E={};n=len(A[0]);nq=[];fc=[a[Q].mean(1) for a in A];e_=[]
    def ed(a,b):
        k=(min(a,b),max(a,b))
        if k not in E:E[k]=n+len(Q)+len(E);e_.append(k)
        return E[k]
    for i,(a,b,c,d) in enumerate(Q):
        f=n+i;ab,bc,cd,da=ed(a,b),ed(b,c),ed(c,d),ed(d,a);nq+=[[a,ab,f,da],[ab,b,bc,f],[f,bc,c,cd],[da,f,cd,d]]
    e_=np.array(e_);return np.array(nq),[np.concatenate([a,c,a[e_].mean(1)]) for a,c in zip(A,fc)]
def vec(Q,n):
    from scipy.sparse import coo_matrix
    a=Q.ravel();b=np.roll(Q,-1,1).ravel();m=coo_matrix((np.ones(2*len(a)),(np.r_[a,b],np.r_[b,a])),shape=(n,n)).tocsr();m.data[:]=1;d=np.asarray(m.sum(1)).ravel();return m,np.maximum(d,1)
def suave(Q,P,k,l=.5,mask=None):
    m,d=vec(Q,len(P))
    for _ in range(k):
        q=P+(m@P/d[:,None]-P)*l;P=q if mask is None else P+(q-P)*mask[:,None]
    return P
def nor(T,P):
    n=np.zeros_like(P);c=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    for k in range(3):np.add.at(n,T[:,k],c)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
Q,(P,Wp,Bp)=subd(Q,[P,Wp,Bp]);P=suave(Q,P,3,.4)
grp=lambda W,r:W[:,[i for i,b in enumerate(KE) if any(b.startswith(x) for x in r)]].sum(1)
def tbr(P,s,a,b): # avance a lo largo del segmento a→b
    A,C=H(a+s),H(b+s);return ((P-A)@(C-A))/((C-A)@(C-A))
def campos(P,W):
    br=grp(W,['upperarm','lowerarm','wrist','finger']);tb=np.where(P[:,0]>0,tbr(P,'.L','upperarm01','lowerarm01'),tbr(P,'.R','upperarm01','lowerarm01'))
    pi=np.where(P[:,0]>0,tbr(P,'.L','upperleg02','lowerleg01'),tbr(P,'.R','upperleg02','lowerleg01'))
    return br,tb,pi
yc=H('spine05')[1];yn=H('neck01')[1];yt=H('foot.L')[1];print('alturas',yc,yn,yt,'hombros',H('upperarm01.L'),'codo',H('lowerarm01.L'),'muñeca',H('wrist.L'))
def saca(sel,P,Q,W,B):
    q=Q[sel];u,i=np.unique(q,return_inverse=True);return i.reshape(-1,4),P[u].copy(),W[u],B[u]
br,tb,pi=campos(P,Wp);cQ=lambda a:a[Q].mean(1)
cuello=yn+.012-np.clip(P[:,2]-H('neck01')[2],0,1)*.33 # escote
enb=(br>.5)
s_cam=(cQ(P[:,1])>yc-.085)&(cQ(P[:,1]-cuello)<0)&~((cQ(br)>.5)&(cQ(tb)>.56))&~((cQ(br)>.5)&(cQ(P[:,1])<yc+.05))
s_pan=(cQ(P[:,1])<yc+.05)&(cQ(pi)<.86)&(cQ(br)<.5)&(cQ(P[:,1])>.3)
s_zap=(cQ(P[:,1])<yt+.022)
def prenda(sel,des,it,masa=None):
    q,p,w,b=saca(sel,P,Q,Wp,Bp);p=suave(q,p,it);n=nor(np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]),p);p=p+n*des(p,w)[:,None]
    e={};[e.__setitem__((min(a,c),max(a,c)),e.get((min(a,c),max(a,c)),[])+[(a,c)]) for f in q for a,c in zip(f,np.roll(f,-1))]
    bd=[v[0] for v in e.values() if len(v)==1];bi=np.unique(np.array(bd));mp={v:len(p)+i for i,v in enumerate(bi)};n2=nor(np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]),p)
    # suaviza el borde y le da grosor
    nb={v:[] for v in bi};[(nb[a].append(c),nb[c].append(a)) for a,c in bd]
    for _ in range(16):p[bi]=p[bi]*.5+.5*np.array([p[nb[v]].mean(0) for v in bi])
    p=np.concatenate([p,p[bi]-n2[bi]*.007]);w=np.concatenate([w,w[bi]]);b=np.concatenate([b,b[bi]]);q=np.concatenate([q,[[c,a,mp[a],mp[c]] for a,c in bd]])
    return q,p,w,b
def d_cam(p,w):
    br,tb,_=campos(p,w);return .008+.017*np.clip((yc+.32-p[:,1])/.3,0,1)*(br<.5)+.009*np.clip(tb,0,1)*(br>.5)
def d_pan(p,w):
    _,_,pi=campos(p,w);return .007+.02*np.clip(pi+.1,0,1)
cam=prenda(s_cam,d_cam,7);pan=prenda(s_pan,d_pan,8);zq,zp,zw,zb=prenda(s_zap,lambda p,w:.007+.006*(p[:,1]<.03),4)
zp[:,1]-=zp[:,1].min();zp[:,1]=np.where(zp[:,1]<.022,zp[:,1]*.35,zp[:,1]);
mal=lambda a:(~np.isfinite(a)).sum()
# ---------- piel: se quita lo que tapa la ropa
br,tb,pi=campos(V,W);F=np.array([[p[0]-1 for p in f] for f in bf]);Fu=np.array([[p[1]-1 for p in f] for f in bf]);c=lambda a:a[F].mean(1)
cu2=yn-.012-np.clip(V[:,2]-H('neck01')[2],0,1)*.33
tapa=((c(V[:,1])>yc-.02)&(c(V[:,1]-cu2)<0)&~((c(br)>.5)&(c(tb)>.44)))|((c(V[:,1])<=yc-.02)&(c(pi)<.66)&(c(br)<.5))|(c(V[:,1])<yt-.012)
cab=(c(grp(W,['head','neck'])))[~tapa]>.5;F,Fu=F[~tapa],Fu[~tapa]
def piel(sel):
    ff,fu=F[sel],Fu[sel];key=np.stack([ff.ravel(),fu.ravel()],1);u,i=np.unique(key,axis=0,return_inverse=True);q=i.reshape(-1,4);return q,V[u[:,0]],W[u[:,0]],B[u[:,0]],UV[u[:,1]],u[:,0]
nV=nor(np.concatenate([np.array([[p[0]-1 for p in f] for f in bf])[:,[0,1,2]],np.array([[p[0]-1 for p in f] for f in bf])[:,[0,2,3]]]),V)
# ---------- textura de piel, pintada según la posición en el cuerpo
N=1536;pos=np.zeros((N,N,3),'f4');ms=np.zeros((N,N),bool);lab=np.zeros((N,N),'f4');nz=np.zeros((N,N),'f4');LB=grp(W,['zz'])
wl=np.zeros(len(V))
for b,l in json.load(open(R+'rigs/default_weights.mhw'))['weights'].items():
    if b.startswith('oris'):
        for i,w in l:wl[int(i)]+=w
Tb=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]);Tu=np.concatenate([Fu[:,[0,1,2]],Fu[:,[0,2,3]]])
for a,t in zip(Tb,UV[Tu]*[N,-N]+[0,N]):
    x0,y0_=np.floor(t.min(0)-1).astype(int).clip(0,N-1);x1,y1=np.ceil(t.max(0)+1).astype(int).clip(0,N-1);X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0_,y1+1)+.5);d=(t[1,1]-t[2,1])*(t[0,0]-t[2,0])+(t[2,0]-t[1,0])*(t[0,1]-t[2,1])
    if abs(d)<1e-9:continue
    l0=((t[1,1]-t[2,1])*(X-t[2,0])+(t[2,0]-t[1,0])*(Y-t[2,1]))/d;l1=((t[2,1]-t[0,1])*(X-t[2,0])+(t[0,0]-t[2,0])*(Y-t[2,1]))/d;l2=1-l0-l1;k=(l0>-.06)&(l1>-.06)&(l2>-.06)
    yy,xx=Y[k].astype(int),X[k].astype(int);L=np.stack([l0[k],l1[k],l2[k]],1);pos[yy,xx]=L@B[a];ms[yy,xx]=True;lab[yy,xx]=L@wl[a]
rg=np.random.default_rng(4);ru=lambda s:zoom(rg.normal(size=(N//s+2,N//s+2)),s,order=1)[:N,:N]
x,y,z=np.abs(pos[...,0]),pos[...,1],pos[...,2];ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
C=np.ones((N,N,3))*np.array([208,158,131.] if MU else [198,146,117.]);m1=gaussian_filter(rg.normal(size=(N,N)),6)*6;m2=gaussian_filter(rg.normal(size=(N,N)),1.2)*1.6;m3=gaussian_filter(rg.normal(size=(N,N)),28)*30
C*=(1+m2*.05+m3*.035)[...,None];C+=(m1*[4.5,-2.5,-3][0])[...,None]*np.array([1,-.6,-.6]);
peca=ss(3.1,3.6,gaussian_filter(rg.normal(size=(N,N)),1.1)*3.9);C*=(1-.28*peca)[...,None]
cara=(y>6.2)
mej=np.exp(-(((x-.5)/.28)**2+((y-6.98)/.22)**2))*(z>.6);C+=mej[...,None]*np.array([12,-9,-7]);nar=np.exp(-((x/.2)**2+((y-6.98)/.14)**2))*(z>1.4);C+=nar[...,None]*np.array([12,-8,-6])
lb=ss(.45,.8,lab)*cara;
oj=np.exp(-(((x-.31)/.2)**2+((y-7.24)/.11)**2))*(z>.8);C*=(1-.17*oj)[...,None]*np.ones(3)
# labios, cejas, barba corta y pelo rapado
LBY=6.655
lip=ss(1.,.72,np.sqrt((x/.27)**2+((y-LBY+.03*(x/.27)**2)/.082)**2))*(z>1.1);C=C*(1-lip[...,None]*.62)+np.array([176,82,80] if MU else [164,92,82])*lip[...,None]*.62
gr=ru(1);gx=gaussian_filter(rg.normal(size=(N,N)),(1.6,.55))*2.6;pe=.72+.28*np.clip(gx,-1,1)
cy=7.49+.045*np.sin(np.clip((x-.1)/.5,0,1)*2.6);ce=ss(.052,.018,np.abs(y-cy)-.012*(1-np.clip((x-.12)/.45,0,1)))*ss(.09,.15,x)*ss(.6,.46,x)*(z>.8)*.9
PE=np.array([30,22,18.]);C=C*(1-ce[...,None]*.86)+PE*ce[...,None]*.86
ba=(0 if MU else 1)*ss(7.02,6.8,y+.0*x)*ss(6.18,6.4,y)*ss(-.1,.35,z)*(1-lip)*cara;ba=np.maximum(ba*ss(.12,.3,np.hypot(x/1.3,y-7.02)),0)
C=C*(1-ba[...,None]*.3*(pe[...,None]))+np.array([70,62,60])*ba[...,None]*.3*pe[...,None]
lin=np.where(z>.75,8.0-.22*np.clip((x-.35)/.4,0,1)**2,np.where(z>.25,7.35+(z-.25)*1.1,6.62+np.clip(z+.3,0,1)*1.0));hp=ss(-.09,.1,y-lin+m1*.05)*(y>6.4)
C=C*(1-hp[...,None]*.93)+PE*hp[...,None]*.93*(.8+.5*pe[...,None])
C=C.clip(0,255)
from scipy.ndimage import distance_transform_edt
ix=distance_transform_edt(~ms,return_distances=False,return_indices=True);C=C[ix[0],ix[1]]
bio=io.BytesIO();Image.fromarray(C.astype('uint8')).save(bio,'JPEG',quality=84)
# ---------- ojos
E=[];on=False;eo=[]
for l in open(R+'eyes/low-poly/low-poly.mhclo'):
    s=l.split()
    if not s:continue
    if s[0] in('x_scale','y_scale','z_scale'):eo.append((int(s[1]),int(s[2]),float(s[3]),'xyz'.index(s[0][0])))
    if s[0]=='verts':on=True;continue
    if on:
        try:
            E.append(V[int(s[0])] if len(s)==1 else (np.array([float(q) for q in s[3:6]])[:,None]*V[[int(q) for q in s[:3]]]).sum(0)+np.array([float(q) for q in s[6:9]])*[abs(V[a,k]-V[b,k])/d for a,b,d,k in eo])
        except ValueError:break
E=np.array(E);eu=[];ef=[]
for l in open(R+'eyes/low-poly/low-poly.obj'):
    if l[:3]=='vt ':eu.append([float(q) for q in l.split()[1:3]])
    if l[:2]=='f ':ef.append([[int(q)-1 for q in p.split('/')[:2]] for p in l.split()[1:]])
ff=np.array([[p if len(f)==4 else p for p in (f if len(f)==4 else f+[f[-1]])] for f in ef]);u,i=np.unique(ff.reshape(-1,2),axis=0,return_inverse=True);eq=i.reshape(-1,4);ep=E[u[:,0]];eu=np.array(eu)[u[:,1]];ew=np.zeros((len(ep),len(KE)));ew[:,KI['head']]=1
eim=Image.open(R+'eyes/materials/brown_eye.png').convert('RGB').resize((512,512));_a=np.asarray(eim).astype(float);_s=(_a.max(2)-_a.min(2))[...,None]/255;_g=_a.mean(2,keepdims=True);_a=np.where(_s>.15,(_g*np.array([1.25,.95,.7])*1.25),_a);eim=Image.fromarray(_a.clip(0,255).astype('uint8'));b2=io.BytesIO();eim.save(b2,'JPEG',quality=85)
# ---------- salida
b6=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode();MA=[]
def pon(n,q,p,w,uv=None,no=None):
    t=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])];no=nor(t,p) if no is None else no;assert len(p)<65536 and np.isfinite(p).all()
    o=np.argsort(-w,1)[:,:4];ww=np.take_along_axis(w,o,1);ww/=ww.sum(1,keepdims=True);wi=np.round(ww*255).astype(int);wi[:,0]+=255-wi.sum(1)
    d=dict(n=n,p=b6(np.round(p*16000).astype('<i2')),no=b6(np.round(no*127).astype('i1')),i=b6(t.astype('<u2')),s=b6(o.astype('u1')),w=b6(wi.astype('u1')))
    if uv is not None:d['u']=b6(np.round(np.clip(uv,0,1)*65535).astype('<u2'))
    MA.append(d);print(n,len(p),len(t),p.min(0).round(3),p.max(0).round(3))
for n,s in(('cabeza',cab),('piel',~cab)):
    q,p,w,b,uv,k=piel(s);pon(n,q,p,w,uv,nV[k])
pon('ojos',eq,ep,ew,eu);pon('camiseta',*cam[:3]);pon('pantalon',*pan[:3])
pon('zapatilla',zq,zp,zw)
def masc(b): # cuánto pelo nace en cada punto
    x,y,z=np.abs(b[:,0]),b[:,1],b[:,2];li=np.where(z>.75,8.0-.22*np.clip((x-.35)/.4,0,1)**2,np.where(z>.25,7.35+(z-.25)*1.1,6.62+np.clip(z+.3,0,1)*1.0))
    return ss(-.06,.16,y-li)*(y>6.4)
def mbar(b):
    x,y,z=np.abs(b[:,0]),b[:,1],b[:,2];l=ss(1.,.8,np.sqrt((x/.27)**2+((y-LBY)/.1)**2))*(z>1.1);v=ss(7.05,6.85,y)*ss(6.18,6.4,y)*ss(-.1,.35,z)*(1-l);return v*ss(.12,.3,np.hypot(x/1.3,y-7.02))
fb=np.array([[p[0]-1 for p in f] for f in bf]);hd=grp(W,['head','neck'])
for n,f,mi in(('pelo',masc,1),)+((('barba',mbar,0),) if not MU else ()):
    v=f(B);sel=(v[fb].max(1)>.02)&(hd[fb].min(1)>.5)&(B[fb][:,:,1].min(1)>6.1);q=fb[sel];u,i=np.unique(q,return_inverse=True);q=i.reshape(-1,4);A=[V[u],W[u],B[u]]
    for _ in range(mi):q,A=subd(q,A)
    A[0]=suave(q,A[0],1,.3);pon(n,q,A[0],A[1],np.stack([f(A[2]),A[2][:,2]*0],1))
json.dump(dict(huesos=[[b,p,*[round(float(v),4) for v in H(b)]] for b,p in zip(KE,par)],mallas=MA,piel='data:image/jpeg;base64,'+base64.b64encode(bio.getvalue()).decode(),ojo='data:image/jpeg;base64,'+base64.b64encode(b2.getvalue()).decode()),open(OUT,'w'));print(os.path.getsize(OUT)/1e6,'MB')
