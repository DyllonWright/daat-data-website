# Blender: the Golem's niche. A porcelain-white marble alcove, gold bead, deep sill. -- mode pct samples out
import bpy, math, sys
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; MODE, PCT, SAMP, OUT = a[0], int(a[1]), int(a[2]), a[3]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
col = lambda o: (S.collection.objects.link(o), o)[1]
def mat(name, c1, c2, vein, rough, metal=0, bump=.25):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']; P = n.new('ShaderNodeNewGeometry').outputs['Position']
    def N(s, det=10, dis=0): x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = s; x.inputs['Detail'].default_value = det; x.inputs['Distortion'].default_value = dis; l.new(P, x.inputs[0]); return x.outputs['Fac']
    def R(f, p0, c0, p1, c1_): r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = p0; e[0].color = (*c0, 1); e[1].position = p1; e[1].color = (*c1_, 1); l.new(f, r.inputs[0]); return r.outputs[0]
    base = R(N(.7, 10, .8), .3, c1, .7, c2); v = N(.9, 13, 2.6); s = n.new('ShaderNodeMath'); s.operation = 'SUBTRACT'; l.new(v, s.inputs[0]); s.inputs[1].default_value = .5; ab = n.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; l.new(s.outputs[0], ab.inputs[0])
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; l.new(R(ab.outputs[0], 0, (.55, .55, .55), .03, (0, 0, 0)), mx.inputs[0]); l.new(base, mx.inputs[6]); mx.inputs[7].default_value = (*vein, 1); l.new(mx.outputs[2], b.inputs['Base Color'])
    l.new(R(N(5), .3, (rough - .08,) * 3, .8, (rough + .18,) * 3), b.inputs['Roughness']); b.inputs['Metallic'].default_value = metal
    bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = bump; bu.inputs['Distance'].default_value = .02; l.new(N(22, 8), bu.inputs['Height']); l.new(bu.outputs[0], b.inputs['Normal']); return m
marble = mat('m', (.74, .78, .86), (.88, .90, .94), (.40, .48, .64), .36); wall = mat('w', (.42, .54, .84), (.56, .67, .92), (.50, .61, .88), .6, 0, .3); gold = mat('g', (.80, .50, .16), (1, .68, .28), (.55, .28, .08), .26, 1, .5)
def mesh(vs, fs, m, smooth=True, angle=.6):
    me = bpy.data.meshes.new('x'); me.from_pydata(vs, [], fs); me.materials.append(m); o = col(bpy.data.objects.new('x', me))
    for p in me.polygons: p.use_smooth = smooth
    if smooth: o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.shade_auto_smooth(angle=angle); o.select_set(False)
    return o
W, H = 2.0, 5.0; SP = H - W     # half width, height, springing line
# the apse: a half drum under a quarter dome, fluted like a shell
vs = []; fs = []; NU, NV = 128, 90; D = 1.35
for j in range(NV + 1):
    t = j / NV
    if t < .6: z = SP * t / .6; r = 1; zz = 0
    else: ph = (t - .6) / .4 * math.pi / 2; z = SP + W * math.sin(ph); r = math.cos(ph)
    for i in range(NU + 1):
        th = math.pi * i / NU; fl = .0
        if t >= .6: fl = .13 * abs(math.sin(th * 8.0)) * min(1, (t - .6) * 8) * r
        rr = max(0, r - fl * .9); vs.append((-math.cos(th) * W * rr, math.sin(th) * D * rr, z - fl * .4))
for j in range(NV):
    for i in range(NU): q = j * (NU + 1) + i; fs.append((q, q + NU + 1, q + NU + 2, q + 1))
mesh(vs, fs, wall, True, .5)
# a string course at the springing
def path(n=96):
    p = [((-W, 0), (-1, 0)), ((-W, SP), (-1, 0))]
    for i in range(1, n): th = math.pi - math.pi * i / n; p.append(((W * math.cos(th), SP + W * math.sin(th)), (math.cos(th), math.sin(th))))
    return p + [((W, SP), (1, 0)), ((W, 0), (1, 0))]
def sweep(prof, m, n=96):
    P = path(n); vs = []; fs = []; k = len(prof)
    for (x, z), (nx, nz) in P:
        for o, d in prof: vs.append((x + nx * o, -d, z + nz * o))
    for i in range(len(P) - 1):
        for j in range(k - 1): fs.append((i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1))
    return mesh(vs, fs, m)
def cyl(cx, cy, r, a0, a1, n=8): return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
pi = math.pi
sweep([(0, -.25), (0, .05)] + [(.02, .07), (.06, .07)], marble)
sweep(cyl(.10, .07, .045, pi, 0), gold)
sweep([(.145, .07), (.16, .10), (.16, .13)] + cyl(.28, .13, .12, pi, pi / 2) + [(.30, .25), (.34, .25), (.35, .22), (.39, .22)] + [(.40, .19), (.44, .19), (.45, .12), (.45, -.2)], marble)
# sill: a thick worn slab on a lower course
def slab(x, z0, z1, y0, y1, m, bv):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, (y0 + y1) / 2, (z0 + z1) / 2)); o = bpy.context.object; o.scale = (2 * x, y1 - y0, z1 - z0); bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m); b = o.modifiers.new('b', 'BEVEL'); b.width = bv; b.segments = 5
    for p in o.data.polygons: p.use_smooth = True
    bpy.ops.object.shade_auto_smooth(angle=.5)
slab(2.62, -.22, 0, -.62, 1.4, marble, .035); slab(2.54, -.275, -.22, -.55, 1, gold, .02); slab(2.48, -.42, -.275, -.48, 1, marble, .03)
def area(loc, tgt, e, size, c):
    d = bpy.data.lights.new('a', 'AREA'); d.energy = e; d.size = size; d.color = c; o = col(bpy.data.objects.new('a', d)); o.location = loc; o.rotation_euler = (Vector(loc) - Vector(tgt)).to_track_quat('Z', 'Y').to_euler()
area((-5.5, -6, 8.5), (0, 0, 2.4), 1500, 1.2, (1, .93, .82)); area((6, -5, 2), (0, 0, 2.5), 110, 4, (.55, .70, 1)); area((0, 0.2, 3.4), (0, 1.3, 3.2), 9, .9, (1, .85, .55))
Wd = bpy.data.worlds.new('w'); S.world = Wd; Wd.use_nodes = True; bg = Wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (.70, .80, 1, 1); bg.inputs[1].default_value = .24
cd = bpy.data.cameras.new('c'); cam = col(bpy.data.objects.new('c', cd)); S.camera = cam; R = S.render
# the picture spans x -2.7..2.7 and z -.5..5.55 at the wall plane
ZW, Z0, Z1 = 5.4, -.5, 5.55; dist = 14; cam.location = (0, -dist, -.1); cd.shift_y = ((Z0 + Z1) / 2 + .1) / (Z1 - Z0); cam.rotation_euler = (pi / 2, 0, 0); cd.sensor_fit = 'VERTICAL'; cd.angle = 2 * math.atan((Z1 - Z0) / 2 / dist); R.resolution_x = 1260; R.resolution_y = int(round(1260 * (Z1 - Z0) / ZW)); R.film_transparent = True
R.engine = 'CYCLES'; S.cycles.samples = SAMP; S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'
if 'cycles' not in bpy.context.preferences.addons: bpy.ops.preferences.addon_enable(module='cycles')
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for dv in p.devices: dv.use = True
S.cycles.device = 'GPU'; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .35
R.image_settings.file_format = 'PNG'; R.image_settings.color_mode = 'RGBA'; R.resolution_percentage = PCT; R.filepath = OUT + '/niche.png'
bpy.ops.render.render(write_still=True); print('WROTE', R.filepath)
