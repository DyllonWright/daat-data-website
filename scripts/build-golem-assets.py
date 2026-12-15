#!/usr/bin/env python3
"""Derive the web copy of the Golem rig for /golem.

    python scripts/build-golem-assets.py PATH/TO/rig PATH/TO/brand
    python scripts/build-golem-assets.py --poses PATH/TO/art/poses
    python scripts/build-golem-assets.py --thumbs PATH/TO/daat-data-golem
    python scripts/build-golem-assets.py --pink          (needs only this repo)

The rig (WebGL, one stitched figure moved by displacement fields) ships its
masters at 1512x2688 per texture, about 35 textures, ~130 MB, and loads every
one before it draws a frame. A phone arriving from YouTube cannot pay that.
This script hand-copies a lean subset into assets/golem/, the way the README
asks ("an image reaches this repo as a deliberate hand-copy"): the sources
stay in the owner's private channel folder, and nothing here fetches from it
at page load.

What it writes (everything in assets/golem/, overwriting only its own files):

  textures   cropped to the bust window CROP (master px), scaled by SCALE,
             WebP. Seven faces only: neutral (the master), smirk, bored,
             skeptical, starstruck, smug, and dead for the gag. No mouth
             shapes: the page never talks.
  rig.json   the source rig.json with emotions trimmed to those six, mouths
             emptied, plus "crop" and "ext" for the patched loader.
  golem-rig.js  the source rig, patched in three places (each asserted to
             match exactly once): textures load with cfg.ext, and the shader
             samples through cfg.crop, so landmarks stay in master px and
             rig.json needs no re-measuring.
  poster-920.webp / poster-600.webp  a still rendered from the FULL-SIZE
             masters (headless Chromium), framed on WINDOW, the same window
             golem.js fits the live canvas to, so the swap lands in register.
             Also the reduced-motion image.
  og-golem.jpg  1200x630 share card cut from the channel banner.
  hebrew.json  outline paths for אמת and דעת from Frank Ruhl Hofshi Bold,
             so the page draws the words as SVG and ships no Hebrew font.

The --poses form builds only the cut-out poses (pose-*.webp) from the
channel's still pose art; --thumbs builds the four player pictures
(thumb-*.webp) from the owner's picked thumbnails; --pink renders the pink
posters (poster-pink-*.webp) by driving this repo's own rig. None of the three
touches the rig files.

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
SCALE = 0.75
WINDOW = (296, 70, 1216, 1220)     # what the hero shows, 920x1150 master px (4:5); golem.js repeats it
FACES = ["smirk", "bored", "skeptical", "starstruck", "smug", "dead"]
EMOTIONS = ["neutral"] + FACES
POSTER_FACE = "smirk"
POSTER_T = 3.4                     # seconds into the idle loop; between blinks, before any auto-flick


def crop_scale(src, dst, lossless=False):
    im = Image.open(src)
    im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
    im = im.crop(CROP)
    w, h = im.size
    im = im.resize((round(w * SCALE), round(h * SCALE)), Image.LANCZOS)
    im.save(dst, "WEBP", quality=84, method=6, lossless=lossless)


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
    ("gl.uniform1f(u.uFaceMix, em.mix);",
     "{ const tk = this._tintAt(t); gl.uniform1f(u.uPink, tk.a); gl.uniform3f(u.uColA, ...tk.from); gl.uniform3f(u.uColB, ...tk.to); } gl.uniform1f(u.uFaceMix, em.mix);"),
]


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
    for old, new in subs:
        n = js.count(old)
        if n != 1:
            sys.exit(f"patch_rig: expected one '{old}', found {n}; the rig changed, re-read it")
        js = js.replace(old, new)
    n = js.count("await load(this.base")
    if n < 5:
        sys.exit(f"patch_rig: expected the texture loads, found {n}")
    js = js.replace("await load(this.base", "await this._load(this.base")
    head = ("/* Web copy of the Golem rig for daatdata.net/golem, written by\n"
            "   scripts/build-golem-assets.py. Patched to load cfg.ext textures and to\n"
            "   sample through cfg.crop (a bust crop of the masters). Edit the source rig\n"
            "   and re-run the script rather than editing this file. */\n")
    return head + js


def render_poster(rig_dir, faces_cfg):
    from playwright.sync_api import sync_playwright
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(rig_dir))
    h.log_message = lambda *a, **k: None
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    x0, y0, x1, y1 = WINDOW
    W, H = x1 - x0, y1 - y0
    url = f"http://127.0.0.1:{srv.server_port}/index.html?capture&w={W}&h={H}&fit=bust"
    raw = OUT / "_poster_raw.png"
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = b.new_page(viewport={"width": W + 40, "height": H + 40})
        pg.goto(url)
        pg.wait_for_function("window.__rig", timeout=180000)
        pg.evaluate(f"""() => {{
            for (const el of [document.documentElement, document.body, document.getElementById('c')])
                el.style.background = 'transparent';
            const r = window.__rig;
            r.frame({{scale: 1, offset: [{-x0}, {-y0}]}});
            r.params.gust_auto = false;
            r.emote('{POSTER_FACE}', -10);
            r.render({POSTER_T});
        }}""")
        pg.locator("#c").screenshot(path=str(raw), omit_background=True)
        b.close()
    srv.shutdown()
    im = Image.open(raw).convert("RGBA")
    for w in (920, 600):
        im.resize((w, round(w * H / W)), Image.LANCZOS).save(OUT / f"poster-{w}.webp", "WEBP", quality=82, method=6)
    raw.unlink()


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


def pink_posters():
    """Pink twin of the poster, drawn by this repo's own rig (swept fully pink,
    same frame and moment as the blue poster) for visitors who get no live rig:
    reduced motion, Save-Data, no WebGL2."""
    import base64
    from playwright.sync_api import sync_playwright
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    h.log_message = lambda *a, **k: None
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    x0, y0, x1, y1 = WINDOW
    W, H = x1 - x0, y1 - y0
    page = f"""<!doctype html><meta charset=utf-8><body style="margin:0;background:transparent">
<canvas id=c width={W} height={H}></canvas><script src="/assets/golem/golem-rig.js"></script>"""
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = b.new_page(viewport={"width": W, "height": H})
        pg.route(f"http://127.0.0.1:{srv.server_port}/_pink.html",
                 lambda r: r.fulfill(body=page, content_type="text/html"))
        pg.goto(f"http://127.0.0.1:{srv.server_port}/_pink.html")
        data = pg.evaluate(f"""async () => {{
            const base = '/assets/golem/', cfg = await (await fetch(base + 'rig.json')).json();
            const c = document.getElementById('c');
            const r = await GolemRig.create(c, base, cfg);
            r.frame({{scale: 1, offset: [{-x0}, {-y0}]}});
            r.params.gust_auto = false;
            r.emote('{POSTER_FACE}', -10);
            r.tint(0, [0.26, 0.88, 1.16], 0.01);
            r.render({POSTER_T});
            return c.toDataURL('image/png');
        }}""")
        b.close()
    srv.shutdown()
    raw = OUT / "_pink_raw.png"
    raw.write_bytes(base64.b64decode(data.split(",", 1)[1]))
    im = Image.open(raw).convert("RGBA")
    for w in (920, 600):
        im.resize((w, round(w * H / W)), Image.LANCZOS).save(OUT / f"poster-pink-{w}.webp", "WEBP", quality=82, method=6)
    raw.unlink()
    print("poster-pink-920.webp, poster-pink-600.webp")


# Still poses the page uses: name -> (output width, source file). The cut-outs
# carry stray green key-colour specks around the edges, so green-dominant
# pixels go transparent before the resize.
POSES = {"blank-sign": 640, "waving": 640, "shrug": 640, "pointing-up": 640, "arms-crossed": 640}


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
    if len(sys.argv) == 2 and sys.argv[1] == "--pink":
        return pink_posters()
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    rig, brand = Path(sys.argv[1]), Path(sys.argv[2])
    a = rig / "assets"
    OUT.mkdir(parents=True, exist_ok=True)

    cfg = json.loads((rig / "rig.json").read_text(encoding="utf-8"))
    cfg["emotions"] = {k: cfg["emotions"][k] for k in EMOTIONS}
    cfg["mouths"] = {}
    cfg["crop"] = list(CROP)
    cfg["ext"] = ".webp"
    cfg["_doc"] = ("Web copy for /golem (scripts/build-golem-assets.py). Landmarks stay in master px; "
                   "textures hold only the crop window, scaled. " + cfg.get("_doc", ""))
    (OUT / "rig.json").write_text(json.dumps(cfg, indent=1, ensure_ascii=False), encoding="utf-8")

    for f in ["master", "halo", "hair", "bangs", "letters", "face_blink", "face_eyes_half"] + [f"face_{n}" for n in FACES]:
        crop_scale(a / f"{f}.png", OUT / f"{f}.webp")
    for f in ["alef"] + [f"brows_{n}" for n in ["base"] + FACES]:
        Image.open(a / f"{f}.png").save(OUT / f"{f}.webp", "WEBP", lossless=True)

    # every texture the rig will ask for, so golem.js can fetch them all at
    # once; the rig itself awaits them one by one, which ran ~25 round trips
    # end to end on a phone
    cfg["files"] = sorted(f.name for f in OUT.glob("*.webp") if not f.name.startswith(("poster", "og", "pose")))
    (OUT / "rig.json").write_text(json.dumps(cfg, indent=1, ensure_ascii=False), encoding="utf-8")

    (OUT / "golem-rig.js").write_text(patch_rig(rig / "golem-rig.js"), encoding="utf-8")
    render_poster(rig, cfg)
    og_card(brand)
    hebrew(brand)

    total = sum(p.stat().st_size for p in OUT.iterdir())
    for p in sorted(OUT.iterdir()):
        print(f"{p.stat().st_size / 1024:8.1f} KB  {p.name}")
    print(f"{total / 1024 / 1024:8.2f} MB  total")


if __name__ == "__main__":
    main()
