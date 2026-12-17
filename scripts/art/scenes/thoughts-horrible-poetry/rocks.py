import os;exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'lib.py')).read())
def tex(n,ty,sz,**k):
    t=bpy.data.textures.new(n,ty);t.noise_scale=sz
    for a,b in k.items():setattr(t,a,b)
    return t
def rock(seed,sc,layers,sub=8):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1);o=bpy.context.object;o.scale=sc;bpy.ops.object.transform_apply(scale=True)
    em=bpy.data.objects.new('e',None);S.collection.objects.link(em);em.location=(seed*3.1,seed*1.7,seed)
    for i,(t,st,mid) in enumerate(layers):m=o.modifiers.new('d%d'%i,'DISPLACE');m.texture=t;m.strength=st;m.mid_level=mid;m.texture_coords='OBJECT';m.texture_coords_object=em
    bpy.ops.object.shade_smooth();return o
big=tex('b','CLOUDS',1.1,noise_depth=2);thumb=tex('v','VORONOI',.42,distance_metric='DISTANCE',weight_1=1.,noise_intensity=1.1);fine=tex('f','CLOUDS',.11,noise_depth=5);pits=tex('p','VORONOI',.13,weight_1=1.);grit=tex('g','CLOUDS',.032,noise_depth=6)
def crust(hot):
    m=G('crust%d'%hot);c=m.R(m.N(1.6,12,.72,.4),[(.3,(.012,.008,.008)),(.5,(.05,.028,.022)),(.68,(.16,.085,.055)),(.8,(.30,.17,.10))])
    geo=m.t.nodes.new('ShaderNodeNewGeometry');ed=m.R(geo.outputs['Pointiness'],[(.49,0.),(.56,1.)]);me_=m.O('MULTIPLY',ed,m.R(m.N(5,8,.7),[(.35,.2),(.6,1.)]))
    c=m.X(me_,c,(.62,.54,.50));ca=m.R(geo.outputs['Pointiness'],[(.40,.15),(.5,1.)]);c=m.X(1.,c,ca,'MULTIPLY');m.put('Base Color',c);m.put('Metallic',m.O('ADD',.35,m.O('MULTIPLY',me_,.6)));m.put('Roughness',m.R(m.N(4,9,.7),[(.3,.32),(.7,.62)]));m.bump(m.O('ADD',m.N(16,12,.72),m.O('MULTIPLY',m.N(95,14,.8),.55)) if hot==1 else m.N(16,12,.72),.6 if hot==1 else .45,.04);return m   # rock 1 fills the page, so its crust carries grain the others skip
W_=stage(1200,1000,.15);W_[0].default_value=(.5,.2,.2,1);W_[1].default_value=.05
area((-6,6,6),1500,(1,.90,.80),1.6);area((7,-1.5,-4),900,(1,.16,.10),3);area((3,5,-7),260,(1,.35,.25),2);cam((0,0,14),100)
def only(os_):
    for o in bpy.data.objects:
        if o.type=='MESH':o.hide_render=o not in os_
ONLY=os.environ.get('ONLY','123')
if '1' in ONLY:A=rock(1,(1.75,1.2,1.2),[(big,.75,.5),(thumb,.40,.35),(pits,-.05,.35),(fine,.085,.5),(grit,.026,.5)],sub=9);A.data.materials.append(crust(1).m);A.rotation_euler=(.5,.35,.42);only([A]);S.cycles.use_denoising=False;shoot('rock-1');S.cycles.use_denoising=True   # the denoiser smears grain: use ~700 samples at 1.6x and let ship.py shrink it
B=rock(2.3,(1.55,1.35,1.1),[(big,.7,.5),(thumb,.34,.35),(pits,-.04,.35),(fine,.07,.5)]);B.data.materials.append(crust(2).m)
p=G('pallasite')
# the slice: crystals of every size packed into a thin web of metal
N_=int(1800*max(F,.6));rg0=np.random.default_rng(21);ext=1.75;xs=np.linspace(-ext,ext,N_,dtype='f');U_,V_=np.meshgrid(xs,xs)
sd=[]
for rad,cnt in((.40,5),(.29,12),(.20,30),(.12,60),(.065,130)):
    tr=0;got=0
    while got<cnt and tr<9000:
        tr+=1;q=rg0.uniform(-ext,ext,2)
        if all((q[0]-a)**2+(q[1]-b)**2>((rad+c)*.93)**2 for a,b,c in sd):sd.append((q[0],q[1],rad));got+=1
sd=np.array(sd,'f');print('Saved seeds',len(sd))
def vn(sc,seed,oc=4):
    out=np.zeros((N_,N_),'f');amp=1.;tot=0;g0=np.random.default_rng(seed)
    for o_ in range(oc):
        n_=int(sc*2**o_)+3;gr=g0.random((n_,n_)).astype('f');t=np.linspace(0,n_-2.001,N_);i0=t.astype(int);f=(t-i0).astype('f');f=f*f*(3-2*f)
        rw=gr[i0]*(1-f)[:,None]+gr[i0+1]*f[:,None];out+=amp*(rw[:,i0]*(1-f)+rw[:,i0+1]*f);tot+=amp;amp*=.5
    return out/tot
wx=U_+(vn(7,1)-.5)*.16;wy=V_+(vn(7,2)-.5)*.16
pd=np.full((N_,N_),9e9,'f');ID=np.zeros((N_,N_),'i')
for k,(a,b_,c) in enumerate(sd):d=(wx-a)**2+(wy-b_)**2-c*c;m_=d<pd;pd[m_]=d[m_];ID[m_]=k
soft=np.zeros((N_,N_),'f');sx,sy,sr=sd[ID,0],sd[ID,1],sd[ID,2]
for k,(a,b_,c) in enumerate(sd):
    d=(wx-a)**2+(wy-b_)**2-c*c;g_=np.sqrt((sx-a)**2+(sy-b_)**2);e=np.where(ID==k,9.,(d-pd)/(2*np.maximum(g_,1e-3)));soft+=np.exp(-np.minimum(e,2.)/.011)
edge=-.011*np.log(soft+1e-12);gap=.005+.016*np.clip(vn(5,3)*2-.6,0,1);e=edge-gap
gem=np.clip(e/.006+.5,0,1);rgk=np.random.default_rng(5);tone=rgk.random(len(sd))[ID].astype('f');lum=rgk.uniform(.35,1.25,len(sd))[ID].astype('f')
pal=np.array([(.80,.20,.010),(.95,.36,.022),(1.,.52,.05),(.78,.56,.07),(.42,.40,.05)],'f');ti=tone*3.999;i0=ti.astype(int);f=(ti-i0)[...,None];col=pal[i0]*(1-f)+pal[i0+1]*f
# light pools inside each crystal, off centre, and dies toward its wall
ang=rgk.uniform(0,6.28,len(sd))[ID];dx=(wx-sx)/sr;dy=(wy-sy)/sr;pool=np.exp(-((dx-.35*np.cos(ang))**2+(dy-.35*np.sin(ang))**2)*1.5);deep=np.clip(e/(sr*.32),0,1)
cr=1-np.clip(np.abs(vn(16,7,5)-.5)/.010,0,1);cr2=1-np.clip(np.abs(vn(24,9,4)-.5)/.008,0,1);cloud=vn(13,11,5)
gl_=lum*(.16+1.0*pool)*(.30+.70*deep)*(.45+1.1*cloud);gl_=gl_*(1-.45*cr)+cr2*.35*pool*lum
col=col*gl_[...,None]**np.array([.85,1.15,1.3],'f')
def img(nm,a):
    im=bpy.data.images.new(nm,N_,N_,float_buffer=True);im.colorspace_settings.name='Non-Color';im.pixels.foreach_set(np.concatenate([a,np.ones((N_,N_,1),'f')],2).astype('f').ravel());im.update();n=p.t.nodes.new('ShaderNodeTexImage');n.image=im;n.extension='EXTEND';at=p.t.nodes.new('ShaderNodeAttribute');at.attribute_name='cut';p.L.new(at.outputs['Vector'],n.inputs['Vector']);return n.outputs['Color']
cI=img('gem',col);mI=img('mask',np.stack([gem,np.clip(e/.05,0,1),cr*gem],2));sp=p.t.nodes.new('ShaderNodeSeparateColor');p.L.new(mI,sp.inputs[0]);gm=sp.outputs[0]
fe=p.X(p.R(p.N(3,8,.7,0,(30,1,1)),[(.42,0.),(.58,1.)]),(.93,.92,.90),(.74,.72,.71))
p.put('Base Color',p.X(gm,fe,p.X(1.,cI,(.35,.35,.35),'MULTIPLY')));p.put('Metallic',p.O('SUBTRACT',1.,gm));p.put('Roughness',p.X(gm,.30,.07));p.b.inputs['Emission Strength'].default_value=1.9;p.L.new(p.X(gm,.5,.12),p.b.inputs['Specular IOR Level']);p.L.new(p.X(gm,(0.,0.,0.),cI),p.b.inputs['Emission Color'])
p.bump(p.O('SUBTRACT',p.O('MULTIPLY',sp.outputs[1],-.5),p.O('MULTIPLY',sp.outputs[2],.25)),.35,.03)
B.data.materials.append(p.m)
bpy.context.view_layer.update();ev=B.evaluated_get(bpy.context.evaluated_depsgraph_get());bm=bpy.data.meshes.new_from_object(ev);nv=len(bm.vertices);co=np.empty(nv*3,'f');bm.vertices.foreach_get('co',co);co=co.reshape(-1,3)
nn=np.array([.16,-.10,.98]);nn/=np.linalg.norm(nn);d=co@nn;uu=np.cross((0,1,0),nn);uu/=np.linalg.norm(uu);ww=np.cross(nn,uu);cu=np.stack([co@uu/(2*ext)+.5,co@ww/(2*ext)+.5,np.zeros(nv)],1);at_=bm.attributes.new('cut','FLOAT_VECTOR','POINT');at_.data.foreach_set('vector',cu.astype('f').ravel());hi=d>.34;co[hi]-=np.outer(d[hi]-.34,nn);bm.vertices.foreach_set('co',co.ravel());bm.materials.clear();bm.materials.append(B.data.materials[0]);bm.materials.append(p.m)
fv=np.empty(len(bm.loops),'i');bm.loops.foreach_get('vertex_index',fv);ft=hi[fv].reshape(-1,3).all(1);bm.polygons.foreach_set('material_index',ft.astype('i'));bm.polygons.foreach_set('use_smooth',~ft);bm.update()
B.modifiers.clear();B.data=bm;B.rotation_euler=(-.42,.46,-.35);
from mathutils import Euler
wn=Vector(nn);wn.rotate(Euler((-.42,.46,-.35)));vd=Vector((0,0,1));rf=2*wn*wn.dot(vd)-vd;L2=area(tuple(rf*9+Vector((1.2,1.0,0))),75,(1,.95,.9),4.5)
only([B]);shoot('rock-2');bpy.data.objects.remove(L2)
if '3' not in ONLY:sys.exit()
C=rock(4.2,(.98,.95,.92),[(big,.30,.5),(thumb,.16,.35),(pits,.085,.35),(fine,.10,.5)]);C.data.materials.append(crust(3).m)
rg=np.random.default_rng(9);ch=[]
for i in range(5):bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=1,location=(50,0,0));q=bpy.context.object;m_=q.modifiers.new('d','DISPLACE');m_.texture=tex('c%d'%i,'CLOUDS',.6+.1*i);m_.strength=.9;bpy.ops.object.shade_smooth();q.data.materials.append(C.data.materials[0]);ch.append(q.data);bpy.context.view_layer.update();ev=q.evaluated_get(bpy.context.evaluated_depsgraph_get());nm=bpy.data.meshes.new_from_object(ev);ch[-1]=nm;bpy.data.objects.remove(q)
R_=[C]
for i in range(1500):
    a=rg.uniform(0,2*math.pi);b=rg.random();rr=1.55+.95*b
    if 1.98<rr<2.08:continue
    o=bpy.data.objects.new('r',ch[rg.integers(5)]);s=.010+.030*rg.random()**3+(.05 if rg.random()<.012 else 0);o.scale=(s*1.4,s,s*.8);o.rotation_euler=rg.uniform(0,6,3);v=Vector((rr*math.cos(a),rr*math.sin(a),rg.normal(0,.016)));v.rotate(__import__('mathutils').Euler((-1.18,.30,0)));o.location=v;S.collection.objects.link(o);R_.append(o)
only(R_);shoot('rock-3')
