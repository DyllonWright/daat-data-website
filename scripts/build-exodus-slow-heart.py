#!/usr/bin/env python3
"""Build assets/exodus-slow-heart-data.js, the numbers behind exodus.html's
"slow heart" figure: six Polar H10 sessions, 1-6 December 2026.

Reads three files that the owner's private sibling repo already prepared for
the site, and keeps only the fields the page draws:

    python scripts/build-exodus-slow-heart.py

Inputs (fitbit-meditation-data-analysis/analysis/outputs/polar/site/):
  six_sessions.json    per session: heart rate, phases, stats, two ECG strips
  sleep_overlay.json   sleep traces laid over the practice, and the
                       practice-minus-sleep comparison per session
  fidelity.json        the wrist-against-chest-strap check: one meditation
                       example and the pooled rest error
Writes dates, times, short posture notes and numbers: no names, no subject
IDs, no device serials. scan() refuses to write if any slips through.
Heart-rate series for all six sessions; ECG voltage samples (mv) for session
236 alone, its two short strips (baseline and practice). The other five
sessions carry beat timing only: R-peak positions, sample rate and length,
no waveform.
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


WAVEFORM = 236   # the one session whose ECG strips ship as voltage samples
TIMING = ["t_start_s", "fs_hz", "r_peaks", "hr_from_rr"]


def session(x):
    out = keep(x, SESSION)
    if x["id"] != WAVEFORM:
        out["ecg"] = {k: dict(keep(s, TIMING), n_samples=len(s["mv"])) for k, s in x["ecg"].items()}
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
    if any("mv" in s for x in data["sessions"] if x["id"] != WAVEFORM for s in x["ecg"].values()):
        sys.exit("refusing to write: a waveform outside session %d" % WAVEFORM)
    head = ("/* GENERATED %s by scripts/build-exodus-slow-heart.py from the owner's private\n"
            "   fitbit-meditation-data-analysis (analysis/outputs/polar/site/).\n"
            "   sessions: six Polar H10 sessions, 1-6 Dec 2026: heart rate, phases, stats,\n"
            "             and beat timing; session 236 alone keeps its two short ECG strips.\n"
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
