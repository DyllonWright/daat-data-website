import sys,os;sys.path.insert(0,os.path.dirname(__file__));from lib import *
br=BRASS()
por=stone('porphyry',(.030,.007,.006),(.115,.026,.018),(.55,.34,.26),.5,.012,.75,.3,vmix=.22)
wht=stone('carrara',(.56,.52,.46),(.86,.81,.74),(.13,.13,.16),.55,.026,.25,.30,sss=.12,vmix=.85)
P0=plane(80,por)
def ring(R,fn,m,M,n=900,k=40):
    """sweep a worked section around a circle; fn(a,b) gives the radius at turn a, section angle b"""
    bm=bmesh.new();V=[]
    for i in range(n):
        a=i/n*math.tau;V.append([])
        for j in range(k):
            b=j/k*math.tau;r=fn(a,b);V[-1].append(bm.verts.new(M@Vector(((R+r*math.cos(b))*math.cos(a),(R+r*math.cos(b))*math.sin(a),r*math.sin(b)))))
    for i in range(n):
        for j in range(k): bm.faces.new((V[i][j],V[i][(j+1)%k],V[(i+1)%n][(j+1)%k],V[(i+1)%n][j]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);me=bpy.data.meshes.new('r');bm.to_mesh(me);bm.free();return obj(me,m,60)
# brass: rope-twisted between plain collars. marble: gently faceted by the chisel
def rope(a,b):
    u=(a/math.tau*6)%1;s=min(1,max(0,(abs(u-.5)-.40)/.02));c=.315 if abs(u-.5)>.455 else (.335 if s else .285)
    return c+(0 if s else .030*math.cos(5*b+a*42))
def chis(a,b): return .31+.006*math.sin(a*9+b*2)+.003*math.sin(a*23-b*3)
Rr=1.62;t=.31
# the marble ring stands; the brass ring passes through it, one side lifted on its lower edge
up=Matrix.Translation((0,0,Rr+t-.01))@Matrix.Rotation(math.radians(-38),4,'Z')@Matrix.Rotation(math.radians(82),4,'X')
ring(Rr,chis,wht,up)
tl=math.asin((2*t+.03)/(2*Rr));d=Vector((math.cos(math.radians(8)),math.sin(math.radians(8)),0))
lay=Matrix.Translation((d.x*Rr*math.cos(tl)*1.0,d.y*Rr,t+Rr*math.sin(tl)))@Matrix.Rotation(math.radians(8),4,'Z')@Matrix.Rotation(tl,4,'Y')
ring(Rr,rope,br,lay)
side=EXTRA[0] if EXTRA else 'L'
world((.6,.3,.15),.02)
if side=='L': area((-5.5,-3.2,6.0),1350,1.3,(1,.78,.50),(.8,0,1.2))
else: area((7.5,-3.0,6.0),1350,1.3,(1,.78,.50),(.8,0,1))
skip(area((2,7,6),520,2.5,(1,.50,.22),(.8,0,1.2)),P0)
skip(area((-1,-8,3),16,.5,(1,.85,.65),(.8,0,1.2),sy=6),P0)
camera((-.8,-22,7.2),(.95,0,1.72),57,-.235,0,2.4,23)
render(2144,700,OUT,exp=.2)
