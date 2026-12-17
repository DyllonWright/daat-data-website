from PIL import Image
import sys
names=sys.argv[2:];bg=(26,34,44)
ims=[]
for n in names:
    i=Image.open(f'r/{n}.png').convert('RGBA');b=Image.new('RGBA',i.size,(*bg,255));b.alpha_composite(i);b=b.convert('RGB');b.thumbnail((900,700));ims.append(b)
W=1820;x=y=h=0;s=Image.new('RGB',(W,2200),bg)
for i in ims:
    if x+i.width>W:x=0;y+=h+10;h=0
    s.paste(i,(x,y));x+=i.width+10;h=max(h,i.height)
s.crop((0,0,W,y+h)).save(sys.argv[1],quality=90)
