#!/usr/bin/env python3
"""Derive the web copy of the Golem rig for /golem.

    python scripts/build-golem-assets.py PATH/TO/rig [PATH/TO/brand]
    python scripts/build-golem-assets.py --poses PATH/TO/art/poses
    python scripts/build-golem-assets.py --thumbs PATH/TO/daat-data-golem
    python scripts/build-golem-assets.py --posters       (needs only this repo)

The rig (WebGL, one stitched figure moved by displacement fields) ships its
masters at 1512x2688 per texture, about 35 textures, ~130 MB, and loads every
one before it draws a frame. A phone arriving from YouTube cannot pay that.
This script hand-copies a lean subset into assets/golem/, the way the README
asks ("an image reaches this repo as a deliberate hand-copy"): the sources
stay in the owner's private channel folder, and nothing here fetches from it
at page load.

What it writes (everything in assets/golem/, overwriting only its own files):

  textures   cropped to the bust window CROP (master px), WebP. Her body, hair
             and halo, plus one full-figure face (dead, for the gag). No mouth
             shapes: the page never talks.
  sharp-*.webp  the close drawings of her face, one per expression in SHARP,
             laid over the figure by assets/golem/sharp.js.
  eyes/      her moving eyes: the rig's own eye module art.
  rig.json   the source rig.json trimmed to those expressions, plus "crop",
             "ext" and "sharp" for the patched loader.
  golem-rig.js  the source rig with its eye module behind it, patched (each
             patch asserted to match exactly once): textures load with cfg.ext,
             the shader samples through cfg.crop, so landmarks stay in master px
             and rig.json needs no re-measuring, and her eyes can follow a point.
  poster-*.webp, poster-pink-*.webp  stills drawn by this repo's own rig, framed
             on WINDOW, the same window golem.js rests on, so the swap lands in
             register. Also the reduced-motion image.
  og-golem.jpg  1200x630 share card cut from the channel banner.
  hebrew.json  outline paths for אמת and דעת from Frank Ruhl Hofshi Bold,
             so the page draws the words as SVG and ships no Hebrew font.

The --poses form builds only the cut-out poses (pose-*.webp) from the
channel's still pose art; --thumbs builds the four player pictures
(thumb-*.webp) from the owner's picked thumbnails; --posters renders the blue
and pink stills by driving this repo's own rig. None of the three touches the
rig files.

Needs Pillow, fontTools and Playwright's Chromium.
"""
import functools
import http.server
import json
import sys
import threading
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "golem"

CROP = (150, 60, 1362, 1400)       # x0, y0, x1, y1 in master px: halo top to hips, hair sway included
SCALE = 1
WINDOW = (356, 75, 1156, 1075)     # what the hero rests on, 800x1000 master px (4:5); golem.js repeats it
# expression on the page -> close drawing in the rig's art/picks/overhaul
SHARP = {"base": "face_tight", "smile": "face_tight_halfsmile", "laugh": "face_tight_bitelaugh",
         "blush": "face_tight_blush", "flirt": "face_tight_flirt", "half": "face_tight_half",
         "wink": "face_tight_wink", "kiss": "face_tight_kiss", "shut": "face_tight_closed"}
SHARP_RECT = [606.879, 354.491, 299.049]   # x, y, side in master px; same registration as the rig's eyes.json
SHARP_PX = 840
STILL = {"wink": False, "half": False, "shut": False, "kiss": False}   # no extra blink on these
POSTER_FACE = "smile"
POSTER_T = 3.4                     # seconds into the idle loop; between blinks, before any auto-flick


def crop_scale(src, dst, lossless=False):
    im = Image.open(src)
    im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
    im = im.crop(CROP)
    w, h = im.size
    im = im.resize((round(w * SCALE), round(h * SCALE)), Image.LANCZOS) if SCALE != 1 else im
    if im.mode == "RGBA" and not lossless:
        im = soft_edge(im)
    im.save(dst, "WEBP", quality=84, method=6, lossless=lossless, exact=True)


def soft_edge(im):
    """The matte ends in hard stairs, which show once she leans in. Pull the
    outline in by a pixel, soften it, and carry her own colour out past it, so
    no dark or pale fringe shows between the two."""
    import cv2
    import numpy as np
    a = np.array(im)
    rgb, alpha = a[..., :3].astype(np.float32), a[..., 3].astype(np.float32) / 255
    solid = cv2.erode((alpha > 0.98).astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32)
    out, seen = rgb * solid[..., None], solid.copy()
    for _ in range(8):                      # grow the solid colour outwards, a pixel or two a pass
        c, w = cv2.GaussianBlur(out, (5, 5), 0), cv2.GaussianBlur(seen, (5, 5), 0)
        new = (seen == 0) & (w > 1e-3)
        out[new] = c[new] / w[new][:, None]
        seen[new] = 1
    near = cv2.dilate((alpha < 0.98).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    keep = np.where((near & (seen > 0))[..., None], out, rgb)
    soft = np.clip((cv2.GaussianBlur(alpha, (0, 0), 2.2) - 0.5) / 0.4, 0, 1)
    edge = cv2.dilate((np.abs(cv2.GaussianBlur(alpha, (0, 0), 2.2) - alpha) > 0.01).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    alpha = np.where(edge, np.minimum(soft, 1), alpha)
    keep[(alpha == 0) & (seen == 0)] = (30, 48, 120)      # unseen pixels, one flat colour: they cost bytes otherwise
    return Image.fromarray(np.dstack([keep.clip(0, 255), alpha * 255]).astype(np.uint8), "RGBA")


# The hair-colour click gag. The hair and bangs layers already carry the mask
# the persona hue shift uses (hair.png red channel, the bangs' own alpha), so a
# new colour rides it: a hue/saturation/value change applied after hairShift,
# painted from the roots (top of the figure) to the tips by one moving front.
# Pixels above the front wear uColB (the new colour), those below still wear
# uColA. A colour is [hue turn 0..1, saturation x, value x]; [0, 1, 1] leaves
# the blue alone.
PINK_FN = """  // hair colour: front uPink (0..1) sweeps uColB over uColA from the roots down
  vec3 pinkShift(vec3 rgb, float y){
    float s = (y - 340.0) / 1080.0, e = 0.12;
    float k = clamp((uPink * (1.0 + e) - s) / e, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k);
    vec3 t = mix(uColA, uColB, k);
    if (t == vec3(0.0, 1.0, 1.0)) return rgb;
    vec3 h = rgb2hsv(rgb);
    h.x = fract(h.x + t.x); h.y = clamp(h.y * t.y, 0.0, 1.0); h.z = clamp(h.z * t.z, 0.0, 1.0);
    return hsv2rgb(h); }
  float hash(float n){"""
PINK_METHODS = """    /* hair colour: from t, sweep `to` ([hue turn, sat x, value x]) over the hair in dur s */
    tint(t, to, dur = 1.1) { (this.tintEv = this.tintEv || []).push({ t, to, dur: Math.max(1e-3, dur) }); this.tintEv.sort((a, b) => a.t - b.t); }
    _tintAt(t) {                                   // -> {a: front 0..1, from, to}
      let cur = [0, 1, 1], r = { a: 1, from: cur, to: cur };
      for (const e of this.tintEv || []) {
        if (t < e.t) break;
        const u = Math.min(1, (t - e.t) / e.dur);
        r = { a: u, from: cur, to: e.to }; cur = e.to;
      }
      return r;
    }
    /* lightning from above hits the halo at t */"""
PINK_PATCHES = [
    ("uniform vec3 uHairHSL;", "uniform vec3 uHairHSL; uniform float uPink; uniform vec3 uColA, uColB;"),
    ("  float hash(float n){", PINK_FN),
    ("if (hm > 0.0) c.rgb = mix(c.rgb, hairShift(c.rgb), hm);",
     "if (hm > 0.0) c.rgb = mix(c.rgb, pinkShift(hairShift(c.rgb), f.y), hm);"),
    ("bg.rgb = hairShift(bg.rgb);", "bg.rgb = pinkShift(hairShift(bg.rgb), fh.y);"),
    ("vec3 col = hairShift((ba.rgb * wa + bb.rgb * wb2) / w) * 0.72;",
     "vec3 col = pinkShift(hairShift((ba.rgb * wa + bb.rgb * wb2) / w), fh.y) * 0.72;"),
    ("    /* lightning from above hits the halo at t */", PINK_METHODS),
    ("gl.uniform1f(u.uFaceMix, S.em.mix);",
     "{ const tk = this._tintAt(t); gl.uniform1f(u.uPink, tk.a); gl.uniform3f(u.uColA, ...tk.from); gl.uniform3f(u.uColB, ...tk.to); } gl.uniform1f(u.uFaceMix, S.em.mix);"),
]


def patch_eyes(src):
    """The rig's eye module, plus two things a live page needs: eyes that follow
    a point (rig.watch) and a way to drop a move halfway (rig.hush)."""
    js = src.read_text(encoding="utf-8")
    subs = [
        ("const w = own ? 1 : (em.faceA === base ? 1 - em.mix : 0) + (em.faceB === base ? em.mix : 0);",
         "const free = n => ['base', 'smile', 'blush'].includes(n);\n"
         "      const w = own ? 1 : (free(em.nameA) ? 1 - em.mix : 0) + (free(em.nameB) ? em.mix : 0);"),
        ("const g = follow(D.gaze, t, [0, 0]),", "const live = !own && D.live, g = live || follow(D.gaze, t, [0, 0]),"),
        ("const turn = follow(D.turn, t, 0) * m.opts.turn,", "const turn = (live ? live[0] * 0.6 : follow(D.turn, t, 0)) * m.opts.turn,"),
        ("      rig.look = (t, v, o = {}) => {",
         "      rig.watch = v => { D.live = v; };                         // [x, y], or null to let go\n"
         "      rig.hush = t => {                                          // drop whatever she had planned after t\n"
         "        for (const k of ['gaze', 'turn', 'nod', 'tip', 'lid']) D[k] = D[k].filter(e => e.t <= t);\n"
         "        D.own = D.own.filter(o => o[0] <= t).map(([a, b]) => [a, Math.min(b, t)]);\n"
         "        put(D.lid, { t, v: null }); gaze(t, [0, 0], 0.07); turn(t, 0, 0.3); nod(t, 0, 0.25); tip(t, 0, 0.25);\n"
         "      };\n"
         "      rig.look = (t, v, o = {}) => {"),
    ]
    for old, new in subs:
        if js.count(old) != 1:
            sys.exit(f"patch_eyes: expected one '{old}', found {js.count(old)}; the module changed, re-read it")
        js = js.replace(old, new)
    return js


def patch_rig(src):
    js = src.read_text(encoding="utf-8")
    subs = [
        ("uniform vec2 uSize, uCanvas, uOffset;",
         "uniform vec2 uSize, uCanvas, uOffset; uniform vec4 uCrop;"),
        ("vec2 uv = f / uSize;", "vec2 uv = (f - uCrop.xy) / uCrop.zw;"),
        ("vec2 uv = hf / uSize;", "vec2 uv = (hf - uCrop.xy) / uCrop.zw;"),
        ("rad / uSize", "rad / uCrop.zw"),
        ("gl.uniform2f(u.uSize, ...cfg.size);",
         "gl.uniform2f(u.uSize, ...cfg.size); "
         "{ const k = cfg.crop || [0, 0, cfg.size[0], cfg.size[1]]; gl.uniform4f(u.uCrop, k[0], k[1], k[2] - k[0], k[3] - k[1]); }"),
        ("    _upload(im) {",
         "    _load(src) { return load(src.replace(/\\.png$/, this.cfg.ext || '.png')); }\n\n    _upload(im) {"),
    ]
    subs += PINK_PATCHES
    subs += [
        # the sharp expressions share the figure's own face underneath; sharp.js tells them apart by name
        ("this.faces = { base: this.tex.fig };",
         "this.faces = { base: this.tex.fig }; for (const n of (this.cfg.sharp || { faces: [] }).faces) this.faces[n] = this.tex.fig;"),
        ("return { faceA: this.faces[prev.face],", "return { nameA: prev.face, nameB: cur.face, faceA: this.faces[prev.face],"),
        ("async image(src) { return load(this.base + src); }", "async image(src) { return this._load(this.base + src); }"),
    ]
    for old, new in subs:
        n = js.count(old)
        if n != 1:
            sys.exit(f"patch_rig: expected one '{old}', found {n}; the rig changed, re-read it")
        js = js.replace(old, new)
    n = js.count("await load(this.base")
    if n < 5:
        sys.exit(f"patch_rig: expected the texture loads, found {n}")
    js = js.replace("await load(this.base", "await this._load(this.base")
    js += "\n" + patch_eyes(src.parent / "modules" / "eyes.js")
    head = ("/* Web copy of the Golem rig for daatdata.net/golem, written by\n"
            "   scripts/build-golem-assets.py. Patched to load cfg.ext textures and to\n"
            "   sample through cfg.crop (a bust crop of the masters). Edit the source rig\n"
            "   and re-run the script rather than editing this file. */\n")
    return head + js


def og_card(brand_dir):
    im = Image.open(brand_dir / "banner_2560x1440.png").convert("RGB")
    w = 2560
    h = round(w * 630 / 1200)
    top = (1440 - h) // 2
    im.crop((0, top, w, top + h)).resize((1200, 630), Image.LANCZOS).save(
        OUT / "og-golem.jpg", "JPEG", quality=84, optimize=True, progressive=True)


def hebrew(brand_dir):
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.ttLib import TTFont
    f = TTFont(brand_dir / "fonts" / "FrankRuhlHofshi-Bold.otf")
    gs, cmap = f.getGlyphSet(), f.getBestCmap()
    upm = f["head"].unitsPerEm
    asc, desc = f["hhea"].ascent, f["hhea"].descent
    out = {}
    for word in ("אמת", "דעת"):
        pen = SVGPathPen(gs)
        x = 0
        for ch in reversed(word):          # right-to-left: lay the last letter down first
            g = cmap[ord(ch)]
            gs[g].draw(TransformPen(pen, (1, 0, 0, -1, x, asc)))
            x += gs[g].width
        out[word] = {"d": pen.getCommands(), "w": x, "h": asc - desc, "upm": upm}
    (OUT / "hebrew.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")


# The four players' pictures: the owner's picked thumbnails, hosted here so
# nothing loads from YouTube before play. name -> path inside the golem repo.
THUMBS = {
    "ep01": "DD01_Sphere_That_Doesnt_Exist/thumbs/ep01-a.jpg",
    "tour": "DD00_Site_Tour/thumbs/st-a.jpg",
    "ep02": "DD02_Sirius_Connection/thumbs/ep02-b.jpg",
    "ep03": "DD03_Silence_Is_the_Signal/thumbs/ep03-c.jpg",
}


def thumbs(golem_dir):
    OUT.mkdir(parents=True, exist_ok=True)
    for name, rel in THUMBS.items():
        im = Image.open(golem_dir / rel).convert("RGB").resize((960, 540), Image.LANCZOS)
        im.save(OUT / f"thumb-{name}.webp", "WEBP", quality=80, method=6)
        print(f"thumb-{name}.webp  {(OUT / f'thumb-{name}.webp').stat().st_size / 1024:.0f} KB")


def posters():
    """The still and its pink twin, drawn by this repo's own rig: what paints
    first, and what stays for visitors who get no live rig."""
    import base64
    from playwright.sync_api import sync_playwright
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    h.log_message = lambda *a, **k: None
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    x0, y0, x1, y1 = WINDOW
    W, H = 1200, 1500
    page = f"""<!doctype html><meta charset=utf-8><body style="margin:0;background:transparent">
<canvas id=c width={W} height={H}></canvas><script src="/assets/golem/golem-rig.js"></script><script src="/assets/golem/sharp.js"></script>"""
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = b.new_page(viewport={"width": W, "height": H})
        pg.route(f"http://127.0.0.1:{srv.server_port}/_still.html",
                 lambda r: r.fulfill(body=page, content_type="text/html"))
        pg.goto(f"http://127.0.0.1:{srv.server_port}/_still.html")
        shots = pg.evaluate(f"""async () => {{
            const base = '/assets/golem/', cfg = await (await fetch(base + 'rig.json')).json();
            const c = document.getElementById('c');
            const r = await GolemRig.create(c, base, cfg);
            await r.use('sharp'); await r.use('eyes');
            const s = {W} / {x1 - x0};
            r.frame({{scale: s, offset: [{-x0} * s, {-y0} * s]}});
            r.params.gust_auto = false;
            r.emote('{POSTER_FACE}', -10);
            r.render({POSTER_T}); const blue = c.toDataURL('image/png');
            r.tint(0, [0.26, 0.88, 1.16], 0.01);
            r.render({POSTER_T}); return [blue, c.toDataURL('image/png')];
        }}""")
        b.close()
    srv.shutdown()
    import io
    for name, data in zip(("poster", "poster-pink"), shots):
        im = Image.open(io.BytesIO(base64.b64decode(data.split(",", 1)[1]))).convert("RGBA")
        for w in (920, 600):
            im.resize((w, round(w * H / W)), Image.LANCZOS).save(OUT / f"{name}-{w}.webp", "WEBP", quality=84, method=6)
    print("poster-920, poster-600, poster-pink-920, poster-pink-600")


# Still poses the page uses: name -> (output width, source file). The cut-outs
# carry stray green key-colour specks around the edges, so green-dominant
# pixels go transparent before the resize.
POSES = {"blank-sign": 640}   # the other four retired 2026-12-17; the golem repo keeps them in art/archive


def poses(src_dir):
    import numpy as np
    OUT.mkdir(parents=True, exist_ok=True)
    for name, w in POSES.items():
        a = np.array(Image.open(src_dir / f"{name}.png").convert("RGBA"))
        r, g, b = (a[..., i].astype(int) for i in range(3))
        green = (g > b + 10) & (g > r + 40)
        a[green, 3] = 0
        im = Image.fromarray(a)
        im = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
        im.save(OUT / f"pose-{name}.webp", "WEBP", quality=82, method=6)
        print(f"pose-{name}.webp  {im.size}")


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "--poses":
        return poses(Path(sys.argv[2]))
    if len(sys.argv) == 3 and sys.argv[1] == "--thumbs":
        return thumbs(Path(sys.argv[2]))
    if len(sys.argv) == 2 and sys.argv[1] == "--posters":
        return posters()
    if len(sys.argv) not in (2, 3) or sys.argv[1].startswith("--"):
        sys.exit(__doc__)
    rig, brand = Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv) == 3 else None
    a = rig / "assets"
    OUT.mkdir(parents=True, exist_ok=True)

    cfg = json.loads((rig / "rig.json").read_text(encoding="utf-8"))
    plain = cfg["emotions"]["neutral"]
    dead = cfg["emotions"]["dead"]
    # her own blue on every expression: only a visitor's poke recolours her hair
    cfg["emotions"] = {"neutral": plain, "dead": dead}
    cfg["emotions"].update({n: {**plain, "face": n, "blink": STILL.get(n, True)} for n in SHARP if n != "base"})
    cfg["sharp"] = {"faces": list(SHARP), "rect": SHARP_RECT}
    # at rest she holds nearly still; a page visitor should notice her eyes first
    cfg["motion"].update({"lean_deg": 0.2, "head_deg": 0.6, "breath_px": 4})
    cfg["mouths"] = {}
    cfg["crop"] = list(CROP)
    cfg["ext"] = ".webp"
    cfg["_doc"] = ("Web copy for /golem (scripts/build-golem-assets.py). Landmarks stay in master px; "
                   "textures hold only the crop window, scaled. " + cfg.get("_doc", ""))
    (OUT / "rig.json").write_text(json.dumps(cfg, indent=1, ensure_ascii=False), encoding="utf-8")

    # every picture of the whole figure shares one outline, so they all get the same edge
    figure = ["master", "halo", "hair", "bangs", "letters", "face_blink", "face_eyes_half", "face_dead"]
    small = ["alef", "brows_base", "brows_dead"]
    for f in figure:
        # the halo came off the master as a horseshoe; tools/build_halo_ring.py in the rig closes it
        src = a / "halo_ring.png" if f == "halo" and (a / "halo_ring.png").exists() else a / f"{f}.png"
        crop_scale(src, OUT / f"{f}.webp")
    for f in small:
        Image.open(a / f"{f}.png").save(OUT / f"{f}.webp", "WEBP", lossless=True)
    for name, f in SHARP.items():
        im = Image.open(rig.parent / "art" / "picks" / "overhaul" / f"{f}.jpeg").convert("RGB")
        im.resize((SHARP_PX, SHARP_PX), Image.LANCZOS).save(OUT / f"sharp-{name}.webp", "WEBP", quality=86, method=6)
    (OUT / "eyes").mkdir(exist_ok=True)
    Image.open(a / "eyes" / "atlas.png").save(OUT / "eyes" / "atlas.webp", "WEBP", quality=90, method=6, exact=True)
    (OUT / "eyes" / "eyes.json").write_bytes((a / "eyes" / "eyes.json").read_bytes())

    # every texture the rig will ask for, so golem.js can fetch them all at
    # once; the rig itself awaits them one by one, which ran ~25 round trips
    # end to end on a phone
    cfg["files"] = [f"{f}.webp" for f in figure + small] + [f"sharp-{n}.webp" for n in SHARP] + ["eyes/atlas.webp"]
    (OUT / "rig.json").write_text(json.dumps(cfg, indent=1, ensure_ascii=False), encoding="utf-8")

    (OUT / "golem-rig.js").write_text(patch_rig(rig / "golem-rig.js"), encoding="utf-8")
    posters()
    if brand:
        og_card(brand)
        hebrew(brand)

    live = [OUT / f for f in cfg["files"]]
    for p in live:
        print(f"{p.stat().st_size / 1024:8.1f} KB  {p.name}")
    print(f"{sum(p.stat().st_size for p in live) / 1024 / 1024:8.2f} MB  fetched to wake her")


if __name__ == "__main__":
    main()
