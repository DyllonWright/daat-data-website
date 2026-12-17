import numpy as np
from PIL import Image
r=np.random.default_rng(11); H,W=220,2400
def b(s,sy=None):
    sy=sy or s; fy=np.fft.fftfreq(H)[:,None]; fx=np.fft.fftfreq(W)[None]; a=np.real(np.fft.ifft2(np.fft.fft2(r.normal(size=(H,W)))*np.exp(-2*np.pi**2*((fx*s)**2+(fy*sy)**2)))); return (a-a.mean())/a.std()
n=b(34)*.5+b(13)*.38+b(5)*.26+b(2)*.16+b(.8)*.1
y,x=np.mgrid[0:H,0:W]; x=x-W/2; v=(y-H/2)/(H/2)
hole=1-np.sqrt((x/330)**2+(v/.56)**2)                 # where the find shows
grain=lambda d,k:np.clip((d+n*k)*9+.5,0,1)
a=1-grain(hole-.06,.22)
edge=grain((1-np.abs(v))-.16,.10)                      # crumbling upper and lower rim, so two earths meet without a line
a=np.minimum(a,edge)
im=np.zeros((H,W,4),'uint8'); im[...,3]=(a*255).astype('uint8')
Image.fromarray(im).save('./assets/props/non-nominalism-cover.webp',quality=60,alpha_quality=70,method=6)
