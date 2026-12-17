import bpy,math,sys,os
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
F=float(sys.argv[sys.argv.index('--')+1]);SMP=int(sys.argv[sys.argv.index('--')+2])
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;HERE=os.path.dirname(os.path.abspath(__file__));K=.0018
def bz(p0,p1,p2,p3,n):t=np.linspace(0,1,n,endpoint=False)[:,None];p0,p1,p2,p3=map(np.array,(p0,p1,p2,p3));return (1-t)**3*p0+3*(1-t)**2*t*p1+3*(1-t)*t*t*p2+t**3*p3
def lin(a,b,n):t=np.linspace(0,1,n,endpoint=False)[:,None];return np.array(a)*(1-t)+np.array(b)*t
def outline(neck):
    # tag: 1 sewn, 0 open
    L=[];T=[]
    def add(p,t):L.append(p);T.append(np.full(len(p),t))
    add(bz((142,20),(118,29),(92,37),(68,48),26),1);add(bz((68,48),(44,62),(22,108),(8,146),34),1)
    add(lin((8,146),(72,176),20),0);add(bz((72,176),(80,160),(88,148),(98,140),12),1);add(bz((98,140),(101,226),(99,322),(95,408),80),1)
    add(bz((95,408),(158,418),(242,418),(305,408),64),0);add(bz((305,408),(301,322),(299,226),(302,140),80),1);add(bz((302,140),(312,148),(320,160),(328,176),12),1)
    add(lin((328,176),(392,146),20),0);add(bz((392,146),(378,108),(356,62),(332,48),34),1);add(bz((332,48),(308,37),(282,29),(258,20),26),1)
    add(bz((258,20),(236,neck),(164,neck),(142,20),40),0);return np.concatenate(L),np.concatenate(T)
V=[];FC=[];att=[];sew=[];base=0;bidx=[]
rg=np.random.default_rng(4)
for side,neck in((0,88),(1,40)):
    o,t=outline(neck);n=len(o);st=3.1
    gx,gy=np.meshgrid(np.arange(0,400,st),np.arange(10,425,st*.866));gx=gx+((np.arange(gx.shape[0])%2)*st/2)[:,None];q=np.stack([gx.ravel(),gy.ravel()],1)+rg.normal(0,.25,(gx.size,2))
    a,b=o,np.roll(o,-1,0);ins=np.zeros(len(q),bool)
    for (x1,y1),(x2,y2) in zip(a,b):
        c=(y1>q[:,1])!=(y2>q[:,1]);ins^=c&(q[:,0]<(x2-x1)*(q[:,1]-y1)/((y2-y1) or 1e-9)+x1)
    d=np.sqrt(((q[:,None]-o[None])**2).sum(2)).min(1);q=q[ins&(d>1.7)]
    pts=np.concatenate([o,q]);r=delaunay_2d_cdt([Vector(p) for p in pts],[(i,(i+1)%n) for i in range(n)],[],1,1e-6)
    vv=np.array([tuple(p) for p in r[0]]);assert len(vv)==len(pts),(len(vv),len(pts))
    nk=o[-40:];dn=np.sqrt(((vv[:,None]-np.concatenate([nk,[[142,20],[258,20]]])[None])**2).sum(2)).min(1)
    hem=408+7.5*(1-((vv[:,0]-200)/105)**2)-vv[:,1]
    cuff=np.minimum(np.abs((vv[:,0]-8)*-30+(vv[:,1]-146)*64)/70.7+(vv[:,0]>100)*99,np.abs((vv[:,0]-392)*30+(vv[:,1]-146)*64)/70.7+(vv[:,0]<300)*99)
    yv=np.where(vv[:,1]<180,vv[:,1],180+(vv[:,1]-180)*.80);xx=vv[:,0]-200;xx=np.sign(xx)*(np.minimum(np.abs(xx),58)*.98+np.maximum(np.abs(xx)-58,0)*1.36);w=np.stack([xx*K,np.full(len(vv),(-.012 if side==0 else .012)),-(yv-210)*K],1)
    V.append(w);att.append(np.stack([dn,np.minimum(hem,cuff)],1))
    FC+=[tuple(base+i for i in (f if side==0 else f[::-1])) for f in r[2]];bidx.append((base,t));base+=len(vv)
n=len(bidx[0][1]);sew=[(i,bidx[1][0]+i) for i in range(n) if bidx[0][1][i]==1 or bidx[0][1][i-1]==1]
V=np.concatenate(V);att=np.concatenate(att);me=bpy.data.meshes.new('tee');me.from_pydata(V.tolist(),sew,FC);me.update()
o=bpy.data.objects.new('tee',me);S.collection.objects.link(o);bpy.context.view_layer.objects.active=o
g=o.vertex_groups.new(name='pin')
for i,(x,y,z) in enumerate(V):
    sx=abs(x/K);w=1. if 59<sx<110 and z/K>210-58 and att[i,0]>0 and any(0 for _ in ()) else 0
# the shoulder line alone holds it, like a hanger
sh=[i for i in range(n) if bidx[0][1][i]==1 and V[i,2]/K>150 and abs(V[i,0]/K)<140]
g.add(sh+[bidx[1][0]+i for i in sh],1.,'REPLACE')
c=o.modifiers.new('c','CLOTH');s=c.settings;s.quality=10;s.mass=.18;s.tension_stiffness=s.compression_stiffness=45;s.shear_stiffness=8;s.bending_stiffness=.12;s.tension_damping=s.compression_damping=6;s.air_damping=2
s.use_sewing_springs=True;s.sewing_force_max=6;s.vertex_group_mass='pin';s.use_pressure=True;s.uniform_pressure_force=1.0;s.shrink_min=-.035
c.collision_settings.use_collision=True;c.collision_settings.use_self_collision=True;c.collision_settings.self_distance_min=.0025;c.collision_settings.distance_min=.002
bpy.ops.object.effector_add(type='TURBULENCE');w=bpy.context.object;w.field.type='TURBULENCE';w.field.strength=.9;w.field.size=.14;w.field.noise=.4;bpy.context.view_layer.objects.active=o;w.location=(.1,-.3,0)
S.frame_end=70;c.point_cache.frame_end=70
for f in range(1,71):S.frame_set(f);bpy.context.view_layer.update()
ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get());P=np.array([tuple(v.co) for v in ev.data.vertices])
o.modifiers.remove(c);o.vertex_groups.clear();w.field.strength=0
for i,(a,b) in enumerate(sew):m_=(P[a]+P[b])/2;P[a]=P[b]=m_
m2=bpy.data.meshes.new('t2');m2.from_pydata(P.tolist(),[],FC);m2.update()
for k,v in(('neck',att[:,0]),('hem',att[:,1])):a=m2.attributes.new(k,'FLOAT','POINT');a.data.foreach_set('value',v.astype('f'))
a=m2.attributes.new('flat','FLOAT_VECTOR','POINT');a.data.foreach_set('vector',V.astype('f').ravel())
m2.polygons.foreach_set('use_smooth',np.ones(len(m2.polygons),bool));o.data=m2
we=o.modifiers.new('w','WELD');we.merge_threshold=.0002
sm=o.modifiers.new('s','SMOOTH');sm.factor=.5;sm.iterations=3
su=o.modifiers.new('u','SUBSURF');su.levels=su.render_levels=2
so=o.modifiers.new('so','SOLIDIFY');so.thickness=.0016
print('Saved sim',P.min(0),P.max(0))
m=bpy.data.materials.new('cotton');m.use_nodes=True;t=m.node_tree;L=t.links;b=t.nodes['Principled BSDF']
def at(k,o='Fac'):n=t.nodes.new('ShaderNodeAttribute');n.attribute_name=k;return n.outputs[o]
def M(op,a,c=None,d=None):
    n=t.nodes.new('ShaderNodeMath');n.operation=op
    for i,x in enumerate((a,c,d)):
        if x is None:continue
        if isinstance(x,(int,float)):n.inputs[i].default_value=x
        else:L.new(x,n.inputs[i])
    return n.outputs[0]
def stitch(d,at0,w):return M('SMOOTH_MAX',0,M('SUBTRACT',1,M('DIVIDE',M('ABSOLUTE',M('SUBTRACT',d,at0)),w)),.2)
fl=at('flat','Vector');se=t.nodes.new('ShaderNodeSeparateXYZ');L.new(fl,se.inputs[0]);X,Z=se.outputs[0],se.outputs[2]
knit=M('MULTIPLY',M('ABSOLUTE',M('SINE',M('MULTIPLY',X,2600.))),M('ADD',.6,M('MULTIPLY',.4,M('SINE',M('ADD',M('MULTIPLY',Z,3600.),M('MULTIPLY',M('ABSOLUTE',M('SINE',M('MULTIPLY',X,1300.))),2.))))))
nd,hd=at('neck'),at('hem')
band=M('LESS_THAN',nd,7.5);rib=M('MULTIPLY',band,M('SINE',M('MULTIPLY',nd,2.6)))
edge=M('ADD',stitch(nd,8.2,.8),M('ADD',stitch(hd,7.,.55),stitch(hd,9.,.55)))
no=t.nodes.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=34;no.inputs['Detail'].default_value=8;L.new(fl,no.inputs['Vector'])
h=M('ADD',M('ADD',M('MULTIPLY',knit,.28),M('MULTIPLY',rib,.35)),M('SUBTRACT',M('MULTIPLY',no.outputs[0],.5),M('MULTIPLY',edge,1.6)))
bu=t.nodes.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.55;bu.inputs['Distance'].default_value=.0013;L.new(h,bu.inputs['Height']);L.new(bu.outputs[0],b.inputs['Normal'])
b.inputs['Roughness'].default_value=.86;b.inputs['Specular IOR Level'].default_value=.25;b.inputs['Sheen Weight'].default_value=.35;b.inputs['Sheen Roughness'].default_value=.45
o.data.materials.append(m)
ca=bpy.data.cameras.new('c');ca.lens=110;co=bpy.data.objects.new('c',ca);S.collection.objects.link(co);S.camera=co
def aim(ob,loc,to=(0,0,0)):ob.location=loc;ob.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def area(n,loc,e,c,sz,to=(0,0,0)):l=bpy.data.lights.new(n,'AREA');l.energy=e;l.color=c;l.size=sz;q=bpy.data.objects.new(n,l);S.collection.objects.link(q);aim(q,loc,to);return q
S.render.engine='CYCLES';pr=bpy.context.preferences.addons['cycles'].preferences;pr.compute_device_type='OPTIX';pr.get_devices()
for d in pr.devices:d.use=d.type!='CPU'
cy=S.cycles;cy.device='GPU';cy.samples=SMP;cy.use_denoising=True;S.render.film_transparent=True;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
S.render.resolution_x=int(800*F);S.render.resolution_y=int(864*F);S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA'
W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=(.5,.35,.4,1);W.node_tree.nodes['Background'].inputs[1].default_value=.05
D=2.85;cx=float(P[:,0].max()+P[:,0].min())/2;cz=float(P[:,2].max()+P[:,2].min())/2;span=float(max(P[:,2].max()-P[:,2].min(),(P[:,0].max()-P[:,0].min())*1.1))
for nm,sg in(('f',-1),('b',1)):
    aim(co,(cx,sg*D,cz),(cx,0,cz));ca.sensor_fit='VERTICAL';ca.sensor_height=36;ca.lens=36*D/(span*1.07)
    ls=[area('k',(sg*.95,sg*.62,.95),0,(1,.93,.85),.35),area('r',(-sg*1.1,-sg*.5,.1),0,(1,.28,.2),.5),area('f',(-sg*1.,sg*1.6,-.2),0,(.75,.8,1),1.2)]
    for cl,base_,E in(('black',(.016,.0155,.017),(56,30,4.5)),('bone',(.70,.62,.49),(17,9,1.1))):
        b.inputs['Base Color'].default_value=(*base_,1);b.inputs['Sheen Tint'].default_value=(*[min(1,x*3+.2) for x in base_],1)
        for l,e in zip(ls,E):l.data.energy=e
        S.render.filepath=HERE+'/tee-%s-%s.png'%(cl,nm);bpy.ops.render.render(write_still=True)
    for l in ls:bpy.data.objects.remove(l)
