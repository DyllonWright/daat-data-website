import bpy,math,random,json,sys,os
from mathutils import Vector
HERE=os.path.dirname(os.path.abspath(__file__));OUT=HERE+'/out/'
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
def lin(h):
    h=h.lstrip('#');return tuple(((c/12.92) if c<=.04045 else ((c+.055)/1.055)**2.4) for c in (int(h[i:i+2],16)/255 for i in (0,2,4)))
class N:
    """small node helper"""
    def __init__(s,name):
        s.m=bpy.data.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.b=s.t.nodes['Principled BSDF']
        s.obj=s.add('ShaderNodeTexCoord').outputs['Object']
    def add(s,k,**kw):
        n=s.t.nodes.new(k)
        for a,v in kw.items():setattr(n,a,v)
        return n
    def put(s,v,sock):
        if hasattr(v,'is_output') :s.t.links.new(v,sock)
        else:sock.default_value=v
    def math(s,op,a,b=0.,c=0.):
        n=s.add('ShaderNodeMath',operation=op);s.put(a,n.inputs[0]);s.put(b,n.inputs[1]);s.put(c,n.inputs[2]);return n.outputs[0]
    def noise(s,scale,detail=6,rough=.6,vec=None):
        n=s.add('ShaderNodeTexNoise');n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;n.inputs['Roughness'].default_value=rough;s.put(vec or s.obj,n.inputs['Vector']);return n.outputs['Fac']
    def ramp(s,v,*stops):
        r=s.add('ShaderNodeValToRGB');e=r.color_ramp.elements;e[0].position,e[0].color=stops[0][0],(*stops[0][1],1);e[1].position,e[1].color=stops[-1][0],(*stops[-1][1],1)
        for p,c in stops[1:-1]:e.new(p).color=(*c,1)
        s.put(v,r.inputs[0]);return r.outputs[0]
    def mixc(s,f,a,b,blend='MIX'):
        n=s.add('ShaderNodeMix',data_type='RGBA',blend_type=blend);s.put(f,n.inputs[0])
        for v,k in((a,6),(b,7)):s.put((*v,1) if isinstance(v,tuple) and len(v)==3 else v,n.inputs[k])
        return n.outputs[2]
    def bump(s,h,strength,dist,normal=None):
        n=s.add('ShaderNodeBump');n.inputs['Strength'].default_value=strength;n.inputs['Distance'].default_value=dist;s.put(h,n.inputs['Height'])
        if normal:s.put(normal,n.inputs['Normal'])
        return n.outputs[0]
    def polar(s):
        x=s.add('ShaderNodeSeparateXYZ');s.put(s.obj,x.inputs[0]);X,Y,Z=x.outputs
        return s.math('SQRT',s.math('ADD',s.math('MULTIPLY',X,X),s.math('MULTIPLY',Y,Y))),s.math('ARCTAN2',Y,X),Z
    def band(s,v,a,b,soft=.004):
        """1 inside a..b"""
        lo=s.add('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP');s.put(v,lo.inputs[0]);lo.inputs[1].default_value=a-soft;lo.inputs[2].default_value=a+soft
        hi=s.add('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP');s.put(v,hi.inputs[0]);hi.inputs[1].default_value=b-soft;hi.inputs[2].default_value=b+soft
        return s.math('MULTIPLY',lo.outputs[0],s.math('SUBTRACT',1.,hi.outputs[0]))
    def ticks(s,ang,r,n,width):
        """n radial strokes of a constant width"""
        f=s.math('PINGPONG',s.math('ADD',s.math('MULTIPLY',ang,n/(2*math.pi)),1000.),.5)
        d=s.math('MULTIPLY',s.math('MULTIPLY',f,2*math.pi/n),r)
        m=s.add('ShaderNodeMapRange');s.put(d,m.inputs[0]);m.inputs[1].default_value=width*.5;m.inputs[2].default_value=width*.9;m.inputs[3].default_value=1;m.inputs[4].default_value=0
        return m.outputs[0]
def brass(name,groove=None,warm=1.,rough=.27,sc=1.,dist=.02):
    """hand-finished brass: patina held in the cuts, rubbed bright where fingers go"""
    n=N(name);big=n.noise(1.3*sc,8,.62);fine=n.noise(22*sc,8,.7);hair=n.noise(5*sc,3,.5)
    col=n.ramp(big,(.3,(.36,.17,.045)),(.5,(.72,.43,.135)),(.7,(.93,.64,.26)))
    ao=n.add('ShaderNodeAmbientOcclusion',samples=12);ao.inputs['Distance'].default_value=.22/sc
    dirt=n.ramp(ao.outputs['AO'],(.35,(.10,.045,.015)),(.85,(1,1,1)));col=n.mixc(1.,col,dirt,'MULTIPLY')
    nm=n.bump(fine,.13,.02/sc);nm=n.bump(hair,.22,.05/sc,nm)
    if groove:
        g=groove(n);col=n.mixc(n.math('MULTIPLY',g,.9),col,(.035,.016,.007));nm=n.bump(n.math('SUBTRACT',1.,g),.9,dist,nm)
    n.put(col,n.b.inputs['Base Color']);n.b.inputs['Metallic'].default_value=1
    n.put(n.math('ADD',n.math('MULTIPLY',fine,.22),n.math('ADD',n.math('MULTIPLY',big,.2),rough-.2)),n.b.inputs['Roughness']);n.put(nm,n.b.inputs['Normal']);return n.m
def enamel(name,hexc,turn=True,scale=1.):
    """glass enamel over an engine-turned ground"""
    n=N(name);c=lin(hexc);r,a,z=n.polar();h=None
    v=n.noise(2.2/scale,5,.6);deep=tuple(q*.16 for q in c);mid=tuple(min(1,q*.95+.01) for q in c)
    col=n.ramp(v,(.3,tuple(q*.6 for q in mid)),(.72,mid))
    edge=n.add('ShaderNodeMapRange');n.put(r,edge.inputs[0]);edge.inputs[1].default_value=.28*scale;edge.inputs[2].default_value=.86*scale
    col=n.mixc(n.math('MULTIPLY',edge.outputs[0],.75),col,deep)
    if turn:
        w=n.math('SINE',n.math('ADD',n.math('MULTIPLY',a,72.),n.math('MULTIPLY',n.math('SINE',n.math('MULTIPLY',r,40/scale)),1.7)))
        n.put(n.bump(w,.42,.009*scale),n.b.inputs['Normal'])
    n.put(col,n.b.inputs['Base Color']);b=n.b.inputs;b['Metallic'].default_value=.72;b['Roughness'].default_value=.3;b['Coat Weight'].default_value=1;b['Coat Roughness'].default_value=.05;b['Coat IOR'].default_value=1.6
    n.put(n.bump(n.noise(3./scale,3),.06,.05*scale),b['Coat Normal']);return n.m
def marble(name,base=(.86,.82,.76),vein=(.20,.15,.11),sc=1.,gold=False):
    n=N(name);w=n.noise(1.1*sc,8,.6);ad=n.add('ShaderNodeVectorMath',operation='MULTIPLY_ADD')
    n.put(n.obj,ad.inputs[0]);ad.inputs[1].default_value=(1,1,1.6);cb=n.add('ShaderNodeCombineXYZ')
    for i in range(3):n.put(n.math('MULTIPLY',w,1.4),cb.inputs[i])
    n.put(cb.outputs[0],ad.inputs[2]);v=n.noise(1.5*sc,9,.55,ad.outputs[0]);ridge=n.math('ABSOLUTE',n.math('SUBTRACT',v,.5))
    line=n.ramp(ridge,(0,(1,1,1)),(.012,(.5,.5,.5)),(.07,(0,0,0)));cloud=n.ramp(w,(.3,tuple(q*.72 for q in base)),(.7,base))
    col=n.mixc(line,cloud,vein);ao=n.add('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.3
    col=n.mixc(1.,col,n.ramp(ao.outputs['AO'],(.2,(.32,.22,.14)),(.9,(1,1,1))),'MULTIPLY')
    n.put(col,n.b.inputs['Base Color']);n.b.inputs['Roughness'].default_value=.34;n.b.inputs['Subsurface Weight'].default_value=.12;n.b.inputs['Subsurface Radius'].default_value=(.2,.12,.07)
    n.put(n.bump(n.noise(7*sc,7,.65),.16,.03),n.b.inputs['Normal']);return n.m
def lathe(name,prof,mat,segs=360,closed=False,rot=None,loc=(0,0,0),smooth=40):
    vs=[];fs=[];k=len(prof)
    for i in range(segs):
        a=2*math.pi*i/segs;c,s=math.cos(a),math.sin(a);vs+=[(r*c,r*s,z) for r,z in prof]
    for i in range(segs):
        j=(i+1)%segs
        for p in range(k if closed else k-1):
            q=(p+1)%k;fs.append((i*k+p,j*k+p,j*k+q,i*k+q))
    me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.materials.append(mat);me.validate()
    o=bpy.data.objects.new(name,me);S.collection.objects.link(o);o.location=loc
    if rot:o.rotation_euler=rot
    import bmesh;bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-6);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
    for p in me.polygons:p.use_smooth=True
    bpy.context.view_layer.objects.active=o;o.select_set(True)
    try:bpy.ops.object.shade_smooth_by_angle(angle=math.radians(smooth))
    except Exception as e:print(e)
    o.select_set(False);return o
def washer(name,ro,ri,h,mat,bev=None,**k):
    b=bev or min(h,ro-ri)*.18;z=h/2
    arc=lambda cx,cz,a0:[(cx+b*math.cos(math.radians(a0+t)),cz+b*math.sin(math.radians(a0+t))) for t in (0,30,60,90)]
    p=arc(ro-b,-z+b,-90)+arc(ro-b,z-b,0)+arc(ri+b,z-b,90)+arc(ri+b,-z+b,180)
    return lathe(name,p,mat,closed=True,**k)
def ball(loc,r,mat,sx=1,seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2,radius=r,location=loc);o=bpy.context.object;o.data.materials.append(mat)
    for p in o.data.polygons:p.use_smooth=True
    return o
def area(loc,e,size,col=(1,1,1),to=(0,0,0),shape=None):
    d=bpy.data.lights.new('a','AREA');d.energy=e;d.size=size;d.color=col
    if shape:d.shape='RECTANGLE';d.size_y=shape
    o=bpy.data.objects.new('a',d);o.location=loc;o.rotation_euler=(Vector(to)-o.location).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o);return o
def world(top=(.10,.12,.2),hor=(.05,.035,.02),low=(.005,.004,.004),k=1.):
    w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;t=w.node_tree;g=t.nodes.new('ShaderNodeTexCoord');x=t.nodes.new('ShaderNodeSeparateXYZ');r=t.nodes.new('ShaderNodeValToRGB')
    t.links.new(g.outputs['Generated'],x.inputs[0]);m=t.nodes.new('ShaderNodeMapRange');m.inputs[1].default_value=-1;t.links.new(x.outputs[2],m.inputs[0]);t.links.new(m.outputs[0],r.inputs[0])
    e=r.color_ramp.elements;e[0].color=(*low,1);e[1].color=(*top,1);e.new(.5).color=(*hor,1);t.links.new(r.outputs[0],t.nodes['Background'].inputs[0]);t.nodes['Background'].inputs[1].default_value=k
def cam(loc,to=(0,0,0),ortho=None,lens=70):
    c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o);S.camera=o
    if ortho:c.type='ORTHO';c.ortho_scale=ortho
    else:c.lens=lens
    return o
def setup(w,h,samples,transparent=True,look='AgX - Medium High Contrast'):
    S.render.engine='CYCLES';S.cycles.samples=samples;S.cycles.use_denoising=True;S.render.resolution_x=w;S.render.resolution_y=h;S.render.film_transparent=transparent
    S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA';S.view_settings.view_transform='AgX'
    try:S.view_settings.look=look
    except Exception as e:print(e)
    P=bpy.context.preferences.addons['cycles'].preferences;P.compute_device_type='OPTIX';P.get_devices()
    for q in P.devices:q.use=True
    S.cycles.device='GPU'
def render(name):S.render.filepath=OUT+name+'.png';bpy.ops.render.render(write_still=True)
ARG=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
FINAL='final' in ARG
