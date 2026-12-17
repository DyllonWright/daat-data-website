# Blender: the Non-Nominalism pyramid. Orthographic elevations of one lit scene, for use as textures.
# blender -b -P pyr.py -- <mode> <scale%> <samples> <outdir>    mode: persp | front | left | right | top | data | cap
import bpy, math, random, sys
from mathutils import Vector, Matrix
a = sys.argv[sys.argv.index('--') + 1:]
MODE, PCT, SAMP, OUT = a[0], int(a[1]), int(a[2]), a[3]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
random.seed(7)
B = 0.09                                   # batter: how far a face leans in per unit of height
# z0, height, half width at the foot
T = {4: (0.0, 1.42, 3.62), 3: (1.42, 1.12, 2.78), 2: (2.54, 1.30, 2.06), 1: (3.84, 1.18, 1.28)}
CAP = (5.34, 1.0, 0.66)

def col(o): S.collection.objects.link(o); return o
def mesh(name, vs, fs):
    m = bpy.data.meshes.new(name); m.from_pydata(vs, [], fs); m.update(); return m

# ── materials ──────────────────────────────────────────────────────────────
def stone(name, c1, c2, vein, rough=0.62, chisel=1.0, veinw=0.5, brick=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    bs = n['Principled BSDF']; tc = n.new('ShaderNodeNewGeometry').outputs['Position']
    def noise(sc, det=8, dis=0.0, r=0.6):
        x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = sc; x.inputs['Detail'].default_value = det
        x.inputs['Distortion'].default_value = dis; x.inputs['Roughness'].default_value = r; l.new(tc, x.inputs['Vector']); return x.outputs['Fac']
    def ramp(f, p0, p1, a=(0, 0, 0, 1), b=(1, 1, 1, 1)):
        r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = p0; r.color_ramp.elements[1].position = p1
        r.color_ramp.elements[0].color = a; r.color_ramp.elements[1].color = b; l.new(f, r.inputs[0]); return r.outputs[0]
    def mix(f, a, b, t='MIX'):
        x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = t
        for s, v in ((x.inputs[0], f), (x.inputs[6], a), (x.inputs[7], b)):
            if isinstance(v, (int, float)): s.default_value = v
            elif isinstance(v, tuple): s.default_value = v
            else: l.new(v, s)
        return x.outputs[2]
    base = mix(ramp(noise(1.3, 10, 0.6), 0.32, 0.7), c1, c2)
    base = mix(ramp(noise(16, 6), 0.4, 0.75), base, tuple(v * 0.72 for v in c1[:3]) + (1,))
    # veins: a thin band where a warped noise crosses its middle
    v = noise(2.1, 12, 2.2, 0.55)
    s = n.new('ShaderNodeMath'); s.operation = 'SUBTRACT'; l.new(v, s.inputs[0]); s.inputs[1].default_value = 0.5
    ab = n.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; l.new(s.outputs[0], ab.inputs[0])
    vm = ramp(ab.outputs[0], 0.0, 0.022, (veinw,) * 3 + (1,), (0, 0, 0, 1))
    base = mix(vm, base, vein)
    jt = None
    if brick:      # ashlar: courses of cut blocks, each a shade apart, with open joints
        sx = n.new('ShaderNodeSeparateXYZ'); l.new(tc, sx.inputs[0]); ad = n.new('ShaderNodeMath'); ad.operation = 'ADD'; l.new(sx.outputs[0], ad.inputs[0]); l.new(sx.outputs[1], ad.inputs[1])
        cx = n.new('ShaderNodeCombineXYZ'); l.new(ad.outputs[0], cx.inputs[0]); l.new(sx.outputs[2], cx.inputs[1])
        br = n.new('ShaderNodeTexBrick'); l.new(cx.outputs[0], br.inputs['Vector']); br.inputs['Scale'].default_value = 1; br.inputs['Brick Width'].default_value = brick[0]; br.inputs['Row Height'].default_value = brick[1]; br.inputs['Mortar Size'].default_value = .0045; br.inputs['Mortar Smooth'].default_value = .4
        br.inputs['Color1'].default_value = (.72, .70, .68, 1); br.inputs['Color2'].default_value = (1.12, 1.1, 1.06, 1); br.inputs['Mortar'].default_value = (.3, .26, .22, 1)
        base = mix(1.0, base, br.outputs['Color'], 'MULTIPLY'); jt = br.outputs['Fac']
    # grime settles in the cuts, hands polish the high places
    ao = n.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.16; ao.samples = 8
    base = mix(ramp(ao.outputs['AO'], 0.25, 0.85), tuple(v * 0.3 for v in c1[:3]) + (1,), base)
    geo = n.new('ShaderNodeNewGeometry')
    base = mix(ramp(geo.outputs['Pointiness'], 0.52, 0.6, (0, 0, 0, 1), (0.5, 0.5, 0.5, 1)), base, tuple(min(1, v * 1.5 + 0.05) for v in c2[:3]) + (1,))
    l.new(base, bs.inputs['Base Color'])
    l.new(ramp(noise(7, 5), 0.3, 0.8, (rough - 0.15,) * 3 + (1,), (rough + 0.2,) * 3 + (1,)), bs.inputs['Roughness'])
    # chisel: short stretched strokes, then grain
    mp = n.new('ShaderNodeMapping'); l.new(tc, mp.inputs[0]); mp.inputs['Rotation'].default_value = (0.2, 0.7, 0.3); mp.inputs['Scale'].default_value = (46, 46, 9)
    ch = n.new('ShaderNodeTexNoise'); ch.inputs['Scale'].default_value = 1; ch.inputs['Detail'].default_value = 3; l.new(mp.outputs[0], ch.inputs['Vector'])
    b1 = n.new('ShaderNodeBump'); b1.inputs['Strength'].default_value = 0.3 * chisel; b1.inputs['Distance'].default_value = 0.012; l.new(ch.outputs['Fac'], b1.inputs['Height'])
    b2 = n.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = 0.45; b2.inputs['Distance'].default_value = 0.01; l.new(noise(60, 8, 0, 0.7), b2.inputs['Height']); l.new(b1.outputs[0], b2.inputs['Normal'])
    if jt:
        b3 = n.new('ShaderNodeBump'); b3.invert = True; b3.inputs['Strength'].default_value = .9; b3.inputs['Distance'].default_value = .015; l.new(jt, b3.inputs['Height']); l.new(b2.outputs[0], b3.inputs['Normal']); l.new(b3.outputs[0], bs.inputs['Normal'])
    else: l.new(b2.outputs[0], bs.inputs['Normal'])
    return m
ROCK = {
    4: (('porphyry', (0.115, 0.034, 0.026, 1), (0.25, 0.082, 0.054, 1), (0.36, 0.19, 0.13, 1), 0.46, 1.0, .2), (.92, .2375)),
    3: (('sandstone', (0.27, 0.135, 0.068, 1), (0.46, 0.265, 0.14, 1), (0.2, 0.09, 0.04, 1), 0.7, 1.4, 0.3), (.73, .28)),
    2: (('travertine', (0.44, 0.31, 0.175, 1), (0.66, 0.52, 0.33, 1), (0.30, 0.18, 0.08, 1), 0.6, 1.1, .4), (.76, .285)),
    1: (('marble', (0.66, 0.58, 0.46, 1), (0.84, 0.78, 0.68, 1), (0.36, 0.28, 0.19, 1), 0.4, 0.6, 0.5), (.86, .327)),
}
MAT = {t: stone(*v[0]) for t, v in ROCK.items()}
BLK = {t: stone(*v[0], brick=v[1]) for t, v in ROCK.items()}
gold = bpy.data.materials.new('gold'); gold.use_nodes = True
g = gold.node_tree.nodes; gl = gold.node_tree.links; gb = g['Principled BSDF']
gb.inputs['Base Color'].default_value = (1.0, 0.62, 0.2, 1); gb.inputs['Metallic'].default_value = 1
gp = g.new('ShaderNodeNewGeometry').outputs['Position']
gv = g.new('ShaderNodeTexVoronoi'); gv.inputs['Scale'].default_value = 13; gv.feature = 'SMOOTH_F1'; gl.new(gp, gv.inputs['Vector'])
gn = g.new('ShaderNodeTexNoise'); gn.inputs['Scale'].default_value = 9; gn.inputs['Detail'].default_value = 8; gl.new(gp, gn.inputs['Vector'])
gr = g.new('ShaderNodeMapRange'); gr.inputs[3].default_value = 0.16; gr.inputs[4].default_value = 0.5; gl.new(gn.outputs['Fac'], gr.inputs[0]); gl.new(gr.outputs[0], gb.inputs['Roughness'])
gu = g.new('ShaderNodeBump'); gu.inputs['Strength'].default_value = 0.35; gu.inputs['Distance'].default_value = 0.03; gl.new(gv.outputs['Distance'], gu.inputs['Height']); gl.new(gu.outputs[0], gb.inputs['Normal'])
gb.inputs['Emission Color'].default_value = (1, 0.6, 0.2, 1); gb.inputs['Emission Strength'].default_value = 0.35

# ── figures: capsules and lofted cloth, melted together by a voxel remesh ──
def capsule(vs, fs, p, q, r1, r2, seg=10):
    p, q = Vector(p), Vector(q); d = q - p; L = d.length or 1e-5; rot = d.to_track_quat('Z', 'Y').to_matrix() if d.length > 1e-5 else Matrix.Identity(3)
    base = len(vs); rings = []
    for k in range(4): th = -math.pi / 2 + k * math.pi / 8 + 0.02; rings.append((math.sin(th) * r1, math.cos(th) * r1))
    for k in range(4): th = k * math.pi / 8 + (math.pi / 2 - 3 * math.pi / 8 - 0.02) * (k == 3); rings.append((L + math.sin(th) * r2, max(1e-4, math.cos(th) * r2)))
    for z, r in rings:
        for s in range(seg):
            t = s / seg * 2 * math.pi; vs.append(p + rot @ Vector((math.cos(t) * r, math.sin(t) * r, z)))
    for i in range(len(rings) - 1):
        for s in range(seg):
            s2 = (s + 1) % seg; fs.append((base + i * seg + s, base + i * seg + s2, base + (i + 1) * seg + s2, base + (i + 1) * seg + s))
    fs.append(tuple(base + s for s in reversed(range(seg)))); fs.append(tuple(base + (len(rings) - 1) * seg + s for s in range(seg)))

def loft(vs, fs, prof, folds, ph, lean=0, seg=72):
    base = len(vs)
    for z, rx, ry, amp in prof:
        for s in range(seg):
            t = s / seg * 2 * math.pi
            f = 1 + amp * (math.sin(folds * t + ph + 2.2 * math.sin(2 * t + ph)) + 0.5 * math.sin((folds * 2 + 1) * t - ph + z * 5))
            vs.append(Vector((math.cos(t) * rx * f + lean * z, math.sin(t) * ry * f, z)))
    n = len(prof)
    for i in range(n - 1):
        for s in range(seg):
            s2 = (s + 1) % seg; fs.append((base + i * seg + s, base + i * seg + s2, base + (i + 1) * seg + s2, base + (i + 1) * seg + s))
    fs.append(tuple(base + s for s in reversed(range(seg)))); fs.append(tuple(base + (n - 1) * seg + s for s in range(seg)))

def figure(name, lh, rh, robe=True, lean=0.0, hood=False, look=0.0, ph=0.0, blade=None, flag=None, shield=None, stride=0.13, wt=None):
    """One anonymous person, 1.0 tall, facing -Y. lh and rh give the hand positions."""
    vs, fs = [], []; lx = lambda z: lean * z
    if robe:
        kn = 1 if (wt if wt is not None else (1 if ph % 2 < 1 else -1)) < 0 else -1      # the free knee presses through the cloth
        capsule(vs, fs, (kn * .045, -.045, .46), (kn * .062, -.102, .27), .05, .042); capsule(vs, fs, (kn * .062, -.102, .27), (kn * .075, -.085, .03), .040, .026)
        loft(vs, fs, [(0.0, 0.135, 0.10, .13), (0.10, 0.128, 0.097, .12), (0.26, 0.115, 0.088, .10), (0.42, 0.102, 0.08, .07), (0.52, 0.093, 0.074, .04), (0.57, 0.086, 0.068, .02), (0.66, 0.102, 0.072, .025), (0.75, 0.112, 0.07, .015), (0.80, 0.085, 0.055, .0), (0.83, 0.045, 0.04, 0)], 9, ph, lean)
        for k in range(6):      # a mantle thrown over one shoulder
            t = k / 6; capsule(vs, fs, (lx(.79) - .10 + .18 * t, -.052 - .03 * math.sin(t * 3), .795 - .30 * t), (lx(.7) - .10 + .18 * (t + .17), -.052 - .03 * math.sin((t + .17) * 3), .795 - .30 * (t + .17)), .021, .022)
        capsule(vs, fs, (lx(.5) + .075, -.07, .5), (lx(.2) + .07, -.085, .17), .02, .013); capsule(vs, fs, (lx(.5) + .05, -.075, .48), (lx(.2) + .035, -.095, .12), .016, .011)
        for s in (-1, 1): capsule(vs, fs, (s * .045, -.10, .012), (s * .055, -.14, .01), .02, .016)
    else:
        loft(vs, fs, [(0.36, 0.125, 0.10, .13), (0.45, 0.108, 0.085, .09), (0.55, 0.086, 0.068, .03), (0.66, 0.104, 0.072, .02), (0.75, 0.115, 0.07, .01), (0.80, 0.085, 0.055, 0), (0.83, 0.045, 0.04, 0)], 9, ph, lean)
        for s in (-1, 1):
            hip = (lx(.42) + s * .05, 0, .44); knee = (lx(.25) + s * (stride * .75), -.055, .25); foot = (s * stride * 1.15, 0.0, .03)
            capsule(vs, fs, hip, knee, .056, .042); capsule(vs, fs, knee, foot, .041, .025); capsule(vs, fs, foot, (foot[0] + .045 * (1 if lean >= 0 else -1), -.03, .018), .024, .016)
        capsule(vs, fs, (lx(.55) - .085, -.02, .56), (lx(.55) + .085, -.02, .56), .018, .018)
    hx = lx(.92) + look * .02
    capsule(vs, fs, (lx(.82), 0, .81), (hx, -.008, .88), .034, .032)
    capsule(vs, fs, (hx, -.012, .895), (hx + look * .010, -.010, .955), .047, .060)         # jaw to crown
    capsule(vs, fs, (hx + look * .034, -.064, .922), (hx + look * .026, -.060, .946), .013, .008)   # a nose, no more
    if hood:
        capsule(vs, fs, (hx - look * .012, .016, .945), (lx(.82), .03, .80), .078, .088)
    else:
        for k in range(9):
            t = k / 8 * math.pi; capsule(vs, fs, (hx + math.cos(t) * .054, .010 + .01 * math.sin(k * 2), .955 + math.sin(t) * .052), (hx + math.cos(t) * .057, .02, .937 + math.sin(t) * .05), .022, .021, 8)
    for s, h in ((-1, lh), (1, rh)):
        sh = Vector((lx(.77) + s * .105, 0, .765)); hd = Vector(h); d = hd - sh; L = min(d.length, .40); d = d.normalized() * L; hd = sh + d
        bend = math.sqrt(max(0, .205 ** 2 - (L / 2) ** 2)); out = Vector((s * .6, -.5, -.6)); out = (out - d.normalized() * out.dot(d.normalized())).normalized(); el = sh + d / 2 + out * bend
        capsule(vs, fs, sh, el, .046, .035); capsule(vs, fs, el, hd, .034, .022); dirn = (hd - el).normalized()
        capsule(vs, fs, hd, hd + dirn * .045, .024, .012); capsule(vs, fs, hd, hd + dirn * .03 + Vector((-s * .022, -.01, 0)), .012, .008)
        if robe:            # the sleeve hangs from the forearm
            for k in range(5):
                t = k / 4; p = sh.lerp(el, .35 + .65 * t) if t < .5 else el.lerp(hd, (t - .5) * 1.1); drop = .15 * (1 - abs(t - .45) * 1.2)
                capsule(vs, fs, p, p + Vector((-s * .015, .008, -max(.03, drop))), .030, .012)
        if blade and (blade[0] == s):
            b = Vector(blade[1]).normalized(); capsule(vs, fs, hd - b * .05, hd + b * .36, .012, .006, 6); c = b.cross(Vector((0, 1, 0))).normalized(); capsule(vs, fs, hd + b * .035 - c * .045, hd + b * .035 + c * .045, .010, .010, 6)
        if shield == s:
            c = hd + Vector((0, -.035, 0)); base = len(vs); R = .115
            for r, dy in ((0, -.045), (.35, -.042), (.75, -.026), (.92, -.022), (1, -.012), (1, .016)):
                for q in range(28): th = q / 28 * 2 * math.pi; vs.append(c + Vector((math.cos(th) * R * max(r, .02), dy, math.sin(th) * R * max(r, .02))))
            for i in range(5):
                for q in range(28): q2 = (q + 1) % 28; fs.append((base + i * 28 + q, base + i * 28 + q2, base + (i + 1) * 28 + q2, base + (i + 1) * 28 + q))
            fs.append(tuple(base + q for q in range(28))); fs.append(tuple(base + 140 + q for q in range(28)))
        if flag == s:
            capsule(vs, fs, (hd.x, hd.y, .02), (hd.x, hd.y, 1.12), .011, .009, 8)
            base = len(vs); nx = 16
            for i in range(nx):
                t = i / (nx - 1); w = .02 * math.sin(t * 9) * t
                for zt in (1.11 - .02 * t, .86 + .07 * t):
                    for yy in (-.011, .011): vs.append(Vector((hd.x + s * t * .30, hd.y + w + yy, zt + .012 * math.sin(t * 7))))
            for i in range(nx - 1):
                q = base + i * 4; fs += [(q, q + 4, q + 6, q + 2), (q + 1, q + 3, q + 7, q + 5), (q, q + 1, q + 5, q + 4), (q + 2, q + 6, q + 7, q + 3)]
            fs += [(base, base + 2, base + 3, base + 1)]; q = base + (nx - 1) * 4; fs += [(q, q + 1, q + 3, q + 2)]
    # contrapposto: the weight drops onto one hip, the shoulders tip the other way, the head comes back
    q = wt if wt is not None else (1 if ph % 2 < 1 else -1)
    for i, v in enumerate(vs):
        z = max(0, min(1.0, v.z)); sway = q * (.062 * math.sin(math.pi * min(1, z / .86)) - .030 * max(0, z - .62) / .38)
        tip = -q * .20 * max(0, min(1, (z - .5) / .25)) * (1 - max(0, min(1, (z - .84) / .1)))
        tw = q * .28 * max(0, min(1, (z - .45) / .3)); c_, s_ = math.cos(tw), math.sin(tw); x, y = v.x * c_ - v.y * s_, v.x * s_ + v.y * c_
        vs[i] = Vector((x + sway, y - .03 * max(0, z - .8) * 5, v.z + tip * x))
    ob = bpy.data.objects.new(name, mesh(name, vs, fs)); col(ob)
    r = ob.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .0062 if robe else .0068; r.use_smooth_shade = True
    sm = ob.modifiers.new('s', 'SMOOTH'); sm.factor = .5; sm.iterations = 3
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob)
    for p in me.polygons: p.use_smooth = True
    return me

F = {}
F['join'] = [figure('j%d' % i, (-.30, -.04, 1.0), (.30, -.04, 1.0), ph=i * 1.7, hood=i == 1, look=(0, 0, 0)[i]) for i in range(3)]
F['up'] = [figure('u0', (-.16, -.08, 1.10), (.16, -.08, 1.10), ph=.3), figure('u1', (-.05, -.13, .60), (.12, -.08, 1.13), ph=1.1, hood=True, look=.6),
           figure('u2', (-.12, -.1, 1.12), (.12, -.1, 1.12), ph=2.1), figure('u3', (-.12, -.08, 1.13), (.05, -.13, .62), ph=3.3, look=-.6), figure('u4', (-.17, -.08, 1.08), (.17, -.08, 1.08), ph=4.2, hood=True)]
F['argue'] = [figure('a0', (-.16, -.1, .58), (.36, -.1, .86), ph=.7, lean=.05, look=1), figure('a1', (.02, -.15, .72), (.30, -.1, .98), ph=2.9, lean=.07, look=1, hood=True), figure('a2', (-.2, -.08, .62), (.34, -.1, .74), ph=5, lean=.03, look=1)]
F['calm'] = [figure('c0', (-.02, -.14, .58), (.04, -.14, .55), ph=1.4), figure('c1', (-.10, -.12, .5), (.02, -.15, .66), ph=3.9, hood=True), figure('c2', (-.03, -.15, .62), (.22, -.05, .70), ph=.2, look=.5)]
F['fight'] = [figure('f0', (.06, -.13, .62), (.27, -.09, .95), False, .13, ph=.4, look=1, blade=(1, (.9, 0, .25)), shield=-1),
              figure('f1', (.14, -.13, .70), (.02, -.09, 1.02), False, .17, ph=2.4, look=1, blade=(1, (1, 0, -.02)), shield=-1, stride=.16),
              figure('f2', (-.22, -.06, .60), (.36, -.1, .82), False, .10, ph=4.1, look=1, blade=(1, (1, 0, .12))),
              figure('f3', (.20, -.13, .78), (.16, -.08, 1.0), False, .06, ph=5.5, look=1, hood=True, blade=(1, (1, 0, .05)), shield=-1, stride=.12)]
F['flag'] = [figure('g0', (-.16, -.08, .6), (.15, -.13, .80), False, .05, ph=1, look=.6, flag=1), figure('g1', (-.1, -.12, .66), (.17, -.12, .86), False, .08, ph=3, look=.8, flag=1, hood=True)]

# ── one face of the pyramid, built in (u, z, depth) and turned four ways ──
SIDES = [0] if MODE in ('data',) else [0, 1, 2, 3]
def faceY(t, z): z0, h, w = T[t]; return -(w - B * (z - z0))
def place(me, t, u, z, scale, flip=False, depth=.82, sink=0.0, turn=0.0):
    for k in SIDES:
        o = bpy.data.objects.new('p', me); col(o)
        sx = -scale if flip else scale
        M = Matrix.Rotation(k * math.pi / 2, 4, 'Z') @ Matrix.Translation((u, faceY(t, z) + CORE - sink, z)) @ Matrix.Rotation(-math.atan(B), 4, 'X') @ Matrix.Diagonal((sx, scale * depth, scale, 1)) @ Matrix.Rotation(turn, 4, 'Z')
        o.matrix_world = M; tag(o, t);
        if not me.materials: me.materials.append(None)
        o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = MAT[t]
def tag(o, t): z0, h, w = T[t]; o.color = (w / 4, z0 / 8, 0, 1)
CORE = 0.16    # how deep the recess runs behind the carved frame

def ring(t, prof, name):
    """A square loft: the core with its plinth and cornice. prof lists (z, outward offset from the face line)."""
    z0, h, w = T[t]; N = 60; vs = []; fs = []
    for z, off in prof:
        hw = w - B * z + off
        for c in range(4):
            for s in range(N):
                f = -1 + 2 * s / N; x, y = ((f * hw, -hw), (hw, f * hw), (-f * hw, hw), (-hw, -f * hw))[c]; vs.append((x, y, z0 + z))
    n = 4 * N
    for i in range(len(prof) - 1):
        for s in range(n): s2 = (s + 1) % n; fs.append((i * n + s, i * n + s2, (i + 1) * n + s2, (i + 1) * n + s))
    fs.append(tuple(range((len(prof) - 1) * n, len(prof) * n)))
    me = mesh(name, vs, fs); me.materials.append(BLK[t]); o = col(bpy.data.objects.new(name, me)); tag(o, t)
    b = o.modifiers.new('b', 'BEVEL'); b.width = .012; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = .6
    return o

def plate(t, holes, z1, z2, thick):
    """The carved frame: a slab with its bays cut out."""
    z0, h, w = T[t]
    cu = bpy.data.curves.new('pl', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = thick / 2 - .012; cu.bevel_depth = .012; cu.bevel_resolution = 2
    def spl(pts):
        s = cu.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = True
        for p, q in zip(s.points, pts): p.co = (q[0], q[1], 0, 1)
    m = .012; spl([(-(w - B * z1) + m, z1), ((w - B * z1) - m, z1), ((w - B * z2) - m, z2), (-(w - B * z2) + m, z2)])
    for hh in holes: spl(hh)
    tmp = col(bpy.data.objects.new('pl', cu)); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(tmp)
    me.materials.clear(); me.materials.append(BLK[t])
    for k in SIDES:
        o = col(bpy.data.objects.new('plate', me)); tag(o, t)
        # curve XY -> face (u, z), extruded along its normal
        o.matrix_world = Matrix.Rotation(k * math.pi / 2, 4, 'Z') @ Matrix.Translation((0, -w + thick / 2, z0)) @ Matrix.Rotation(-math.atan(B), 4, 'X') @ Matrix.Rotation(math.pi / 2, 4, 'X')

def arch(cx, hw, z1, zs, rise, n=18):
    p = [(cx - hw, z1), (cx + hw, z1)]
    return p + [(cx + hw * math.cos(i / n * math.pi), zs + rise * math.sin(i / n * math.pi)) for i in range(n + 1)]
def rect(x1, x2, z1, z2): return [(x1, z1), (x2, z1), (x2, z2), (x1, z2)]
def moulding(h, big=1.0):
    b = big
    return [(0, .07 * b), (.07, .07 * b), (.085, .045 * b), (.11, .045 * b), (.125, .0), (.126, -CORE), (h - .166, -CORE), (h - .165, .0), (h - .145, .02 * b), (h - .125, .05 * b), (h - .10, .065 * b), (h - .09, .09 * b), (h - .03, .09 * b), (h - .02, .07 * b), (h, .06 * b)]

# the plain fields between the bays carry joints, so it reads as built from blocks
def joints(t, xs, z1, z2): pass

z0, h, w = T[4]; ring(4, moulding(h, 1.15), 'c4')
plate(4, [rect(-3.22, 3.22, .185, .665), rect(-3.17, 3.17, .745, 1.2)], .125, h - .165, CORE)
z0, h, w = T[3]; ring(3, moulding(h), 'c3')
bays = [-2.19, -1.46, -.73, 0, .73, 1.46, 2.19]
plate(3, [arch(x, .31, .20, .78, .10) for x in bays], .125, h - .165, CORE)
z0, h, w = T[2]; ring(2, moulding(h), 'c2')
nich = [-1.52, -.76, 0, .76, 1.52]
plate(2, [arch(x, .29, .17, .56, .26) for x in nich], .125, h - .165, CORE)
z0, h, w = T[1]; ring(1, moulding(h, .9), 'c1')
plate(1, [arch(0, .93, .17, .48, .27, 40)], .125, h - .165, CORE)

for i, x in enumerate((-.50, 0, .50)): place(F['join'][i], 1, x, T[1][0] + .165, .53)
for i, x in enumerate(nich): place(F['up'][i], 2, x, T[2][0] + .165, .60)
def duo(kind, t, x, z, s, gap, i):
    L = F[kind]; place(L[i % len(L)], t, x - gap, z, s, False); place(L[(i + 1) % len(L)], t, x + gap, z, s, True)
z = T[3][0] + .195
for i, x in enumerate(bays):
    if i in (0, 2, 4, 6): duo('argue', 3, x, z, .655, .165, i)
    elif i == 3: place(F['calm'][0], 3, x - .11, z, .655); place(F['calm'][2], 3, x + .12, z, .655, True)
    else: place(F['calm'][1 + (i == 5)], 3, x, z, .655)
# ten thousand: two registers, fights and banners, in the diagram's own order
X = lambda s: (s - 400) / 100 * .965 / .78
for r, (zz, row) in enumerate(((.755, 'xfxxfxxf'), (.195, 'xxfxxxfxxx'))):
    n = len(row); span = 2.92
    for i in range(n + 1):                   # the crowd behind them, half sunk in the stone
        for j in (-.17, .0, .17):
            x = -span + 2 * span * (i - .5) / (n - 1) + j + random.uniform(-.03, .03)
            if abs(x) < 3.08: place(F['fight'][(i + r + int(j * 9)) % 4] if j else F['flag'][i % 2], 4, x, T[4][0] + zz + .012, random.uniform(.385, .41) if j else .37, (i + int(j > 0)) % 2 == 1, .66, -.010)
    for i, k in enumerate(row):
        x = -span + 2 * span * i / (n - 1) + random.uniform(-.03, .03)
        if k == 'x':
            duo('fight', 4, x, T[4][0] + zz, random.uniform(.43, .45), .155, i + r)
        else: place(F['flag'][i % 2], 4, x, T[4][0] + zz, .385, i % 2 == 1)

# capstone and the court it stands in
z0, h, w = CAP
vs = [(-w, -w, z0), (w, -w, z0), (w, w, z0), (-w, w, z0), (0, 0, z0 + h)]
cap = col(bpy.data.objects.new('cap', mesh('cap', vs, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)]))); cap.data.materials.append(gold)
bv = cap.modifiers.new('b', 'BEVEL'); bv.width = .018; bv.segments = 3
if MODE in ('front', 'left', 'right', 'top', 'data', 'amb'): cap.hide_render = True

# ── light: one low warm sun from the left, a cold breath of sky, the capstone's own glow ──
def sun(rot, e, c, ang):
    d = bpy.data.lights.new('s', 'SUN'); d.energy = e; d.color = c; d.angle = ang; o = col(bpy.data.objects.new('s', d)); o.rotation_euler = rot
az = math.radians(-43); el = math.radians(21)   # azimuth from the front, leftwards
d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
k = bpy.data.lights.new('key', 'SUN'); k.energy = 8.6; k.color = (1, .80, .55); k.angle = math.radians(4); ko = col(bpy.data.objects.new('key', k)); ko.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.17, .22, .36, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .17
pl = bpy.data.lights.new('glow', 'POINT'); pl.energy = 330; pl.color = (1, .72, .34); pl.shadow_soft_size = .35; po = col(bpy.data.objects.new('glow', pl)); po.location = (0, 0, 5.36)
if MODE == 'cap':
    for x, y, z, e in ((-3, -3, 7, 260), (3, -2, 5.5, 90), (0, -4, 3.5, 60)):
        a_ = bpy.data.lights.new('a', 'AREA'); a_.energy = e; a_.size = 1.8; a_.color = (1, .86, .62); ao = col(bpy.data.objects.new('a', a_)); ao.location = (x, y, z); ao.rotation_euler = (Vector((x, y, z)) - Vector((0, 0, 5.4))).to_track_quat('Z', 'Y').to_euler()

# a thin cool rim from behind on the dark side keeps the far edge off the void
rm = bpy.data.lights.new('rim', 'SUN'); rm.energy = 1.5; rm.color = (.45, .62, 1); rm.angle = math.radians(8); ro = col(bpy.data.objects.new('rim', rm)); ro.rotation_euler = Vector((1, .25, .35)).to_track_quat('Z', 'Y').to_euler()
# ── camera ──
cd = bpy.data.cameras.new('c'); cam = col(bpy.data.objects.new('c', cd)); S.camera = cam
R = S.render; R.engine = 'CYCLES'; S.cycles.samples = SAMP; S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'; S.cycles.max_bounces = 6
p = bpy.context.preferences.addons['cycles'].preferences if 'cycles' in bpy.context.preferences.addons else None
if not p: bpy.ops.preferences.addon_enable(module='cycles'); p = bpy.context.preferences.addons['cycles'].preferences
p.compute_device_type = 'OPTIX'; p.get_devices()
for dv in p.devices: dv.use = True
S.cycles.device = 'GPU'
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .1
R.film_transparent = True; R.image_settings.file_format = 'PNG'; R.image_settings.color_mode = 'RGBA'; R.resolution_percentage = PCT
EW, EH = 7.6, 5.2
def ortho(loc, rot, w_, hpx, wpx): cd.type = 'ORTHO'; cam.location = loc; cam.rotation_euler = rot; cd.ortho_scale = w_; R.resolution_x = wpx; R.resolution_y = hpx
H90 = math.pi / 2
if MODE in ('front', 'data', 'amb'): ortho((0, -20, EH / 2 - .05), (H90, 0, 0), EW, int(2048 * EH / EW), 2048)
elif MODE == 'left': ortho((-20, 0, EH / 2 - .05), (H90, 0, -H90), EW, int(1024 * EH / EW), 1024)
elif MODE == 'right': ortho((20, 0, EH / 2 - .05), (H90, 0, H90), EW, int(1024 * EH / EW), 1024)
elif MODE == 'top': ortho((0, 0, 20), (0, 0, 0), EW, 1024, 1024)
elif MODE == 'cap': ortho((0, -20, 5.84), (H90, 0, 0), 1.34, 512, 512); R.film_transparent = True
else:
    cd.lens = 60; cam.location = (-4.5, -17.5, 4.6); cam.rotation_euler = (Vector(cam.location) - Vector((0, 0, 2.75))).to_track_quat('Z', 'Y').to_euler(); R.resolution_x = 1600; R.resolution_y = 1200
if MODE == 'amb':      # flat sky only: stone colour and cavity shade, for the visitor's own lamp
    for o in list(S.objects):
        if o.type == 'LIGHT': o.hide_render = True
    W.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); W.node_tree.nodes['Background'].inputs[1].default_value = 1.0; S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'; S.view_settings.exposure = 0
if MODE == 'data':
    # normals in R and G, height behind the carved frame in B
    m = bpy.data.materials.new('data'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear()
    ge = n.new('ShaderNodeNewGeometry'); oi = n.new('ShaderNodeObjectInfo'); sn = n.new('ShaderNodeSeparateXYZ'); sp = n.new('ShaderNodeSeparateXYZ'); sc = n.new('ShaderNodeSeparateColor')
    l.new(ge.outputs['Normal'], sn.inputs[0]); l.new(ge.outputs['Position'], sp.inputs[0]); l.new(oi.outputs['Color'], sc.inputs[0])
    def M(op, a, b, c=None):
        x = n.new('ShaderNodeMath'); x.operation = op
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: l.new(v, x.inputs[i])
        return x.outputs[0]
    nx = M('MULTIPLY_ADD', sn.outputs[0], .5, .5); nz = M('MULTIPLY_ADD', sn.outputs[2], .5, .5)
    face = M('SUBTRACT', M('MULTIPLY', sc.outputs[0], 4), M('MULTIPLY', M('SUBTRACT', sp.outputs[2], M('MULTIPLY', sc.outputs[1], 8)), B))
    hgt = M('MULTIPLY_ADD', M('SUBTRACT', M('MULTIPLY', sp.outputs[1], -1), face), 1 / .2, .85)   # .05 at the recess, .85 at the frame
    cc = n.new('ShaderNodeCombineColor'); l.new(nx, cc.inputs[0]); l.new(nz, cc.inputs[1]); l.new(hgt, cc.inputs[2])
    em = n.new('ShaderNodeEmission'); l.new(cc.outputs[0], em.inputs[0]); ou = n.new('ShaderNodeOutputMaterial'); l.new(em.outputs[0], ou.inputs[0])
    bpy.context.view_layer.material_override = m; S.view_settings.view_transform = 'Raw'; S.view_settings.look = 'None'; S.view_settings.exposure = 0; S.cycles.use_denoising = False
R.filepath = OUT + '/' + MODE + '.png'
bpy.ops.render.render(write_still=True)
print('WROTE', R.filepath)
