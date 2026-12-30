import pyarrow.parquet as pq, shapely, numpy as np, json, math, collections, io, os, urllib.request, sys, time
from shapely import wkb, STRtree
from shapely.geometry import *
from shapely.ops import substring, unary_union, split
from multiprocessing import Pool
OUT=sys.argv[1]
T0=time.time()
def log(*a): print(round(time.time()-T0),*a,flush=True)
X0,X1,Z0,Z1=-1800,1800,-2000,2000; G=50
CROP=box(X0,Z0,X1,Z1)
LON,LAT=-0.4272,39.2850; KX=111320*math.cos(math.radians(LAT))*1.0011; KZ=111030
def P(b): return shapely.transform(wkb.loads(b),lambda a:(a-[LON,LAT])*[KX,-KZ])
def L(n): return pq.read_table(f'data/{n}.parquet').to_pylist()
nm=lambda r:(r.get('names') or {}).get('primary')
def polys(g):
    if g.is_empty: return []
    if g.geom_type=='Polygon': return [g]
    if hasattr(g,'geoms'): return [p for q in g.geoms for p in polys(q)]
    return []
def lines(g):
    if g.is_empty: return []
    if g.geom_type in('LineString','LinearRing'): return [LineString(g)]
    if hasattr(g,'geoms'): return [p for q in g.geoms for p in lines(q)]
    return []
D=lambda c:[round(v*10) for p in c for v in p[:2]]
# ---------- terrain
from PIL import Image; from scipy.ndimage import gaussian_filter, map_coordinates
z=14; n=2**z
def tile(lon,lat): return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
xs=np.arange(X0,X1+1,G); zs=np.arange(Z0,Z1+1,G)
ax,ay=tile(LON+(X0-500)/KX,LAT-(Z0-500)/KZ); bx,by=tile(LON+(X1+500)/KX,LAT-(Z1+500)/KZ)
tx0,ty0,tx1,ty1=int(ax),int(ay),int(bx),int(by)
im=np.zeros(((ty1-ty0+1)*256,(tx1-tx0+1)*256))
for i in range(tx0,tx1+1):
  for j in range(ty0,ty1+1):
    f=f'ter/{i}_{j}.png'
    if not os.path.exists(f): open(f,'wb').write(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{i}/{j}.png',timeout=30).read())
    a=np.asarray(Image.open(f).convert('RGB')).astype(float); im[(j-ty0)*256:(j-ty0+1)*256,(i-tx0)*256:(i-tx0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
im=gaussian_filter(im,14)
H=np.zeros((len(zs),len(xs)))
for a,zz in enumerate(zs):
  for b,xx in enumerate(xs):
    u,v=tile(LON+xx/KX,LAT-zz/KZ); H[a,b]=map_coordinates(im,[[ (v-ty0)*256-.5],[(u-tx0)*256-.5]],order=1)[0]
log('terrain',H.min(),H.max(),'plaza',H[40,36])
# ---------- buildings
B=[]
for r in L('building'):
    g=P(r['geometry'])
    if not CROP.contains(g): continue
    for p in polys(g if g.is_valid else g.buffer(0)):
        p=p.simplify(.12)
        if p.area<6: continue
        B.append(dict(g=orient_(p) if 0 else shapely.geometry.polygon.orient(p),f=r['num_floors'],c=r['class'],n=nm(r)))
bt=STRtree([b['g'] for b in B]); bu=unary_union([b['g'].buffer(.02) for b in B]); shapely.prepare(bu)
log('buildings',len(B))
town=unary_union([b['g'].buffer(14,quad_segs=2) for b in B]).buffer(-9,quad_segs=2)
town=unary_union([Polygon(p.exterior) for p in polys(town) if p.area>9000]).simplify(1); shapely.prepare(town)
# ---------- roads
W={'motorway':10.5,'primary':9,'secondary':8,'tertiary':7.5,'residential':7,'unclassified':5.5,'unknown':5,'service':4.5,'living_street':5,'pedestrian':5,'track':3.2}
def lineat(g,s):
    a=g.interpolate(max(0,s-.5)); b=g.interpolate(min(g.length,s+.5)); d=math.hypot(b.x-a.x,b.y-a.y) or 1
    return g.interpolate(s),((b.x-a.x)/d,(b.y-a.y)/d)
def facade(g):
    ws=[]
    for s in np.arange(4,g.length-3,8) if g.length>10 else [g.length/2]:
        p,(dx,dz)=lineat(g,s); t=[]
        for sg in(1,-1):
            ray=LineString([(p.x,p.y),(p.x-dz*sg*16,p.y+dx*sg*16)]); best=16
            for i in bt.query(ray,predicate='intersects'):
                best=min(best,Point(p).distance(ray.intersection(B[i]['g'])))
            t.append(best)
        ws.append(min(t)*2 if max(t)<16 or min(t)<16 else 99)
    return float(np.median(ws)) if ws else 99
conn={r['id']:P(r['geometry']) for r in L('connector')}
R=[];rails=[];foot=[];cross=[]
for r in L('segment'):
    g0=P(r['geometry'])
    if not g0.intersects(CROP): continue
    if r['subtype']=='rail':
        br=[f['between'] or [0,1] for f in (r['rail_flags'] or []) if 'is_bridge' in f['values']]
        if r['class']=='standard_gauge':
            rails+= lines(g0.intersection(CROP)); R_br=globals().setdefault('RB',[]); R_br+=[substring(g0,a,b,normalized=True) for a,b in br]
        continue
    if r['subtype']!='road': continue
    if r['class'] in('footway','path','steps','cycleway'):
        (cross if r['subclass']=='crosswalk' else foot).append((g0,r['class'],r['subclass'])); continue
    if r['class'] not in W: continue
    ow=0
    for a in r['access_restrictions'] or []:
        w=a.get('when') or {}
        if a['access_type']=='denied' and w.get('heading') and not w.get('vehicle') and not w.get('mode'): ow=1 if w['heading']=='backward' else -1
    bt_=[(f['between'] or [0,1],'t' if 'is_tunnel' in f['values'] else 'b') for f in r['road_flags'] or [] if set(f['values'])&{'is_bridge','is_tunnel'}]
    cs=sorted({(round(c['at'],9),c['connector_id']) for c in r['connectors']})
    for (a,ca),(b,cb) in zip(cs,cs[1:]):
        g=substring(g0,a,b,normalized=True)
        if g.length<.5 or not CROP.buffer(-3).contains(g): continue
        fl=[]
        for (x,y),k in bt_:
            lo,hi=max(a,x)*g0.length,min(b,y)*g0.length
            if hi-lo>.5: fl.append((lo-a*g0.length,hi-a*g0.length,k,(y-x)*g0.length))
        R.append(dict(g=g if ow>=0 else g.reverse(),fl=fl if ow>=0 else [(g.length-h,g.length-l,k,t) for l,h,k,t in fl],a=ca if ow>=0 else cb,b=cb if ow>=0 else ca,c=r['class'],ow=abs(ow),n=nm(r),lk=r['subclass']))
log('segments',len(R))
mid=lambda r:r['g'].interpolate(.5,normalized=True)
for r in R:
    w=W[r['c']]; 
    if r['lk']=='link': w=5.5
    if r['ow']and r['c'] in('tertiary','residential','unclassified','secondary','primary'): w=min(w,6)
    r['town']=town.contains(mid(r))
    if r['town'] and r['c']!='motorway':
        f=facade(r['g']); 
        if f<16: w=max(2.9,min(w if f<11 else w+1.2,f-(1.6 if f<6 else 2.4 if f<9 else 3.4)))
    r['w']=round(w,1)
# smooth widths per street name
byn=collections.defaultdict(list)
for r in R:
    if r['n'] and r['town']: byn[(r['n'],r['c'],r['ow'])].append(r)
for v in byn.values():
    ls=np.array([q['g'].length for q in v]); ws=np.array([q['w'] for q in v]); o=np.argsort(ws); m=ws[o][np.searchsorted(np.cumsum(ls[o]),ls.sum()/2)]
    for q in v: q['w']=float(round(min(q['w']+.6,max(m,q['w']-.6)),1))
# ---------- grade separation: network distance from bridge/tunnel ends
rail_u=unary_union(rails)
for r in R:
    r['fl']=[(a,b,k) for a,b,k,t in r['fl'] if (k=='b' and t>=25) or (k=='t' and t>=30)]
    if not r['fl'] and r['c']!='track' and r['g'].intersects(rail_u) and any(q.buffer(12).intersects(r['g']) for q in RB):
        q=r['g'].project(r['g'].intersection(rail_u).centroid); r['fl']=[(max(0,q-6),min(r['g'].length,q+6),'t')]
adj=collections.defaultdict(list)
for i,r in enumerate(R): adj[r['a']].append(i); adj[r['b']].append(i)
import heapq
AMP={'b':6.0,'t':-4.9}; RAMP={'b':120,'t':62}
dist={}
def seed(k):
    d={};h=[]
    for i,r in enumerate(R):
        for a,b,kk in r['fl']:
            if kk==k:
                for nd,dd in((r['a'],a),(r['b'],r['g'].length-b)):
                    if dd<d.get(nd,1e9): d[nd]=dd; heapq.heappush(h,(dd,nd))
    while h:
        dd,nd=heapq.heappop(h)
        if dd>d[nd] or dd>RAMP[k]: continue
        for i in adj[nd]:
            r=R[i]
            if any(q[2]==k for q in r['fl']): continue
            o=r['b'] if r['a']==nd else r['a']; v=dd+r['g'].length
            if v<d.get(o,1e9): d[o]=v; heapq.heappush(h,(v,o))
    return d
dist={k:seed(k) for k in 'bt'}
def dh(r,s):
    o=0;Ln=r['g'].length
    for k in 'bt':
        d=min(dist[k].get(r['a'],1e9)+s,dist[k].get(r['b'],1e9)+Ln-s)
        for a,b,kk in r['fl']:
            if kk==k: d=0 if a<=s<=b else min(d,a-s if s<a else s-b) 
        t=max(0,1-d/RAMP[k]); o+=AMP[k]*t*t*(3-2*t)
    return o
rib=[]
for r in R:
    ss=sorted(set([0,r['g'].length]+[float(v) for v in np.arange(0,r['g'].length,4)]+[r['g'].project(Point(c)) for c in r['g'].coords]+[float(min(max(v,0),r['g'].length)) for q in r['fl'] for v in(q[0]-.05,q[0],q[1],q[1]+.05)]))
    hs=[dh(r,s) for s in ss]
    r['rib']=max(map(abs,hs))>.12
    if r['rib']: r['prof']=[(s,h) for (s,h),pre in zip(zip(ss,hs),[None]+ss) if pre is None or s-pre>.04]
log('ribbons',sum(r['rib'] for r in R),[(r['n'],r['c'],[(round(a),round(b),k) for a,b,k in r['fl']],[round(v) for v in mid(r).coords[0]]) for r in R if r['fl']])
def flatbuf(r,e=0): return r['g'].buffer(r['w']/2+e,quad_segs=4,cap_style='round')
def ribpoly(r,cover):  # polygon of ribbon; cover => whole, otherwise only open (non tunnel) part
    out=[]
    s0=0;L_=r['g'].length;cuts=[(a,b) for a,b,k in r['fl'] if k=='t']
    parts=[];p=0
    for a,b in sorted(cuts): parts.append((p,a)); p=b
    parts.append((p,L_))
    for a,b in ([(0,L_)] if cover else parts):
        if b-a>.3: out.append(substring(r['g'],a,b).buffer(r['w']/2,cap_style='flat',join_style='round',quad_segs=3))
    return unary_union(out)
ribs=[r for r in R if r['rib']]
ribopen=unary_union([ribpoly(r,False) for r in ribs if min(h for s,h in r['prof'])<-.1] or [Polygon()])
# ---------- partition
flat=[r for r in R if not r['rib']]
asph=unary_union([flatbuf(r) for r in flat if r['c'] not in('track','pedestrian','living_street')]).buffer(2.2,quad_segs=4).buffer(-2.2,quad_segs=4).difference(bu)
dirt=unary_union([flatbuf(r) for r in flat if r['c']=='track'])
pave_flush=unary_union([flatbuf(r) for r in flat if r['c'] in('pedestrian','living_street')])
LU=[(r['class'],P(r['geometry']).intersection(CROP),nm(r)) for r in L('land_use') if P(r['geometry']).intersects(CROP)]
WA=[(r['class'],P(r['geometry']).intersection(CROP)) for r in L('water') if P(r['geometry']).intersects(CROP)]
LA=[]; trees=[]
for r in L('land'):
    if r['class']=='peninsula' or r['class']=='land': continue
    g=P(r['geometry'])
    if not g.intersects(CROP): continue
    if g.geom_type=='Point':
        t=dict(r['source_tags'] or []); s=t.get('species','')+t.get('genus','')
        k=1 if 'Phoenix' in s else 2 if 'Washing' in s else 3 if 'Cupres' in s else 4 if 'Pinus' in s else 0
        trees.append([round(g.x*10),round(g.y*10),k])
    else: LA.append((r['class'],g.intersection(CROP)))
INF=[(r['class'],P(r['geometry']),nm(r)) for r in L('infrastructure') if r['geometry'] and P(r['geometry']).intersects(CROP)]
lu=lambda *c:unary_union([p.buffer(0) for q in LU if q[0] in c for p in polys(q[1])]+[p.buffer(0) for q in LA if q[0] in c for p in polys(q[1])])
sw=[]
for r in flat+ribs:
    if (r['town'] and r['c'] not in('motorway','track') and r['lk'] is None): sw.append(flatbuf(r,1.9 if r['c']!='service' else .9))
sidewalk=unary_union(sw+[f[0].buffer(1.2,quad_segs=2) for f in foot if f[2]=='sidewalk']+[lu('pedestrian','plaza')])
paths=unary_union([f[0].buffer(1,quad_segs=2) for f in foot if f[2]!='sidewalk' and f[1]!='steps'])
ctw={'canal':4,'ditch':1.4,'stream':5}
water=unary_union([g.buffer(ctw.get(c,2)/2,quad_segs=2,cap_style='flat') for c,g in WA if 'Line' in g.geom_type and c!='ditch']+[g for c,g in WA if polys(g) and c!='swimming_pool'])
pool=unary_union([g for c,g in WA if c=='swimming_pool'])
ditch=unary_union([g.buffer(.7,quad_segs=1,cap_style='flat') for c,g in WA if 'Line' in g.geom_type and c=='ditch'])
park=unary_union([g for c,g,_ in INF if c in('parking','parking_space','railway_station')])
railp=rail_u.buffer(2.6,quad_segs=2,cap_style='flat') if rails else Polygon(); platf=unary_union([g for c,g,_ in INF if c=='platform'])
KINDS=['asphalt','dirt','paving','sidewalk','ballast','water','pool','pitch','grass','park','orchard','farm','scrub','town','dry','sand','fuel']
layers=[('water',Polygon()),('asphalt',asph),('paving',pave_flush),('ballast',railp),('sidewalk',platf),('dirt',dirt),('pool',pool),('asphalt',park),('sidewalk',sidewalk),('paving',paths),('water',unary_union([water,ditch])),
('pitch',lu('pitch','track','playground')),('grass',lu('green','tee','fairway','grass')),('sand',lu('bunker','sand')),('park',lu('park','garden','dog_park','recreation_ground','flowerbed')),('paving',lu('cemetery')),
('town',town),('orchard',lu('orchard')),('farm',lu('farmland','meadow')),('grass',lu('grassland','golf_course','forest')),('scrub',lu('scrub','wetland','shrub')),('dry',CROP)]
done=[ribopen]; part=[]
cov=ribopen
for k,g in layers:
    if g.is_empty: continue
    g=shapely.set_precision(g.buffer(0).intersection(CROP),.05); q=g.difference(cov) if not cov.is_empty else g
    q=unary_union([p for p in polys(q) if p.area>.15]); part.append((k,q)); cov=unary_union([cov,g])
log('partition',[(k,round(q.area)) for k,q in part])
SW=unary_union([q for k,q in part if k=='sidewalk'])
# clip + triangulate
def cells():
    for a in range(len(zs)-1):
        for b in range(len(xs)-1): yield a,b
def clipgrid(g,x0,z0,x1,z1,out):
    c=shapely.clip_by_rect(g,x0,z0,x1,z1)
    if c.is_empty: return
    if not c.is_valid: c=c.buffer(0)
    if x1-x0<=G and z1-z0<=G:
        t1=Polygon([(x0,z0),(x1,z0),(x0,z1)]);t2=Polygon([(x1,z0),(x1,z1),(x0,z1)])
        for t in(t1,t2):
            for p in polys(c.intersection(t)):
                if p.area>.05: out.append(p)
        return
    if x1-x0>=z1-z0:
        m=x0+G*max(1,round((x1-x0)/G/2)); clipgrid(c,x0,z0,m,z1,out);clipgrid(c,m,z0,x1,z1,out)
    else:
        m=z0+G*max(1,round((z1-z0)/G/2)); clipgrid(c,x0,z0,x1,m,out);clipgrid(c,x0,m,x1,z1,out)
def tri(p):
    p=p if p.is_valid else p.buffer(0)
    try: p=shapely.set_precision(p,.1)
    except Exception: p=p.buffer(-.01).simplify(.05).buffer(0)
    vs=[];ix=[];mp={}
    for q in polys(p):
        for t in shapely.constrained_delaunay_triangles(q).geoms:
            c=list(t.exterior.coords)[:3]
            if t.area<.004: continue
            if (c[1][0]-c[0][0])*(c[2][1]-c[0][1])-(c[2][0]-c[0][0])*(c[1][1]-c[0][1])>0: c=[c[0],c[2],c[1]]
            for v in c:
                v=(round(v[0]*10),round(v[1]*10))
                if v not in mp: mp[v]=len(vs); vs.append(v)
                ix.append(mp[v])
    return vs,ix
def work(a):
    k,g=a; out=[]; clipgrid(g,X0,Z0,X1,Z1,out); V=[];I=[]
    for p in out:
        v,i=tri(p); o=len(V); V+=v; I+=[o+j for j in i]
    return k,V,I
if __name__=='__main__':
    with Pool(4) as pool_: res=pool_.map(work,part,chunksize=1)
    import base64
    b64=lambda a,t:base64.b64encode(np.array(a,dtype=t).tobytes()).decode()
    ground=[dict(k=k,v=b64([c for p in V for c in p],'<i2'),i=b64(I,'<u4')) for k,V,I in res]
    log('tris',sum(len(I)//3 for _,_,I in res),'verts',sum(len(V) for _,V,_ in res))
    kerb=[D(shapely.segmentize(l.simplify(.03),12).coords) for p in polys(SW) for l in [LineString(p.exterior)]+[LineString(q) for q in p.interiors]]
    # ribbons
    RO=[]; rpb=[ribpoly(q,True).buffer(.3) for q in ribs]; log('kerb',len(kerb))
    for i,r in enumerate(ribs):
        cer=[j for j,q in enumerate(ribs) if q is not r and rpb[j].distance(r['g'])<20]
        rows=[]
        for s,h in r['prof']:
            p,(dx,dz)=lineat(r['g'],s); w=r['w']/2
            e=[Point(p.x-dz*w*sg,p.y+dx*w*sg) for sg in(1,-1)]
            br=0
            for a,b,k in r['fl']:
                if a-.01<=s<=b+.01: br=1 if k=='b' else 2
            fr=[0 if any((h>0 and rpb[j].contains(q)) or rpb[j].distance(q)<1.3 and abs(dh(ribs[j],ribs[j]['g'].project(q))-h)<1 for j in cer) else 1 for q in e]
            rows.append([round(e[0].x,2),round(e[0].y,2),round(e[1].x,2),round(e[1].y,2),round(h,2),br,fr[0],fr[1]])
        RO.append(dict(r=rows,s=int(r['town'] and r['c']!='motorway'),c=r['c']))
    # tunnel mouths handled client side
    # ---------- building export
    allseg=[r for r in R if r['c'] not in('motorway','track')]; rt=STRtree([r['g'] for r in allseg]); BO=[]
    streetwall=[]
    for b in B:
        g=b['g']; f=b['f']; a=g.area; c=b['c']
        if f is None: f={'church':3,'industrial':2,'warehouse':2,'school':2,'public':2,'retail':1,'greenhouse':1,'roof':1,'carport':1,'service':1}.get(c, 1 if a<45 or not town.contains(g.centroid) else 2)
        ce=g.centroid; mr=g.minimum_rotated_rectangle; mc=list(mr.exterior.coords); e1=math.dist(mc[0],mc[1]); e2=math.dist(mc[1],mc[2])
        fill=a/max(mr.area,1)
        near=int(rt.nearest(ce)); sg=allseg[near]['g']; _,(dx,dz)=lineat(sg,sg.project(ce)); dr=sg.distance(ce)
        typ={'industrial':2,'warehouse':2,'greenhouse':3,'roof':4,'carport':4,'church':5,'school':6,'public':6,'library':6,'train_station':6,'retail':2 if a>500 else 0}.get(c,0)
        if typ==0 and a>900 and f<=2: typ=2
        if typ==0 and f>=4: typ=1
        roof=0
        special={'Torre de la Plaça':9,'Església de Sant Pere':10,'Torre de Mussa':11,'El Musset de la Torre':12}.get(b['n'],0)
        if special: typ=special
        ang=0;hw=0
        if typ==0 and f<=3 and 28<a<420 and fill>.62: # tiled gable, ridge parallel to street side
            i=0 if e1>=0 else 1
            d1=((mc[1][0]-mc[0][0])/e1,(mc[1][1]-mc[0][1])/e1); d2=((mc[2][0]-mc[1][0])/e2,(mc[2][1]-mc[1][1])/e2)
            if dr<30: u,wid=(d1,e2) if abs(d1[0]*dx+d1[1]*dz)>abs(d2[0]*dx+d2[1]*dz) else (d2,e1)
            else: u,wid=(d1,e2) if e1>e2 else (d2,e1)
            if wid<19 and (hash_:=(int(abs(ce.x*7)+abs(ce.y*13))%10))<8: roof=1;ang=math.atan2(u[1],u[0]);hw=wid/2
        elif typ==2 and fill>.6 and min(e1,e2)<90:
            roof=2; u=((mc[1][0]-mc[0][0])/e1,(mc[1][1]-mc[0][1])/e1) if e1>e2 else ((mc[2][0]-mc[1][0])/e2,(mc[2][1]-mc[1][1])/e2); ang=math.atan2(u[1],u[0]);hw=min(e1,e2)/2
        mcx=sum(p[0] for p in mc[:4])/4; mcz=sum(p[1] for p in mc[:4])/4
        pcs=[g]
        if roof:
            u=(math.cos(ang),math.sin(ang)); ln=LineString([(mcx-u[0]*400,mcz-u[1]*400),(mcx+u[0]*400,mcz+u[1]*400)])
            try: pcs=polys(split(g,ln))
            except Exception: roof=0
        rv=[];ri=[]
        for p in pcs:
            v,i=tri(p); o=len(rv); rv+=v; ri+=[o+j for j in i]
        rings=[]
        for ring in [g.exterior]+list(g.interiors):
            cs=[tuple(q) for q in ring.coords]
            if roof:
                nc=[]
                for p,q in zip(cs,cs[1:]):
                    nc.append(p); s1=-(p[0]-mcx)*u[1]+(p[1]-mcz)*u[0]; s2=-(q[0]-mcx)*u[1]+(q[1]-mcz)*u[0]
                    if s1*s2<0 and abs(s1)>.05 and abs(s2)>.05: t=s1/(s1-s2); nc.append((p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1]),1))
                cs=nc+[cs[0]]
            fl=[]
            for p,q in zip(cs,cs[1:]):
                l=math.dist(p[:2],q[:2]) or 1; nx=(q[1]-p[1])/l; nz=-(q[0]-p[0])/l; m=((p[0]+q[0])/2,(p[1]+q[1])/2)
                pt=Point(m[0]+nx*.6,m[1]+nz*.6)
                if len(bt.query(pt,predicate='intersects')): fl.append(0); continue
                # street if open ray to road within 16m
                k=2; j=int(rt.nearest(pt)); d=allseg[j]['g'].distance(pt)
                if d<22:
                    np_=allseg[j]['g'].interpolate(allseg[j]['g'].project(pt))
                    if (np_.x-m[0])*nx+(np_.y-m[1])*nz>.25*d and not len(bt.query(LineString([pt,np_]),predicate='intersects')): k=1; streetwall.append((p[:2],q[:2],nx,nz,len(BO)))
                fl.append(k)
            rings.append([D(cs[:-1]),fl])
        BO.append([typ,f,roof,round(ang,3),round(hw,2),round(mcx,1),round(mcz,1),rings,[c for p in rv for c in p],ri])
    log('bexport',len(BO),collections.Counter((b[0],b[2]) for b in BO))
    # ---------- road graph
    nodes={};RD=[];names={}
    for r in R:
        for c in(r['a'],r['b']): nodes.setdefault(c,len(nodes))
        RD.append([names.setdefault(r['n'],len(names)),r['c'],r['w'],r['ow'],nodes[r['a']],nodes[r['b']],D(r['g'].simplify(.08).coords),int(r['town']),int(r['rib'])])
    log('graph')
    # crosswalks clipped to asphalt
    ZB=[]
    shapely.prepare(asph)
    for g,_,_ in cross:
        if g.length<2: continue
        for l in lines(g.intersection(asph)):
            c=l.coords
            if l.length>2.2 and l.length<20: ZB.append([round(v,1) for v in(*c[0],*c[-1])])
    log('zebra')
    # signs
    SG=[]; at=STRtree([r['g'] for r in R])
    for c,g,_ in INF:
        if c in('stop','give_way') :
            i=int(at.nearest(g)); r=R[i]; s=r['g'].project(g)
            if r['g'].distance(g)>1: continue
            fw=r['ow'] or s>r['g'].length/2
            _,(dx,dz)=lineat(r['g'],s)
            if not fw: dx,dz=-dx,-dz
            SG.append([1 if c=='stop' else 2,round(g.x,1),round(g.y,1),round(dx,3),round(dz,3),r['w'],r['ow'],int(r['rib'])])
    pts={k:[[round(g.x,1),round(g.y,1)] for c,g,_ in INF if c==k and g.geom_type=='Point'] for k in('bench','waste_basket','bus_stop','power_pole','power_tower','street_lamp','drinking_water','recycling')}
    bs=[[round(g.x,1),round(g.y,1),n] for c,g,n in INF if c=='bus_stop']
    WL=[]; obs=unary_union([bu,asph,ribopen]); tiles=[box(x,z,x+200,z+200) for x in range(X0,X1,200) for z in range(Z0,Z1,200)]; tt=STRtree(tiles); oc={}
    def cut(g):
        out=[]
        for i in tt.query(g,predicate='intersects'):
            if i not in oc: oc[i]=shapely.clip_by_rect(obs,*tiles[i].bounds).buffer(0)
            out+=lines(g.intersection(tiles[i]).difference(oc[i]))
        return out
    for c,g,_ in INF:
        if c in('wall','retaining_wall','fence','hedge','guard_rail'):
            for l in cut(g): 
                if l.length>1: WL.append([{'wall':0,'retaining_wall':0,'fence':1,'hedge':2,'guard_rail':3}[c],D(l.simplify(.1).coords)])
    pk=[D(g.exterior.simplify(.1).coords) for c,g,_ in INF if c=='parking_space' for g in polys(g)]
    log('walls',len(WL))
    # places
    ok={'personal_or_beauty_service','restaurant','fashion_and_apparel_store','food_and_beverage_store','hardware_home_and_garden_store','automotive_service','bar','financial_service','casual_eatery','pharmacy_and_drug_store','shopping','gas_station','sport_or_fitness_facility','electronics_store','bank_or_credit_union','flowers_and_gifts_store','gym','auto_dealer','travel_service','hotel','laundry_service','fitness_studio','dental_clinic','real_estate_service','cafe','coffee_shop','bakery','specialty_school','supermarket','grocery_store','animal_or_pet_service','printing_service'}
    st=STRtree([LineString([a,b]) for a,b,*_ in streetwall]); used=collections.defaultdict(list); PL=[]
    for r in sorted(L('place'),key=lambda r:-r['confidence']):
        g=P(r['geometry'])
        if r['basic_category'] not in ok or r['confidence']<.62 or not CROP.contains(g) or r['operating_status']=='permanently_closed': continue
        N=nm(r)
        if not N or len(N)>34: continue
        for j in st.query_nearest(g,max_distance=20)[:1]:
            a,b,nx,nz,bi=streetwall[j]; ln=LineString([a,b])
            if ln.length<3.2: continue
            s=min(max(ln.project(g),2),ln.length-2)
            if ln.length<4: s=ln.length/2
            if any(abs(s-o)<4.6 for o in used[j]): 
                cand=[o for o in np.arange(2.1,ln.length-2,.7) if all(abs(o-q)>=4.6 for q in used[j])]
                if not cand: continue
                s=min(cand,key=lambda o:abs(o-s))
            used[j].append(s); p=ln.interpolate(s); PL.append([N,r['basic_category'],round(p.x,2),round(p.y,2),round(nx,3),round(nz,3),round(min(4.2,ln.length-.4),1),bi])
    zones=[[n,round(g.centroid.x),round(g.centroid.y)] for c,g,n in LU if n and c in('plaza','pedestrian','park','school','cemetery','industrial')]+[[b['n'],round(b['g'].centroid.x),round(b['g'].centroid.y)] for b in B if b['n'] in('Mercat Municipal de Benifaió','Ajuntament de Benifaió','Església de Sant Pere','Torre de la Plaça','Torre de Mussa','Benifaió - Almussafes','Centre de Salut de Benifaió','Biblioteca Municipal de Benifaió')]
    J=dict(x0=X0,z0=Z0,g=G,nx=len(xs),nz=len(zs),h=[round(float(v),2) for v in H.ravel()],kinds=KINDS,ground=ground,kerb=kerb,ribbons=RO,names=[n for n in names],roads=RD,nodes=len(nodes),zebra=ZB,signs=SG,pts=pts,bus=bs,walls=WL,park=pk,places=PL,zones=zones,trees=trees,rails=[D(l.simplify(.05).coords) for l in rails])
    json.dump(J,open(OUT+'/mapa.json','w'),ensure_ascii=False,separators=(',',':')); json.dump(BO,open(OUT+'/edificios.json','w'),separators=(',',':'))
    log({k:len(json.dumps(v)) for k,v in J.items() if isinstance(v,(list,dict))},os.path.getsize(OUT+'/edificios.json'),len(PL),PL[:40])
