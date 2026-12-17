import bpy,bmesh,math,sys,random
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:];what=a[0];out=a[1];pct=int(a[2]);smp=int(a[3]);R=a[4] if len(a)>4 else ''
random.seed(3);bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
def N(t,k,**kw):
    n=t.nodes.new(k)
    for q,v in kw.items():
        if q in n.inputs: n.inputs[q].default_value=v
        else: setattr(n,q,v)
    return n
class M:
    def __init__(s,n,metal=0,rough=.5):
        s.m=bpy.data.materials.new(n);s.m.use_nodes=True;s.t=s.m.node_tree;s.b=s.t.nodes['Principled BSDF'];s.b.inputs['Metallic'].default_value=metal;s.b.inputs['Roughness'].default_value=rough
        s.o=N(s.t,'ShaderNodeTexCoord').outputs['Object']
    def L(s,x,y): s.t.links.new(x,y)
    def noise(s,sc,det=8,ro=.6,st=(1,1,1),dis=0):
        mp=N(s.t,'ShaderNodeMapping');mp.inputs['Scale'].default_value=st;s.L(s.o,mp.inputs['Vector']);n=N(s.t,'ShaderNodeTexNoise',Scale=sc,Detail=det,Roughness=ro,Distortion=dis);s.L(mp.outputs[0],n.inputs['Vector']);return n.outputs['Fac']
    def ramp(s,f,st):
        r=N(s.t,'ShaderNodeValToRGB');e=r.color_ramp.elements
        while len(e)>2:e.remove(e[1])
        e[0].position,e[0].color=st[0][0],(*st[0][1],1);e[1].position,e[1].color=st[-1][0],(*st[-1][1],1)
        for p,c in st[1:-1]:e.new(p).color=(*c,1)
        s.L(f,r.inputs[0]);return r.outputs[0]
    def mix(s,a,b,f,mode='MIX'):
        n=N(s.t,'ShaderNodeMix');n.data_type='RGBA';n.blend_type=mode
        for i,v in ((6,a),(7,b)):
            if isinstance(v,tuple):n.inputs[i].default_value=(*v,1)
            else:s.L(v,n.inputs[i])
        if isinstance(f,(int,float)):n.inputs[0].default_value=f
        else:s.L(f,n.inputs[0])
        return n.outputs[2]
    def math(s,op,a,b=0):
        n=N(s.t,'ShaderNodeMath');n.operation=op
        for i,v in enumerate((a,b)):
            if isinstance(v,(int,float)):n.inputs[i].default_value=v
            else:s.L(v,n.inputs[i])
        return n.outputs[0]
    def bump(s,h,st=.3,d=.02,prev=None):
        n=N(s.t,'ShaderNodeBump',Strength=st,Distance=d);s.L(h,n.inputs['Height'])
        if prev:s.L(prev,n.inputs['Normal'])
        s.L(n.outputs[0],s.b.inputs['Normal']);return n.outputs[0]
    def col(s,x): s.L(x,s.b.inputs['Base Color'])
    def rough(s,x): s.L(x,s.b.inputs['Roughness'])
    def ao(s,d=.3):
        n=N(s.t,'ShaderNodeAmbientOcclusion',Distance=d);return n.outputs['AO']
    def edge(s,r=.02):
        g=N(s.t,'ShaderNodeNewGeometry');b=N(s.t,'ShaderNodeBevel',Radius=r);v=N(s.t,'ShaderNodeVectorMath');v.operation='DOT_PRODUCT';s.L(g.outputs['Normal'],v.inputs[0]);s.L(b.outputs[0],v.inputs[1]);return s.math('SUBTRACT',1,v.outputs['Value'])
def brass(n='brass',dark=0,sc=1.):
    m=M(n,1,.3);big=m.noise(1.1*sc,6,.6);fine=m.noise(9*sc,10,.7);c=m.ramp(big,[(.3,(.50,.27,.085)),(.55,(.78,.49,.18)),(.75,(.90,.63,.27))])
    ao=m.ramp(m.ao(.35),[(.35,(.10,.045,.018)),(.95,(1,1,1))]);c=m.mix(c,ao,.9,'MULTIPLY')
    tar=m.ramp(fine,[(.52,(0,0,0)),(.72,(1,1,1))]);c=m.mix(c,(.16,.085,.035),m.math('MULTIPLY',tar,.45+dark))
    e=m.ramp(m.edge(.015),[(.0,(0,0,0)),(.10,(1,1,1))]);c=m.mix(c,(1,.80,.44),m.math('MULTIPLY',e,.75));m.col(c)
    m.rough(m.math('ADD',m.math('MULTIPLY',fine,.34),.10));m.bump(m.noise(26*sc,6,.7),.10,.012);return m
def area(p,e,s,c=(1,.9,.74),to=(0,0,0),sy=None):
    d=bpy.data.lights.new('a','AREA');d.energy=e;d.size=s;d.color=c
    if sy:d.shape='RECTANGLE';d.size_y=sy
    o=bpy.data.objects.new('a',d);o.location=p;o.rotation_euler=(Vector(to)-o.location).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
def world(c,s):
    w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;b=w.node_tree.nodes['Background'];b.inputs[0].default_value=(*c,1);b.inputs[1].default_value=s
def cam(p,to,w,h,ortho=None,lens=50):
    c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);o.location=p;o.rotation_euler=(Vector(to)-o.location).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o);S.camera=o
    if ortho:c.type='ORTHO';c.ortho_scale=ortho
    c.lens=lens;S.render.resolution_x=w;S.render.resolution_y=h
def plane(w,h,m,sub=0):
    bpy.ops.mesh.primitive_plane_add(size=1);o=bpy.context.object;o.scale=(w,h,1);bpy.ops.object.transform_apply(scale=True);o.data.materials.append(m.m);return o
def lathe(prof,m,seg=96,loc=(0,0,0),axis='Z'):
    me=bpy.data.meshes.new('l');bm=bmesh.new();rows=[]
    for r,z in prof:rows.append([bm.verts.new((r*math.cos(i/seg*math.tau),r*math.sin(i/seg*math.tau),z)) for i in range(seg)])
    for A,B in zip(rows,rows[1:]):
        for i in range(seg):bm.faces.new((A[i],A[(i+1)%seg],B[(i+1)%seg],B[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
    for p in me.polygons:p.use_smooth=True
    me.materials.append(m.m);o=bpy.data.objects.new('l',me);o.location=loc;S.collection.objects.link(o);return o
def prism(pts,z0,z1,m,bev=.02,loc=(0,0,0)):
    me=bpy.data.meshes.new('p');bm=bmesh.new();lo=[bm.verts.new((x,y,z0)) for x,y in pts];hi=[bm.verts.new((x,y,z1)) for x,y in pts];bm.faces.new(hi);bm.faces.new(lo[::-1])
    n=len(pts)
    for i in range(n):bm.faces.new((lo[i],lo[(i+1)%n],hi[(i+1)%n],hi[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();me.materials.append(m.m);o=bpy.data.objects.new('p',me);o.location=loc;S.collection.objects.link(o)
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=4;b.limit_method='ANGLE'
        for p in me.polygons:p.use_smooth=False
    return o
S.render.film_transparent=True
if what=='wood':
    m=M('walnut',0,.4);w=m.noise(1.2,3,.5,(.12,1.5,1),.6);g=m.noise(7,14,.72,(.10,3.2,1),1.2);p=m.noise(60,4,.6,(.05,3,1))
    c=m.ramp(g,[(.30,(.018,.0065,.003)),(.47,(.070,.028,.011)),(.60,(.135,.060,.024)),(.78,(.21,.105,.044))]);c=m.mix(c,m.ramp(w,[(.35,(.45,.40,.36)),(.65,(1.1,1.05,1))]),.8,'MULTIPLY');c=m.mix(c,(.010,.004,.002),m.ramp(p,[(.58,(0,0,0)),(.70,(1,1,1))]));m.col(c)
    m.rough(m.math('ADD',m.math('MULTIPLY',g,.35),.22));m.bump(p,.25,.01,m.bump(g,.22,.03));m.b.inputs['Coat Weight'].default_value=.25;m.b.inputs['Coat Roughness'].default_value=.22
    # one board with a moulded edge, laid flat
    bpy.ops.mesh.primitive_cube_add(size=1);o=bpy.context.object;o.scale=(13.6,9.4,.5);bpy.ops.object.transform_apply(scale=True);o.data.materials.append(m.m);b=o.modifiers.new('b','BEVEL');b.width=.17;b.segments=6;b.profile=.35
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,.22));o=bpy.context.object;o.scale=(12.7,8.5,.2);bpy.ops.object.transform_apply(scale=True);o.data.materials.append(m.m);b=o.modifiers.new('b','BEVEL');b.width=.07;b.segments=5
    area((-7,6,6),900,3.2);area((7,-3,5),70,5,(.95,.8,.55));world((.5,.42,.32),.10);cam((0,0,20),(0,0,0),2200,1520,13.75)
if what=='ledge':
    m=M('walnut',0,.35);g=m.noise(7,14,.72,(.10,3.2,3.2),1.2);p=m.noise(60,4,.6,(.05,3,3))
    c=m.ramp(g,[(.30,(.022,.008,.004)),(.47,(.085,.034,.013)),(.60,(.16,.072,.029)),(.78,(.25,.125,.052))]);c=m.mix(c,(.012,.005,.002),m.ramp(p,[(.58,(0,0,0)),(.70,(1,1,1))]));m.col(c);m.bump(p,.25,.01,m.bump(g,.2,.03));m.b.inputs['Coat Weight'].default_value=.4;m.b.inputs['Coat Roughness'].default_value=.2
    prof=[(0,-.30),(-.18,-.30),(-.22,-.24),(-.20,-.14),(-.30,-.08),(-.40,-.02),(-.44,.08),(-.40,.18),(-.30,.22),(-.30,.26),(.0,.28)]
    me=bpy.data.meshes.new('l');bm=bmesh.new();A=[bm.verts.new((-7.2,y,z)) for y,z in prof];B=[bm.verts.new((7.2,y,z)) for y,z in prof]
    for i in range(len(prof)-1):bm.faces.new((A[i],B[i],B[i+1],A[i+1]))
    bm.faces.new(A);bm.faces.new(B);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();me.materials.append(m.m);o=bpy.data.objects.new('l',me);S.collection.objects.link(o);b=o.modifiers.new('b','BEVEL');b.width=.03;b.segments=4
    area((-6,-5,5),700,2.4);world((.5,.42,.32),.14);cam((0,-10,0),(0,0,0),2200,94,14.4)
if what=='candle':
    br=brass(sc=1.6);wax=M('wax',0,.42);wax.b.inputs['Subsurface Weight'].default_value=.6;wax.b.inputs['Subsurface Radius'].default_value=(.5,.28,.12);wax.b.inputs['Subsurface Scale'].default_value=.5;c=wax.ramp(wax.noise(1.5,5,.6),[(.3,(.72,.56,.33)),(.7,(.88,.76,.54))]);wax.col(c);wax.bump(wax.noise(3,4,.5),.18,.05)
    lathe([(0,0),(1.05,0),(1.08,.05),(1.02,.10),(.86,.13),(.80,.19),(.84,.24),(.72,.30),(.40,.42),(.24,.58),(.19,.70),(.27,.78),(.27,.84),(.17,.90),(.14,1.10),(.20,1.28),(.30,1.42),(.32,1.52),(.22,1.64),(.15,1.72),(.22,1.80),(.22,1.85),(.18,1.90),(.30,1.98),(.66,2.06),(.72,2.12),(.70,2.15),(.40,2.12),(.36,2.14),(.36,2.46),(.39,2.50),(.39,2.55),(.33,2.56),(.31,2.4)],br)
    import mathutils
    pr=[];H=2.6
    for i in range(40):
        z=2.3+i/39*H;pr.append((.285+.008*math.sin(i*.9),z))
    pr+=[(.27,2.3+H+.03),(.22,2.3+H+.02),(.12,2.3+H-.05),(0,2.3+H-.07)];o=lathe(pr,wax,120)
    for v in o.data.vertices: # runs and drips down one side
        an=math.atan2(v.co.y,v.co.x);top=2.3+H
        for c0,ln,wd,am in((-1.9,1.5,.20,.075),(-1.1,.8,.16,.06),(-2.6,1.05,.15,.06),(-.4,1.9,.17,.07),(1.5,1.2,.2,.07)):
            d=(an-c0+math.pi)%math.tau-math.pi;t=(top-v.co.z)/ln
            if -.1<t<1.08:
                f=math.exp(-(d/wd)**2)*am*(1 if t<.82 else math.sqrt(max(0,1-((t-.82)/.26)**2))*1.25);r=math.hypot(v.co.x,v.co.y)
                if r>.2:v.co.x*=(r+f)/r;v.co.y*=(r+f)/r
    wk=M('wick',0,.9);wk.b.inputs['Base Color'].default_value=(.012,.008,.006,1);lathe([(0,2.3+H-.1),(.022,2.3+H-.1),(.02,2.3+H+.14),(.026,2.3+H+.2),(0,2.3+H+.21)],wk,12)
    area((-4,-4,6),420,2,(1,.86,.66),(0,0,2));area((4,2,4),160,2.4,(1,.82,.55),(0,0,2));area((0,0,5.8),6,.3,(1,.6,.25),(0,0,0));world((.5,.42,.32),.12);cam((0,-16,4.2),(0,0,2.5),420,960,None,86)
if what=='vellum':
    m=M('v',0,.62);b=m.noise(.55,6,.62);c=m.noise(2.6,10,.7,dis=.8);f=m.noise(26,8,.7,(1,.30,1));v=m.noise(1.3,12,.75,dis=2.2)
    k=m.ramp(b,[(.30,(.46,.285,.125)),(.5,(.56,.37,.180)),(.70,(.64,.45,.240))]);k=m.mix(k,m.ramp(c,[(.36,(.80,.72,.62)),(.60,(1,1,1))]),.75,'MULTIPLY');k=m.mix(k,m.ramp(f,[(.36,(.86,.82,.74)),(.58,(1,1,1))]),.6,'MULTIPLY')
    vn=m.ramp(m.math('ABSOLUTE',m.math('SUBTRACT',v,.5)),[(.0,(.84,.76,.66)),(.022,(1,1,1))]);k=m.mix(k,vn,.55,'MULTIPLY');sp=m.ramp(m.noise(44,3,.5),[(.70,(1,1,1)),(.76,(.55,.36,.2))]);k=m.mix(k,sp,.5,'MULTIPLY');m.col(k)
    m.bump(f,.16,.02,m.bump(c,.30,.05,m.bump(b,.25,.3)));plane(16,16,m);area((-9,9,8),2300,5,(1,.94,.84));area((0,0,14),900,12,(1,.95,.88));world((1,.95,.9),.22);cam((0,0,20),(0,0,0),1800,1800,9);S.render.film_transparent=False
if what=='hide':
    m=M('h',0,.45);im=N(m.t,'ShaderNodeTexImage');im.image=bpy.data.images.load(R+'/assets/props/transcripture-leather.webp');im.image.colorspace_settings.name='Non-Color';mp=N(m.t,'ShaderNodeMapping');mp.inputs['Location'].default_value=(.5,.5,0);m.L(m.o,mp.inputs[0]);m.L(mp.outputs[0],im.inputs[0]);h=im.outputs[0]
    k=m.ramp(h,[(.1,(.020,.0055,.003)),(.6,(.062,.019,.008)),(1,(.10,.032,.013))]);m.col(k);m.bump(h,.8,.012);m.rough(m.ramp(h,[(.2,(.62,.62,.62)),(.9,(.36,.36,.36))]));plane(3,3,m);d=bpy.data.lights.new('s','SUN');d.energy=3.4;d.angle=.3;d.color=(1,.9,.75);o=bpy.data.objects.new('s',d);o.rotation_euler=(math.radians(48),0,math.radians(-135)+math.pi);S.collection.objects.link(o);world((1,.85,.65),.5);cam((0,0,5),(0,0,0),1024,1024,1);S.render.film_transparent=False
# ── Synchromesh: an astrolabe of brass and dark enamel, one unit to a hundred of the diagram ──
def ring(r0,r1,z0,z1,m,bev=.03,seg=256):
    o=lathe([(r0,z0),(r0,z1-bev),(r0+bev*.3,z1-bev*.3),(r0+bev,z1),(r1-bev,z1),(r1-bev*.3,z1-bev*.3),(r1,z1-bev),(r1,z0)],m,seg);return o
def ticks(r,n,l,w,z,m,h=.02,skip=None):
    me=bpy.data.meshes.new('t');bm=bmesh.new()
    for i in range(n):
        if skip and i%skip==0:continue
        a=i/n*math.tau;ca,sa=math.cos(a),math.sin(a);q=[(r,-w),(r+l,-w),(r+l,w),(r,w)];A=[bm.verts.new((x*ca-y*sa,x*sa+y*ca,z-h)) for x,y in q];B=[bm.verts.new((x*ca-y*sa,x*sa+y*ca,z+h)) for x,y in q];bm.faces.new(B)
        for k in range(4):bm.faces.new((A[k],A[(k+1)%4],B[(k+1)%4],B[k]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();me.materials.append(m.m);o=bpy.data.objects.new('t',me);S.collection.objects.link(o)
def enamel(c1,c2,n='en'):
    m=M(n,0,.16);k=m.ramp(m.noise(.9,8,.65),[(.3,c1),(.7,c2)]);m.col(k);m.b.inputs['Coat Weight'].default_value=.7;m.b.inputs['Coat Roughness'].default_value=.06;m.bump(m.noise(1.4,3,.5),.05,.05);m.rough(m.math('ADD',m.math('MULTIPLY',m.noise(6,8,.7),.4),.10));return m
def rig():
    area((-8,9,9),2300,3.6,(1,.88,.70));area((9,-4,6),380,3,(1,.55,.28));area((-2,-10,7),150,6,(.8,.75,.8));world((1,.72,.5),.10);cam((0,0,40),(0,0,0),2200,2200,14.6)
if what=='dish':
    br=brass(sc=.8);dk=M('black',.6,.45);dk.b.inputs['Base Color'].default_value=(.012,.009,.008,1);dk.bump(dk.noise(5,8,.7),.15,.03)
    en=enamel((.0035,.003,.006),(.013,.008,.010));g2=M('engr',.0,.8);g2.b.inputs['Base Color'].default_value=(.010,.005,.003,1)
    lathe([(0,-.42),(1.6,-.41),(3.4,-.34),(4.8,-.24),(5.62,-.12),(5.80,-.02),(5.86,.02)],en,256)
    # rails for the four inner orbits, let into the enamel
    for r,z in((1.5,-.405),(2.5,-.385),(3.5,-.33),(4.4,-.265)):
        ring(r-.052,r+.052,z-.1,z+.045,br,.02);ring(r-.013,r+.013,z,z+.052,g2,.003)
    for r,z in((5.30,-.165),(5.76,-.04)):ring(r-.018,r+.018,z-.05,z+.03,br,.008)
    ring(5.88,6.08,-.2,.16,br,.05);ticks(5.92,360,.06,.006,.16,g2,.006);ticks(5.92,72,.12,.011,.16,g2,.008)
    ring(6.08,6.32,-.2,-.05,dk,.02)  # the gear's slot
    ring(6.32,6.42,-.2,.22,br,.04);ring(6.42,6.67,-.2,.10,dk,.02);ring(6.67,7.02,-.2,.26,br,.08);ring(6.80,6.86,.2,.30,br,.02)
    for k in range(12):
        an=(k+.5)/12*math.tau;x,y=6.9*math.cos(an),6.9*math.sin(an);lathe([(0,.36),(.06,.355),(.10,.31),(.105,.25)],br,28,(x,y,0));o=prism([(-.1,-.009),(.1,-.009),(.1,.009),(-.1,.009)],.34,.366,g2,0,(x,y,0));o.rotation_euler[2]=an*3.7
    # the boss at the centre, under the present
    lathe([(.36,-.5),(.62,-.40),(.66,-.36),(.60,-.31),(.50,-.28),(.44,-.22),(.36,-.20),(.33,-.26),(0,-.26)],br,128);ticks(.50,48,.08,.010,-.30,g2,.02)
    rig()
if what=='gear':
    br=brass(sc=1.4,dark=.1);pts=[];n=96
    for i in range(n):
        for f,r in((.0,6.17),(.16,6.17),(.30,6.29),(.56,6.29),(.70,6.17),(.85,6.17)):
            q=(i+f)/n*math.tau;pts.append((r*math.cos(q),r*math.sin(q)))
    me=bpy.data.meshes.new('g');bm=bmesh.new();k=len(pts);inn=[(6.10*math.cos(i/k*math.tau+.0),6.10*math.sin(i/k*math.tau)) for i in range(k)]
    rows=[[bm.verts.new((x,y,z)) for x,y in P] for P,z in((pts,0),(pts,.08),(inn,.08),(inn,0))]
    for A,B in zip(rows,rows[1:]):
        for i in range(k):bm.faces.new((A[i],A[(i+1)%k],B[(i+1)%k],B[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();me.materials.append(br.m);o=bpy.data.objects.new('g',me);S.collection.objects.link(o);b=o.modifiers.new('b','BEVEL');b.width=.012;b.segments=3;b.limit_method='ANGLE'
    area((0,0,14),300,16,(1,.80,.58));area((-8,9,9),420,5,(1,.88,.70));world((1,.72,.5),.25);cam((0,0,40),(0,0,0),2200,2200,14.6)
if what=='medal' or what=='knob':
    br=brass(sc=3)
    def sil(k,r):
        P=[]
        if k=='person':return [(r*math.cos(i/64*math.tau),r*math.sin(i/64*math.tau)) for i in range(64)]
        if k=='text':h=r*.9;return [(-h,-h),(h,-h),(h,h),(-h,h)]
        if k=='order':return [(1.08*r*math.cos(i*math.pi/3),1.08*r*math.sin(i*math.pi/3)) for i in range(6)]
        if k=='practice':q=r*1.22;return [(0,-q),(q,0),(0,q),(-q,0)]
        if k=='myth':return [((r*.9 if i%2 else r*1.2)*math.cos(i*math.pi/8),(r*.9 if i%2 else r*1.2)*math.sin(i*math.pi/8)) for i in range(16)]
        m=r*.92;c=r*.45;return [(m-c,m),(-m,m),(-m,-m+c),(-m+c,-m),(m,-m),(m,m-c)]
    if what=='medal':
        C={'myth':((.10,.010,.022),(.19,.030,.05)),'text':((.095,.038,.010),(.17,.075,.022)),'practice':((.010,.060,.036),(.025,.11,.066)),'order':((.012,.036,.075),(.028,.07,.13)),'person':((.030,.026,.022),(.062,.052,.043)),'media':((.10,.028,.014),(.19,.06,.032))}
        for i,k in enumerate(['myth','text','practice','order','person','media']):
            x=(i-2.5)*2.8;prism(sil(k,1.0),-.2,.12,br,.07,(x,0,0))
            rim=prism(sil(k,.84),.0,.5,br,0,(x,0,0))
            host=S.collection.objects[-2];bo=host.modifiers.new('c','BOOLEAN');bo.operation='DIFFERENCE';bo.object=rim;rim.hide_render=True;rim.location=(x,0,-.02)
            en=enamel(*C[k],k);prism(sil(k,.85),-.15,.035,en,.03,(x,0,0))
        area((-6,7,7),900,5,(1,.9,.74),(0,0,0),9);area((6,-5,5),160,6,(1,.6,.34));world((1,.8,.6),.22);cam((0,0,30),(0,0,0),2016,336,16.8)
    else:
        en=enamel((.005,.004,.006),(.016,.011,.011));lathe([(1.0,-.2),(1.0,.05),(.97,.12),(.90,.15),(.84,.13),(.80,.06),(.79,-.02)],br,160);lathe([(.80,-.04),(.60,.0),(.3,.03),(0,.04)],en,128)
        kn=[]
        for i in range(60):
            q=i/60*math.tau;kn.append((1.06*math.cos(q),1.06*math.sin(q)))
        prism([((1.07 if i%2 else 1.02)*math.cos(i/120*math.tau),(1.07 if i%2 else 1.02)*math.sin(i/120*math.tau)) for i in range(120)],-.22,-.03,br,.01)
        area((-5,6,6),520,3,(1,.9,.74));area((5,-4,4),90,4,(1,.6,.34));world((1,.8,.6),.18);cam((0,0,20),(0,0,0),320,320,2.3)
def box(sx,sy,sz,loc,m,bev=.05,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.scale=(sx,sy,sz);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m.m)
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=4
    return o
def turn(prof,m,loc,rot,seg=96):
    o=lathe(prof,m,seg,loc);o.rotation_euler=rot;return o
if what in('works','cog'):
    br=brass(sc=1.3);old=brass('old',dark=.25,sc=2.2);en=enamel((.004,.030,.027),(.012,.070,.062));dk=M('iron',.7,.42);dk.b.inputs['Base Color'].default_value=(.020,.022,.022,1);dk.bump(dk.noise(9,8,.7),.2,.02)
    pa=M('paper',0,.75);k=pa.ramp(pa.noise(2.2,8,.6),[(.3,(.58,.44,.27)),(.7,(.80,.68,.48))]);pa.col(k);pa.bump(pa.noise(20,6,.6),.15,.02);ink=M('ink',0,.7);ink.b.inputs['Base Color'].default_value=(.03,.018,.010,1)
    def gear(n,r,d,m,th=.16,hole=.16,spk=5):
        P=[]
        for i in range(n):
            for f,q in((.0,r-d),(.14,r-d),(.30,r),(.54,r),(.70,r-d),(.85,r-d)):
                a=(i+f)/n*math.tau;P.append((q*math.cos(a),q*math.sin(a)))
        o=prism(P,0,th,m,.012)
        for j in range(spk):
            a=(j+.5)/spk*math.tau;rr=r*.50;R0=r*.24;pts=[]
            w=math.pi/spk*.70
            for t in range(9):aa=a-w+2*w*t/8;pts.append((r*.74*math.cos(aa),r*.74*math.sin(aa)))
            for t in range(9):aa=a+w*.62-2*w*.62*t/8;pts.append((r*.36*math.cos(aa),r*.36*math.sin(aa)))
            c=prism(pts,-.2,th+.2,m,0);b=o.modifiers.new('c','BOOLEAN');b.operation='DIFFERENCE';b.object=c;c.hide_render=True
        lathe([(0,th+.12),(r*.10,th+.11),(r*.14,th+.06),(r*.22,th+.05),(r*.25,th)],m,64);return o
    if what=='cog':
        gear(24,1.0,.13,br);area((0,0,9),70,9,(1,.84,.62));area((-5,6,6),260,3,(1,.9,.74));world((.6,.9,.85),.16);cam((0,0,20),(0,0,0),360,360,2.06)
    else:
        box(16.4,2.2,.34,(0,0,.17),br,.06);box(16.4,1.9,.22,(0,0,.44),en,.05);box(16.4,2.0,.07,(0,0,.58),br,.025)
        for i in range(17):
            turn([(0,.07),(.05,.06),(.075,.02),(.08,-.02)],br,(-8+i,-1.1,.17),(math.pi/2,0,0),20)
        # the pipe that carries the work along, behind everything
        turn([(.17,-7),(.17,7)],old,(0,.45,1.0),(0,math.pi/2,0),48)
        for x in(-4,0,4):turn([(.17,-.22),(.27,-.2),(.27,-.08),(.2,-.06),(.2,.06),(.27,.08),(.27,.2),(.17,.22)],br,(x,.45,1.0),(0,math.pi/2,0),48)
        # 1 the hopper, with a slip of paper going in
        x=-6;box(1.7,1.4,.85,(x,0,1.05),en,.08);box(1.82,1.5,.10,(x,0,1.5),br,.03);box(1.82,1.5,.10,(x,0,.66),br,.03)
        lathe([(.30,1.5),(.30,1.78),(.36,1.82),(.36,1.90),(.30,1.94),(.42,2.10),(1.12,2.86),(1.20,2.90),(1.22,2.98),(1.16,3.02),(1.08,2.96),(.34,2.12),(.2,1.9)],br,128,(x,0,0))
        me=bpy.data.meshes.new('s');bm=bmesh.new();R_=[]
        for i in range(25):
            t=i/24;z=2.35+t*1.55;y=.10-.55*t*t;R_.append([bm.verts.new((u*.62+.10+.16*t,y+.06*math.sin(u*2),z)) for u in[-1+j/6 for j in range(13)]])
        for A,B in zip(R_,R_[1:]):
            for i in range(12):bm.faces.new((A[i],A[i+1],B[i+1],B[i]))
        bm.to_mesh(me);bm.free()
        for p in me.polygons:p.use_smooth=True
        me.materials.append(pa.m);o=bpy.data.objects.new('slip',me);o.location=(x,0,0);o.rotation_euler=(0,.10,.12);S.collection.objects.link(o);q=o.modifiers.new('s','SOLIDIFY');q.thickness=.015
        # 2 the sieve: a drum of brass mesh between two wheels
        x=-2;bpy.ops.mesh.primitive_cylinder_add(vertices=44,radius=.92,depth=2.0,end_fill_type='NOTHING');o=bpy.context.object
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.object.mode_set(mode='OBJECT')
        me=bpy.data.meshes.new('m');bm=bmesh.new();g=[[bm.verts.new((.92*math.cos((i+.5*(j%2))/44*math.tau),.92*math.sin((i+.5*(j%2))/44*math.tau),-1+j/9)) for i in range(44)] for j in range(19)]
        for j in range(18):
            for i in range(44):bm.faces.new((g[j][i],g[j][(i+1)%44],g[j+1][(i+1)%44],g[j+1][i]))
        bm.to_mesh(me);bm.free();o.data=me;me.materials.append(br.m);o.rotation_euler=(0,math.pi/2,0);o.location=(x,-.05,1.82);w=o.modifiers.new('w','WIREFRAME');w.thickness=.034
        for s0 in(-1.02,1.02):turn([(.84,-.07),(1.06,-.07),(1.10,-.03),(1.10,.03),(1.06,.07),(.84,.07),(.82,0),(.84,-.07)],br,(x+s0,-.05,1.82),(0,math.pi/2,0),96)
        turn([(.07,-1.5),(.07,1.5)],dk,(x,-.05,1.82),(0,math.pi/2,0),24)
        for s0 in(-1.35,1.35):box(.14,.34,1.3,(x+s0,-.05,1.2),br,.04);turn([(0,.14),(.16,.12),(.20,.04),(.20,-.12)],br,(x+s0*1.02,-.05,1.82),(0,math.copysign(math.pi/2,s0),0),40)
        for i in range(26):
            box(.16+.12*random.random(),.012,.10+.10*random.random(),(x+random.uniform(-.85,.85),random.uniform(-.5,.4),random.uniform(1.05,2.35)),random.choice([pa,pa,pa,en,old]),0,(random.uniform(-1,1),random.uniform(-1,1),random.uniform(-1,1)))
        # 3 the sorting tray: some pieces kept, some left lying
        x=2;tl=math.radians(38);hold=bpy.data.objects.new('t',None);S.collection.objects.link(hold)
        L=[box(2.9,1.9,.10,(0,0,0),en,.02)]
        for yy in(-.95,0,.95):L.append(box(3.0,.09,.40,(0,yy,.17),br,.025))
        for xx in(-1.46,-.49,.49,1.46):L.append(box(.09,1.98,.40,(xx,0,.17),br,.025))
        keep=[1,0,1,1,1,0]
        for i in range(6):
            cx=(-.975,0,.975)[i%3];cy=(.475,-.475)[i//3]
            if keep[i]:
                L.append(box(.66,.64,.10,(cx,cy,.14),pa,.015,(0,0,random.uniform(-.1,.1))))
                for l in range(3):L.append(box(.42-.1*(l==2),.035,.012,(cx-.03*(l==2),cy+.14-l*.14,.196),ink,0))
            else:L.append(box(.5,.48,.07,(cx+.06,cy-.04,.10),dk,.02,(0,0,.5)))
        for o in L:o.parent=hold
        hold.location=(x,-.05,1.78);hold.rotation_euler=(tl,0,0)
        for s0 in(-1.2,1.2):box(.14,.16,1.25,(x+s0,.35,1.2),br,.04);box(.14,.14,.7,(x+s0,-.55,.92),br,.04)
        # 4 the finished card, on its stand
        x=6;hold=bpy.data.objects.new('c',None);S.collection.objects.link(hold);L=[box(1.75,.07,2.35,(0,0,0),pa,.02)]
        L.append(box(1.0,.02,.13,(-.2,-.042,.92),ink,0))
        for i,w in enumerate((1.36,1.36,1.28,.8)):L.append(box(w,.02,.05,(-.5*(1.36-w),-.042,.64-i*.15),ink,0))
        L.append(box(1.36,.02,.72,(0,-.043,-.36),en,.01));L.append(box(.5,.02,.5,(-.3,-.056,-.36),old,.01))
        for i in range(2):L.append(box(1.36-.4*i,.02,.05,(-.2*i,-.042,-.88-i*.13),ink,0))
        for o in L:o.parent=hold
        hold.location=(x,-.05,1.98);hold.rotation_euler=(-.20,0,-.16)
        box(2.0,.62,.12,(x,-.1,.72),br,.04,(0,0,-.16));box(2.0,.10,.24,(x-.03,-.36,.84),br,.04,(0,0,-.16));box(.12,.12,2.0,(x+.02,.42,1.6),br,.04,(.12,0,-.16))
        area((-9,-8,9),1500,2.6,(1,.86,.66),(0,0,1.5));area((-2,-9,6),240,5,(1,.84,.62),(1,0,1.4));area((9,5,5),700,4,(.35,.95,.85),(2,0,1.6));area((-7,6,4),260,4,(.35,.95,.85),(-3,0,1.6));world((.5,.9,.82),.13)
        cam((0,-40,8.5),(0,0,2.02),2240,640,None,86);S.camera.data.sensor_width=36
        S.camera.data.lens=36*41/16.05
if what in('balance','lookback','logger','train'):
    br=brass(sc=1.3);old=brass('old',dark=.25,sc=2.2);en=enamel((.004,.030,.027),(.012,.070,.062));en2=enamel((.002,.014,.013),(.006,.034,.031));dk=M('iron',.7,.42);dk.b.inputs['Base Color'].default_value=(.020,.022,.022,1);dk.bump(dk.noise(9,8,.7),.2,.02)
    pa=M('paper',0,.75);k=pa.ramp(pa.noise(2.2,8,.6),[(.3,(.58,.44,.27)),(.7,(.80,.68,.48))]);pa.col(k);pa.bump(pa.noise(20,6,.6),.15,.02);ink=M('ink',0,.7);ink.b.inputs['Base Color'].default_value=(.03,.018,.010,1)
    hide=M('hide',0,.45);hide.col(hide.ramp(hide.noise(5,9,.7),[(.35,(.020,.008,.004)),(.7,(.085,.032,.014))]));hide.bump(hide.noise(34,6,.7),.35,.02)
    def rod(a,b,r,m,seg=20):
        a=Vector(a);b=Vector(b);d=b-a;o=lathe([(0,0),(r,0),(r,d.length),(0,d.length)],m,seg,a);o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y');return o
    def group(L,loc,rot):
        h=bpy.data.objects.new('h',None);S.collection.objects.link(h)
        for o in L:o.parent=h
        h.location=loc;h.rotation_euler=rot;return h
    def sheet(x,w,curve,m,n=70,wob=.03):
        me=bpy.data.meshes.new('s');bm=bmesh.new();R_=[]
        for i in range(n+1):
            y,z=curve(i/n);R_.append([bm.verts.new((x+(j/10-.5)*w+.05*math.sin(i*.09+x),y,z+wob*math.sin(j*.7+i*.12+x)*min(1,i/20))) for j in range(11)])
        for A,B in zip(R_,R_[1:]):
            for i in range(10):bm.faces.new((A[i],A[i+1],B[i+1],B[i]))
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
        for p in me.polygons:p.use_smooth=True
        me.materials.append(m.m);o=bpy.data.objects.new('s',me);S.collection.objects.link(o);q=o.modifiers.new('s','SOLIDIFY');q.thickness=.02;return o
    def card(w,h,seed=0,pic=True):
        random.seed(seed);L=[box(w,.05,h,(0,0,0),pa,.015),box(w*.55,.02,h*.055,(-w*.13,-.03,h*.39),ink,0)];z=h*.27
        for i in range(3):
            f=.78 if i<2 else .5;L.append(box(w*f,.02,h*.022,(-w*(.78-f)/2,-.03,z),ink,0));z-=h*.075
        if pic:L.append(box(w*.78,.02,h*.34,(0,-.032,-h*.17),en,.01));L.append(box(w*.28,.02,h*.22,(-w*.17,-.045,-h*.17),old,.01))
        return L
    def bench():
        box(16.4,2.2,.34,(0,0,.17),br,.06);box(16.4,1.9,.22,(0,0,.44),en,.05);box(16.4,2.0,.07,(0,0,.58),br,.025)
        for i in range(17):turn([(0,.07),(.05,.06),(.075,.02),(.08,-.02)],br,(-8+i,-1.1,.17),(math.pi/2,0,0),20)
    def rig(h,zc,far=40,up=8.5):
        area((-9,-8,9),1500,2.6,(1,.86,.66),(0,0,1.5));area((-2,-9,6),240,5,(1,.84,.62),(1,0,1.4));area((9,5,5),700,4,(.35,.95,.85),(2,0,1.6));area((-7,6,4),260,4,(.35,.95,.85),(-3,0,1.6));world((.5,.9,.82),.13)
        cam((0,-far,up),(0,0,zc),2240,h,None,86);S.camera.data.sensor_width=36;S.camera.data.lens=36*(far+1)/16.05
    if what=='balance':
        bench();tilt=math.radians(9);top=6.15
        lathe([(0,.6),(1.25,.6),(1.28,.7),(1.1,.82),(.62,.92),(.36,1.15),(.26,1.5),(.30,1.62),(.22,1.75),(.19,3.0),(.27,3.1),(.27,3.2),(.19,3.3),(.16,5.2),(.26,5.3),(.30,5.45),(.2,5.6),(.12,5.75),(0,5.75)],br,96)
        # the beam, pierced, and the needle that points at what weighs more
        P=[(-4.7,.07),(-2.6,.20),(-.7,.36),(0,.46),(.7,.36),(2.6,.20),(4.7,.07),(4.7,-.07),(2.6,-.14),(0,-.22),(-2.6,-.14),(-4.7,-.07)]
        b=prism(P,-.09,.09,br,.03);b.rotation_euler=(math.pi/2,0,0);L=[b]
        for s0 in(-1,1):
            c=prism([(s0*.8,.17),(s0*2.9,.07),(s0*2.9,-.05),(s0*.8,-.09)],-.3,.3,br,0);c.rotation_euler=(math.pi/2,0,0);q=b.modifiers.new('c','BOOLEAN');q.operation='DIFFERENCE';q.object=c;c.hide_render=True;L.append(c)
            L.append(turn([(0,.16),(.10,.15),(.15,.08),(.15,-.08),(.10,-.15),(0,-.16)],br,(s0*4.7,0,0),(math.pi/2,0,0),40))
        L.append(turn([(0,.22),(.16,.21),(.26,.14),(.30,.02),(.30,-.14)],br,(0,-.02,.08),(math.pi/2,0,0),64));n=prism([(-.05,0),(.05,0),(.012,-2.0),(-.012,-2.0)],-.02,.02,dk,0);n.rotation_euler=(math.pi/2,0,0);n.location=(0,-.34,0);L.append(n)
        group(L,(0,0,top-.35),(0,tilt,0))
        arc=[];
        for i in range(21):a=-.42+.84*i/20-math.pi/2;arc.append((2.12*math.cos(a),2.12*math.sin(a)))
        for i in range(20,-1,-1):a=-.42+.84*i/20-math.pi/2;arc.append((1.78*math.cos(a),1.78*math.sin(a)))
        o=prism(arc,-.04,.04,pa,.01);o.rotation_euler=(math.pi/2,0,0);o.location=(0,-.27,top-.35)
        for i in range(13):
            a=-.36+.72*i/12-math.pi/2;q=box(.02,.02,.2 if i%3 else .28,(1.97*math.cos(a),-.33,top-.35+1.97*math.sin(a)),ink,0,(0,-(a+math.pi/2),0))
        def pan(s0,drop):
            px=s0*4.7*math.cos(tilt);pz=top-.35-s0*4.7*math.sin(tilt);z=pz-drop;R0=1.75
            for i in range(3):
                a=i/3*math.tau+.5+math.pi/2;e=(px+R0*.97*math.cos(a),R0*.62*math.sin(a),z+.1);u=Vector((px,0,pz-.1));v=Vector(e);n=int((v-u).length/.17)
                for j in range(n):
                    bpy.ops.mesh.primitive_torus_add(major_radius=.075,minor_radius=.017,major_segments=14,minor_segments=6,location=u.lerp(v,(j+.5)/n));t=bpy.context.object;t.rotation_mode='QUATERNION';t.rotation_quaternion=(v-u).to_track_quat('X','Z')@Vector((1,0,0)).rotation_difference(Vector((1,0,0)));t.scale=(1.35,.8,1)
                    if j%2:t.rotation_quaternion=t.rotation_quaternion@__import__('mathutils').Quaternion((1,0,0),math.pi/2)
                    t.data.materials.append(br.m);bpy.ops.object.shade_smooth()
            d=lathe([(0,-.16),(.9,-.14),(1.5,-.03),(1.72,.10),(1.80,.12),(1.80,.17),(1.72,.17),(1.48,.04),(.9,-.07),(0,-.09)],br,128,(px,0,z));d.scale=(1,.64,1);return px,z
        px,z=pan(-1,2.75)
        for i,(dx,r,y) in enumerate(((-.5,-.14,.12),(.52,.13,-.12))):group(card(1.12,1.5,i,i==1),(px+dx,y,z+.70),(-.17,r*.5,r))
        px,z=pan(1,3.25);random.seed(4);zz=z-.05
        for i,(w,h) in enumerate(((2.35,1.0),(2.0,.82),(1.6,.70))):
            L=[box(w,1.3-.12*i,h,(0,0,h/2),en,.05),box(w+.06,1.36-.12*i,.09,(0,0,.07),br,.02),box(w+.06,1.36-.12*i,.09,(0,0,h-.07),br,.02)]
            for x0 in(-w*.36,w*.36):L.append(box(.16,1.38-.12*i,h+.02,(x0,0,h/2),br,.02))
            f=-(1.3-.12*i)/2
            L.append(turn([(0,.10),(.12,.09),(.19,.05),(.21,-.02)],br,(0,f-.02,h/2),(math.pi/2,0,0),40));L.append(box(.035,.04,.13,(0,f-.12,h/2-.02),ink,0))
            for x0 in(-w*.36,w*.36):
                for z0 in(.07,h-.07):L.append(turn([(0,.05),(.035,.045),(.05,0)],br,(x0,f-.05,z0),(math.pi/2,0,0),14))
            group(L,(px+(-.05,.08,-.06)[i],0,zz),(0,0,(.05,-.10,.12)[i]));zz+=h+.005
        rig(1000,3.28)
    if what=='lookback':
        bench()
        # the old way: three whole files, unrolled to the floor and past it
        for q,(x,ln,r) in enumerate(((-6.6,.80,.62),(-4.45,.86,.50),(-2.3,.72,.70))):
            y0=.42;z0=.62+r;turn([(0,-.98),(r,-.98),(r,.98),(0,.98)],pa,(x,y0,z0),(0,math.pi/2,0),72)
            for e in(-1,1):
                for rr in(.2,.35,.5,.65,.8,.95):turn([(r*rr,.0),(r*rr+.018,.0),(r*rr+.018,.012),(r*rr,.012)],ink,(x+e*.985,y0,z0),(0,e*math.pi/2,0),48)
                turn([(0,.30),(.10,.28),(.14,.2),(.09,.1),(.13,0),(.13,-.05)],br,(x+e*.98,y0,z0),(0,e*math.pi/2,0),32)
            def curve(t,r=r,y0=y0,z0=z0,ln=ln):
                s=t*5.2*ln
                a=min(s/r,1.15);
                if s<=1.15*r:return(y0-r*math.sin(a),z0+r*math.cos(a)+.01)
                y=y0-r*math.sin(1.15);z=z0+r*math.cos(1.15);s-=1.15*r
                p=[(y,z),(-.55,.78),(-1.02,.66),(-1.30,.30),(-1.34,-.4),(-1.20,-1.1),(-1.52,-1.75),(-1.2,-2.2)]
                for A,B in zip(p,p[1:]):
                    d=math.hypot(B[0]-A[0],B[1]-A[1])
                    if s<=d:k=s/d;return(A[0]+(B[0]-A[0])*k,A[1]+(B[1]-A[1])*k)
                    s-=d
                return p[-1]
            o=sheet(x,1.86,curve,pa,90,.02);m=o.modifiers.new('sm','SMOOTH');m.iterations=14;m.factor=.6
            random.seed(q)
            for i in range(34):
                t=.16+i*.0245;y,z=curve(t);y2,z2=curve(t+.006);a=math.atan2(z2-z,y2-y)
                if t>.95:break
                w=random.uniform(1.0,1.5) if i%6 else .7
                box(w,.045,.012,(x-(1.5-w)/2,y-.03*abs(math.sin(a))-.0,z+.045*abs(math.cos(a))+.0),ink,0,(a,0,0))
        # with Lookback: a cabinet of three shut drawers, one open on a single card
        cx=4.35;box(6.4,1.5,.16,(cx,.1,.70),br,.04);box(6.2,1.4,2.2,(cx,.15,1.86),en,.05);box(6.5,1.6,.16,(cx,.1,3.02),br,.05);box(5.9,1.2,.10,(cx,.15,3.13),en,.03)
        for i in range(3):
            x=cx+(i-1)*2.02;yy=-.62-(.95 if i==1 else 0)
            if i==1:
                box(1.72,.3,1.76,(x,-.5,1.86),ink,0)
                for e in(-1,1):box(.07,1.0,1.1,(x+e*.80,-1.05,1.55),en,.02)
                box(1.6,1.0,.08,(x,-1.05,1.05),en,0)
                group(card(1.36,1.72,5),(x+.02,-1.0,2.35),(-.12,.03,.04))
            box(1.82,.12,1.86 if i!=1 else 1.12,(x,yy,1.86 if i!=1 else 1.49),br,.035);box(1.60,.14,1.64 if i!=1 else .90,(x,yy-.01,1.86 if i!=1 else 1.49),en,.03)
            z=2.22 if i!=1 else 1.66
            box(1.06,.16,.46,(x,yy-.02,z),br,.03);box(.90,.17,.31,(x,yy-.025,z),pa,.01)
            turn([(0,.28),(.10,.27),(.155,.20),(.14,.12),(.07,.06),(.09,0),(.17,-.02)],br,(x,yy-.07,z-.58 if i!=1 else z-.44),(math.pi/2,0,0),40)
        rig(880,1.22)
    if what=='logger':
        bench()
        # the daily note: an open book on a brass rest, years of entries on its left
        L=[box(5.0,.10,3.0,(0,.10,0),hide,.04)]
        for e in(-1,1):
            for k_ in range(4):L.append(box(2.34-.03*k_,.05,2.78,(e*1.21,.02-.045*k_,0),pa,.015,(0,0,e*.015*k_)))
            for i in range(11 if e<0 else 4):
                w=1.75 if (i*7)%5 else 1.2;L.append(box(w,.02,.05,(e*1.21-(1.75-w)/2,-.155,1.06-i*.20),ink,0))
        L.append(box(1.75,.02,.62,(1.21,-.155,-.30),old,.01));L.append(box(.10,.02,3.3,(.10,-.15,-.25),en,0))
        group(L,(-5.15,-.05,2.12),(-.42,0,.10));box(4.2,.7,.12,(-5.15,-.45,.70),br,.04,(0,0,.10));box(4.2,.10,.26,(-5.12,-.78,.82),br,.04,(0,0,.10));box(.14,.14,2.4,(-5.2,.75,1.6),br,.04,(.2,0,0))
        # the logger: two reels, three dials already set, one key left to press
        cx=.75;box(4.9,1.5,3.9,(cx,.2,2.6),en,.10);box(5.02,1.4,.14,(cx,.2,.74),br,.04);box(5.02,1.56,.12,(cx,.2,4.50),br,.04);box(4.56,.10,3.5,(cx,-.56,2.62),en2,.03)
        for e in(-1,1):
            x=cx+e*1.12;z=3.42;R0=.98
            o=prism([(R0*math.cos(i/96*math.tau),R0*math.sin(i/96*math.tau)) for i in range(96)],0,.05,br,.015)
            for j in range(3):
                a=j/3*math.tau+.4*e;pts=[(.60*math.cos(a)+.24*math.cos(i/24*math.tau),.60*math.sin(a)+.24*math.sin(i/24*math.tau)) for i in range(24)];c=prism(pts,-.2,.2,br,0);c.hide_render=True;c.rotation_euler=(math.pi/2,0,0);c.location=(x,-.82,z);q=o.modifiers.new('c','BOOLEAN');q.operation='DIFFERENCE';q.object=c
            o.rotation_euler=(math.pi/2,0,0);o.location=(x,-.80,z)
            turn([(0,-.02),((.86 if e<0 else .55),-.02),((.86 if e<0 else .55),-.14),(0,-.14)],hide,(x,-.80,z),(math.pi/2,0,0),96)
            turn([(0,.2),(.10,.19),(.14,.12),(.20,.06),(.22,0)],br,(x,-.82,z),(math.pi/2,0,0),48)
        rod((cx-1.9,-.74,2.95),(cx-.5,-.74,2.22),.012,hide);rod((cx+1.62,-.74,3.0),(cx+.5,-.74,2.22),.012,hide);box(1.1,.34,.42,(cx,-.72,2.20),br,.05)
        for i in range(3):
            x=cx-1.55+i*.92;z=1.42;turn([(0,0),(.36,0),(.36,.05),(.40,.08),(.43,.05),(.43,-.05)],br,(x,-.62,z),(math.pi/2,0,0),64);turn([(0,.055),(.35,.055)],pa,(x,-.62,z),(math.pi/2,0,0),48)
            for j in range(9):
                a=-2.2+4.4*j/8;box(.02,.012,.07,(x+.28*math.sin(a),-.685,z+.28*math.cos(a)),ink,0,(0,a,0))
            a=(.9,-.5,1.5)[i];box(.028,.02,.27,(x+.10*math.sin(a),-.70,z+.10*math.cos(a)),dk,0,(0,a,0));turn([(0,.10),(.04,.09),(.055,.05)],br,(x,-.62,z),(math.pi/2,0,0),20)
        glow=M('lamp',0,.3);glow.b.inputs['Emission Color'].default_value=(1,.55,.18,1);glow.b.inputs['Emission Strength'].default_value=.9;glow.b.inputs['Base Color'].default_value=(1,.6,.25,1)
        for j in range(2):
            for i in range(3):
                on=(j,i)==(0,1);x=cx+1.16+i*.42;z=1.62-j*.42;box(.36,.10,.36,(x,-.62,z),br,.03);box(.27,.12 if on else .18,.27,(x,-.66,z),glow if on else pa,.03)
        # the headphones, hung on a brass stand
        hx=5.95;lathe([(0,.6),(.95,.6),(.97,.68),(.8,.78),(.2,.86),(.11,1.0),(.10,4.2),(.16,4.28),(.10,4.4),(0,4.4)],br,72,(hx,.15,0));turn([(.0,-.35),(.16,-.35),(.16,.35),(0,.35)],br,(hx,.15,4.32),(math.pi/2,0,0),32)
        def band(rx,rz,w,th,m,y=0,a0=0,a1=math.pi):
            me=bpy.data.meshes.new('b');bm=bmesh.new();Rw=[]
            for i in range(61):
                a=a0+(a1-a0)*i/60;Rw.append([bm.verts.new((rx*math.cos(a),y+(j/6-.5)*w,rz*math.sin(a))) for j in range(7)])
            for A,B in zip(Rw,Rw[1:]):
                for i in range(6):bm.faces.new((A[i],A[i+1],B[i+1],B[i]))
            bm.to_mesh(me);bm.free()
            for p in me.polygons:p.use_smooth=True
            me.materials.append(m.m);o=bpy.data.objects.new('b',me);S.collection.objects.link(o);q=o.modifiers.new('s','SOLIDIFY');q.thickness=th;q.offset=0;v=o.modifiers.new('b','BEVEL');v.width=th*.3;v.segments=3;return o
        L=[band(1.22,1.75,.46,.10,hide),band(1.31,1.86,.16,.05,br)]
        for e in(-1,1):
            c=turn([(0,.30),(.30,.29),(.36,.24),(.60,.20),(.66,.10),(.66,-.08),(0,-.08)],br,(e*1.20,0,-.28),(0,e*math.pi/2,0),72);c.scale=(1.15,1,1);L.append(c)
            c=turn([(.28,-.36),(.50,-.38),(.64,-.30),(.68,-.18),(.62,-.08),(.3,-.08)],hide,(e*1.20,0,-.28),(0,e*math.pi/2,0),72);c.scale=(1.15,1,1);L.append(c);L.append(rod((e*1.26,0,.65),(e*1.26,0,-.05),.05,br))
        group(L,(hx,.10,2.66),(-.06,.0,.62))
        rig(980,2.50)
    if what=='train':
        hold=bpy.data.objects.new('still',None);S.collection.objects.link(hold)
        m_=.10;spec=[(30,5,0.,br,.20),(18,3,.02,old,.26),(24,4,.0,br,.20),(12,0,.02,old,.28)]
        G=[];x=y=0.;ph=0.;pos=[]
        angs=[None,-38,30,-52]
        for i,(n,sp,z,m,th) in enumerate(spec):
            r=n*m_/2
            if i:
                pn=spec[i-1][0];a=math.radians(angs[i]);d=(pn+n)*m_/2*1.01;x+=d*math.cos(a);y+=d*math.sin(a)
                fp=(pn*(a-ph)/math.tau)%1;ph=a+math.pi-((.5-fp)%1)/n*math.tau
            P=[];add=.095;ded=.115
            for t in range(n):
                for f,q in((-.5,r-ded),(-.31,r-ded),(-.245,r-.02),(-.13,r+add),(.13,r+add),(.245,r-.02),(.31,r-ded)):
                    a=(t+f)/n*math.tau;P.append((q*math.cos(a),q*math.sin(a)))
            o=prism(P,0,th,m,.016);parts=[o]
            cut=[]
            if sp:
                w=math.pi/sp
                for j in range(sp):
                    a=(j+.5)/sp*math.tau;pts=[]
                    for t in range(13):u=a-w*.76+w*1.52*t/12;pts.append((r*.76*math.cos(u),r*.76*math.sin(u)))
                    for t in range(13):u=a+w*.50-w*1.0*t/12;pts.append((r*.36*math.cos(u),r*.36*math.sin(u)))
                    cut.append(prism(pts,-.2,th+.2,m,0))
                # a raised rim, so the plate carries a step
                c=lathe([(r*.795,th*.62),(r*.90-.02,th*.62),(r*.90-.02,th+.3),(r*.795,th+.3),(r*.795,th*.62)],m,96);cut.append(c)
            else:
                for j in range(6):
                    a=(j+.5)/6*math.tau;cut.append(prism([(r*.52*math.cos(a)+.062*math.cos(k_/18*math.tau),r*.52*math.sin(a)+.062*math.sin(k_/18*math.tau)) for k_ in range(18)],-.2,th+.2,m,0))
            for c in cut:
                b=o.modifiers.new('c','BOOLEAN');b.operation='DIFFERENCE';b.object=c;c.hide_render=True;parts.append(c)
            parts.append(lathe([(r*.0,th+.17),(.07,th+.16),(.10,th+.12),(.10,th+.06),(r*.17+.03,th+.05),(r*.17+.06,th),(r*.17+.06,-.05)],br if m is old else old,64))
            h=group(parts,(x,y,.34+z+(i%2)*.0),(0,0,ph));G.append((h,n,ph,-1 if i%2 else 1));pos.append((x,y))
            lathe([(.085,0),(.085,.4)],dk,32,(x,y,0))
        # a bridge over the third wheel, screwed to the plate at both ends
        bx,by=pos[2];u=math.radians(62);q=prism([(-1.75,-.16),(-1.45,-.22),(-.3,-.15),(0,-.25),(.3,-.15),(1.45,-.22),(1.75,-.16),(1.75,.16),(1.45,.22),(.3,.15),(0,.25),(-.3,.15),(-1.45,.22),(-1.75,.16)],.78,.90,en,.03,(bx,by,0));q.rotation_euler=(0,0,u)
        ruby=M('ruby',0,.08);ruby.b.inputs['Base Color'].default_value=(.35,.008,.02,1);ruby.b.inputs['Coat Weight'].default_value=1
        lathe([(0,.95),(.07,.96),(.09,.93)],ruby,32,(bx,by,0));lathe([(.09,.90),(.09,.955),(.15,.955),(.17,.90)],br,48,(bx,by,0))
        for e in(-1,1):
            p=(bx+e*1.55*math.cos(u),by+e*1.55*math.sin(u));lathe([(.14,0),(.14,.78)],br,32,(*p,0));lathe([(0,.98),(.10,.97),(.13,.93),(.13,.90)],old,32,(*p,0));box(.22,.03,.03,(*p,.975),ink,0,(0,0,.7*e))
        pl=plane(30,30,dk);pl.is_shadow_catcher=True
        # grain and tarnish stay put while the wheels turn, so the last frame meets the first
        for mt in bpy.data.materials:
            for n_ in mt.node_tree.nodes:
                if n_.type=='TEX_COORD':n_.object=hold
        S.frame_start=0
        for h,n,p0,d in G:
            for f,k_ in((0,0),(30,1)):h.rotation_euler=(0,0,p0+d*k_*6/n*math.tau);h.keyframe_insert('rotation_euler',frame=f)
            for c in h.animation_data.action.fcurves:
                c.extrapolation='LINEAR'
                for kp in c.keyframe_points:kp.interpolation='LINEAR'
        S.render.use_persistent_data=True
        xs=[p[0] for p in pos];ys=[p[1] for p in pos];mx=(min(xs)-1.6+max(xs)+.75)/2-.05;my=-.42
        area((-5.5,5.5,5.2),760,1.3,(1,.80,.55),(1.5,-.4,0));area((7,-5,4),70,4,(.35,.95,.85),(2,0,0));area((0,-3,9),40,6,(1,.88,.7),(2,0,0));world((.5,.9,.82),.16)
        cam((mx-.6,my-5.2,14),(mx,my,.2),800,520,None,50);S.camera.data.sensor_width=36;S.camera.data.lens=36*14.9/7.75
S.render.engine='CYCLES';S.cycles.samples=smp;S.cycles.use_denoising=True;S.cycles.max_bounces=6;S.render.resolution_percentage=pct;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
P=bpy.context.preferences.addons['cycles'].preferences
try:
    P.compute_device_type='OPTIX';P.get_devices()
    for q in P.devices:q.use=True
    S.cycles.device='GPU'
except Exception as e:print(e)
S.render.image_settings.color_mode='RGBA'
if what=='train' and pct>=60:
    for f in range(30):S.frame_set(f);S.render.filepath=out.replace('.png','_%02d.png'%f);bpy.ops.render.render(write_still=True)
else:
    S.frame_set(0);S.render.filepath=out;bpy.ops.render.render(write_still=True)
