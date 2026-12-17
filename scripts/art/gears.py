import bpy,bmesh,math,random
random.seed(4);bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;W,H=40.,20.
def mat(n,c1,c2,c3,metal,rough,sc):
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];g=t.nodes.new('ShaderNodeNewGeometry')
    a=t.nodes.new('ShaderNodeTexNoise');a.inputs['Scale'].default_value=sc;a.inputs['Detail'].default_value=12;a.inputs['Roughness'].default_value=.68
    r=t.nodes.new('ShaderNodeValToRGB');e=r.color_ramp.elements;e[0].position=.36;e[0].color=(*c1,1);e[1].position=.66;e[1].color=(*c3,1);x=e.new(.5);x.color=(*c2,1)
    L=t.links;L.new(g.outputs['Position'],a.inputs['Vector']);L.new(a.outputs['Fac'],r.inputs['Fac'])
    # bright worn edges, dark crevices
    mx=t.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs['Factor'].default_value=.85
    ao=t.nodes.new('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.35
    L.new(r.outputs['Color'],mx.inputs['A']);L.new(ao.outputs['Color'],mx.inputs['B']);L.new(mx.outputs['Result'],b.inputs['Base Color'])
    bp=t.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.35;bp.inputs['Distance'].default_value=.03;L.new(a.outputs['Fac'],bp.inputs['Height']);L.new(bp.outputs['Normal'],b.inputs['Normal'])
    b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough;return m
cop=mat('copper',(.16,.045,.018),(.50,.17,.06),(.82,.40,.17),.35,.5,3.)
ver=mat('verd',(.015,.09,.075),(.06,.30,.25),(.25,.58,.47),.1,.7,2.2)
mix=mat('mix',(.30,.10,.035),(.08,.28,.23),(.20,.52,.43),.2,.6,1.6)
dark=mat('dark',(.004,.022,.018),(.01,.05,.042),(.025,.10,.08),.2,.7,1.4)
def gear(n,r,teeth,spk,th,m):
    me=bpy.data.meshes.new(n);bm=bmesh.new()
    def ring(outer,inner,z0,z1):
        N=len(outer);v=[[bm.verts.new((x,y,z))for x,y in pts]for pts,z in((outer,z0),(outer,z1),(inner,z1),(inner,z0))]
        for i in range(N):
            j=(i+1)%N
            for a,b in((0,1),(1,2),(2,3)):bm.faces.new((v[a][i],v[a][j],v[b][j],v[b][i]))
    out=[];inn=[];td=2*math.pi*r/teeth*.42;ro=r+td*.5;ri=r-td*.6;body=r*.76 if spk else r*.2
    for i in range(teeth):
        for f,q in((0,ri),(.22,ri),(.34,ro),(.58,ro),(.70,ri)):
            a=(i+f)/teeth*2*math.pi;out.append((q*math.cos(a),q*math.sin(a)));inn.append((body*math.cos(a),body*math.sin(a)))
    ring(out,inn,0,th)
    M=64;c=lambda q:[(q*math.cos(k/M*2*math.pi),q*math.sin(k/M*2*math.pi))for k in range(M)]
    ring(c(r*.86),c(r*.80),th*.5,th*1.35);ring(c(r*.25),c(r*.11),0,th*1.7);ring(c(r*.16),c(r*.11),0,th*2.1)
    if spk:
        for k in range(spk):
            a=k/spk*2*math.pi;ca,sa=math.cos(a),math.sin(a);w0,w1=r*.085,r*.055;ps=[(r*.2,-w0),(r*.8,-w1),(r*.8,w1),(r*.2,w0)]
            lo=[bm.verts.new((x*ca-y*sa,x*sa+y*ca,0))for x,y in ps];hi=[bm.verts.new((x*ca-y*sa,x*sa+y*ca,th*.85))for x,y in ps];bm.faces.new(hi)
            for i in range(4):bm.faces.new((lo[i],lo[(i+1)%4],hi[(i+1)%4],hi[i]))
    else:
        for k in range(8):
            a=k/8*2*math.pi;q=r*.52;pts=[(q*math.cos(a)+r*.05*math.cos(t/12*6.283),q*math.sin(a)+r*.05*math.sin(t/12*6.283))for t in range(12)]
            lo=[bm.verts.new((*p,th))for p in pts];hi=[bm.verts.new((*p,th*1.4))for p in pts];bm.faces.new(hi)
            for i in range(12):bm.faces.new((lo[i],lo[(i+1)%12],hi[(i+1)%12],hi[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();me.materials.append(m);return me
def put(me,x,y,z,a):
    for dx in(-W,0,W):
        if abs(x+dx)<W/2+4:
            o=bpy.data.objects.new('g',me);o.location=(x+dx,y,z);o.rotation_euler[2]=a;S.collection.objects.link(o)
def pack(sizes,z,mats,tries,gap,keep=1.):
    P=[]
    for r in sizes:
        for _ in range(tries):
            x,y=random.uniform(-W/2,W/2),random.uniform(-H/2,H/2)
            if all(math.hypot((x-a+W/2)%W-W/2,y-b)>r+q+gap for a,b,q in P):
                P.append((x,y,r))
                if random.random()<keep:put(gear('g',r,max(10,int(r*22+6)),random.choice([0,4,5,6,6,8]),.10+r*.09,random.choice(mats)),x,y,z+random.uniform(0,.12),random.random()*6.28)
pack([1.5]*25+[.9]*70+[.5]*160+[.3]*320,0,[dark,dark,ver],60,-.02)
pack([2.9,2.5,2.2,2.0]+[1.6]*9+[1.1]*18+[.7]*40+[.42]*70+[.26]*110,.55,[cop,cop,mix,ver],40,.05,.8)
pack([1.5,1.2,1.0,.9]+[.6]*14+[.34]*26+[.2]*40,1.15,[cop,mix],25,1.4)
bpy.ops.mesh.primitive_plane_add(size=1);p=bpy.context.object;p.scale=(W*1.6,H*1.6,1);p.location.z=-.1;p.data.materials.append(dark)
def area(x,y,z,e,s):
    d=bpy.data.lights.new('a','AREA');d.energy=e;d.size=s;o=bpy.data.objects.new('a',d);o.location=(x,y,z);from mathutils import Vector;o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
d=bpy.data.lights.new('s','SUN');d.energy=2.6;d.angle=.35;o=bpy.data.objects.new('s',d);o.rotation_euler=(math.radians(28),math.radians(-24),0);S.collection.objects.link(o)
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.95,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=.8
c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=W;o=bpy.data.objects.new('c',c);o.location=(0,0,30);S.collection.objects.link(o);S.camera=o
S.render.engine='CYCLES';S.cycles.samples=48;S.cycles.use_denoising=True;S.render.resolution_x=4096;S.render.resolution_y=2048;S.view_settings.view_transform='Standard'
P=bpy.context.preferences.addons['cycles'].preferences
try:
    P.compute_device_type='OPTIX';P.get_devices()
    for q in P.devices:q.use=True
    S.cycles.device='GPU'
except Exception as e:print(e)
S.render.filepath='//gears.png';S.render.filepath=__file__.replace('gears.py','gears.png');bpy.ops.render.render(write_still=True)
