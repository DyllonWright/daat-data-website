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
      exercise-*.json      workouts: Bike / Spinning, 20+ min, 130+ bpm mean
      heart_rate-*.json    intraday heart rate, local time, for the workout curves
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


def excitation():
    P = lambda s: dt.datetime.strptime(s, "%m/%d/%y %H:%M:%S")
    ex = []
    for f in glob.glob(os.path.join(GED, "exercise-*.json")):
        ex += json.load(open(f))
    keep = [e for e in ex if e.get("activityName") in ("Bike", "Spinning")
            and e.get("duration", 0) >= 20 * 60000 and e.get("averageHeartRate", 0) >= 130]
    rows, cache = [], {}
    for e in sorted(keep, key=lambda e: P(e["startTime"])):
        s = P(e["startTime"])
        end = s + dt.timedelta(milliseconds=e["duration"])
        hr = []
        for d in sorted({s.date(), end.date()}):
            if d not in cache:
                p = os.path.join(GED, "heart_rate-%s.json" % d)
                cache.clear()  # one or two days at a time keeps memory flat
                cache[d] = json.load(open(p)) if os.path.exists(p) else []
            hr += cache[d]
        w = [x["value"]["bpm"] for x in hr if s <= P(x["dateTime"]) < end]
        if len(w) < 60:
            continue
        rows.append([s.date().isoformat(), s.strftime("%H:%M"), round(e["duration"] / 60000),
                     min(w), round(sum(w) / len(w)), max(w), slices(w)])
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
