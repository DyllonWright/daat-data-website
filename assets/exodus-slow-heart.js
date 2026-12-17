/* Project Exodus — the slow heart: eleven chest-strap sessions, 1–11 Dec 2026.
   Reads window.EXODUS_SLOW_HEART from assets/exodus-slow-heart-data.js
   (built by scripts/build-exodus-slow-heart.py). Vanilla canvas and SVG.
     #ex-sh-mon    : a live ECG monitor, one real strip looped beat to beat
     #ex-sh-picker : eleven sessions, each button with its own trace
     #ex-sh-arc    : the chosen session against a real stretch of sleep
     #ex-sh-facts  : three facts per session
     #ex-sh-wrist  : wrist tracker against chest strap, beside the calendar
   Reduced motion: a still strip, no pulse, no draw-in; the beat sound (muted
   until pressed) keeps true timing on a timer. */
(function () {
  "use strict";
  var D = window.EXODUS_SLOW_HEART;
  var root = document.getElementById("ex-sh");
  if (!D || !root) return;

  function $(id) { return document.getElementById(id); }
  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  var NS = "http://www.w3.org/2000/svg";
  var REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var NARROW = matchMedia("(max-width: 700px)");
  var CUR = D.sessions.filter(function (x) { return x.id === D.default; })[0];
  var NIGHT = "whole";   // a visitor's own pick of night stays across sessions
  var monitorSession = null;

  /* ── beat sound: on by default, soft; the browser lets it start only
     after the visitor's first gesture on the page; it plays only while
     the monitor shows, and the button mutes it ─────────────────── */
  var Sound = (function () {
    var ac = null, on = true, seen = true, btn = $("ex-sh-snd");
    function unlock() {
      if (!on) return;
      if (!ac) { var A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A(); }
      if (ac && ac.state !== "running") ac.resume().catch(function () {});   // an iPhone also says "interrupted", after a call
    }
    // a mouse press counts as permission on the way down, a finger only once it lifts
    ["pointerdown", "pointerup", "touchend", "keydown"].forEach(function (ev) { document.addEventListener(ev, unlock, { capture: true, passive: true }); });
    btn.addEventListener("click", function () {
      on = !on; btn.setAttribute("aria-pressed", on ? "true" : "false");
      unlock();
    });
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }, { threshold: 0.25 }).observe(root.querySelector(".ex-sh-monitor"));
    }
    return { beat: function () {
      if (!on || !ac || !seen || ac.state !== "running") return;
      var t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(42, t + .12);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .22);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .25);
    } };
  })();

  /* ── monitor ─────────────────────────────────────────────── */
  (function () {
    var cv = $("ex-sh-mon"), ctx = cv.getContext("2d"), pen = $("ex-sh-pen"), pctx = pen.getContext("2d");
    var auto = !REDUCED, autoTimer = null;
    var bpmEl = $("ex-sh-bpm"), dot = $("ex-sh-dot"), clock = $("ex-sh-clock");
    var note = $("ex-sh-gap"), kindEl = $("ex-sh-kind");
    var moments = all(".ex-sh-moments button");
    function sweep() { return NARROW.matches ? 3.5 : 6; }   // seconds across the screen; the grid in exodus.css keeps the same count
    var strip, loopLen, peaks, fs, t0Session, start = performance.now(), lastIdx = -1, lastBeatAt = null, timer = null;
    var lo, hi, curKey = "low", penX = null, penY = null, live = false, raf = 0;
    function range() {
      lo = Infinity; hi = -Infinity;
      ["baseline", "low"].forEach(function (q) { (CUR.ecg[q].mv || []).forEach(function (v) { if (v < lo) lo = v; if (v > hi) hi = v; }); });
    }
    range();
    function Y(v) { var h = cv.height; return h * 0.86 - (v - lo) / (hi - lo) * h * 0.70; }   // 16% headroom above the tallest QRS
    // a session without a waveform draws beat timing only: a flat line, and one straight tick at each real R-peak
    var wave = true;
    function base() { return cv.height * 0.72; }
    function at(i) { return wave ? Y(strip[i]) : base(); }
    function tick(x) { ctx.beginPath(); ctx.moveTo(x, base()); ctx.lineTo(x, cv.height * 0.22); glow(devicePixelRatio || 1); }
    function clockText(ts) { return String(Math.floor(ts / 60)).padStart(2, "0") + ":" + String(Math.floor(ts % 60)).padStart(2, "0"); }
    function size() {
      var dpr = devicePixelRatio || 1;   // layout size, so a leaning case never skews the count
      cv.width = pen.width = Math.round(cv.offsetWidth * dpr); cv.height = pen.height = Math.round(cv.offsetHeight * dpr);
      ctx.clearRect(0, 0, cv.width, cv.height); lastIdx = -1; penX = null;
      if (REDUCED && loopLen) staticDraw();
    }
    function setMoment(k) {
      moments.forEach(function (x) { x.setAttribute("aria-pressed", x.dataset.k === k ? "true" : "false"); });
      prep(k);
      clearTimeout(autoTimer);
      if (auto && k === "early") autoTimer = setTimeout(function () { if (auto) setMoment("low"); }, 3800);   // about three baseline beats, then the practice
    }
    function replayMoments() { if (auto) setMoment("early"); else prep(curKey); }
    function flash() {
      Sound.beat();
      if (REDUCED) return;
      dot.classList.add("beat"); bpmEl.classList.add("beat");
      setTimeout(function () { dot.classList.remove("beat"); bpmEl.classList.remove("beat"); }, 110);
    }
    var WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
      "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen", "Twenty"];
    function prep(key) {
      curKey = key; var s = CUR.ecg[key === "early" ? "baseline" : "low"]; fs = s.fs_hz;
      var p = s.r_peaks, off = Math.min(40, p[0]), a = p[0] - off, b = p[p.length - 1] - off;      // splice beat to beat at the same phase
      wave = !!s.mv;
      strip = wave ? s.mv.slice(a, b) : null; loopLen = b - a;
      var kind = CUR.ecg.low.mv ? "ECG" : "beat timing";
      kindEl.textContent = kind; cv.setAttribute("aria-label", "Chest-strap " + kind + " playing in real time");
      peaks = p.slice(0, -1).map(function (x) { return x - a; });
      t0Session = s.t_start_s + a / fs;
      var rr = []; for (var i = 1; i < p.length; i++) rr.push((p[i] - p[i - 1]) / fs);
      var mean = rr.reduce(function (x, y) { return x + y; }, 0) / rr.length;
      note.textContent = key === "low"
        ? (WORDS[Math.round(s.t_start_s / 60)] || Math.round(s.t_start_s / 60)) + " minutes in: about " + mean.toFixed(1) + " seconds of quiet between beats."
        : (CUR.posture_consistent ? "The first minutes, lying still: about " : "The first minutes: about ") + mean.toFixed(1) + " seconds between beats.";
      start = performance.now(); lastIdx = -1; lastBeatAt = null; bpmEl.textContent = "––"; bpmEl.classList.add("ex-wait");
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (REDUCED) { staticDraw(); beatTimer(); }
    }
    function frame(now) {
      var el = (now - start) / 1000, n = Math.floor(el * fs), W = cv.width, H = cv.height, SW = sweep(), pxPerS = W / SW, dpr = devicePixelRatio || 1;
      var from = Math.max(lastIdx + 1, n - Math.ceil(fs * 2));      // catch up after a slow or throttled frame
      if (from > lastIdx + 1) lastBeatAt = null;                   // samples got skipped, so the next gap would read false
      ctx.lineJoin = "round";
      for (var i = from; i <= n; i++) {
        var x = ((i / fs) % SW) * pxPerS, xp = (((i - 1) / fs) % SW) * pxPerS;
        ctx.clearRect(x, 0, Math.ceil(pxPerS * 0.3), H);
        if (i > 0 && x > xp) { ctx.beginPath(); ctx.moveTo(xp, at((i - 1) % loopLen)); ctx.lineTo(x, at(i % loopLen)); glow(dpr); }
        if (!wave && peaks.indexOf(i % loopLen) >= 0) tick(x);
        if (peaks.indexOf(i % loopLen) >= 0) {
          var tb = i / fs; if (lastBeatAt != null) { bpmEl.textContent = Math.round(60 / (tb - lastBeatAt)); bpmEl.classList.remove("ex-wait"); }
          lastBeatAt = tb; flash();
        }
      }
      lastIdx = n;
      var px = ((n / fs) % SW) * pxPerS, py = at(n % loopLen);
      var pad = 30 * dpr;
      if (penX != null) pctx.clearRect(penX - pad, penY - pad, pad * 2, pad * 2);   // wipe the old dot, not the whole sheet
      penX = px; penY = py;
      pctx.beginPath(); pctx.arc(px, py, 4 * dpr, 0, 6.2832);
      pctx.fillStyle = "#ffffff"; pctx.shadowColor = "rgba(127,184,242,1)"; pctx.shadowBlur = 16 * dpr; pctx.fill();
      clock.textContent = clockText(t0Session + (n % loopLen) / fs);
      raf = live ? requestAnimationFrame(frame) : 0;
    }
    // a wide faint stroke under a bright one reads as phosphor, without a blur
    function glow(dpr) {
      ctx.strokeStyle = "rgba(90,160,235,.17)"; ctx.lineWidth = 10 * dpr; ctx.stroke();
      ctx.strokeStyle = "#b5dafc"; ctx.lineWidth = 2.6 * dpr; ctx.stroke();
    }
    function staticDraw() {
      var W = cv.width, H = cv.height, m = Math.min(loopLen, Math.floor(fs * sweep()));
      ctx.clearRect(0, 0, W, H); ctx.lineJoin = "round"; ctx.beginPath();
      for (var i = 0; i < m; i++) { var x = i / m * W; if (i) ctx.lineTo(x, at(i)); else ctx.moveTo(x, at(i)); }
      glow(devicePixelRatio || 1);
      if (!wave) peaks.forEach(function (pk) { if (pk < m) tick(pk / m * W); });
      var rr = []; for (var q = 1; q < peaks.length; q++) rr.push((peaks[q] - peaks[q - 1]) / fs);
      bpmEl.classList.remove("ex-wait");
      bpmEl.textContent = Math.round(60 / (rr.reduce(function (a, b) { return a + b; }, 0) / rr.length));
      clock.textContent = clockText(t0Session);
    }
    function beatTimer() {            // reduced motion: no drawing, but the beat sound keeps true time
      clearTimeout(timer); var k = 0;
      (function next() {
        var a = peaks[k], b = peaks[(k + 1) % peaks.length], d = (b > a ? b - a : loopLen - a + b) / fs;
        Sound.beat(); k = (k + 1) % peaks.length; timer = setTimeout(next, d * 1000);
      })();
    }
    moments.forEach(function (b) {
      b.addEventListener("click", function () { auto = false; clearTimeout(autoTimer); setMoment(b.dataset.k); });
    });
    monitorSession = function () { range(); replayMoments(); };
    var wasW = cv.offsetWidth;
    size(); addEventListener("resize", function () {
      if (cv.offsetWidth !== wasW) { wasW = cv.offsetWidth; size(); }   // a phone's address bar changes the height alone
    });
    setMoment(auto ? "early" : "low");
    // the sweep runs only while the monitor shows; its first showing starts the story from the baseline
    function run(on) {
      live = on;
      if (on && !raf) raf = requestAnimationFrame(frame);
    }
    if (!REDUCED) {
      if (window.IntersectionObserver) {
        clearTimeout(autoTimer);
        var met = false;
        new IntersectionObserver(function (es) {
          var on = es[es.length - 1].isIntersecting;
          if (on && !met) { met = true; replayMoments(); }
          run(on);
        }, { threshold: 0.2 }).observe(cv);
      } else run(true);
    }
  })();

  /* ── the case leans toward the pointer, and its glass slides ─ */
  (function () {
    var fig = root.querySelector(".ex-sh-monitor"), box = fig && fig.querySelector(".ex-case");
    if (!box || REDUCED || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    var tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    function step() {
      x += (tx - x) * .09; y += (ty - y) * .09;
      box.style.setProperty("--ry", (x * 2.6).toFixed(3) + "deg");
      box.style.setProperty("--rx", (-y * 2.2).toFixed(3) + "deg");
      box.style.setProperty("--gl", (x * -9).toFixed(2) + "%");
      raf = Math.abs(tx - x) + Math.abs(ty - y) > .004 ? requestAnimationFrame(step) : 0;
    }
    function go() { if (!raf) raf = requestAnimationFrame(step); }
    fig.addEventListener("pointermove", function (e) {
      var r = fig.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width * 2 - 1; ty = (e.clientY - r.top) / r.height * 2 - 1; go();
    });
    fig.addEventListener("pointerleave", function () { tx = ty = 0; go(); });
  })();

  /* ── the arc ─────────────────────────────────────────────── */
  var drawArc = (function () {
    var svg = $("ex-sh-arc"), animated = false;
    return function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var narrow = NARROW.matches, W = Math.max(300, Math.round(svg.clientWidth || 980)), H = narrow ? 340 : Math.round(Math.min(500, W * 0.36)), L = narrow ? 30 : 40, R = narrow ? 4 : 190, T = 20, B = narrow ? 34 : 40;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      var FS = narrow ? 13 : 15;
      function el(t, a) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); svg.appendChild(e); return e; }
      function tx(x, y, s, a) { var e = el("text", Object.assign({ x: x, y: y, fill: "#93a1b0", "font-size": FS, "font-family": "Archivo,system-ui,sans-serif" }, a || {})); e.textContent = s; return e; }
      var t = CUR.hr.t, v = CUR.hr.bpm, S = CUR.duration_s, Y0 = 36, Y1 = 86, ph = CUR.phases;
      function X(s) { return L + s / S * (W - L - R); }
      function Y(b) { return T + (Y1 - Math.max(Y0, Math.min(Y1, b))) / (Y1 - Y0) * (H - T - B); }
      var sm = [];
      for (var i = 0; i < v.length; i++) {
        var a = v.slice(Math.max(0, i - 1), i + 2).filter(function (x) { return x != null; });
        if (a.length) sm.push([t[i], a.reduce(function (x, y) { return x + y; }, 0) / a.length]);
      }
      // gold: a real stretch of my own sleep, laid over the practice on the same clock
      var ov = overlay(), ox = [], d0 = ph.during[0], dl = ph.during[1] - ph.during[0];
      if (ov) {
        ov.pts.forEach(function (p) { if (p[1] != null) ox.push([d0 + p[0] * (ov.squeeze ? dl / ov.span : 1), p[1]]); });
        ox = ox.filter(function (p) { return p[0] <= ph.during[1]; });
        var k = ov.squeeze ? 2 : 6;
        ox = ox.map(function (p, i) {
          var w = ox.slice(Math.max(0, i - k), i + k + 1).map(function (q) { return q[1]; }).sort(function (a, b) { return a - b; });
          return [p[0], w[w.length >> 1]];
        });
      }
      // the top of the scale follows the session and the gold trace: next 5 above the peak, never under 86
      var peak = Math.max.apply(null, sm.map(function (p) { return p[1]; }).concat(ox.map(function (p) { return p[1]; })));
      Y1 = Math.max(86, Math.ceil((peak + 2) / 5) * 5);
      var pts = sm.map(function (p) { return X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1); });
      [{ a: 0, b: ph.pre[1], name: "baseline" }, { a: ph.during[0], b: ph.during[1], name: "the practice", shade: 1 }, { a: ph.post[0], b: S, name: "after" }].forEach(function (p, i, arr) {
        if (p.shade) el("rect", { x: X(p.a), y: T, width: X(p.b) - X(p.a), height: H - T - B, fill: "#7fb8f2", opacity: .05 });
        if (p.a > 0) el("line", { x1: X(p.a), x2: X(p.a), y1: T, y2: H - B, stroke: "rgba(176,208,240,.3)", "stroke-dasharray": "3 5" });
        var first = i === 0, last = i === arr.length - 1;
        tx(first ? L : last ? W - R : X((p.a + p.b) / 2), H - 5, p.name, { "text-anchor": first ? "start" : last ? "end" : "middle", fill: p.shade ? "#dfe8f1" : "#93a1b0" });
      });
      for (var tk = 40; tk <= Y1; tk += 10) {
        el("line", { x1: L, x2: W - R, y1: Y(tk), y2: Y(tk), stroke: "rgba(176,208,240,.09)" });
        tx(L - 8, Y(tk) + FS * 0.35, tk, { "text-anchor": "end" });
      }
      if (ov) {
        if (ox.length) {
          el("polyline", { points: ox.map(function (p) { return X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1); }).join(" "), fill: "none", stroke: "#e3b85c", "stroke-width": 1.8, "stroke-linejoin": "round", "stroke-dasharray": ov.squeeze ? "" : "5 4", opacity: .9 });
          tx(X(d0) + 12, T + FS + 4, narrow ? ov.short : ov.label, { fill: "#e3b85c", class: "halo" });
        }
      }
      // below my average night: the deficit, shaded
      var ys = Y(D.sleep_mean_60);
      var cp = el("clipPath", { id: "ex-sh-below-sleep" }), cr = document.createElementNS(NS, "rect");
      cr.setAttribute("x", X(ph.during[0])); cr.setAttribute("y", ys); cr.setAttribute("width", X(ph.during[1]) - X(ph.during[0])); cr.setAttribute("height", H - B - ys); cp.appendChild(cr);
      el("polygon", { points: X(sm[0][0]).toFixed(1) + "," + ys.toFixed(1) + " " + pts.join(" ") + " " + X(sm[sm.length - 1][0]).toFixed(1) + "," + ys.toFixed(1), fill: "#5aa5f0", opacity: .26, "clip-path": "url(#ex-sh-below-sleep)" });
      el("line", { x1: L, x2: W - R, y1: ys, y2: ys, stroke: "#dfe8f1", "stroke-width": 1.5, "stroke-dasharray": "6 5" });
      // the steady stretch: middle third of the practice, when it held within 2 bpm
      var st = CUR.stats;
      if (st.middle_third_sd <= 2) {
        var m0 = d0 + dl / 3, m1 = d0 + 2 * dl / 3, yb = Y(Math.min(st.middle_third_mean - st.middle_third_sd, st.during_min10)) + 14;
        var lowIn = st.during_min10_t >= m0 && st.during_min10_t <= m1;
        el("path", { d: "M" + X(m0) + "," + (yb - 6) + "V" + yb + "H" + X(m1) + "V" + (yb - 6), fill: "none", stroke: "#eaf4ff", "stroke-width": 1.4 });
        tx(X((m0 + m1) / 2), yb + FS + 2, (lowIn ? "low " + st.during_min10.toFixed(1) + " · " : "") + Math.round(dl / 180) + " min at " + Math.round(st.middle_third_mean - st.middle_third_sd) + "–" + Math.round(st.middle_third_mean + st.middle_third_sd) + " bpm", { fill: "#eaf4ff", "text-anchor": "middle", "font-weight": 600, class: "halo" });
      }
      var halo = el("polyline", { points: pts.join(" "), fill: "none", stroke: "#7fb8f2", "stroke-width": 11, "stroke-linejoin": "round", opacity: .12 });
      var path = el("polyline", { points: pts.join(" "), fill: "none", stroke: "#8fc5fa", "stroke-width": narrow ? 2.4 : 3.2, "stroke-linejoin": "round" });
      // the sleep line takes its name in the margin on a wide screen, over the traces on a phone
      tx(narrow ? W - R : W - R + 12, narrow ? ys - 8 : ys + FS * 0.35, "my average night, " + D.sleep_mean_60, { fill: "#dfe8f1", class: "halo", "text-anchor": narrow ? "end" : "start" });
      el("circle", { cx: X(st.during_min10_t), cy: Y(st.during_min10), r: 7, fill: "#050506", stroke: "#ffffff", "stroke-width": 3 });
      if (!(st.middle_third_sd <= 2 && st.during_min10_t >= d0 + dl / 3 && st.during_min10_t <= d0 + 2 * dl / 3))
        tx(X(st.during_min10_t) + 11, Y(st.during_min10) + FS * 0.35, st.during_min10.toFixed(1) + " bpm", { fill: "#eaf4ff", "font-weight": 600, class: "halo" });
      if (!REDUCED && !animated && CUR.id === D.default && window.IntersectionObserver) {
        var len = path.getTotalLength(), both = [path, halo];
        both.forEach(function (n) { n.style.strokeDasharray = len; n.style.strokeDashoffset = len; });
        new IntersectionObserver(function (es, o) {
          es.forEach(function (e) {
            if (e.isIntersecting) { animated = true; both.forEach(function (n) { n.style.transition = "stroke-dashoffset 2.6s cubic-bezier(.4,0,.2,1)"; n.style.strokeDashoffset = 0; }); o.disconnect(); }
          });
        }, { threshold: .4 }).observe(svg);
      }
    };
  })();
  function overlay() {
    var O = D.overlays, o, label;
    if (NIGHT === "whole") {
      o = O.whole_night; var pts = [];
      o.t_min.forEach(function (m, i) { if (o.stage[i] !== "awake") pts.push([m * 60, o.bpm[i]]); });
      return { pts: pts, squeeze: true, span: o.t_min[o.t_min.length - 1] * 60, label: "a whole night asleep, " + o.onset_local + "–" + o.wake_local + ", squeezed to fit", short: "whole night" };
    }
    if (NIGHT === "best") { o = O.best_deepest; label = "my best night in 60: its deepest 40 minutes"; }
    else { o = O.typical_deepest; label = "a typical night: its deepest 40 minutes"; }
    return { pts: o.t.map(function (t, i) { return [t, o.bpm[i]]; }), label: label, short: NIGHT === "best" ? "best night" : "typical night", mean: o.mean, night: o.night, start: o.start_local };
  }
  function nightName(n) { var d = new Date(n + "T12:00:00"); return d.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()]; }
  function caption() {
    var o = overlay(), c = "Blue: my heart on the chest strap, " + CUR.weekday + " " + CUR.date_local + ", " + Math.round(CUR.duration_s / 60) + " minutes.";
    if (o && NIGHT === "whole") c += " Gold: my wrist tracker through the night ending " + nightName(D.overlays.whole_night.night) + ", asleep minutes only, five-minute medians, squeezed into the practice’s width.";
    else if (o) c += " Gold: my wrist tracker, the lowest-running stretch of sleep on the night ending " + nightName(o.night) + " (from " + o.start + "), averaging " + o.mean.toFixed(1) + " bpm, drawn as a one-minute median.";
    $("ex-sh-arc-cap").textContent = c;
    $("ex-sh-arc-title").textContent = "The practice against my own sleep";
  }
  function facts() {
    var st = CUR.stats, f = $("ex-sh-facts"), c = null;
    (D.cmp || []).forEach(function (r) { if (r.id === CUR.id) c = r; });
    var r1 = Math.round, dSleep = D.sleep_mean_60 - st.during_mean, dt = c ? c.during_minus_sleep_raw.typical_40 : null;
    var rows = [
      [r1(st.pre_mean) + " &rarr; " + r1(st.during_mean), CUR.posture_consistent ? "bpm, from the same-posture baseline to the practice. Chest tilt never passed " + r1(st.max_chest_tilt_deg) + "&deg;." : "bpm, from baseline to the practice, with the posture shifts noted above.", "lo"],
      [r1(dSleep) + " bpm", "below my own average asleep, across 60 nights."]
    ];
    if (dt != null) rows.push([Math.abs(dt).toFixed(1) + " bpm", (dt < 0 ? "below" : "above") + " the deepest 40 minutes of a typical night&rsquo;s sleep.", dt < 0 ? "lo" : ""]);
    f.innerHTML = rows.map(function (x) { return "<div><dt" + (x[2] ? " class=\"" + x[2] + "\"" : "") + ">" + x[0] + "</dt><dd>" + x[1] + "</dd></div>"; }).join("");
  }
  function choose(id) {
    CUR = D.sessions.filter(function (x) { return x.id === id; })[0];
    all("#ex-sh-picker button").forEach(function (b) {
      b.setAttribute("aria-pressed", +b.dataset.id === id ? "true" : "false");
      if (+b.dataset.id === id) centre(b);
    });
    var i = D.sessions.indexOf(CUR);
    all(".ex-sh-step").forEach(function (s) { var j = i + +s.dataset.step; s.disabled = j < 0 || j >= D.sessions.length; });
    var pn = $("ex-sh-posture"); pn.hidden = CUR.posture_consistent; pn.textContent = CUR.posture_consistent ? "" : CUR.posture_note;
    $("ex-sh-arc").setAttribute("aria-label", "Heart rate across the " + Math.round(CUR.duration_s / 60) + "-minute session on " + CUR.weekday + " " + CUR.date_local);
    if (monitorSession) monitorSession();
    drawArc(); caption(); facts();
  }
  function setNight(n) {
    NIGHT = n;
    all(".ex-sh-nights button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.n === n ? "true" : "false"); });
    drawArc(); caption();
  }
  all(".ex-sh-nights button").forEach(function (b) { b.addEventListener("click", function () { setNight(b.dataset.n); }); });
  (function () {
    var host = $("ex-sh-picker");
    D.sessions.forEach(function (x) {
      var b = document.createElement("button"); b.type = "button"; b.dataset.id = x.id; b.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-label", x.weekday + " " + x.date_local);
      b.innerHTML = "<span><small>" + x.weekday + "</small>" + x.date_local + "</span>";
      var svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 100 26"); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true");
      function Y(v) { return 2 + (80 - Math.max(38, Math.min(80, v))) / (80 - 38) * 22; }
      var ln = document.createElementNS(NS, "line");
      ln.setAttribute("x1", 0); ln.setAttribute("x2", 100); ln.setAttribute("y1", Y(D.sleep_mean_60)); ln.setAttribute("y2", Y(D.sleep_mean_60));
      ln.setAttribute("stroke", "#93a1b0"); ln.setAttribute("stroke-dasharray", "2 3"); ln.setAttribute("stroke-width", ".8"); ln.setAttribute("vector-effect", "non-scaling-stroke"); svg.appendChild(ln);
      var S = x.duration_s, pts = [];
      x.hr.t.forEach(function (t, i) { if (x.hr.bpm[i] != null) pts.push((t / S * 100).toFixed(1) + "," + Y(x.hr.bpm[i]).toFixed(1)); });
      var pl = document.createElementNS(NS, "polyline");
      pl.setAttribute("points", pts.join(" ")); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", "#7fb8f2"); pl.setAttribute("stroke-width", "1.6"); pl.setAttribute("vector-effect", "non-scaling-stroke"); svg.appendChild(pl);
      b.appendChild(svg); b.addEventListener("click", function () { choose(x.id); }); host.appendChild(b);
    });
    host.addEventListener("scroll", edges, { passive: true });
    all(".ex-sh-step").forEach(function (s) {
      s.addEventListener("click", function () { var x = D.sessions[D.sessions.indexOf(CUR) + +s.dataset.step]; if (x) choose(x.id); });
    });
  })();
  // the chosen session sits mid-strip; the first placement jumps, later ones glide
  var placed = false;
  function centre(b) {
    var h = b.parentNode, left = Math.max(0, h.scrollLeft + b.getBoundingClientRect().left - h.getBoundingClientRect().left - h.clientLeft - (h.clientWidth - b.offsetWidth) / 2);
    h.scrollTo({ left: left, behavior: placed ? "smooth" : "auto" }); placed = true; edges();
  }
  function edges() {   // fade a side only while more sessions wait past it
    var h = $("ex-sh-picker");
    h.classList.toggle("more-l", h.scrollLeft > 2);
    h.classList.toggle("more-r", h.scrollLeft + h.clientWidth < h.scrollWidth - 2);
  }
  choose(D.default);
  var rz; addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(drawArc, 150); });

  /* ── dotted terms: a note that opens on focus or press ───── */
  (function () {
    var T = {
      h10: "Polar H10: a single-lead ECG at the chest, 130 samples a second. Published studies use chest straps like it as the reference when they test wrist trackers. Every beat on this page comes from it.",
      still: "Flat on my back, head on a pillow, start to finish. The strap’s own motion sensor logged under 4° of tilt in any ten seconds. No change of posture explains the drop.",
      awake: "Body asleep, mind awake: eyes closed and flat on my back, as the Hemi-Sync protocol asks, the state where, by Monroe’s account, journeys out of the body begin. My eyes stayed open only for the baseline minutes before and after. Attention held, and I typed the end of the session myself. The slowdown arrived mid-practice and left the moment I stopped.",
      sleep: "My wrist tracker, 60 nights, October to December 2026, asleep only: 56 bpm on average. Through stillness it reads within 1.3 bpm of the chest strap, so the gap holds.",
      six: "1 to 11 December, same setup. Every session, practice heart rate fell 5–14 bpm below that session’s own baseline, and below my sleeping average."
    };
    var tip = $("ex-sh-tip"), txt = $("ex-sh-tip-text"), x = tip.querySelector(".ex-sh-x"), cur = null, pinned = false, returning = false;
    var HOVER = matchMedia("(hover: hover) and (pointer: fine)");
    function place(b) {
      if (NARROW.matches) { tip.style.left = ""; tip.style.top = ""; return; }
      var r = b.getBoundingClientRect(), left = Math.min(scrollX + r.left, scrollX + document.documentElement.clientWidth - 336);
      tip.style.left = Math.max(8, left) + "px"; tip.style.top = (scrollY + r.bottom + 8) + "px";
    }
    function show(b, pin) {
      if (cur && cur !== b) cur.setAttribute("aria-expanded", "false");
      cur = b; pinned = !!pin; txt.textContent = T[b.dataset.tip]; tip.hidden = false; place(b);
      b.setAttribute("aria-expanded", "true");
      if (pin && NARROW.matches) x.focus({ preventScroll: true });
    }
    function hide() { tip.hidden = true; if (cur) cur.setAttribute("aria-expanded", "false"); cur = null; pinned = false; }
    function refocus(b) { returning = true; b.focus(); returning = false; }   // focus comes home without reopening the note
    all(".ex-sh-term").forEach(function (b) {
      b.addEventListener("mouseenter", function () { if (HOVER.matches && !pinned) show(b, false); });
      b.addEventListener("mouseleave", function () { if (!pinned && cur === b) hide(); });
      b.addEventListener("focus", function () { if (!returning && b.matches(":focus-visible") && !pinned) show(b, false); });   // keyboard focus only
      b.addEventListener("blur", function () { if (!pinned && cur === b) hide(); });
      b.addEventListener("click", function (e) { e.stopPropagation(); if (cur === b && pinned) hide(); else show(b, true); });
    });
    tip.addEventListener("click", function (e) { e.stopPropagation(); });
    x.addEventListener("click", function () { var b = cur; hide(); if (b) refocus(b); });
    document.addEventListener("click", hide);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && cur) { var b = cur; hide(); refocus(b); } });
  })();

  /* ── the wrist, beside the calendar ──────────────────────── */
  (function () {
    var svg = $("ex-sh-wrist"), e = D.fid;
    if (!svg) return;
    function el(t, a) { var n = document.createElementNS(NS, t); for (var k in a) n.setAttribute(k, a[k]); svg.appendChild(n); return n; }
    var W = Math.max(300, Math.round(svg.clientWidth || 320)), H = Math.round(Math.max(170, W * 0.38)), P = 6, vals = e.h10.concat(e.fitbit).filter(function (x) { return x != null; });
    var Y0 = Math.min.apply(null, vals) - 2, Y1 = Math.max.apply(null, vals) + 2, S = e.t[e.t.length - 1];
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    function X(s) { return P + s / S * (W - 2 * P); }
    function Y(b) { return P + (Y1 - b) / (Y1 - Y0) * (H - 2 * P); }
    function line(arr, c, w, d) {
      var pts = [];
      arr.forEach(function (b, i) { if (b != null) pts.push(X(e.t[i]).toFixed(1) + "," + Y(b).toFixed(1)); });
      el("polyline", { points: pts.join(" "), fill: "none", stroke: c, "stroke-width": w, "stroke-dasharray": d || "" });
    }
    line(e.h10, "#7fb8f2", 3.2); line(e.fitbit, "#e3b85c", 1.8, "5 3");
    $("ex-sh-wrist-text").textContent = D.wristText;
  })();
})();
