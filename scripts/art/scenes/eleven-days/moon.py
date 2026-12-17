"""A sculpted moon: one height field on a sphere, saved as lit-from-nowhere maps (tone, normal x, normal y)."""
import numpy as np
from scipy.ndimage import map_coordinates,gaussian_filter
from PIL import Image
rng=np.random.default_rng(11);SS=2;P=840;N=P*SS
g=(np.arange(N)+.5)/N*2-1;g=g*1.0;X,Y=np.meshgrid(g,-g);R2=X*X+Y*Y;inside=R2<1
Z=np.sqrt(np.clip(1-R2,0,1));pts=np.stack([X,Y,Z],-1)
lat=rng.random((64,64,64))
def noise(p):
    q=np.moveaxis(p,-1,0)%64;return map_coordinates(lat,q.reshape(3,-1),order=3,mode='grid-wrap',prefilter=True).reshape(p.shape[:-1])
def fbm(p,f,o,r=.5):
    s=0;a=1;t=0
    for i in range(o):s=s+a*noise(p*f+17.3*i);t+=a;a*=r;f*=2.03
    return s/t
warp=np.stack([fbm(pts+k*9,1.6,4) for k in range(3)],-1)-.5
seas=fbm(pts+warp*.9+np.array([2.2,0,0]),1.25,5,.5)
m=np.clip((seas-.50)/.07,0,1);m=m*m*(3-2*m)   # 1 inside a lava sea
h=.020*(fbm(pts,5,6,.55)-.5)+.010*(fbm(pts,22,5,.6)-.5);h*=1-.72*m;h-=.012*m
tone=.74-.25*m+.16*(fbm(pts+warp*.4,4,6,.6)-.5)+.10*(fbm(pts,30,4,.6)-.5)
cr=[]
n=5200;r=np.clip(.0052*(1-rng.random(n))**(-1/1.75),.0052,.15)
r[:5]=[.15,.118,.105,.092,.085]
for i in np.argsort(-r):
    v=rng.normal(size=3);v[2]=abs(v[2])*(1 if i<5 else 1);v/=np.linalg.norm(v);q=r[i]
    cx,cy=(v[0]+1)/2*N,(1-v[1])/2*N;e=q*2.6*N/2+2
    x0,x1,y0,y1=int(max(0,cx-e)),int(min(N,cx+e)),int(max(0,cy-e)),int(min(N,cy+e))
    if x1-x0<2 or y1-y0<2:continue
    sub=pts[y0:y1,x0:x1];
    if rng.random()<.5*m[min(N-1,int(cy)),min(N-1,int(cx))] and q<.03:continue
    ang=np.arctan2(sub[...,1]-v[1],sub[...,0]-v[0]);wob=1+.022*np.sin(ang*3+i)+.014*np.sin(ang*7+i*2)+.010*np.sin(ang*13+i*3)
    d=np.linalg.norm(sub-v,axis=-1)/q*wob
    depth=q*(.30 if q<.04 else .30*(.04/q)**.45);age=rng.uniform(.3,1)
    bowl=np.where(d<1,depth*((np.clip(d,0,1)**(2 if q<.035 else 4.5))*1.28-1),0)
    rim=np.where(d>=1,depth*.28*np.exp(-(d-1)*3.2),0)
    if q>.035:bowl+=np.where(d<1,depth*.55*np.exp(-(d/.17)**2),0)
    h[y0:y1,x0:x1]+=(bowl+rim)*age
    fresh=rng.random()<.07
    tone[y0:y1,x0:x1]+=(.16 if fresh else .035)*np.exp(-np.clip(d-.9,0,9)*1.9)*(1 if not fresh else 1)
# two young craters throw rays, the way a chisel skips
for vx,vy,q in((-.12,-.70,.05),(.52,.30,.028)):
    v=np.array([vx,vy,np.sqrt(1-vx*vx-vy*vy)]);d=np.linalg.norm(pts-v,axis=-1);a=np.arctan2(Y-vy,X-vx)
    ray=np.zeros_like(a)
    for k in range(15):
        c=rng.uniform(-np.pi,np.pi);w=rng.uniform(.018,.05);L=rng.uniform(.25,.85);da=np.angle(np.exp(1j*(a-c)));ray+=np.exp(-(da/w)**2)*np.exp(-d/L)*(d>q)
    tone+=np.clip(ray,0,1)*.15*(.5+fbm(pts,18,4));tone+=.22*np.exp(-(d/q/1.4)**2)
h=gaussian_filter(h,SS*.55);tone=gaussian_filter(tone,SS*.4)
px=2/N;hy,hx=np.gradient(h,px);hy=-hy
# bend the sphere's own normal by the height field, in the plane of the picture
k=1.2;nx=X-k*hx*Z;ny=Y-k*hy*Z;nz=Z+1e-4;l=np.sqrt(nx*nx+ny*ny+nz*nz);nx/=l;ny/=l
ao=np.clip(1+(h-gaussian_filter(h,SS*9))*26,.55,1.15);tone=np.clip(tone*ao,0,1)
edge=~inside;nx[edge]=X[edge]/np.sqrt(R2[edge]);ny[edge]=Y[edge]/np.sqrt(R2[edge]);tone[edge]=.7
def sm(a):return a.reshape(P,SS,P,SS).mean((1,3))
out=np.concatenate([sm(tone),sm(nx)*.5+.5,sm(ny)*.5+.5],1);Image.fromarray((np.clip(out,0,1)*255).round().astype('uint8')).convert('RGB').save('out/moon.webp',quality=88,method=6)
# proof at four phases
T,A,B=sm(tone),sm(nx),sm(ny);C=np.sqrt(np.clip(1-A*A-B*B,0,1));M=sm(inside.astype(float));row=[]
for f in(.12,.25,.38,.5):
    s=(np.sin(2*np.pi*f),0,-np.cos(2*np.pi*f));L=np.clip(A*s[0]+B*.0+C*s[2],0,1)**.75;v=T*L*1.25+.012*T
    row.append(np.stack([v,v*.95,v*.87],-1)*M[...,None])
Image.fromarray((np.clip(np.concatenate(row,1),0,1)*255).astype('uint8')).resize((1680,420),3).save('out/moonproof.png')
import os;print(os.path.getsize('out/moon.webp'))
