import bpy,math,sys,os,json
import numpy as np
from mathutils import Vector
F=float(sys.argv[sys.argv.index('--')+1]);SMP=int(sys.argv[sys.argv.index('--')+2])
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;HERE=os.path.dirname(os.path.abspath(__file__));K=.01
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def ln(d,w):return np.exp(-(d/w)**2)
root=bpy.data.objects.new('book',None);S.collection.objects.link(root)
def grid(P,attrs,name,mat):
    n,m=P.shape[:2];me=bpy.data.meshes.new(name);me.vertices.add(n*m);me.vertices.foreach_set('co',(P*K).astype('f').ravel())
    i=np.arange((n-1)*m).reshape(n-1,m)[:,:-1].ravel();q=np.stack([i,i+1,i+m+1,i+m],1).astype('i')
    me.loops.add(q.size);me.loops.foreach_set('vertex_index',q.ravel());me.polygons.add(len(q));me.polygons.foreach_set('loop_start',np.arange(0,q.size,4,dtype='i'));me.polygons.foreach_set('use_smooth',np.ones(len(q),bool));me.update(calc_edges=True)
    for k,v in attrs.items():a=me.attributes.new(k,'FLOAT','POINT');a.data.foreach_set('value',v.astype('f').ravel())
    me.materials.append(mat);o=bpy.data.objects.new(name,me);o.parent=root;S.collection.objects.link(o);return o
class G:
    def __init__(s,n):
        s.m=bpy.data.materials.new(n);s.m.use_nodes=True;s.t=s.m.node_tree;s.L=s.t.links;s.b=s.t.nodes['Principled BSDF'];s.g=s.t.nodes.new('ShaderNodeTexCoord').outputs['Object']
    def N(s,sc,d,r,dist=0,st=None):
        v=s.g
        if st:k=s.t.nodes.new('ShaderNodeVectorMath');k.operation='MULTIPLY';k.inputs[1].default_value=st;s.L.new(v,k.inputs[0]);v=k.outputs[0]
        n=s.t.nodes.new('ShaderNodeTexNoise')
        for k,x in(('Scale',sc),('Detail',d),('Roughness',r),('Distortion',dist)):n.inputs[k].default_value=x
        s.L.new(v,n.inputs['Vector']);return n.outputs['Fac']
    def V(s,sc):n=s.t.nodes.new('ShaderNodeTexVoronoi');n.inputs['Scale'].default_value=sc;s.L.new(s.g,n.inputs['Vector']);return n.outputs['Distance']
    def R(s,f,st):
        n=s.t.nodes.new('ShaderNodeValToRGB');e=n.color_ramp.elements
        while len(e)<len(st):e.new(.5)
        for x,(p,c) in zip(e,st):x.position=p;x.color=(*((c,)*3 if isinstance(c,(int,float)) else c),1)
        s.L.new(f,n.inputs[0]);return n.outputs[0]
    def X(s,f,a,c,mode='MIX'):
        n=s.t.nodes.new('ShaderNodeMix');n.data_type='RGBA';n.blend_type=mode
        for i,x in((0,f),(6,a),(7,c)):
            if isinstance(x,float):n.inputs[i].default_value=x if i==0 else (x,x,x,1)
            elif isinstance(x,tuple):n.inputs[i].default_value=(*x,1)
            else:s.L.new(x,n.inputs[i])
        return n.outputs[2]
    def O(s,op,a,c):
        n=s.t.nodes.new('ShaderNodeMath');n.operation=op
        for i,x in((0,a),(1,c)):
            if isinstance(x,(int,float)):n.inputs[i].default_value=x
            else:s.L.new(x,n.inputs[i])
        return n.outputs[0]
    def A(s,k):n=s.t.nodes.new('ShaderNodeAttribute');n.attribute_name=k;return n.outputs['Fac']
    def put(s,k,x):
        if isinstance(x,(int,float)):s.b.inputs[k].default_value=x
        else:s.L.new(x,s.b.inputs[k])
    def bump(s,h,st,di):n=s.t.nodes.new('ShaderNodeBump');n.inputs['Strength'].default_value=st;n.inputs['Distance'].default_value=di;s.L.new(h,n.inputs['Height']);s.L.new(n.outputs[0],s.b.inputs['Normal'])
def stage(w,h,exp=0.):
    S.render.engine='CYCLES';pr=bpy.context.preferences.addons['cycles'].preferences;pr.compute_device_type='OPTIX';pr.get_devices()
    for d in pr.devices:d.use=d.type!='CPU'
    c=S.cycles;c.device='GPU';c.samples=SMP;c.use_denoising=True;S.render.film_transparent=True;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=exp
    S.render.resolution_x=int(w*F);S.render.resolution_y=int(h*F);S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA'
    W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;return W.node_tree.nodes['Background'].inputs
def aim(ob,loc,to=(0,0,0)):ob.location=loc;ob.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def area(loc,e,c,sz,to=(0,0,0)):l=bpy.data.lights.new('a','AREA');l.energy=e;l.color=c;l.size=sz;q=bpy.data.objects.new('a',l);S.collection.objects.link(q);aim(q,loc,to);return q
def cam(loc,lens,to=(0,0,0)):ca=bpy.data.cameras.new('c');ca.lens=lens;co=bpy.data.objects.new('c',ca);S.collection.objects.link(co);S.camera=co;aim(co,loc,to);return co
def shoot(n):S.render.filepath=HERE+'/'+n+'.png';bpy.ops.render.render(write_still=True)
