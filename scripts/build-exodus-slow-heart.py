#!/usr/bin/env python3
"""Build assets/exodus-slow-heart-data.js, the numbers behind exodus.html's
"slow heart" figure: eleven Polar H10 sessions, 1-11 December 2026.

Reads three files that the owner's private sibling repo already prepared for
the site, and keeps only the fields the page draws:

    python scripts/build-exodus-slow-heart.py

Inputs (fitbit-meditation-data-analysis/analysis/outputs/polar/site/):
  six_sessions.json    per session (the name dates from the first six): heart rate, phases, stats, two ECG strips
  sleep_overlay.json   sleep traces laid over the practice, and the
                       practice-minus-sleep comparison per session
  fidelity.json        the wrist-against-chest-strap check: one meditation
                       example and the pooled rest error
Writes dates, times, short posture notes and numbers: no names, no subject
IDs, no device serials. scan() refuses to write if any slips through.
Heart-rate series and two short ECG strips per session (baseline and
practice, 8 s each), and no other waveform.
"""
import datetime as dt, json, os, re, sys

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
SITE = os.path.join(SRC, "analysis", "outputs", "polar", "site")
OUT = os.path.join(REPO, "assets", "exodus-slow-heart-data.js")

SESSION = ["id", "date_local", "weekday", "duration_s", "posture_note", "posture_consistent",
           "hr", "phases", "stats", "ecg"]
DEEPEST = ["night", "minutes", "mean", "start_local", "t", "bpm"]
WHOLE = ["night", "onset_local", "wake_local", "t_min", "bpm", "stage"]


def load(name):
    with open(os.path.join(SITE, name), encoding="utf-8") as f:
        return json.load(f)


def keep(d, ks):
    return {k: d[k] for k in ks if k in d}


STRIP = ["t_start_s", "fs_hz", "mv", "r_peaks", "hr_from_rr"]
STRIP_MAX_S = 9   # each strip runs about 8 s; anything longer stays home


def session(x):
    out = keep(x, SESSION)
    out["ecg"] = {k: keep(x["ecg"][k], STRIP) for k in ("baseline", "low")}
    return out


def build():
    six, ov, fid = load("six_sessions.json"), load("sleep_overlay.json"), load("fidelity.json")
    m = fid["examples"]["meditation"]
    rest = next(p for p in fid["pooled"] if p["group"] == "rest" and p["lag"] == "lag0" and p["bin_s"] == 60)
    o = ov["overlays"]
    return {
        "default": six["default"],
        "sleep_mean_60": six["sleep_mean_60"],
        "sessions": [session(x) for x in six["sessions"]],
        "overlays": {"typical_deepest": keep(o["typical_deepest"], DEEPEST),
                     "best_deepest": keep(o["best_deepest"], DEEPEST),
                     "whole_night": keep(o["whole_night"], WHOLE)},
        "cmp": [keep(c, ["id", "during_minus_sleep_raw"]) for c in ov["comparison"]],
        "fid": {"t": m["t"], "h10": m["h10"], "fitbit": m["fitbit"]},
        "wristText": ("Over a week wearing both, through stillness the wrist sensor read within %.1f bpm "
                      "of the chest strap on average, minute by minute, and within 5 bpm %d%% of the time. "
                      "Four years of the calendar above rest on that sensor.")
                     % (rest["mae"], round(rest["pct_within_5"])),
    }


# anything that names a person, a subject or a device has no place in a public file
FORBIDDEN = re.compile(r"@|subject|serial|\bsub-?\d|participant|device_id|\bDW\b|Wright|Dyllon", re.I)


def scan(text):
    hits = sorted(set(FORBIDDEN.findall(text)))
    if hits:
        sys.exit("refusing to write: found %s" % ", ".join(hits))


def main():
    data = build()
    body = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    scan(body)
    for x in data["sessions"]:
        for k, st in x["ecg"].items():
            if len(st["mv"]) > st["fs_hz"] * STRIP_MAX_S:
                sys.exit("refusing to write: session %d's %s strip runs past %d s" % (x["id"], k, STRIP_MAX_S))
    head = ("/* GENERATED %s by scripts/build-exodus-slow-heart.py from the owner's private\n"
            "   fitbit-meditation-data-analysis (analysis/outputs/polar/site/).\n"
            "   sessions: eleven Polar H10 sessions, 1-11 Dec 2026: heart rate, phases, stats,\n"
            "             and two short ECG strips each (baseline, practice, 8 s).\n"
            "   overlays: real sleep traces from the wrist tracker, laid over the practice.\n"
            "   cmp:      practice minus sleep, per session.  fid: wrist against chest strap.\n"
            "   exodus.html alone loads it. Numbers only: no names, no device serials. */\n"
            % dt.date.today().isoformat())
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(head + "window.EXODUS_SLOW_HEART=" + body + ";\n")
    print("wrote %s: %d sessions, %d bytes" % (os.path.relpath(OUT, REPO), len(data["sessions"]),
                                                os.path.getsize(OUT)))


if __name__ == "__main__":
    main()
