import bpy,math,random,sys
from mathutils import Vector
OUT=__file__.replace('ships.py','')
KEY=1900
def reset(aspect=(560,320),scale=7.0):
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
    S.render.engine='CYCLES';S.cycles.samples=96;S.cycles.use_denoising=True;S.render.film_transparent=True
    S.render.resolution_x,S.render.resolution_y=aspect;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
    P=bpy.context.preferences.addons['cycles'].preferences;P.compute_device_type='OPTIX';P.get_devices()
    for q in P.devices:q.use=True
    S.cycles.device='GPU'
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=scale;o=bpy.data.objects.new('c',c);o.location=(0,-20,5);o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o);S.camera=o
    def area(p,e,s,col):
        d=bpy.data.lights.new('a','AREA');d.energy=e;d.size=s;d.color=col;o=bpy.data.objects.new('a',d);o.location=p;o.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
    area((-9,-7,9),KEY,3.2,(1,.82,.58));area((8,5,2),900,3,(.35,.6,1));area((6,-9,-4),50,6,(.5,.6,1));area((-3,-4,14),500,5,(1,.75,.45))
    w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.035,.045,.08,1)
    return S
def mat(col,metal=0,rough=.4,emit=None,trans=0,bump=0,sc=8,col2=None):
    m=bpy.data.materials.new('m');m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough;b.inputs['Transmission Weight'].default_value=trans
    if emit:b.inputs['Emission Color'].default_value=(*emit[:3],1);b.inputs['Emission Strength'].default_value=emit[3]
    n=t.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=sc;n.inputs['Detail'].default_value=10;g=t.nodes.new('ShaderNodeTexCoord');t.links.new(g.outputs['Object'],n.inputs['Vector'])
    if bump:
        p=t.nodes.new('ShaderNodeBump');p.inputs['Strength'].default_value=bump;p.inputs['Distance'].default_value=.05;t.links.new(n.outputs['Fac'],p.inputs['Height']);t.links.new(p.outputs['Normal'],b.inputs['Normal'])
    if col2:
        r=t.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.4;r.color_ramp.elements[1].position=.62;r.color_ramp.elements[0].color=(*col,1);r.color_ramp.elements[1].color=(*col2,1);t.links.new(n.outputs['Fac'],r.inputs['Fac']);t.links.new(r.outputs['Color'],b.inputs['Base Color'])
    return m
def fin(m,smooth=True):
    o=bpy.context.object;o.data.materials.append(m)
    if smooth:bpy.ops.object.shade_smooth()
    return o
def sph(p,s,m,seg=64):bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2,location=p);o=fin(m);o.scale=s if hasattr(s,'__len__')else(s,)*3;return o
def lathe(pts,m,seg=128):
    v=[];f=[];n=len(pts)
    for i in range(seg):
        a=i/seg*2*math.pi
        for r,z in pts:v.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(seg):
        for j in range(n-1):f.append((i*n+j,((i+1)%seg)*n+j,((i+1)%seg)*n+j+1,i*n+j+1))
    me=bpy.data.meshes.new('l');me.from_pydata(v,[],f);o=bpy.data.objects.new('l',me);bpy.context.collection.objects.link(o);bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);me.materials.append(m);bpy.ops.object.shade_smooth_by_angle(angle=.6);return o
def tube(pts,r,m,cyc=False):
    c=bpy.data.curves.new('t','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=6;s=c.splines.new('BEZIER');s.bezier_points.add(len(pts)-1)
    for q,p in zip(s.bezier_points,pts):q.co=p;q.handle_left_type=q.handle_right_type='AUTO'
    s.use_cyclic_u=cyc;o=bpy.data.objects.new('t',c);bpy.context.collection.objects.link(o);c.materials.append(m);return o
def go(n):bpy.context.scene.render.filepath=OUT+n+'.png';bpy.ops.render.render(write_still=True)
steel=lambda:mat((.55,.57,.6),1,.24,bump=.12,sc=14);gold=lambda:mat((.95,.62,.22),1,.22,bump=.08,sc=10);ivory=lambda:mat((.92,.86,.72),0,.35)
def saucer():
    lathe([(0,-.55),(.9,-.5),(1.5,-.35),(2.75,-.04),(2.82,.02),(2.75,.08),(1.7,.36),(1.25,.46),(1.2,.5)],steel())
    lathe([(1.62,.36),(1.68,.45),(1.5,.5),(1.28,.5)],gold())
    for k in range(18):
        a=k/18*6.283;sph((2.2*math.cos(a),2.2*math.sin(a),.225),.095,mat((1,.8,.4),emit=(1,.72,.28,9)),24)
    lathe([(0,-.72),(.55,-.68),(.8,-.5)],mat((.4,.8,1),emit=(.4,.8,1,6)))
W=sys.argv[-1].split(',')
if'disc'in W:
    reset();saucer();sph((0,0,.45),(1.2,1.2,1.05),mat((.95,.98,1),0,.01,trans=1));lathe([(0,.5),(1.1,.5),(1.1,.56),(0,.6)],mat((.04,.045,.06),.6,.35))
    lathe([(0,.6),(.34,.62),(.3,.85),(.42,.95),(0,1.0)],steel());sph((0,0,1.08),.2,mat((1,.6,.2),emit=(1,.5,.12,14)))
    for k in range(6):a=k/6*6.283;sph((.75*math.cos(a),.75*math.sin(a),.62),.07,mat((.3,.8,1),emit=(.2,.7,1,9)),20);go('craft-disc')
if'visitor'in W:
    reset(scale=7.8).camera.location.z+=.45;saucer();g=mat((.16,.55,.14),0,.38,bump=.2,sc=20)
    sph((0,0,1.0),(.72,.62,.62),g);sph((0,0,.5),(.4,.36,.5),g)
    for x in(-.27,.27):o=sph((x,-.52,1.04),(.19,.1,.27),mat((.005,.005,.008),0,.06));o.rotation_euler[1]=-x*1.1
    tube([(.4,0,1.45),(.75,0,1.85),(1.1,0,1.95)],.045,g);sph((1.15,0,1.97),.14,mat((.6,1,.3),emit=(.5,1,.3,4)))
    sph((0,0,.62),(1.2,1.2,1.35),mat((.95,.98,1),0,.01,trans=1));go('craft-visitor')
if'glocke'in W:
    reset(scale=7.8).camera.location.z+=.4;br=mat((.42,.22,.09),1,.38,bump=.35,sc=7,col2=(.12,.22,.18))
    lathe([(0,1.6),(.35,1.56),(.72,1.3),(.95,.8),(1.08,.1),(1.25,-.55),(1.75,-1.05),(1.8,-1.2),(1.62,-1.22),(1.1,-1.0)],br)
    for z,r in((.85,.97),(.1,1.13),(-.5,1.29),(-1.08,1.82)):lathe([(r+.09*math.cos(t/12*6.283),z+.07*math.sin(t/12*6.283))for t in range(13)],gold())
    for k in range(14):a=k/14*6.283;sph((1.2*math.cos(a),1.2*math.sin(a),-.2),.085,mat((.5,.8,1),emit=(.35,.65,1,10)),20)
    tube([(0,0,1.55),(0,0,1.9)],.07,gold());sph((0,0,2.0),.17,gold());go('craft-glocke')
if'noodle'in W:
    reset(scale=7.4);random.seed(3);p=mat((.93,.70,.34),0,.36,bump=.05);me=mat((.28,.07,.03),0,.42,bump=.9,sc=5)
    sph((-.75,-.1,.1),.78,me);sph((.8,-.1,.05),.74,me)
    for k in range(26):
        a=random.random()*6.28;x=random.uniform(-1.2,1.2);ln=random.uniform(1.3,2.9);sg=-1 if x<0 else 1
        tube([(x*.4,random.uniform(-.2,.6),.2),(x,random.uniform(-.75,.3),random.uniform(-.5,.55)),(x+sg*ln*.45,random.uniform(-.6,.2),random.uniform(-.7,.5)),(x+sg*ln*.85,random.uniform(-.4,.4),random.uniform(-1.1,.75))],.075,p)
    for x in(-.35,.4):
        tube([(x*.6,-.1,.5),(x,-.15,1.15),(x*1.1,-.2,1.55)],.075,p);sph((x*1.1,-.25,1.72),.3,mat((.95,.93,.88),0,.12));sph((x*1.1,-.51,1.72),.12,mat((.01,.01,.01),0,.05))
    go('craft-noodle')
if'apple'in W:
    reset();a=lathe([(0,1.0),(.12,1.02),(.35,1.28),(.75,1.42),(1.2,1.28),(1.52,.8),(1.6,.2),(1.48,-.45),(1.15,-1.05),(.75,-1.38),(.45,-1.42),(.2,-1.3),(0,-1.25)],mat((1,.60,.17),1,.2,bump=.1,sc=3))
    x=a.modifiers.new('s','SUBSURF');x.render_levels=3
    tube([(0,0,1.0),(.06,0,1.5),(.22,0,1.85)],.07,mat((.16,.08,.03),0,.6));o=sph((.65,0,1.72),(.5,.2,.07),mat((.12,.4,.1),0,.35,bump=.2));o.rotation_euler=(.5,-.35,0)
    c=bpy.data.curves.new('k','FONT');c.body='KALLISTI';c.size=.62;c.align_x='CENTER';c.align_y='CENTER';c.space_character=1.08;t=bpy.data.objects.new('k',c);bpy.context.collection.objects.link(t);bpy.context.view_layer.objects.active=t;bpy.ops.object.select_all(action='DESELECT');t.select_set(True);bpy.ops.object.convert(target='MESH')
    import bmesh
    bm=bmesh.new();bm.from_mesh(t.data);bmesh.ops.triangulate(bm,faces=bm.faces);bmesh.ops.subdivide_edges(bm,edges=bm.edges,cuts=3,use_grid_fill=True);bm.to_mesh(t.data);bm.free()
    for v in t.data.vertices:v.co=(v.co.x,-4,v.co.y+.12)
    w=t.modifiers.new('w','SHRINKWRAP');w.target=a;w.wrap_method='PROJECT';w.use_project_y=True;w.use_positive_direction=True;w.offset=.012
    t.data.materials.append(mat((.10,.04,.01),.6,.5));go('craft-apple')
if'lasagna'in W:
    reset();random.seed(2)
    for k in range(8):
        col=[((.93,.74,.42),.04),((.5,.055,.02),.5),((.95,.88,.72),.25)][k%3]
        N=40;v=[];f=[];z0=-.85+k*.22
        for i in range(N+1):
            for j in range(13):
                X=-2+4*i/N;Y=-1+2*j/12;v.append((X,Y,z0+.07*math.sin(X*5+k*1.7)+.04*math.sin(Y*6+k)))
        for i in range(N):
            for j in range(12):q=i*13+j;f.append((q,q+13,q+14,q+1))
        m=bpy.data.meshes.new('l');m.from_pydata(v,[],f);o=bpy.data.objects.new('l',m);bpy.context.collection.objects.link(o);m.materials.append(mat(col[0],0,.42,bump=col[1],sc=6));s=o.modifiers.new('s','SOLIDIFY');s.thickness=.2;b=o.modifiers.new('b','BEVEL');b.width=.05;b.segments=3;o.rotation_euler=(0,0,.35)
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=160,y_subdivisions=80,size=2,location=(0,0,.93));o=fin(mat((.95,.60,.19),0,.3,bump=.5,sc=3.2,col2=(.42,.12,.03)));o.scale=(2.12,1.1,1);o.rotation_euler=(0,0,.35)
    from mathutils import noise
    for v in o.data.vertices:
        e=max(abs(v.co.x),abs(v.co.y));v.co.z=.1*noise.noise((v.co.x*5,v.co.y*3,0))+.05*noise.noise((v.co.x*14,v.co.y*8,4))-max(0,e-.9)*(2.5+5*noise.noise((v.co.x*6,v.co.y*4,9)))
    q=o.modifiers.new('s','SOLIDIFY');q.thickness=.1
    go('craft-lasagna')
F=[w[4:] for w in W if w.startswith('sat-')]
for face in F:
    S=reset((640,640),4.7);cam=S.camera;EL=math.radians(17);cam.location=(0,-20*math.cos(EL),20*math.sin(EL));cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler();bpy.context.view_layer.update()
    S.view_settings.exposure=-.25
    R=1.18;K=R/17;rot=cam.matrix_world.to_3x3()
    def at(x,y,lift=0):
        u=(x-32)*K;v=-(y-32)*K;d=math.sqrt(max(0,R*R-u*u-v*v));n=Vector((u,v,d)).normalized();return rot@(n*(R+lift)) if u*u+v*v<R*R else rot@Vector((u,v,lift))
    rg=mat((1,.62,.2),1,.34,bump=.2,sc=22)
    bpy.ops.mesh.primitive_plane_add(size=16,location=(-5,-3,11));card=fin(mat((0,0,0),emit=(1,.66,.30,1.1)),False);card.rotation_euler=(.2,-.3,0);card.visible_camera=False;card.visible_diffuse=False
    if face!='ring':
        m=mat((.93,.60,.20),0,.38,bump=.22,sc=4);t=m.node_tree;b=t.nodes['Principled BSDF'];b.inputs['Coat Weight'].default_value=.45;b.inputs['Coat Roughness'].default_value=.12
        g=t.nodes.new('ShaderNodeTexCoord');sx=t.nodes.new('ShaderNodeSeparateXYZ');nz=t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=2.4;nz.inputs['Detail'].default_value=9;nz.inputs['Distortion'].default_value=1.3
        mp=t.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1,1,3.2);t.links.new(g.outputs['Object'],mp.inputs[0]);t.links.new(mp.outputs[0],nz.inputs['Vector']);t.links.new(g.outputs['Object'],sx.inputs[0])
        ad=t.nodes.new('ShaderNodeMath');ad.operation='MULTIPLY_ADD';ad.inputs[1].default_value=.34;t.links.new(nz.outputs['Fac'],ad.inputs[0]);t.links.new(sx.outputs['Z'],ad.inputs[2])
        mr=t.nodes.new('ShaderNodeMapRange');mr.inputs['From Min'].default_value=-.95;mr.inputs['From Max'].default_value=1.25;t.links.new(ad.outputs[0],mr.inputs['Value']);r=t.nodes.new('ShaderNodeValToRGB');t.links.new(mr.outputs[0],r.inputs['Fac']);E=r.color_ramp.elements;E[0].color=(.36,.13,.03,1);E[1].color=(.80,.46,.15,1)
        for p,c in((.14,(.75,.36,.08)),(.22,(.94,.64,.26)),(.31,(.60,.25,.05)),(.38,(.96,.70,.32)),(.55,(.99,.76,.38)),(.66,(.82,.45,.12)),(.72,(.98,.74,.36)),(.86,(.70,.34,.09))):e=E.new(p);e.color=(*c,1)
        t.links.new(r.outputs['Color'],b.inputs['Base Color']);ball=sph((0,0,0),R,m,192);ball.rotation_euler=(0,math.radians(-14),0)
        ink=mat((.012,.007,.004),0,.07);ink.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=1;iv=mat((1,.97,.9),0,.15,emit=(1,.96,.88,.9))
        def bead(x,y,rx,ry=None):
            o=sph(at(x,y),(rx*K,(ry or rx)*K,.07),ink);n=at(x,y).normalized();o.rotation_euler=n.to_track_quat('Z','Y').to_euler();sph(at(x-.35*rx,y-.4*(ry or rx),.075),.27*rx*K,iv,24)
        def line(p,w=.062):
            tube([at(x,y,.012) for x,y in p],w,ink)
            for q in(p[0],p[-1]):sph(at(*q,.012),w,ink,24)
        # blush: a soft stain in the clay, not a sticker
        for x in(21.6,42.4):
            d=bpy.data.lights.new('b','SPOT');d.energy=26;d.color=(1,.16,.05);d.spot_size=.17;d.spot_blend=1;o=bpy.data.objects.new('b',d);n=at(x,34.2).normalized();o.location=n*5;o.rotation_euler=(-n).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
        eyes=lambda:(bead(26.2,28.4,2.7),bead(37.8,28.4,2.7))
        smile=lambda:line([(27.6,33.6),(29.6,35.4),(32,36),(34.4,35.4),(36.4,33.6)])
        if face=='smile':eyes();smile()
        if face=='wink':line([(23.4,29),(25,27.4),(26.6,27.2),(28.6,28.8)]);bead(37.8,28.4,2.7);smile()
        if face=='devil':
            eyes();smile()
            for sg in(-1,1):
                h=mat((.55,.035,.01),0,.25,bump=.3,sc=12)
                for k in range(26):
                    q=k/25;sph(rot@Vector((sg*(.56+.20*math.sin(q*2.4)),1.0+.46*q,.25)),.15*(1-q)**.75+.008,h,24)
        if face=='halo':
            eyes();smile();h=mat((1,.85,.5),1,.15,emit=(1,.74,.32,2.2));o=lathe([(.52+.05*math.cos(a/16*6.283),.05*math.sin(a/16*6.283)) for a in range(17)],h);o.location=rot@Vector((.12,1.52,0));o.rotation_euler=(.1,-.2,0)
        if face=='sleepy':
            for x in(26,38):line([(x-2.6,28.4),(x-1,29.8),(x+1,29.8),(x+2.6,28.4)])
            bead(32,34.6,1.3,1.5)
        if face=='shock':bead(25.6,27.2,3.5);bead(38.4,27.2,3.5);bead(32,35,2,2.3)
        if face=='smug':
            for x in(26,38):line([(x-2.8,28.6),(x,28.2),(x+2.8,28.6)])
            line([(27.4,35.4),(30.4,35.8),(34,35.2),(36.8,33)])
        if face=='cool':
            line([(28,34.8),(31,35.6),(34.2,35),(36.6,33.2)]);gl=mat((.006,.006,.009),.2,.03);gl.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=1
            for sg in(-1,1):
                bpy.ops.mesh.primitive_cube_add(size=1,location=rot@Vector((sg*.44,.23,1.13)));o=fin(gl,False);o.scale=(.68,.44,.11);e=cam.rotation_euler.copy();o.rotation_euler=e;o.rotation_euler[2]+=sg*.2;q=o.modifiers.new('b','BEVEL');q.width=.16;q.segments=10;bpy.ops.object.shade_smooth()
                tube([rot@Vector((sg*.74,.34,1.06)),rot@Vector((sg*1.02,.36,.75)),rot@Vector((sg*1.17,.34,.25))],.04,gl)
            tube([rot@Vector((-.16,.31,1.2)),rot@Vector((0,.35,1.23)),rot@Vector((.16,.31,1.2))],.04,gl)
        if face=='done-for':
            for x in(26,38):line([(x-2,26.4),(x+2,30.4)]);line([(x+2,26.4),(x-2,30.4)])
            line([(28,35.8),(30,34.4),(32,34),(34,34.4),(36,35.8)])
    else:
        sph((0,0,0),.46,mat((1,.5,.12),emit=(1,.42,.08,5)))
    for a0,a1,z in((1.50,1.60,.02),(1.63,1.86,.034),(1.90,2.08,.026)):
        o=lathe([(a0,-z),(a0,z),((a0+a1)/2,z*1.5),(a1,z),(a1,-z),((a0+a1)/2,-z*1.5),(a0,-z)],rg);o.rotation_euler=(0,math.radians(-14),0)
    # a small moon riding the ring: the one thing off balance
    an=math.radians(-28);p=Vector((1.98*math.cos(an),1.98*math.sin(an),.1));
    from mathutils import Matrix
    sph(Matrix.Rotation(math.radians(-14),3,'Y')@p,.10,mat((.86,.83,.78),0,.6,bump=.6,sc=9),32)
    go('sat-'+face)
