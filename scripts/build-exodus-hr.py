#!/usr/bin/env python3
"""Build assets/exodus-hr-data.js, the numbers behind exodus.html's heart charts.

Reads only from the owner's private sibling repo and one exported ECG report,
and writes dates, times and numbers: no tape titles, no journal text, no ECG
morphology or arrhythmia findings. Rerun it after a fresh Fitbit export.

    python scripts/build-exodus-hr.py [path/to/ecg_session_report.html]

Inputs (relative to this repo's parent folder):
  fitbit-meditation-data-analysis/meditation_fitbit_sync.json   stillness sessions
  fitbit-meditation-data-analysis/fitbit_daily_stats.json       resting HR, HRV
  fitbit-meditation-data-analysis/Fitbit/Global Export Data/
      heart_rate-*.json    intraday heart rate, local time. Excitation sessions come
                           straight from it (20+ min held high), because the
                           tracker's exercise labels proved unreliable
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
GED = os.path.join(SRC, "Fitbit", "Global Export Data")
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


SAMPLE = re.compile(r'"dateTime" : "(\d\d/\d\d/\d\d \d\d:\d\d):\d\d",\s*"value" : \{\s*"bpm" : (\d+)')


def excitation():
    """Find excitation sessions in the raw intraday heart rate, whatever the
    tracker logged them as (Bike, Spinning, Treadmill, Walk, or nothing).

    Per day: average each minute; a session opens on a minute at 130+, stays
    open while minutes hold 120+ (gaps of up to two quiet minutes allowed),
    and counts when it lasts 20+ minutes at a 140+ mean.
    """
    rows = []
    for path in sorted(glob.glob(os.path.join(GED, "heart_rate-*.json"))):
        mins = {}
        for stamp, bpm in SAMPLE.findall(open(path).read()):
            mins.setdefault(stamp, []).append(int(bpm))
        if not mins:
            continue
        keys = sorted(mins, key=lambda k: dt.datetime.strptime(k, "%m/%d/%y %H:%M"))
        t = [dt.datetime.strptime(k, "%m/%d/%y %H:%M") for k in keys]
        m = [sum(mins[k]) / len(mins[k]) for k in keys]
        i = 0
        while i < len(m):
            if m[i] < 130:
                i += 1
                continue
            j, last, gap = i, i, 0
            while j + 1 < len(m) and (t[j + 1] - t[last]).total_seconds() <= 180:
                j += 1
                if m[j] >= 120:
                    last, gap = j, 0
                else:
                    gap += 1
                    if gap > 2:
                        break
            span = (t[last] - t[i]).total_seconds() / 60 + 1
            raw = [b for k in keys[i:last + 1] for b in mins[k]]
            if span >= 20 and sum(m[i:last + 1]) / (last + 1 - i) >= 140:
                rows.append([t[i].date().isoformat(), t[i].strftime("%H:%M"), round(span),
                             min(raw), round(sum(raw) / len(raw)), max(raw), slices(raw)])
            i = last + 1
    return rows


def daily():
    s = json.load(open(os.path.join(SRC, "fitbit_daily_stats.json")))
    return {k: [round(v["rhr"]) if v.get("rhr") else None, round(v["hrv"]) if v.get("hrv") else None]
            for k, v in sorted(s.items()) if v.get("rhr") or v.get("hrv")}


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
    data = {"wrist": stillness(), "bike": excitation(), "daily": daily(),
            "ecg": ecg(sys.argv[1] if len(sys.argv) > 1 else ECG_DEFAULT)}
    head = ("/* GENERATED %s by scripts/build-exodus-hr.py from the owner's private\n"
            "   fitbit-meditation-data-analysis and one Polar H10 session report.\n"
            "   wrist: [date, start, low, mean, high, 12-slice curve], one stillness session each.\n"
            "   bike:  [date, start, minutes, low, mean, high, 12-slice curve], one workout each.\n"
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
