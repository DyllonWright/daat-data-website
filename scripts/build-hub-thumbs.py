"""Retake the twelve page captures the hub directory shows (assets/hub/thumb-<slug>.jpg).

Run it whenever a page's top section changes:

    python serve.py 8000          # in one terminal
    python scripts/build-hub-thumbs.py

It drives a headless Edge or Chrome already on the machine, captures each page
at 1280x1100, crops the 1280x800 band under the masthead, and saves a 480x300
JPEG. Needs Pillow (pip install pillow). Slugs come from index.html itself, so
a page added to the hub directory gets captured without editing this file.
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
MASTHEAD_PX = 190          # height of the masthead at 1280 wide; the crop starts under it
BROWSERS = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "google-chrome", "chromium", "chromium-browser", "msedge",
]


def find_browser():
    for b in BROWSERS:
        if os.path.isfile(b) or shutil.which(b):
            return b
    sys.exit("No Edge or Chrome found; add its path to BROWSERS.")


def slugs():
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    found = re.findall(r'src="assets/hub/thumb-([a-z0-9-]+)\.jpg"', html)
    return list(dict.fromkeys(found))


def capture(browser, slug, work):
    png = os.path.join(work, slug + ".png")
    for attempt in range(3):          # a fresh profile each try: a busy one makes the browser exit early
        profile = os.path.join(work, "profile-%s-%d" % (slug, attempt))
        subprocess.run([
            browser, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio",
            "--window-size=1280,1100", "--virtual-time-budget=8000",
            "--user-data-dir=" + profile, "--screenshot=" + png, "%s/%s" % (BASE, slug),
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120)
        if os.path.isfile(png):
            return png
        time.sleep(3)
    return None


def main():
    browser = find_browser()
    work = tempfile.mkdtemp(prefix="hub-thumbs-")
    failed = []
    for slug in slugs():
        png = capture(browser, slug, work)
        if not png:
            failed.append(slug)
            continue
        im = Image.open(png).convert("RGB")
        if min(im.getpixel((640, 60))) > 245:      # the masthead's gold mark sits here on a styled page
            failed.append(slug + " (blank page: stylesheet did not load)")
            continue
        out = os.path.join(ROOT, "assets", "hub", "thumb-%s.jpg" % slug)
        im.crop((0, MASTHEAD_PX, 1280, MASTHEAD_PX + 800)).resize((480, 300), Image.LANCZOS).save(out, quality=78, optimize=True)
        print("wrote", os.path.relpath(out, ROOT))
    shutil.rmtree(work, ignore_errors=True)
    if failed:
        sys.exit("not captured: " + ", ".join(failed))


if __name__ == "__main__":
    main()
