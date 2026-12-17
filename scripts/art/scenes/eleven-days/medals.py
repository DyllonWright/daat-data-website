import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
M=json.load(open(HERE+'/motifs.json'));keys=list(M) if FINAL else ['erisian','mayan','pataphysical']
setup(480 if FINAL else 300,480 if FINAL else 300,220 if FINAL else 40)
world(k=1.2);cam((0,0,10),ortho=2.1)
area((3,3.4,4.2),420,1.5,(1,.82,.58));area((-3.5,-1,3),70,3,(.6,.72,1));area((-.6,3.2,2.2),90,3.4,(1,.93,.8),shape=.5);area((0,-3.6,1.6),60,3,(1,.7,.4),shape=.6)
gold=brass('gold',rough=.24,sc=1.6)
def edge(n):
    r,a,z=n.polar();return n.math('MULTIPLY',n.ticks(a,r,120,.013),n.band(r,.925,.965))
rim=brass('rim',edge,rough=.25,sc=1.6)
wire=brass('wire',rough=.30,warm=1,sc=2.2)
for n in wire.node_tree.nodes:
    if n.type=='VALTORGB' and len(n.color_ramp.elements)==3:
        for e,c in zip(n.color_ramp.elements,((.90,.66,.32),(1,.84,.52),(1,.93,.70))):e.color=(*c,1)
# the coin: rolled rim, milled band, a step down to the enamel
lathe('coin',[(0,-.12),(.96,-.12),(1,-.06),(1,.06),(.985,.10),(.95,.115),(.91,.11),(.885,.085),(.865,.085),(.85,.11),(.825,.12),(.80,.105),(.79,.05),(.78,0),(0,0)],rim,segs=256)
dish=lathe('dish',[(.795,.03),(.7,.045),(.5,.062),(.25,.072),(.001,.075)],gold,segs=256)
random.seed(3)
for i in range(60):
    a=i/60*2*math.pi+random.uniform(-.006,.006);ball((.752*math.cos(a),.752*math.sin(a),.045),.0245*random.uniform(.93,1.05),gold,seg=16)
for k in keys:
    dish.data.materials.clear();dish.data.materials.append(enamel('en'+k,M[k]['c']))
    made=[]
    for line in M[k]['p']:
        cu=bpy.data.curves.new('l','CURVE');cu.dimensions='3D';cu.bevel_depth=.044;cu.bevel_resolution=5;cu.use_fill_caps=True
        closed=len(line)>4 and math.dist(line[0],line[-1])<.6
        pts=line[:-1] if closed else line;sp=cu.splines.new('POLY');sp.points.add(len(pts)-1);sp.use_cyclic_u=closed
        for p,(x,y) in zip(sp.points,pts):
            X,Y=(x-50)/50*.66,-(y-50)/50*.66;p.co=(X,Y,.078-.04*(X*X+Y*Y)+.006,1)
        o=bpy.data.objects.new('l',cu);S.collection.objects.link(o);cu.materials.append(wire);made.append(o)
        if not closed:
            for q in(pts[0],pts[-1]):
                X,Y=(q[0]-50)/50*.66,-(q[1]-50)/50*.66;made.append(ball((X,Y,.082-.04*(X*X+Y*Y)),.0455,wire,seg=20))
    render('medal-'+k)
    for o in made:bpy.data.objects.remove(o)
