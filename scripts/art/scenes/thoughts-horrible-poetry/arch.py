import bpy,math,sys,os
import numpy as np
F=float(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else .25;SMP=int(sys.argv[sys.argv.index('--')+2]) if '--' in sys.argv else 24
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;HERE=os.path.dirname(os.path.abspath(__file__));rng=np.random.default_rng(3)
K=.01;HW,SPR,BOT,DEP=300.,110.,-396.,120.
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def bump(*q):return np.sqrt(np.clip(1-sum(x*x for x in q),0,None))
def tile(s,p):return (s/p-np.floor(s/p)-.5)*p
def grid(P,attrs,name,mat):
    n,m=P.shape[:2];me=bpy.data.meshes.new(name);me.vertices.add(n*m);me.vertices.foreach_set('co',(P*K).astype('f').ravel())
    i=np.arange((n-1)*m).reshape(n-1,m)[:,:-1].ravel();q=np.stack([i,i+1,i+m+1,i+m],1).astype('i')
    me.loops.add(q.size);me.loops.foreach_set('vertex_index',q.ravel());me.polygons.add(len(q));me.polygons.foreach_set('loop_start',np.arange(0,q.size,4,dtype='i'))
    me.polygons.foreach_set('use_smooth',np.ones(len(q),bool));me.update(calc_edges=True)
    for k,v in attrs.items():
        a=me.attributes.new(k,'FLOAT','POINT');a.data.foreach_set('value',v.astype('f').ravel())
    me.materials.append(mat);o=bpy.data.objects.new(name,me);S.collection.objects.link(o);return o
# ── stone ──
def stone():
    m=bpy.data.materials.new('stone');m.use_nodes=True;t=m.node_tree;L=t.links;b=t.nodes['Principled BSDF'];g=t.nodes.new('ShaderNodeNewGeometry').outputs['Position']
    def N(sc,d,r,dist=0,vec=g):
        n=t.nodes.new('ShaderNodeTexNoise')
        for k,x in(('Scale',sc),('Detail',d),('Roughness',r),('Distortion',dist)):n.inputs[k].default_value=x
        L.new(vec,n.inputs['Vector']);return n.outputs['Fac']
    def R(f,st):
        n=t.nodes.new('ShaderNodeValToRGB');e=n.color_ramp.elements
        while len(e)<len(st):e.new(.5)
        for x,(p,c) in zip(e,st):x.position=p;x.color=(*c,1)
        L.new(f,n.inputs[0]);return n.outputs[0]
    def X(f,a,c,mode='MIX'):
        n=t.nodes.new('ShaderNodeMix');n.data_type='RGBA';n.blend_type=mode
        for i,x in((0,f),(6,a),(7,c)):
            if isinstance(x,float):n.inputs[i].default_value=x
            elif isinstance(x,tuple):n.inputs[i].default_value=(*x,1)
            else:L.new(x,n.inputs[i])
        return n.outputs[2]
    def Mt(op,a,c):
        n=t.nodes.new('ShaderNodeMath');n.operation=op
        for i,x in((0,a),(1,c)):
            if isinstance(x,(int,float)):n.inputs[i].default_value=x
            else:L.new(x,n.inputs[i])
        return n.outputs[0]
    def A(k):n=t.nodes.new('ShaderNodeAttribute');n.attribute_name=k;return n.outputs['Fac']
    mar=R(N(.9,10,.6,1.2),[(.3,(.50,.45,.40)),(.5,(.74,.70,.64)),(.72,(.86,.83,.78))])
    v=R(Mt('ABSOLUTE',Mt('SUBTRACT',N(.42,10,.58,1.5),.5),0),[(0,(1,1,1)),(.007,(.35,)*3),(.035,(0,0,0))]);mar=X(v,mar,(.20,.18,.20))
    vo=t.nodes.new('ShaderNodeTexVoronoi');vo.inputs['Scale'].default_value=26;L.new(g,vo.inputs['Vector'])
    por=R(N(1.6,8,.6),[(.3,(.030,.010,.045)),(.6,(.085,.028,.11)),(.8,(.14,.055,.17))]);por=X(R(vo.outputs['Distance'],[(.16,(1,1,1)),(.24,(0,0,0))]),por,(.48,.34,.50))
    col=X(A('por'),mar,por)
    wear=R(N(7,10,.75,.4),[(.40,(1,1,1)),(.60,(.0,)*3)]);leaf=Mt('MULTIPLY',A('gold'),Mt('SUBTRACT',1.,Mt('MULTIPLY',wear,.75)))
    ao=t.nodes.new('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.12;ao.samples=8
    dirt=R(ao.outputs['AO'],[(.25,(.16,.10,.07)),(.75,(1,1,1))]);col=X(1.,col,dirt,'MULTIPLY')
    col=X(leaf,col,X(.8,(.93,.62,.22),dirt,'MULTIPLY'));L.new(col,b.inputs['Base Color']);L.new(Mt('MULTIPLY',leaf,.96),b.inputs['Metallic'])
    ro=R(N(5,8,.7),[(.3,(.24,)*3),(.7,(.52,)*3)]);L.new(ro,b.inputs['Roughness'])
    b.inputs['Subsurface Weight'].default_value=.06;b.inputs['Subsurface Radius'].default_value=(.08,.05,.03)
    bp=t.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.28;bp.inputs['Distance'].default_value=.02
    h=Mt('ADD',N(9,12,.72),Mt('MULTIPLY',N(2.2,5,.5),.8));L.new(h,bp.inputs['Height']);L.new(bp.outputs[0],b.inputs['Normal']);return m
ST=stone()
# ── the arch: one profile swept round the opening, then carved ──
JL=SPR-BOT;AL=math.pi*HW;TOT=2*JL+AL;ns=3000;s=np.linspace(0,TOT,ns)
def path(s):
    x=np.empty_like(s);y=np.empty_like(s);nx=np.empty_like(s);ny=np.empty_like(s)
    l=s<JL;r=s>JL+AL;c=~(l|r);x[l]=-HW;y[l]=BOT+s[l];nx[l]=-1;ny[l]=0
    a=math.pi-(s[c]-JL)/HW;x[c]=HW*np.cos(a);y[c]=SPR+HW*np.sin(a);nx[c]=np.cos(a);ny[c]=np.sin(a)
    x[r]=HW;y[r]=SPR-(s[r]-JL-AL);nx[r]=1;ny[r]=0;return x,y,nx,ny
px,py,nx,ny=path(s)
prof=[(0,-DEP),(0,-2),(1,0),(1.6,-1),(8,-1),(9,1.5),(10,1.5),(10.6,.2),(31,.2),(31.6,3),(33.5,4),(35,3),(47,8),(48,10.5),(52,11),(53,9.5),(53,-60)]
A=[];Z=[]
for (a0,z0),(a1,z1) in zip(prof,prof[1:]):
    n=max(3,int(math.hypot(a1-a0,z1-z0)*(1.5 if z0<-50 or z1<-50 else 4)));t=np.linspace(0,1,n,endpoint=False);A+=list(a0+(a1-a0)*t);Z+=list(z0+(z1-z0)*t)
A=np.array(A);Z=np.array(Z);SS,AA=np.meshgrid(s-TOT/2,A,indexing='ij');_,ZZ=np.meshgrid(s,Z,indexing='ij');da=np.zeros_like(AA);dz=np.zeros_like(AA)
jit=lambda p:rng.normal(0,1,int(TOT/p)+3)
def J(p,k):idx=np.floor(SS/p).astype(int);j=jit(p);return j[(idx-idx.min())%len(j)]*k
face=(AA>0.9)&(AA<52.9)&(ZZ>-2)
# beads and reels, gilded
p=TOT/round(TOT/11.);d=tile(SS,p);hb=np.maximum(bump(d/4.2,(AA-4.8)/3.4)*3.6*(1+J(p,.05)),bump((np.abs(d)-p/2)/.9,(AA-4.8)/2.7)*2.2);dz+=hb*face*(AA<8.6)
# egg and dart
p=TOT/round(TOT/19.);d=tile(SS,p);e=(AA-41)/6.6;w=5.2*(1+.16*e);egg=bump(d/w,e)*5.2*(1+J(p,.06));ring=np.exp(-((np.sqrt((d/(w+2.1))**2+(e/1.18)**2)-1)/.10)**2)*2.0;dart=np.exp(-((np.abs(d)-p/2)/.8)**2)*2.6*ss(1.1,-.6,e)
m=(AA>34)&(AA<47.6)&face;dz+=(np.maximum(np.maximum(egg,ring),dart)-1.6)*m*ss(34,35.3,AA)*ss(47.8,46.6,AA)
# coffers with a rosette each, down the thickness of the arch
rev=(AA<.01)&(ZZ>-DEP+3)&(ZZ<-5);p=TOT/round(TOT/92.);d=tile(SS,p);zz=ZZ+62;q=np.maximum(np.abs(d)/(p/2),np.abs(zz)/57)
rec=ss(.90,.87,q)*5+ss(.78,.75,q)*5+ss(.66,.63,q)*5;rr=np.hypot(d,zz);th=np.arctan2(zz,d);pet=(.72+.28*np.abs(np.cos(3*th)));ros=np.clip(1-(rr/(24*pet))**4,0,1)*(6+3*np.cos(rr*.42))+bump(rr/6.5,0*rr)*6
da+=(rec-ros*ss(26,22,rr)*(q<.63))*rev
bead2=np.exp(-((q-.72)/.02)**2)*rev
# impost and plinth blocks
yy=py[:,None]*np.ones_like(AA);jam=(np.abs(nx)[:,None]>.999)
imp=ss(17,15.5,np.abs(yy-(SPR-18)))*jam;base=ss(BOT+46,BOT+44.5,yy)*jam
blk=np.maximum(imp,base);dz=dz*(1-blk)+blk*np.where(face,16-ZZ,0)+imp*face*(-3*ss(10,9,np.abs(yy-(SPR-18))))+base*face*(-3*ss(16,15,np.abs(yy-(BOT+22)))*ss(20,19,np.abs(AA-27)))
out=(AA>52.9);da+=blk*(out*5)-blk*((AA<1)*4)*(ZZ>-8)
# hand: slow unevenness
da+=.5*np.sin(SS*.031+1)*np.sin(SS*.0113);dz+=.4*np.sin(SS*.043)
gold=((AA>1.4)&(AA<8.6)&face)*1.+ (m*(np.maximum(egg,0)>1.2))*.9+ (rev*(rr<24)*(q<.63))*1.+bead2*.8+((AA>31.3)&(AA<33.8)&face)*.7;gold=np.clip(gold,0,1)*(1-blk)
gold+=blk*face*(np.abs(AA-27)>21.5)*0
por=((AA>10.6)&(AA<31)&face)*(1-blk)+imp*face*(np.abs(yy-(SPR-18))<9)+base*face*(np.abs(yy-(BOT+22))<15)*(np.abs(AA-27)<19)
P=np.stack([px[:,None]+nx[:,None]*(AA+da),py[:,None]+ny[:,None]*(AA+da),ZZ+dz],-1);grid(P[::-1],{'gold':gold[::-1],'por':np.clip(por,0,1)[::-1]},'arch',ST)
# ── the sill ──
XL=372;xs=np.linspace(-XL,XL,2200);pr=[(-396,-DEP),(-396,20),(-397.5,24),(-404,24),(-406,20),(-408,17),(-421,17),(-423,15),(-424,12),(-444,12),(-445.5,14),(-449,19),(-452,22),(-464,22),(-466,20),(-466,-30)]
Y=[];Z=[]
for (a0,z0),(a1,z1) in zip(pr,pr[1:]):
    n=max(3,int(math.hypot(a1-a0,z1-z0)*(1 if z0<-50 else 4)));t=np.linspace(0,1,n,endpoint=False);Y+=list(a0+(a1-a0)*t);Z+=list(z0+(z1-z0)*t)
Y=np.array(Y);Z=np.array(Z);XX,YY=np.meshgrid(xs,Y,indexing='ij');_,ZZ=np.meshgrid(xs,Z,indexing='ij');dz=np.zeros_like(XX)
fr=ZZ>5;p=2*XL/64;d=tile(XX,p);dz+=-7*ss(3.6,4.4,np.abs(d))*fr*(YY<-408)*(YY>-421)       # dentils
p=2*XL/18;d=tile(XX+p/2,p);c=np.abs(YY+434)                                                # a running wave, cut shallow
wv=np.exp(-((YY+434-5.5*np.sin(XX/p*2*math.pi))/1.5)**2)+np.exp(-((YY+434+5.5*np.sin(XX/p*2*math.pi))/1.5)**2);dots=bump(np.hypot(tile(XX,p/2)/2.6,(YY+434)/2.6),0)*2.6
fz=fr*(YY<-424.5)*(YY>-443.5);dz+=(np.clip(wv,0,1)*2.2+dots)*fz
gold=np.clip((np.clip(wv,0,1)>.35)*fz+(dots>.3)*fz,0,1)*1.;porS=fz*(1-gold)
P=np.stack([XX,YY+.4*np.sin(XX*.02),ZZ+dz+.4*np.sin(XX*.037)],-1);o=grid(P[::-1],{'gold':gold[::-1],'por':porS[::-1]},'sill',ST)
for sx in(-1,1):
    me=bpy.data.meshes.new('cap');v=[(sx*XL*K,y*K,z*K) for y,z in zip(Y,Z)];me.from_pydata(v,[],[tuple(range(len(v)))]);me.materials.append(ST);S.collection.objects.link(bpy.data.objects.new('cap',me))
# ── light: one warm lamp high on the left, violet from under the right ──
from mathutils import Vector
def area(p,e,s,c,to=(0,0,0)):
    d=bpy.data.lights.new('a','AREA');d.energy=e;d.size=s;d.color=c;o=bpy.data.objects.new('a',d);o.location=p;o.rotation_euler=(Vector(to)-Vector(p)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
area((-6.2,6.6,3.6),1250,1.7,(1,.74,.46),(-.6,.6,0));area((6.5,-6.5,-3.2),300,2.6,(.46,.32,1),(1.5,0,-.5));area((5.5,-6,3.4),26,3,(.50,.40,1),(1,-1,0))
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.42,.36,.62,1);w.node_tree.nodes['Background'].inputs[1].default_value=.035
c=bpy.data.cameras.new('c');c.sensor_fit='VERTICAL';c.angle=2*math.atan(480/1500);o=bpy.data.objects.new('c',c);o.location=(0,0,15);S.collection.objects.link(o);S.camera=o
S.render.engine='CYCLES';S.cycles.samples=SMP;S.cycles.use_denoising=True;S.render.film_transparent=True;S.render.resolution_x=1520;S.render.resolution_y=1920;S.render.resolution_percentage=int(F*100);S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
P=bpy.context.preferences.addons['cycles'].preferences
try:
    P.compute_device_type='OPTIX';P.get_devices()
    for q in P.devices:q.use=True
    S.cycles.device='GPU'
except Exception as e:print(e)
S.render.image_settings.color_mode='RGBA';S.render.filepath=os.path.join(HERE,'arch.png');bpy.ops.render.render(write_still=True)
