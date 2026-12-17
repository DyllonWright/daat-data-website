from PIL import Image
import os
B='./_art-build/agentB/r/';O='assets/props/'
os.makedirs(O,exist_ok=True)
for src,dst,q,size in (('cassette','exodus-cassette',86,None),('reela','exodus-reel-a',84,None),('reelb','exodus-reel-b',84,None),('housing','exodus-housing',84,None),('clip','exit-clip',86,None),('tape','exit-tape',84,None),('stamp','exit-stamp',86,None),('manila','exit-manila',74,None),('paper','exit-paper',76,None),('desk','exit-desk',70,None),('sign-tape','exodus-sign-tape',84,None),('sign-protocol','exodus-sign-protocol',84,None),('sign-drum','exodus-sign-drum',84,None),('sign-void','exodus-sign-void',84,None)):
    if not os.path.exists(B+src+'.png'): print('missing',src); continue
    i=Image.open(B+src+'.png'); i.save(O+dst+'.webp',quality=q,method=6); print(dst,i.size,os.path.getsize(O+dst+'.webp')//1024,'KB')
    if src=='desk':
        w,h=i.size; c=i.crop((w//2-600,0,w//2+600,h)).resize((800,2000),Image.LANCZOS); c.save(O+'exit-desk-small.webp',quality=70,method=6); print('small',os.path.getsize(O+'exit-desk-small.webp')//1024)
