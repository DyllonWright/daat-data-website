import sys,os;sys.path.insert(0,os.path.dirname(__file__));from lib import *
import numpy as np
br=BRASS();ver=stone('verde',(.004,.028,.016),(.020,.105,.058),(.36,.50,.40),.42,.02,.8,.3,vmix=.40)
wht=stone('carrara',(.55,.51,.45),(.84,.80,.73),(.28,.28,.30),.9,.014,.12,.42,sss=.18,vmix=.32)
P0=plane(40,ver,(0,0,-.30))
# two rings, each passing over the other once: the links of a real interlace
C=.8;R=1.5
hx=math.sqrt(R*R-C*C);A0=math.atan2(hx,C)
def ring(cx,sgn):
    prof=[(-.135,-.03),(-.12,.03),(-.085,.05),(-.06,.05),(-.05,.03),(-.035,.03),(-.02,.075),(.02,.075),(.035,.03),(.05,.03),(.06,.05),(.085,.05),(.12,.03),(.135,-.03),(.10,-.09),(-.10,-.09)]
    n=720;bm=bmesh.new();V=[]
    for i in range(n):
        a=i/n*math.tau;zz=0
        for q in(A0,-A0):
            q2=q if cx<0 else math.pi-q
            d=(a-q2+math.pi)%math.tau-math.pi;zz+=(1 if (q>0)==(sgn>0) else -1)*.10*math.exp(-(d/.20)**2)
        V.append([bm.verts.new((cx+(R+p)*math.cos(a),(R+p)*math.sin(a),zz+h*1.0+(.022*(abs(math.sin(a*60))**.5) if abs(p)<.03 else 0))) for p,h in prof])
    k=len(prof)
    for i in range(n):
        for j in range(k): bm.faces.new((V[i][j],V[i][(j+1)%k],V[(i+1)%n][(j+1)%k],V[(i+1)%n][j]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);me=bpy.data.meshes.new('r');bm.to_mesh(me);bm.free();obj(me,br,50)
ring(-C,1);ring(C,-1)
# the eye, carved in one piece of marble that fills the shared space
nx,ny=520,900;X=np.linspace(-.72,.72,nx);Y=np.linspace(-1.3,1.3,ny);gx,gy=np.meshgrid(X,Y)
d=np.minimum(R-np.hypot(gx+C,gy),R-np.hypot(gx-C,gy)) # depth inside the vesica
w,h=.50,.27 # the lid opening
def alm(w,h):
    r=(w*w+h*h)/(2*h);return np.minimum(r-np.hypot(gx,gy+(r-h)),r-np.hypot(gx,gy-(r-h)))
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
e=alm(w,h);e2=alm(w+.16,h+.15)
rr=np.hypot(gx,gy*1.0)
ball=np.sqrt(np.clip(.66**2-gx**2-gy**2,0,None))-.43
z=-.10+.13*sm(.10,.5,d)
rad=np.arctan2(gy*1.1,gx);z+=.016*np.cos(rad*36)*sm(0,.06,-e2)*sm(.14,.22,d)*np.clip(rr,0,1) # rays cut by the chisel
z+=.11*sm(-.02,.10,e2)-.035*np.exp(-((e2-.02)/.028)**2)
lid=.085*np.exp(-((e+.035)/.045)**2);z=z+lid
inside=sm(-.004,.012,e);ir=.205
b2=ball-.030*np.exp(-((rr-ir)/.016)**2)-.030*sm(ir,ir-.05,rr)+.008*np.cos(rad*28)*sm(ir-.01,ir-.04,rr)*sm(.09,.12,rr)
pup=sm(.098,.080,rr)*(1-sm(.045,.030,np.hypot(gx+.045,gy-.05)));b2=b2-.11*pup
z=z*(1-inside)+(b2-.03)*inside
z-=.5*sm(.135,.115,d)
z+=.004*np.sin(gx*31+gy*17)*np.sin(gy*23-gx*9)
keep=d>.10
idx=-np.ones(gx.shape,int);idx[keep]=np.arange(keep.sum());vs=np.stack([gx[keep],gy[keep],z[keep]],1)
q=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],-1).reshape(-1,4);q=q[(q>=0).all(1)]
me=bpy.data.meshes.new('e');me.from_pydata(vs.tolist(),[],q.tolist());obj(me,wht,0)
side=EXTRA[0] if EXTRA else 'L'
for o in S.collection.objects:
    if o is not P0: o.matrix_world=Matrix.Rotation(math.radians(11),4,'Z')@o.matrix_world
world((.3,.55,.4),.02)
x=-1 if side=='L' else 1
area((x*4.8,3.4,2.5),430,.75,(1,.80,.54),(0,0,0))
skip(area((x*3.2,-3.6,3.0),16,.4,(1,.88,.70),(0,0,0),sy=4),P0)
skip(area((-x*5,-1.,1.6),34,1.6,(.45,1.,.66),(0,0,0)),P0)
camera((2.5,-3.6,10.6),(0,0,-.05),60,.0,-.185)
render(904,1120,OUT,exp=.25)
