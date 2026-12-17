# a struck medal, turning: one bold satin mark over a blackened field. out scale samples which frames [only these, comma separated]
import sys,os;sys.path.insert(0,os.path.dirname(__file__));from lib import *
which=EXTRA[0];FR=int(EXTRA[1]);only=[int(q) for q in EXTRA[2].split(',')] if len(EXTRA)>2 else range(FR)
C={'btc':((.06,.025,.005),(.80,.43,.10),(1.,.68,.25),(.085,.036,.008),(1.,.71,.27)),'eth':((.02,.022,.03),(.46,.48,.55),(.84,.87,.94),(.026,.031,.048),(.92,.94,1.)),'sol':((.04,.012,.01),(.60,.24,.13),(.95,.50,.31),(.075,.020,.013),(1.,.62,.43))}[which]
M=metal('rim',*C[:3],.16,.36,.10,55,.05)
def satin(n,c,met,r):
    m,t,b,v=new(n);b.inputs['Base Color'].default_value=(*c,1);b.inputs['Metallic'].default_value=met;b.inputs['Roughness'].default_value=r;return m,t,b,v
MF,t,b,v=satin('field',C[3],.65,.62);bump(t,b,noise(t,v,9,9,.72),.30,.02)
MH=satin('mark',C[4],.65,.30)[0] # half metal, half pigment: it keeps its tone from every side
T=.13;F=T*.5
root=bpy.data.objects.new('root',None);S.collection.objects.link(root)
kids=[lathe([(.83,-T*.62),(.84,-T*.95),(.87,-T),(.965,-T),(.99,-T*.82),(1,-T*.6),(1,T*.6),(.99,T*.82),(.965,T),(.87,T),(.84,T*.95),(.83,T*.62)],M,(0,0,0),(0,0,1),360,closed=True,flute=lambda u,t:(-.011*(math.cos(u*math.tau*120)>0) if abs(t)<=T*.6 else 0)),lathe([(0,-F),(.835,-F),(.835,F),(0,F)],MF,(0,0,0),(0,0,1),240)]
def poly(P,z1,bev=.022):
    bm=bmesh.new();lo=[bm.verts.new((*p,F-.01)) for p in P];hi=[bm.verts.new((*p,z1)) for p in P];n=len(P);bm.faces.new(hi)
    for i in range(n): bm.faces.new((lo[i],lo[(i+1)%n],hi[(i+1)%n],hi[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);me=bpy.data.meshes.new('p');bm.to_mesh(me);bm.free();return obj(me,MH,30,bev)
def roof(V,faces):
    me=bpy.data.meshes.new('f');me.from_pydata(V,[],faces);return obj(me,MH,4)
def face():
    L=[]
    for i in range(48):
        a=i/48*math.tau;bpy.ops.mesh.primitive_uv_sphere_add(radius=.026,segments=14,ring_count=8,location=(.765*math.cos(a),.765*math.sin(a),F));o=bpy.context.object;o.data.materials.append(M);bpy.ops.object.shade_smooth();L.append(o)
    if which=='btc':
        c=bpy.data.curves.new('t','FONT');c.body='B';c.font=bpy.data.fonts.load('C:/Windows/Fonts/arialbd.ttf');c.size=1.34;c.extrude=.04;c.bevel_depth=.014;c.bevel_resolution=3;c.offset=.004
        o=bpy.data.objects.new('t',c);S.collection.objects.link(o);bpy.context.view_layer.update();q=[Vector(v) for v in o.bound_box];x0,x1=min(p.x for p in q),max(p.x for p in q);y0,y1=min(p.y for p in q),max(p.y for p in q);cx,cy=(x0+x1)/2,(y0+y1)/2
        c.materials.append(MH);R=Matrix.Rotation(math.radians(-13),4,'Z');o.matrix_world=R@Matrix.Translation((-cx,-cy,F+.03));L.append(o)
        h=(y1-y0)/2
        for x in(-.175,.08):
            for s in(1,-1):
                w=.064;y=sorted((s*(h-.04),s*(h+.145)));p=poly([(x-w,y[0]),(x+w,y[0]),(x+w,y[1]),(x-w,y[1])],F+.082,.014);p.matrix_world=R@p.matrix_world;L.append(p)
    elif which=='eth':
        z=F+.004;w=.40
        L.append(roof([(0,.66,z),(-w,-.02,z),(0,-.235,z),(w,-.02,z),(0,.10,z+.115)],[(0,1,4),(0,4,3),(1,2,4),(2,3,4)]))
        L.append(roof([(-w*.98,-.145,z),(0,-.36,z+.085),(w*.98,-.145,z),(0,-.68,z)],[(0,3,1),(1,3,2)]))
    else:
        for y,s in((.30,1),(0,-1),(-.30,1)):
            h=.10;w=.42;k=.10*s;L.append(poly([(-w-k,y-h),(w-k,y-h),(w+k,y+h),(-w+k,y+h)],F+.075))
    return L
kids+=face();b=face()
for o in b: o.matrix_world=Matrix.Rotation(math.pi,4,'Y')@o.matrix_world
kids+=b
for o in kids: o.parent=root
world((.9,.8,.65),.10)
area((-3.6,3.4,3.4),520,1.5,(1,.86,.64));area((4.4,-1.6,-1.8),260,1.8,(1,.62,.28) if which!='eth' else (.45,.62,1))
area((1.6,1.6,7.5),150,3.4,(1,.92,.80));area((2.5,-3.5,6),30,2.5,(.5,.62,1))
c=camera((0,0,7.4),(0,0,0),100)
for i in only:
    root.matrix_world=Matrix.Rotation(math.radians(-8),4,'Z')@Matrix.Rotation(math.radians(-13),4,'X')@Matrix.Rotation(math.pi*i/FR-math.radians(14),4,'Y')
    S.frame_set(i);render(400,400,OUT.replace('#',f'{i:02d}'),True,exp=.15)
