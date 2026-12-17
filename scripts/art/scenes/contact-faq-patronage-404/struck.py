# three struck brass tokens: a key, a saucer, two voices
import sys,os;sys.path.insert(0,os.path.dirname(__file__));from lib import *
w=EXTRA[0];M=metal('blued',(.004,.006,.014),(.030,.065,.15),(.085,.16,.30),.24,.48,.12,55,.16);H=metal('rub',(.10,.04,.008),(.90,.56,.18),(1,.78,.40),.12,.30,.06,50,.06)
T=.12
lathe([(0,-T),(.95,-T),(1,-T*.5),(1.0,T*.5),(.97,T),(.90,T*1.08),(.865,T*.8),(.85,T*.25),(.80,T*.12),(0,T*.02)],M,(0,0,0),(0,0,1),320,flute=lambda u,t:.006*math.sin(u*math.tau*3+1)+.004*math.sin(u*math.tau*11))
for i in range(64):
    a=i/64*math.tau;bpy.ops.mesh.primitive_uv_sphere_add(radius=.019,segments=12,ring_count=8,location=(.775*math.cos(a),.775*math.sin(a),T*.16));o=bpy.context.object;bpy.ops.object.shade_smooth();o.data.materials.append(M)
Z=.07
def st(p,r,c=False,m=H): return tube([(x,y,Z) for x,y in p],r,m,c)
circ=lambda x,y,rx,ry=None,a0=0,a1=math.tau,n=80:[(x+rx*math.cos(a0+(a1-a0)*i/n),y+(ry or rx)*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]
def ball(x,y,r,m=H,s=.6):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,segments=48,ring_count=24,location=(x,y,Z));o=bpy.context.object;o.scale.z=s;bpy.ops.object.shade_smooth();o.data.materials.append(m)
if w=='key':
    R=Matrix.Rotation(math.radians(38),4,'Z');q=lambda P:[tuple((R@Vector((x,y,0))).xy) for x,y in P]
    for a in(90,210,330): x,y=-.36+.135*math.cos(math.radians(a)),.135*math.sin(math.radians(a));st(q(circ(x,y,.105)),.036,True)
    st(q([(-.17,0),(.62,0)]),.048)
    for x,r in((-.15,.085),(-.08,.068),(.60,.066)): st(q([(x-.014,0),(x+.014,0)]),r)
    for x,l in((.50,.24),(.41,.17),(.32,.24)): st(q([(x,0),(x,-l)]),.036)
    st(q([(.50,-.23),(.44,-.23)]),.034)
elif w=='saucer':
    # the visitor banks as it turns; the beam and the question mark stay live on the page
    R=Matrix.Translation((0,.10,.20))@Matrix.Rotation(math.radians(-14),4,'Z')@Matrix.Rotation(math.radians(-64),4,'X')@Matrix.Scale(1.12,4)
    h=bpy.data.materials.new('hull');h.use_nodes=True;b=h.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(1,.60,.16,1);b.inputs['Metallic'].default_value=.75;b.inputs['Roughness'].default_value=.34
    o=lathe([(0,-.15),(.17,-.15),(.24,-.10),(.50,-.05),(.61,0),(.59,.035),(.42,.085),(.31,.12),(.27,.125),(0,.125)],h,(0,0,0),(0,0,1),240);o.matrix_world=R@o.matrix_world
    g=bpy.data.materials.new('g');g.use_nodes=True;b=g.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(.16,.62,.78,1);b.inputs['Roughness'].default_value=.12;b.inputs['Coat Weight'].default_value=1
    o=lathe([(.275,.11)]+[(.265*math.cos(k/16*math.pi/2),.12+.27*math.sin(k/16*math.pi/2)) for k in range(16)]+[(0,.39)],g,(0,0,0),(0,0,1),160,smooth=180);o.matrix_world=R@o.matrix_world
    for x in(-.25,0,.25):
        d=bpy.data.lights.new('u','POINT');d.energy=5 if x==0 else 1.6;d.color=(1,.80,.46);d.shadow_soft_size=.16;q=bpy.data.objects.new('u',d);q.location=(x*.9-.05,-.30-x*.2,.30);S.collection.objects.link(q)
else:
    def bub(x0,y0,x1,y1,r,tail):
        P=[]
        for cx,cy,a in((x1-r,y1-r,0),(x0+r,y1-r,90),(x0+r,y0+r,180),(x1-r,y0+r,270)):
            P+=[(cx+r*math.cos(math.radians(a+k*9)),cy+r*math.sin(math.radians(a+k*9))) for k in range(11)]
            if a==180: P+=tail
        return P
    A=bub(-.56,-.02,.22,.46,.12,[(-.40,-.02),(-.46,-.24),(-.22,-.02)]);B=bub(-.16,-.44,.56,-.0,.12,[(.18,-.44),(.40,-.62),(.36,-.44)])
    def slab(P,z0,z1,m):
        bm=bmesh.new();lo=[bm.verts.new((*p,z0)) for p in P];hi=[bm.verts.new((*p,z1)) for p in P];n=len(P);bm.faces.new(hi)
        for i in range(n): bm.faces.new((lo[i],lo[(i+1)%n],hi[(i+1)%n],hi[i]))
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces);me=bpy.data.meshes.new('s');bm.to_mesh(me);bm.free();return obj(me,m,40,.022)
    slab(B,0,.075,H);Z=.075;st(B,.016,True);slab(A,0,.16,H);Z=.165
    for x in(-.36,-.17,.02): ball(x,.22,.052,M,.5)
world((.9,.8,.65),.04)
area((-3,3.2,3.0),300,1.1,(1,.80,.54));area((2.6,3.4,4.6),110,2.2,(1,.88,.70));area((3.6,-2.4,1.2),70,1.2,(.45,.68,1.))
camera((-1.1,-1.9,7.2),(0,0,0),112)
render(320,320,OUT,True,exp=.35)
