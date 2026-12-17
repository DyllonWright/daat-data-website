import os;exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'lib.py')).read())
from mathutils import noise as mn
n=1500;a=np.linspace(-150,150,n);X,Y=np.meshgrid(a,a,indexing='ij');rg=np.random.default_rng(3)
# a smooth random field, for warps that keep every edge from looking ruled
def fld(sc,seed):
    r=np.random.default_rng(seed);f=np.zeros_like(X)
    for i in range(9):k=r.normal(0,1,2)/sc;f+=np.sin(X*k[0]+Y*k[1]+r.uniform(0,6.3))
    return f/3
Z0=fld(60,1)*2.2
def rot(x,y,t):return x*math.cos(t)+y*math.sin(t),-x*math.sin(t)+y*math.cos(t)
def leafmat(name,c0,c1,c2,vein,tr=.35):
    m=G(name);c=m.X(m.A('mix'),m.R(m.N(1.2,10,.65,.6),[(.3,c0),(.6,c1)]),c2);sp=m.R(m.N(5,9,.75,.4),[(.63,0.),(.72,.8)]);c=m.X(sp,c,tuple(x*.25 for x in c0));c=m.X(m.A('vein'),c,vein);c=m.X(m.A('frost'),c,(.80,.90,1.));m.put('Base Color',c);m.put('Roughness',m.R(m.N(6,8,.7),[(.3,.42),(.7,.72)]));m.b.inputs['Subsurface Weight'].default_value=tr;m.b.inputs['Subsurface Radius'].default_value=(.12,.06,.03);m.bump(m.N(26,10,.7),.35,.02);m.L.new(m.A('a'),m.b.inputs['Alpha']);return m
def put(nm,ins,z,mx,ve,fr,mat,dz=0,fl=None):
    al=ss(-.25,.25,ins);ker=ins>-1.2;z=np.where(ker,z,np.nan)
    z=np.nan_to_num(z,nan=0.);return grid(np.stack([X,Y,z+Z0+dz],-1),{'a':al,'mix':np.clip(mx,0,1),'vein':np.clip(ve,0,1),'frost':np.clip(fr,0,1)},nm,mat.m)
def stem(pts,r0,r1,col):
    cu=bpy.data.curves.new('s','CURVE');cu.dimensions='3D';cu.bevel_depth=K;cu.bevel_resolution=5;sp=cu.splines.new('NURBS');sp.points.add(len(pts)-1);sp.use_endpoint_u=True;sp.order_u=4
    for i,(p,q) in enumerate(zip(sp.points,pts)):p.co=(*[v*K for v in q],1);p.radius=r0+(r1-r0)*i/(len(pts)-1)
    o=bpy.data.objects.new('s',cu);S.collection.objects.link(o);m=G('stem%d'%len(bpy.data.materials));m.put('Base Color',m.R(m.N(4,8,.7),[(.3,tuple(v*.5 for v in col)),(.7,col)]));m.put('Roughness',.6);m.bump(m.N(12,8,.7,0,(6,6,1)),.5,.02);cu.materials.append(m.m);return o
w=stage(1000,1000,.45);w[0].default_value=(.5,.6,.75,1);w[1].default_value=.07
area((-7,7,5.5),900,(1,.90,.76),1.2);area((8,-5,2.5),170,(.62,.85,.55),3);c=cam((.0,-2.6,15),100);c.data.type='ORTHO';c.data.ortho_scale=3.15
def clear():
    for o in list(bpy.data.objects):
        if o.type in('MESH','CURVE'):bpy.data.objects.remove(o)
# autumn: one maple leaf
wx,wy=X+fld(26,4)*1.3,Y+fld(26,5)*1.3+18;ins=np.full_like(X,-99.);ve=np.zeros_like(X);hz=np.zeros_like(X)
for t,Ln,W_ in((0,148,34),(.86,126,30),(-.86,122,30),(1.86,72,21),(-1.86,70,21)):
    v,u=rot(wx,wy,t);q=u/Ln;wd=W_*np.sin(np.clip(q,0,1)**.62*math.pi)**.75*(1-.25*q);sg=np.where(v>0,0.,.37);sw=(q*4.1+sg)%1;wd=wd*(.80+(.42*sw**1.5+.10*((sw*3)%1))*(q>.24)*(1-q*.45));s=np.minimum(wd-np.abs(v),np.minimum(u+3,Ln-u));ins=np.maximum(ins,s)
    on=(u>-2)&(u<Ln*.97);mid=ss(1.9,.5,np.abs(v)/(1.25-.8*np.clip(q,0,1)))*on;ve=np.maximum(ve,mid)
    sd=((u-np.abs(v)*1.05)/(Ln*.125));d=np.abs(sd-np.round(sd))*Ln*.125*.69;lat=ss(1.1,.2,d)*on*(np.abs(v)<wd)*(sd>.6);ve=np.maximum(ve,lat*.75);hz=np.maximum(hz,np.abs(np.sin(sd*math.pi))*.75*on*(np.abs(v)<wd))
ins=np.maximum(ins,17-np.hypot(wx,wy));rr=np.hypot(wx,wy);z=hz-ve*.9-9*(rr/140)**2*np.cos(np.arctan2(wy,wx)*2+.6)+20*ss(20,0,ins)*ss(50,130,rr)*(.5+.5*fld(30,8))
m=leafmat('maple',(.16,.010,.005),(.60,.045,.010),(.88,.34,.03),(.62,.30,.08));put('maple',ins,z,ss(26,0,np.hypot(*(wx,wy))*.25+6*fld(14,9))*.7+ve*.4,ve,ve*0,m);stem([(0,-18,2),(3,-50,4),(10,-90,9),(8,-128,8)],2.6,1.8,(.40,.12,.03));shoot('press-autumn');clear()
# spring: cherry blossom, two flowers and a bud on one twig
tw=stem([(-120,-130,2),(-70,-84,5),(-20,-58,4),(40,-40,5),(128,-8,3)],4.4,3,(.16,.075,.05))
pk=leafmat('petal',(.80,.42,.48),(.93,.70,.72),(.72,.16,.26),(.80,.40,.46),.5)
def flower(cx,cy,R,t0,up):
    for i in range(5):
        t=t0+i*2*math.pi/5+rg.normal(0,.06);v,u=rot(X-cx,Y-cy,t);q=np.clip(u/R,0,1.2);wd=R*.43*np.sin(np.clip(q,0,1)**.8*math.pi*.93)**.62;tip=R*(1-.13*np.exp(-(v/(R*.07))**2)-.35*(np.abs(v)/(R*.5))**2.6);s=np.minimum(wd-np.abs(v),np.minimum(u-R*.05,tip-u))+fld(7,20+i)*.35
        ve=ss(.8,.1,np.abs(np.sin(np.arctan2(v,u+6)*26))*u*.045)*.35*(u>R*.12);z=4+i*.7+up+q*q*R*.11-(v/(R*.42))**2*-5+fld(12,30+i)*1.0;put('p',s,z,ss(.42,.02,q),ve,ve*0,pk)
    for i in range(22):
        t=rg.uniform(0,6.28);l=R*rg.uniform(.22,.46);dx,dy=l*math.cos(t),l*math.sin(t);stem([(cx,cy,up+6),(cx+dx*.5,cy+dy*.5,up+14),(cx+dx,cy+dy,up+17)],.42,.36,(.92,.72,.70));bpy.ops.mesh.primitive_uv_sphere_add(radius=1.9*K,location=((cx+dx)*K,(cy+dy)*K,(up+17.5)*K));o=bpy.context.object;o.data.materials.append(an.m);bpy.ops.object.shade_smooth()
an=G('anther');an.put('Base Color',(0.)) if 0 else None;an.b.inputs['Base Color'].default_value=(.80,.42,.05,1)
stem([(-20,-58,4),(-34,-30,9),(-30,15,6)],1.6,1.3,(.30,.22,.08));stem([(40,-40,5),(66,-10,9),(72,10,6)],1.5,1.2,(.30,.22,.08));flower(-34,38,88,.25,2);flower(74,-8,62,.9,9)
shoot('press-spring');clear()
# summer: an ear of wheat
gd=G('grain');gd.put('Base Color',gd.X(gd.R(gd.N(8,8,.7,0,(1,1,1)),[(.35,0.),(.7,1.)]),(.42,.20,.035),(.86,.56,.17)));gd.put('Roughness',.5);gd.b.inputs['Subsurface Weight'].default_value=.3;gd.b.inputs['Subsurface Radius'].default_value=(.08,.04,.02);gd.bump(gd.N(14,8,.6,0,(8,1,8)),.5,.02)
def pt(t):return np.array([-70+150*t+26*math.sin(t*2.2),-128+232*t-20*t*t,4+5*math.sin(t*3)])
stem([tuple(pt(t)) for t in np.linspace(0,.96,14)],2.5,1.1,(.66,.42,.10))
def grain(p,ang,L,W_,tilt):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=18,radius=1);o=bpy.context.object;me=o.data
    for v in me.vertices:
        y=v.co.y;f=(1-.42*y)*(1-.0*y);v.co.x*=f*(1-.16*math.exp(-(v.co.x/.16)**2)*(v.co.z>0));v.co.z*=f;v.co.z-=.22*math.exp(-(v.co.x/.12)**2)*(v.co.z>0)
    o.scale=(W_*K,L*K,W_*.72*K);o.rotation_euler=(tilt,0,ang);o.location=tuple(np.array(p)*K);me.materials.append(gd.m);bpy.ops.object.shade_smooth()
for i in range(15):
    t=.40+i*.039;p=pt(t);d=pt(t+.01)-p;an_=math.atan2(-d[0],d[1])
    for s in((-1,0,1)):
        L=12.5*(1-.35*abs(i-6)/9);ag=an_-s*.62+rg.normal(0,.05);q=p+np.array([math.cos(an_)*s*8.8,math.sin(an_)*s*8.8,(4.5 if s==0 else 0)+rg.normal(0,.6)]);grain(q,ag,L*1.12,5.4,.14 if s==0 else 0)
        ex=q+np.array([-math.sin(ag),math.cos(ag),.08])*L;ln2=rg.uniform(52,78);b=ag-s*.05+rg.normal(0,.05);e2=ex+np.array([-math.sin(b),math.cos(b),.12])*ln2;mid=(ex+e2)/2+np.array([math.cos(b),math.sin(b),0])*s*3;stem([tuple(ex-np.array([-math.sin(ag),math.cos(ag),0])*3),tuple(mid),tuple(e2)],.75,.16,(.84,.60,.24))
v,u=rot(X+38,Y+92,-.95);q=np.clip((u+4)/118,0,1);wd=8*np.sin(q**.5*math.pi)**.8;bl=leafmat('blade',(.45,.26,.05),(.72,.50,.14),(.40,.38,.10),(.80,.62,.25));s=np.minimum(wd-np.abs(v-12*np.sin(q*2.6)),np.minimum(u+3,114-u));put('blade',s,3+9*np.sin(q*3)+1.2*np.cos(v*1.6),q*0,ss(.9,.2,np.abs(v-12*np.sin(q*2.6))),q*0,bl)
c.data.ortho_scale=3.6;shoot('press-summer');c.data.ortho_scale=3.15;clear()
# winter: holly under hoarfrost
hl=leafmat('holly',(.008,.030,.020),(.022,.075,.040),(.05,.12,.06),(.16,.24,.14),.1);hl.b.inputs['Coat Weight'].default_value=.5
def holly(cx,cy,t,L,W_,up,sd_):
    v,u=rot(X-cx,Y-cy,t);v=v+4*np.sin(u/L*4+sd_);q=np.clip(u/L,0,1);k=q*4.6;sc=np.abs(np.mod(k,1)-.5)*2;wd=W_*np.sin(np.clip(q,.0,1)**.85*math.pi)**.5*(.56+.50*sc**2.2)+1.0;s=np.minimum(wd-np.abs(v),np.minimum(u,L-u));mid=ss(1.7,.4,np.abs(v))*(u>0)*(u<L);sd=(u-np.abs(v)*.8)/(L*.11);d=np.abs(sd-np.round(sd))*L*.11*.78;lat=ss(1.0,.2,d)*(sd>.5);ve=np.maximum(mid,lat*.7)
    e=ss(7,0,s+fld(5,40+sd_)*2.4);crys=np.clip(.5+.8*fld(2.2,50+sd_),0,1);fr=np.clip(e*(.45+.7*crys)+ve*.55*crys+.35*ss(.9,1.6,fld(9,60+sd_)),0,1)*(.95)
    put('h',s,up+5*sc*ss(12,0,s)*1.6+1.1*np.abs(np.sin(sd*math.pi))*(s>0)-mid*1.6+fr*1.8*(.5+crys),q*0,ve*.6,fr,hl)
holly(8,-22,.62,140,44,3,1);holly(-2,-14,-.95,132,42,8,2);holly(-6,-30,-2.35,92,32,5,3)
stem([(0,-24,10),(22,-62,10),(46,-124,6)],3.4,4.2,(.13,.09,.06))
be=G('berry');be.put('Base Color',be.X(be.R(be.N(5,10,.75),[(.52,0.),(.66,.9)]),(.42,.008,.010),(.75,.85,.95)));be.put('Roughness',be.R(be.N(5,10,.75),[(.5,.10),(.66,.7)]));be.b.inputs['Coat Weight'].default_value=.6;be.bump(be.N(22,9,.7),.35,.03)
for x,y,r_,u_ in((4,-14,16,26),(-22,-34,14.5,22),(14,-42,15,21)):bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=40,radius=r_*K,location=(x*K,y*K,u_*K));o=bpy.context.object;o.scale=(1,.96,.94);o.data.materials.append(be.m);bpy.ops.object.shade_smooth()
shoot('press-winter')
