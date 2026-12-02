#!/usr/bin/env python3
"""Refresh the download counts on techne.html from Obsidian's own registry.

Obsidian publishes every community plugin's running download total in
obsidianmd/obsidian-releases → community-plugin-stats.json (about 3 MB, so
the page bakes the numbers in rather than fetching that file per visit).

Each plugin panel carries data-store="<plugin id>" and data-downloads="<n>".
This script rewrites, for every such panel, then sorts the list rows and
panels most-downloaded first:
  - data-downloads
  - the "<n> downloads" text inside its .tk-dl span
and the intro's #tk-total figure plus its data-asof date and "as of" line.

    python scripts/refresh-plugin-downloads.py          # rewrite in place
    python scripts/refresh-plugin-downloads.py --check  # print, change nothing
    python scripts/refresh-plugin-downloads.py --json downloads.json
                                                       # write counts only (the daily job)
"""
import datetime
import json
import re
import sys
import urllib.request
from pathlib import Path

STATS = "https://raw.githubusercontent.com/obsidianmd/obsidian-releases/master/community-plugin-stats.json"
PAGE = Path(__file__).resolve().parent.parent / "techne.html"


def sort_by_downloads(html: str) -> str:
    """Order the list rows and the panels most-downloaded first.

    A panel without data-downloads (a tool outside the store) sorts last,
    and ties keep their current order. The first row opens by default."""
    counts = {pid: int(n) for pid, n in re.findall(
        r'<article class="tk-plug" id="tk-([^"]+)"[^>]*?data-downloads="(\d+)"', html)}

    def key(pid: str) -> int:
        return -counts.get(pid, -1)

    rows = re.findall(r'[ \t]*<li class="tk-row" data-id="([^"]+)">.*?</li>\n', html)
    row_text = {m.group(1): m.group(0) for m in re.finditer(
        r'[ \t]*<li class="tk-row" data-id="([^"]+)">.*?</li>\n', html)}
    block = re.search(r'((?:[ \t]*<li class="tk-row" data-id="[^"]+">.*?</li>\n)+)', html)
    html = html.replace(block.group(1), "".join(row_text[p] for p in sorted(rows, key=key)))

    arts = {m.group(1): m.group(0) for m in re.finditer(
        r'[ \t]*<article class="tk-plug" id="tk-([^"]+)".*?</article>\n\n?', html, flags=re.S)}
    first = min(html.index(a) for a in arts.values())
    last = max(html.index(a) + len(a) for a in arts.values())
    ordered = [arts[p].rstrip("\n") + "\n\n" for p in sorted(arts, key=key)]
    html = html[:first] + "".join(ordered) + html[last:]
    print("order: " + ", ".join(sorted(arts, key=key)))
    return html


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

    html = sort_by_downloads(html)

    today = datetime.date.today()
    nice = f"{today.day} {today:%B %Y}"
    html = re.sub(r'<b id="tk-total" data-asof="[\d-]+">[\d,]+</b>',
                  f'<b id="tk-total" data-asof="{today.isoformat()}">{total:,}</b>', html)
    html = re.sub(r'<span id="tk-asof">[^<]+</span>', f'<span id="tk-asof">{nice}</span>', html)
    print(f"{'total':32} {total:>17,}  (as of {nice})")

    if "--json" in sys.argv:
        # The daily workflow's mode: the page stays untouched and a tiny file
        # goes to the stats branch, which assets/techne.js reads on load.
        out = Path(sys.argv[sys.argv.index("--json") + 1])
        ids = re.findall(r'data-store="([^"]+)" data-downloads="(\d+)"', html)
        out.write_text(json.dumps({
            "asof": today.isoformat(),
            "total": total,
            "plugins": {pid: int(n) for pid, n in ids},
        }, indent=1) + "\n", encoding="utf8")
        print(f"wrote {out}")
    elif not check:
        PAGE.write_text(html, encoding="utf8", newline="\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
