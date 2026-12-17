# a folded letter, closed under wax, its seal a ringed planet
import sys,os;sys.path.insert(0,os.path.dirname(__file__));from lib import *
import random;random.seed(3)
m,t,b,v=new('vellum');f=noise(t,v,3.0,10,.7,.4);c=ramp(t,f,(.3,(.50,.39,.25)),(.55,(.74,.63,.46)),(.75,(.83,.74,.58)))
fb=N(t,'TexWave');fb.inputs['Scale'].default_value=34;fb.inputs['Distortion'].default_value=5;fb.inputs['Detail'].default_value=4;t.links.new(v,fb.inputs['Vector'])
c=mix(t,.10,c,fb.outputs['Color'],'MULTIPLY');g=N(t,'NewGeometry');c=mix(t,ramp(t,g.outputs['Pointiness'],(.47,1.),(.50,0.)),c,(.30,.20,.10))
t.links.new(c,b.inputs['Base Color']);b.inputs['Roughness'].default_value=.78;b.inputs['Subsurface Weight'].default_value=.06;b.inputs['Subsurface Radius'].default_value=(.2,.12,.06);bump(t,b,noise(t,v,60,8,.8),.22,.012)
slate=stone('slate',(.006,.018,.022),(.022,.060,.068),(.20,.34,.36),.6,.012,0.,.62,vmix=.35);P0=plane(40,slate)
W,H=2.1,1.42
def sheet(P,z,lift,seed,th=.018):
    """a fold of heavy paper: the outline P filled with a soft hand-bent surface"""
    bm=bmesh.new();V=[bm.verts.new((x,y,0)) for x,y in P];bm.faces.new(V);bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=1)
    bmesh.ops.triangulate(bm,faces=bm.faces)
    for _ in range(5): bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=1,use_grid_fill=True)
    for q in bm.verts:
        x,y=q.co.x,q.co.y;q.co.z=z+lift(x,y)+.010*math.sin(x*2.3+seed)*math.cos(y*2.9-seed)+.004*math.sin(x*7+y*5+seed)
    me=bpy.data.meshes.new('s');bm.to_mesh(me);bm.free();o=obj(me,m,60);s=o.modifiers.new('t','SOLIDIFY');s.thickness=th;return o
sheet([(-W,-H),(W,-H),(W,H),(-W,H)],.05,lambda x,y:0,1)
sheet([(-W,-H),(-W,H),(-.08,.02)],.085,lambda x,y:.035*max(0,(x+W)/W),2);sheet([(W,-H),(W,H),(.10,.0)],.085,lambda x,y:.035*max(0,(W-x)/W),3)
sheet([(-W,-H),(W,-H),(.18,.20),(-.12,.21)],.125,lambda x,y:.05*max(0,(y+H)/H),4)
sheet([(-W,H),(W,H),(.22,-.40),(.0,-.50),(-.24,-.39)],.175,lambda x,y:.055*max(0,(H-y)/(H+.5)),5)
# the seal: wax that ran, then took a planet under the thumb of a press
w_,t,b,v=new('wax');c=ramp(t,noise(t,v,4,8,.6,.5),(.3,(.010,.085,.095)),(.7,(.030,.20,.215)));t.links.new(c,b.inputs['Base Color']);b.inputs['Roughness'].default_value=.24;b.inputs['Coat Weight'].default_value=.4;b.inputs['Subsurface Weight'].default_value=.25;b.inputs['Subsurface Radius'].default_value=(.05,.14,.14);bump(t,b,noise(t,v,9,6,.6),.12,.02)
import numpy as np
n=640;X=np.linspace(-.72,.72,n);gx,gy=np.meshgrid(X,X);r=np.hypot(gx,gy);a=np.arctan2(gy,gx)
edge=.53+.028*np.sin(a*3+1)+.020*np.sin(a*5+2)+.012*np.sin(a*9)+.055*np.exp(-((a+1.9)/.23)**2)
sm=lambda p,q,x:(lambda k:k*k*(3-2*k))(np.clip((x-p)/(q-p),0,1))
z=.15*np.sqrt(np.clip(1-(r/edge)**6,0,1))
press=sm(.425,.395,r);z-=.062*press;z+=.014*np.exp(-((r-.365)/.010)**2)
th=math.radians(17);ux=gx*math.cos(th)+gy*math.sin(th);uy=-gx*math.sin(th)+gy*math.cos(th)
ball=np.sqrt(np.clip(.175**2-r**2,0,None));rg=np.hypot(ux/.315,uy/.095);front=(uy<0)|(r>.175)
z+=np.maximum(ball*.40,0)*press
for q,wd in((1.0,.055),(.83,.030)): z+=np.where(front,.030*np.exp(-((rg-q)/wd)**2),0)*press
keep=r<edge*.998;idx=-np.ones(r.shape,int);idx[keep]=np.arange(keep.sum());q=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],-1).reshape(-1,4);q=q[(q>=0).all(1)]
me=bpy.data.meshes.new('w');me.from_pydata(np.stack([gx[keep],gy[keep],z[keep]],1).tolist(),[],q.tolist());o=obj(me,w_,0);o.matrix_world=Matrix.Translation((.0,-.34,.225))@Matrix.Rotation(math.radians(-8),4,'Z')
R=Matrix.Rotation(math.radians(13),4,'Z')
for o in list(S.collection.objects):
    if o is not P0: o.matrix_world=R@o.matrix_world
world((.4,.75,.8),.035)
area((-4.4,3.0,3.1),400,1.3,(1,.80,.55));area((4.8,-1.5,2.6),50,1.6,(.45,.9,1.));skip(area((1,4.5,5),40,.5,(1,.95,.85),sy=4),P0)
camera((1.9,-6.6,7.3),(.0,-.05,.0),60)
render(1400,1000,OUT,exp=.15)
