import numpy as np,sys
from PIL import Image,ImageFilter
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter as gf
D=sys.argv[1];O=sys.argv[2];rng=np.random.default_rng(7);N=1024
def vor(n,jit=1,aniso=(1,1)):
    g=int(np.sqrt(n));a=np.stack(np.meshgrid(np.arange(g),np.arange(g)),-1).reshape(-1,2).astype(float);a[:,0]+=(a[:,1]%2)*.5
    p=((a+.5+rng.uniform(-.5,.5,a.shape)*jit)/g)%1
    t=np.concatenate([p+[i,j] for i in(-1,0,1) for j in(-1,0,1)])
    y,x=np.mgrid[0:N,0:N]/N;wx,wy=warp
    q=np.stack([x+wx,y+wy],-1).reshape(-1,2)%1
    d,i=cKDTree(t).query(q,k=2);v=rng.uniform(size=len(p))[i[:,0]%len(p)]
    return (d*g).reshape(N,N,2),v.reshape(N,N)
def fn(beta,lo=1):
    f=np.fft.fftfreq(N)*N;k=np.hypot(*np.meshgrid(f,f));k[0,0]=1;a=k**-beta;a[k<lo]=0
    z=np.real(np.fft.ifft2(np.fft.fft2(rng.normal(size=(N,N)))*a));return (z-z.mean())/z.std()
warp=(fn(1.9,2)*.006,fn(1.9,2)*.006)
d1,v1=vor(2300,.95);d2,v2=vor(9000,1)
c1=np.clip((d1[...,1]-d1[...,0])/.34,0,1)**.55;c2=np.clip((d2[...,1]-d2[...,0])/.4,0,1)**.6
h=.62*c1*(.75+.25*v1)+.26*c2+.05*fn(1.2,8)+.07*fn(2.,2)
# creases a hand leaves: long shallow furrows
cr=np.abs(gf(fn(2.2,2),2,mode='wrap'));h-=.22*np.exp(-(cr/.035)**2)
h=gf(h,.8,mode='wrap');h=(h-h.min())/(h.max()-h.min())
Image.fromarray((h*255).clip(0,255).astype('uint8')).save(O+'/transcripture-leather.webp',quality=82)
L=lambda f:Image.open(D+'/masks/'+f+'.png').convert('L')
L('cover').resize((2048,2048),Image.LANCZOS).save(O+'/transcripture-cover.webp',quality=70)
L('spine').resize((1024,2048),Image.LANCZOS).save(O+'/transcripture-spine.webp',quality=70)
L('page').resize((1024,1024),Image.LANCZOS).save(O+'/transcripture-page.webp',quality=60)
