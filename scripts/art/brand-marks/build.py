#!/usr/bin/env python3
"""Draw the site's small brand marks from the 2026-12-17 kit (dark set).

  favicon.svg, favicon.ico (16, 32, 48)   the two Ds and the gold ring, heavier
                                          and without the globe, so they read in a tab
  apple-touch-icon.png (180)              the full profile picture
  assets/logo.png (1024)                  the full profile picture
  assets/logo-mark.png (1024, clear)      the same monogram without its ground
  assets/logo-mark-224.png                that, small, for the Horrible Ideas card

    python scripts/art/brand-marks/build.py

Needs Pillow, numpy, scipy, fonttools, brotli and resvg_py.
"""
import io
import math
import tempfile
from pathlib import Path

import numpy as np
import resvg_py
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[3]
ASSETS = ROOT / "assets"
ICE, NAVY, GOLD = "#e2f0ff", "#05080f", "#f0c98a"


def serif():
    font = TTFont(ASSETS / "fonts" / "cormorant-garamond-latin.woff2")
    font.flavor = None
    return instantiateVariableFont(font, {"wght": 600})


def favicon(font):
    glyphs = font.getGlyphSet()
    glyph = glyphs[font.getBestCmap()[ord("D")]]
    cap = font["OS/2"].sCapHeight

    def d(x, base, h):
        pen = SVGPathPen(glyphs, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
        glyph.draw(TransformPen(pen, (h / cap, 0, 0, -h / cap, x, base)))
        return pen.getCommands()

    back, front = d(4.5, 39, 34), d(23, 58, 34)
    arc = "M3 32A29 8.4 0 0 %d 61 32"
    tilt = 'transform="rotate(-20 32 32)" fill="none" stroke-linecap="round"'
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        f'<rect width="64" height="64" rx="14" fill="{NAVY}"/>'
        f'<path {tilt} stroke="{GOLD}" stroke-width="3" d="{arc % 1}"/>'
        f'<path fill="{ICE}" stroke="{ICE}" stroke-width="1.6" d="{back}"/>'
        f'<path fill="{NAVY}" stroke="{NAVY}" stroke-width="4.6" d="{front}"/>'
        f'<path fill="{ICE}" stroke="{ICE}" stroke-width="1.6" d="{front}"/>'
        f'<path {tilt} stroke="{NAVY}" stroke-width="6" d="M7 36.2A29 8.4 0 0 0 57 36.2"/>'
        f'<path {tilt} stroke="{GOLD}" stroke-width="3" d="{arc % 0}"/>'
        "</svg>\n"
    )


def raster(svg, size):
    png = bytes(resvg_py.svg_to_bytes(svg_string=svg, width=size, height=size))
    return Image.open(io.BytesIO(png)).convert("RGBA")


def monogram(font, size=1024):
    """The kit's monogram on a clear ground: the geometry of globe_pfp.py in the
    hub, with coverage kept as alpha. The globe stays opaque, dark inside its rim."""
    n, c, r = 2400, 1230, 460
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "serif.ttf"
        font.save(path)
        face = ImageFont.truetype(io.BytesIO(path.read_bytes()), 1330)

    def letter(x, base):
        im = Image.new("L", (n, n), 0)
        ImageDraw.Draw(im).text((x, base), "D", font=face, fill=255, anchor="ls")
        return np.array(im) > 127

    back, front = letter(503, 1335), letter(1053, 1915)
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    dist = np.hypot(xx - c, yy - c)
    globe = dist <= r
    t, k = math.radians(-20), r / 400
    u = (xx - c) * math.cos(t) + (yy - c) * math.sin(t)
    v = -(xx - c) * math.sin(t) + (yy - c) * math.cos(t)
    ring = abs(np.hypot(u / (820 * k), v / (215 * k)) - 1) <= 8 / (517 * k)
    z = np.sqrt(np.clip(1 - (dist / r) ** 2, 0, 1))
    x, y = (xx - c) / r, -(yy - c) / r
    pa, inc = math.radians(14), math.radians(-18)
    x2, y2 = x * math.cos(pa) + y * math.sin(pa), -x * math.sin(pa) + y * math.cos(pa)
    y3, z3 = y2 * math.cos(inc) + z * math.sin(inc), -y2 * math.sin(inc) + z * math.cos(inc)
    lat = np.degrees(np.arcsin(np.clip(y3, -1, 1)))
    lon = np.degrees(np.arctan2(x2, z3))
    grid = ((abs((lat + 90) % 10 - 5) > 4.55) | (abs((lon + 180) % 10 - 5) > 4.55)) & globe
    shade = (np.clip(1 - z, 0, 1) ** 1.9 * 0.85)[..., None]

    ice, navy, gold = (np.array(q, float) for q in ((226, 240, 255), (5, 8, 15), (240, 201, 138)))
    rgb, a = np.zeros((n, n, 3)), np.zeros((n, n))

    def lay(mask, colour):
        rgb[mask], a[mask] = colour, 255

    lay(ring & (v <= 0), gold)
    lay(back, ice)
    lay(globe, navy)
    rgb[globe] = (rgb * (1 - shade) + ice * shade)[globe]
    rgb[grid] = rgb[grid] * 0.82 + ice * 0.18
    lay(globe & (dist >= r - 9), ice)
    lay(front, ice)
    near = ring & (v > 0)
    lay(ndimage.binary_dilation(near, iterations=9) & (back | front | globe), navy)
    lay(near, gold)

    # Premultiply before shrinking, so the clear ground leaves no dark fringe.
    half = math.ceil(max(abs(np.argwhere(a > 0) - c).max(0))) + 12
    box = (c - half, c - half, c + half, c + half)
    prem = np.dstack([rgb * (a / 255)[..., None], a])
    ch = [Image.fromarray(prem[..., i].astype(np.float32)).crop(box).resize((size, size), Image.BOX)
          for i in range(4)]
    out = np.dstack([np.array(i) for i in ch])
    out[..., :3] /= np.maximum(out[..., 3:] / 255, 1e-6)
    return Image.fromarray(np.clip(out, 0, 255).round().astype(np.uint8), "RGBA")


def main():
    font = serif()
    svg = favicon(font)
    (ROOT / "favicon.svg").write_text(svg, encoding="utf-8", newline="\n")
    icons = [raster(svg, s) for s in (48, 32, 16)]
    icons[0].save(ROOT / "favicon.ico", sizes=[(48, 48), (32, 32), (16, 16)], append_images=icons[1:])

    full = Image.open(ASSETS / "brand" / "dark" / "1-youtube-profile-picture.png").convert("RGB")
    full.save(ASSETS / "logo.png", optimize=True)
    full.resize((180, 180), Image.LANCZOS).save(ROOT / "apple-touch-icon.png", optimize=True)

    mark = monogram(font)
    mark.save(ASSETS / "logo-mark.png", optimize=True)
    mark.resize((224, 224), Image.LANCZOS).save(ASSETS / "logo-mark-224.png", optimize=True)


if __name__ == "__main__":
    main()
