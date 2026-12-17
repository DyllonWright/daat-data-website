from PIL import Image
import numpy as np, os
R='./assets/props/'
def out(m,o,q):
    m.save(R+o,quality=q,method=6);print(o,m.size,os.path.getsize(R+o)//1024)
def sv(n,o,q,a=True):
    out(Image.open(f'px/{n}_100.png').convert('RGBA' if a else 'RGB'),o,q)
# the vellum repeats: flatten its lighting, then cross-fade each edge into the other
v=np.asarray(Image.open('px/vellum_100.png').convert('RGB')).astype(float)
from scipy.ndimage import gaussian_filter
low=np.stack([gaussian_filter(v[...,i],260,mode='reflect') for i in range(3)],-1);v=v-low*.8+v.mean((0,1))*.8
def wrap(a,n,ax):
    a=np.moveaxis(a,ax,0);L=a.shape[0]-n;t=np.linspace(0,1,n)[:,None,None];t=t*t*(3-2*t);o=a[:L].copy();o[:n]=a[:n]*t+a[L:]*(1-t);return np.moveaxis(o,0,ax)
v=wrap(wrap(v,400,0),400,1);out(Image.fromarray(v.clip(0,255).astype('uint8')),'transcripture-vellum.webp',78)
sv('wood','transcripture-desk.webp',80);sv('candle','transcripture-candle.webp',88);sv('hide','transcripture-hide.webp',64,False);sv('ledge','transcripture-ledge.webp',86)
sv('dish','synchromesh-dish.webp',82);sv('gear','synchromesh-gear.webp',84);sv('medal','synchromesh-medals.webp',88);sv('knob','synchromesh-knob.webp',88)
