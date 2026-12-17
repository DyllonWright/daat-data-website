import numpy as np
from PIL import Image
r=np.random.default_rng(7); n=640
def blur(a,sx,sy):
    fx=np.fft.fftfreq(n)[:,None];fy=np.fft.fftfreq(n)[None]; return np.real(np.fft.ifft2(np.fft.fft2(a)*np.exp(-2*np.pi**2*((fx*sy)**2+(fy*sx)**2))))
z=lambda a:(a-a.mean())/a.std()
h=np.zeros((n,n))            # fibres: short bent strokes pressed into the sheet, tiling
for _ in range(2600):
    x,y=r.random(2)*n; t=r.random()*6.28; b=r.normal()*.05; v=r.normal()
    for _s in range(int(8+r.random()*26)): h[int(y)%n,int(x)%n]+=v; x+=np.cos(t); y+=np.sin(t); t+=b
h=z(blur(h,.8,.8))*.55+z(blur(r.normal(size=(n,n)),1.1,1.1))*.45+z(blur(r.normal(size=(n,n)),3,3))*.5
li=z((h-np.roll(h,1,0))+(h-np.roll(h,1,1)))       # lit from the upper left
c=z(blur(r.normal(size=(n,n)),50,50)); g=z(blur(r.normal(size=(n,n)),14,14))
L=li*3.4+c*1.3+g*.9
im=np.stack([238+L+c*.5,240+L,241+L-c*.5],-1)
Image.fromarray(np.clip(im,0,255).astype('uint8')).save('./assets/props/academia-paper.webp',quality=88,method=6)
