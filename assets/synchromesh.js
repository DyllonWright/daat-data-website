// Synchromesh: data/synchromesh.json drawn as nested orbits around the
// present, or flattened into a timeline.
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var CW = 4300, CH = 560, MW = 1400, MC = MW / 2;
  var root = document.querySelector("[data-chain]");
  if (!root) return;
  var scroller = root.querySelector(".chain-scroller");
  var track = root.querySelector(".chain-track");
  var nowBox = root.querySelector(".chain-now");
  var card = root.querySelector(".chain-card");
  var tip = root.querySelector(".chain-tip");
  var ringBox = root.querySelector(".chain-ring");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TEXT = "︎";
  var KIND = { record: "attested", legend: "claimed" };
  var FAINT = { minor: 1, noted: 1, read: 1 };
  var LITE = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 720;
  var KINDNAME = { myth: "Myth & legend", text: "Text", practice: "Practice", order: "Order", person: "Person", media: "Media" };
  var TIERNAME = { major: "Major", contributor: "Contributor", minor: "Minor", noted: "Noted", read: "Read" };

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function iconHTML(w) { return '<svg aria-hidden="true" style="color:var(--w-' + w + ')"><use href="#w-' + w + '"/></svg>'; }
  function glyph(g) { return /^\d+$/.test(g) ? g : g + TEXT; }

  // ── calendars: every year on the page answers to whichever one is chosen ──
  var CALS = [], cal = "gregorian", calCache = {};
  function engine() { return typeof window.buildCalendars === "function" ? window.buildCalendars : null; }
  function calYear(key, y) {
    var id = key + ":" + y;
    if (id in calCache) return calCache[id];
    var out = "—", b = engine();
    if (key === "gregorian" || !b) out = y > 0 ? (y < 1000 ? y + " CE" : String(y)) : (1 - y) + " BCE";
    else if (y >= 1) {
      out = b(String(y).padStart(4, "0") + "-07-01")[key].year.split(" · ")[0];
    } else {
      var core = b.__core, rd = core.rdFromGreg(y, 7, 1);
      if (key === "hebrew") out = core.hebrewFromRD(rd)[0] + " A.M.";
      else if (key === "islamic") out = core.islamicFromRD(rd)[0] + " A.H.";
      else if (key === "mayan") out = core.mayanLongCount(rd).join(".");
      else { // the rest count years at a fixed offset: read it off year 1 and walk back
        var m = /^(\D*?)(-?\d+)(.*)$/.exec(b("0001-07-01")[key].year.split(" · ")[0]);
        if (m) out = m[1] + (+m[2] + (y - 1)) + m[3];
      }
    }
    return (calCache[id] = out);
  }
  function fmt(y, approx) { return (approx ? "c. " : "") + calYear(cal, y); }

  Promise.all([
    fetch("data/synchromesh.json?v=9").then(function (r) { return r.json(); }),
    fetch("data/reading.json").then(function (r) { return r.json(); }).catch(function () { return { books: [] }; })
  ]).then(function (res) { build(absorb(res[0], res[1])); });

  // the reading log: a book joins the link it belongs to, or hangs in the
  // margins on its own, dated by when it was read
  var SHELF = { sacred: "fire", philosophy: "air", fiction: "water", mind: "earth", world: "air" };
  function key(t) { return String(t).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, ""); }
  function absorb(data, log) {
    var owner = {};
    data.nodes.forEach(function (n) { (n.books || []).forEach(function (t) { owner[key(t)] = n; }); });
    (log.books || []).forEach(function (b, i) {
      var rec = { title: b.title, author: b.author, end: b.end, sittings: b.sittings };
      var n = owner[key(b.title)];
      if (n) { (n.reading = n.reading || []).push(rec); return; }
      var id = "book-" + (key(b.title).slice(0, 24) || i);
      data.nodes.push({ id: id, name: b.title, short: b.title.length > 26 ? b.title.slice(0, 24) + "…" : b.title,
        glyph: "·", when: b.author || "", year: +String(b.end).slice(0, 4), worlds: [SHELF[b.shelf] || "air"],
        tier: "read", kind: "text", spark: "", read: [], links: [], reading: [rec] });
      data.edges.push([id, "you", "record"]);
    });
    return data;
  }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function readOn(d) { var m = /^(\d{4})-(\d{2})/.exec(d || ""); return m ? MONTHS[+m[2] - 1] + " " + m[1] : ""; }

  function build(data) {
    var byId = {}, up = {}, down = {};
    data.nodes.forEach(function (n) { n.tier = n.tier || "major"; byId[n.id] = n; up[n.id] = []; down[n.id] = []; });
    data.edges.forEach(function (e) {
      if (!byId[e[0]] || !byId[e[1]]) return;
      down[e[0]].push({ id: e[1], kind: KIND[e[2]] });
      up[e[1]].push({ id: e[0], kind: KIND[e[2]] });
    });
    var b0 = engine();
    if (b0) {
      var today = b0();
      CALS = Object.keys(today).map(function (k) { return { key: k, name: today[k].name }; });
    } else CALS = [{ key: "gregorian", name: "Gregorian" }];

    // ── the timeline: x from the data, or from the year when a link has none ──
    var anchors = [[40, -1300]].concat(data.eras.slice(1).map(function (e) { return [e.from, e.year]; })).concat([[CW - 20, 2026]]);
    function yearAtX(x) {
      for (var i = 1; i < anchors.length; i++) if (x <= anchors[i][0]) {
        var a = anchors[i - 1], b = anchors[i];
        return Math.round(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]));
      }
      return 2026;
    }
    function xAtYear(y) {
      for (var i = 1; i < anchors.length; i++) if (y <= anchors[i][1]) {
        var a = anchors[i - 1], b = anchors[i];
        return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
      }
      return CW - 40;
    }
    var MARGIN = CH - 62;
    var chainPos = {}, laneLast = {};
    data.nodes.slice().sort(function (a, b) {
      return (a.x != null ? a.x : xAtYear(a.year)) - (b.x != null ? b.x : xAtYear(b.year));
    }).forEach(function (n) {
      var faint = FAINT[n.tier];
      var x = n.x != null && !faint ? n.x : n.id === "you" ? CW - 60 : xAtYear(n.year);
      var y = faint ? MARGIN : (n.y != null ? n.y : data.worlds[n.worlds[0]].y);
      if (n.x == null || faint) { // nudge off any neighbour already standing in the lane
        var offs = faint ? [0, -24, 24] : [0, 40, -40, 20, -20], gap = faint ? 64 : 92, pick = offs[0];
        for (var k = 0; k < offs.length; k++) {
          var last = laneLast[y + offs[k]];
          if (last == null || x - last >= gap) { pick = offs[k]; break; }
          if (k === offs.length - 1) pick = offs[0];
        }
        y += pick;
      }
      laneLast[y] = x;
      chainPos[n.id] = { x: x, y: y };
    });

    // ── the orbits: the present at the centre, older rings further out, and a
    //    faint second system of margins beyond the first ──
    var ORBIT = [150, 250, 350, 440], OUTER = [530, 576];
    var SPIN = [0.012, -0.008, 0.005, -0.0035, 0.02, -0.016];
    var rings = [[], [], [], [], [], []];
    var inner = data.nodes.filter(function (n) { return n.id !== "you" && !FAINT[n.tier]; })
      .sort(function (a, b) { return b.year - a.year; });
    var caps = ORBIT.map(function (r) { return r; }), capSum = caps.reduce(function (a, b) { return a + b; }, 0);
    var at0 = 0;
    ORBIT.forEach(function (r, k) {
      var take = k === ORBIT.length - 1 ? inner.length - at0 : Math.round(inner.length * caps[k] / capSum);
      rings[k] = inner.slice(at0, at0 + take); at0 += take;
    });
    var faintAll = data.nodes.filter(function (n) { return FAINT[n.tier]; }).sort(function (a, b) { return a.year - b.year; });
    rings[4] = faintAll.filter(function (_, i) { return i % 2 === 0; });
    rings[5] = faintAll.filter(function (_, i) { return i % 2 === 1; });
    var KORDER = { myth: 0, text: 1, practice: 2, order: 3, person: 4, media: 5 };
    var slot = {};
    rings.forEach(function (list, r) {
      list.sort(function (a, b) { return (KORDER[a.kind] || 0) - (KORDER[b.kind] || 0) || a.year - b.year; });
      list.forEach(function (n, i) { slot[n.id] = { r: r, a: r * 0.7 + (i / list.length) * Math.PI * 2 }; });
    });
    var spinT = 0;
    function radius(r) { return r < 4 ? ORBIT[r] : OUTER[r - 4]; }
    function meshAt(id) { return meshAtT(id, spinT); }
    function meshAtT(id, T) {
      if (id === "you") return { x: MC, y: MC };
      var s = slot[id], a = s.a + SPIN[s.r] * T - Math.PI / 2;
      return { x: MC + Math.cos(a) * radius(s.r), y: MC + Math.sin(a) * radius(s.r) };
    }

    var layout = "mesh", pos = {};
    data.nodes.forEach(function (n) { pos[n.id] = meshAt(n.id); });

    var svg = el("svg", { class: "chain-svg scene", viewBox: "0 0 " + MW + " " + MW, role: "group", "aria-label": "Synchromesh" });
    // sparks and pulses move every frame; they live on their own layer so the
    // scene of chains and links repaints only when the geometry changes
    var live = el("svg", { class: "chain-svg chain-live", viewBox: "0 0 " + MW + " " + MW, "aria-hidden": "true" });
    function both(f) { f(svg); f(live); }
    var defs = el("defs", {}, svg);
    var grad = el("linearGradient", { id: "chain-gold", x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
    el("stop", { offset: 0, "stop-color": "#8a6a2a" }, grad);
    el("stop", { offset: .5, "stop-color": "#e8c887" }, grad);
    el("stop", { offset: 1, "stop-color": "#c9a24b" }, grad);
    var glow = el("radialGradient", { id: "chain-system" }, defs);
    el("stop", { offset: 0, "stop-color": "#c9a24b", "stop-opacity": .07 }, glow);
    el("stop", { offset: .82, "stop-color": "#c9a24b", "stop-opacity": .025 }, glow);
    el("stop", { offset: 1, "stop-color": "#c9a24b", "stop-opacity": 0 }, glow);

    // orbits (mesh only)
    var gOrb = el("g", { class: "orbits" }, svg), ringEls = [];
    el("circle", { class: "system", cx: MC, cy: MC, r: 486 }, gOrb);
    ORBIT.forEach(function (r) {
      var g = el("g", { class: "orbit" }, gOrb);
      el("circle", { class: "o-rail", cx: MC, cy: MC, r: r }, g);
      el("circle", { class: "o-bore", cx: MC, cy: MC, r: r }, g);
      ringEls.push(g);
    });
    OUTER.forEach(function (r, k) {
      var g = el("g", { class: "orbit outer" }, gOrb);
      el("circle", { class: "o-faint", cx: MC, cy: MC, r: r }, g);
      for (var i = 0; i < 26; i++) { // links nobody has named yet
        var a = (i / 26) * Math.PI * 2 + k * 0.4 + Math.sin(i * 7.3) * 0.08;
        el("circle", { class: "unknown", cx: MC + Math.cos(a) * r, cy: MC + Math.sin(a) * r, r: 2 + (i * 13 % 5) * 0.6 }, g);
      }
      ringEls.push(g);
    });

    // ── the great machine's rim ──────────────────────────────────────────
    // Every face and both gears get an <svg> of their own, stacked, so the
    // cross-fades and the ticking run as compositor opacity and transform
    // on whole elements: no frame of it repaints the chains.
    var rimGears = null, gearDeg = [null, null];
    function buildRim() {
      var box = document.createElement("div");
      box.className = "chain-rim"; box.setAttribute("aria-hidden", "true");
      function layer(cls) { var l = el("svg", { class: "rim-layer " + cls, viewBox: "0 0 " + MW + " " + MW }); box.appendChild(l); return l; }
      function onRim(deg, r) { var a = (deg - 90) * Math.PI / 180; return { x: MC + Math.cos(a) * r, y: MC + Math.sin(a) * r }; }
      function ticks(r0, every, len, longEvery, longLen, majorEvery, majorLen) {
        var d = [];
        for (var i = 0; i < 360; i += every) {
          var L = i % majorEvery === 0 ? majorLen : i % longEvery === 0 ? longLen : len, p0 = onRim(i, r0), p1 = onRim(i, r0 + L);
          d.push("M" + p0.x.toFixed(1) + "," + p0.y.toFixed(1) + "L" + p1.x.toFixed(1) + "," + p1.y.toFixed(1));
        }
        return d.join("");
      }
      var gA = layer("gear gear-a");
      el("circle", { class: "rim-line", cx: MC, cy: MC, r: 600 }, gA);
      el("path", { class: "rim-ticks", d: ticks(600, 1, 4, 5, 8, 30, 14) }, gA);
      var gB = layer("gear gear-b"), teeth = [], N = 96;
      for (var ti = 0; ti < N; ti++) {
        var a0 = ti / N * Math.PI * 2, a1 = (ti + 0.5) / N * Math.PI * 2, w = Math.PI / N * 0.35;
        teeth.push([620, a0], [628, a0 + w], [628, a1 - w], [620, a1]);
      }
      el("path", { class: "rim-gear", d: "M" + teeth.map(function (t) { return (MC + Math.cos(t[1]) * t[0]).toFixed(1) + "," + (MC + Math.sin(t[1]) * t[0]).toFixed(1); }).join("L") + "Z" }, gB);
      el("path", { class: "rim-ticks fine", d: ticks(612, 2, 3, 10, 5, 90, 5) }, gB);
      var band = layer("band");
      el("circle", { class: "rim-line", cx: MC, cy: MC, r: 640 }, band);
      el("circle", { class: "rim-line faint", cx: MC, cy: MC, r: 668 }, band);

      // the faces: each a calendar of its own, each marking where today stands
      var b = engine(), core = b && b.__core, now = new Date();
      var jd = Date.now() / 86400000 + 2440587.5;
      var sunLon = core && core.solarLongitude ? core.solarLongitude(jd) : (function () {
        var n = jd - 2451545, L = 280.46 + 0.9856474 * n, g = (357.528 + 0.9856003 * n) * Math.PI / 180;
        return ((L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) % 360 + 360) % 360;
      })();
      var rd = core ? core.rdFromGreg(now.getFullYear(), now.getMonth() + 1, now.getDate()) : 0;
      var tz = core ? core.mayanTzolkin(rd) : [0, 0];
      var animal = b ? (/\((\w+)\)/.exec(b().chinese.month) || [])[1] : null;
      var ANIMALS = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
      var faces = [
        { cls: "f-zodiac", items: "♈♉♊♋♌♍♎♏♐♑♒♓".split(""), sym: true, at: Math.floor(sunLon / 30) % 12, sun: sunLon },
        { cls: "f-maya", items: core ? core.MAYA_TZOLKIN : [], small: true, at: tz[1] },
        { cls: "f-clock", items: ["12", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"], hand: true },
        { cls: "f-branch", items: "子丑寅卯辰巳午未申酉戌亥".split(""), at: animal ? ANIMALS.indexOf(animal) : -1 },
        { cls: "f-hebrew", items: "הוזחטילנסעצק".split(""), at: Math.floor(sunLon / 30) % 12 }
      ];
      var handEl = null;
      faces.forEach(function (f, fi) {
        var L = layer("face " + f.cls), n = f.items.length, step = 360 / n;
        L.style.setProperty("--i", fi); L.style.setProperty("--n", faces.length);
        el("path", { class: "f-band", "fill-rule": "evenodd",
          d: "M" + (MC - 668) + "," + MC + "a668,668 0 1,0 1336,0a668,668 0 1,0 -1336,0Z M" + (MC - 640) + "," + MC + "a640,640 0 1,0 1280,0a640,640 0 1,0 -1280,0Z" }, L);
        f.items.forEach(function (t, k) {
          var p0 = onRim(k * step - (f.hand ? step / 2 : 0), 640), p1 = onRim(k * step - (f.hand ? step / 2 : 0), 668);
          el("line", { class: "f-div", x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y }, L);
          var mid = onRim(f.hand ? k * step : k * step + step / 2, 654);
          var tx = el("text", { class: "f-txt" + (f.sym ? " sym" : "") + (f.small ? " small" : "") + (k === f.at ? " now" : ""), x: mid.x, y: mid.y }, L);
          tx.textContent = f.sym ? t + TEXT : t;
          if (f.small) tx.setAttribute("transform", "rotate(" + (k * step + step / 2) + " " + mid.x.toFixed(1) + " " + mid.y.toFixed(1) + ")");
        });
        if (f.sun != null) {
          var s0 = onRim(f.sun, 634), s1 = onRim(f.sun, 672), sc = onRim(f.sun, 682);
          el("line", { class: "f-mark", x1: s0.x, y1: s0.y, x2: s1.x, y2: s1.y }, L);
          el("circle", { class: "f-sun", cx: sc.x, cy: sc.y, r: 6 }, L);
        }
        if (f.hand) handEl = el("path", { class: "f-hand", d: "M" + MC + "," + (MC - 632) + "l-6,-18l6,-6l6,6z" }, L);
      });
      function setHand() {
        var d = new Date(), deg = ((d.getHours() % 12) + d.getMinutes() / 60) * 30;
        if (handEl) handEl.setAttribute("transform", "rotate(" + deg.toFixed(2) + " " + MC + " " + MC + ")");
      }
      setHand(); setInterval(setHand, 60000);

      rimGears = [gA, gB];
      return box;
    }

    // eras and lanes (timeline only)
    var gEra = el("g", { class: "eras" }, svg), spans = [];
    data.eras.forEach(function (e, i) {
      var g = el("g", { class: "era" }, gEra);
      el("line", { x1: e.from, x2: e.from, y1: 64, y2: CH - 30 }, g);
      el("text", { class: "e-name", x: e.from + 14, y: 34 }, g).textContent = e.label;
      spans.push({ t: el("text", { class: "e-span", x: e.from + 14, y: 53 }, g), from: e.year, to: data.eras[i + 1] ? data.eras[i + 1].year : null });
    });
    var gLane = el("g", { class: "lanes" }, svg);
    Object.keys(data.worlds).forEach(function (w) {
      var y = data.worlds[w].y;
      el("line", { class: "lane", x1: 40, x2: CW - 20, y1: y, y2: y, stroke: "var(--w-" + w + ")" }, gLane);
      el("text", { class: "lane-name", x: 52, y: y - 9, fill: "var(--w-" + w + ")" }, gLane).textContent = data.worlds[w].label;
    });
    el("line", { class: "lane margin", x1: 40, x2: CW - 20, y1: MARGIN, y2: MARGIN }, gLane);

    // edges
    var gEdge = el("g", { class: "edges" }, svg);
    var gSpark = el("g", { class: "sparks" }, live);
    var gPulse = el("g", { class: "pulses" }, live);
    var edges = data.edges.filter(function (e) { return byId[e[0]] && byId[e[1]]; }).map(function (e, i) {
      var a = byId[e[0]], b = byId[e[1]], kind = KIND[e[2]];
      var g = el("g", { class: "edge " + kind }, gEdge);
      var rail = el("path", { class: "rail" }, g);
      var bore = el("path", { class: "bore" }, g);
      var mark = kind === "attested"
        ? el("rect", { class: "seal", width: 6, height: 6, x: -3, y: -3 }, g)
        : el("circle", { class: "witness", r: 3 }, g);
      var hit = el("path", { class: "hit" }, g);
      var shared = a.worlds.filter(function (w) { return b.worlds.indexOf(w) > -1; });
      var world = shared[0] || a.worlds[0];
      var spark = el("circle", { class: "spark " + kind, r: kind === "attested" ? 3 : 2.2 }, gSpark);
      if (kind === "attested") {
        spark.setAttribute("fill", "var(--w-" + world + ")");
        if (!LITE) spark.style.filter = "drop-shadow(0 0 4px var(--w-" + world + "))";
      }
      var ed = { i: i, from: e[0], to: e[1], kind: kind, world: world, g: g, rail: rail, bore: bore,
        mark: mark, hit: hit, spark: spark, len: 1, phase: Math.random() };
      if (FAINT[a.tier] || FAINT[b.tier]) { g.classList.add("faint"); spark.classList.add("faint"); }
      if (e[1] === "you") { g.classList.add("to-core"); spark.classList.add("to-core"); }
      hit.addEventListener("pointerenter", function (ev) { showTip(ed, ev); });
      hit.addEventListener("pointermove", moveTip);
      hit.addEventListener("pointerleave", hideTip);
      return ed;
    });

    // geometry
    function bez(a, b) {
      if (layout === "chain") {
        var dx = Math.max(60, (b.x - a.x) * 0.5);
        return [a, { x: a.x + dx, y: a.y }, { x: b.x - dx, y: b.y }, b];
      }
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, nx = -(b.y - a.y), ny = b.x - a.x;
      return [a, { x: mx + nx * 0.16, y: my + ny * 0.16 }, b];
    }
    function at(p, t) {
      var u = 1 - t;
      if (p.length === 3) return { x: u * u * p[0].x + 2 * u * t * p[1].x + t * t * p[2].x, y: u * u * p[0].y + 2 * u * t * p[1].y + t * t * p[2].y };
      return { x: u*u*u*p[0].x + 3*u*u*t*p[1].x + 3*u*t*t*p[2].x + t*t*t*p[3].x,
               y: u*u*u*p[0].y + 3*u*u*t*p[1].y + 3*u*t*t*p[2].y + t*t*t*p[3].y };
    }
    function dOf(p) {
      var f = function (q) { return q.x.toFixed(1) + "," + q.y.toFixed(1); };
      return p.length === 3 ? "M" + f(p[0]) + " Q" + f(p[1]) + " " + f(p[2])
        : "M" + f(p[0]) + " C" + f(p[1]) + " " + f(p[2]) + " " + f(p[3]);
    }
    function waver(p, seed) { // a claimed descent never runs straight
      var pts = [], N = 40, amp = layout === "chain" ? 5 : 4;
      for (var k = 0; k <= N; k++) {
        var t = k / N, q = at(p, t), q2 = at(p, Math.min(1, t + 0.01)), q1 = at(p, Math.max(0, t - 0.01));
        var tx = q2.x - q1.x, ty = q2.y - q1.y, L = Math.hypot(tx, ty) || 1;
        var off = amp * Math.sin(t * Math.PI * 7 + seed) * Math.sin(t * Math.PI);
        pts.push((k ? "L" : "M") + (q.x - ty / L * off).toFixed(1) + "," + (q.y + tx / L * off).toFixed(1));
      }
      return pts.join(" ");
    }
    // A link into the centre, or between two links on one ring, keeps its exact
    // shape as the rings turn: the curve construction commutes with rotation
    // about the centre. Draw it once at rest and turn it; only links that
    // cross between rings need their geometry rebuilt.
    function shape() {
      var spinning = layout === "mesh" && !morph;
      edges.forEach(function (e) {
        if (spinning && e.omega !== null) {
          if (!e.based) { geom(e, meshAtT(e.from, 0), meshAtT(e.to, 0)); e.based = true; }
          e.ang = e.omega * spinT; e.ca = Math.cos(e.ang); e.sa = Math.sin(e.ang);
          e.g.setAttribute("transform", "rotate(" + (e.ang * 180 / Math.PI).toFixed(3) + " " + MC + " " + MC + ")");
        } else {
          if (e.based || e.ang) { e.based = false; e.ang = 0; e.g.removeAttribute("transform"); }
          geom(e, pos[e.from], pos[e.to]);
        }
      });
      data.nodes.forEach(function (n) { nodeEls[n.id].setAttribute("transform", "translate(" + pos[n.id].x.toFixed(1) + "," + pos[n.id].y.toFixed(1) + ")"); });
      if (layout === "mesh") ringEls.forEach(function (g, r) {
        g.setAttribute("transform", "rotate(" + (SPIN[r] * spinT * 180 / Math.PI).toFixed(2) + " " + MC + " " + MC + ")");
      });
    }
    function geom(e, A, B) {
      (function () {
        var p = bez(A, B);
        if (layout === "mesh" && e.kind === "claimed") p = [p[0], { x: p[0].x + p[2].x - p[1].x, y: p[0].y + p[2].y - p[1].y }, p[2]];
        var d = e.kind === "claimed" ? waver(p, e.i) : dOf(p);
        e.rail.setAttribute("d", d); e.bore.setAttribute("d", d); e.hit.setAttribute("d", dOf(p));
        var m = at(p, 0.5);
        if (e.kind === "attested") e.mark.setAttribute("transform", "translate(" + m.x.toFixed(1) + "," + m.y.toFixed(1) + ") rotate(45)");
        else { e.mark.setAttribute("cx", m.x); e.mark.setAttribute("cy", m.y); }
        // sample the curve once per reshape; sparks then walk the table, not the DOM
        var S = 24, pts = [], cum = [0], prev = null;
        for (var k = 0; k <= S; k++) {
          var q = at(p, k / S); pts.push(q);
          if (prev) cum.push(cum[k - 1] + Math.hypot(q.x - prev.x, q.y - prev.y));
          prev = q;
        }
        e.pts = pts; e.cum = cum; e.len = cum[S] || 1;
      })();
    }

    // nodes: the silhouette says what a link is; size says how much it carried
    function poly(pts) { return "M" + pts.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" L") + " Z"; }
    function silhouette(kind, r) {
      var i, pts = [];
      if (kind === "text") { var h = r * 0.88, c = 3; return "M" + (-h + c) + "," + (-h) + " H" + (h - c) + " Q" + h + "," + (-h) + " " + h + "," + (-h + c) + " V" + (h - c) + " Q" + h + "," + h + " " + (h - c) + "," + h + " H" + (-h + c) + " Q" + (-h) + "," + h + " " + (-h) + "," + (h - c) + " V" + (-h + c) + " Q" + (-h) + "," + (-h) + " " + (-h + c) + "," + (-h) + " Z"; }
      if (kind === "order") { for (i = 0; i < 6; i++) pts.push([Math.cos(i * Math.PI / 3) * r * 1.08, Math.sin(i * Math.PI / 3) * r * 1.08]); return poly(pts); }
      if (kind === "practice") { var q = r * 1.22; return poly([[0, -q], [q, 0], [0, q], [-q, 0]]); }
      if (kind === "myth") { for (i = 0; i < 16; i++) { var rr = i % 2 ? r * 0.86 : r * 1.2, a = i * Math.PI / 8 - Math.PI / 2; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); } return poly(pts); }
      if (kind === "media") { var m = r * 0.9, cl = r * 0.45; return poly([[-m + cl, -m], [m, -m], [m, m - cl], [m - cl, m], [-m, m], [-m, -m + cl]]); }
      return "M" + (-r) + ",0 A" + r + "," + r + " 0 1,0 " + r + ",0 A" + r + "," + r + " 0 1,0 " + (-r) + ",0 Z";
    }
    var gNode = el("g", { class: "nodes" }, svg);
    var order = data.nodes.slice().sort(function (a, b) { return chainPos[a.id].x - chainPos[b.id].x || chainPos[a.id].y - chainPos[b.id].y; });
    var nodeEls = {}, yrEls = {};
    order.forEach(function (n) {
      var faint = FAINT[n.tier];
      var g = el("g", { class: "node t-" + n.tier + (n.knot ? " knot" : "") + (faint ? " faint" : "") + (n.id === "you" ? " core" : ""),
        tabindex: 0, role: "button", "aria-label": n.name + ", " + n.when }, gNode);
      g.dataset.id = n.id;
      var r = faint ? 7 : n.id === "you" ? 30 : n.knot ? 22 : n.tier === "major" ? 17 : 13;
      if (n.saturn) el("ellipse", { class: "saturn", rx: 46, ry: 11 }, el("g", { class: "saturn-spin" }, g));
      g.classList.add("k-" + (n.kind || "person"));
      if (n.kind === "myth") el("circle", { class: "echo", cx: 2.5, cy: -2.5, r: r + 6 }, g);
      el("circle", { class: "ring", r: r + 5 }, g);
      el("path", { class: "disc", d: silhouette(n.kind, r) }, g);
      el("text", { class: "glyph" + (/^\d+$/.test(n.glyph) ? " num" : ""), x: 0, y: 1 }, g).textContent = glyph(n.glyph || "·");
      if (!faint) {
        var k = n.worlds.length;
        n.worlds.forEach(function (w, i) {
          var ang = Math.PI / 2 + (i - (k - 1) / 2) * 0.42;
          el("circle", { r: 2.5, cx: Math.cos(ang) * (r + 5), cy: Math.sin(ang) * (r + 5), fill: "var(--w-" + w + ")" }, g);
        });
      }
      el("text", { class: "label", x: 0, y: r + (faint ? 16 : 24) }, g).textContent = n.short || n.name;
      yrEls[n.id] = el("text", { class: "yr", x: 0, y: r + (faint ? 28 : 39) }, g);
      nodeEls[n.id] = g;
    });

    edges.forEach(function (e) {
      var a = slot[e.from], b = slot[e.to];
      e.omega = e.from === "you" ? SPIN[b.r] : e.to === "you" ? SPIN[a.r] : a.r === b.r ? SPIN[a.r] : null;
      e.ang = 0; e.ca = 1; e.sa = 0;
    });
    var stack = document.createElement("div");
    stack.className = "chain-stack";
    stack.appendChild(buildRim()); stack.appendChild(svg); stack.appendChild(live);
    track.appendChild(stack);
    shape();

    // ── the timeline's present: fixed mid-view, the chain slides under it ──
    var padPx = 0, nowX = CW;
    function scale() { return svg.getBoundingClientRect().width / CW; }
    function sizeTrack() {
      padPx = layout === "chain" ? Math.round(scroller.clientWidth / 2) : 0;
      track.style.paddingLeft = track.style.paddingRight = padPx + "px";
    }
    function scrollToX(x, smooth) {
      scroller.scrollTo({ left: Math.max(0, x * scale()), behavior: smooth && !still ? "smooth" : "auto" });
    }
    function readNow() {
      if (layout !== "chain") return;
      nowX = scroller.scrollLeft / scale();
      nowBox.querySelector("span").textContent = calYear(cal, yearAtX(nowX));
      var end = nowX >= CW - 22;
      data.nodes.forEach(function (n) { nodeEls[n.id].classList.toggle("future", !end && chainPos[n.id].x > nowX + 2); });
      edges.forEach(function (e) {
        var f = !end && chainPos[e.to].x > nowX + 2;
        e.g.classList.toggle("future", f); e.spark.classList.toggle("future", f);
      });
    }
    scroller.addEventListener("scroll", function () { requestAnimationFrame(readNow); }, { passive: true });
    window.addEventListener("resize", function () { if (layout === "chain") { var x = nowX; sizeTrack(); scrollToX(x); } });

    function relabel() {
      data.nodes.forEach(function (n) { yrEls[n.id].textContent = n.id === "you" ? calYear(cal, 2026) : n.tier === "read" ? readOn(n.reading[0].end) : fmt(n.year, n.approx); });
      spans.forEach(function (s) {
        s.t.textContent = fmt(s.from, s.from < 0) + (s.to !== null ? " – " + calYear(cal, s.to) : " – now");
      });
      readNow();
      root.querySelector(".chain-cal-name").textContent = CALS.filter(function (c) { return c.key === cal; })[0].name;
      if (selected) fillCard(selected);
    }

    // tooltip on a link
    function showTip(e, ev) {
      e.g.classList.add("hot");
      tip.innerHTML = esc(byId[e.from].short || byId[e.from].name) + " → " + esc(byId[e.to].short || byId[e.to].name) +
        '<em class="' + e.kind + '">' + e.kind + "</em>";
      tip.hidden = false; moveTip(ev);
    }
    function moveTip(ev) {
      var r = root.querySelector(".chain-stage").getBoundingClientRect();
      tip.style.left = (ev.clientX - r.left) + "px"; tip.style.top = (ev.clientY - r.top) + "px";
    }
    function hideTip() { tip.hidden = true; edges.forEach(function (e) { e.g.classList.remove("hot"); }); }

    // tracing
    function clearLit() { svg.querySelectorAll(".lit").forEach(function (x) { x.classList.remove("lit"); }); }
    function light(ids, test) {
      clearLit();
      ids.forEach(function (id) { nodeEls[id].classList.add("lit"); });
      edges.forEach(function (e) { if (test(e)) { e.g.classList.add("lit"); e.spark.classList.add("lit"); } });
      both(function (x) { x.classList.add("tracing"); });
    }
    function neighbours(id) {
      light([id].concat(up[id].concat(down[id]).map(function (h) { return h.id; })), function (e) { return e.from === id || e.to === id; });
    }
    function walk(map, start) {
      var depth = {}, queue = [start]; depth[start] = 0;
      while (queue.length) {
        var cur = queue.shift();
        map[cur].forEach(function (h) { if (!(h.id in depth)) { depth[h.id] = depth[cur] + 1; queue.push(h.id); } });
      }
      return depth;
    }
    var pulses = [];
    function addPulse(e, start, reverse) {
      pulses.push({ e: e, start: start, reverse: reverse, c: el("circle", { class: "pulse", r: 4.5, opacity: 0 }, gPulse) });
      kick();
    }
    function line(id, pulse) {
      var anc = walk(up, id), des = walk(down, id);
      light(Object.keys(anc).concat(Object.keys(des)), function (e) {
        return (e.to in anc && e.from in anc) || (e.from in des && e.to in des);
      });
      if (pulse && !still) {
        var now = performance.now();
        edges.forEach(function (e) {
          if (e.to in anc && e.from in anc) addPulse(e, now + anc[e.to] * 380, true);
          else if (e.from in des && e.to in des) addPulse(e, now + des[e.from] * 380, false);
        });
      }
    }
    function chime(id) { // every link that touches this one rings, farthest last
      if (still) return;
      var both = {}, q = [id]; both[id] = 0;
      while (q.length) {
        var cur = q.shift();
        up[cur].concat(down[cur]).forEach(function (h) { if (!(h.id in both)) { both[h.id] = both[cur] + 1; q.push(h.id); } });
      }
      Object.keys(both).forEach(function (k) {
        var c = el("circle", { class: "chime", cx: pos[k].x, cy: pos[k].y, r: 20 }, gPulse);
        c.style.animationDelay = (both[k] * 0.17) + "s";
        setTimeout(function () { c.remove(); }, 1500 + both[k] * 170);
      });
    }

    var selected = null;
    function restore() { if (selected) line(selected, false); else { clearLit(); both(function (x) { x.classList.remove("tracing"); }); } }

    // the card
    function hops(list) {
      return list.map(function (h) {
        var n = byId[h.id];
        return '<button type="button" class="' + h.kind + '" data-go="' + n.id + '">' + esc(n.short || n.name) + "</button>";
      }).join("");
    }
    function fillCard(id) {
      var n = byId[id];
      var w = FAINT[n.tier] ? "" : n.worlds.map(function (k) { return "<span>" + iconHTML(k) + esc(data.worlds[k].label) + "</span>"; }).join("");
      var other = cal !== "gregorian" && n.tier !== "read" ? " · <b>" + esc(id === "you" ? calYear(cal, 2026) : fmt(n.year, n.approx)) + "</b>" : "";
      var html = '<div class="c-glyph" aria-hidden="true">' + esc(glyph(n.glyph || "·")) + "</div>" +
        '<div class="c-body"><h2>' + esc(n.name) + '</h2><p class="c-when">' + esc(n.when) + other + "</p>" +
        '<div class="c-worlds"><span class="c-tier">' + TIERNAME[n.tier] + "</span>" +
        (KINDNAME[n.kind] ? '<span class="c-kind k-' + n.kind + '">' + KINDNAME[n.kind] + "</span>" : "") + w + "</div>" +
        (n.spark ? '<p class="c-spark">' + esc(n.spark) + "</p>" : "");
      if (n.reading && n.reading.length) html += '<div class="c-row c-shelf"><b>On the shelf</b>' + n.reading.map(function (r) {
        return "<span><i>" + esc(r.title) + "</i>" + (r.author && n.tier !== "read" ? " · " + esc(r.author) : "") +
          (readOn(r.end) ? " · " + readOn(r.end) : "") + "</span>";
      }).join("") + "</div>";
      if (up[id].length) html += '<div class="c-row"><b>Came through</b>' + hops(up[id]) + "</div>";
      if (down[id].length) html += '<div class="c-row"><b>Passed to</b>' + hops(down[id]) + "</div>";
      if (n.read && n.read.length) html += '<div class="c-row"><b>Read</b>' + n.read.map(function (l) {
        return '<a class="out" href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.label) + "</a>";
      }).join("") + "</div>";
      if (n.links && n.links.length) html += '<div class="c-row"><b>Here</b>' + n.links.map(function (l) {
        return '<a class="in" href="' + esc(l.href) + '">' + esc(l.label) + "</a>";
      }).join("") + "</div>";
      card.innerHTML = html + "</div>";
      card.hidden = false;
    }
    function select(id, scroll, quiet) {
      if (!byId[id]) return;
      if (selected) nodeEls[selected].classList.remove("selected");
      selected = id;
      nodeEls[id].classList.add("selected");
      line(id, !quiet);
      fillCard(id);
      history.replaceState(null, "", "#" + id);
      if (scroll && layout === "chain") scrollToX(chainPos[id].x, scroll !== "instant");
    }
    card.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-go]");
      if (!b) return;
      select(b.dataset.go, true);
      nodeEls[b.dataset.go].focus({ preventScroll: true });
    });

    // node events
    var dragged = false, hovering = false;
    svg.addEventListener("pointerenter", function () { hovering = true; });
    svg.addEventListener("pointerleave", function () { hovering = false; });
    order.forEach(function (n, i) {
      var g = nodeEls[n.id];
      g.addEventListener("mouseenter", function () { neighbours(n.id); });
      g.addEventListener("mouseleave", restore);
      g.addEventListener("focus", function () { neighbours(n.id); });
      g.addEventListener("blur", restore);
      g.addEventListener("click", function () { if (!dragged) select(n.id, true); });
      g.addEventListener("dblclick", function () { chime(n.id); });
      g.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); select(n.id, true); }
        var step = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
        if (step && order[i + step]) { ev.preventDefault(); var nx = order[i + step]; nodeEls[nx.id].focus({ preventScroll: true }); select(nx.id, true); }
      });
    });

    // worlds: hover lights a world's links, a press keeps only that world awake
    root.querySelectorAll("[data-world]").forEach(function (b) {
      var w = b.dataset.world;
      var lane = function () {
        light(data.nodes.filter(function (n) { return n.worlds.indexOf(w) > -1; }).map(function (n) { return n.id; }),
          function (e) { return byId[e.from].worlds.indexOf(w) > -1 && byId[e.to].worlds.indexOf(w) > -1; });
      };
      b.addEventListener("mouseenter", lane);
      b.addEventListener("focus", lane);
      b.addEventListener("mouseleave", restore);
      b.addEventListener("blur", restore);
      b.addEventListener("click", function () {
        var on = svg.getAttribute("data-world") !== w;
        root.querySelectorAll("[data-world]").forEach(function (o) { o.setAttribute("aria-pressed", on && o === b); });
        both(function (x) { if (on) x.setAttribute("data-world", w); else x.removeAttribute("data-world"); });
        data.nodes.forEach(function (n) { nodeEls[n.id].classList.toggle("off", on && n.worlds.indexOf(w) < 0); });
        edges.forEach(function (e) { e.spark.classList.toggle("off", on && e.world !== w); });
      });
    });

    // the cabinet of specimens
    var cabinet = root.querySelector(".chain-kinds");
    if (cabinet) [["myth", "Myth & legend"], ["text", "Text"], ["practice", "Practice"], ["order", "Order"], ["person", "Person"], ["media", "Media"]].forEach(function (kd) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "kind k-" + kd[0]; b.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-label", kd[1]); b.dataset.name = kd[1];
      b.innerHTML = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="' + silhouette(kd[0], 11) + '"/></svg>';
      cabinet.appendChild(b);
      var lightKind = function () {
        light(data.nodes.filter(function (n) { return n.kind === kd[0]; }).map(function (n) { return n.id; }), function () { return false; });
      };
      b.addEventListener("mouseenter", lightKind); b.addEventListener("focus", lightKind);
      b.addEventListener("mouseleave", restore); b.addEventListener("blur", restore);
      b.addEventListener("click", function () {
        var on = svg.getAttribute("data-kind") !== kd[0];
        cabinet.querySelectorAll("button").forEach(function (o) { o.setAttribute("aria-pressed", on && o === b); });
        both(function (x) { if (on) x.setAttribute("data-kind", kd[0]); else x.removeAttribute("data-kind"); });
        data.nodes.forEach(function (n) { nodeEls[n.id].classList.toggle("unkind", on && n.kind !== kd[0] && n.id !== "you"); });
      });
    });

    // orbits <-> timeline
    var flatBtn = root.querySelector("[data-flat]"), morph = null;
    function target(id) { return layout === "mesh" ? meshAt(id) : chainPos[id]; }
    flatBtn.addEventListener("click", function () {
      var toChain = layout === "mesh";
      flatBtn.setAttribute("aria-pressed", toChain);
      both(function (x) { x.classList.add("fading"); });
      setTimeout(function () {
        layout = toChain ? "chain" : "mesh";
        root.classList.toggle("mesh", !toChain);
        both(function (x) { x.setAttribute("viewBox", toChain ? "0 0 " + CW + " " + CH : "0 0 " + MW + " " + MW); });
        nowBox.hidden = !toChain;
        var from = {};
        data.nodes.forEach(function (n) {
          from[n.id] = toChain ? { x: chainPos[n.id].x - 90, y: CH / 2 } : { x: MC, y: MC };
        });
        if (!toChain) {
          data.nodes.forEach(function (n) { nodeEls[n.id].classList.remove("future"); });
          edges.forEach(function (e) { e.g.classList.remove("future"); e.spark.classList.remove("future"); });
        }
        sizeTrack();
        if (toChain) { scrollToX(selected ? chainPos[selected].x : CW - 20); readNow(); }
        morph = { t0: performance.now(), from: from, dur: still ? 0 : 1400 };
        kick();
        both(function (x) { x.classList.remove("fading"); });
      }, 350);
    });

    // drag to pan
    var startX = 0, startLeft = 0, held = false;
    scroller.addEventListener("pointerdown", function (ev) {
      if (layout !== "chain" || ev.pointerType !== "mouse" || ev.button !== 0) return;
      held = true; dragged = false; startX = ev.clientX; startLeft = scroller.scrollLeft;
    });
    window.addEventListener("pointermove", function (ev) {
      if (!held) return;
      var dx = ev.clientX - startX;
      if (Math.abs(dx) > 4) { dragged = true; scroller.classList.add("dragging"); }
      if (dragged) scroller.scrollLeft = startLeft - dx;
    });
    window.addEventListener("pointerup", function () { held = false; scroller.classList.remove("dragging"); setTimeout(function () { dragged = false; }, 0); });

    // the calendar ring
    var ringOpen = false, dial, calEls = [];
    function buildRing() {
      var s = el("svg", { viewBox: "0 0 440 440", role: "dialog", "aria-label": "Calendars" });
      var slow = el("g", { class: "slow" }, s), slow2 = el("g", { class: "slow rev" }, s);
      el("circle", { cx: 220, cy: 220, r: 212, class: "fine" }, slow);
      el("circle", { cx: 220, cy: 220, r: 204 }, slow);
      el("circle", { cx: 220, cy: 220, r: 126, class: "fine" }, slow2);
      el("circle", { cx: 220, cy: 220, r: 92 }, slow2);
      var k, a;
      for (k = 0; k < 66; k++) {
        a = k / 66 * Math.PI * 2; var r1 = k % 6 ? 198 : 190;
        el("line", { class: "spoke", x1: 220 + Math.cos(a) * r1, y1: 220 + Math.sin(a) * r1, x2: 220 + Math.cos(a) * 204, y2: 220 + Math.sin(a) * 204 }, slow);
      }
      for (k = 0; k < 23; k++) {
        a = k / 23 * Math.PI * 2;
        el("line", { class: "spoke", x1: 220 + Math.cos(a) * 92, y1: 220 + Math.sin(a) * 92, x2: 220 + Math.cos(a) * 126, y2: 220 + Math.sin(a) * 126 }, slow2);
      }
      dial = el("g", { class: "dial" }, s);
      calEls = CALS.map(function (c, i) {
        var ang = (i / CALS.length) * Math.PI * 2 - Math.PI / 2;
        var g = el("g", { class: "cal", tabindex: 0, role: "button", "aria-label": c.name }, dial);
        var t = el("text", { x: 220 + Math.cos(ang) * 160, y: 220 + Math.sin(ang) * 160 }, g);
        t.textContent = c.name;
        t.style.transformBox = "fill-box"; t.style.transformOrigin = "center";
        t.style.transition = "transform 1.1s cubic-bezier(.2,.8,.2,1), fill .2s";
        var pick = function (ev) { ev.stopPropagation(); choose(i); };
        g.addEventListener("click", pick);
        g.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") pick(ev); });
        return { g: g, t: t };
      });
      el("text", { class: "core-name", x: 220, y: 204 }, s);
      el("text", { class: "core-year", x: 220, y: 242 }, s);
      ringBox.appendChild(s);
      ringBox.addEventListener("click", closeRing);
      document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && ringOpen) closeRing(); });
    }
    function turnTo(i) {
      var deg = -(i / CALS.length) * 360;
      dial.style.transform = "rotate(" + deg + "deg)";
      calEls.forEach(function (c, j) { c.t.style.transform = "rotate(" + (-deg) + "deg)"; c.g.classList.toggle("on", j === i); });
      ringBox.querySelector(".core-name").textContent = CALS[i].name;
      ringBox.querySelector(".core-year").textContent = calYear(CALS[i].key, 2026);
    }
    function choose(i) { cal = CALS[i].key; turnTo(i); relabel(); setTimeout(closeRing, still ? 0 : 900); }
    function closeRing() { ringOpen = false; ringBox.hidden = true; root.querySelector("[data-cal-open]").focus(); }
    root.querySelector("[data-cal-open]").addEventListener("click", function () {
      if (!dial) buildRing();
      ringOpen = true; ringBox.hidden = false;
      var i = 0; CALS.forEach(function (c, j) { if (c.key === cal) i = j; });
      turnTo(i);
      calEls[i].g.focus();
    });

    // one clock for the orbits, sparks, pulses and the unfurl. The rings turn
    // under a pixel a second, so their geometry refreshes a few times a second,
    // not every frame; phones refresh less and carry fewer sparks.
    var lite = LITE, tick = 0;
    var SHAPE_MS = lite ? 650 : 220, lastShape = 0, onscreen = true, running = false;
    edges.forEach(function (e) { e.idle = lite && (e.g.classList.contains("to-core") || e.g.classList.contains("faint")); if (e.idle) e.spark.style.display = "none"; });
    function pointAt(e, s) {
      var c = e.cum, i = 1;
      while (i < c.length - 1 && c[i] < s) i++;
      var seg = c[i] - c[i - 1] || 1, f = Math.max(0, Math.min(1, (s - c[i - 1]) / seg));
      var a = e.pts[i - 1], b = e.pts[i];
      var x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
      if (!e.ang) return { x: x, y: y };
      var dx = x - MC, dy = y - MC;
      return { x: MC + dx * e.ca - dy * e.sa, y: MC + dx * e.sa + dy * e.ca };
    }
    function kick() { if (!running && onscreen && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { onscreen = es[0].isIntersecting; kick(); }).observe(scroller);
    document.addEventListener("visibilitychange", kick);
    var last = performance.now();
    function frame(t) {
      if (!onscreen || document.hidden) { running = false; return; }
      var dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t;
      var moving = false;
      if (layout === "mesh" && !still && !hovering && !ringOpen) { spinT += dt; moving = true; }
      if (morph) {
        var done = true;
        data.nodes.forEach(function (n, j) {
          var k = morph.dur ? Math.min(1, Math.max(0, (t - morph.t0 - j * 14) / morph.dur)) : 1;
          if (k < 1) done = false;
          var e = 1 - Math.pow(1 - k, 3), to = target(n.id), fr = morph.from[n.id];
          pos[n.id] = { x: fr.x + (to.x - fr.x) * e, y: fr.y + (to.y - fr.y) * e };
        });
        if (done) morph = null;
        shape();
      } else if (moving && t - lastShape > SHAPE_MS) {
        lastShape = t;
        data.nodes.forEach(function (n) { pos[n.id] = meshAt(n.id); });
        shape();
      }
      var flat = layout === "chain";
      // the rim's gears are geared to the outer rings: each tick lands when its
      // ring has turned one tooth further
      if (rimGears && layout === "mesh") {
        var gA = Math.floor(SPIN[4] * spinT * 180 / Math.PI), gB = Math.ceil(SPIN[5] * spinT * 180 / Math.PI / 3.75) * 3.75;
        if (gA !== gearDeg[0]) { gearDeg[0] = gA; rimGears[0].style.transform = "rotate(" + gA + "deg)"; }
        if (gB !== gearDeg[1]) { gearDeg[1] = gB; rimGears[1].style.transform = "rotate(" + gB + "deg)"; }
      }
      edges.forEach(function (e) {
        if (e.idle || (flat && (e.g.classList.contains("to-core") || e.g.classList.contains("faint")))) return;
        var s;
        if (e.kind === "attested") { e.phase = (e.phase + dt * 72 / e.len) % 1; s = e.phase * e.len; }
        else { var ph = ((t / 1000) * 0.09 + e.phase) % 1; s = (0.5 - 0.5 * Math.cos(ph * Math.PI * 2)) * e.len; }
        var p = pointAt(e, s);
        e.spark.setAttribute("cx", p.x); e.spark.setAttribute("cy", p.y);
      });
      for (var i = pulses.length - 1; i >= 0; i--) {
        var pu = pulses[i], u = (t - pu.start) / 650;
        if (u < 0) continue;
        if (u >= 1) { pu.c.remove(); pulses.splice(i, 1); continue; }
        var q = pu.e.kind === "claimed" ? (u < .8 ? u / .8 : 1 - (u - .8) * 1.4) : u;
        if (pu.reverse) q = 1 - q;
        var pp = pointAt(pu.e, q * pu.e.len);
        pu.c.setAttribute("cx", pp.x); pu.c.setAttribute("cy", pp.y);
        pu.c.setAttribute("opacity", Math.sin(u * Math.PI));
      }
      if (!still || morph || pulses.length) requestAnimationFrame(frame); else running = false;
    }
    relabel();
    kick();
    var start = location.hash.slice(1);
    if (byId[start]) select(start, "instant", true);
  }
})();
