# Blender: three rock faces for the dig's strata, and nine drill cores whose bands match data/nn.json.
# blender -b -P rock.py -- <slate|clay|ore|cores> <pct> <samples> <outdir>
import bpy, math, sys, json, random
from mathutils import Vector, noise, Matrix
a = sys.argv[sys.argv.index('--') + 1:]; MODE, PCT, SAMP, OUT = a[0], int(a[1]), int(a[2]), a[3]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
col = lambda o: (S.collection.objects.link(o), o)[1]
PAL = {'slate': ((.030, .038, .056), (.085, .10, .135), (.22, .25, .30)), 'clay': ((.085, .036, .030), (.20, .088, .062), (.38, .22, .16)), 'ore': ((.030, .022, .020), (.10, .064, .042), (.85, .50, .13))}
def mat(kind, seed=0.0, coord='Object', t=None):
    m = bpy.data.materials.new(kind); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; bs = n['Principled BSDF']
    c = PAL[kind]; tc = n.new('ShaderNodeTexCoord').outputs[coord]
    mp = n.new('ShaderNodeMapping'); l.new(tc, mp.inputs[0]); mp.inputs['Location'].default_value = (seed * 3.1, seed * 1.7, seed); P = mp.outputs[0]
    lay = n.new('ShaderNodeMapping'); l.new(P, lay.inputs[0]); lay.inputs['Scale'].default_value = (.5, .5, 7 if kind == 'slate' else 3)
    def N(sc, vec, det=10, dis=0, r=.62):
        x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = sc; x.inputs['Detail'].default_value = det; x.inputs['Distortion'].default_value = dis; x.inputs['Roughness'].default_value = r; l.new(vec, x.inputs[0]); return x.outputs['Fac']
    def ramp(f, stops):
        r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for q, (p, k) in zip(e, stops): q.position = p; q.color = (*k, 1)
        l.new(f, r.inputs[0]); return r.outputs[0]
    base = ramp(N(1.6, lay.outputs[0], 12, .8), ((.3, c[0]), (.55, c[1]), (.78, tuple(v * 1.5 for v in c[1]))))
    v = N(1.5, P, 12, 2.4, .55); s = n.new('ShaderNodeMath'); s.operation = 'SUBTRACT'; l.new(v, s.inputs[0]); s.inputs[1].default_value = .5
    ab = n.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; l.new(s.outputs[0], ab.inputs[0])
    w = .035 if kind == 'ore' else .010
    vein = ramp(ab.outputs[0], ((0, (1, 1, 1)), (w * .45, (1, 1, 1)), (w, (0, 0, 0))))
    if kind == 'ore':       # gold runs only where a slower noise lets it
        gate = ramp(N(1.1, P, 4), ((.44, (0, 0, 0)), (.56, (1, 1, 1)))); mu = n.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; l.new(vein, mu.inputs[0]); l.new(gate, mu.inputs[1]); vein = mu.outputs[0]
        l.new(vein, bs.inputs['Metallic'])
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; l.new(vein, mx.inputs[0]); l.new(base, mx.inputs[6]); mx.inputs[7].default_value = (*c[2], 1); l.new(mx.outputs[2], bs.inputs['Base Color'])
    ro = n.new('ShaderNodeMapRange'); l.new(N(6, P), ro.inputs[0]); ro.inputs[3].default_value = .38; ro.inputs[4].default_value = .85; l.new(ro.outputs[0], bs.inputs['Roughness'])
    b1 = n.new('ShaderNodeBump'); b1.inputs['Strength'].default_value = .6; b1.inputs['Distance'].default_value = .02; l.new(N(14, lay.outputs[0], 10), b1.inputs['Height'])
    b2 = n.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = .5; b2.inputs['Distance'].default_value = .008; l.new(N(70, P, 6), b2.inputs['Height']); l.new(b1.outputs[0], b2.inputs['Normal']); l.new(b2.outputs[0], bs.inputs['Normal'])
    return m
cd = bpy.data.cameras.new('c'); cam = col(bpy.data.objects.new('c', cd)); S.camera = cam; cd.type = 'ORTHO'
R = S.render
def sun(dx, dy, dz, e, c, ang):
    d = bpy.data.lights.new('s', 'SUN'); d.energy = e; d.color = c; d.angle = math.radians(ang); o = col(bpy.data.objects.new('s', d)); o.rotation_euler = Vector((dx, dy, dz)).to_track_quat('Z', 'Y').to_euler()
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; bg = W.node_tree.nodes['Background']; bg.inputs[0].default_value = (.25, .33, .5, 1)
if MODE != 'cores':
    NX, NZ = 1000, 300; WD, HT = 8.0, 2.4; off = {'slate': 0, 'clay': 31, 'ore': 67}[MODE]
    vs = []; fs = []
    for j in range(NZ + 1):
        for i in range(NX + 1):
            x = (i / NX - .5) * WD; z = (j / NZ - .5) * HT; p = Vector((x + off, off, z))
            if MODE == 'slate':     # cleaved sheets: the surface steps back in broken ledges
                q = z * 5 + noise.fractal(Vector((x * .5 + off, z * .8, 3)), 1, 2, 5) * 1.6; st = q - math.floor(q); d = .10 * (st ** 3) + .13 * noise.noise(Vector((math.floor(q) * 7.3, x * .9, off))) + .05 * noise.fractal(p * 2.2, 1, 2, 6)
            elif MODE == 'clay':    # packed river stones in hard earth
                dd, _ = noise.voronoi(p * 2.1 + Vector((.35 * noise.noise(p * 2), 0, .35 * noise.noise(p * 2.3)))); d = .17 * (1 - min(1, dd[0] * 1.5)) * (noise.noise(p * .9) * .9 + .7) + .07 * noise.fractal(p * 3, 1, 2, 6)
            else:                   # fractured faces
                dd, pts = noise.voronoi(p * 1.25); h = noise.cell(pts[0] * 5); g = pts[0] * 3; d = .07 * h + .10 * ((p - pts[0]).x * math.sin(g.x) + (p - pts[0]).z * math.cos(g.z)) + .05 * noise.fractal(p * 3, 1, 2, 7)
            vs.append((x, -d, z))
    w = NX + 1
    for j in range(NZ):
        for i in range(NX): fs.append((j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i))
    me = bpy.data.meshes.new('r'); me.from_pydata(vs, [], fs); me.materials.append(mat(MODE, 1.3)); col(bpy.data.objects.new('r', me))
    for p in me.polygons: p.use_smooth = True
    sun(-.75, -.42, .62, 7.5, (1, .80, .56), 3); sun(.9, -.35, -.1, .5, (.5, .68, 1), 8); bg.inputs[1].default_value = .16
    cam.location = (0, -10, 0); cam.rotation_euler = (math.pi / 2, 0, 0); cd.ortho_scale = 7.6; R.resolution_x = 2048; R.resolution_y = 560
else:
    words = json.load(open('./data/nn.json', encoding='utf8'))['words']
    random.seed(5); CW, CH = 1.0, 2.6; K = len(words); U = .235
    brass = bpy.data.materials.new('b'); brass.use_nodes = True; q = brass.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (.72, .46, .17, 1); q.inputs['Metallic'].default_value = 1; q.inputs['Roughness'].default_value = .3
    for i, wd in enumerate(words):
        n_ = len(wd['layers']); cx = (i - (K - 1) / 2) * CW; H = n_ * U; z0 = -CH / 2 + .20
        for t in range(n_):
            d = t / max(1, n_ - 1); kind = 'slate' if d < .34 else ('clay' if d < .8 else 'ore'); seg = 120; rows = 26; r0 = .24
            top = z0 + H - t * U; vs = []; fs = []
            for j in range(rows + 1):
                for s in range(seg):
                    th = s / seg * 2 * math.pi; f = j / rows; edge = min(f, 1 - f)
                    p = Vector((math.cos(th) * 2, math.sin(th) * 2, (top - f * U) * 5 + i * 9)); e2 = .03 * noise.noise(Vector((math.cos(th) * 2.5, math.sin(th) * 2.5, (t + round(f)) * 4.1 + i * 3)))
                    r = r0 + .006 * noise.fractal(p * 2, 1, 2, 5) - .05 * max(0, 1 - edge / .10) ** 2 * (.4 + .8 * abs(noise.noise(p * 1.7))) - .003 * abs(math.sin(f * 40))
                    vs.append((math.cos(th) * r, math.sin(th) * r, top - f * U + e2 * (1 - 2 * edge) * .9))
            for j in range(rows):
                for s in range(seg): s2 = (s + 1) % seg; fs.append((j * seg + s, (j + 1) * seg + s, (j + 1) * seg + s2, j * seg + s2))
            fs.append(tuple(range(seg))); fs.append(tuple(rows * seg + s for s in reversed(range(seg))))
            me = bpy.data.meshes.new('k'); me.from_pydata(vs, [], fs); me.materials.append(mat(kind, i * 2.3 + t * 5.1)); o = col(bpy.data.objects.new('k', me)); o.location = (cx, 0, 0)
            for p in me.polygons: p.use_smooth = len(p.vertices) == 4
        bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=.30, depth=.075, location=(cx, 0, z0 - .05)); o = bpy.context.object; o.data.materials.append(brass); b = o.modifiers.new('b', 'BEVEL'); b.width = .014; b.segments = 3
        for p in o.data.polygons: p.use_smooth = len(p.vertices) == 4
    sun(-.8, -.42, .55, 8.5, (1, .80, .56), 6); sun(.95, .1, .2, 2.4, (.5, .68, 1), 8); bg.inputs[1].default_value = .22
    cam.location = (0, -10 * math.cos(.2), 10 * math.sin(.2)); cam.rotation_euler = (math.pi / 2 - .2, 0, 0); cd.ortho_scale = CW * K; R.resolution_x = 224 * K; R.resolution_y = int(224 * CH); R.film_transparent = True
R.engine = 'CYCLES'; S.cycles.samples = SAMP; S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'
bpy.ops.preferences.addon_enable(module='cycles') if 'cycles' not in bpy.context.preferences.addons else None
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for dv in p.devices: dv.use = True
S.cycles.device = 'GPU'; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
R.image_settings.file_format = 'PNG'; R.image_settings.color_mode = 'RGBA'; R.resolution_percentage = PCT; R.filepath = OUT + '/' + MODE + '.png'
bpy.ops.render.render(write_still=True); print('WROTE', R.filepath)
