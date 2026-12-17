#!/usr/bin/env python3
"""Stamp every page's scripts and styles with a fingerprint of their contents.

Cloudflare tells browsers to keep assets/ for four hours, while the pages
themselves always arrive fresh. Right after a push, a returning visitor would
therefore run last week's script against today's page. `nn.js?v=2c9050a3`
changes address whenever the file changes, so the browser must fetch it.

    python scripts/stamp-assets.py            # rewrite the pages
    python scripts/stamp-assets.py --check    # say what went stale, exit 1

Run it last, before every commit that touches a script or a style.
apply-masthead.py runs it by itself. The fingerprint reads line endings as LF,
so Windows and Cloudflare agree on it. golem.js loads the rest of its folder
itself and hands them its own stamp, so its fingerprint covers the folder.
"""
import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REF = re.compile(r'((?:src|href)=")(/?assets/[^"?]+\.(?:js|css))(?:\?v=[0-9a-f]+)?(")')
FOLDER = {"assets/golem/golem.js"}
cache = {}


def digest(rel):
    if rel not in cache:
        path = ROOT / rel
        if not path.is_file():
            return None
        files = sorted(path.parent.rglob("*")) if rel in FOLDER else [path]
        h = hashlib.md5()
        for f in files:
            if f.is_file():
                data = f.read_bytes()
                h.update(data.replace(b"\r\n", b"\n") if f.suffix in (".js", ".css", ".json") else data)
        cache[rel] = h.hexdigest()[:8]
    return cache[rel]


def main():
    check, stale = "--check" in sys.argv, 0
    for page in sorted(ROOT.glob("*.html")):
        raw = page.read_bytes().decode("utf-8")

        def stamp(m):
            d = digest(m[2].lstrip("/"))
            if d is None:
                print(f"  {page.name}: {m[2]} does not exist")
                return m[0]
            return f"{m[1]}{m[2]}?v={d}{m[3]}"

        out = REF.sub(stamp, raw)
        if out != raw:
            stale += 1
            print(f"  {'stale' if check else 'stamped'} {page.name}")
            if not check:
                page.write_bytes(out.encode("utf-8"))
    if not stale:
        print("  every stamp matches its file")
    return 1 if check and stale else 0


if __name__ == "__main__":
    sys.exit(main())
