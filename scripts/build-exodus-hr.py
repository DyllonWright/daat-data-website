#!/usr/bin/env python3
"""Build assets/exodus-hr-data.js, the numbers behind exodus.html's heart charts.

Reads only from the owner's private sibling repo, and writes dates, times
and numbers: no tape titles, no journal text. Rerun it after a fresh Fitbit
export. The chest-strap sessions come from scripts/build-exodus-slow-heart.py.

    python scripts/build-exodus-hr.py                read new start times from the journal
    python scripts/build-exodus-hr.py --no-journal   read them from the chest strap instead

Inputs (relative to this repo's parent folder):
  fitbit-meditation-data-analysis/meditation_fitbit_sync.json   stillness sessions
  fitbit-meditation-data-analysis/Fitbit/Physical Activity_GoogleData/
      heart_rate_YYYY-MM-DD.csv           intraday heart rate, stamped "Z", and
                                          true UTC (checked 2026-12-17, see CLOCK)
      daily_resting_heart_rate.csv        resting HR per day
      daily_heart_rate_variability.csv    overnight HRV per day
  (a Google Health takeout, merged flat into those folders)
The owner's live journal vault (~/My Drive*/Revelations/Grimoire, or set
EXODUS_JOURNAL): for days past the repo's journal copy, only the start times
under each note's "Daily Meditation" heading get read.
The owner's training log, "Gym Stuff.xlsx" (found under ~/My Drive*/, or set
EXODUS_GYM_SHEET): only its date and Bike columns get read. A Bike entry such
as "16.59 mile, 1032 cal, 45 min, 13" marks a ride; the builder finds that
ride's window in the day's raw heart rate. The tracker's own exercise labels
proved unreliable (rides logged as Treadmill, Weights, Walk, or nothing).
Needs openpyxl.

CLOCK. The journal, the training log and the page all speak Huntsville time;
the heart-rate files speak UTC. heart() converts, and nothing else should.
Until 2026-12-17 this script read the files as local time, so every stillness
curve showed the hours 5 or 6 before the session, many of them asleep. The
test that settled it: in every month from 2023-09 to 2026-12 the drop from
before a session to during it peaks at +5 h in summer and +6 h in winter, and
vanishes at +0. The sibling repo's meditation_fitbit_sync.json carries the
same error, so only its dates and start times get used here, never its heart
numbers.
"""
import datetime as dt, glob, json, os, re, sys
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
def _find_src():
    # a git worktree sits a few folders deeper than the checkout, so walk up
    # until the sibling repo appears; EXODUS_FITBIT_SRC overrides the search
    if os.environ.get("EXODUS_FITBIT_SRC"):
        return os.environ["EXODUS_FITBIT_SRC"]
    d = REPO
    while os.path.dirname(d) != d:
        d = os.path.dirname(d)
        cand = os.path.join(d, "fitbit-meditation-data-analysis")
        if os.path.isdir(cand):
            return cand
    sys.exit("fitbit-meditation-data-analysis not found beside this repo; set EXODUS_FITBIT_SRC")


SRC = _find_src()
PAG = os.path.join(SRC, "Fitbit", "Physical Activity_GoogleData")
OUT = os.path.join(REPO, "assets", "exodus-hr-data.js")
SLICES = 12
LOCAL = ZoneInfo("America/Chicago")


def slices(vals, n=SLICES):
    out = []
    for k in range(n):
        part = vals[len(vals) * k // n: len(vals) * (k + 1) // n]
        out.append(round(sum(part) / len(part)) if part else None)
    return out


def stillness():
    """The journal's sessions, dates and start times from the sibling repo;
    the heart numbers come fresh from the raw files."""
    rows = []
    for x in json.load(open(os.path.join(SRC, "meditation_fitbit_sync.json"))):
        if ":" in (x.get("start_time") or ""):
            rows.append(window(x["date"], x["start_time"]))
    return sorted(r for r in rows if r)


SAMPLE = re.compile(r"^(\d{4}-\d\d-\d\dT\d\d:\d\d):\d\dZ,([\d.]+)", re.M)
_days = {}


def heart(day):
    """Local minute -> list of bpm for one local day, or {}. A local day spans
    two of the UTC files."""
    if day not in _days:
        mins, nxt = {}, (dt.date.fromisoformat(day) + dt.timedelta(days=1)).isoformat()
        for d in (day, nxt):
            path = os.path.join(PAG, "heart_rate_%s.csv" % d)
            if not os.path.exists(path):
                continue
            local = {}
            for stamp, bpm in SAMPLE.findall(open(path).read()):
                if stamp not in local:
                    utc = dt.datetime.fromisoformat(stamp).replace(tzinfo=dt.timezone.utc)
                    local[stamp] = utc.astimezone(LOCAL).strftime("%Y-%m-%dT%H:%M")
                if local[stamp][:10] == day:
                    mins.setdefault(local[stamp], []).append(round(float(bpm)))
        _days[day] = mins
    return _days[day]


def _find_sheet():
    if os.environ.get("EXODUS_GYM_SHEET"):
        return os.environ["EXODUS_GYM_SHEET"]
    hits = glob.glob(os.path.join(os.path.expanduser("~"), "My Drive*", "Gym Stuff.xlsx"))
    if not hits:
        sys.exit("Gym Stuff.xlsx not found under ~/My Drive*; set EXODUS_GYM_SHEET")
    return hits[0]


def rides():
    """Bike rides from the training log: date -> (minutes, miles, calories).
    Only the date and Bike columns get read; every other column stays put."""
    import openpyxl
    ws = openpyxl.load_workbook(_find_sheet(), read_only=True, data_only=True).worksheets[0]
    rows = ws.iter_rows(values_only=True)
    col = list(next(rows)).index("Bike")
    out = {}
    for r in rows:
        if not r or not hasattr(r[0], "year") or r[col] in (None, ""):
            continue
        v = str(r[col]).lower()
        if "cal" not in v or not ("mile" in v or "spm" in v) or "walk" in v:
            continue
        num = lambda pat: (re.search(pat, v) or [None, None])[1]
        out[r[0].date().isoformat()] = (int(num(r"(\d+)\s*min") or 30),
                                        num(r"([\d.]+)\s*mile"), num(r"(\d+)\s*cal"))
    return out


START = re.compile(r"start\s*time\**\s*[:\-–]?\**\s*(\d{1,2}):?(\d{2})\s*([ap]\.?m\.?)?", re.I)


def _find_vault():
    if os.environ.get("EXODUS_JOURNAL"):
        return os.environ["EXODUS_JOURNAL"]
    hits = glob.glob(os.path.join(os.path.expanduser("~"), "My Drive*", "Revelations", "Grimoire"))
    return hits[0] if hits else None


def stillness_from_journal(after):
    """Stillness sessions the journal copy in the Fitbit repo has not reached
    yet, read from the live vault: only the start times inside each note's
    "Daily Meditation" section. No journal text leaves the vault. Each session
    takes the same window the repo's own sync uses: start + 1 hour, in 12
    slices."""
    vault = _find_vault()
    if not vault:
        return []
    rows = []
    for path in sorted(glob.glob(os.path.join(vault, "**", "20??-??-??.md"), recursive=True)):
        day = os.path.basename(path)[:10]
        if day <= after:
            continue
        text = open(path, encoding="utf-8", errors="replace").read()
        m = re.search(r"^#+\s*_?Daily Meditation_?\s*$", text, re.M | re.I)
        if not m:
            continue
        nxt = re.search(r"^###\s", text[m.end():], re.M)
        block = text[m.end(): m.end() + nxt.start()] if nxt else text[m.end():]
        for hh, mm, ap in START.findall(block):
            h = int(hh) % 12 + (12 if ap and ap.lower().startswith("p") else 0) if ap else int(hh)
            if h > 23 or int(mm) > 59:
                continue
            row = window(day, "%02d:%s" % (h, mm))
            if row:
                rows.append(row)
    return sorted(rows)


def window(day, start):
    """One hour of raw wrist heart rate from a start time, as a stillness row."""
    t0 = dt.datetime.strptime(day + " " + start, "%Y-%m-%d %H:%M")
    raw = []
    for k in range(61):
        key = (t0 + dt.timedelta(minutes=k)).strftime("%Y-%m-%dT%H:%M")
        raw += heart(key[:10]).get(key, [])
    return [day, start, min(raw), round(sum(raw) / len(raw)), max(raw), slices(raw)] if len(raw) >= 60 else None


def stillness_without_journal(after):
    """--no-journal: keep the start times the page already publishes, then add the
    later sessions from the chest strap's own start times. The vault stays shut."""
    text = open(OUT, encoding="utf-8").read()
    old = json.loads(text[text.index("EXODUS_HR=") + 10:].rstrip().rstrip(";"))["wrist"]
    rows = [r for r in (window(x[0], x[1]) for x in old if x[0] > after and x[1]) if r]
    last = max(r[0] for r in old)
    strap = json.load(open(os.path.join(SRC, "analysis", "outputs", "polar", "site", "six_sessions.json"), encoding="utf-8"))
    strap = strap["sessions"] if isinstance(strap, dict) else strap
    for x in (strap.values() if isinstance(strap, dict) else strap):
        year = max(old)[0][:4]
        day = dt.datetime.strptime(x["date_local"] + " " + year, "%d %b %Y").date().isoformat()
        if day > last:
            row = window(day, x["start_local_hhmm"])
            if row:
                rows.append(row)
    return sorted(rows)


def excitation():
    """One row per logged ride: the day's hardest stretch of the logged
    length, read from the raw intraday heart rate (minute means, a sliding
    window). A ride whose day holds too little heart data keeps its log
    entry and no curve."""
    global LAST_HEART
    LAST_HEART = max(os.path.basename(p)[11:21] for p in glob.glob(os.path.join(PAG, "heart_rate_2*.csv")))
    rows = []
    for day, (minutes, miles, cal) in sorted(rides().items()):
        mins = heart(day)
        t = sorted(dt.datetime.strptime(k, "%Y-%m-%dT%H:%M") for k in mins)
        best = None
        for i, start in enumerate(t):
            j = i
            while j + 1 < len(t) and t[j + 1] < start + dt.timedelta(minutes=minutes):
                j += 1
            if j - i + 1 < minutes * 0.6:
                continue
            keys = [x.strftime("%Y-%m-%dT%H:%M") for x in t[i:j + 1]]
            mean = sum(sum(mins[k]) / len(mins[k]) for k in keys) / len(keys)
            if not best or mean > best[0]:
                best = (mean, start, keys)
        log = [float(miles) if miles else None, int(cal) if cal else None]
        if not best:
            if day <= LAST_HEART:
                rows.append([day, "", minutes, None, None, None, None] + log)
            continue
        raw = [b for k in best[2] for b in mins[k]]
        rows.append([day, best[1].strftime("%H:%M"), minutes, min(raw), round(sum(raw) / len(raw)),
                     max(raw), slices(raw)] + log)
    return rows


def daily():
    import csv
    out = {}
    for name, col, k in (("daily_resting_heart_rate.csv", "beats per minute", 0),
                         ("daily_heart_rate_variability.csv", "average heart rate variability milliseconds", 1)):
        for r in csv.DictReader(open(os.path.join(PAG, name))):
            v = float(r[col] or 0)
            if v:
                out.setdefault(r["timestamp"][:10], [None, None])[k] = round(v)
    return dict(sorted(out.items()))


def main():
    still = stillness()
    later = stillness_without_journal if "--no-journal" in sys.argv else stillness_from_journal
    still += later(still[-1][0])
    data = {"wrist": still, "bike": excitation(), "daily": daily()}
    head = ("/* GENERATED %s by scripts/build-exodus-hr.py from the owner's private\n"
            "   fitbit-meditation-data-analysis.\n"
            "   wrist: [date, start, low, mean, high, 12-slice curve], one stillness session each.\n"
            "   bike:  [date, start, minutes, low, mean, high, 12-slice curve, miles, kcal], one\n"
            "          logged ride each; heart fields null where the day lacks heart data.\n"
            "   daily: date -> [resting HR, overnight HRV ms].\n"
            "   exodus.html alone loads it. Numbers only: no titles, no journal text. */\n"
            % dt.date.today().isoformat())
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(head + "window.EXODUS_HR=" + json.dumps(data, separators=(",", ":")) + ";\n")
    print("wrote %s: %d stillness, %d bike, %d days, %d bytes" % (
        os.path.relpath(OUT, REPO), len(data["wrist"]), len(data["bike"]), len(data["daily"]),
        os.path.getsize(OUT)))


if __name__ == "__main__":
    main()
