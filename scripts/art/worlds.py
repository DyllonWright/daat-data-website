import numpy as np,torch,torch.nn.functional as F,os,sys
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
N='../nasa/';R='../../assets/'
W,H=4096,2048;dev='cuda'
g=torch.Generator(dev).manual_seed(11)
def load(f):
    im=Image.open(f).convert('RGB').resize((W,H),Image.LANCZOS)
    return torch.from_numpy(np.asarray(im,np.float32)/255).to(dev)
lat=(.5-(torch.arange(H,device=dev)+.5)/H)*torch.pi;lon=(torch.arange(W,device=dev)+.5)/W*2*torch.pi
X=torch.cos(lat)[:,None]*torch.cos(lon);Z=torch.cos(lat)[:,None]*torch.sin(lon);Y=torch.sin(lat)[:,None].expand(H,W)
G=torch.rand((64,64,64),generator=g,device=dev)
def noise(f,o=5,sy=1.,off=0):
    out=0;a=.5
    for k in range(o):
        p=[(c*f*s*2**k+80.5+off+k*7.3)for c,s in((X,1.),(Y,sy),(Z,1.))]
        i=[q.floor().long()for q in p];t=[q-j for q,j in zip(p,i)];t=[q*q*(3-2*q)for q in t];v=0
        for b in range(8):
            d=(b&1,b>>1&1,b>>2&1);w=1
            for e in range(3):w=w*(t[e]if d[e]else 1-t[e])
            v=v+w*G[(i[0]+d[0])%64,(i[1]+d[1])%64,(i[2]+d[2])%64]
        out=out+a*v;a*=.5
    return out/(1-.5**o)
def lum(a):return (a*torch.tensor([.35,.5,.15],device=dev)).sum(-1)
def C(*h):return [torch.tensor([int(x[j:j+2],16)/255 for j in(0,2,4)],device=dev)for x in h]
def ramp(t,cols):
    c=torch.stack(C(*cols));n=len(cols)-1;x=t.clamp(0,1)*n;i=x.floor().long().clamp(0,n-1);f=(x-i)[...,None]
    return c[i]*(1-f)+c[i+1]*f
def norm(l,lo=.02,hi=.98):
    s=l[::8,::8].flatten();a,b=torch.quantile(s,lo),torch.quantile(s,hi);return((l-a)/(b-a))
def blur(l,s):
    k=int(s*3)*2+1;x=torch.arange(k,device=dev)-k//2;w=torch.exp(-x**2/(2*s*s));w/=w.sum();t=l[None,None]
    t=F.conv2d(F.pad(t,(k//2,k//2,0,0),mode='circular'),w.view(1,1,1,-1));return F.conv2d(F.pad(t,(0,0,k//2,k//2),mode='replicate'),w.view(1,1,-1,1))[0,0]
def crisp(l,s=3,k=.9):return l+(l-blur(l,s))*k
def warp(a,dx,dy):
    gx=((torch.arange(W,device=dev)+.5)[None]+dx)%W;gy=((torch.arange(H,device=dev)+.5)[:,None]+dy).clamp(0,H-1)
    p=F.pad(a.permute(2,0,1)[None],(2,2,0,0),mode='circular')
    gr=torch.stack([(gx+2)/(W+4)*2-1,gy/H*2-1],-1)[None].float()
    return F.grid_sample(p,gr,mode='bicubic',padding_mode='border',align_corners=False)[0].permute(1,2,0)
def save(s,a,q=74):
    im=Image.fromarray((a.clamp(0,1)*255).byte().cpu().numpy());im.save(R+f'worlds/{s}.webp',quality=q,method=6)
    im.resize((2048,1024),Image.LANCZOS).save(R+f'worlds/{s}-small.webp',quality=64,method=6)
    print(s,[os.path.getsize(R+f'worlds/{s}{t}.webp')//1024 for t in('','-small')],flush=True)
old=lambda s:torch.from_numpy(np.asarray(Image.open(R+f'hub/planet-{s}.jpg').convert('RGB').resize((W,H),Image.BICUBIC),np.float32)/255).to(dev)
want=sys.argv[1:]or['exit-interview','eleven-days','thoughts','transcripture','horrible-ideas','non-nominalism','synchromesh','poetry','exodus','contact','contact-sky','faq','patronage','privacy','techne']
mars=load(N+'8k_mars.jpg');ml=crisp(lum(mars));mt=norm(ml);moon=norm(crisp(lum(load(N+'8k_moon.jpg'))),.01,.99);jup=load(N+'8k_jupiter.jpg')
fine=noise(150,3)-.5
if'exit-interview'in want:
    a=ramp(mt*.9+.05*fine,['1a0b08','5a2113','a8431f','d9733c','f2b987'])
    rng=np.random.default_rng(5)   # the censor's bars, cut clean
    for _ in range(19):
        x,y,w,h=int(rng.random()*W),int((.12+.76*rng.random())*H),int(150+rng.random()*750),int(9+rng.random()*13)
        a[y:y+h,torch.arange(x,x+w,device=dev)%W]=.012
    save('exit-interview',a)
if'eleven-days'in want:
    a=ramp(mt*.95,['160a07','4e2416','95502c','c98552','f2d0aa'])
    d=((lon/(2*torch.pi)*11)%1-.5).abs()/11*W*torch.cos(lat)[:,None].clamp(min=.12)
    a=a*(1-.78*torch.sigmoid((7-d)*1.2))[...,None];save('eleven-days',a)
if'thoughts'in want:
    a=ramp(mt*.95+.04*fine,['1c1433','4b3a78','8d7cc0','c4b6e6','f3eefc']);save('thoughts',a)
if'transcripture'in want:
    q=noise(5,4);dune=torch.sin((Y*150+q*26+noise(14,3)*5));t=.42+.3*(mt-.5)+.1*dune*(.3+q)+.1*fine
    save('transcripture',ramp(t,['6b5330','b3925a','dcc292','f3e6c6','fffaf0']))
if'horrible-ideas'in want:
    save('horrible-ideas',ramp(blur(moon,.8)*.95,['3a1015','8a3238','c9666a','eda19c','ffe4dc']),66)
def gas(extra=0):
    a=jup;f1=noise(6,5,4.);f2=noise(6,5,4.,20)
    a=warp(a,(f1-.5)*70,(f2-.5)*26)          # break smooth bands into weather
    l=lum(a);d=noise(18,5,7.)-.5;d2=noise(60,4,5.)-.5
    return a,norm(crisp(l,4,1.2),.01,.99)+.17*d+.14*d2
if'non-nominalism'in want:
    a,t=gas();save('non-nominalism',ramp(t*.92+.04,['4a2a0c','96601f','cf9238','ecc67c','fdf0cf']))
if'synchromesh'in want:
    dx=torch.zeros(H,W,device=dev);dy=dx.clone()
    for u,v,r,k in[(198,128,64,5.2),(262,142,27,5),(305,120,25,-5),(341,130,22,5),(435,164,20,4),(120,70,26,-4),(60,180,30,4.5),(400,60,30,4),(480,110,22,-4),(160,200,26,4)]:
        px=((torch.arange(W,device=dev)/8-u+256)%512-256)[None];py=(torch.arange(H,device=dev)/8-v)[:,None]
        rr=(px**2+py**2).sqrt()/r;an=k*torch.exp(-rr*rr*2.2);c,s=torch.cos(an),torch.sin(an)
        dx+=((px*c-py*s)-px)*8;dy+=((px*s+py*c)-py)*8
    f1=noise(6,5,3.);f2=noise(6,5,3.,20)
    base=jup.roll(300,1);a=warp(base,dx+(f1-.5)*90,dy+(f2-.5)*50)
    det=(noise(16,5,6.)-.5)[...,None];det=warp(det,dx,dy)[...,0]
    t=norm(crisp(lum(a),4,1.2),.01,.99)+.34*det+.1*(noise(70,3,3.)-.5)
    save('synchromesh',ramp(t*.95+.02,['3a0f06','8c2f0f','c95a22','ee9a56','ffe3b8']))
if'poetry'in want:
    o=old('poetry');m=(o[...,2]-o[...,0]).float();m=blur(m,14);q=noise(26,6)-.5
    lake=torch.sigmoid((m+.10*q-.0)*70)
    veg=mt*.55+.45*noise(9,6);a=ramp(veg+.22*(noise(90,4)-.5),['0c1a0a','24401a','4a6b2a','7f9346','c3bd82'])
    depth=ramp(norm(m),['bfe8dc','7cc9c4','3f9aa6']);shore=(lake*(1-lake)*4)[...,None]
    a=a*(1-lake[...,None])+depth*lake[...,None];a=a*(1-.45*shore)+.45*shore*C('e8e2bd')[0];save('poetry',a)
if'exodus'in want:
    h=0
    for u,v,amp,k in[(130,55,1,120),(430,75,1.1,130),(62,112,.9,140),(255,128,1,135),(308,95,.7,160),(186,167,1.1,124),(312,157,.75,150),(383,190,1,115),(472,147,.6,165),(40,205,.8,140)]:
        la=(.5-v/256)*np.pi;lo=u/512*2*np.pi
        d=torch.arccos((X*np.cos(la)*np.cos(lo)+Y*np.sin(la)+Z*np.cos(la)*np.sin(lo)).clamp(-1,1))+.007*(noise(6,3)-.5)
        h=h+amp*torch.cos(k*d)*torch.exp(-d*3.2)*(.35+d*9).clamp(max=1)
    h=h/1.1+.55*(noise(34,5,1.6)-.5)+.25*(noise(130,3)-.5);big=noise(2.2,4)
    save('exodus',ramp(.40+.36*h+.35*(big-.5),['03101f','0c2d4d','1f5680','5f9cc4','e4f3fb']))

if'contact'in want:
    a=load(N+'8k_earth_daymap.jpg');l=lum(a)[...,None];save('contact',((a-l)*1.12+l)*1.25)
if'contact-sky'in want:
    # Earth's weather, painted once: cloud fields drawn out along a stirred wind,
    # storms wound up in the middle latitudes, clear air over the deserts
    d=lat[:,None]*57.2958
    psi=blur(noise(2.4,3,1.5,3),34)+.05*blur(noise(6.5,3,1.4,17),16)
    u=(torch.roll(psi,-1,0)-torch.roll(psi,1,0))*W/6.283;v=-(torch.roll(psi,-1,1)-torch.roll(psi,1,1))*W/6.283
    v=v/torch.cos(lat)[:,None].clamp(min=.25)
    rng=np.random.default_rng(8);yy,xx=torch.meshgrid(torch.arange(H,device=dev).float(),torch.arange(W,device=dev).float(),indexing='ij')
    for _ in range(16):
        la=rng.choice([-1,1])*rng.uniform(30,62);cy=(.5-la/180)*H;cx=rng.random()*W;r=rng.uniform(50,125)
        sx=((xx-cx+W/2)%W-W/2)*float(np.cos(np.radians(la)));sy=yy-cy;q=torch.exp(-(sx**2+sy**2)/(2*r*r))*(1 if la>0 else -1)*.055
        u=u+sy*q*60/r*8;v=v-sx*q*60/r*8
    fld=torch.stack([norm(noise(3.6,8,1.7,23)),norm(noise(19,6,1.3,41)),norm(noise(60,5,1.,9))],-1)
    for _ in range(26):fld=warp(fld,u*.30,v*.30)
    big,mid,fine=fld.unbind(-1)
    cover=.50+.20*torch.exp(-((d-6)/9)**2)-.20*torch.exp(-((d.abs()-24)/10)**2)+.17*torch.exp(-((d.abs()-52)/16)**2)
    k=big*.62+mid*.30+norm(noise(90,5,1.,55))*.18-.615+(cover-.5)
    k=torch.sigmoid((k-.03)*15)*(.55+.45*torch.sigmoid((mid+.6*fine-.75)*5))
    im=Image.fromarray((k.clamp(0,1)*255).byte().cpu().numpy())
    im.save(R+'worlds/contact-sky.webp',quality=66,method=6);im.resize((1024,512),Image.LANCZOS).save(R+'worlds/contact-sky-small.webp',quality=60,method=6)
    print('contact-sky',os.path.getsize(R+'worlds/contact-sky.webp')//1024)
if'faq'in want:save('faq',ramp(blur(moon,.8)*.95,['15161a','3a3c42','75787f','b5b6ba','eeeeee']),62)
if'patronage'in want:
    l=lum(jup);row=blur(l,3).mean(1,keepdim=True).expand(H,W);det=crisp(l,4,1.3)-blur(l,40)
    f=noise(5,5,14.)-.5;silk=noise(26,5,40.)-.5
    t=norm(row+det*.55)+.14*f+.12*silk+.05*fine;save('patronage',ramp(t*.78+.14,['7d6546','b79b70','d9c49c','efe3c8','fffaf0']))
if'privacy'in want:
    q1,q2=noise(2.6,6,1.4),noise(2.6,6,1.4,9);base=torch.stack([noise(3.4,7,1.7),noise(9,6,1.5,4),noise(9,6,1.5,4)],-1)
    c=warp(base,(q1-.5)*420,(q2-.5)*300);ridge=1-(2*c[...,1]-1).abs()
    t=norm(crisp(c[...,0]*.62+ridge*.30+.10*noise(48,5,1.3),3,1.1))
    save('privacy',ramp(t*.9+.05,['3d5560','6f8f99','a5bfc5','d5e3e4','fbfdfc']))
if'techne'in want:save('techne',load('gears.png'),78)
if'masthead'in want:
    D=R+'masthead/';os.makedirs(D,exist_ok=True)
    def small(s,a):
        Image.fromarray((a.clamp(0,1)*255).byte().cpu().numpy()).resize((384,192),Image.LANCZOS).save(D+s+'.webp',quality=82,method=6);print(s,os.path.getsize(D+s+'.webp'))
    small('earth',load(N+'8k_earth_daymap.jpg')*1.3);small('moon',ramp(moon,['26262a','6b6a6c','a9a6a2','ece8e0']));small('mars',mars*1.15);small('jupiter',jup*1.1)
    small('mercury',ramp(moon.roll(1500,1),['2c2723','6f655b','aa9c8c','e6d9c6']))
    q1,q2=noise(2,5,3.),noise(2,5,3.,9);v=warp(noise(3,6,4.)[...,None].expand(H,W,3),(q1-.5)*900,(q2-.5)*300)[...,0]
    small('venus',ramp(norm(v),['9a6a2c','cf9c50','ecc98a','fff0cf']));small('uranus',ramp(.5+.25*(norm(v)-.5)+.25*(Y),['7ec3cb','a5dde2','d3f5f5']))
    b=blur(lum(jup),6);small('neptune',ramp(norm(b*.6+v*.25),['16266e','2c4fc0','5d86ee','dbe8ff']))
    row=b.mean(1,keepdim=True).expand(H,W);small('saturn',ramp(norm(row)*.8+.1,['8a6430','c79a54','e6c88f','fbeccb']))
    g1=noise(14,6);small('sun',ramp(norm((g1-.5).abs()*-1),['b23a00','f07a10','ffc23a','fff3b8']))
    small('pluto',ramp(moon.roll(2600,1)*.8+.2*noise(3,4),['4a3327','9a7a62','d9c3aa','fff6ea']));small('quasar',ramp(norm(v),['1b3a86','5d96f0','cfe4ff','ffffff']))
