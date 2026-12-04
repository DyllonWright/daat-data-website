/* Project Exodus — three heart charts, vanilla SVG, no library.
   Reads window.EXODUS_HR from assets/exodus-hr-data.js.
     #ex-ecg  : one chest-strap ECG session in 15-second bins, phases shaded.
     #ex-cal  : a calendar of logged sessions; a day opens its own curve,
                resting heart rate and overnight HRV.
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

  /* ─── CALENDAR: every logged session, one day at a time ────────────── */
  (function () {
    var host = document.getElementById("ex-cal");
    if (!host) return;
    var byDay = {};
    D.wrist.forEach(function (r) { (byDay[r[0]] = byDay[r[0]] || []).push(r); });
    var days = Object.keys(byDay).sort();
    var first = days[0], last = days[days.length - 1];
    var years = [];
    for (var y = +first.slice(0, 4); y <= +last.slice(0, 4); y++) years.push(y);

    // colour by the day's lowest floor: deep teal at 39, fading to dim gold by 62
    function floorColour(v) {
      var t = Math.max(0, Math.min(1, (v - 39) / 23));
      var a = [79, 143, 192], b = [92, 74, 36];
      return "rgb(" + a.map(function (c, i) { return Math.round(c + (b[i] - c) * t); }).join(",") + ")";
    }
    function pad(n) { return ("0" + n).slice(-2); }

    var tabs = h("div", "ex-filters ex-years", host);
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "Year");
    var grid = h("div", "ex-cal-grid", host);
    var legend = h("p", "ex-cal-legend", host,
      "<span class=\"ex-swatch\" style=\"background:" + floorColour(39) + "\"></span>floor 39" +
      "<span class=\"ex-ramp\"></span>62+ bpm" +
      "<span class=\"ex-peakdot\"></span>a peak at 120 or above");
    legend.querySelector(".ex-ramp").style.background =
      "linear-gradient(90deg," + floorColour(39) + "," + floorColour(50) + "," + floorColour(62) + ")";
    var detail = h("div", "ex-day", host);
    var dayHead = h("p", "ex-readout", detail);
    dayHead.setAttribute("aria-live", "polite");
    var dayPlot = h("div", "ex-plot", detail);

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
          var iso = key + "-" + pad(d), rs = byDay[iso];
          if (!rs) { h("span", "ex-d", cells, d); continue; }
          var lo = Math.min.apply(null, rs.map(function (r) { return r[2]; }));
          var hi = Math.max.apply(null, rs.map(function (r) { return r[4]; }));
          var btn = h("button", "ex-d ex-d-on" + (hi >= 120 ? " ex-d-peak" : ""), cells, d);
          btn.type = "button";
          btn.style.background = floorColour(lo);
          btn.dataset.iso = iso;
          btn.setAttribute("aria-label", fmtDate(iso) + ": floor " + lo + ", peak " + hi + " bpm");
          btn.addEventListener("click", function () { showDay(this.dataset.iso); });
          buttons[iso] = btn;
        }
      }
    }

    function showDay(iso) {
      curDay = iso;
      if (+iso.slice(0, 4) !== curYear) drawYear(+iso.slice(0, 4));
      Object.keys(buttons).forEach(function (k) { buttons[k].setAttribute("aria-pressed", k === iso ? "true" : "false"); });
      var rs = byDay[iso], r = rs[0];
      rs.forEach(function (x) { if (x[2] < r[2]) r = x; });
      var dd = D.daily[iso] || [null, null];
      dayHead.innerHTML = "<span class=\"ex-when\">" + fmtDate(iso) + (r[1] ? " &middot; " + r[1] : "") + "</span>" +
        stat("lo", r[2], "low") + stat("", r[3], "mean") + stat("hi", r[4], "high") +
        (dd[0] ? stat("", dd[0], "resting, that day") : "") +
        (dd[1] ? stat("", dd[1] + " ms", "HRV, the night before") : "") +
        (rs.length > 1 ? "<span>" + rs.length + " sessions; the lowest shown</span>" : "");
      drawCurve(r);
    }

    function drawCurve(r) {
      dayPlot.innerHTML = "";
      // drawn at the container's own width, so the labels stay legible on a phone
      var c = r[5], W = Math.max(320, Math.min(720, dayPlot.clientWidth || 720)), H = W < 500 ? 210 : 190, L = 34, R = 12, T = 14, B = 24;
      var lo = Math.min(r[2], Math.min.apply(null, c)), hi = Math.max(r[4], Math.max.apply(null, c));
      var Y0 = Math.floor((lo - 6) / 10) * 10, Y1 = Math.ceil((hi + 6) / 10) * 10;
      function X(k) { return L + k / (c.length - 1) * (W - L - R); }
      function Y(v) { return T + (Y1 - v) / (Y1 - Y0) * (H - T - B); }
      var svg = el("svg", { viewBox: "0 0 " + W + " " + H, class: "ex-chart", role: "img",
        "aria-label": "Heart rate across the session in twelve slices, " + c.join(", ") + " bpm" }, dayPlot);
      var stepV = Y1 - Y0 > 80 ? 40 : 20;
      for (var v = Y0; v <= Y1; v += stepV) {
        el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: "rgba(201,162,75,0.10)" }, svg);
        txt(svg, L - 6, Y(v) + 4, v, { "text-anchor": "end" });
      }
      el("line", { x1: L, x2: W - R, y1: Y(r[2]), y2: Y(r[2]), stroke: TEAL, "stroke-dasharray": "3 4", opacity: 0.8 }, svg);
      el("line", { x1: L, x2: W - R, y1: Y(r[4]), y2: Y(r[4]), stroke: EMBER, "stroke-dasharray": "3 4", opacity: 0.6 }, svg);
      txt(svg, L, H - 6, "start", {});
      txt(svg, W - R, H - 6, "end", { "text-anchor": "end" });
      if (W >= 500) txt(svg, (L + W - R) / 2, H - 6, "twelve slices of the session, each an average", { "text-anchor": "middle" });
      var pts = c.map(function (v, k) { return X(k).toFixed(1) + "," + Y(v).toFixed(1); });
      el("polygon", { points: X(0) + "," + Y(Y0) + " " + pts.join(" ") + " " + X(c.length - 1) + "," + Y(Y0), fill: "rgba(232,200,135,0.10)" }, svg);
      el("polyline", { points: pts.join(" "), fill: "none", stroke: BRIGHT, "stroke-width": 2, "stroke-linejoin": "round" }, svg);
      c.forEach(function (v, k) {
        var g = el("g", {}, svg);
        el("circle", { cx: X(k), cy: Y(v), r: 3.2, fill: INK }, g);
        txt(g, X(k), Y(v) - 8, v, { "text-anchor": "middle", fill: DIM, "font-size": 10 });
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
    // open on the lowest floor in the record
    var start = D.wrist[0];
    D.wrist.forEach(function (r) { if (r[2] < start[2]) start = r; });
    drawYear(+start[0].slice(0, 4));
    showDay(start[0]);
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
    var W = 720, H = 250, L = 40, R = 12, T = 16, B = 26, Y0 = 60, Y1 = 130;
    function X(i) { return L + i / (keys.length - 1) * (W - L - R); }
    function Y(v) { return T + (Y1 - v) / (Y1 - Y0) * (H - T - B); }
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, class: "ex-chart", role: "img", tabindex: "0",
      "aria-label": "Overnight heart-rate variability, monthly mean, " + keys[0] + " to " + keys[keys.length - 1] + ". Arrow keys step through months." }, host);
    [60, 80, 100, 120].forEach(function (v) {
      el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: "rgba(201,162,75,0.10)" }, svg);
      txt(svg, L - 6, Y(v) + 4, v, { "text-anchor": "end" });
    });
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
