import OpenEXR,numpy as np,math,json,base64,sys,io,os,urllib.request,concurrent.futures as cf
from PIL import Image
from scipy.ndimage import zoom,gaussian_filter,map_coordinates
OUT=sys.argv[1];O=[]
for k,az,cap in(('kloofendal_48d_partly_cloudy_puresky',2.55,30),('qwantani_sunset_puresky',3.35,40),('qwantani_night_puresky',2.4,12)):
    ch=OpenEXR.File(f'dl/sky/{k}.exr').channels();a=ch[next(c for c in('RGB','RGBA')if c in ch)].pixels[...,:3].astype(float)
    l=a.mean(2);v,u=np.unravel_index(l.argmax() if 'night' not in k else (l*(np.arange(512)[:,None]>150)).argmax(),l.shape)
    a=np.roll(a,round((az/(2*math.pi)+.5)*1024)-u,1);el=math.pi*(.5-(v+.5)/512)
    # suelo cálido en vez del espejo inferior
    hor=np.median(a[238:253],axis=(0,1));m=float(np.median(a[:240].mean(2)))
    M=30*m;b=np.minimum(a,M);t=np.log2(1+b/m*8)/math.log2(1+30*8)
    big=np.stack([zoom(t[:264,:,c],2,order=3,mode='nearest') for c in range(3)],2).clip(0,1)
    buf=io.BytesIO();Image.fromarray((big*255+np.random.rand(*big.shape)-.5).clip(0,255).astype('uint8')).save(buf,'JPEG',quality=93,subsampling=0)
    e=np.minimum(a,cap*m).reshape(256,2,512,2,3).mean((1,3));g=np.array([.30,.27,.22])*a[:200].mean()*(1.1);e[130:]=g;e[126:130]=(e[126:130]+g)/2;e=e.reshape(128,2,256,2,3).mean((1,3))
    mx=e.max(2);ex=np.ceil(np.log2(np.maximum(mx,1e-9)));q=np.concatenate([(e/2.0**ex[...,None]*255).clip(0,255),(ex+128)[...,None]],2).astype('uint8')
    O.append(dict(n=k,az=az,el=round(el,4),m=m,hor=[float(x) for x in hor],top=264/512,bg='data:image/jpeg;base64,'+base64.b64encode(buf.getvalue()).decode(),env=base64.b64encode(q.tobytes()).decode()));print(k,round(math.degrees(el)),m,hor,len(buf.getvalue()))
json.dump(O,open(OUT+'/cielos.json','w'))
# horizonte: relieve real de 60 x 60 km
LON,LAT=-0.4272,39.2850;KX=111320*math.cos(math.radians(LAT))*1.0011;KZ=111030;z=11;n=2**z;R=32000;N=257
tl=lambda lo,la:((lo+180)/360*n,(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n)
ax,ay=tl(LON-R/KX,LAT+R/KZ);bx,by=tl(LON+R/KX,LAT-R/KZ);T=[(i,j) for i in range(int(ax),int(bx)+1) for j in range(int(ay),int(by)+1)]
def g(t):
    f=f'ter/{z}_{t[0]}_{t[1]}.png'
    if not os.path.exists(f):open(f,'wb').write(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{t[0]}/{t[1]}.png',timeout=30).read())
    a=np.asarray(Image.open(f).convert('RGB')).astype(float);return t,a[...,0]*256+a[...,1]+a[...,2]/256-32768
im=np.zeros(((int(by)-int(ay)+1)*256,(int(bx)-int(ax)+1)*256))
with cf.ThreadPoolExecutor(8) as x:
    for (i,j),a in x.map(g,T): im[(j-int(ay))*256:(j-int(ay)+1)*256,(i-int(ax))*256:(i-int(ax)+1)*256]=a
im=gaussian_filter(np.maximum(im,0),1.2);s=np.linspace(-R,R,N);H=np.zeros((N,N))
for a,zz in enumerate(s):
    p=[tl(LON+xx/KX,LAT-zz/KZ) for xx in s];H[a]=map_coordinates(im,[[(q[1]-int(ay))*256-.5 for q in p],[(q[0]-int(ax))*256-.5 for q in p]],order=1)
json.dump(dict(r=R,n=N,h=base64.b64encode(H.round().astype('<i2').tobytes()).decode()),open(OUT+'/horizonte.json','w'));print('horizonte',H.max(),(H<1).mean())
