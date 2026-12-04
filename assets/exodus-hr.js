/* Project Exodus — three heart charts, vanilla SVG, no library.
   Reads window.EXODUS_HR from assets/exodus-hr-data.js.
     #ex-ecg  : one chest-strap ECG session in 15-second bins, phases shaded.
     #ex-cal  : a calendar of both practices, each day split in two (stillness
                left, excitation right); a day opens both curves, resting
                heart rate and overnight HRV.
     #ex-hrv  : overnight HRV across the whole record, month by month.
   Pointer, touch and arrow keys all move the readouts. */
(function () {
  "use strict";
  var D = window.EXODUS_HR;
  if (!D) return;
  var NS = "http://www.w3.org/2000/svg";
  var GOLD = "#c9a24b", BRIGHT = "#e8c887", INK = "#f2ead9", DIM = "#b8ae9a", FAINT = "#8a8171", EMBER = "#ff7060", TEAL = "#6f9ac4";
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(parent, x, y, s, attrs) {
    var a = { x: x, y: y, fill: FAINT, "font-size": 11, "font-family": "system-ui, sans-serif" };
    for (var k in attrs) a[k] = attrs[k];
    var t = el("text", a, parent);
    t.textContent = s;
    return t;
  }
  function h(tag, cls, parent, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    if (parent) parent.appendChild(n);
    return n;
  }
  function fmtDate(s) { return +s.slice(8, 10) + " " + MON[+s.slice(5, 7) - 1] + " " + s.slice(0, 4); }
  function stat(cls, v, label) { return "<span><b" + (cls ? " class=\"" + cls + "\"" : "") + ">" + v + "</b> " + label + "</span>"; }

  /* ─── CHEST ECG: one session ───────────────────────────────────────── */
  (function () {
    var host = document.getElementById("ex-ecg");
    if (!host) return;
    var bins = D.ecg.bins, ph = D.ecg.phases;
    var W = 720, H = 260, L = 40, R = 12, T = 22, B = 26;
    var Y0 = 35, Y1 = 140, S1 = bins[bins.length - 1][0] + 15;
    function X(s) { return L + s / S1 * (W - L - R); }
    function Y(v) { return T + (Y1 - v) / (Y1 - Y0) * (H - T - B); }
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, class: "ex-chart", role: "img", tabindex: "0",
      "aria-label": "One session on a chest-strap ECG: heart rate in 15-second bins across a baseline, the practice, and a second baseline. Arrow keys step through time." }, null);
    host.appendChild(svg);
    var names = ["Before", "The practice", "After"];
    ph.forEach(function (p, i) {
      el("rect", { x: X(p[0]), y: T, width: X(p[1]) - X(p[0]), height: H - T - B,
        fill: i === 1 ? "rgba(111,154,196,0.10)" : "rgba(201,162,75,0.06)" }, svg);
      txt(svg, (X(p[0]) + X(p[1])) / 2, T - 7, names[i], { "text-anchor": "middle", fill: i === 1 ? TEAL : DIM });
    });
    [40, 60, 80, 100, 120].forEach(function (v) {
      el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: "rgba(201,162,75,0.10)" }, svg);
      txt(svg, L - 6, Y(v) + 4, v, { "text-anchor": "end" });
    });
    for (var m = 0; m * 60 <= S1; m += 5) txt(svg, X(m * 60), H - 8, m + " min", { "text-anchor": m ? "middle" : "start" });
    // reference: mean resting pulse, US men aged 20-39 (CDC NHANES 1999-2008, NHSR No. 41)
    el("line", { x1: L, x2: W - R, y1: Y(71), y2: Y(71), stroke: TEAL, "stroke-dasharray": "6 5", opacity: 0.9 }, svg);
    txt(svg, X(ph[1][1]) - 8, Y(71) - 6, "71 · average resting heart rate, men 20–39", { fill: TEAL, "text-anchor": "end" });
    var up = bins.map(function (b) { return X(b[0] + 7.5).toFixed(1) + "," + Y(b[3]).toFixed(1); });
    var dn = bins.slice().reverse().map(function (b) { return X(b[0] + 7.5).toFixed(1) + "," + Y(b[2]).toFixed(1); });
    el("polygon", { points: up.concat(dn).join(" "), fill: "rgba(232,200,135,0.16)" }, svg);
    el("polyline", { points: bins.map(function (b) { return X(b[0] + 7.5).toFixed(1) + "," + Y(b[1]).toFixed(1); }).join(" "),
      fill: "none", stroke: BRIGHT, "stroke-width": 1.8, "stroke-linejoin": "round" }, svg);
    var cross = el("line", { y1: T, y2: H - B, stroke: INK, "stroke-width": 1, opacity: 0.6 }, svg);
    var dot = el("circle", { r: 3.5, fill: INK }, svg);
    var readout = host.parentNode.querySelector("[data-ex-readout=ecg]");
    var k = 0;
    function phaseOf(s) {
      for (var i = 0; i < ph.length; i++) if (s >= ph[i][0] && s <= ph[i][1]) return names[i];
      return "settling";
    }
    function show(i) {
      k = i;
      var b = bins[i], x = X(b[0] + 7.5);
      cross.setAttribute("x1", x); cross.setAttribute("x2", x);
      dot.setAttribute("cx", x); dot.setAttribute("cy", Y(b[1]));
      var mm = Math.floor(b[0] / 60), ss = ("0" + (b[0] % 60)).slice(-2);
      readout.innerHTML = "<span class=\"ex-when\">" + mm + ":" + ss + " &middot; " + phaseOf(b[0] + 7) + "</span>" +
        stat("lo", Math.round(b[2]), "low") + stat("", Math.round(b[1]), "mean") + stat("hi", Math.round(b[3]), "high");
    }
    svg.addEventListener("pointermove", function (e) {
      var r = svg.getBoundingClientRect();
      var s = ((e.clientX - r.left) / r.width * W - L) / (W - L - R) * S1;
      show(Math.max(0, Math.min(bins.length - 1, Math.round(s / 15))));
    });
    svg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { show(Math.min(bins.length - 1, k + 1)); e.preventDefault(); }
      if (e.key === "ArrowLeft") { show(Math.max(0, k - 1)); e.preventDefault(); }
    });
    var lowest = 0;
    bins.forEach(function (b, i) { if (b[2] < bins[lowest][2]) lowest = i; });
    show(lowest);
  })();

  /* ─── CALENDAR: both practices, one day at a time ──────────────────── */
  (function () {
    var host = document.getElementById("ex-cal");
    if (!host) return;
    var still = {}, bike = {};
    D.wrist.forEach(function (r) { (still[r[0]] = still[r[0]] || []).push(r); });
    (D.bike || []).forEach(function (r) { (bike[r[0]] = bike[r[0]] || []).push(r); });
    var days = Object.keys(still).concat(Object.keys(bike)).sort().filter(function (d, i, a) { return d !== a[i - 1]; });
    var first = days[0], last = days[days.length - 1];
    var years = [];
    for (var y = +first.slice(0, 4); y <= +last.slice(0, 4); y++) years.push(y);
    function pad(n) { return ("0" + n).slice(-2); }
    function mix(a, b, t) {
      t = Math.max(0, Math.min(1, t));
      return "rgb(" + a.map(function (c, i) { return Math.round(c + (b[i] - c) * t); }).join(",") + ")";
    }
    // stillness: deep teal at a 39 floor, dim by 62; excitation: deep ember at a 195 ceiling, dim by 160
    function stillColour(v) { return mix([79, 143, 192], [56, 64, 58], (v - 39) / 23); }
    function bikeColour(v) { return mix([224, 86, 64], [92, 58, 36], (195 - v) / 35); }
    var NONE = "rgba(201,162,75,0.05)", LOGGED = "rgba(201,162,75,0.45)"; // a ride logged with no heart data
    function lowest(rs, k) { var r = rs[0]; rs.forEach(function (x) { if (x[k] < r[k]) r = x; }); return r; }
    function highest(rs, k) { var r = rs[0]; rs.forEach(function (x) { if (x[k] > r[k]) r = x; }); return r; }

    var tabs = h("div", "ex-filters ex-years", host);
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "Year");
    var grid = h("div", "ex-cal-grid", host);
    h("p", "ex-cal-legend", host,
      "<span class=\"ex-half ex-half-l\"></span>left half: stillness, by its floor" +
      "<span class=\"ex-ramp\" style=\"background:linear-gradient(90deg," + stillColour(39) + "," + stillColour(62) + ")\"></span>39 &rarr; 62+" +
      "<span class=\"ex-sep\"></span>" +
      "<span class=\"ex-half ex-half-r\"></span>right half: excitation, by its ceiling" +
      "<span class=\"ex-ramp\" style=\"background:linear-gradient(90deg," + bikeColour(195) + "," + bikeColour(160) + ")\"></span>195 &rarr; 160");
    var detail = h("div", "ex-day", host);
    var dayHead = h("p", "ex-readout ex-dayhead", detail);
    dayHead.setAttribute("aria-live", "polite");
    var pair = h("div", "ex-pair", detail);
    var stillBox = h("div", "ex-side", pair), bikeBox = h("div", "ex-side", pair);

    var curYear, curDay, buttons = {};

    function drawYear(yr) {
      curYear = yr;
      tabs.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", +b.dataset.y === yr ? "true" : "false"); });
      grid.innerHTML = "";
      buttons = {};
      for (var m = 0; m < 12; m++) {
        var key = yr + "-" + pad(m + 1);
        if (key < first.slice(0, 7) || key > last.slice(0, 7)) continue;
        var box = h("div", "ex-month", grid);
        h("p", "ex-month-name", box, MONTH[m]);
        var cells = h("div", "ex-month-days", box);
        var lead = (new Date(Date.UTC(yr, m, 1)).getUTCDay() + 6) % 7; // weeks start Monday
        for (var i = 0; i < lead; i++) h("span", "ex-d ex-d-blank", cells);
        var n = new Date(Date.UTC(yr, m + 1, 0)).getUTCDate();
        for (var d = 1; d <= n; d++) {
          var iso = key + "-" + pad(d), s = still[iso], b = bike[iso];
          if (!s && !b) { h("span", "ex-d", cells, d); continue; }
          var btn = h("button", "ex-d ex-d-on", cells, d);
          btn.type = "button";
          var l = s ? stillColour(lowest(s, 2)[2]) : NONE, r = b ? (highest(b, 5)[5] ? bikeColour(highest(b, 5)[5]) : LOGGED) : NONE;
          btn.style.background = "linear-gradient(90deg," + l + " 50%," + r + " 50%)";
          btn.dataset.iso = iso;
          btn.setAttribute("aria-label", fmtDate(iso) + ": " +
            (s ? "stillness floor " + lowest(s, 2)[2] : "no stillness session") + ", " +
            (b ? (highest(b, 5)[5] ? "excitation ceiling " + highest(b, 5)[5] : "a ride logged, no heart data") : "no excitation session"));
          btn.addEventListener("click", function () { showDay(this.dataset.iso); });
          buttons[iso] = btn;
        }
      }
    }

    function showDay(iso) {
      curDay = iso;
      if (+iso.slice(0, 4) !== curYear) drawYear(+iso.slice(0, 4));
      Object.keys(buttons).forEach(function (k) { buttons[k].setAttribute("aria-pressed", k === iso ? "true" : "false"); });
      var dd = D.daily[iso] || [null, null];
      dayHead.innerHTML = "<span class=\"ex-when\">" + fmtDate(iso) + "</span>" +
        (dd[0] ? stat("", dd[0], "resting, that day") : "") +
        (dd[1] ? stat("", dd[1] + " ms", "HRV, the night before") : "");
      var s = still[iso] && lowest(still[iso], 2), b = bike[iso] && highest(bike[iso], 5);
      side(stillBox, "Stillness", s && { t: s[1], lo: s[2], mean: s[3], hi: s[4], c: s[5] }, TEAL, "lo");
      side(bikeBox, "Excitation", b && { t: (b[1] ? b[1] + " &middot; " : "") + b[2] + " min" +
        (b[7] ? " &middot; " + b[7] + " mi" : "") + (b[8] ? " &middot; " + b[8] + " kcal" : ""),
        lo: b[3], mean: b[4], hi: b[5], c: b[6] }, EMBER, "hi");
    }

    function side(box, name, r, colour, mark) {
      box.innerHTML = "";
      box.className = "ex-side" + (r ? "" : " ex-side-off");
      h("p", "ex-side-name", box, name + (r && r.t ? " <span>" + r.t + "</span>" : ""));
      if (!r) { h("p", "ex-side-none", box, "nothing logged that day"); return; }
      if (!r.c) { h("p", "ex-side-none", box, "logged in my training sheet; no heart data that day"); return; }
      h("p", "ex-readout", box, stat("lo", r.lo, "low") + stat("", r.mean, "mean") + stat("hi", r.hi, "high"));
      curve(h("div", "ex-plot", box), r, colour, mark);
    }

    function curve(plot, r, colour, mark) {
      var c = r.c.filter(function (v) { return v != null; });
      var W = Math.max(280, Math.min(560, plot.clientWidth || 360)), H = 170, L = 32, R = 10, T = 16, B = 20;
      var lo = Math.min(r.lo, Math.min.apply(null, c)), hi = Math.max(r.hi, Math.max.apply(null, c));
      var Y0 = Math.floor((lo - 6) / 10) * 10, Y1 = Math.ceil((hi + 6) / 10) * 10;
      function X(k) { return L + k / (c.length - 1) * (W - L - R); }
      function Y(v) { return T + (Y1 - v) / (Y1 - Y0) * (H - T - B); }
      var svg = el("svg", { viewBox: "0 0 " + W + " " + H, class: "ex-chart", role: "img",
        "aria-label": "Heart rate across the session in twelve slices: " + c.join(", ") + " bpm" }, plot);
      var stepV = Y1 - Y0 > 80 ? 40 : 20;
      for (var v = Y0; v <= Y1; v += stepV) {
        el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: "rgba(201,162,75,0.10)" }, svg);
        txt(svg, L - 5, Y(v) + 4, v, { "text-anchor": "end" });
      }
      var edge = mark === "lo" ? r.lo : r.hi;
      el("line", { x1: L, x2: W - R, y1: Y(edge), y2: Y(edge), stroke: colour, "stroke-dasharray": "3 4", opacity: 0.8 }, svg);
      txt(svg, L, H - 5, "start", {});
      txt(svg, W - R, H - 5, "end", { "text-anchor": "end" });
      var pts = c.map(function (v, k) { return X(k).toFixed(1) + "," + Y(v).toFixed(1); });
      el("polygon", { points: X(0) + "," + Y(Y0) + " " + pts.join(" ") + " " + X(c.length - 1) + "," + Y(Y0), fill: "rgba(232,200,135,0.08)" }, svg);
      el("polyline", { points: pts.join(" "), fill: "none", stroke: colour, "stroke-width": 2, "stroke-linejoin": "round" }, svg);
      c.forEach(function (v, k) {
        el("circle", { cx: X(k), cy: Y(v), r: 2.8, fill: INK }, svg);
        if (k % 2 === 0 || c.length < 8) txt(svg, X(k), Y(v) - 7, v, { "text-anchor": "middle", fill: DIM, "font-size": 10 });
      });
    }

    years.forEach(function (yr) {
      var b = h("button", "", tabs, yr);
      b.type = "button";
      b.dataset.y = yr;
      b.addEventListener("click", function () { drawYear(yr); });
    });
    // arrow keys walk from one logged day to the next
    host.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      var i = days.indexOf(curDay) + (e.key === "ArrowRight" ? 1 : -1);
      if (i < 0 || i >= days.length) return;
      showDay(days[i]);
      buttons[days[i]].focus();
      e.preventDefault();
    });
    // open on the most recent day that holds both practices, else the latest day
    var both = days.filter(function (d) { return still[d] && bike[d]; });
    var start = both.length ? both[both.length - 1] : last;
    drawYear(+start.slice(0, 4));
    showDay(start);

    // "see proof" on the stat tiles: open the record day in the calendar
    var floorDay = D.wrist[0], ceilDay = null;
    D.wrist.forEach(function (r) { if (r[2] < floorDay[2]) floorDay = r; });
    (D.bike || []).forEach(function (r) { if (r[5] && (!ceilDay || r[5] > ceilDay[5])) ceilDay = r; });
    document.querySelectorAll("[data-ex-proof]").forEach(function (btn) {
      var r = btn.getAttribute("data-ex-proof") === "floor" ? floorDay : ceilDay;
      if (!r) { btn.hidden = true; return; }
      btn.setAttribute("aria-label", "Open " + fmtDate(r[0]) + " in the calendar");
      btn.addEventListener("click", function () {
        showDay(r[0]);
        detail.scrollIntoView({ behavior: "smooth", block: "center" });
        if (buttons[r[0]]) buttons[r[0]].focus({ preventScroll: true });
      });
    });
  })();

  /* ─── HRV: the whole record, month by month ────────────────────────── */
  (function () {
    var host = document.getElementById("ex-hrv");
    if (!host) return;
    var months = {}, keys = [];
    Object.keys(D.daily).sort().forEach(function (d) {
      var v = D.daily[d][1];
      if (v == null) return;
      var k = d.slice(0, 7);
      if (!months[k]) { months[k] = []; keys.push(k); }
      months[k].push(v);
    });
    keys = keys.filter(function (k) { return months[k].length >= 20; }); // drop partial months
    var mean = keys.map(function (k) { return months[k].reduce(function (a, b) { return a + b; }, 0) / months[k].length; });
    var W = 720, H = 250, L = 40, R = 12, T = 16, B = 26, Y0 = 40, Y1 = 130;
    function X(i) { return L + i / (keys.length - 1) * (W - L - R); }
    function Y(v) { return T + (Y1 - v) / (Y1 - Y0) * (H - T - B); }
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, class: "ex-chart", role: "img", tabindex: "0",
      "aria-label": "Overnight heart-rate variability, monthly mean, " + keys[0] + " to " + keys[keys.length - 1] + ". Arrow keys step through months." }, host);
    [40, 60, 80, 100, 120].forEach(function (v) {
      el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: "rgba(201,162,75,0.10)" }, svg);
      txt(svg, L - 6, Y(v) + 4, v, { "text-anchor": "end" });
    });
    // reference: the median overnight HRV for men aged 20-29 (Ultrahuman, ~189,000 men, 2026)
    el("line", { x1: L, x2: W - R, y1: Y(52), y2: Y(52), stroke: TEAL, "stroke-dasharray": "6 5", opacity: 0.9 }, svg);
    txt(svg, W - R - 4, Y(52) - 6, "52 ms · median, men 20–29", { "text-anchor": "end", fill: TEAL });
    keys.forEach(function (k, i) {
      if (k.slice(5) === "01") {
        el("line", { x1: X(i), x2: X(i), y1: T, y2: H - B, stroke: "rgba(201,162,75,0.18)", "stroke-dasharray": "2 4" }, svg);
        txt(svg, X(i) + 4, H - 8, k.slice(0, 4), {});
      }
      // every night as a faint dot, so the spread stays visible behind the mean
      months[k].forEach(function (v, j) {
        if (v < Y0 || v > Y1) return;
        el("circle", { cx: X(i) + (j / months[k].length - 0.5) * (W - L - R) / keys.length, cy: Y(v), r: 1.1, fill: GOLD, opacity: 0.22 }, svg);
      });
    });
    el("polyline", { points: mean.map(function (v, i) { return X(i).toFixed(1) + "," + Y(v).toFixed(1); }).join(" "),
      fill: "none", stroke: BRIGHT, "stroke-width": 2.2, "stroke-linejoin": "round" }, svg);
    var cross = el("line", { y1: T, y2: H - B, stroke: INK, "stroke-width": 1, opacity: 0.5 }, svg);
    var dot = el("circle", { r: 4, fill: INK }, svg);
    var readout = host.parentNode.querySelector("[data-ex-readout=hrv]");
    var k = 0;
    function show(i) {
      k = i;
      cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i));
      dot.setAttribute("cx", X(i)); dot.setAttribute("cy", Y(mean[i]));
      var vs = months[keys[i]];
      readout.innerHTML = "<span class=\"ex-when\">" + MONTH[+keys[i].slice(5) - 1] + " " + keys[i].slice(0, 4) + "</span>" +
        stat("", Math.round(mean[i]) + " ms", "monthly mean") +
        stat("lo", Math.min.apply(null, vs), "lowest night") + stat("hi", Math.max.apply(null, vs), "highest night");
    }
    svg.addEventListener("pointermove", function (e) {
      var r = svg.getBoundingClientRect();
      var i = Math.round(((e.clientX - r.left) / r.width * W - L) / (W - L - R) * (keys.length - 1));
      show(Math.max(0, Math.min(keys.length - 1, i)));
    });
    svg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { show(Math.min(keys.length - 1, k + 1)); e.preventDefault(); }
      if (e.key === "ArrowLeft") { show(Math.max(0, k - 1)); e.preventDefault(); }
    });
    var peak = 0;
    mean.forEach(function (v, i) { if (v > mean[peak]) peak = i; });
    show(peak);
  })();
})();
