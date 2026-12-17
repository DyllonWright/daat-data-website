# a small bronze-framed screen, frontal, lit by its own picture
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import bmesh
SW,SH=6.4,2.92                      # picture, 100 px to the unit
W,H=7.1,3.62                        # view
setup(int(W*(200 if FINAL else 90)),int(H*(200 if FINAL else 90)),220 if FINAL else 40)
world(k=.35);cam((0,0,14),ortho=W)
area((4.5,4.2,4.5),1500,1.6,(1,.82,.58));area((-6,-1,3),60,3,(.5,.66,1));area((0,5,1.6),90,6,(1,.9,.75),shape=.4)
def rr(w,h,r,k=14):
    p=[]
    for cx,cy,a in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        p+=[(cx+r*math.cos(math.radians(a+90*i/k)),cy+r*math.sin(math.radians(a+90*i/k))) for i in range(k+1)]
    return p
def frame(name,prof,mat,r0):
    vs=[];fs=[];n=0
    for g,z in prof:
        q=rr(SW+2*g,SH+2*g,max(.02,r0+g));n=len(q);vs+=[(x,y,z) for x,y in q]
    for a in range(len(prof)-1):
        for i in range(n):j=(i+1)%n;fs.append((a*n+i,a*n+j,(a+1)*n+j,(a+1)*n+i))
    me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.materials.append(mat);o=bpy.data.objects.new(name,me);S.collection.objects.link(o)
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
    for p in me.polygons:p.use_smooth=True
    bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35));o.select_set(False)
def line(n):
    x=n.add('ShaderNodeSeparateXYZ');n.put(n.obj,x.inputs[0]);X,Y,Z=x.outputs
    dx=n.math('SUBTRACT',n.math('ABSOLUTE',X),SW/2);dy=n.math('SUBTRACT',n.math('ABSOLUTE',Y),SH/2);d=n.math('MAXIMUM',dx,dy);return n.band(d,.262,.272,.002)
frame('bezel',[(.09,.01),(.09,.05),(.105,.075),(.13,.085),(.15,.075),(.16,.055),(.172,.055),(.19,.10),(.22,.125),(.255,.125),(.285,.10),(.3,.05),(.3,-.2)],brass('b',None,rough=.24,sc=1.3,dist=.01),.10)
k=N('black');k.b.inputs['Base Color'].default_value=(.006,.006,.008,1);k.b.inputs['Roughness'].default_value=.16;k.b.inputs['Coat Weight'].default_value=1
frame('glass',[(0,0),(.15,.0)],k.m,.06)
e=N('pic');im=e.add('ShaderNodeTexImage');im.image=bpy.data.images.load('./assets/techne-eleven-days.png');im.extension='EXTEND'
uv=e.add('ShaderNodeMapping');uv.inputs['Scale'].default_value=(1/SW,1/SH,1);uv.inputs['Location'].default_value=(.5,.5,0);e.put(e.obj,uv.inputs[0]);e.put(uv.outputs[0],im.inputs[0])
e.put(im.outputs[0],e.b.inputs['Emission Color']);e.b.inputs['Emission Strength'].default_value=2.2;e.b.inputs['Base Color'].default_value=(0,0,0,1)
me=bpy.data.meshes.new('p');me.from_pydata([(-SW/2,-SH/2,0),(SW/2,-SH/2,0),(SW/2,SH/2,0),(-SW/2,SH/2,0)],[],[(0,1,2,3)]);me.materials.append(e.m);S.collection.objects.link(bpy.data.objects.new('p',me))
render('screen')
