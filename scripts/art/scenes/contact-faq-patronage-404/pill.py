# a capsule of solid blown glass, two colours meeting under a band of gold, lit from behind
import sys,os;sys.path.insert(0,os.path.dirname(__file__));from lib import *
import random;random.seed(5)
which=EXTRA[0];FR=int(EXTRA[1]);only=int(EXTRA[2]) if len(EXTRA)>2 else None
red=which=='red'
m,t,b,v=new('glass');L=t.links
sx=N(t,'SeparateXYZ');L.new(v,sx.inputs[0]);mr=N(t,'MapRange');mr.inputs[1].default_value=-1.2;mr.inputs[2].default_value=1.2;L.new(sx.outputs['Z'],mr.inputs[0])
dk,lt=((.62,.006,.014),(1.,.22,.15)) if red else ((.010,.06,.68),(.16,.48,1.))
L.new(ramp(t,mr.outputs[0],(.49,dk),(.51,lt)),b.inputs['Base Color'])
b.inputs['Transmission Weight'].default_value=1;b.inputs['IOR'].default_value=1.45;b.inputs['Roughness'].default_value=.015
bump(t,b,noise(t,v,1.7,3,.5,.4),.10,.05)
r,h=.5,.72
pr=[(r*math.cos(k/40*math.pi/2) if k<40 else 0,-h-r*math.sin(k/40*math.pi/2)) for k in range(40,-1,-1)]+[(r*(1+.004*math.sin(z*9)),z) for z in [(-h+2*h*k/24) for k in range(1,24)]]+[(r*math.cos(k/40*math.pi/2) if k<40 else 0,h+r*math.sin(k/40*math.pi/2)) for k in range(0,41)]
root=bpy.data.objects.new('r',None);S.collection.objects.link(root)
K=[lathe(pr,m,(0,0,0),(1,0,0),192,smooth=180)]
g=metal('gold',(.10,.04,.006),(.88,.50,.12),(1,.74,.30),.12,.34,.05,60,.12)
K.append(lathe([(.497,-.055),(.512,-.05),(.516,-.034),(.508,-.026),(.508,.026),(.516,.034),(.512,.05),(.497,.055)],g,(0,0,0),(1,0,0),240,closed=True,smooth=30))
for s_ in range(26): # seeds: the air a glassblower leaves behind
    a=random.random()*math.tau;d=.36*math.sqrt(random.random());q=random.choice([.012,.016,.02,.03,.045]);p=(random.uniform(-.85,.85),d*math.cos(a),d*math.sin(a))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=q,segments=32,ring_count=16,location=p);o=bpy.context.object;bpy.ops.object.shade_smooth();o.data.flip_normals();o.data.materials.append(m);K.append(o)
for o in K:o.parent=root
world((0,0,0),0)
w=(1,.80,.62) if red else (.74,.88,1)
# a window of light behind the glass, hidden from the lens but not from the glass
bg=bpy.data.materials.new('win');bg.use_nodes=True;t=bg.node_tree;t.nodes.clear();tc=N(t,'TexCoord');e=N(t,'Emission');o=N(t,'OutputMaterial');t.links.new(e.outputs[0],o.inputs[0])
mp=N(t,'Mapping');mp.inputs['Location'].default_value=(.10,-.13,0);t.links.new(tc.outputs['Object'],mp.inputs[0])
gr=N(t,'TexGradient',gradient_type='SPHERICAL');mp.inputs['Scale'].default_value=(1.35,1.6,1);t.links.new(mp.outputs[0],gr.inputs[0])
t.links.new(ramp(t,gr.outputs['Fac'],(.0,(.02,.015,.02)),(.45,(.30,.22,.18) if red else (.16,.22,.34)),(1.,(1.,.86,.70) if red else (.80,.92,1.))),e.inputs[0]);e.inputs[1].default_value=6.5
P=plane(13,bg,(0,0,-4.4));P.scale=(1,1,1);P.visible_camera=False;P.visible_shadow=False
area((-2.4,4.2,4.5),90,.7,(1,.93,.84),sy=2.4);area((4.5,.6,1.2),30,1.,(.35,1,.5),sy=2);area((1.5,-3.8,4.5),14,1.6,(1,.7,.6) if red else (.6,.75,1))
camera((0,0,9),(0,0,0),100)
for i in range(FR):
    if only is not None and i!=only: continue
    root.matrix_world=Matrix.Rotation(math.radians(27 if red else -22),4,'Z')@Matrix.Rotation(math.radians(-18),4,'X')@Matrix.Rotation(math.tau*i/FR+math.radians(28 if red else -28),4,'Y')
    render(640,480,OUT.replace('#',f'{i:02d}'),False,exp=.3)
