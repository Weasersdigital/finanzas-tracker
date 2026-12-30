# Recortes finales de la ortofoto PNOA y detección de árboles de cultivo
import sys,json,base64,os,io,concurrent.futures as cf,urllib.request as u,time
from scipy.ndimage import gaussian_filter,maximum_filter,uniform_filter
OUT=sys.argv[1];src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'ortofoto_base.py')).read().split("g=rec(")[0];exec(src)
def aj(im): # algo más de contraste local
    from PIL import ImageFilter,ImageEnhance
    return ImageEnhance.Color(im.filter(ImageFilter.UnsharpMask(2,45,2))).enhance(1.12)
g=rec(-1800,-2000,1800,2000,4096,4096);aj(g).save(OUT+'/orto.webp',quality=74,method=4)
aj(rec(-650,-620,850,880,4096,4096)).save(OUT+'/orto_pueblo.webp',quality=70,method=4)
# lejos: 24 km a z14
z2=14;m=2**z2;f=lambda x,zz:((LON+x/KX+180)/360*m,(1-math.asinh(math.tan(math.radians(LAT-zz/KZ)))/math.pi)/2*m);R=12000;a=f(-R,-R);b=f(R,R)
def t(q):
    p=f'pnoa/{z2}_{q[0]}_{q[1]}.jpg'
    if not os.path.exists(p):
        try: d=u.urlopen(u.Request(f'https://tms-pnoa-ma.idee.es/1.0.0/pnoa-ma/{z2}/{q[0]}/{m-1-q[1]}.jpeg',headers={'User-Agent':'mapa-3d'}),timeout=15).read();open(p,'wb').write(d)
        except Exception as e: return q,None
    return q,Image.open(p).convert('RGB')
L=[(i,j) for i in range(int(a[0]),int(b[0])+1) for j in range(int(a[1]),int(b[1])+1)];I=Image.new('RGB',((int(b[0])-int(a[0])+1)*256,(int(b[1])-int(a[1])+1)*256),(120,110,90));mal=0
with cf.ThreadPoolExecutor(8) as ex:
    for q,im in ex.map(t,L):
        if im: I.paste(im,((q[0]-int(a[0]))*256,(q[1]-int(a[1]))*256))
        else: mal+=1
I.crop([int(v) for v in((a[0]-int(a[0]))*256,(a[1]-int(a[1]))*256,(b[0]-int(a[0]))*256,(b[1]-int(a[1]))*256)]).resize((2048,2048),Image.LANCZOS).save(OUT+'/orto_lejos.webp',quality=70,method=4);print('lejos',len(L),'mal',mal)
# árboles: manchas verdes oscuras en suelo agrícola, a .5 m/px
S=.5;w,h=7200,8000;A=np.asarray(W.crop([int(v) for v in((tl(-1800,-2000)[0]-X)*256,(tl(-1800,-2000)[1]-Y)*256,(tl(1800,2000)[0]-X)*256,(tl(1800,2000)[1]-Y)*256)]).resize((w,h),Image.BICUBIC)).astype(np.float32)
from PIL import ImageDraw
D=json.load(open(OUT+'/mapa.json'));K=Image.new('L',(w,h),0);dr=ImageDraw.Draw(K)
for q in D['ground']:
    if q['k'] not in('orchard','farm','dry','scrub','grass'):continue
    v=np.frombuffer(base64.b64decode(q['v']),'<i2').reshape(-1,2)/10;i=np.frombuffer(base64.b64decode(q['i']),'<u4').reshape(-1,3)
    for T in (v[i]+[1800,2000])/S: dr.polygon([tuple(p) for p in T],fill=255)
K=np.asarray(K)>0
lum=A.mean(2);ver=2*A[...,1]-A[...,0]-A[...,2];loc=uniform_filter(lum,61)
s=np.clip((loc*.80-lum)/30,-.5,1.2)+np.clip((ver-2)/22,-.8,1.2)*.8-np.clip((lum-118)/40,0,2)
s=gaussian_filter(s,2.1);s[~K]=-1
vb=gaussian_filter(ver,1.5);lb=gaussian_filter(lum,1.5);pk=(vb>3.5)&((loc-lb>13)|(lb<72))&(s==maximum_filter(s,size=7))&(s>.42);yy,xx=np.nonzero(pk);o=np.argsort(-s[yy,xx]);occ={};P=[]
for k in o:
    x,y=xx[k]*S,yy[k]*S;c=(int(x//3.1),int(y//3.1))
    if any((x-p[0])**2+(y-p[1])**2<9.6 for dx in(-1,0,1) for dy in(-1,0,1) for p in occ.get((c[0]+dx,c[1]+dy),[])):continue
    occ.setdefault(c,[]).append((x,y));P.append((x-1800,y-2000,s[yy[k],xx[k]]))
P=np.array(P);print('árboles',len(P));Q=np.round(P[:,:2]*10).astype('<i2');Q=Q[np.lexsort((Q[:,1],Q[:,0]//460))]
json.dump(dict(p=base64.b64encode(Q.tobytes()).decode()),open(OUT+'/cultivos.json','w'))
im=Image.fromarray(A[1000:1900,1500:2700].astype('uint8'));d=ImageDraw.Draw(im)
for x,y,_ in P:
    a_,b_=(x+1800)/S-1500,(y+2000)/S-1000
    if 0<a_<1200 and 0<b_<900:d.ellipse((a_-2,b_-2,a_+2,b_+2),outline=(255,40,40))
im.save('shots/arb.jpg')
