#!/usr/bin/env python3
"""Refresh the download counts on techne.html from Obsidian's own registry.

Obsidian publishes every community plugin's running download total in
obsidianmd/obsidian-releases → community-plugin-stats.json (about 3 MB, so
the page bakes the numbers in rather than fetching that file per visit).

Each plugin panel carries data-store="<plugin id>" and data-downloads="<n>".
This script rewrites, for every such panel:
  - data-downloads
  - the "<n> downloads" text inside its .tk-dl span
and the intro's #tk-total figure plus its data-asof date and "as of" line.

    python scripts/refresh-plugin-downloads.py          # rewrite in place
    python scripts/refresh-plugin-downloads.py --check  # print, change nothing
"""
import datetime
import json
import re
import sys
import urllib.request
from pathlib import Path

STATS = "https://raw.githubusercontent.com/obsidianmd/obsidian-releases/master/community-plugin-stats.json"
PAGE = Path(__file__).resolve().parent.parent / "techne.html"


def main() -> int:
    check = "--check" in sys.argv
    req = urllib.request.Request(STATS, headers={"User-Agent": "techne-download-refresh"})
    with urllib.request.urlopen(req, timeout=60) as r:
        stats = json.load(r)

    html = PAGE.read_text(encoding="utf8")
    total = 0

    def panel(m: re.Match) -> str:
        nonlocal total
        pid, old = m.group(1), m.group(2)
        n = int(stats.get(pid, {}).get("downloads", old))
        total += n
        print(f"{pid:32} {int(old):>7,} -> {n:>7,}")
        return m.group(0).replace(f'data-downloads="{old}"', f'data-downloads="{n}"')

    html = re.sub(r'data-store="([^"]+)" data-downloads="(\d+)"', panel, html)

    # each panel's visible count follows its own data-downloads attribute
    def visible(m: re.Match) -> str:
        n = int(m.group(1))
        return re.sub(r'<span class="tk-dl">[\d,]+ downloads</span>',
                      f'<span class="tk-dl">{n:,} downloads</span>', m.group(0), count=1)

    html = re.sub(r'data-downloads="(\d+)">.*?</p>', visible, html, flags=re.S)

    today = datetime.date.today()
    nice = f"{today.day} {today:%B %Y}"
    html = re.sub(r'<b id="tk-total" data-asof="[\d-]+">[\d,]+</b> times so far, as of [^.]+\.',
                  f'<b id="tk-total" data-asof="{today.isoformat()}">{total:,}</b> times so far, as of {nice}.', html)
    print(f"{'total':32} {total:>17,}  (as of {nice})")

    if not check:
        PAGE.write_text(html, encoding="utf8", newline="\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
