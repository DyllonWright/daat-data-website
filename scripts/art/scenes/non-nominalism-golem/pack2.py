from PIL import Image
import numpy as np, os
D='out/'; O='./assets/props/'
def save(im,name,q): im.save(O+name+'.webp',quality=q,method=6); print(name,im.size,os.path.getsize(O+name+'.webp')//1024,'KB')
L=Image.LANCZOS
for k in ('paper','vellum','marble','clay'):
    if os.path.exists(D+'age_'+k+'.png'): save(Image.open(D+'age_'+k+'.png').resize((2048,614),L),'non-nominalism-'+k,80)
if os.path.exists(D+'age_soil.png'):
    a=np.asarray(Image.open(D+'age_soil.png').convert('RGB').resize((2048,1024),L)).astype(float)
    m=160; w=np.linspace(0,1,m)[None,:,None]; b=a[:,:-m].copy(); b[:,:m]=a[:,:m]*w+a[:,-m:]*(1-w)      # crossfade, so the earth repeats without a seam
    w=np.linspace(0,1,m)[:,None,None]; c=b[:-m].copy(); c[:m]=b[:m]*w+b[-m:]*(1-w)
    save(Image.fromarray(c.clip(0,255).astype('uint8')).resize((1600,732),L),'non-nominalism-soil',72)
if os.path.exists(D+'age_cores.png'): save(Image.open(D+'age_cores.png').resize((2016,582),L),'non-nominalism-cores',86)
if os.path.exists(D+'age_clip.png'): save(Image.open(D+'age_clip.png').resize((648,298),L),'academia-clip',88)
save(Image.open(D+'niche.png').resize((1120,1255),L),'golem-niche',86)
