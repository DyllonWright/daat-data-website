import bpy,math,sys,os
import numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
T=256;OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'atlas.png')
class M:
    def __init__(s,n):
        s.m=bpy.data.materials.new(n);s.m.use_nodes=True;s.t=s.m.node_tree;s.t.nodes.clear();s.L=s.t.links
        a=s.t.nodes.new('ShaderNodeAttribute');a.attribute_name='dir';s.v=a.outputs['Vector']
    def off(s,o):
        n=s.t.nodes.new('ShaderNodeVectorMath');n.inputs[1].default_value=o;s.L.new(s.v,n.inputs[0]);return n.outputs[0]
    def noise(s,sc,d=8,r=.6,dist=0,o=(0,0,0),typ='FBM',stretch=None):
        v=s.off(o)
        if stretch:
            k=s.t.nodes.new('ShaderNodeVectorMath');k.operation='MULTIPLY';k.inputs[1].default_value=stretch;s.L.new(v,k.inputs[0]);v=k.outputs[0]
        n=s.t.nodes.new('ShaderNodeTexNoise');n.noise_type=typ;n.normalize=typ=='FBM'
        for k,x in(('Scale',sc),('Detail',d),('Roughness',r),('Distortion',dist)):n.inputs[k].default_value=x
        s.L.new(v,n.inputs['Vector']);return n.outputs['Fac']
    def vor(s,sc,o=(0,0,0),feat='F1',out='Distance',warp=0):
        v=s.off(o)
        if warp:
            nz=s.t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=sc*.7;nz.inputs['Detail'].default_value=5;s.L.new(v,nz.inputs['Vector'])
            k=s.t.nodes.new('ShaderNodeVectorMath');k.operation='MULTIPLY_ADD';k.inputs[1].default_value=(warp,)*3;s.L.new(nz.outputs['Color'],k.inputs[0]);s.L.new(v,k.inputs[2]);v=k.outputs[0]
        n=s.t.nodes.new('ShaderNodeTexVoronoi');n.feature=feat;n.inputs['Scale'].default_value=sc;s.L.new(v,n.inputs['Vector']);return n.outputs[out]
    def vein(s,*a,w=.03,**k):   # thin lines where a noise crosses its middle
        f=s.noise(*a,**k);x=s.math('ABSOLUTE',s.math('SUBTRACT',f,.5));return s.ramp(x,[(0,(1,1,1)),(w,(.25,)*3),(w*3,(0,0,0))])
    def math(s,op,a,b=None,c=None):
        n=s.t.nodes.new('ShaderNodeMath');n.operation=op
        for i,x in enumerate((a,b,c)):
            if x is None:continue
            if isinstance(x,(int,float)):n.inputs[i].default_value=x
            else:s.L.new(x,n.inputs[i])
        return n.outputs[0]
    def ramp(s,f,st):
        n=s.t.nodes.new('ShaderNodeValToRGB');e=n.color_ramp.elements
        while len(e)<len(st):e.new(.5)
        for x,(p,c) in zip(e,st):x.position=p;x.color=(*[y for y in c],1)
        s.L.new(f,n.inputs['Fac']);return n.outputs['Color']
    def mix(s,f,a,b,mode='MIX'):
        n=s.t.nodes.new('ShaderNodeMix');n.data_type='RGBA';n.blend_type=mode
        for i,x in((0,f),(6,a),(7,b)):
            if isinstance(x,(int,float)):n.inputs[i].default_value=x
            elif isinstance(x,tuple):n.inputs[i].default_value=(*x,1)
            else:s.L.new(x,n.inputs[i])
        return n.outputs[2]
    def done(s,c):
        e=s.t.nodes.new('ShaderNodeEmission');o=s.t.nodes.new('ShaderNodeOutputMaterial');s.L.new(c,e.inputs[0]);s.L.new(e.outputs[0],o.inputs[0]);return s.m
def hx(h):
    r=[int(h[i:i+2],16)/255 for i in(1,3,5)];return tuple(x/12.92 if x<.04045 else((x+.055)/1.055)**2.4 for x in r)
X={}
m=M('Keter');c=m.ramp(m.noise(1.6,9,.6,.6),[(.3,hx('#d5cebf')),(.5,hx('#f6f2e8')),(.75,hx('#fffdf6'))]);c=m.mix(m.vein(1.5,8,.62,1.6,o=(3,1,2),w=.02),c,hx('#85807a'));c=m.mix(m.vein(3.4,8,.6,1.,o=(7,1,2),w=.008),c,hx('#c2a66b'));X['Keter']=m.done(c)
m=M('Chokhmah');c=m.ramp(m.noise(5,12,.75,.3),[(.3,hx('#3f4652')),(.46,hx('#8f98a6')),(.6,hx('#b9c2cf')),(.75,hx('#e8edf4'))]);c=m.mix(m.ramp(m.vor(26),[(.06,(1,1,1)),(.16,(0,0,0))]),c,hx('#2b303a'));c=m.mix(m.ramp(m.noise(1.4,4,.5,1.5,o=(4,4,0)),[(.52,(0,0,0)),(.66,(.5,)*3)]),c,hx('#7fa9d8'));X['Chokhmah']=m.done(c)
m=M('Binah');c=m.ramp(m.noise(1.3,7,.55,2.2,stretch=(1,3,1)),[(.35,hx('#08070c')),(.52,hx('#15121e')),(.6,hx('#4a3f66')),(.64,hx('#14111c')),(.8,hx('#0a090f'))]);c=m.mix(m.ramp(m.vor(9,warp=.2),[(.04,(1,1,1)),(.09,(0,0,0))]),c,hx('#a79cc9'));X['Binah']=m.done(c)
m=M("Da'at");c=m.ramp(m.noise(2,8,.6,1.4),[(.3,hx('#2a1d0a')),(.5,hx('#8a6426')),(.62,hx('#e8c068')),(.8,hx('#fff0c0'))]);X["Da'at"]=m.done(c)
m=M('Chesed');c=m.ramp(m.noise(2.6,12,.68,.6),[(.3,hx('#0a1f5c')),(.48,hx('#1d46a8')),(.62,hx('#3f74cf')),(.8,hx('#7fa8e6'))]);c=m.mix(m.ramp(m.noise(1.7,9,.66,1.,o=(5,2,9)),[(.56,(0,0,0)),(.68,(.85,)*3)]),c,hx('#c9d8ee'));g=m.math('MULTIPLY',m.ramp(m.vor(17,warp=.15),[(.12,(1,1,1)),(.2,(0,0,0))]),m.ramp(m.noise(2.2,4,o=(1,8,3)),[(.48,(0,0,0)),(.56,(1,1,1))]));c=m.mix(g,c,hx('#f0c860'));X['Chesed']=m.done(c)
m=M('Gevurah');c=m.ramp(m.noise(1.7,9,.6,1.8,stretch=(1,2.2,1)),[(.28,hx('#5e0f08')),(.45,hx('#b32a16')),(.56,hx('#e0512f')),(.68,hx('#f08a5c')),(.8,hx('#c23a20'))]);c=m.mix(m.vein(2.1,8,.6,1.2,o=(2,9,4),w=.005),c,hx('#f7b590'));X['Gevurah']=m.done(c)
m=M('Tiferet');c=m.ramp(m.noise(3.2,10,.65,.4),[(.3,hx('#9c6a1c')),(.48,hx('#e0aa3a')),(.7,hx('#ffd873'))]);c=m.mix(m.ramp(m.vor(7,feat='SMOOTH_F1'),[(0,(0,0,0)),(.6,(.55,)*3)]),c,hx('#fff0b4'));c=m.mix(m.ramp(m.noise(4,12,.75,.8,o=(8,3,1)),[(.62,(0,0,0)),(.7,(.8,)*3)]),c,hx('#7a3c18'));X['Tiferet']=m.done(c)
m=M('Netzach');w=m.vor(1.5,feat='F1',warp=.5);b=m.math('FRACT',m.math('MULTIPLY',m.math('ADD',w,m.math('MULTIPLY',m.noise(5,6),.07)),8.));c=m.ramp(b,[(0,hx('#04291a')),(.18,hx('#0f6a42')),(.42,hx('#2fa067')),(.6,hx('#86d9a0')),(.74,hx('#1f8452')),(1,hx('#04291a'))]);X['Netzach']=m.done(c)
m=M('Hod');w=m.noise(1.1,3,.45,1.1,o=(2,2,2));b=m.math('FRACT',m.math('MULTIPLY',m.math('ADD',w,m.math('MULTIPLY',m.noise(9,5),.02)),9.));c=m.ramp(b,[(0,hx('#8a3408')),(.2,hx('#d8641a')),(.45,hx('#f39a3c')),(.6,hx('#ffd9a0')),(.72,hx('#e27a22')),(1,hx('#8a3408'))]);X['Hod']=m.done(c)
m=M('Yesod');c=m.ramp(m.noise(2.2,9,.62,1.2),[(.28,hx('#2a0f55')),(.45,hx('#6b3bb0')),(.6,hx('#a67ce0')),(.78,hx('#e6d6ff'))]);c=m.mix(m.ramp(m.vor(4.5,feat='DISTANCE_TO_EDGE',warp=.25),[(0,(.75,)*3),(.06,(0,0,0))]),c,hx('#d9c4ff'));X['Yesod']=m.done(c)
m=M('Malkuth');sep=m.t.nodes.new('ShaderNodeSeparateXYZ');m.L.new(m.v,sep.inputs[0]);x,y=sep.outputs[0],sep.outputs[1]
n=m.noise(4,11,.7,.7);d1=m.math('ADD',x,y);d2=m.math('SUBTRACT',x,y)
def q(a,b,c):return m.ramp(n,[(.3,hx(a)),(.52,hx(b)),(.75,hx(c))])
g1=m.ramp(m.math('GREATER_THAN',d1,0.),[(0,(0,0,0)),(1,(1,1,1))]);g2=m.ramp(m.math('GREATER_THAN',d2,0.),[(0,(0,0,0)),(1,(1,1,1))])
top=m.mix(g2,q('#a8932c','#d6c655','#f2eaa0'),q('#45491c','#7c7c3c','#a9ab64'));bot=m.mix(g2,q('#5e2410','#9a4a2a','#c97a50'),q('#060505','#161211','#3b342f'));c=m.mix(g1,bot,top)
s=m.ramp(m.math('MINIMUM',m.math('ABSOLUTE',d1),m.math('ABSOLUTE',d2)),[(.035,(1,1,1)),(.05,(0,0,0))]);c=m.mix(s,c,hx('#e6bf6a'));X['Malkuth']=m.done(c)
m=M('brass');c=m.ramp(m.noise(4,12,.7,.6),[(.3,hx('#4b3212')),(.5,hx('#b58a3e')),(.75,hx('#f0d08a'))]);X['brass']=m.done(c)
order=['Keter','Chokhmah','Binah',"Da'at",'Chesed','Gevurah','Tiferet','Netzach','Hod','Yesod','Malkuth','brass']
N=200
for i,k in enumerate(order):
    cx,cy=i%4,3-i//4;v=[];d=[];f=[]
    for a in range(N+1):
        for b in range(N+1):
            u,w=b/N*2-1,a/N*2-1;r=math.hypot(u,w);th=min(r,1.5)/.96*math.pi/2;s=math.sin(th)/r if r>1e-6 else 0
            v.append((cx+(u+1)/2,cy+(w+1)/2,0));d.append((u*s,w*s,math.cos(th)))
    for a in range(N):
        for b in range(N):j=a*(N+1)+b;f.append((j,j+1,j+N+2,j+N+1))
    me=bpy.data.meshes.new(k);me.from_pydata(v,[],f);at=me.attributes.new('dir','FLOAT_VECTOR','POINT');at.data.foreach_set('vector',np.array(d,'f').ravel());me.materials.append(X[k]);o=bpy.data.objects.new(k,me);S.collection.objects.link(o)
c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=4;o=bpy.data.objects.new('c',c);o.location=(2,2,5);S.collection.objects.link(o);S.camera=o
S.render.engine='CYCLES';S.cycles.samples=32;S.cycles.use_denoising=False;S.render.resolution_x=S.render.resolution_y=T*4;S.view_settings.view_transform='Standard'
S.render.filepath=OUT;bpy.ops.render.render(write_still=True)
