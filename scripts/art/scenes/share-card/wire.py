import numpy as np,matplotlib,sys
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection
from matplotlib.colors import LinearSegmentedColormap,to_rgba
from matplotlib import font_manager as fm
from PIL import Image
mode=sys.argv[1]            # mark | card | bare
BG='#060912'
ICE=LinearSegmentedColormap.from_list('i',['#0d1a2a','#21486b','#5a93c2','#a9dcff','#f2fbff'])
BRS=LinearSegmentedColormap.from_list('b',['#2a1a0e','#7a4f2a','#c99560','#efcf9e','#fff6e6'])
inc=np.radians(14);roll=np.radians(-16)
def T(P):
    x,y,z=P[...,0],P[...,1],P[...,2]
    y2=y*np.cos(inc)-z*np.sin(inc);z2=y*np.sin(inc)+z*np.cos(inc)
    return np.stack([x*np.cos(roll)-y2*np.sin(roll),x*np.sin(roll)+y2*np.cos(roll),z2],-1)
def rot2(x,y): return x*np.cos(roll)-y*np.sin(roll),x*np.sin(roll)+y*np.cos(roll)
L=[];W=[];C=[];Z=[]
def put(X,Y,w,c,z,m=None):
    for i in range(len(X)-1):
        if (m is None or (m[i] and m[i+1])) and w[i]>.03: L.append([(X[i],Y[i]),(X[i+1],Y[i+1])]);W.append(w[i]);C.append(c[i]);Z.append(z)
R=1.0
# the body: a tight lat-long mesh that lights only at its limb, so its face reads as a shadow
u=np.linspace(0,2*np.pi,900)
for la in np.radians(np.arange(-87,88,3)):
    P=np.stack([np.cos(la)*np.cos(u),np.full_like(u,np.sin(la)),np.cos(la)*np.sin(u)],-1);Q=T(P);f=np.clip(1-Q[:,2],0,1)**3.2
    put(Q[:,0],Q[:,1],.15+1.25*f,ICE(np.clip(.25+.75*f,0,1)),3,Q[:,2]>0)
v=np.linspace(-np.pi/2,np.pi/2,700)
for lo in np.radians(np.arange(0,360,3)):
    P=np.stack([np.cos(v)*np.cos(lo),np.sin(v),np.cos(v)*np.sin(lo)],-1);Q=T(P);f=np.clip(1-Q[:,2],0,1)**3.2
    put(Q[:,0],Q[:,1],.15+1.25*f,ICE(np.clip(.25+.75*f,0,1)),3,Q[:,2]>0)
# the disk, also a mesh: rings and spokes, beamed brighter on the side that comes toward us
r_in,r_out=1.45,3.1
th=np.linspace(0,2*np.pi,1600)
def disk_pt(r,t): return np.stack([r*np.cos(t),np.zeros_like(t),r*np.sin(t)],-1)
def beam(t): return .45+.55*np.clip(.5+.5*np.cos(t+.9),0,1)**1.5
for r in np.linspace(r_in,r_out,34):
    Q=T(disk_pt(np.full_like(th,r),th));fade=1-((r-r_in)/(r_out-r_in))**1.4;b=beam(th)*fade
    front=Q[:,2]>=0;inside=np.hypot(Q[:,0],Q[:,1])<R
    put(Q[:,0],Q[:,1],.2+1.3*b,BRS(np.clip(.2+.8*b,0,1)),4,front|~inside)
for t0 in np.radians(np.arange(0,360,4)):
    rr=np.linspace(r_in,r_out,200);t=np.full_like(rr,t0)+.18*(rr-r_in)   # spokes swept by the spin
    Q=T(disk_pt(rr,t));fade=1-((rr-r_in)/(r_out-r_in))**1.4;b=beam(t)*fade*.7
    front=Q[:,2]>=0;inside=np.hypot(Q[:,0],Q[:,1])<R
    put(Q[:,0],Q[:,1],.15+.8*b,BRS(np.clip(.2+.7*b,0,1)),4,front|~inside)
# the far side of the disk, bent over the top of the shadow by the hole's gravity
for k,r in enumerate(np.linspace(r_in,r_out,34)):
    s=np.linspace(0,np.pi,700);ri=R*(1.06+.55*(r-r_in)/(r_out-r_in))
    a=s;x=ri*np.cos(a)*1.0;y=ri*np.sin(a)*.92+.05
    x,y=rot2(x,y);fade=(1-((r-r_in)/(r_out-r_in))**1.2)*(.35+.65*np.sin(s)**.6)
    b=beam(np.pi-s+np.pi/2)*fade*1.25
    put(x,y,.15+1.0*b,BRS(np.clip(.15+.75*b,0,1)),2)
# a thin photon ring right at the edge
a=np.linspace(0,2*np.pi,1200);x,y=rot2(1.035*np.cos(a),1.035*np.sin(a));put(x,y,np.full_like(a,1.6),[to_rgba('#f2fbff')]*len(a),5)
# jets, out of both poles: a bundle of hairlines that flare and fade
rng=np.random.default_rng(2)
for sgn in (1,-1):
    for k in range(46):
        t=np.linspace(0,1,300);ang=rng.normal(0,.035);length=2.0+rng.random()*.7
        P=np.stack([np.sin(ang)*t*length+0.02*np.sin(t*20+k),sgn*(1.0+t*length),np.cos(ang)*0*t],-1)
        Q=T(P);b=(1-t)**1.6*(.4+.6*rng.random())
        put(Q[:,0],Q[:,1],.12+.9*b,ICE(np.clip(.35+.65*b,0,1)),1 if sgn<0 else 6,~((sgn<0)&(np.hypot(Q[:,0],Q[:,1])<R)))
def draw(ax):
    o=np.argsort(Z,kind='stable')
    ax.add_collection(LineCollection([L[i] for i in o],linewidths=[W[i] for i in o],colors=[C[i] for i in o],capstyle='round'))
    ax.add_patch(plt.Circle((0,0),.985,fc=BG,ec='none',zorder=0))
if mode in('mark','bare'):
    fig=plt.figure(figsize=(12,12),dpi=100,facecolor=BG if mode=='mark' else 'none');ax=fig.add_axes([0,0,1,1]);ax.set_xlim(-3.6,3.6);ax.set_ylim(-3.6,3.6)
else:
    fig=plt.figure(figsize=(24,12.6),dpi=100,facecolor=BG);ax=fig.add_axes([0,0,1,1]);ax.set_xlim(-8.4,4.4);ax.set_ylim(-3.36,3.36)
ax.axis('off');ax.set_aspect('equal');ax.set_facecolor(BG if mode!='bare' else (0,0,0,0))
# the shadow disc has to sit under the lines: draw it first
ax.add_patch(plt.Circle((0,0),.985,fc=BG,ec='none',zorder=0));o=np.argsort(Z,kind='stable')
# lines behind the shadow are already masked; draw everything above the disc
ax.add_collection(LineCollection([L[i] for i in o],linewidths=[W[i] for i in o],colors=[C[i] for i in o],capstyle='round',zorder=1))
if mode=='card':
    H=fm.FontProperties(fname='cg600.ttf');A=fm.FontProperties(fname='arc-reg.ttf')
    ax.text(-7.7,.35,'Da\u2019at',fontproperties=H,fontsize=150,color='#eef6ff',va='bottom')
    ax.text(-7.7,.25,'Data',fontproperties=H,fontsize=150,color='#d9ae74',va='top')
    ax.text(-7.62,-2.05,'THE ESOTERIC,  MADE EXOTERIC',fontproperties=A,fontsize=19,color='#7f9db5')
out='wire-%s.png'%mode
fig.savefig(out,facecolor=fig.get_facecolor(),transparent=(mode=='bare'))
if mode=='card': Image.open(out).convert('RGB').resize((1200,630),Image.LANCZOS).save('out/wire-card.jpg',quality=92)
if mode=='mark':
    im=Image.open(out).convert('RGB');im.resize((800,800),Image.LANCZOS).save('out/wire-mark.png')
