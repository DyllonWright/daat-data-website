# the eclipse dial, in three layers the page can move: well and sun | moon | bezel
import sys,os;sys.path.insert(0,os.path.dirname(__file__));from lib import *
import random;random.seed(8)
lay=EXTRA[0]
br=metal('bronze',(.035,.016,.005),(.46,.25,.08),(.82,.52,.20),.18,.44,.14,55,.14);dk=metal('cut',(.006,.004,.002),(.04,.022,.008),(.07,.042,.016),.4,.6)
if lay=='bezel':
    lathe([(.965,-.10),(1.20,-.10),(1.235,-.05),(1.235,.04),(1.215,.09),(1.185,.115),(1.165,.10),(1.155,.085),(1.035,.085),(1.025,.10),(1.0,.125),(.975,.10),(.965,.05)],br,(0,0,0),(0,0,1),480,closed=True,flute=lambda u,t:.0035*math.sin(u*math.tau*5)+(.009*math.cos(u*math.tau*150) if abs(t)<.06 else 0))
    for i in range(23*4): # one long stroke for each question
        a=math.pi/2-i/92*math.tau;L=i%4==0;r0,r1=(1.05,1.14) if L else (1.085,1.125);w=.0062 if L else .0032
        c,s=math.cos(a),math.sin(a);n=Vector((-s,c,0))*w;me=bpy.data.meshes.new('i');p=lambda r:Vector((r*c,r*s,.0865));me.from_pydata([tuple(p(r0)+n),tuple(p(r0)-n),tuple(p(r1)-n),tuple(p(r1)+n)],[],[(0,1,2,3)]);obj(me,dk,0)
    for k in range(6): # pins that hold it to the wall
        a=k/6*math.tau+.3;p=Vector((1.2*math.cos(a),1.2*math.sin(a),.09));lathe([(0,0),(.034,0),(.032,.018),(.018,.028),(0,.030)],br,p,p+Vector((0,0,1)),40)
elif lay=='sun':
    nt=stone('night',(.003,.003,.005),(.012,.012,.020),(.16,.14,.12),.9,.010,.5,.35,vmix=.3)
    lathe([(0,-.16),(.99,-.16),(.99,-.12),(0,-.12)],nt,(0,0,0),(0,0,1),240)
    for i in range(70):
        a=random.random()*math.tau;r=random.uniform(.62,.94);q=random.choice([.004,.006,.009]);bpy.ops.mesh.primitive_uv_sphere_add(radius=q,segments=12,ring_count=8,location=(r*math.cos(a),r*math.sin(a),-.118));o=bpy.context.object;o.data.materials.append(br)
    gd=metal('sun',(.20,.07,.008),(.98,.58,.15),(1,.78,.36),.14,.36,.08,40,.14)
    import numpy as np
    n=760;X=np.linspace(-.6,.6,n);gx,gy=np.meshgrid(X,X);r=np.hypot(gx,gy);a=np.arctan2(gy,gx);e=.56
    sm=lambda p,q,x:(lambda k:k*k*(3-2*k))(np.clip((x-p)/(q-p),0,1))
    z=.10*np.sqrt(np.clip(1-(r/e)**4,0,1));ry=np.cos(a*32+.25*np.sin(a*3));z+=.011*ry*sm(.20,.27,r)*sm(.50,.46,r);z-=.012*np.exp(-((r-.195)/.007)**2);z-=.010*np.exp(-((r-.505)/.006)**2);z+=.010*np.cos(a*8+r*30)*sm(.19,.15,r)*sm(.02,.09,r)
    k=r<e;idx=-np.ones(r.shape,int);idx[k]=np.arange(k.sum());q=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],-1).reshape(-1,4);q=q[(q>=0).all(1)]
    me=bpy.data.meshes.new('s');me.from_pydata(np.stack([gx[k],gy[k],z[k]-.09],1).tolist(),[],q.tolist());obj(me,gd,0)
else:
    m,t,b,v=new('iron');c=ramp(t,noise(t,v,3.2,10,.7),(.3,(.010,.011,.016)),(.7,(.060,.058,.066)));t.links.new(c,b.inputs['Base Color']);b.inputs['Metallic'].default_value=.75;b.inputs['Roughness'].default_value=.46
    vo=N(t,'TexVoronoi',feature='SMOOTH_F1');vo.inputs['Scale'].default_value=5.2;vo.inputs['Smoothness'].default_value=.35;t.links.new(v,vo.inputs['Vector']);hh=ramp(t,vo.outputs['Distance'],(.0,0.),(.22,.12),(.30,1.),(.40,.72),(1.,.7))
    p=N(t,'Bump');p.inputs['Strength'].default_value=.75;p.inputs['Distance'].default_value=.035;t.links.new(hh,p.inputs['Height']);p2=N(t,'Bump');p2.inputs['Strength'].default_value=.25;p2.inputs['Distance'].default_value=.01;t.links.new(noise(t,v,22,9,.75),p2.inputs['Height']);t.links.new(p.outputs['Normal'],p2.inputs['Normal']);t.links.new(p2.outputs['Normal'],b.inputs['Normal'])
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.575,segments=256,ring_count=128);o=bpy.context.object;o.scale.z=.34;bpy.ops.object.shade_smooth();o.data.materials.append(m)
world((.9,.8,.65),.03)
area((-2.8,3.1,3.0),300 if lay!='sun' else 330,1.1,(1,.80,.54));area((3.2,-2.6,1.5),46,1.2,(.55,.65,1.))
if lay!='moon': area((2.2,2.8,4.6),44,2.4,(1,.86,.66))
camera((0,0,11),(0,0,0),148)
render(900,900,OUT,True,exp=.3)
