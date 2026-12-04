#!/usr/bin/env python3
"""Build assets/exodus-hr-data.js, the numbers behind exodus.html's heart charts.

Reads only from the owner's private sibling repo and one exported ECG report,
and writes dates, times and numbers: no tape titles, no journal text, no ECG
morphology or arrhythmia findings. Rerun it after a fresh Fitbit export.

    python scripts/build-exodus-hr.py [path/to/ecg_session_report.html]

Inputs (relative to this repo's parent folder):
  fitbit-meditation-data-analysis/meditation_fitbit_sync.json   stillness sessions
  fitbit-meditation-data-analysis/Fitbit/Physical Activity_GoogleData/
      heart_rate_YYYY-MM-DD.csv           intraday heart rate (stamped "Z", but
                                          local time: it matches the old JSON
                                          export sample for sample)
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
The ECG report: a UbExP "Physiological Analysis Report" HTML (Plotly, RR in
base64 float64). Its whole-session tachogram becomes 15-second bins.
"""
import base64, datetime as dt, glob, json, math, os, re, struct, sys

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
ECG_DEFAULT = os.path.expanduser("~/Downloads/session_218_run_128_DW_Meditation_HRV.html")
SLICES = 12


def slices(vals, n=SLICES):
    out = []
    for k in range(n):
        part = vals[len(vals) * k // n: len(vals) * (k + 1) // n]
        out.append(round(sum(part) / len(part)) if part else None)
    return out


def stillness():
    rows = []
    for x in json.load(open(os.path.join(SRC, "meditation_fitbit_sync.json"))):
        if not x.get("min_hr") or not x.get("curve"):
            continue
        t = x.get("start_time") or ""
        rows.append([x["date"], t if ":" in t else "", x["min_hr"], round(x["avg_hr"]),
                     x["max_hr"], [round(c) for c in x["curve"]]])
    return sorted(rows)


SAMPLE = re.compile(r"^(\d{4}-\d\d-\d\dT\d\d:\d\d):\d\dZ,([\d.]+)", re.M)


def heart(day):
    """Minute -> list of bpm for one day of the intraday CSV, or {}."""
    path = os.path.join(PAG, "heart_rate_%s.csv" % day)
    mins = {}
    if os.path.exists(path):
        for stamp, bpm in SAMPLE.findall(open(path).read()):
            mins.setdefault(stamp, []).append(round(float(bpm)))
    return mins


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
        mins = heart(day)
        for hh, mm, ap in START.findall(block):
            h = int(hh) % 12 + (12 if ap and ap.lower().startswith("p") else 0) if ap else int(hh)
            if h > 23 or int(mm) > 59:
                continue
            start = dt.datetime.strptime("%s %02d:%s" % (day, h, mm), "%Y-%m-%d %H:%M")
            keys = [(start + dt.timedelta(minutes=k)).strftime("%Y-%m-%dT%H:%M") for k in range(61)]
            raw = [b for k in keys for b in mins.get(k, [])]
            if len(raw) < 60:
                continue
            rows.append([day, start.strftime("%H:%M"), min(raw), round(sum(raw) / len(raw)), max(raw), slices(raw)])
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


def ecg(path):
    html = open(path, encoding="utf-8").read()
    traces = []
    for m in re.finditer(r'Plotly\.newPlot\(\s*"[^"]+",\s*(\[\{.*?\}\])\s*,\s*\{"template"', html, re.S):
        try:
            arr = json.loads(m.group(1))
        except ValueError:
            continue
        for t in arr:
            if t.get("name") == "RR Interval (ms)":
                b = base64.b64decode(t["y"]["bdata"])
                traces.append(list(struct.unpack("<%dd" % (len(b) // 8), b)))
    rr, phases = traces[0], traces[1:]
    ts, t = [], 0.0
    for r in rr:
        t += r / 1000
        ts.append(t)

    def offset(sub):
        for i in range(len(rr) - len(sub) + 1):
            if rr[i:i + 30] == sub[:30]:
                return i
    spans = []
    for p in phases:
        o = offset(p)
        spans.append([round(ts[o]), round(ts[o + len(p) - 1])])
    bins = []
    for k in range(math.ceil(ts[-1] / 15)):
        hs = [60000 / r for r, tt in zip(rr, ts) if k * 15 <= tt < (k + 1) * 15]
        if hs:
            bins.append([k * 15, round(sum(hs) / len(hs), 1), round(min(hs), 1), round(max(hs), 1)])
    return {"bins": bins, "phases": spans}


def main():
    still = stillness()
    still += stillness_from_journal(still[-1][0])
    data = {"wrist": still, "bike": excitation(), "daily": daily(),
            "ecg": ecg(sys.argv[1] if len(sys.argv) > 1 else ECG_DEFAULT)}
    head = ("/* GENERATED %s by scripts/build-exodus-hr.py from the owner's private\n"
            "   fitbit-meditation-data-analysis and one Polar H10 session report.\n"
            "   wrist: [date, start, low, mean, high, 12-slice curve], one stillness session each.\n"
            "   bike:  [date, start, minutes, low, mean, high, 12-slice curve, miles, kcal], one\n"
            "          logged ride each; heart fields null where the day lacks heart data.\n"
            "   daily: date -> [resting HR, overnight HRV ms].\n"
            "   ecg:   HR in 15-second bins [start s, mean, low, high] plus phase spans.\n"
            "   exodus.html alone loads it. Numbers only: no titles, no journal text. */\n"
            % dt.date.today().isoformat())
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(head + "window.EXODUS_HR=" + json.dumps(data, separators=(",", ":")) + ";\n")
    print("wrote %s: %d stillness, %d bike, %d days, %d ECG bins, %d bytes" % (
        os.path.relpath(OUT, REPO), len(data["wrist"]), len(data["bike"]), len(data["daily"]),
        len(data["ecg"]["bins"]), os.path.getsize(OUT)))


if __name__ == "__main__":
    main()
