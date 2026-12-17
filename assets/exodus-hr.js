/* Project Exodus — two heart charts, vanilla SVG, no library.
   Reads window.EXODUS_HR from assets/exodus-hr-data.js.
   (The chest-strap sessions draw from assets/exodus-slow-heart.js.)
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
  var INK = "#f4f3f1", DIM = "#c2cbd5", FAINT = "#93a1b0", EMBER = "#ff8069", BLUE = "#7fb8f2", GRID = "rgba(176,208,240,0.11)";
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(parent, x, y, s, attrs) {
    var a = { x: x, y: y, fill: FAINT, "font-size": 13, "font-family": "Archivo, system-ui, sans-serif" };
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
    // stillness: full blue at a 39 floor, dim by 62; excitation: full ember at a 195 ceiling, dim by 160
    function stillColour(v) { return mix([58, 128, 210], [30, 46, 64], (v - 39) / 23); }
    function bikeColour(v) { return mix([226, 78, 56], [84, 36, 32], (195 - v) / 35); }
    var NONE = "rgba(255,255,255,0.09)", LOGGED = "rgba(226,170,80,0.55)"; // a workout logged with no heart data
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
            (b ? (highest(b, 5)[5] ? "excitation ceiling " + highest(b, 5)[5] : "a workout logged, no heart data") : "no excitation session"));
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
      side(stillBox, "Stillness", s && { t: s[1], lo: s[2], mean: s[3], hi: s[4], c: s[5] }, BLUE, "lo");
      side(bikeBox, "Excitation", b && { t: (b[1] ? b[1] + " &middot; " : "") + b[2] + " min",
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
      var W = Math.max(280, Math.min(560, plot.clientWidth || 360)), H = 200, L = 34, R = 14, T = 24, B = 24;
      var lo = Math.min(r.lo, Math.min.apply(null, c)), hi = Math.max(r.hi, Math.max.apply(null, c));
      var Y0 = Math.floor((lo - 6) / 10) * 10, Y1 = Math.ceil((hi + 6) / 10) * 10;
      function X(k) { return L + k / (c.length - 1) * (W - L - R); }
      function Y(v) { return T + (Y1 - v) / (Y1 - Y0) * (H - T - B); }
      var svg = el("svg", { viewBox: "0 0 " + W + " " + H, class: "ex-chart", role: "img",
        "aria-label": "Heart rate across the session in twelve slices: " + c.join(", ") + " bpm" }, plot);
      var stepV = Y1 - Y0 > 80 ? 40 : 20;
      for (var v = Y0; v <= Y1; v += stepV) {
        el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: GRID }, svg);
        txt(svg, L - 7, Y(v) + 4, v, { "text-anchor": "end" });
      }
      var edge = mark === "lo" ? r.lo : r.hi;
      el("line", { x1: L, x2: W - R, y1: Y(edge), y2: Y(edge), stroke: colour, "stroke-dasharray": "3 4", opacity: 0.8 }, svg);
      txt(svg, L, H - 5, "start", {});
      txt(svg, W - R, H - 5, "end", { "text-anchor": "end" });
      var pts = c.map(function (v, k) { return X(k).toFixed(1) + "," + Y(v).toFixed(1); });
      el("polygon", { points: X(0) + "," + Y(Y0) + " " + pts.join(" ") + " " + X(c.length - 1) + "," + Y(Y0), fill: colour, opacity: 0.13 }, svg);
      el("polyline", { points: pts.join(" "), fill: "none", stroke: colour, "stroke-width": 3, "stroke-linejoin": "round" }, svg);
      c.forEach(function (v, k) {
        el("circle", { cx: X(k), cy: Y(v), r: 3.4, fill: INK }, svg);
        if (k % 2 === 0 || c.length < 8) txt(svg, X(k) + (k ? 0 : 5), Y(v) - 11, v, { "text-anchor": k ? "middle" : "start", fill: DIM, class: "halo" });   // the first one clears the axis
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
    var readout = host.parentNode.querySelector("[data-ex-readout=hrv]");
    var k = 0, show = function () {};
    mean.forEach(function (v, i) { if (v > mean[k]) k = i; });   // opens on the highest month

    function draw() {
      var W = Math.max(300, Math.round(host.clientWidth || 720)), narrow = W < 600, H = narrow ? 300 : Math.round(Math.min(520, W * 0.36));
      var L = narrow ? 30 : 40, R = 8, T = 12, B = 30, Y0 = 40, Y1 = 130, FS = narrow ? 13 : 15;
      function X(i) { return L + i / (keys.length - 1) * (W - L - R); }
      function Y(v) { return T + (Y1 - v) / (Y1 - Y0) * (H - T - B); }
      host.innerHTML = "";
      var svg = el("svg", { viewBox: "0 0 " + W + " " + H, class: "ex-chart", role: "img", tabindex: "0",
        "aria-label": "Overnight heart-rate variability, monthly mean, " + keys[0] + " to " + keys[keys.length - 1] + ". Arrow keys step through months." }, host);
      var fade = el("linearGradient", { id: "ex-hrv-fade", x1: 0, y1: 0, x2: 0, y2: 1 }, el("defs", {}, svg));
      el("stop", { offset: 0, "stop-color": BLUE, "stop-opacity": 0.34 }, fade);
      el("stop", { offset: 1, "stop-color": BLUE, "stop-opacity": 0 }, fade);
      [40, 60, 80, 100, 120].forEach(function (v) {
        el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: GRID }, svg);
        txt(svg, L - 8, Y(v) + 5, v, { "text-anchor": "end", "font-size": FS });
      });
      var dots = "";
      keys.forEach(function (key, i) {
        if (key.slice(5) === "01") {
          el("line", { x1: X(i), x2: X(i), y1: T, y2: H - B, stroke: "rgba(176,208,240,0.22)", "stroke-dasharray": "2 5" }, svg);
          txt(svg, X(i) + (narrow ? 0 : 4), H - 6, key.slice(0, 4), { "font-size": FS });
        }
        // every night as a faint dot, so the spread stays visible behind the mean; one path holds them all
        months[key].forEach(function (v, j) {
          if (v < Y0 || v > Y1) return;
          dots += "M" + (X(i) + (j / months[key].length - 0.5) * (W - L - R) / keys.length).toFixed(1) + " " + Y(v).toFixed(1) + "h0";
        });
      });
      el("path", { d: dots, fill: "none", stroke: "#a9d2fb", "stroke-width": narrow ? 2 : 3, "stroke-linecap": "round", opacity: 0.3 }, svg);
      var pts = mean.map(function (v, i) { return X(i).toFixed(1) + "," + Y(v).toFixed(1); }).join(" ");
      el("polygon", { points: X(0) + "," + Y(Y0) + " " + pts + " " + X(keys.length - 1) + "," + Y(Y0), fill: "url(#ex-hrv-fade)" }, svg);
      el("polyline", { points: pts, fill: "none", stroke: BLUE, "stroke-width": 12, "stroke-linejoin": "round", opacity: 0.14 }, svg);
      el("polyline", { points: pts, fill: "none", stroke: "#d6eaff", "stroke-width": narrow ? 2.4 : 3.2, "stroke-linejoin": "round" }, svg);
      // reference: the median overnight HRV for men aged 20-29 (Ultrahuman, ~189,000 men, 2026)
      el("line", { x1: L, x2: W - R, y1: Y(52), y2: Y(52), stroke: INK, "stroke-width": 1.5, "stroke-dasharray": "6 5", opacity: 0.85 }, svg);
      txt(svg, W - R - 4, Y(52) - 9, "52 ms \u00b7 median, men 20\u201329", { "text-anchor": "end", fill: INK, "font-size": FS, class: "halo" });
      var cross = el("line", { y1: T, y2: H - B, stroke: INK, "stroke-width": 1, opacity: 0.6 }, svg);
      var dot = el("circle", { r: 7, fill: "#050506", stroke: "#fff", "stroke-width": 3 }, svg);
      show = function (i) {
        k = i;
        cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i));
        dot.setAttribute("cx", X(i)); dot.setAttribute("cy", Y(mean[i]));
        var vs = months[keys[i]];
        readout.innerHTML = "<span class=\"ex-when\">" + MONTH[+keys[i].slice(5) - 1] + " " + keys[i].slice(0, 4) + "</span>" +
          stat("", Math.round(mean[i]) + " ms", "monthly mean") +
          stat("lo", Math.min.apply(null, vs), "lowest night") + stat("hi", Math.max.apply(null, vs), "highest night");
      };
      svg.addEventListener("pointermove", function (e) {
        var r = svg.getBoundingClientRect();
        var i = Math.max(0, Math.min(keys.length - 1, Math.round(((e.clientX - r.left) / r.width * W - L) / (W - L - R) * (keys.length - 1))));
        if (i !== k) show(i);
      });
      svg.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") { show(Math.min(keys.length - 1, k + 1)); e.preventDefault(); }
        if (e.key === "ArrowLeft") { show(Math.max(0, k - 1)); e.preventDefault(); }
      });
      show(k);
    }
    draw();
    var wide = innerWidth, rz;
    addEventListener("resize", function () {
      if (innerWidth === wide) return;   // a phone's address bar changes the height alone
      wide = innerWidth; clearTimeout(rz); rz = setTimeout(draw, 150);
    });
  })();
})();
