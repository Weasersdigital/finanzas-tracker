import math,os,sys,urllib.request as u,concurrent.futures as cf,numpy as np,io,time
from PIL import Image
LON,LAT=-0.4272,39.2850;KX=111320*math.cos(math.radians(LAT))*1.0011;KZ=111030
z=int(sys.argv[1]);n=2**z
tl=lambda x,zz:((LON+x/KX+180)/360*n,(1-math.asinh(math.tan(math.radians(LAT-zz/KZ)))/math.pi)/2*n)
ax,ay=tl(-1800,-2000);bx,by=tl(1800,2000);T=[(i,j) for i in range(int(ax),int(bx)+1) for j in range(int(ay),int(by)+1)]
def g(t):
    f=f'pnoa/{z}_{t[0]}_{t[1]}.jpg'
    if os.path.exists(f):return 1
    for k in range(3):
        try:
            d=u.urlopen(u.Request(f'https://tms-pnoa-ma.idee.es/1.0.0/pnoa-ma/{z}/{t[0]}/{n-1-t[1]}.jpeg',headers={'User-Agent':'mapa-3d'}),timeout=20).read();Image.open(io.BytesIO(d)).load();open(f,'wb').write(d);return 1
        except Exception as e: er=str(e);time.sleep(1)
    return er
print(len(T),g(T[len(T)//2]))
if len(sys.argv)>2:
    t0=time.time()
    with cf.ThreadPoolExecutor(8) as x: R=list(x.map(g,T))
    print(sum(r==1 for r in R),[r for r in R if r!=1][:3],time.time()-t0)
