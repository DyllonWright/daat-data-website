# three struck brass tokens: a key, a saucer, two voices
import sys,os;sys.path.insert(0,os.path.dirname(__file__));from lib import *
w=EXTRA[0];M=metal('blued',(.004,.006,.014),(.030,.065,.15),(.085,.16,.30),.24,.48,.12,55,.16);H=metal('rub',(.10,.04,.008),(.90,.56,.18),(1,.78,.40),.12,.30,.06,50,.06)
T=.12
lathe([(0,-T),(.95,-T),(1,-T*.5),(1.0,T*.5),(.97,T),(.90,T*1.08),(.865,T*.8),(.85,T*.25),(.80,T*.12),(0,T*.02)],M,(0,0,0),(0,0,1),320,flute=lambda u,t:.006*math.sin(u*math.tau*3+1)+.004*math.sin(u*math.tau*11))
for i in range(64):
    a=i/64*math.tau;bpy.ops.mesh.primitive_uv_sphere_add(radius=.019,segments=12,ring_count=8,location=(.775*math.cos(a),.775*math.sin(a),T*.16));o=bpy.context.object;bpy.ops.object.shade_smooth();o.data.materials.append(M)
Z=.07
def st(p,r,c=False,m=H): return tube([(x,y,Z) for x,y in p],r,m,c)
circ=lambda x,y,rx,ry=None,a0=0,a1=math.tau,n=80:[(x+rx*math.cos(a0+(a1-a0)*i/n),y+(ry or rx)*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]
def ball(x,y,r,m=H,s=.6):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,segments=48,ring_count=24,location=(x,y,Z));o=bpy.context.object;o.scale.z=s;bpy.ops.object.shade_smooth();o.data.materials.append(m)
if w=='key':
    R=Matrix.Rotation(math.radians(38),4,'Z');q=lambda P:[tuple((R@Vector((x,y,0))).xy) for x,y in P]
    for a in(90,210,330): x,y=-.36+.135*math.cos(math.radians(a)),.135*math.sin(math.radians(a));st(q(circ(x,y,.105)),.036,True)
    st(q([(-.17,0),(.62,0)]),.048)
    for x,r in((-.15,.085),(-.08,.068),(.60,.066)): st(q([(x-.014,0),(x+.014,0)]),r)
    for x,l in((.50,.24),(.41,.17),(.32,.24)): st(q([(x,0),(x,-l)]),.036)
    st(q([(.50,-.23),(.44,-.23)]),.034)
elif w=='saucer':
    # the visitor in low relief: the key's own metal, round bar and turned collars, half sunk in the wax
    R=Matrix.Translation((0,.10,Z-.02))@Matrix.Rotation(math.radians(-12),4,'Z')@Matrix.Diagonal((1,1,.36,1))@Matrix.Rotation(math.radians(-82),4,'X')
    P=[(0,-.17),(.15,-.17),(.18,-.14),(.20,-.10),(.40,-.07),(.60,-.025),(.625,0),(.60,.03),(.45,.065),(.335,.10),(.345,.125),(.33,.15),(.30,.155)]+[(.285*math.cos(k/18*math.pi/2),.155+.275*math.sin(k/18*math.pi/2)) for k in range(18)]+[(0,.43)]
    o=lathe(P,H,(0,0,0),(0,0,1),240,smooth=40);o.matrix_world=R@o.matrix_world
    r=Matrix.Rotation(math.radians(-12),4,'Z');q=lambda L:[tuple((r@Vector((x,y,0))).xy+Vector((0,.10))) for x,y in L]
    for x in(-.44,-.22,0,.22,.44):
        p=q([(x,-.005)])[0];bpy.ops.mesh.primitive_uv_sphere_add(radius=.040,segments=32,ring_count=16,location=(*p,Z+.215*math.sqrt(max(.05,1-(x/.62)**2))-.02));o=bpy.context.object;bpy.ops.object.shade_smooth();o.data.materials.append(H)
    for x,l in((-.16,.27),(0,.33),(.16,.27)): st(q([(x*.7,-.235),(x*1.75,-.235-l)]),.027)
else:
    # two voices: bent round bar with a curled tail, the near loop laid over the far one
    def loop(cx,cy,rx,ry,tip,at,z):
        c=math.radians(at);g=.20;L=[(cx+rx*math.cos(c+g+(math.tau-2*g)*k/90),cy+ry*math.sin(c+g+(math.tau-2*g)*k/90)) for k in range(91)]
        e0,e1=Vector(L[-1]),Vector(L[0]);T_=Vector(tip);m=Vector((cx,cy))
        f=lambda p,k:(1-k)**2*p+2*k*(1-k)*(p+(T_-p)*.55+(m-p)*.10)+k*k*T_
        L=L+[tuple(f(e0,k/10)) for k in range(1,11)]+[tuple(f(e1,1-k/10)) for k in range(1,10)]
        return tube([(x,y,z) for x,y in L],.040,H,True)
    loop(.20,-.16,.35,.255,(.46,-.60),-52,Z)
    loop(-.16,.17,.40,.285,(-.50,-.32),-128,Z+.075)
    for x in(-.35,-.16,.03):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.058,segments=40,ring_count=20,location=(x,.17,Z+.03));o=bpy.context.object;o.scale.z=.7;bpy.ops.object.shade_smooth();o.data.materials.append(H)
world((.9,.8,.65),.04)
area((-3,3.2,3.0),300,1.1,(1,.80,.54));area((2.6,3.4,4.6),110,2.2,(1,.88,.70));area((3.6,-2.4,1.2),70,1.2,(.45,.68,1.))
camera((-1.1,-1.9,7.2),(0,0,0),112)
render(320,320,OUT,True,exp=.35)
