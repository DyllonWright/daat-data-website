# turns finished renders into the site's props
from PIL import Image
import os,sys
D='./assets/props/';os.makedirs(D,exist_ok=True)
def sv(i,n,q): i.save(D+n,'WEBP',quality=q,method=6,alpha_quality=90);print(n,i.size,os.path.getsize(D+n)//1024,'KB')
for s in('compass','eye','links'):
    for e in('','-east'):
        if os.path.exists(f'F_{s}{e}.png'): sv(Image.open(f'F_{s}{e}.png').convert('RGB'),f'contact-{s}{e}.webp',86)
for k,n in(('smug','patronage-saturn-smug'),('cool','patronage-saturn-cool'),('shock','404-saturn')):
    if os.path.exists(f'F_s_{k}.png'): sv(Image.open(f'F_s_{k}.png'),n+'.webp',86)
for c in('btc','eth','sol'):
    f=[f'cf/{c}_{i:02d}.png' for i in range(24)]
    if all(map(os.path.exists,f)):
        M=Image.new('RGBA',(2400,1600))
        for i,p in enumerate(f): M.paste(Image.open(p),(i%6*400,i//6*400))
        sv(M,f'patronage-{c}.webp',82)
for c in('red','blue'):
    f=[f'pf/{c}_{i:02d}.png' for i in range(40)]
    if all(map(os.path.exists,f)):
        M=Image.new('RGB',(5120,2400))
        for i,p in enumerate(f): M.paste(Image.open(p).convert('RGB'),(i%8*640,i//8*480))
        sv(M,f'404-pill-{c}.webp',80)
