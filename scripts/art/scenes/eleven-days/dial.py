import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
# units: the live SVG's own, divided by 100. The chart draws signs at .96-1.22 and bodies at .62-.96.
W=1480 if FINAL else 620;setup(W,W,260 if FINAL else 48)
world(k=.5);cam((0,0,14),ortho=3.2)
area((4.2,4.6,4.6),1350,1.5,(1,.80,.54));area((-5,-2,4),70,4,(.5,.66,1));area((-.5,5,2.6),160,5,(1,.92,.78),shape=.5);area((0,-5,2),80,5,(1,.65,.36),shape=.6)
def limb(n):
    r,a,z=n.polar();g=None
    for cnt,w,r0,r1 in((360,.0032,1.425,1.455),(72,.0052,1.405,1.455),(36,.0075,1.375,1.455)):
        t=n.math('MULTIPLY',n.ticks(a,r,cnt,w),n.band(r,r0,r1,.002));g=t if g is None else n.math('MAXIMUM',g,t)
    for q in(1.368,1.461,1.325):g=n.math('MAXIMUM',g,n.band(r,q-.0022,q+.0022,.0015))
    # a leaf-and-dart border cut by hand: slightly uneven arcs
    f=n.math('PINGPONG',n.math('ADD',n.math('MULTIPLY',a,96/(2*math.pi)),1000.),.5)
    arc=n.math('ADD',1.333,n.math('MULTIPLY',n.math('SINE',n.math('MULTIPLY',f,math.pi)),.026))
    d=n.math('ABSOLUTE',n.math('SUBTRACT',r,arc));return n.math('MAXIMUM',g,n.math('LESS_THAN',d,.0026))
B=brass('limb',limb,rough=.27,sc=1.1,dist=.012);G=brass('plain',rough=.22,sc=1.6)
def fine(n):
    r,a,z=n.polar();return n.math('MAXIMUM',n.math('MULTIPLY',n.ticks(a,r,180,.003),n.band(n.math('FRACT',n.math('MULTIPLY',r,18.)),.35,.8,.03)),0.)
R=brass('rings',fine,rough=.2,sc=1.8,dist=.008)
lathe('outer',[(1.23,-.1),(1.23,.05),(1.24,.075),(1.262,.088),(1.285,.075),(1.3,.05),(1.312,.046),(1.47,.046),(1.482,.06),(1.492,.085),(1.515,.105),(1.54,.098),(1.556,.07),(1.56,.02),(1.56,-.1)],B,segs=720,smooth=30)
# midnight glass enamel under the live chart
n=N('night');r,a,z=n.polar();v=n.noise(2.4,8,.62);col=n.ramp(v,(.3,(.0015,.003,.012)),(.75,(.008,.018,.06)));sp=n.add('ShaderNodeTexVoronoi');sp.inputs['Scale'].default_value=34;n.put(n.obj,sp.inputs['Vector'])
star=n.math('MULTIPLY',n.math('LESS_THAN',sp.outputs['Distance'],.085),n.math('GREATER_THAN',n.noise(9,2),.56));n.put(n.mixc(star,col,(1,.74,.36)),n.b.inputs['Base Color'])
n.b.inputs['Roughness'].default_value=.5;n.b.inputs['Coat Weight'].default_value=1;n.b.inputs['Coat Roughness'].default_value=.07
n.put(n.bump(n.noise(2.6,3),.12,.03),n.b.inputs['Coat Normal'])
lathe('plate',[(1.24,0),(.6,0)],n.m,segs=256)
washer('mid',.968,.952,.03,G,loc=(0,0,.004));washer('in',.632,.606,.10,G,loc=(0,0,.02))
# the well: eleven nested rings stepping down to a marble moon
for i in range(11):
    ro=.600-i*.0335;washer('r%d'%i,ro,ro-.027,.06,R if i%2 else G,loc=(0,0,.015-i*.016),rot=(0,0,i*.7))
ball((0,0,-.06),.222,marble('moon',sc=2.6))
for i in range(12):
    t=i*math.pi/6;ball((1.5*math.cos(t)*.0+1.262*math.cos(t),1.262*math.sin(t),.085),.02,G,seg=20)
render('dial')
