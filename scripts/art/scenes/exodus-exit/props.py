import bpy, bmesh, math, random, sys
from mathutils import Vector
args = sys.argv[sys.argv.index('--') + 1:]
WHAT, OUT, SCALE, SAMPLES = args[0], args[1], float(args[2]), int(args[3])
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


# ── materials ───────────────────────────────────────────────────────────
class M:
    def __init__(s, name, metal=0., rough=.5, color=(.5, .5, .5)):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True
        s.t = s.m.node_tree; s.b = s.t.nodes['Principled BSDF']
        s.b.inputs['Metallic'].default_value = metal; s.b.inputs['Roughness'].default_value = rough
        s.b.inputs['Base Color'].default_value = (*color, 1)
        s.geo = s.t.nodes.new('ShaderNodeNewGeometry'); s.pos = s.geo.outputs['Position']

    def link(s, a, b): s.t.links.new(a, b)

    def noise(s, scale, detail=8, rough=.6, stretch=(1, 1, 1), dist=0., off=0):
        mp = s.t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; mp.inputs['Location'].default_value = (off, off * 1.7, off * .3)
        s.link(s.pos, mp.inputs['Vector'])
        n = s.t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist
        s.link(mp.outputs['Vector'], n.inputs['Vector']); return n.outputs['Fac']

    def ramp(s, fac, stops):
        r = s.t.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for i, (p, c) in enumerate(stops):
            e[i].position = p; e[i].color = (*c, 1) if not isinstance(c, (int, float)) else (c, c, c, 1)
        s.link(fac, r.inputs['Fac']); return r.outputs['Color']

    def mix(s, f, a, b, mode='MIX'):
        n = s.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode
        for sock, v in ((n.inputs['Factor'], f), (n.inputs[6], a), (n.inputs[7], b)):
            if isinstance(v, (int, float)): sock.default_value = v if sock.type == 'VALUE' else (v, v, v, 1)
            elif isinstance(v, tuple): sock.default_value = (*v, 1)
            else: s.link(v, sock)
        return n.outputs[2]

    def math(s, op, a, b=None):
        n = s.t.nodes.new('ShaderNodeMath'); n.operation = op
        for k, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[k].default_value = v
            else: s.link(v, n.inputs[k])
        return n.outputs[0]

    def xyz(s):
        n = s.t.nodes.new('ShaderNodeSeparateXYZ'); s.link(s.pos, n.inputs[0]); return n.outputs

    def edge(s, radius=.06, lo=.02, hi=.25):
        """worn edges: where a rounded normal leaves the true one"""
        bv = s.t.nodes.new('ShaderNodeBevel'); bv.samples = 8; bv.inputs['Radius'].default_value = radius
        d = s.t.nodes.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'
        s.link(bv.outputs['Normal'], d.inputs[0]); s.link(s.geo.outputs['Normal'], d.inputs[1])
        inv = s.math('SUBTRACT', 1., d.outputs['Value'])
        return s.math('MULTIPLY', s.ramp(inv, [(lo, 0.), (hi, 1.)]), s.ramp(s.noise(6, 8, .7, off=3), [(.38, .15), (.6, 1.)]))

    def ao(s, dist=.4):
        n = s.t.nodes.new('ShaderNodeAmbientOcclusion'); n.inputs['Distance'].default_value = dist; n.samples = 8; return n.outputs['Color']

    def bump(s, *layers):
        prev = None
        for h, strength, dist in layers:
            n = s.t.nodes.new('ShaderNodeBump'); n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = dist
            s.link(h, n.inputs['Height'])
            if prev: s.link(prev, n.inputs['Normal'])
            prev = n.outputs['Normal']
        s.link(prev, s.b.inputs['Normal'])

    def set(s, name, v): s.link(v, s.b.inputs[name])


def brass(name='brass', wear=1., dark=(.20, .10, .03)):
    m = M(name, 1., .3)
    patina = m.ramp(m.noise(2.2, 10, .65), [(.35, dark), (.52, (.62, .40, .14)), (.7, (.86, .62, .26))])
    c = m.mix(m.edge(.05), patina, (1., .80, .42))
    m.set('Base Color', m.mix(.8, c, m.ao(.25), 'MULTIPLY'))
    m.set('Roughness', m.ramp(m.noise(9, 10, .7, off=5), [(.3, .18), (.7, .48)]))
    m.bump((m.noise(40, 4, .6), .12, .01), (m.noise(3, 6, .5, off=9), .15, .03))
    return m.m


def smoke(name='smoke'):
    """blue-black moulded shell, handled for years"""
    m = M(name, 0., .34, (.012, .018, .028))
    c = m.ramp(m.noise(1.1, 8, .6), [(.35, (.007, .011, .018)), (.7, (.020, .032, .050))])
    m.set('Base Color', m.mix(m.edge(.05, .01, .2), c, (.13, .17, .22)))
    smear = m.noise(.9, 7, .6, (1, 1.5, 1), .4, 4)
    scr = m.noise(5, 3, .5, (.25, 14, 1), 0, 8)
    m.set('Roughness', m.math('ADD', m.ramp(smear, [(.3, .27), (.7, .40)]), m.math('MULTIPLY', m.ramp(scr, [(.62, 0.), (.68, 1.)]), .18)))
    m.b.inputs['Coat Weight'].default_value = .25; m.b.inputs['Coat Roughness'].default_value = .12
    m.bump((m.noise(90, 3, .6), .07, .006), (scr, .04, .004))
    return m.m


def steel(name='gunmetal', along=0):
    m = M(name, 1., .36)
    st = (.35, 26, 1) if along == 0 else (26, .35, 1)
    br = m.noise(6, 6, .6, st)
    c = m.mix(m.ramp(br, [(.3, 0.), (.7, 1.)]), (.030, .040, .054), (.085, .108, .138))
    c = m.mix(m.ramp(m.noise(.7, 9, .65, off=2), [(.4, 0.), (.72, .6)]), c, (.10, .085, .07))
    m.set('Base Color', m.mix(m.edge(.07, .01, .2), c, (.46, .56, .66)))
    m.set('Roughness', m.math('ADD', m.ramp(br, [(.3, .26), (.7, .42)]), m.math('MULTIPLY', m.ramp(m.noise(1.3, 8, .6, off=7), [(.42, 0.), (.66, 1.)]), .16)))
    m.bump((br, .10, .008), (m.noise(1.8, 4, .5, off=6), .08, .03))
    return m.m


def walnut(name='walnut', tone=1.):
    m = M(name, 0., .3)
    x = m.xyz()
    g = m.noise(1.15, 10, .62, (.16, 2.0, 1), 1.4)
    fine = m.noise(5, 6, .7, (.12, 9, 1), .3, 3)
    c = m.ramp(g, [(.28, (.020 * tone, .008 * tone, .004 * tone)), (.48, (.085 * tone, .033 * tone, .014 * tone)), (.62, (.17 * tone, .072 * tone, .03 * tone)), (.78, (.055 * tone, .02 * tone, .009 * tone))])
    m.set('Base Color', m.mix(.55, c, m.ramp(fine, [(.35, .35), (.62, 1.)]), 'MULTIPLY'))
    m.set('Roughness', m.ramp(m.noise(1.1, 8, .6, off=4), [(.35, .24), (.7, .48)]))
    m.b.inputs['Coat Weight'].default_value = .12; m.b.inputs['Coat Roughness'].default_value = .3
    m.bump((fine, .22, .02), (g, .12, .03))
    return m.m


# ── shapes ──────────────────────────────────────────────────────────────
def obj(me, mats, loc=(0, 0, 0), bevel=0., seg=3, smooth=True):
    o = bpy.data.objects.new(me.name, me); S.collection.objects.link(o); o.location = loc
    for m in (mats if isinstance(mats, list) else [mats]): me.materials.append(m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = .6; b.harden_normals = True
    if smooth:
        for p in me.polygons: p.use_smooth = True
        w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True
        me.set_sharp_from_angle(angle=.7)
    return o


def rr(w, h, r, n=14, cx=0, cy=0):
    p = []
    for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for i in range(n + 1):
            a = math.pi / 2 * (k + i / n); p.append((cx + sx * (w / 2 - r) + r * math.cos(a), cy + sy * (h / 2 - r) + r * math.sin(a)))
    return p


def circ(r, cx=0, cy=0, n=64): return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def prism(name, pts, z0, z1):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    a = [bm.verts.new((x, y, z0)) for x, y in pts]; b = [bm.verts.new((x, y, z1)) for x, y in pts]
    bm.faces.new(b); bm.faces.new(a[::-1])
    for i in range(len(pts)): j = (i + 1) % len(pts); bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return me


def ringm(name, outer, inner, z0, z1):
    """a frame: outline and hole share a point count"""
    me = bpy.data.meshes.new(name); bm = bmesh.new(); N = len(outer)
    v = [[bm.verts.new((x, y, z)) for x, y in p] for p, z in ((outer, z0), (outer, z1), (inner, z1), (inner, z0))]
    for i in range(N):
        j = (i + 1) % N
        for a in range(4): b = (a + 1) % 4; bm.faces.new((v[a][i], v[a][j], v[b][j], v[b][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return me


def cut(o, me):
    c = bpy.data.objects.new('cut', me); S.collection.objects.link(c); c.hide_render = True; c.hide_viewport = False; c.display_type = 'WIRE'
    m = o.modifiers.new('cut', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = c; m.solver = 'EXACT'
    o.modifiers.move(len(o.modifiers) - 1, 0); return c


def screw(x, y, z, r, m, ang):
    o = obj(prism('screw', circ(r), 0, r * .42), m, (x, y, z), r * .16, 4); o.rotation_euler[2] = ang
    c = cut(o, prism('slot', [(-r * 1.2, -r * .13), (r * 1.2, -r * .13), (r * 1.2, r * .13), (-r * 1.2, r * .13)], r * .18, r)); c.parent = o


def lathe(name, prof, n=96):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); rows = []
    for r, z in prof: rows.append([bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)])
    for a, b in zip(rows, rows[1:]):
        for i in range(n): j = (i + 1) % n; bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return me


def tube(name, pts, r, mat):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 8; cu.resolution_u = 16
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 4; cu.use_fill_caps = True
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    o = bpy.data.objects.new(name, cu); S.collection.objects.link(o); cu.materials.append(mat); return o


# ── light and camera ────────────────────────────────────────────────────
def area(loc, e, size, col=(1, 1, 1), at=(0, 0, 0), sy=None):
    d = bpy.data.lights.new('a', 'AREA'); d.energy = e; d.size = size; d.color = col
    if sy: d.shape = 'RECTANGLE'; d.size_y = sy
    o = bpy.data.objects.new('a', d); o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o); return o


def world(col, st):
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; n = w.node_tree.nodes['Background']; n.inputs[0].default_value = (*col, 1); n.inputs[1].default_value = st


def camera(w, loc=(0, 0, 30), at=(0, 0, 0), persp=None):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); o.location = loc; S.collection.objects.link(o); S.camera = o; c.clip_end = 500
    if persp: c.lens = persp
    else: c.type = 'ORTHO'; c.ortho_scale = w
    o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler() if loc[0] or loc[1] else (0, 0, 0)


def render(w, h, transparent=True):
    S.render.engine = 'CYCLES'; S.cycles.samples = SAMPLES; S.cycles.use_denoising = True
    S.render.resolution_x = int(w * SCALE); S.render.resolution_y = int(h * SCALE); S.render.film_transparent = transparent
    S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
    S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    P = bpy.context.preferences.addons['cycles'].preferences
    try:
        P.compute_device_type = 'OPTIX'; P.get_devices()
        for q in P.devices: q.use = True
        S.cycles.device = 'GPU'
    except Exception as e: print(e)
    S.render.filepath = OUT; bpy.ops.render.render(write_still=True)


def catcher(z=0, size=60):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, z)); bpy.context.object.is_shadow_catcher = True


U = .032
def X(px): return (px - 160) * U
def Y(py): return (100 - py) * U


# ── the props ───────────────────────────────────────────────────────────
def cassette_light():
    area((8.5, 8.5, 11), 2300, 3.4, (1., .84, .62), (.5, 0, 0)); area((-9, 1.5, -1.5), 520, 4, (.28, .58, 1.)); area((-3, -9, -1), 200, 5, (.3, .6, 1.))
    world((.22, .42, .75), .10)


if WHAT.startswith('sign'):
    br = brass(); st = steel(); k = WHAT[5:]
    if k == 'tape':
        for m, cyc, z in ((br, 3., .10), (st, 3.5, -.10)):
            tube('w', [(x / 10 - 5, 1.0 * math.sin(2 * math.pi * cyc * x / 100), z + .22 * math.cos(2 * math.pi * cyc * x / 100)) for x in range(101)], .085, m)
    elif k == 'protocol':
        o = obj(ringm('r', circ(1.55, n=128), circ(1.36, n=128), -.1, .1), br, bevel=.045, seg=4)
        obj(ringm('r2', circ(.78, n=96), circ(.70, n=96), -.05, .05), st, bevel=.02)
        for a in range(4):
            ca, sa = round(math.cos(a * math.pi / 2)), round(math.sin(a * math.pi / 2))
            tube('h', [(ca * q, sa * q, 0) for q in (.24, .8, 1.4, 2.0)], .035, br)
        for a in range(72):
            q = a * math.pi / 36; r0 = 1.36 if a % 6 else 1.2
            tube('t', [(r * math.cos(q), r * math.sin(q), .02) for r in (r0 - .09, r0 - .03, 1.36, 1.40)], .012, st)
        me = bpy.data.meshes.new('bead'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=.10); bm.to_mesh(me); bm.free(); obj(me, br)
    elif k == 'drum':
        for i, v in enumerate([6, 10, 9, 15, 20, 24, 31, 36, 42, 46, 47, 46, 47, 46, 47, 46, 47, 46]):
            x = -4.6 + i * .54; hgt = .35 + v / 47 * 2.6
            o = obj(lathe('rod', [(.10, 0), (.13, .03), (.13, hgt - .05), (.09, hgt)], 40), br if v > 40 else st, (x, -1.5, 0)); o.rotation_euler = (math.radians(-90), 0, 0)
        obj(prism('base', rr(10, .22, .06, cy=-1.6), -.3, .3), st, bevel=.04)
    else:
        n = 160; tube('void', [(1.5 * math.cos(q), 1.5 * math.sin(q), 0) for q in [.5 + i / n * 2 * math.pi * .955 for i in range(n + 1)]], .15, br)
    area((5, 6, 6), 900, 2.2, (1., .82, .58)); area((-6, -2, 3), 620, 3, (.30, .60, 1.)); area((0, 8, 1), 180, 6, (1., .9, .75), sy=.6); world((.22, .42, .75), .22)
    yaw = {'tape': (-3.2, -2.4), 'protocol': (-5.5, -2.6), 'drum': (-4.2, 2.6), 'void': (-6.2, -3.2)}[k]
    camera(0, loc=(yaw[0], yaw[1], 16.4), at=(0, 0, 0), persp=52)
    bpy.context.view_layer.update()
    from mathutils import Matrix
    inv = S.camera.matrix_world.to_3x3().inverted() @ Vector((1, 0, 0)); turn = math.atan2(inv.y, inv.x) - math.radians(5)
    S.camera.rotation_euler = (S.camera.matrix_world.to_3x3() @ Matrix.Rotation(turn, 3, 'Z')).to_euler()
    render(720, 320)

elif WHAT == 'cassette':
    sm = smoke()
    body = obj(prism('body', rr(318 * U, 198 * U, 12 * U), -.55, 0), sm, bevel=.07, seg=5)
    win = rr(164 * U, 50 * U, 25 * U, cy=Y(89))
    cut(body, prism('win', win, -2, 2))
    # raised tape guard along the foot, with its drive holes
    foot = obj(prism('foot', [(X(64), Y(199)), (X(256), Y(199)), (X(241), Y(148)), (X(79), Y(148))], -.2, .20), sm, bevel=.06, seg=5)
    for px, r in ((104, 5.5), (216, 5.5), (134, 3.4), (186, 3.4)):
        cut(foot, prism('h', circ(r * U, X(px), Y(177)), -2, 2)); cut(body, prism('h', circ(r * U, X(px), Y(177)), -2, 2))
    # ribs where a thumb grips
    for side in (-1, 1):
        for k in range(7):
            x = side * (109 + k * 5) * U
            obj(prism('rib', rr(1.5 * U, 30 * U, .7 * U, 5, x, Y(174)), -.02, .05), sm, bevel=.015)
    br = brass()
    for px, py in ((13, 13), (307, 13), (13, 187), (307, 187), (160, 160)): screw(X(px), Y(py), -.02 if py != 160 else .18, 5.2 * U, br, random.random() * 3)
    # the label: gold leaf over red bole, rubbed through where fingers went
    L = M('leaf', .9, .3)
    laid = L.noise(1.3, 9, .6, off=2)
    gold = L.ramp(laid, [(.3, (.60, .36, .10)), (.5, (.86, .58, .20)), (.72, (.98, .76, .36))])
    p = L.xyz(); ex = L.math('ABSOLUTE', p[0]); ey = L.math('ABSOLUTE', L.math('SUBTRACT', p[1], Y(76)))
    bx = L.math('DIVIDE', ex, 140 * U); by = L.math('DIVIDE', ey, 59 * U)
    rim = L.math('POWER', L.math('MAXIMUM', bx, by), 14.)
    worn = L.ramp(L.math('ADD', L.math('MULTIPLY', rim, .52), L.noise(5, 12, .72, off=6)), [(.80, 0.), (.90, 1.)])
    seams = L.t.nodes.new('ShaderNodeTexBrick'); seams.inputs['Scale'].default_value = 1; seams.inputs['Brick Width'].default_value = 2.35; seams.inputs['Row Height'].default_value = 1.9; seams.inputs['Mortar Size'].default_value = .012; seams.inputs['Mortar Smooth'].default_value = 1
    L.link(L.pos, seams.inputs['Vector'])
    gold = L.mix(L.math('MULTIPLY', seams.outputs['Fac'], .45), gold, (.45, .22, .06))
    L.set('Base Color', L.mix(worn, gold, (.16, .035, .018)))
    L.set('Metallic', L.ramp(worn, [(0, .92), (1, 0.)])); L.set('Roughness', L.ramp(L.noise(7, 10, .7, off=1), [(.3, .24), (.7, .46)]))
    L.bump((L.noise(14, 8, .7, off=3), .22, .018), (worn, -.35, .015))
    lab = obj(prism('label', rr(280 * U, 118 * U, 7 * U, cy=Y(76)), -.01, .035), L.m, bevel=.012)
    cut(lab, prism('win', rr(170 * U, 56 * U, 28 * U, cy=Y(89)), -2, 2))
    # a brass lip round the window
    obj(ringm('lip', rr(172 * U, 58 * U, 29 * U, cy=Y(89)), rr(163 * U, 49 * U, 24.5 * U, cy=Y(89)), -.1, .085), br, bevel=.03, seg=4)
    cassette_light(); camera(0, loc=(-8.6, -6.6, 18.5), at=(0, 0, -.2), persp=56)
    bpy.context.view_layer.update()
    from mathutils import Matrix
    inv = S.camera.matrix_world.to_3x3().inverted() @ Vector((1, 0, 0))   # where the cassette's own x runs on screen
    turn = math.atan2(inv.y, inv.x) - math.radians(11)
    S.camera.rotation_euler = (S.camera.matrix_world.to_3x3() @ Matrix.Rotation(turn, 3, 'Z')).to_euler(); S.render.resolution_x = 1200; S.render.resolution_y = 900; S.render.resolution_percentage = 100
    bpy.context.view_layer.update()
    from bpy_extras.object_utils import world_to_camera_view as wc
    import json
    q = {}
    for nm, z in (('label', .036), ('reel', -.12), ('glass', .06)):
        q[nm] = [[(lambda v: [v.x * 1200, (1 - v.y) * 900])(wc(S, S.camera, Vector((X(px), Y(py), z)))) for px, py in ((0, 0), (320, 0), (320, 200), (0, 200))]][0]
    json.dump(q, open(OUT.replace('.png', '.json'), 'w')); render(1200, 900)

elif WHAT in ('reela', 'reelb'):
    R = 40 if WHAT == 'reela' else 24
    tp = M('tape', .25, .3)
    x = tp.xyz(); rad = tp.math('SQRT', tp.math('ADD', tp.math('MULTIPLY', x[0], x[0]), tp.math('MULTIPLY', x[1], x[1])))
    cmb = tp.t.nodes.new('ShaderNodeCombineXYZ'); tp.link(tp.math('MULTIPLY', rad, 46.), cmb.inputs[0])
    n = tp.t.nodes.new('ShaderNodeTexNoise'); n.inputs['Detail'].default_value = 5; n.inputs['Roughness'].default_value = .8; tp.link(cmb.outputs[0], n.inputs['Vector'])
    tp.set('Base Color', tp.ramp(n.outputs['Fac'], [(.3, (.022, .010, .006)), (.5, (.10, .045, .022)), (.72, (.20, .10, .05))]))
    tp.bump((n.outputs['Fac'], .5, .012)); tp.b.inputs['Anisotropic'].default_value = .7
    obj(ringm('pack', circ(R * U, n=128), circ(12 * U, n=128), -.3, 0), tp.m, bevel=.01)
    iv = M('ivory', 0., .38)
    iv.set('Base Color', iv.mix(iv.edge(.04), iv.mix(.9, iv.ramp(iv.noise(4, 9, .65), [(.35, (.48, .40, .28)), (.65, (.80, .73, .59))]), iv.ao(.15), 'MULTIPLY'), (.95, .90, .80)))
    iv.bump((iv.noise(30, 4), .08, .01)); iv.b.inputs['Subsurface Weight'].default_value = .15
    obj(ringm('hub', circ(13.5 * U, n=96), circ(9 * U, n=96), -.25, .05), iv.m, bevel=.022, seg=4)
    for k in range(6):
        a = math.pi / 3 * k; pts = [(r * U * math.cos(a) - s * U * math.sin(a), r * U * math.sin(a) + s * U * math.cos(a)) for r, s in ((5.4, -1.1), (9.6, -1.7), (9.6, 1.7), (5.4, 1.1))]
        obj(prism('tooth', pts, -.2, .04), iv.m, bevel=.014)
    # an even ring of light, so the turning never drags a highlight round with it
    for k in range(6): area((6 * math.cos(k * math.pi / 3), 6 * math.sin(k * math.pi / 3), 6), 70, 3, (.95, .95, 1.))
    world((.5, .6, .8), .35); camera(82 * U); render(360, 360)

elif WHAT == 'housing':
    # 16 x 9 units; corners hold within 1.3 units, so nine-slice keeps them true
    W, H = 16., 9.
    g = steel()
    o1 = rr(W - .06, H - .06, .62); o2 = rr(W - 1.2, H - 1.2, .34)
    # two mouldings and a cove, turned like a picture frame
    obj(ringm('outer', o1, rr(W - .66, H - .66, .46), -.5, .16), g, bevel=.075, seg=5)
    obj(ringm('cove', rr(W - .70, H - .70, .45), rr(W - 1.0, H - 1.0, .38), -.5, -.02), g, bevel=.05, seg=4)
    obj(ringm('bead', rr(W - .99, H - .99, .375), rr(W - 1.13, H - 1.13, .35), -.5, .06), brass(), bevel=.034, seg=5)
    obj(ringm('lip', rr(W - 1.12, H - 1.12, .35), rr(W - 1.26, H - 1.26, .31), -.7, -.16), g, bevel=.03, seg=3)
    b = brass('b2')
    for sx in (-1, 1):
        for sy in (-1, 1): screw(sx * (W / 2 - .42), sy * (H / 2 - .42), .13, .115, b, random.random() * 3)
    area((8, 10, 8), 5200, 3, (1., .85, .64)); area((-13, -7, 5), 1800, 5, (.28, .58, 1.)); area((4, 2, 18), 900, 9, (1., .9, .78)); area((2, 13, 2), 1500, 13, (1., .86, .68), sy=1.2)
    world((.22, .42, .75), .22); camera(W); render(2400, 1350)

elif WHAT == 'desk':
    # walnut, a blotter of rust-red leather tooled in gold, one warm lamp
    W, H = 24., 21.
    wd = walnut()
    k = 0; y = -H * 1.1
    while y < H * .75:
        hgt = random.uniform(3.2, 4.4)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, y + hgt / 2, -.5)); o = bpy.context.object; o.scale = (W * 1.4, hgt - .02, .8)
        b = o.modifiers.new('b', 'BEVEL'); b.width = .025; b.segments = 2; o.data.materials.append(walnut('w%d' % k, random.uniform(.75, 1.15))); k += 1; y += hgt
    lt = M('leather', 0., .42)
    v = lt.t.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 27; v.feature = 'DISTANCE_TO_EDGE'
    wob = lt.t.nodes.new('ShaderNodeVectorMath'); wob.operation = 'ADD'; nn = lt.t.nodes.new('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 6; lt.link(lt.pos, nn.inputs['Vector']); sc = lt.t.nodes.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs['Scale'].default_value = .14; lt.link(nn.outputs['Color'], sc.inputs[0]); lt.link(lt.pos, wob.inputs[0]); lt.link(sc.outputs[0], wob.inputs[1]); lt.link(wob.outputs[0], v.inputs['Vector'])
    grain = lt.ramp(v.outputs['Distance'], [(0., 0.), (.22, 1.)])
    c = lt.ramp(lt.noise(.5, 10, .65, off=5), [(.32, (.034, .0065, .004)), (.55, (.082, .016, .009)), (.75, (.135, .030, .015))])
    lt.set('Base Color', lt.mix(.45, c, grain, 'MULTIPLY'))
    lt.set('Roughness', lt.ramp(lt.noise(.8, 8, .65, off=8), [(.35, .40), (.7, .62)]))
    lt.bump((grain, .24, .014), (lt.noise(1.1, 6, .6, (1, 1, 1), 1., 3), .25, .08))
    BW, BH, BY = 19.4, 40., 9.0  # top edge at y = BY
    obj(prism('blotter', rr(BW, BH, .35, cy=BY - BH / 2), -.12, .12), lt.m, bevel=.07, seg=5)
    gf = M('tooling', .95, .28)
    gw = gf.ramp(gf.noise(3.2, 12, .75, off=4), [(.50, 0.), (.60, 1.)])
    gf.set('Base Color', gf.mix(gw, gf.ramp(gf.noise(2, 8), [(.35, (.62, .36, .10)), (.65, (.95, .68, .28))]), (.10, .024, .012))); gf.set('Metallic', gf.ramp(gw, [(0, .95), (1, 0)]))
    gf.bump((gf.noise(16, 6, .7), .25, .02))
    for inset, t in ((.42, .055), (.56, .02), (1.16, .02), (1.24, .045)):
        obj(ringm('fillet', rr(BW - 2 * inset, BH - 2 * inset, .22, cy=BY - BH / 2), rr(BW - 2 * inset - 2 * t, BH - 2 * inset - 2 * t, .2, cy=BY - BH / 2), .115, .128), gf.m, smooth=False)
    # hand-set stamps between the fillets: a lozenge and two leaves, never quite square
    def stamp(x, y, a):
        a += random.uniform(-.05, .05); ca, sa = math.cos(a), math.sin(a)
        def tr(p): return [(x + (u * ca - w * sa), y + (u * sa + w * ca)) for u, w in p]
        obj(prism('loz', tr([(-.09, 0), (0, -.15), (.09, 0), (0, .15)]), .115, .13), gf.m, smooth=False)
        for s in (-1, 1):
            leaf = [(s * (.14 + .2 * t), .085 * math.sin(math.pi * t)) for t in [i / 8 for i in range(9)]] + [(s * (.14 + .2 * t), -.085 * math.sin(math.pi * t)) for t in [i / 8 for i in range(7, 0, -1)]]
            obj(prism('leaf', tr(leaf), .115, .13), gf.m, smooth=False)
    mid = .87; n = 22
    for i in range(n): stamp(-BW / 2 + 1.7 + i * (BW - 3.4) / (n - 1), BY - mid, 0)
    for i in range(37):
        for s in (-1, 1): stamp(s * (BW / 2 - mid), BY - 1.75 - i * .76, math.pi / 2)
    area((4, 17.5, 3.2), 1500, 9, (1., .16, .06), (0, 9, 0), sy=2); area((-16.5, 12, 8.5), 9500, 2.4, (1., .70, .42), (-3, 1, 0)); area((12, -4, 9), 170, 9, (.95, .5, .36)); world((.35, .3, .4), .05)
    area((-5, -14, 15), 520, 9, (1., .62, .38), (0, -12, 0))
    camera(30, loc=(0, -4.5, 30)); S.camera.rotation_euler = (0, 0, 0); render(2560, 3200, False)

elif WHAT == 'manila':
    m = M('manila', 0., .66)
    fib = m.noise(3.2, 9, .7, (.35, 5, 1), .4); fl = m.noise(34, 4, .6, (1, 2.2, 1), .6, 3); stain = m.noise(.42, 9, .6, off=12)
    c = m.ramp(fib, [(.3, (.43, .27, .105)), (.55, (.56, .375, .165)), (.75, (.64, .45, .22))])
    c = m.mix(m.ramp(fl, [(.68, 0.), (.74, .55)]), c, (.22, .12, .045))
    c = m.mix(m.ramp(stain, [(.52, 0.), (.72, .42)]), c, (.30, .155, .05))
    m.set('Base Color', c); m.set('Roughness', m.ramp(stain, [(.3, .5), (.7, .74)]))
    crease = m.noise(.55, 3, .45, (1, 1, 1), 2.2, 7); ridge = m.math('ABSOLUTE', m.math('SUBTRACT', crease, .5))
    m.bump((fib, .10, .02), (m.ramp(ridge, [(0., 0.), (.018, 1.)]), .22, .03), (m.noise(.35, 4, .5, off=2), .55, .25))
    bpy.ops.mesh.primitive_plane_add(size=40); bpy.context.object.data.materials.append(m.m)
    area((-9, 11, 10), 2600, 3, (1., .86, .68), (0, 1, 0)); area((8, -8, 12), 330, 10, (1., .8, .7)); world((.7, .7, .8), .22)
    camera(16); render(1200, 1500, False)

elif WHAT == 'paper':
    m = M('paper', 0., .78)
    fib = m.noise(16, 6, .7, (.6, 1.6, 1), .8); fl = m.noise(60, 3, .6, (1, 3, 1), .7, 3); age = m.noise(.35, 9, .62, off=15)
    c = m.ramp(age, [(.3, (.80, .73, .585)), (.52, (.75, .655, .49)), (.74, (.58, .45, .28))])
    c = m.mix(m.ramp(fl, [(.70, 0.), (.75, .35)]), c, (.36, .26, .15))
    m.set('Base Color', m.mix(m.ramp(fib, [(.35, .14), (.6, 0.)]), c, (.6, .5, .36)))
    # folded in thirds once, then smoothed flat; a few softer crumples besides
    p = m.xyz(); folds = None
    for axis, at in ((1, 3.1), (1, -3.2), (0, .15)):
        d = m.math('ABSOLUTE', m.math('ADD', m.math('SUBTRACT', p[axis], at), m.math('MULTIPLY', m.math('SUBTRACT', m.noise(.8, 4, off=at), .5), .12)))
        e = m.ramp(d, [(0., 0.), (.045, 1.)]); folds = e if folds is None else m.math('MULTIPLY', folds, e)
    vo = m.t.nodes.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = .34; m.link(m.pos, vo.inputs['Vector'])
    m.bump((fib, .06, .02), (folds, .35, .05), (m.ramp(vo.outputs['Distance'], [(0., 0.), (.5, 1.)]), .10, .2), (m.noise(.5, 5, .5, off=4), .42, .25))
    bpy.ops.mesh.primitive_plane_add(size=40); bpy.context.object.data.materials.append(m.m)
    area((-9, 11, 10), 4300, 3, (1., .87, .70), (0, 1, 0)); area((8, -8, 12), 520, 10, (1., .9, .85)); world((.85, .8, .8), .55)
    camera(14); render(1200, 1600, False)

elif WHAT == 'clip':
    m = brass()
    w, r, h = .5, .055, 4.2
    def arc(cx, cy, rad, a0, a1, z0, z1, n=9): return [(cx + rad * math.cos(a0 + (a1 - a0) * i / n), cy + rad * math.sin(a0 + (a1 - a0) * i / n), z0 + (z1 - z0) * i / n) for i in range(n + 1)]
    pts = [(-.28, -1.1, .07), (-.28, 0, .08), (-.28, .7, .09)] + arc(0, .9, .28, math.pi, 0, .1, .1) + [(.28, .5, .1), (.28, -.6, .1)] + arc(-.06, -1.5, .34, 0, -math.pi, .1, .16) + [(-.4, -.9, .17), (-.4, .6, .2)] + arc(-.01, 1.15, .39, math.pi, 0, .2, .2) + [(.38, .6, .2), (.38, -.2, .18), (.38, -.95, .12)]
    tube('clip', pts, r, m)
    catcher(); area((-5, 7, 8), 620, 1.6, (1., .86, .66)); area((5, -3, 6), 90, 5, (1., .6, .45)); world((.6, .55, .5), .5)
    camera(4.2); render(300, 420)

elif WHAT == 'tape':
    m = M('tape', 0., .34)
    n = m.noise(2.2, 8, .65, (1, .5, 1), .6)
    m.set('Base Color', m.ramp(n, [(.3, (.50, .33, .12)), (.7, (.74, .58, .30))])); m.bump((m.noise(1.4, 5, .6, (3, .5, 1), 1.2, 4), .6, .06), (m.noise(20, 4), .08, .01))
    m.b.inputs['Coat Weight'].default_value = .6; m.b.inputs['Coat Roughness'].default_value = .2
    m.set('Alpha', m.ramp(n, [(.25, .80), (.75, .56)]))
    L, Hh = 3., .92; pts = []
    for i in range(23): pts.append((L / 2 - (.07 if i % 2 else 0) + random.uniform(-.015, .015), -Hh / 2 + Hh * i / 22))
    pts += [(-a + random.uniform(-.015, .015), b) for a, b in reversed(pts[:23])]
    obj(prism('strip', pts, .01, .02), m.m, smooth=False)
    catcher(); area((-5, 7, 8), 700, 1.6, (1., .88, .72)); world((.7, .65, .6), .6); camera(3.4); render(420, 150)

elif WHAT == 'stamp':
    wd = walnut('handle', 2.4); br = brass()
    rb = M('rubber', 0., .7, (.09, .012, .01)); rb.set('Base Color', rb.ramp(rb.noise(3, 8), [(.35, (.10, .010, .008)), (.7, (.26, .03, .02))])); rb.bump((rb.noise(20, 5), .2, .02))
    obj(prism('pad', rr(4.6, 1.75, .12), 0, .28), rb.m, bevel=.04)
    obj(prism('block', rr(4.9, 2.05, .2), .28, 1.05), wd, bevel=.11, seg=6)
    obj(prism('plate', rr(2.1, 1.5, .18), 1.05, 1.16), br, bevel=.035, seg=4)
    for sx in (-1, 1): screw(sx * .82, 0, 1.15, .13, br, random.random() * 3)
    prof = [(.62, 1.15), (.66, 1.25), (.60, 1.36), (.46, 1.42), (.44, 1.5)]
    obj(lathe('collar', prof), br, bevel=0)
    hp = []
    for i in range(41):
        t = i / 40; z = 1.48 + t * 3.1
        r = .40 + .12 * math.exp(-((t - .10) / .05) ** 2) + .26 * math.sin(math.pi * min(1, max(0, (t - .16) / .5))) ** 1.4 * (1 - t * .35) + .50 * math.exp(-((t - .84) / .16) ** 2)
        if t > .84: r = .905 * math.sqrt(max(0, 1 - ((t - .84) / .163) ** 2)) * (.40 + .50 + .0) / .905 + .004
        hp.append((max(r, .02), z))
    o = obj(lathe('handle', hp), wd); o.modifiers.new('s', 'SUBSURF').render_levels = 2
    catcher(); area((-7, 6, 17), 3300, 2.2, (1., .74, .48)); area((9, -2, 6), 320, 5, (1., .5, .32)); area((0, -10, 7), 110, 6, (1., .85, .7)); world((.4, .35, .35), .25)
    camera(9, loc=(2.2, -11.5, 17.5), at=(0, .7, 1.2), persp=66); render(900, 900)
