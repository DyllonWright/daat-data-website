import sys,os;sys.path.insert(0,os.path.dirname(__file__));from lib import *
br=BRASS();st=STEEL()
lap=stone('lapis',(.002,.009,.055),(.010,.045,.21),(.34,.42,.55),.30,.016,.75,.3,gold=True,vmix=.34)
P0=plane(60,lap)
H=Vector((0,0,4.3));a=.36
F=[Vector((-1.62,0,0)),Vector((1.62,0,0))]
ln=(H-F[0]).length
def leg(f,nib):
    d=(f-H).normalized();L=ln
    z=lambda t:H+d*t
    pr=[(.0,.18),(.15,.18),(.19,.22),(.19,.34),(.14,.38),(.12,.44),(.165,.50),(.165,.56),(.125,.62),(.135,.9),(.155,1.35),(.145,1.8),(.12,2.1),(.11,2.16),(.16,2.22),(.175,2.28),(.16,2.34),(.11,2.40),(.10,2.46),(.14,2.52),(.14,2.60),(.10,2.66),(.105,2.9),(.095,3.3),(.085,3.5),(.12,3.55),(.12,3.68),(.075,3.72),(.0,3.72)]
    fl=lambda u,t:(.035*(math.cos(u*math.tau*8)) if .62<t<2.1 else 0)+(.03*math.cos(u*math.tau*32) if 3.55<=t<=3.68 or .22<=t<=.34 else 0)
    lathe(pr,br,H,H+d,192,flute=fl)
    if nib: lathe([(0,3.68),(.062,3.7),(.066,3.95),(.05,4.2),(.02,L-.1),(.004,L-.005),(0,L)],st,H,H+d)
    else: lathe([(0,3.68),(.04,3.7),(.036,4.1),(.018,L-.2),(.002,L),(0,L)],st,H,H+d)
leg(F[0],0);leg(F[1],1)
# the hinge: two cheeks, a knurled rim, a screw, and the grip above it
kn=lambda u,t:.018*math.cos(u*math.tau*72)
lathe([(0,-.20),(.30,-.20),(.36,-.16),(.40,-.10),(.40,.10),(.36,.16),(.30,.20),(0,.20)],br,H,H+Vector((0,1,0)),288,flute=lambda u,t:kn(u,t) if abs(t)<=.1 else 0)
lathe([(0,-.27),(.13,-.27),(.155,-.24),(.155,-.19),(.20,-.19),(.22,-.205),(.24,-.19)],br,H,H+Vector((0,1,0)))
me=bpy.data.meshes.new('s');bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bm.to_mesh(me);bm.free();o=obj(me,metal('slot',(.01,.006,.003),(.03,.018,.008),(.06,.04,.02)),0);o.scale=(.23,.02,.034);o.location=H+Vector((0,-.27,0));o.rotation_euler=(0,.6,0)
lathe([(0,.34),(.16,.34),(.20,.40),(.16,.46),(.09,.50),(.085,.58),(.125,.64),(.135,.95),(.12,1.12),(.16,1.17),(.17,1.22),(.13,1.28),(.07,1.31),(0,1.315)],br,H,H+Vector((0,0,1)),192,flute=lambda u,t:.04*math.cos(u*math.tau*24) if .64<=t<=.95 else 0)
# the wing arc that holds the opening, with its thumbscrew
aa=math.atan2(1.62,4.3);R=2.28
def wing(r0,r1,y0,y1,m,a0,a1,n=90):
    bm=bmesh.new();V=[]
    for i in range(n+1):
        q=a0+(a1-a0)*i/n;V.append([bm.verts.new((math.sin(q)*r,y,H.z-math.cos(q)*r)) for r,y in((r0,y0),(r1,y0),(r1,y1),(r0,y1))])
    for i in range(n):
        for k in range(4): bm.faces.new((V[i][k],V[i][(k+1)%4],V[i+1][(k+1)%4],V[i+1][k]))
    bm.faces.new(V[0]);bm.faces.new(V[-1]);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);me=bpy.data.meshes.new('w');bm.to_mesh(me);bm.free();return obj(me,m,30,.012)
wing(R-.09,R+.09,-.045,.045,br,-aa-.02,aa+.34)
dk=metal('cut',(.01,.006,.003),(.06,.035,.012),(.10,.06,.02))
for i in range(41):
    q=-aa+.1+i*(2*aa-.2)/40;l=.07 if i%5==0 else .04
    wing(R+.07-l,R+.07,-.0475,-.044,dk,q-.0022,q+.0022,1)
p=Vector((math.sin(aa)*R,-.14,H.z-math.cos(aa)*R));lathe([(0,0),(.06,0),(.06,.1),(.12,.12),(.15,.16),(.15,.24),(.12,.28),(0,.29)],br,p,p+Vector((0,-1,0)),144,flute=lambda u,t:.03*math.cos(u*math.tau*36) if .16<=t<=.24 else 0)
# Euclid's first proposition, gold let into the stone
def inlay(r0,r1,c,a0,a1,n=240):
    bm=bmesh.new();V=[[bm.verts.new((c[0]+r*math.cos(a0+(a1-a0)*i/n),c[1]+r*math.sin(a0+(a1-a0)*i/n),.004)) for r in(r0,r1)] for i in range(n+1)]
    for i in range(n): bm.faces.new((V[i][0],V[i][1],V[i+1][1],V[i+1][0]))
    me=bpy.data.meshes.new('i');bm.to_mesh(me);bm.free();obj(me,gold,0)
gold=metal('leaf',(.5,.28,.08),(.95,.58,.18),(1,.76,.34),.35,.6,.01);gold.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.35
def line(a,b,w=.016):
    a,b=Vector(a),Vector(b);n=(b-a).normalized();n=Vector((-n.y,n.x))*w
    me=bpy.data.meshes.new('i');me.from_pydata([(*(a+n),.004),(*(a-n),.004),(*(b-n),.004),(*(b+n),.004)],[],[(0,1,2,3)]);obj(me,gold,0)
D=3.24
inlay(D-.026,D+.026,(-1.62,0),-math.tau*.34,math.tau*.30);inlay(D-.018,D+.018,(1.62,0),math.tau*.2,math.tau*.84)
t=(0,-D*math.sqrt(3)/2);line((-1.62,0),(1.62,0),.018);line((-1.62,0),t,.018);line((1.62,0),t,.018)
for c in((-1.62,0),(1.62,0),t): inlay(.035,.06,c,0,math.tau,40)
side=EXTRA[0] if EXTRA else 'L'
G=[o for o in S.collection.objects if o is not P0]
def on_floor(o): return max((o.matrix_world@Vector(c)).z for c in o.bound_box)<.02
bpy.context.view_layer.update()
lean=Matrix.Rotation(math.radians(-11),4,'X');turn=Matrix.Rotation(math.radians(-27),4,'Z')
for o in G:
    o.matrix_world=turn@(Matrix.Identity(4) if on_floor(o) else lean)@o.matrix_world
world((.10,.22,.5),.022)
if side=='L':
    area((-4.6,-4.6,8.2),1500,1.5,(1,.78,.50),(0,.3,2.2))
    skip(area((-5,-6,4.5),34,.5,(1,.86,.66),(0,0,3),sy=4),P0)
else:
    area((5.6,-4.2,7.6),1500,1.5,(1,.78,.50),(0,.3,2.2))
    skip(area((5,-6.5,4.5),34,.5,(1,.86,.66),(0,0,3),sy=4),P0)
skip(area((7,7,6),620,2.4,(.30,.58,1.),(0,0,3)),P0)
camera((-.9,-12.2,4.9),(0,0,1.95),45,-.165,-.045,2.,12.4)
render(1280,1120,OUT,exp=.25)
