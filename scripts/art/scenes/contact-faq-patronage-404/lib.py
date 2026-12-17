import bpy,bmesh,math,sys
from mathutils import Vector,Matrix
A=sys.argv[sys.argv.index('--')+1:]
OUT,SCALE,SAMP=A[0],float(A[1]),int(A[2]); EXTRA=A[3:]
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
def N(t,k,**kw):
    n=t.nodes.new('ShaderNode'+k)
    for a,v in kw.items(): setattr(n,a,v)
    return n
def noise(t,vec,sc,det=8,rough=.6,dist=0):
    n=N(t,'TexNoise');n.inputs['Scale'].default_value=sc;n.inputs['Detail'].default_value=det;n.inputs['Roughness'].default_value=rough;n.inputs['Distortion'].default_value=dist;t.links.new(vec,n.inputs['Vector']);return n.outputs['Fac']
def ramp(t,f,*st):
    r=N(t,'ValToRGB');e=r.color_ramp.elements
    while len(e)<len(st): e.new(.5)
    for i,(p,c) in enumerate(st):
        e[i].position=p;e[i].color=(*c,1) if isinstance(c,tuple) else (c,c,c,1)
    t.links.new(f,r.inputs['Fac']);return r.outputs['Color']
def mix(t,f,a,b,bl='MIX'):
    m=N(t,'Mix',data_type='RGBA',blend_type=bl)
    for k,v in ((0,f),(6,a),(7,b)):
        if hasattr(v,'links') or hasattr(v,'is_linked'): t.links.new(v,m.inputs[k])
        else: m.inputs[k].default_value=v if k==0 else (*v,1)
    return m.outputs[2]
def vein(t,vec,sc,w,dist=2.2):
    f=noise(t,vec,sc,9,.6,dist)
    m=N(t,'Math',operation='SUBTRACT');t.links.new(f,m.inputs[0]);m.inputs[1].default_value=.5
    a=N(t,'Math',operation='ABSOLUTE');t.links.new(m.outputs[0],a.inputs[0]);return ramp(t,a.outputs[0],(0.,1.),(w*.35,.55),(w,0.))
def new(n):
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];v=N(t,'TexCoord').outputs['Object'];return m,t,b,v
def bump(t,b,h,st,d=.02):
    p=N(t,'Bump');p.inputs['Strength'].default_value=st;p.inputs['Distance'].default_value=d;t.links.new(h,p.inputs['Height']);t.links.new(p.outputs['Normal'],b.inputs['Normal'])
def metal(n,lo,mid,hi,r0=.2,r1=.46,aod=.18,grain=90.,bmp=.12):
    """old worked metal: dark in the crevices, bright where a hand rubs it"""
    m,t,b,v=new(n);L=t.links
    f=noise(t,v,2.3,10,.68);c=ramp(t,f,(.32,mid),(.62,hi))
    ao=N(t,'AmbientOcclusion');ao.inputs['Distance'].default_value=aod
    k=ramp(t,ao.outputs['AO'],(.30,0.),(.85,1.));c=mix(t,k,lo,c)
    g=N(t,'NewGeometry');e=ramp(t,g.outputs['Pointiness'],(.50,0.),(.56,1.));c=mix(t,e,c,tuple(min(1,x*1.25) for x in hi))
    L.new(c,b.inputs['Base Color']);b.inputs['Metallic'].default_value=1
    s=noise(t,v,7.,8,.75);rr=N(t,'MapRange');rr.inputs[1].default_value=.3;rr.inputs[2].default_value=.7;rr.inputs[3].default_value=r0;rr.inputs[4].default_value=r1;L.new(s,rr.inputs[0]);L.new(rr.outputs[0],b.inputs['Roughness'])
    bump(t,b,noise(t,v,grain,4,.7),bmp,.01);return m
BRASS=lambda:metal('brass',(.045,.022,.008),(.60,.34,.10),(.90,.60,.24))
STEEL=lambda:metal('steel',(.05,.05,.055),(.45,.46,.48),(.75,.76,.78),.16,.34)
def stone(n,base,light,veins,vs=1.1,w=.05,coat=.6,rough=.28,sss=0,gold=False,vmix=.8):
    m,t,b,v=new(n);L=t.links
    c=ramp(t,noise(t,v,vs*1.7,12,.66,.8),(.3,base),(.72,light))
    c=mix(t,mix(t,vmix,(0,0,0),vein(t,v,vs,w)),c,veins)
    c=mix(t,mix(t,.35,(0,0,0),vein(t,v,vs*3.1,w*.8,3.)),c,veins)
    if gold:
        g=ramp(t,noise(t,v,26,3,.8),(.715,0.),(.735,1.));h=ramp(t,noise(t,v,1.6,5,.6,1.),(.5,0.),(.6,1.));k=mix(t,1.,g,h,'MULTIPLY')
        c=mix(t,k,c,(.95,.62,.2));L.new(k,b.inputs['Metallic'])
    L.new(c,b.inputs['Base Color']);b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.08
    L.new(ramp(t,noise(t,v,5,9,.7),(.3,rough*.7),(.7,min(1,rough*1.6))),b.inputs['Roughness'])
    if sss: b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Radius'].default_value=(.12,.09,.07);b.inputs['Subsurface Scale'].default_value=.6
    bump(t,b,noise(t,v,30,8,.7),.10,.015);return m
def obj(me,m,smooth=40,bev=0):
    o=bpy.data.objects.new('o',me);S.collection.objects.link(o)
    if m: me.materials.append(m)
    if bev:
        q=o.modifiers.new('b','BEVEL');q.width=bev;q.segments=3;q.limit_method='ANGLE';q.angle_limit=.6
    for p in me.polygons:p.use_smooth=True
    if smooth: me.set_sharp_from_angle(angle=math.radians(smooth))
    return o
def lathe(prof,m,p0=(0,0,0),p1=(0,0,1),seg=96,closed=False,flute=None,smooth=32):
    """turn a profile of (radius, distance along) around the line p0→p1"""
    bm=bmesh.new();R=[]
    for r,z in prof:
        R.append([bm.verts.new(((r*(1+(flute(i/seg,z) if flute else 0)))*math.cos(i/seg*math.tau),(r*(1+(flute(i/seg,z) if flute else 0)))*math.sin(i/seg*math.tau),z)) for i in range(seg)])
    P=list(range(len(R)));Q=zip(P,P[1:]+([0] if closed else []))
    for a,b in Q:
        for i in range(seg): bm.faces.new((R[a][i],R[a][(i+1)%seg],R[b][(i+1)%seg],R[b][i]))
    if not closed:
        for q in (R[0],R[-1]):
            if prof[0][0]>0: bm.faces.new(q)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5);bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new('l');bm.to_mesh(me);bm.free();o=obj(me,m,smooth)
    p0=Vector(p0);d=Vector(p1)-p0;o.matrix_world=Matrix.Translation(p0)@d.to_track_quat('Z','Y').to_matrix().to_4x4();return o
def tube(pts,r,m,closed=False,sq=False,flat=1.):
    c=bpy.data.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=6;c.use_fill_caps=True
    s=c.splines.new('POLY');s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q,1)
    s.use_cyclic_u=closed;s.use_smooth=True;o=bpy.data.objects.new('t',c);S.collection.objects.link(o);c.materials.append(m);return o
def plane(sz,m,loc=(0,0,0),rot=(0,0,0)):
    bpy.ops.mesh.primitive_plane_add(size=sz,location=loc,rotation=rot);o=bpy.context.object;o.data.materials.append(m);return o
def area(loc,e,s,col=(1,1,1),to=(0,0,0),sy=None,cam=False):
    d=bpy.data.lights.new('a','AREA');d.energy=e;d.size=s;d.color=col
    if sy: d.shape='RECTANGLE';d.size_y=sy
    o=bpy.data.objects.new('a',d);o.location=loc;o.rotation_euler=(Vector(to)-o.location).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o);o.visible_camera=cam;return o
def skip(light,*objs):
    """keep one lamp off these objects, so a polished floor never mirrors it"""
    c=bpy.data.collections.new('lk')
    for o in S.collection.objects:
        if o.type=='MESH' and o not in objs: c.objects.link(o)
    light.light_linking.receiver_collection=c
def world(c,s):
    w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;b=w.node_tree.nodes['Background'];b.inputs[0].default_value=(*c,1);b.inputs[1].default_value=s
def camera(loc,to,lens=60,sx=0,sy=0,f=None,fd=None):
    c=bpy.data.cameras.new('c');c.lens=lens;c.shift_x=sx;c.shift_y=sy;o=bpy.data.objects.new('c',c);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o);S.camera=o
    if f: c.dof.use_dof=True;c.dof.aperture_fstop=f;c.dof.focus_distance=fd or (Vector(to)-Vector(loc)).length
    return o
def render(w,h,path,alpha=False,look='AgX - Medium High Contrast',exp=0):
    S.render.engine='CYCLES';S.cycles.samples=SAMP;S.cycles.use_denoising=True;S.cycles.max_bounces=12;S.cycles.transmission_bounces=12;S.cycles.sample_clamp_indirect=6
    S.render.resolution_x=int(w*SCALE);S.render.resolution_y=int(h*SCALE);S.render.film_transparent=alpha
    S.view_settings.view_transform='AgX';S.view_settings.look=look;S.view_settings.exposure=exp
    S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA' if alpha else 'RGB'
    P=bpy.context.preferences.addons['cycles'].preferences
    try:
        P.compute_device_type='OPTIX';P.get_devices()
        for q in P.devices:q.use=True
        S.cycles.device='GPU'
    except Exception as e:print(e)
    S.render.filepath=path;bpy.ops.render.render(write_still=True)
