import os;exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'lib.py')).read())
gl=np.load(HERE+'/glyph.npy');n=2300;a=np.linspace(-505,505,n);X,Y=np.meshgrid(a,a,indexing='ij');r=np.hypot(X,Y);th=np.arctan2(Y,X)
z=np.zeros_like(r);gold=np.ones_like(r);en=np.zeros_like(r);pearl=np.zeros_like(r)
def ring(q,w,h):
    global z;z=np.maximum(z,0)+np.exp(-((r-q)/w)**4)*h
for q,w,h in((497,5,9),(436,4,7),(428,2,3),(300,4,7),(309,2,3),(262,3,5),(150,5,8)):ring(q,w,h)
# the degree scale, cut by hand: small errors in depth and length
rg=np.random.default_rng(5);k=np.round(th*180/math.pi).astype(int)%360;jit=rg.normal(0,1,360)[k];dt=(th*180/math.pi-np.round(th*180/math.pi))*math.pi/180*r
ln_=np.where(k%30==0,442,np.where(k%10==0,452,np.where(k%5==0,462,470)))+jit*1.1;cut=ss(1.5,.8,np.abs(dt))*(r>ln_)*(r<487);z-=cut*(3.2+jit*.4);ink=cut*1.
# a string of beads, each its own size
bi=np.round(th*72/math.pi);bd=np.hypot((th-bi*math.pi/72)*r,r-281);bs=6.6+rg.normal(0,.35,145)[(bi.astype(int))%145];z=np.maximum(z,np.sqrt(np.clip(bs**2-bd**2,0,None))*1.15)
# twelve enamel fields with a raised sign in each
sc=math.pi/6;idx=np.round(th/sc).astype(int);loc=th-idx*sc;side=np.abs(loc)*r;field=(r>317)&(r<421);e=ss(0,4,np.minimum(np.minimum(r-317,421-r),(sc/2-np.abs(loc))*r-7));en=np.where(field,e,0);z-=en*5
star=0
for i in range(12):
    t=-i*sc*-1;u=(X*math.cos(t)+Y*math.sin(t))-369;v=-X*math.sin(t)+Y*math.cos(t);q=.165
    px=u/q+256;py=-v/q+256
    ok=(px>1)&(px<510)&(py>1)&(py<510);xi=np.clip(px,0,510).astype(int);yi=np.clip(py,0,510).astype(int);fx=np.clip(px-xi,0,1);fy=np.clip(py-yi,0,1);g=gl[i]
    s=(g[yi,xi]*(1-fx)+g[yi,xi+1]*fx)*(1-fy)+(g[yi+1,xi]*(1-fx)+g[yi+1,xi+1]*fx)*fy;s=s*ok;h=ss(.10,.42,s);z+=h*8+ss(.35,1.,s)*4;pearl=np.maximum(pearl,h)
en=en*(1-pearl);rv=np.hypot(side-(sc/2)*r,r-369);riv=np.sqrt(np.clip(36-rv**2,0,None));z=np.maximum(z,riv)
# tracery: pierced work between the bands
ph=((th/sc+.5)%1-.5)*sc;hole=np.zeros_like(r)
def pierce(d,w=2.2):
    global hole,z;hole=np.maximum(hole,ss(.6,-.6,d));z+=np.exp(-((d-4)/3.)**2)*3
pierce(np.maximum(np.abs(r-206)-38+np.abs(ph*r)*.55,np.abs(ph*r)-42))
hp=((th/sc)%1-.5)*sc;pierce(np.hypot(hp*r,r-236)-11);pierce(np.hypot(hp*r,r-176)-7)
z+=1.2*np.cos(ph*r*.16)*np.exp(-((r-206)/60)**4)*(1-hole)
hub=np.sqrt(np.clip(1-(r/96)**2,0,None))*26;z=np.where(r<100,np.maximum(hub,2),z);sun=np.abs(np.sin(th*12));z+=np.where((r>100)&(r<143),sun*4*ss(143,100,r),0);en=np.where(r<92,.0,en)
z+=.35*np.sin(X*.021)*np.sin(Y*.017+1);hole=np.maximum(hole,ss(500.5,502,r))
mat=G('brass');t=mat
tar=t.O('MULTIPLY',t.R(t.N(2.4,10,.68,.4),[(.38,0.),(.64,1.)]),.75);ao=t.t.nodes.new('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.12;dk=t.R(ao.outputs['AO'],[(.25,.10),(.85,1.)])
br=t.X(tar,(.66,.58,.60),(.13,.095,.13));br=t.X(t.R(t.N(7,8,.7),[(.62,0.),(.74,.55)]),br,(.09,.12,.16))
ena=t.R(t.N(2.2,12,.7,1.2),[(.3,(.012,.006,.035)),(.52,(.05,.018,.14)),(.7,(.14,.055,.32)),(.8,(.4,.25,.6))])
prl=t.R(t.N(9,6,.6,1.),[(.3,(.78,.66,.40)),(.5,(.95,.84,.58)),(.7,(.80,.66,.50))])
c=t.X(t.A('en'),br,ena);c=t.X(t.A('pearl'),c,prl);c=t.X(t.A('ink'),c,(.008,.006,.012));c=t.X(1.,c,dk,'MULTIPLY');t.put('Base Color',c)
t.put('Metallic',t.O('SUBTRACT',1.,t.O('MAXIMUM',t.A('en'),t.A('pearl'))));t.put('Roughness',t.X(t.A('en'),t.R(t.N(6,10,.75),[(.3,.20),(.7,.48)]),.12));t.b.inputs['Coat Weight'].default_value=.0
sx=t.N(1.5,10,.8,0,(90,1,1));t.bump(t.O('ADD',t.N(20,8,.7),t.O('MULTIPLY',sx,.5)),.22,.012);t.L.new(t.O('SUBTRACT',1.,t.A('hole')),t.b.inputs['Alpha'])
grid(np.stack([X,Y,z],-1),{'ink':ink,'en':en,'pearl':pearl,'hole':hole},'wheel',t.m)
w=stage(1600,1600,.2);w[0].default_value=(.45,.40,.6,1);w[1].default_value=.16
# even light from every side, since the page turns the wheel and casts its own shadow
for i in range(6):q=i*math.pi/3;area((13*math.cos(q),13*math.sin(q),5.),(520 if i%2 else 130),(1,.88,.74) if i%2 else (.66,.5,1),2.2)
area((0,0,30),160,(1,.9,.8),4)
c=cam((0,0,60),100);c.data.type='ORTHO';c.data.ortho_scale=10.1;shoot('wheel')
