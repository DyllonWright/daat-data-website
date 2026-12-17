# Blender: what each age wrote on (paper, vellum, marble, clay), the earth it lies in, nine cores cut through it, and a steel sheet clip.
# blender -b -P age.py -- <paper|vellum|marble|clay|soil|cores|clip> <pct> <samples> <outdir>
import bpy, math, sys, json, random
from mathutils import Vector, noise
a = sys.argv[sys.argv.index('--') + 1:]; MODE, PCT, SAMP, OUT = a[0], int(a[1]), int(a[2]), a[3]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
col = lambda o: (S.collection.objects.link(o), o)[1]
#        dark               mid                light              accent
PAL = {'paper': ((.60, .52, .40), (.80, .74, .62), (.88, .83, .73), (.42, .26, .12)),
       'vellum': ((.50, .33, .16), (.70, .53, .31), (.80, .66, .44), (.33, .17, .07)),
       'marble': ((.60, .59, .60), (.80, .79, .77), (.88, .87, .84), (.26, .28, .33)),
       'clay': ((.34, .17, .09), (.54, .31, .18), (.66, .41, .25), (.14, .06, .03)),
       'soil': ((.030, .017, .010), (.085, .048, .027), (.16, .095, .055), (.30, .21, .13))}
def mat(kind, seed=0.0):
    m = bpy.data.materials.new(kind); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; bs = n['Principled BSDF']; c = PAL[kind]
    mp = n.new('ShaderNodeMapping'); l.new(n.new('ShaderNodeTexCoord').outputs['Object'], mp.inputs[0]); mp.inputs['Location'].default_value = (seed * 3.1, seed * 1.7, seed); P = mp.outputs[0]
    def N(sc, vec=P, det=10, dis=0, r=.6):
        x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = sc; x.inputs['Detail'].default_value = det; x.inputs['Distortion'].default_value = dis; x.inputs['Roughness'].default_value = r; l.new(vec, x.inputs[0]); return x.outputs['Fac']
    def ramp(f, stops):
        r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for q, (p, k) in zip(e, stops): q.position = p; q.color = (*k, 1)
        l.new(f, r.inputs[0]); return r.outputs[0]
    def over(f, x, y):
        q = n.new('ShaderNodeMix'); q.data_type = 'RGBA'; l.new(f, q.inputs[0]); l.new(x, q.inputs[6]); q.inputs[7].default_value = (*y, 1); return q.outputs[2]
    def line(vec, sc, w, dis):
        s = n.new('ShaderNodeMath'); s.operation = 'SUBTRACT'; l.new(N(sc, vec, 12, dis, .55), s.inputs[0]); s.inputs[1].default_value = .5; q = n.new('ShaderNodeMath'); q.operation = 'ABSOLUTE'; l.new(s.outputs[0], q.inputs[0]); return q.outputs[0]
    g = lambda v: (v, v, v)
    base = ramp(N(1.1, P, 12, .5), ((.28, c[0]), (.5, c[1]), (.72, c[2])))
    if kind == 'marble': base = over(ramp(line(P, .55, 0, 1.6), ((0, g(.42)), (.012, g(.16)), (.07, g(0)))), base, c[3])
    if kind == 'paper': base = over(ramp(N(2.6, P, 6), ((.62, g(0)), (.80, g(.35)))), base, c[3])
    if kind == 'vellum':
        base = over(ramp(N(1.9, P, 8, .8), ((.52, g(0)), (.80, g(.55)))), base, c[3])
        base = over(ramp(N(46, P, 2), ((.66, g(0)), (.74, g(.35)))), base, c[3])          # the follicles of the hide
    if kind == 'clay': base = over(ramp(N(7, P, 8), ((.60, g(0)), (.78, g(.45)))), base, c[0])
    if kind == 'soil': base = over(ramp(N(26, P, 4), ((.66, g(0)), (.72, g(.8)))), base, c[3])
    l.new(base, bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = {'paper': .92, 'vellum': .55, 'marble': .38, 'clay': .88, 'soil': .97}[kind]
    if kind in ('vellum', 'marble'): bs.inputs['Subsurface Weight'].default_value = .15; bs.inputs['Subsurface Radius'].default_value = (.06, .04, .02)
    if kind == 'paper':      # laid lines, the mark of the wire mould
        st = n.new('ShaderNodeMapping'); l.new(P, st.inputs[0]); st.inputs['Scale'].default_value = (.6, 1, 46); h = N(1.0, st.outputs[0], 2)
    else: h = N({'vellum': 9, 'marble': 30, 'clay': 24, 'soil': 18}[kind], P, 10)
    b1 = n.new('ShaderNodeBump'); b1.inputs['Strength'].default_value = {'paper': .22, 'vellum': .3, 'marble': .22, 'clay': .5, 'soil': .9}[kind]; b1.inputs['Distance'].default_value = .02; l.new(h, b1.inputs['Height'])
    b2 = n.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = .4; b2.inputs['Distance'].default_value = .006; l.new(N(90, P, 5), b2.inputs['Height']); l.new(b1.outputs[0], b2.inputs['Normal']); l.new(b2.outputs[0], bs.inputs['Normal'])
    return m
cd = bpy.data.cameras.new('c'); cam = col(bpy.data.objects.new('c', cd)); S.camera = cam; cd.type = 'ORTHO'; R = S.render
def sun(dx, dy, dz, e, c, ang):
    d = bpy.data.lights.new('s', 'SUN'); d.energy = e; d.color = c; d.angle = math.radians(ang); o = col(bpy.data.objects.new('s', d)); o.rotation_euler = Vector((dx, dy, dz)).to_track_quat('Z', 'Y').to_euler()
def area(loc, tgt, e, size, c):
    d = bpy.data.lights.new('a', 'AREA'); d.energy = e; d.size = size; d.color = c; o = col(bpy.data.objects.new('a', d)); o.location = loc; o.rotation_euler = (Vector(loc) - Vector(tgt)).to_track_quat('Z', 'Y').to_euler()
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; bg = W.node_tree.nodes['Background']; bg.inputs[0].default_value = (.35, .42, .6, 1)
FR = lambda p, s=1.0, o=6: noise.fractal(p * s, 1, 2, o)
def sheet(kind, WD, HT, off, y0=0.0, rot=0.0, T=.12):
    NX, NZ = 1100, 330; vs = []; fs = []
    ragged = {'paper': .035, 'vellum': .075, 'marble': .06, 'clay': .05}[kind]; roll = {'paper': .012, 'vellum': .03, 'marble': .05, 'clay': .16}[kind]
    for j in range(NZ + 1):
        for i in range(NX + 1):
            u = i / NX * 2 - 1; v = j / NZ * 2 - 1
            # crowd the grid toward the border, where the break happens
            u = math.copysign(1 - (1 - abs(u)) ** 1.25, u); v = math.copysign(1 - (1 - abs(v)) ** 1.25, v)
            ang = Vector((u * 5 + off, v * 2 + off, 1.7))
            ex = ragged * (FR(ang, 1.0, 7) + .6 * FR(ang, .35, 2)); x = u * (WD / 2 - ragged * 1.6) + ex * abs(u) ** 8 * (1 if u > 0 else -1); z = v * (HT / 2 - ragged * 1.6) + ragged * (FR(ang + Vector((9, 4, 2)), 1.0, 7) + .6 * FR(ang, .4, 2)) * abs(v) ** 5 * (1 if v > 0 else -1)
            e = min((1 - abs(u)) * WD / 2, (1 - abs(v)) * HT / 2); p = Vector((x + off, off, z))
            d = 0.0
            if kind == 'paper': d = .022 * FR(p, .55, 3)
            elif kind == 'vellum': d = .055 * FR(p, .5, 3) + .012 * FR(p, 2.4, 4) + .10 * max(0, 1 - e / .35) ** 2 * (FR(p, .9, 2) + .25)
            elif kind == 'marble': d = .008 * FR(p, 3, 5) - .12 * max(0, FR(p, 1.6, 5) - .12) * max(0, 1 - e / .26) - (.010 * abs(math.sin((x * .6 + z) * 38 + FR(p, 2) * 2)) if e < .17 else 0)      # drafted margin, tooled; the middle rubbed smooth
            elif kind == 'clay':
                d = .035 * FR(p, .8, 4) + .010 * FR(p, 4, 4); cr = abs(FR(p, 1.1, 5)); d -= .045 * max(0, 1 - cr / .018) * min(1, max(0, .30 - e) * 5)
            k = min(1, e / roll); d -= T * (1 - math.sqrt(max(0, 1 - (1 - k) ** 2)))
            vs.append((x, -d, z))
    w = NX + 1
    for j in range(NZ):
        for i in range(NX): fs.append((j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i))
    me = bpy.data.meshes.new(kind); me.from_pydata(vs, [], fs); me.materials.append(mat(kind, off)); o = col(bpy.data.objects.new(kind, me)); o.location = (0, y0, 0); o.rotation_euler = (0, rot, 0)
    for p in me.polygons: p.use_smooth = True
def kinds(wd):
    out = []
    for x in wd['layers']:
        s = x['lang']; out.append('paper' if s == 'Modern English' else 'marble' if s in ('Latin', 'Ancient Greek') else 'clay' if s in ('Old English', 'Proto-Germanic', 'Proto-Indo-European', 'Origin') else 'vellum')
    return out
FRONT = lambda: (setattr(cam, 'location', (0, -10, 0)), setattr(cam, 'rotation_euler', (math.pi / 2, 0, 0)))
if MODE in ('paper', 'vellum', 'marble', 'clay'):
    FRONT(); off = {'paper': 3, 'vellum': 17, 'marble': 41, 'clay': 63}[MODE]
    sheet(MODE, 7.72, 2.14, off)
    if MODE == 'paper': sheet('paper', 7.72, 2.16, off + 5, .10, .006, .04); sheet('paper', 7.76, 2.12, off + 9, .16, -.005, .04)
    if MODE == 'vellum': sheet('vellum', 7.74, 2.10, off + 5, .16, .006, .05)
    area((-5.2, -3.2, 3.4), (-.6, 0, 0), 520, 1.4, (1, .88, .70)); sun(.9, -.4, -.2, .35, (.5, .66, 1), 12); bg.inputs[1].default_value = .42; bg.inputs[0].default_value = (.46, .48, .54, 1)
    cd.ortho_scale = 8; R.resolution_x = 2048; R.resolution_y = 614; R.film_transparent = True
elif MODE == 'soil':
    FRONT(); NX, NZ = 1400, 700; WD, HT = 8.4, 4.2; vs = []; fs = []; w = NX + 1
    for j in range(NZ + 1):
        for i in range(NX + 1):
            x = (i / NX - .5) * WD; z = (j / NZ - .5) * HT; p = Vector((x, 5, z)); q = p + Vector((.3 * noise.noise(p * 2), 0, .3 * noise.noise(p * 2.3 + Vector((4, 4, 4)))))
            dd, pt = noise.voronoi(q * 1.7); st = noise.cell(pt[0] * 9.1); d = .10 * FR(p, 1.2, 7) + .045 * FR(p, 6, 5)
            if st > .52: d = max(d, .20 * math.sqrt(max(0, 1 - (dd[0] / (.30 + .18 * st)) ** 2)) - .03 + .012 * FR(p, 5, 4))      # a stone
            vs.append((x, -d, z))
    for j in range(NZ):
        for i in range(NX): fs.append((j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i))
    me = bpy.data.meshes.new('soil'); me.from_pydata(vs, [], fs); me.materials.append(mat('soil', 1.3)); col(bpy.data.objects.new('soil', me))
    for p in me.polygons: p.use_smooth = True
    sun(-.75, -.42, .62, 7.0, (1, .82, .60), 4); sun(.9, -.35, -.1, .5, (.5, .68, 1), 8); bg.inputs[1].default_value = .22
    cd.ortho_scale = 8; R.resolution_x = 2048; R.resolution_y = 1024
elif MODE == 'clip':
    FRONT(); st = bpy.data.materials.new('s'); st.use_nodes = True; n = st.node_tree.nodes; l = st.node_tree.links; q = n['Principled BSDF']; q.inputs['Base Color'].default_value = (.56, .60, .66, 1); q.inputs['Metallic'].default_value = 1
    x = n.new('ShaderNodeTexNoise'); mp = n.new('ShaderNodeMapping'); l.new(n.new('ShaderNodeTexCoord').outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = (2, 60, 60); l.new(mp.outputs[0], x.inputs[0]); x.inputs['Scale'].default_value = 3; mr = n.new('ShaderNodeMapRange'); l.new(x.outputs[0], mr.inputs[0]); mr.inputs[3].default_value = .22; mr.inputs[4].default_value = .42; l.new(mr.outputs[0], q.inputs['Roughness'])
    ge = n.new('ShaderNodeTexNoise'); l.new(n.new('ShaderNodeTexCoord').outputs['Object'], ge.inputs[0]); ge.inputs['Scale'].default_value = .55; ge.inputs['Detail'].default_value = 1; bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 1; bu.inputs['Distance'].default_value = .9; l.new(ge.outputs[0], bu.inputs['Height']); l.new(bu.outputs[0], q.inputs['Normal'])
    wn, wl = W.node_tree.nodes, W.node_tree.links; sp = wn.new('ShaderNodeSeparateXYZ'); wl.new(wn.new('ShaderNodeTexCoord').outputs['Generated'], sp.inputs[0]); wr = wn.new('ShaderNodeValToRGB'); wl.new(sp.outputs['Z'], wr.inputs[0]); e = wr.color_ramp.elements; e[0].position = 0; e[0].color = (.03, .04, .055, 1); e[1].position = .42; e[1].color = (1.5, 1.5, 1.48, 1); k = e.new(.12); k.color = (.22, .25, .30, 1); wl.new(wr.outputs[0], bg.inputs[0])
    def prism(pts, y0, y1, bv):
        k = len(pts); me = bpy.data.meshes.new('p'); me.from_pydata([(x, y0, z) for x, z in pts] + [(x, y1, z) for x, z in pts], [], [tuple(range(k)), tuple(reversed(range(k, 2 * k)))] + [(i, i + k, (i + 1) % k + k, (i + 1) % k) for i in range(k)]); me.materials.append(st); o = col(bpy.data.objects.new('p', me)); b = o.modifiers.new('b', 'BEVEL'); b.width = bv; b.segments = 4
        bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(); bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.shade_auto_smooth(angle=.5); o.select_set(False); return o
    body = [(-1.75, -.42), (1.75, -.42), (1.72, -.20), (1.05, .16), (.78, .42), (-.78, .42), (-1.05, .16), (-1.72, -.20)]
    prism(body, -.16, -.02, .05); prism([(-1.80, -.56), (1.80, -.56), (1.80, -.36), (-1.80, -.36)], -.30, -.02, .09)      # the plate and its rolled jaw
    def cyl(loc, r, d, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cylinder_add(vertices=72, radius=r, depth=d, location=loc, rotation=rot); o = bpy.context.object; o.data.materials.append(st); b = o.modifiers.new('b', 'BEVEL'); b.width = min(.02, r * .4); b.segments = 3; bpy.ops.object.shade_auto_smooth(angle=.5)
    cyl((0, -.16, .46), .13, 1.5, (0, math.pi / 2, 0)); [cyl((x, -.18, -.02), .085, .09, (math.pi / 2, 0, 0)) for x in (-.62, .62)]
    bpy.ops.mesh.primitive_torus_add(location=(0, -.10, .74), rotation=(math.pi / 2, 0, 0), major_radius=.24, minor_radius=.045, major_segments=96, minor_segments=24); o = bpy.context.object; o.data.materials.append(st); bpy.ops.object.shade_smooth()
    area((-4, -5, 5), (0, 0, 0), 420, 2.6, (1, .96, .90)); area((4, -3, -1), (0, 0, 0), 60, 3, (.6, .75, 1)); bg.inputs[1].default_value = 1
    cd.ortho_scale = 4.0; cam.location = (0, -10, .22); R.resolution_x = 1000; R.resolution_y = 460; R.film_transparent = True
else:
    words = json.load(open('./data/nn.json', encoding='utf8'))['words']
    CW, CH = 1.0, 2.6; K = len(words); U = .235
    brass = bpy.data.materials.new('b'); brass.use_nodes = True; q = brass.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (.72, .46, .17, 1); q.inputs['Metallic'].default_value = 1; q.inputs['Roughness'].default_value = .3
    def drum(cx, top, h, r0, kind, sd, amp):
        seg = 140; rows = 26; vs = []; fs = []
        for j in range(rows + 1):
            for s in range(seg):
                th = s / seg * 2 * math.pi; f = j / rows; edge = min(f, 1 - f); p = Vector((math.cos(th) * 2, math.sin(th) * 2, (top - f * h) * 5 + sd))
                r = r0 + amp * FR(p, 2, 5) - .035 * max(0, 1 - edge / .12) ** 2 * (.3 + .9 * abs(noise.noise(p * 1.7)))
                if kind == 'paper': r -= .006 * abs(math.sin(f * 60 + noise.noise(p) * 2))          # leaves, seen edge on
                vs.append((math.cos(th) * r, math.sin(th) * r, top - f * h + .012 * noise.noise(Vector((math.cos(th) * 2, math.sin(th) * 2, sd + round(f)))) * (1 - 2 * edge)))
        for j in range(rows):
            for s in range(seg): s2 = (s + 1) % seg; fs.append((j * seg + s, (j + 1) * seg + s, (j + 1) * seg + s2, j * seg + s2))
        fs.append(tuple(range(seg))); fs.append(tuple(rows * seg + s for s in reversed(range(seg))))
        me = bpy.data.meshes.new('k'); me.from_pydata(vs, [], fs); me.materials.append(mat(kind, sd * .37)); o = col(bpy.data.objects.new('k', me)); o.location = (cx, 0, 0)
        for p in me.polygons: p.use_smooth = len(p.vertices) == 4
    for i, wd in enumerate(words):
        ks = kinds(wd); n_ = len(ks); cx = (i - (K - 1) / 2) * CW; z0 = -CH / 2 + .20; H = n_ * U
        for t, kind in enumerate(ks):
            top = z0 + H - t * U; drum(cx, top, U - .04, .245, kind, i * 9.3 + t * 2.1, .007)
            drum(cx, top - U + .045, .05, .228, 'soil', i * 5.3 + t * 3.7, .02)                     # earth packed between two ages
        bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=.30, depth=.075, location=(cx, 0, z0 - .05)); o = bpy.context.object; o.data.materials.append(brass); b = o.modifiers.new('b', 'BEVEL'); b.width = .014; b.segments = 3
        for p in o.data.polygons: p.use_smooth = len(p.vertices) == 4
    sun(-.8, -.42, .55, 5.2, (1, .84, .64), 6); sun(.95, .1, .2, 1.8, (.5, .68, 1), 8); bg.inputs[1].default_value = .2
    cam.location = (0, -10 * math.cos(.2), 10 * math.sin(.2)); cam.rotation_euler = (math.pi / 2 - .2, 0, 0); cd.ortho_scale = CW * K; R.resolution_x = 224 * K; R.resolution_y = int(224 * CH); R.film_transparent = True
R.engine = 'CYCLES'; S.cycles.samples = SAMP; S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'
if 'cycles' not in bpy.context.preferences.addons: bpy.ops.preferences.addon_enable(module='cycles')
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for dv in p.devices: dv.use = True
S.cycles.device = 'GPU'; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
R.image_settings.file_format = 'PNG'; R.image_settings.color_mode = 'RGBA'; R.resolution_percentage = PCT; R.filepath = OUT + '/age_' + MODE + '.png'
bpy.ops.render.render(write_still=True); print('WROTE', R.filepath)
