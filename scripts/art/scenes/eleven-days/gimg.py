# gather the train: the web copies, and one proof with every wheel seated
import math,os
from PIL import Image
from PIL import ImageFilter
O='out/';D='./assets/props/eleven-days-gear'
M=.0105;A={'a':(64,-.46,0),'b':(40,-.46,0)}
def off(p,n,q,m,deg):
    x,y=p;d=M*(n+m);t=math.radians(deg);return x+d*math.cos(t),y+d*math.sin(t)
c0=(-.46,0);c=off(c0,64,0,24,0);d=off(c0,40,0,26,95);e=off(c0,40,0,20,-105);f=off(e,20,0,36,-12)
T=[('c',24,c,0,0),('a',64,c0,None,None),('b',40,c0,None,None),('d',26,d,40,95),('e',20,e,40,-105),('f',36,f,20,-12)]
def seat(nj,ni,phi,ti):            # the angle that drops a tooth into a gap
    return 180+phi-( .5-(phi-ti)*ni/360)*360/nj
ang={'a':0,'b':0};ang['c']=seat(24,64,0,0);ang['d']=seat(26,40,95,0);ang['e']=seat(20,40,-105,0);ang['f']=seat(36,20,-12,ang['e'])
rate={'a':1,'b':1,'c':-64/24,'d':-40/26,'e':-40/20,'f':40/36}
if __name__=='__main__':
    tot=0
    for n,sz,q in(('base',1320,74),('plate',1320,80)):
        im=Image.open(O+f'gear-{n}.png').resize((sz,sz),3);im.save(D+f's-{n}.webp',quality=q,method=6);print(n,os.path.getsize(D+f's-{n}.webp')//1024)
    for n in'abcdef':
        im=Image.open(O+f'gear-{n}.png');im.save(D+f'-{n}.webp',quality=80,method=6);print(n,im.size,os.path.getsize(D+f'-{n}.webp')//1024)
    Image.open(O+'gear-hand.png').save(D+'-hand.webp',quality=86,method=6)
    S=1320;k=S/3.2;c=Image.open(O+'gear-base.png').resize((S,S),3)
    for n,t,(x,y),_,_ in sorted(T,key=lambda z:'cafbde'.index(z[0])):
        g=Image.open(O+f'gear-{n}.png');w=round(2*(M*t+.03)*k);g=g.resize((w,w),3).rotate(ang[n],3)
        c.alpha_composite(g,(int(S/2+x*k-w/2),int(S/2-y*k-w/2)))
    c.alpha_composite(Image.open(O+'gear-plate.png').resize((S,S),3));bg=Image.new('RGBA',(S,S),(5,5,5,255));bg.alpha_composite(c);bg.convert('RGB').save(O+'gearproof.png')
    for n,t,(x,y),_,_ in T:print(n,t,round(x,4),round(y,4),round(ang[n]%360,3),round(rate[n],5))
