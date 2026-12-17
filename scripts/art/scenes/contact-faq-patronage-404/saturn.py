# the site's own Saturn, cast in old gold, three faces
import sys,os;sys.path.insert(0,os.path.dirname(__file__));from lib import *
which=EXTRA[0]
m,t,b,v=new('body')
mp=N(t,'Mapping');mp.inputs['Scale'].default_value=(.10,.10,2.2);t.links.new(v,mp.inputs[0])
f=noise(t,mp.outputs[0],2.4,9,.6,.5)
c=ramp(t,f,(.28,(.40,.19,.05)),(.42,(.72,.43,.14)),(.55,(.52,.28,.08)),(.70,(.88,.62,.28)))
ao=N(t,'AmbientOcclusion');ao.inputs['Distance'].default_value=.2;c=mix(t,ramp(t,ao.outputs['AO'],(.4,0.),(.9,1.)),(.07,.03,.01),c)
t.links.new(c,b.inputs['Base Color']);b.inputs['Metallic'].default_value=.82
t.links.new(ramp(t,noise(t,v,5,9,.75),(.3,.26),(.7,.50)),b.inputs['Roughness']);bump(t,b,noise(t,v,14,9,.7),.22,.02)
bpy.ops.mesh.primitive_uv_sphere_add(radius=1,segments=192,ring_count=96);B=bpy.context.object;bpy.ops.object.shade_smooth();B.data.materials.append(m);B.rotation_euler=(math.radians(16),math.radians(14),0)
br=BRASS()
R=Matrix.Rotation(math.radians(14),4,'Y')@Matrix.Rotation(math.radians(15.5),4,'X')
def band(r0,r1,h):
    o=lathe([(r0,-h),(r0,h),(r0+.015,h+.012),(r1-.015,h+.012),(r1,h),(r1,-h)],br,(0,0,0),(0,0,1),360,closed=True);o.matrix_world=Matrix.Translation((0,0,-.25))@R@o.matrix_world
band(1.30,1.44,.016);band(1.47,1.62,.018);band(1.645,1.70,.014)
ink=bpy.data.materials.new('ink');ink.use_nodes=True;q=ink.node_tree.nodes['Principled BSDF'];q.inputs['Base Color'].default_value=(.008,.005,.004,1);q.inputs['Roughness'].default_value=.12;q.inputs['Coat Weight'].default_value=1
ivory=bpy.data.materials.new('iv');ivory.use_nodes=True;ivory.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.9,.84,.72,1);ivory.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.2
P=lambda x,y,h=1.0:(lambda X,Z:(X*h,-math.sqrt(max(0,1-X*X-Z*Z))*h,Z*h))((x-32)/17,-(y-32)/17)
def stroke(pts,r,M=ink,h=1.): tube([P(x,y,h) for x,y in pts],r,M)
def quad(a,c,b,n=24): return [((1-k)**2*a[0]+2*k*(1-k)*c[0]+k*k*b[0],(1-k)**2*a[1]+2*k*(1-k)*c[1]+k*k*b[1]) for k in [i/n for i in range(n+1)]]
def ball(x,y,r,M,sq=.45,h=1.):
    p=Vector(P(x,y,h));bpy.ops.mesh.primitive_uv_sphere_add(radius=r,segments=64,ring_count=32);o=bpy.context.object;bpy.ops.object.shade_smooth();o.data.materials.append(M);o.matrix_world=Matrix.Translation(p)@p.to_track_quat('Z','Y').to_matrix().to_4x4()@Matrix.Diagonal((1,1,sq,1));return o
if which=='smug':
    stroke(quad((22.2,29.2),(25.8,31.6),(29.2,29.2)),.034,ink,.99);stroke(quad((34.8,29.2),(38.2,31.6),(41.8,29.2)),.034,ink,.99);stroke(quad((27,36.6),(33,39.2),(37.4,34.4)),.034,ink,.99)
elif which=='shock':
    for x in(26,38): ball(x,28.4,.19,ink,.35);ball(x+1.2,27.1,.05,ivory,.5,1.05)
    o=ball(32,37.4,.135,ink,.35)
else:
    stroke(quad((27,37.2),(33,39.6),(37.4,35.2)),.034,ink,.99)
    for x0 in(20.6,33.4):
        bm=bmesh.new();pts=[];w,h,rr=10,8,2.8;cx,cy=x0+w/2-(.0),30.4
        for qx,qy,a0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
            for k in range(13):
                a=math.radians(a0+k*7.5);pts.append((cx+qx*(w/2-rr)+rr*math.cos(a),cy-qy*(h/2-rr)-rr*math.sin(a)))
        for hh in(1.04,1.115): pass
        lo=[bm.verts.new(P(*p,1.035)) for p in pts];hi=[bm.verts.new(P(*p,1.10)) for p in pts];ce=bm.verts.new(P(cx,cy,1.125));n=len(pts)
        for i in range(n): bm.faces.new((lo[i],lo[(i+1)%n],hi[(i+1)%n],hi[i]));bm.faces.new((hi[i],hi[(i+1)%n],ce))
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces);me=bpy.data.meshes.new('g');bm.to_mesh(me);bm.free();obj(me,ink,50)
        stroke(pts+pts[:1],.022,br,1.10)
    stroke(quad((30,28.6),(32,27.6),(34,28.6)),.032,br,1.10);stroke([(20.8+0-k*.45,28.4) for k in range(0,11)],.026,br,1.09);stroke([(43.2+k*.45,28.4) for k in range(0,11)],.026,br,1.09)
world((.9,.75,.55),.025)
area((-4.2,-4.2,4.8),640,1.6,(1,.82,.56));area((4.6,4,1.0),420,1.6,(.95,.62,.34));area((-1.5,-6,4.5),22,.5,(1,.95,.85),sy=2);area((4,-5,-2),9,2,(.5,.6,1))
camera((0,-9,0),(0,0,-.02),88)
render(640,520,OUT,True,exp=.2)
