#!/usr/bin/env python3
"""Derive the web copy of the Golem rig for /golem.

    python scripts/build-golem-assets.py PATH/TO/rig PATH/TO/brand
    python scripts/build-golem-assets.py --poses PATH/TO/art/poses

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
channel's still pose art; it leaves the rig files alone.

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


# Still poses the page uses: name -> (output width, source file). The cut-outs
# carry stray green key-colour specks around the edges, so green-dominant
# pixels go transparent before the resize.
POSES = {"blank-sign": 640, "waving": 480}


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
