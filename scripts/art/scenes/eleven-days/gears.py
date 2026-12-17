# the back of the dial: a train of corroded bronze gears under a plate with two spiral tracks
# units as dial.py: the housing spans 3.2. Every gear renders alone, from above, under an even light, so it can turn on the page.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import bmesh
M=.0105
GEARS={'a':(64,.05,4),'b':(40,.05,4),'c':(24,.05,0),'d':(26,.05,0),'e':(20,.05,0),'f':(36,.05,3)}
def bronze(name,green=.5,sc=1.,extra=None,seed=0.,dark=1.):
    """sea-corroded bronze: brown metal, black crust, green-blue bloom in the hollows, rubbed high spots"""
    n=N(name);mp=n.add('ShaderNodeMapping');mp.inputs['Location'].default_value=(seed*3.1,seed*1.7,seed);n.put(n.obj,mp.inputs[0]);P=mp.outputs[0]
    big=n.noise(2.1*sc,9,.64,P);mid=n.noise(7*sc,8,.68,P);fin=n.noise(38*sc,7,.72,P);pit=n.noise(16*sc,6,.75,P)
    metal=n.ramp(mid,(.28,tuple(q*dark for q in(.018,.010,.006))),(.5,tuple(q*dark for q in(.085,.042,.018))),(.72,tuple(q*dark for q in(.36,.185,.070))))
    pat=n.ramp(fin,(.3,(.008,.040,.038)),(.52,(.028,.125,.110)),(.75,(.12,.30,.255)))
    ao=n.add('ShaderNodeAmbientOcclusion',samples=12);ao.inputs['Distance'].default_value=.10
    hol=n.math('MULTIPLY',n.math('SUBTRACT',1.,ao.outputs['AO']),.55)
    mk=n.add('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP');n.put(n.math('ADD',n.math('ADD',n.math('MULTIPLY',big,.62),n.math('MULTIPLY',pit,.38)),hol),mk.inputs[0]);mk.inputs[1].default_value=.62-green*.30;mk.inputs[2].default_value=.74-green*.26
    f=mk.outputs[0];col=n.mixc(f,metal,pat);crust=n.ramp(pit,(.36,(1,1,1)),(.43,(0,0,0)));col=n.mixc(n.math('MULTIPLY',crust,.75),col,(.012,.011,.009))
    nm=n.bump(pit,.55,.035/sc);nm=n.bump(fin,.45,.012/sc,nm)
    if extra:
        g=extra(n);col=n.mixc(n.math('MULTIPLY',g,.92),col,(.006,.007,.006));nm=n.bump(n.math('SUBTRACT',1.,g),1.,.012,nm)
    n.put(col,n.b.inputs['Base Color']);n.put(n.math('MULTIPLY',n.math('SUBTRACT',1.,f),.92),n.b.inputs['Metallic'])
    n.put(n.math('ADD',n.math('MULTIPLY',f,.38),n.math('ADD',.30,n.math('MULTIPLY',fin,.25))),n.b.inputs['Roughness']);n.put(nm,n.b.inputs['Normal']);return n.m
def solid(name,outer,holes,h,mat,z=0,bev=.004):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='2D';c.fill_mode='BOTH';c.extrude=h/2;c.bevel_depth=bev;c.bevel_resolution=2;c.offset=-bev
    for pts in [outer]+holes:
        s=c.splines.new('POLY');s.points.add(len(pts)-1);s.use_cyclic_u=True
        for p,(x,y) in zip(s.points,pts):p.co=(x,y,0,1)
    o=bpy.data.objects.new(name,c);c.materials.append(mat);S.collection.objects.link(o);o.location.z=z;return o
def gear(name,n,h,spokes,mat,z=0):
    rnd=random.Random(n);r=M*n;add=.0125;p=[]
    for i in range(n):                                     # sixty-degree teeth, each filed by hand: no two match
        t=2*math.pi*i/n;w=math.pi/n;j=lambda q:rnd.uniform(-q,q)
        for a,q in((-.93+j(.05),r-add+j(.0018)),(-.10+j(.05),r+add*.96+j(.0022)),(.10+j(.05),r+add*.96+j(.0022)),(.93+j(.05),r-add+j(.0018))):p.append((q*math.cos(t+a*w),q*math.sin(t+a*w)))
    H=[]
    if spokes:
        ri,ro=r*.30,r*.80;hw=r*.065
        for k in range(spokes):
            a0,a1=2*math.pi*k/spokes,2*math.pi*(k+1)/spokes;q=[]
            for s in range(25):
                d=math.asin(hw/ro);t=a0+d+(a1-a0-2*d)*s/24;q.append((ro*math.cos(t),ro*math.sin(t)))
            for s in range(13):
                d=math.asin(min(.9,hw/ri));t=a1-d-(a1-a0-2*d)*s/12;q.append((ri*math.cos(t),ri*math.sin(t)))
            H.append(q[::-1])
    solid(name,p,H,h,mat,z)
    B=bronze('hub'+name,.25,2.,seed=n*.7)
    washer('collar'+name,max(.06,r*.2),.034,.05,B,loc=(0,0,z+h/2+.015));sq=.030
    solid('pin'+name,[(sq,sq),(-sq,sq),(-sq,-sq),(sq,-sq)],[],.09,bronze('pin'+name,.1,3.,seed=n),z+h/2+.03)
    for k in range(3):
        t=k*2*math.pi/3+.5;q=max(.06,r*.2)*.74;ball((q*math.cos(t),q*math.sin(t),z+h/2+.042),.008,B,seg=14)
which=ARG[0]
if which=='hand':
    setup(560 if FINAL else 300,64 if FINAL else 34,200);world(top=(.9,.86,.78),hor=(.10,.10,.11),low=(0,0,0),k=.75);cam((.19,0,10),(.19,0,0),ortho=.56)
    for k in range(8):t=k*math.pi/4;area((2.6*math.cos(t),2.6*math.sin(t),1.5),60,.8,(1,.90,.75))
    m=bronze('hand',-.1,3.,seed=2,dark=2.2);solid('hand',[(-.075,-.012),(-.075,.012),(-.02,.010),(.30,.0065),(.33,.018),(.425,0),(.33,-.018),(.30,-.0065),(-.02,-.010)],[],.02,m);washer('c',.036,.012,.035,m)
    render('gear-hand')
elif which in GEARS:
    n,h,sp=GEARS[which];r=M*n+.03;px=int(2*r/3.2*1320*1.25) if FINAL else int(2*r/3.2*900)
    setup(px,px,200 if FINAL else 40,look='AgX - Medium High Contrast');world(top=(.9,.86,.78),hor=(.10,.10,.11),low=(0,0,0),k=.75);cam((0,0,10),ortho=2*r)
    for k in range(8):
        t=k*math.pi/4;area((2.6*math.cos(t),2.6*math.sin(t),1.5),44,.8,(1,.90,.75))
    gear(which,n,h,sp,bronze('g'+which,{'a':.42,'b':.12,'c':.62,'d':.5,'e':.3,'f':.66}[which],1.5,seed=n*.31,dark=1.25))
    render('gear-'+which)
else:
    W=1650 if FINAL else 620;setup(W,W,240 if FINAL else 48);world(k=.35);cam((0,0,14),ortho=3.2)
    area((4.6,4.4,3.2),1250,1.1,(1,.82,.58));area((-5,-2,3.4),75,3,(.45,.68,1));area((-.5,5,2.2),120,4,(1,.92,.78),shape=.5)
    UP,LO=(.55,.565),(.55,-.565)
    if which=='base':
        def cuts(n):
            r,a,z=n.polar();return n.math('MAXIMUM',n.band(r,1.366,1.371,.0015),n.math('MAXIMUM',n.band(r,1.452,1.458,.0015),n.math('MULTIPLY',n.ticks(a,r,180,.004),n.band(r,1.371,1.452,.002))))
        lathe('outer',[(1.23,-.2),(1.23,.05),(1.24,.075),(1.262,.088),(1.285,.075),(1.3,.05),(1.312,.046),(1.47,.046),(1.482,.06),(1.492,.085),(1.515,.105),(1.54,.098),(1.556,.07),(1.56,.02),(1.56,-.2)],bronze('limb',.40,1.2,cuts,2.),segs=720,smooth=30)
        lathe('floor',[(1.24,-.2),(.0,-.2)],bronze('floor',.5,1.,seed=5,dark=.45),segs=128)
        for x,y in((-.95,.62),(-1.1,-.28),(-.2,1.08),(-.12,-1.1)):ball((x,y,-.19),.035,bronze('rv%f'%x,.3,3.,seed=x),seg=20)
    else:                                                  # the broken top plate, with its two spiral tracks
        def track(cx,cy,turns,cells):
            def f(n):
                x=n.add('ShaderNodeSeparateXYZ');n.put(n.obj,x.inputs[0]);X=n.math('SUBTRACT',x.outputs[0],cx);Y=n.math('SUBTRACT',x.outputs[1],cy)
                r=n.math('SQRT',n.math('ADD',n.math('MULTIPLY',X,X),n.math('MULTIPLY',Y,Y)));a=n.math('ARCTAN2',Y,X)
                pit=(.425-.165)/(turns+1);u=n.math('ADD',n.math('DIVIDE',a,2*math.pi),.5)                 # 0..1 round the dial
                s=n.math('SUBTRACT',n.math('DIVIDE',n.math('SUBTRACT',r,.165),pit),u)                 # whole numbers fall on the groove
                fr=n.math('PINGPONG',n.math('ADD',s,100.),.5);line=n.math('LESS_THAN',fr,.07)
                inside=n.math('MULTIPLY',n.math('GREATER_THAN',s,-.07),n.math('LESS_THAN',s,turns+.07))
                per=cells/turns;wh=n.math('FLOOR',s);c=n.math('PINGPONG',n.math('ADD',n.math('MULTIPLY',n.math('ADD',wh,u),per),100.),.5)
                d=n.math('MULTIPLY',n.math('DIVIDE',c,per),n.math('MULTIPLY',r,2*math.pi));cell=n.math('MULTIPLY',n.math('LESS_THAN',d,.0019),n.math('LESS_THAN',n.math('FRACT',n.math('ADD',s,100.)),2.))
                return n.math('MULTIPLY',n.math('MAXIMUM',line,cell),inside)
            return f
        def both(n):return n.math('MAXIMUM',track(*UP,5,235)(n),track(*LO,4,223)(n))
        mat=bronze('plate',.34,1.25,both,9.,dark=1.15);rnd=random.Random(4);pts=[]
        # right edge follows the housing; the left edge broke off long ago
        for i in range(61):
            t=math.radians(-72+144*i/60);pts.append((1.215*math.cos(t),1.215*math.sin(t)))
        edge=[(.23,1.17),(.10,.98),(.125,.80),(.055,.60),(.10,.42),(.19,.25),(.31,.16),(.43,.125),(.60,.14),(.70,.06),(.685,-.07),(.58,-.145),(.40,-.12),(.27,-.17),(.15,-.28),(.09,-.45),(.06,-.62),(.12,-.80),(.08,-.95),(.21,-1.17)]
        for (x0,y0),(x1,y1) in zip(edge,edge[1:]):
            for k in range(9):
                t=k/9;q=.011;pts.append((x0+(x1-x0)*t+rnd.uniform(-q,q),y0+(y1-y0)*t+rnd.uniform(-q,q)))
        pts.append(edge[-1])
        hole=lambda c,r:[(c[0]+r*math.cos(-2*math.pi*i/48),c[1]+r*math.sin(-2*math.pi*i/48)) for i in range(48)]
        solid('plate',pts,[hole(UP,.05),hole(LO,.05)],.035,mat,.02,.006)
        for c in(UP,LO):washer('boss%f'%c[1],.085,.03,.03,bronze('bs%f'%c[1],.15,3.,seed=c[1]),loc=(*c,.05))
        for x,y in((1.1,.32),(1.1,-.32),(.30,1.08),(.30,-1.08)):ball((x,y,.04),.026,bronze('r%f%f'%(x,y),.2,3.,seed=x+y),seg=20)
    render('gear-'+which)
