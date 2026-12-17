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
            if isinstance(x,float):n.inputs[i].default_value=x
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
m=G('leather')
lea=m.R(m.N(2.2,9,.65),[(.3,(.006,.018,.011)),(.55,(.014,.042,.024)),(.78,(.035,.082,.045))]);lea=m.X(m.R(m.V(22),[(0,.0),(.55,.55)]),lea,(.004,.010,.006))
wr=m.O('MULTIPLY',m.A('wear'),m.R(m.N(6,10,.72),[(.35,0.),(.62,1.)]));lea=m.X(wr,lea,(.16,.085,.035))
pl=m.R(m.N(3,10,.65,.8),[(.3,(.003,.006,.009)),(.6,(.008,.018,.018)),(.8,(.02,.04,.035))]);col=m.X(m.A('plate'),lea,pl)
leaf=m.O('MULTIPLY',m.A('gold'),m.R(m.N(9,12,.78,.3),[(.36,.12),(.50,1.)]));ao=m.t.nodes.new('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.07;d=m.R(ao.outputs['AO'],[(.2,.25),(.8,1.)])
col=m.X(m.A('hole'),col,(0.,0.,0.));col=m.X(1.,m.X(leaf,col,(.92,.63,.25)),d,'MULTIPLY');m.put('Base Color',col);m.put('Metallic',m.O('MULTIPLY',leaf,.97))
ro=m.X(m.A('plate'),m.R(m.N(5,8,.7),[(.3,.34),(.7,.58)]),m.R(m.N(4,9,.7),[(.3,.10),(.7,.26)]));ro=m.X(leaf,ro,m.R(m.N(14,6,.7),[(.3,.18),(.7,.42)]));m.put('Roughness',ro)
h=m.O('MULTIPLY',m.O('ADD',m.O('MULTIPLY',m.V(24),1.),m.O('MULTIPLY',m.N(30,6,.6),.5)),m.O('SUBTRACT',1.,m.O('MULTIPLY',m.A('plate'),.97)));m.bump(h,.42,.018);LE=m.m
# ── the front board: every line pressed by a tool, none quite straight ──
W,H=300.,400.;nx,ny=1500,2000;x=np.linspace(0,W,nx);y=np.linspace(0,H,ny);XX,YY=np.meshgrid(x,y,indexing='ij')
wb=.35*np.sin(YY*.045+1)+.25*np.sin(XX*.07);ex=np.minimum(XX,W-XX);ey=np.minimum(YY,H-YY);ed=np.minimum(ex,ey)+wb*.6
r=np.hypot(XX-150,YY-200);th=np.arctan2(YY-200,XX-150)
z=-6*(1-np.sqrt(np.clip(1-np.clip(1-np.minimum(ex,ey)/7,0,1)**2,0,1)));gold=np.zeros_like(z)
for e0,w,a in((12,.9,1),(15.2,.45,.9),(27,.45,.9),(30,.9,1)):g=ln(ed-e0,w);z-=g*1.1;gold=np.maximum(gold,(g>.35)*a)
# a rolled leaf border between the fillets
per=np.where(ex<ey,YY,XX);t=per/13.;st=ed-21.1;leafy=np.abs(st)-3.4*np.abs(np.sin(math.pi*t))**.8;g=ss(.5,-.3,leafy)*((ed>16.5)&(ed<26));vein=ln(st,.35);z-=g*1.0-vein*g*.9;gold=np.maximum(gold,g*(1-vein*.8))
dotp=np.hypot((t-np.round(t))*13,np.abs(st)-3.6);g=ss(1.3,.8,dotp);z-=g*.9;gold=np.maximum(gold,g)
# fans in the four corners
cx=np.where(XX<150,36,264);cy=np.where(YY<200,36,364);ux=np.abs(XX-cx);uy=np.abs(YY-cy);qr=np.hypot(ux,uy);qa=np.arctan2(uy,ux);inn=(np.abs(XX-150)<114)&(np.abs(YY-200)<164)
pet=34*(.80+.20*np.abs(np.cos(qa*8)));g=(ln(qr-pet,.7)+ln(qr-14,.6)+ln(np.abs(np.sin(qa*8))*qr/8,.35)*(qr<pet)*(qr>15)+ss(2.2,1.6,np.hypot(qr-40.5,(((qa*8/math.pi+.5)%1)-.5)*qr*math.pi/8)))*inn*(qa>-.01);g=np.clip(g,0,1);z-=g*1.0;gold=np.maximum(gold,(g>.4)*1.)
# the sunk night plate, its brass rim, the hole at the middle
R0=116;pit=ss(R0,R0-2.5,r);z=z*(1-pit)+pit*-4.6;rim=np.exp(-((r-R0-3.2)/2.6)**4);z+=rim*4.2;gold=np.maximum(gold,rim>.3)
rope=ln(r-R0-9.5,1.6)*(.6+.4*np.sin(th*110+r*1.2));z+=rope*1.7;gold=np.maximum(gold,(rope>.35)*1.)
plate=(r<R0-.8)*1.
for q,w in((108,.35),(104,.35),(86,.28),(68,.28),(50,.28),(33,.4)):g=ln(r-q,w);z-=g*.7;gold=np.maximum(gold,(g>.4)*.75)
tick=ln(((th*36/math.pi)%1-.5)*math.pi*106/36,.28)*(r>104)*(r<108);tick+=ln(((th*6/math.pi)%1-.5)*math.pi*104/6,.4)*(r>98)*(r<108);z-=tick*.6;gold=np.maximum(gold,(tick>.4)*.85)
hole=ss(19.5,18,r);z-=hole*1.2;ringb=np.exp(-((r-22)/2.1)**4);z+=ringb*5;gold=np.maximum(gold,ringb>.3);gold=gold*(1-hole)
z+=.5*np.sin(XX*.02+1)*np.sin(YY*.017)
wear=np.clip(ss(9,0,ed)+.9*ss(40,0,np.hypot(ex,ey))*ss(26,0,ed),0,1)*(1-pit)
grid(np.stack([XX,YY,z],-1),{'gold':np.clip(gold,0,1),'plate':plate,'hole':hole,'wear':wear},'front',LE)
# board edges, back board
def box(x0,x1,y0,y1,z0,z1,mat,bev=1.2):
    bpy.ops.mesh.primitive_cube_add(size=1);o=bpy.context.object;o.scale=((x1-x0)*K,(y1-y0)*K,(z1-z0)*K);o.location=((x0+x1)/2*K,(y0+y1)/2*K,(z0+z1)/2*K);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    b=o.modifiers.new('b','BEVEL');b.width=bev*K;b.segments=4;o.data.materials.append(mat);o.parent=root;bpy.ops.object.shade_smooth();return o
def plain(o):
    for k,v in(('wear',.8),('gold',0),('plate',0)):a=o.data.attributes.new(k,'FLOAT','POINT');a.data.foreach_set('value',[v]*len(o.data.vertices))
plain(box(0,W,0,H,-13,-6.1,LE,2.5));plain(box(0,W,0,H,-74,-64,LE,2.5))
# the gilt page block
p=G('pages');c=p.R(p.N(2,9,.7,.2,(1,1,70)),[(.3,(.30,.17,.05)),(.5,(.72,.46,.17)),(.7,(.95,.70,.32))]);wv=p.R(p.N(3,10,.75),[(.5,0.),(.68,1.)]);c=p.X(p.O('MULTIPLY',wv,.6),c,(.55,.42,.26));p.put('Base Color',c);p.put('Metallic',p.O('SUBTRACT',.9,p.O('MULTIPLY',wv,.7)));p.put('Roughness',.36);p.bump(p.N(3,6,.6,0,(1,1,120)),.6,.012)
nz=160;zz=np.linspace(-65,-11,nz);ed_=[]
rngs=np.random.default_rng(2).normal(0,.35,nz)
pts=[(4,8.)]+[(a,8.) for a in np.linspace(5,291,150)]+[(292.5,9)]+[(293.,b) for b in np.linspace(10,390,180)]+[(292.5,391)]+[(a,392.) for a in np.linspace(291,5,150)]+[(4,392.)]
P=np.zeros((len(pts),nz,3));
for i,(a,b) in enumerate(pts):
    ccv=-4.5*np.cos((zz+38)/54*math.pi)*(a>291);P[i,:,0]=a+ccv+rngs*(a>291)+.4*math.sin(b*.05);P[i,:,1]=b+rngs*(a<=291)*.8;P[i,:,2]=zz
grid(P,{},'pages',p.m)
# a ribbon of green silk, slipping out below
rb=G('silk');rb.put('Base Color',(.05,.22,.09,1)) if 0 else None;rb.b.inputs['Base Color'].default_value=(.10,.30,.10,1);rb.b.inputs['Roughness'].default_value=.42;rb.b.inputs['Sheen Weight'].default_value=.6
t=np.linspace(0,1,120);w=np.linspace(-5.5,5.5,14);P=np.zeros((120,14,3))
for i,q in enumerate(t):
    cxr=196+16*math.sin(q*3.1);cyr=12-47*q;czr=-38-8*math.sin(q*4.2);tw=.9*math.sin(q*3.6);P[i,:,0]=cxr+w*math.cos(tw);P[i,:,1]=cyr+(1-np.abs(w)/5.5)*(-6)*(q>.985);P[i,:,2]=czr+w*math.sin(tw)
grid(P,{},'ribbon',rb.m)
# ── stand it in the light ──
root.location=(0,0,0);root.rotation_euler=(math.radians(-7),math.radians(-27),math.radians(-5.5))
bpy.context.view_layer.update();mid=root.matrix_world@Vector((1.5,2,-.35))
for o in(root,):o.location=-mid
bpy.context.view_layer.update()
def area(p,e,s,c,to=(0,0,0)):
    d=bpy.data.lights.new('a','AREA');d.energy=e;d.size=s;d.color=c;o=bpy.data.objects.new('a',d);o.location=p;o.rotation_euler=(Vector(to)-Vector(p)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
area((5.2,6.2,4.6),1700,1.5,(1,.80,.56));area((-6,-3.5,.6),170,2.2,(.45,1,.62));area((-3.2,5.2,7.2),70,3.4,(1,.86,.70));area((2.5,-1,-5),220,3,(.5,1,.62))
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.5,.75,.55,1);w.node_tree.nodes['Background'].inputs[1].default_value=.07
c=bpy.data.cameras.new('c');c.lens=70;c.sensor_fit='VERTICAL';c.sensor_height=36;o=bpy.data.objects.new('c',c);o.location=(0,0,10.4);S.collection.objects.link(o);S.camera=o
S.render.engine='CYCLES';S.cycles.samples=SMP;S.cycles.use_denoising=True;S.render.film_transparent=True;S.render.resolution_x=960;S.render.resolution_y=1200;S.render.resolution_percentage=int(F*100);S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
bpy.context.view_layer.update()
from bpy_extras.object_utils import world_to_camera_view as wc
q=[]
for a,b in((0,H),(W,H),(W,0),(0,0)):v=wc(S,o,root.matrix_world@Vector((a*K,b*K,0)));q.append((v.x*480,(1-v.y)*600))
json.dump(q,open(os.path.join(HERE,'book.json'),'w'))
P=bpy.context.preferences.addons['cycles'].preferences
try:
    P.compute_device_type='OPTIX';P.get_devices()
    for z_ in P.devices:z_.use=True
    S.cycles.device='GPU'
except Exception as e:print(e)
S.render.image_settings.color_mode='RGBA';S.render.filepath=os.path.join(HERE,'book.png');bpy.ops.render.render(write_still=True)
