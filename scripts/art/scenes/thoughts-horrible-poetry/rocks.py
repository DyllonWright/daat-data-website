import os;exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'lib.py')).read())
def tex(n,ty,sz,**k):
    t=bpy.data.textures.new(n,ty);t.noise_scale=sz
    for a,b in k.items():setattr(t,a,b)
    return t
def rock(seed,sc,layers):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=8,radius=1);o=bpy.context.object;o.scale=sc;bpy.ops.object.transform_apply(scale=True)
    em=bpy.data.objects.new('e',None);S.collection.objects.link(em);em.location=(seed*3.1,seed*1.7,seed)
    for i,(t,st,mid) in enumerate(layers):m=o.modifiers.new('d%d'%i,'DISPLACE');m.texture=t;m.strength=st;m.mid_level=mid;m.texture_coords='OBJECT';m.texture_coords_object=em
    bpy.ops.object.shade_smooth();return o
big=tex('b','CLOUDS',1.1,noise_depth=2);thumb=tex('v','VORONOI',.42,distance_metric='DISTANCE',weight_1=1.,noise_intensity=1.1);fine=tex('f','CLOUDS',.11,noise_depth=5);pits=tex('p','VORONOI',.13,weight_1=1.)
def crust(hot):
    m=G('crust%d'%hot);c=m.R(m.N(1.6,12,.72,.4),[(.3,(.012,.008,.008)),(.5,(.05,.028,.022)),(.68,(.16,.085,.055)),(.8,(.30,.17,.10))])
    geo=m.t.nodes.new('ShaderNodeNewGeometry');ed=m.R(geo.outputs['Pointiness'],[(.49,0.),(.56,1.)]);me_=m.O('MULTIPLY',ed,m.R(m.N(5,8,.7),[(.35,.2),(.6,1.)]))
    c=m.X(me_,c,(.62,.54,.50));ca=m.R(geo.outputs['Pointiness'],[(.40,.15),(.5,1.)]);c=m.X(1.,c,ca,'MULTIPLY');m.put('Base Color',c);m.put('Metallic',m.O('ADD',.35,m.O('MULTIPLY',me_,.6)));m.put('Roughness',m.R(m.N(4,9,.7),[(.3,.32),(.7,.62)]));m.bump(m.N(16,12,.72),.45,.04);return m
W_=stage(1200,1000,.15);W_[0].default_value=(.5,.2,.2,1);W_[1].default_value=.05
area((-6,6,6),1500,(1,.90,.80),1.6);area((7,-1.5,-4),900,(1,.16,.10),3);area((3,5,-7),260,(1,.35,.25),2);cam((0,0,14),100)
def only(os_):
    for o in bpy.data.objects:
        if o.type=='MESH':o.hide_render=o not in os_
A=rock(1,(1.75,1.2,1.2),[(big,.75,.5),(thumb,.40,.35),(pits,-.05,.35),(fine,.085,.5)]);A.data.materials.append(crust(1).m);A.rotation_euler=(.5,.35,.42);only([A]);shoot('rock-1')
B=rock(2.3,(1.55,1.35,1.1),[(big,.7,.5),(thumb,.34,.35),(pits,-.04,.35),(fine,.07,.5)]);B.data.materials.append(crust(2).m)
p=G('pallasite');vo=p.t.nodes.new('ShaderNodeTexVoronoi');vo.feature='DISTANCE_TO_EDGE';vo.inputs['Scale'].default_value=2.9;wp=p.t.nodes.new('ShaderNodeMix');wp.data_type='RGBA';wp.inputs[0].default_value=.24;nt=p.t.nodes.new('ShaderNodeTexNoise');nt.inputs['Scale'].default_value=2.5;p.L.new(p.g,nt.inputs['Vector']);p.L.new(p.g,wp.inputs[6]);p.L.new(nt.outputs['Color'],wp.inputs[7]);p.L.new(wp.outputs[2],vo.inputs['Vector'])
v2=p.t.nodes.new('ShaderNodeTexVoronoi');v2.inputs['Scale'].default_value=2.9;p.L.new(wp.outputs[2],v2.inputs['Vector']);ol=p.R(vo.outputs['Distance'],[(.045,0.),(.075,1.)])
sp=p.t.nodes.new('ShaderNodeSeparateColor');p.L.new(v2.outputs['Color'],sp.inputs[0]);oc=p.R(sp.outputs[0],[(0.,(.20,.035,.004)),(.4,(.46,.16,.012)),(.75,(.24,.15,.018)),(1.,(.07,.018,.004))]);oc=p.X(p.R(p.N(7,9,.75,1.5),[(.38,.92),(.60,0.)]),oc,(.05,.012,.002));oc=p.X(p.R(vo.outputs['Distance'],[(.075,.45),(.12,0.)]),oc,(.03,.008,.002))
fe=p.X(p.R(p.N(3,8,.7,0,(30,1,1)),[(.45,0.),(.55,.6)]),(.90,.86,.83),(.52,.48,.47));p.put('Base Color',p.X(ol,fe,oc));p.put('Metallic',p.O('SUBTRACT',1.,ol));p.put('Roughness',p.X(ol,.24,.06));p.b.inputs['Emission Strength'].default_value=.22;p.L.new(p.X(ol,(0.,0.,0.),oc),p.b.inputs['Emission Color']);p.bump(p.O('MULTIPLY',ol,p.N(9,6,.6)),.12,.02)
B.data.materials.append(p.m)
bpy.context.view_layer.update();ev=B.evaluated_get(bpy.context.evaluated_depsgraph_get());bm=bpy.data.meshes.new_from_object(ev);nv=len(bm.vertices);co=np.empty(nv*3,'f');bm.vertices.foreach_get('co',co);co=co.reshape(-1,3)
nn=np.array([.16,-.10,.98]);nn/=np.linalg.norm(nn);d=co@nn;hi=d>.34;co[hi]-=np.outer(d[hi]-.34,nn);bm.vertices.foreach_set('co',co.ravel());bm.materials.clear();bm.materials.append(B.data.materials[0]);bm.materials.append(p.m)
fv=np.empty(len(bm.loops),'i');bm.loops.foreach_get('vertex_index',fv);ft=hi[fv].reshape(-1,3).all(1);bm.polygons.foreach_set('material_index',ft.astype('i'));bm.polygons.foreach_set('use_smooth',~ft);bm.update()
B.modifiers.clear();B.data=bm;B.rotation_euler=(-.42,.46,-.35);only([B]);shoot('rock-2')
C=rock(4.2,(.98,.95,.92),[(big,.30,.5),(thumb,.16,.35),(pits,.085,.35),(fine,.10,.5)]);C.data.materials.append(crust(3).m)
rg=np.random.default_rng(9);ch=[]
for i in range(5):bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=1,location=(50,0,0));q=bpy.context.object;m_=q.modifiers.new('d','DISPLACE');m_.texture=tex('c%d'%i,'CLOUDS',.6+.1*i);m_.strength=.9;bpy.ops.object.shade_smooth();q.data.materials.append(C.data.materials[0]);ch.append(q.data);bpy.context.view_layer.update();ev=q.evaluated_get(bpy.context.evaluated_depsgraph_get());nm=bpy.data.meshes.new_from_object(ev);ch[-1]=nm;bpy.data.objects.remove(q)
R_=[C]
for i in range(1500):
    a=rg.uniform(0,2*math.pi);b=rg.random();rr=1.55+.95*b
    if 1.98<rr<2.08:continue
    o=bpy.data.objects.new('r',ch[rg.integers(5)]);s=.010+.030*rg.random()**3+(.05 if rg.random()<.012 else 0);o.scale=(s*1.4,s,s*.8);o.rotation_euler=rg.uniform(0,6,3);v=Vector((rr*math.cos(a),rr*math.sin(a),rg.normal(0,.016)));v.rotate(__import__('mathutils').Euler((-1.18,.30,0)));o.location=v;S.collection.objects.link(o);R_.append(o)
only(R_);shoot('rock-3')
