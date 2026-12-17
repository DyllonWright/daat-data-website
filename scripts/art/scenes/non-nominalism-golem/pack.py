from PIL import Image, ImageFilter
import os
D='./_art-build/agentE/out/'; O='./assets/props/non-nominalism-'
os.makedirs(os.path.dirname(O),exist_ok=True)
def flat(n,bleed=True):
    im=Image.open(D+n+'.png').convert('RGBA')
    c=Image.new('RGB',im.size);
    if bleed:      # push edge colour outward so a mip level never mixes stone with black
        b=im
        for rad in (24,10,4,1.5):
            q=im.convert('RGBa').filter(ImageFilter.GaussianBlur(rad)).convert('RGBA'); a=q.getchannel('A').point(lambda v:255 if v>3 else 0); c.paste(q.convert('RGB'),(0,0),a)
    c.paste(im.convert('RGB'),(0,0),im.getchannel('A').point(lambda v:255 if v>250 else 0)); return c
def save(im,name,q): im.save(O+name+'.webp',quality=q,method=6); print(name,im.size,os.path.getsize(O+name+'.webp')//1024,'KB')
L=Image.LANCZOS
save(flat('front').resize((2048,1024),L),'front',82)
save(flat('amb').resize((1024,512),L),'stone',80)
save(flat('data').resize((2048,1024),L),'relief',86)
save(flat('left').resize((1024,512),L),'left',80)
save(flat('right').resize((1024,512),L),'right',80)
save(flat('top').resize((1024,1024),L),'top',76)
for k in ('slate','clay','ore'): save(Image.open(D+k+'.png').convert('RGB'),k,74)
c=Image.open(D+'cores.png'); save(c,'cores',86)
