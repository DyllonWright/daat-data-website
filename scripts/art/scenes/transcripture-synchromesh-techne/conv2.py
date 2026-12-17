from PIL import Image;import numpy as np,os
R='./assets/props/'
def out(m,n,q):m.save(R+n,quality=q,method=6);print(n,m.size,os.path.getsize(R+n)//1024)
for n in('balance','lookback','logger'):
    m=Image.open(f'px/{n}_100.png').convert('RGBA');out(m.resize((1960,round(m.height*1960/2240)),1),f'techne-{n}.webp',84)
fr=[]
for i in range(30):
    a=np.asarray(Image.open(f'px/train_100_{i:02d}.png').convert('RGBA')).astype(float);h,w=a.shape[:2]
    y,x=np.mgrid[0:h,0:w];d=np.minimum(np.minimum(x,w-1-x)/60,np.minimum(y,h-1-y)/50).clip(0,1);d=d*d*(3-2*d)
    # only the shadow fades toward the frame; the metal keeps its edge
    dark=(a[...,:3].max(-1)<26)|(a[...,3]<250);a[...,3]*=np.where(dark,d,1);fr.append(Image.fromarray(a.clip(0,255).astype('uint8')))
out(fr[0],'techne-train.webp',88)
W,H=520,338;c=Image.new('RGBA',(W*5,H*6))
for i,f in enumerate(fr):c.paste(f.resize((W,H),1),(i%5*W,i//5*H))
out(c,'techne-train-turn.webp',74)
