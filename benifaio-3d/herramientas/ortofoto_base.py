import math,json,sys,numpy as np
from PIL import Image
LON,LAT=-0.4272,39.2850;KX=111320*math.cos(math.radians(LAT))*1.0011;KZ=111030;z=18;n=2**z
tl=lambda x,zz:((LON+x/KX+180)/360*n,(1-math.asinh(math.tan(math.radians(LAT-zz/KZ)))/math.pi)/2*n)
ax,ay=tl(-1800,-2000);bx,by=tl(1800,2000);X,Y=int(ax),int(ay);W=Image.new('RGB',((int(bx)-X+1)*256,(int(by)-Y+1)*256))
for i in range(X,int(bx)+1):
    for j in range(Y,int(by)+1): W.paste(Image.open(f'pnoa/{z}_{i}_{j}.jpg').convert('RGB'),((i-X)*256,(j-Y)*256))
def rec(x0,z0,x1,z1,w,h):
    a=tl(x0,z0);b=tl(x1,z1);return W.transform((w,h),Image.AFFINE,(((b[0]-a[0])*256)/w,0,(a[0]-X)*256,0,((b[1]-a[1])*256)/h,(a[1]-Y)*256),Image.BICUBIC) if abs(x1-x0)/w<.6 else W.crop([int(v) for v in((a[0]-X)*256,(a[1]-Y)*256,(b[0]-X)*256,(b[1]-Y)*256)]).resize((w,h),Image.LANCZOS)
g=rec(-1800,-2000,1800,2000,4096,4096);g.save('pnoa/g.png');g.resize((1024,1137)).save('shots/orto.jpg')
