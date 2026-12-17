from PIL import Image, ImageFilter
im=Image.open('./_art-build/agentB/r/desk.png').convert('RGB')
import os, numpy as np
a=np.asarray(im).astype(float)/255
l=a.max(2,keepdims=True); k=.55
c=np.where(l>k, k+(1-k)*.55*(1-np.exp(-(l-k)/((1-k)*.55))), l)      # roll the glare off
hot=np.clip((l-.35)/.5,0,1)*np.array([.0,.06,.14])                   # and keep it warm
im=Image.fromarray((np.clip(a/np.maximum(l,1e-4)*c*(1-hot)*1.0,0,1)*255).astype('uint8'))
for n,w,q in (('exit-desk',2560,66),('exit-desk-small',1200,62)):
    o=im if w==2560 else im.resize((w,w*im.height//im.width),Image.LANCZOS)
    p=f'assets/props/{n}.webp'; o.save(p,'WEBP',quality=q,method=6); print(n,o.size,os.path.getsize(p)//1024,'KB')
