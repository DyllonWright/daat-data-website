"""The real near side, from the NASA-based map: tone and normals, lit from nowhere.
The map carries its own faint relief shading from one side. Splitting that from the
tone gives each slope's lean east or west, the only lean the page's sun needs."""
import numpy as np,os,sys
from scipy.ndimage import map_coordinates,gaussian_filter,median_filter
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
P=1040;SS=2;N=P*SS
im=np.asarray(Image.open('../nasa/8k_moon.jpg').convert('RGB'),float)/255;a=im.mean(-1)[:, 1900:6292];W0=1900
base=np.asarray(Image.fromarray((a*255).astype('uint8')).resize((a.shape[1]//4,a.shape[0]//4),3),float)/255
base=median_filter(base,size=15);base=gaussian_filter(base,2)
base=np.asarray(Image.fromarray(base.astype('f')).resize((a.shape[1],a.shape[0]),3))
rel=(a-base)/(base+.12)
if 'look' in sys.argv:Image.fromarray((a[2400:3300,1700:2700]*255).astype('uint8')).save('out/mcrop.png');sys.exit()
g=((np.arange(N)+.5)/N*2-1)*(N/(N-2*SS));X,Y=np.meshgrid(g,-g);R2=X*X+Y*Y;ins=R2<1;Rr=np.sqrt(np.maximum(R2,1e-9));s=np.where(ins,1,.9995/Rr);x,y=X*s,Y*s;z=np.sqrt(np.clip(1-x*x-y*y,0,1))
lon=np.arctan2(x,z);la=np.arcsin(np.clip(y,-1,1));u=(lon/(2*np.pi)+.5)*8192-.5-W0;v=(.5-la/np.pi)*4096-.5
S=lambda f,o=1:map_coordinates(f,[v,u],order=o,mode='nearest')
pole=np.clip((np.cos(la)-.10)/.25,0,1)
r=np.clip(S(gaussian_filter(rel,.8)),-.6,.6)*pole;SIGN=float(os.environ.get('SIGN','-1'))
from scipy.signal import lfilter
# heights, summed along each row from the slopes both ways: rims stand up bright, floors sit dark, whichever way the sun falls
q=np.clip(rel,-.5,.5);ld=.93;f=lfilter([1],[1,-ld],q,axis=1);b=-lfilter([1],[1,-ld],q[:,::-1],axis=1)[:,::-1];H=(f+b)/2;H=gaussian_filter(H-gaussian_filter(H,14),.7);H/=H.std()
tone=S(base)*(1+.085*np.clip(S(H),-2.6,2.6)*pole)+.05*S(gaussian_filter(a-base,2.2))
lo,hi=np.percentile(tone[ins],[.5,99.5]);tone=.17+.70*np.clip((tone-lo)/(hi-lo),0,1.15)**1.15
k=2.1*SIGN*r;nx=x+k*np.cos(lon);nz=z-.05*k*np.sin(lon)
l=np.sqrt(nx*nx+y*y+z*z);nx/=l;nz=np.clip(nz/np.sqrt(l),0,1)
sm=lambda q:q.reshape(P,SS,P,SS).mean((1,3))
T,A,B=sm(tone),sm(nx),sm(nz);out=np.concatenate([T,A*.5+.5,B*.5+.5],1)
Image.fromarray((np.clip(out,0,1)*255).round().astype('uint8')).convert('RGB').save('out/moon.webp',quality=80,method=6)
C=B;M=sm(ins.astype(float));row=[]
for f in(.12,.25,.38,.5):
    L=np.clip(A*np.sin(2*np.pi*f)-C*np.cos(2*np.pi*f),0,1)**.72;w=T*L*1.3;row.append(np.clip(np.stack([w,w*.945,w*.845],-1),0,1)**.84*M[...,None])
Image.fromarray((np.concatenate(row[:],1)*255).astype('uint8')).resize((2400,600),3).save('out/moonproof.png');print(os.path.getsize('out/moon.webp'))
