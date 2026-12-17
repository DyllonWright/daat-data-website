import sys,os
from PIL import Image
P='./assets/props/'
M={'press-autumn':('poetry-autumn',1000),'press-spring':('poetry-spring',1000),'press-summer':('poetry-summer',1000),'press-winter':('poetry-winter',1000),'wheel':('thoughts-wheel',1600)}
for i in(1,2,3):M[f'rock-{i}']=(f'horrible-rock-{i}',1200)
for d in('black','bone'):
    for s in'fb':M[f'tee-{d}-{s}']=(f'horrible-tee-{d}-{s}',800)
for k in sys.argv[1:]:
    n,w=M[k];a=Image.open(k+'.png').convert('RGBA')
    if a.width>w:a=a.resize((w,a.height*w//a.width),Image.LANCZOS)
    a.save(P+n+'.webp',quality=86,method=6,alpha_quality=90);print(n,a.size,os.path.getsize(P+n+'.webp')//1024,'KB')
