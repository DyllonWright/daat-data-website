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
  var FACE_S = 16; // seconds each calendar face holds the rim

  // The masthead's glow sweeps by repainting; off-screen, hold it still.
  var mast = document.querySelector(".masthead");
  if (mast && "IntersectionObserver" in window) new IntersectionObserver(function (es) {
    mast.classList.toggle("at-rest", !es[0].isIntersecting);
  }).observe(mast);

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
    fetch("data/synchromesh.json?v=10").then(function (r) { return r.json(); }),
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

    var svg = el("svg", { class: "chain-svg scene", viewBox: "0 0 " + MW + " " + MW, "aria-hidden": "true" });
    // the links stand on a plane of their own, a little nearer than the chains
    var top = el("svg", { class: "chain-svg chain-live chain-top", viewBox: "0 0 " + MW + " " + MW, role: "group", "aria-label": "Synchromesh" });
    // sparks and pulses move every frame, so they paint into a canvas above
    // the scene: an SVG attribute write per spark per frame forces a style
    // recalc and a repaint, a canvas draw forces neither. Chimes stay SVG.
    var live = el("svg", { class: "chain-svg chain-live", viewBox: "0 0 " + MW + " " + MW, "aria-hidden": "true" });
    var sky = document.createElement("canvas");
    sky.className = "chain-svg chain-live chain-sky"; sky.setAttribute("aria-hidden", "true");
    var ctx = sky.getContext("2d");
    function both(f) { f(svg); f(live); f(sky); f(top); }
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
    var rimGears = null, gearDeg = [null, null], ouroTick = null;
    function buildRim() {
      var box = document.createElement("div");
      box.className = "chain-rim"; box.setAttribute("aria-hidden", "true");
      // the dish, the light across it and the gear: rendered brass under the live lines
      box.innerHTML = '<img class="dish" src="assets/props/synchromesh-dish.webp" width="2200" height="2200" alt="" decoding="async"><i class="sheen"></i><i class="glint"></i>';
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
      var wheel = document.createElement("img");
      wheel.className = "wheel"; wheel.src = "assets/props/synchromesh-gear.webp"; wheel.alt = ""; wheel.width = wheel.height = 2200; wheel.decoding = "async";
      box.appendChild(wheel);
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

      // One length of time drives the faces and the snake both, and the
      // scales read their moment off the faces' own animation clock, so the
      // two never drift. Heads and fades run on the compositor; the body
      // shows one more (or one fewer) scale per step, from frame().
      var ouroAt = FACE_S * (.02 * faces.length - .125); // mid-cross-fade
      box.style.setProperty("--face-s", FACE_S + "s");
      box.style.setProperty("--n", faces.length);
      box.style.setProperty("--ouro-at", ouroAt + "s");
      var ouro = document.createElement("div"), N = 96, R = 634;
      ouro.className = "ouro";
      function pc(u) { return (u / MW * 100).toFixed(3) + "%"; }
      var bodies = ["light", "dark"].map(function (tone, dark) {
        var g = document.createElement("div");
        g.className = "snake " + tone;
        var body = el("svg", { class: "body", viewBox: "0 0 " + MW + " " + MW }), scales = [];
        g.appendChild(body);
        for (var k = 0; k < N; k++) { // the tail thins over its last dozen scales
          var thin = Math.min(1, (dark ? N - 1 - k : k) / 12 * .75 + .25);
          scales.push(el("ellipse", { class: "scale", cx: MC, cy: MC - R, rx: 26, ry: (4.6 * thin).toFixed(2),
            transform: "rotate(" + ((k + .5) * 360 / N).toFixed(3) + " " + MC + " " + MC + ")" }, body));
        }
        var head = document.createElement("i"), w = 30, h = 22;
        head.className = "head";
        head.style.cssText = "left:" + pc(MC - w / 2) + ";top:" + pc(MC - R - h / 2) + ";width:" + pc(w) + ";height:" + pc(h) +
          ";transform-origin:50% " + ((R + h / 2) / h * 100).toFixed(2) + "%";
        head.innerHTML = '<svg viewBox="-15 -11 30 22"><path d="M-13,-4.5 Q-3,-10 7,-6.5 Q14.5,-3 14,0 Q14.5,3 7,6.5 Q-3,10 -13,4.5 Z"/><circle cx="5.5" cy="-2.6" r="1.7"/></svg>';
        g.appendChild(head);
        ouro.appendChild(g);
        return { scales: scales, on: [] };
      });
      box.appendChild(ouro);
      var faceEl = box.querySelector(".face"), faceAnim = null, ouroLast = -1;
      function show(b, k, v) { if (b.on[k] !== v) { b.on[k] = v; b.scales[k].classList.toggle("on", v); } }
      // light: scales appear behind the head; dark: the head eats them
      ouroTick = function () {
        if (!faceAnim || faceAnim.playState !== "running") faceAnim = faceEl.getAnimations()[0] || null;
        var t = faceAnim ? faceAnim.currentTime : null;
        if (still || t == null) t = ouroAt * 1000 + FACE_S * 1000 * .999; // at rest: a closed ring
        // the light body's lead scale sits just behind the head's centre, so
        // it meets the back of the head and never pokes past the nose
        var cyc = (((t / 1000 - ouroAt) / (2 * FACE_S)) % 1 + 1) % 1, pos = cyc * 2 * N,
          s = Math.floor(pos), sl = Math.floor(pos - .6), key = s * 1000 + sl;
        if (key === ouroLast) return;
        ouroLast = key;
        for (var k = 0; k < N; k++) {
          show(bodies[0], k, s < N ? k <= sl : s < N * 1.1);
          show(bodies[1], k, s >= N ? k > s - N : s >= N * .9);
        }
      };
      ouroTick();

      rimGears = [gA, wheel];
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

    // a spark or pulse renders once into a small bitmap, glow included, and
    // each frame stamps the bitmap: no per-frame blur
    var tones = getComputedStyle(root), sprites = {};
    function sprite(v, r, blur, glowV) {
      var id = v + r + blur + glowV;
      if (sprites[id]) return sprites[id];
      var q = 4, h = r + blur * 2 + 1, c = document.createElement("canvas"), x = c.getContext("2d");
      var col = v.charAt(0) === "-" ? tones.getPropertyValue(v).trim() || "#c9a24b" : v;
      c.width = c.height = Math.ceil(h * 2 * q);
      if (blur) { x.shadowColor = glowV ? tones.getPropertyValue(glowV).trim() || col : col; x.shadowBlur = blur * q; }
      x.fillStyle = col; x.beginPath(); x.arc(h * q, h * q, r * q, 0, Math.PI * 2); x.fill();
      return (sprites[id] = { c: c, h: h });
    }

    // edges
    var gEdge = el("g", { class: "edges" }, svg);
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
      var ed = { i: i, from: e[0], to: e[1], kind: kind, world: world, worlds: shared.length ? shared : [world], tint: null,
        g: g, rail: rail, bore: bore,
        mark: mark, hit: hit, len: 1, phase: Math.random(),
        faint: !!(FAINT[a.tier] || FAINT[b.tier]), core: e[1] === "you", lit: false, off: false, future: false };
      ed.sp = kind === "attested" ? sprite("--w-" + world, 3, LITE ? 0 : 4) : sprite("--smoke", 2.2, 0);
      if (ed.faint) g.classList.add("faint");
      if (ed.core) g.classList.add("to-core");
      hit.addEventListener("pointerenter", function (ev) { if (ev.pointerType !== "touch" && !LITE) showTip(ed, ev); });
      hit.addEventListener("pointermove", moveTip);
      hit.addEventListener("pointerleave", hideTip);
      return ed;
    });

    // geometry
    function bez(a, b, slack) {
      if (layout === "chain") {
        var dx = Math.max(60, (b.x - a.x) * 0.5);
        return [a, { x: a.x + dx, y: a.y }, { x: b.x - dx, y: b.y }, b];
      }
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, nx = -(b.y - a.y), ny = b.x - a.x;
      return [a, { x: mx + nx * 0.16 * slack, y: my + ny * 0.16 * slack }, b];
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
    function slope(p, t) {
      var u = 1 - t;
      if (p.length === 3) return { x: 2 * u * (p[1].x - p[0].x) + 2 * t * (p[2].x - p[1].x), y: 2 * u * (p[1].y - p[0].y) + 2 * t * (p[2].y - p[1].y) };
      return { x: 3*u*u*(p[1].x - p[0].x) + 6*u*t*(p[2].x - p[1].x) + 3*t*t*(p[3].x - p[2].x),
               y: 3*u*u*(p[1].y - p[0].y) + 6*u*t*(p[2].y - p[1].y) + 3*t*t*(p[3].y - p[2].y) };
    }
    // a claimed descent never runs straight: its wave never changes, so the
    // profile computes once per link and each reshape only re-projects it
    function waver(p, e) {
      var N = 40, amp = layout === "chain" ? 5 : 4, w = e.wave, out = "";
      if (!w) { w = e.wave = []; for (var j = 0; j <= N; j++) w.push(Math.sin(j / N * Math.PI * 7 + e.i) * Math.sin(j / N * Math.PI)); }
      for (var k = 0; k <= N; k++) {
        var t = k / N, q = at(p, t), d = slope(p, t), L = Math.hypot(d.x, d.y) || 1, off = amp * w[k];
        out += (k ? " L" : "M") + (q.x - d.y / L * off).toFixed(1) + "," + (q.y + d.x / L * off).toFixed(1);
      }
      return out;
    }
    // A link into the centre, or between two links on one ring, keeps its exact
    // shape as the rings turn: the curve construction commutes with rotation
    // about the centre. Draw it once at rest and turn it; only links that
    // cross between rings need their geometry rebuilt.
    // Every write below skips when its value has not changed: each SVG
    // attribute write invalidates style, so an unchanged one costs for nothing.
    var nodeT = {}, ringT = [], pullLast = 0;
    function put(n, k, v, memo, key) { if (memo[key] !== v) { memo[key] = v; n.setAttribute(k, v); } }
    function shape() {
      var strung = Math.abs(pull - pullLast) > .004;
      if (strung) { pullLast = pull; edges.forEach(function (e) { if (e.taut) { e.based = false; e.ax = null; } }); }
      var spinning = layout === "mesh" && !morph;
      edges.forEach(function (e) {
        if (spinning && e.omega !== null) {
          if (!e.based) { geom(e, meshAtT(e.from, 0), meshAtT(e.to, 0)); e.based = true; e.ax = null; }
          e.ang = e.omega * spinT; e.ca = Math.cos(e.ang); e.sa = Math.sin(e.ang);
          put(e.g, "transform", "rotate(" + (e.ang * 180 / Math.PI).toFixed(3) + " " + MC + " " + MC + ")", e, "tf");
        } else {
          if (e.based || e.ang) { e.based = false; e.ang = 0; e.tf = null; e.ax = null; e.g.removeAttribute("transform"); }
          var A = pos[e.from], B = pos[e.to];
          // a link whose ends moved under a quarter pixel keeps its old path
          if (e.ax != null && Math.abs(A.x - e.ax) < .25 && Math.abs(A.y - e.ay) < .25 && Math.abs(B.x - e.bx) < .25 && Math.abs(B.y - e.by) < .25) return;
          e.ax = A.x; e.ay = A.y; e.bx = B.x; e.by = B.y;
          geom(e, A, B);
        }
      });
      data.nodes.forEach(function (n) { put(nodeEls[n.id], "transform", "translate(" + pos[n.id].x.toFixed(1) + "," + pos[n.id].y.toFixed(1) + ")", nodeT, n.id); });
      if (layout === "mesh") ringEls.forEach(function (g, r) {
        put(g, "transform", "rotate(" + (SPIN[r] * spinT * 180 / Math.PI).toFixed(2) + " " + MC + " " + MC + ")", ringT, r);
      });
    }
    function geom(e, A, B) {
      (function () {
        var p = bez(A, B, e.taut ? 1 - pull : 1);
        if (layout === "mesh" && e.kind === "claimed") p = [p[0], { x: p[0].x + p[2].x - p[1].x, y: p[0].y + p[2].y - p[1].y }, p[2]];
        var d = e.kind === "claimed" ? waver(p, e) : dOf(p);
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
    var gNode = el("g", { class: "nodes" }, top);
    var order = data.nodes.slice().sort(function (a, b) { return chainPos[a.id].x - chainPos[b.id].x || chainPos[a.id].y - chainPos[b.id].y; });
    var nodeEls = {}, yrEls = {};
    order.forEach(function (n) {
      var faint = FAINT[n.tier];
      var g = el("g", { class: "node t-" + n.tier + (n.knot ? " knot" : "") + (faint ? " faint" : "") + (n.id === "you" ? " core" : ""),
        tabindex: 0, role: "button", "aria-label": n.name + ", " + n.when }, gNode);
      g.dataset.id = n.id;
      var r = faint ? 7 : n.id === "you" ? 34 : n.knot ? 26 : n.tier === "major" ? 21 : 16;
      n.r = r;
      if (n.saturn) el("ellipse", { class: "saturn", rx: 46, ry: 11 }, el("g", { class: "saturn-spin" }, g));
      g.classList.add("k-" + (n.kind || "person"));
      if (n.kind === "myth") el("circle", { class: "echo", cx: 2.5, cy: -2.5, r: r + 6 }, g);
      el("circle", { class: "ring", r: r + 5 }, g);
      n.reach = el("circle", { class: "reach", r: Math.max(r + 6, 20) }, g);
      if (!faint && n.id !== "you") { // a medallion of brass and enamel, one cell of the rendered sheet
        var cell = ["myth", "text", "practice", "order", "person", "media"].indexOf(n.kind || "person"), q = r * 1.4;
        el("ellipse", { class: "cast", cx: r * .22, cy: r * .34, rx: r * 1.12, ry: r * 1.06 }, g);
        var m = el("svg", { x: -q, y: -q, width: q * 2, height: q * 2, viewBox: cell * 336 + " 0 336 336", class: "medal" }, el("g", {}, g));
        el("image", { href: "assets/props/synchromesh-medals.webp", width: 2016, height: 336 }, m);
      }
      el("path", { class: "disc", d: silhouette(n.kind, r) }, g);
      el("text", { class: "glyph" + (/^\d+$/.test(n.glyph) ? " num" : ""), x: 0, y: 1 }, g).textContent = glyph(n.glyph || "·");
      if (!faint) {
        var k = n.worlds.length;
        n.worlds.forEach(function (w, i) {
          var ang = Math.PI / 2 + (i - (k - 1) / 2) * 0.42;
          el("circle", { r: 2.5, cx: Math.cos(ang) * (r + 5), cy: Math.sin(ang) * (r + 5), fill: "var(--w-" + w + ")" }, g);
        });
      }
      n.lab = el("text", { class: "label", x: 0, y: r + (faint ? 16 : 24) }, g); n.lab.textContent = n.short || n.name;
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
    stack.appendChild(buildRim()); stack.appendChild(svg); stack.appendChild(sky); stack.appendChild(live); stack.appendChild(top);
    track.appendChild(stack);
    shape();

    // the canvas maps the scene's viewBox the way the SVG does (meet, centred);
    // its backing store stays under ~4 megapixels, which the long timeline
    // would otherwise blow past on a dense phone screen
    var skyK = 1, skyX = 0, skyY = 0, skySized = false;
    function sizeSky() {
      var w = stack.clientWidth, h = stack.clientHeight;
      if (!w || !h) return;
      var d = Math.min(window.devicePixelRatio || 1, 2);
      if (w * h * d * d > 4.2e6) d = Math.sqrt(4.2e6 / (w * h));
      sky.width = Math.round(w * d); sky.height = Math.round(h * d);
      var vw = layout === "mesh" ? MW : CW, vh = layout === "mesh" ? MW : CH, s = Math.min(w / vw, h / vh);
      skyK = s * d; skyX = (w - vw * s) / 2 * d; skyY = (h - vh * s) / 2 * d;
      skySized = true;
    }
    if ("ResizeObserver" in window) new ResizeObserver(function () { skySized = false; scl = 0; if (layout === "mesh") centre(); names(); kick(); }).observe(stack);
    else window.addEventListener("resize", function () { skySized = false; scl = 0; kick(); });

    // ── the timeline's present: fixed mid-view, the chain slides under it ──
    var padPx = 0, nowX = CW, scl = 0, nowText = "", nowSpan = nowBox.querySelector("span"), nowQueued = false, nodeFut = {};
    function scale() { return scl || (scl = svg.getBoundingClientRect().width / CW); }
    function sizeTrack() {
      // the present stands three quarters along, so the past fills the window
      padPx = layout === "chain" ? Math.round(scroller.clientWidth * .76) : 0;
      track.style.paddingLeft = padPx + "px";
      track.style.paddingRight = padPx ? scroller.clientWidth - padPx + "px" : "";
    }
    function scrollToX(x, smooth) {
      scroller.scrollTo({ left: Math.max(0, x * scale()), behavior: smooth && !still ? "smooth" : "auto" });
    }
    // a scroll frame touches only the links that crossed the marker
    function readNow() {
      nowQueued = false;
      if (layout !== "chain") return;
      nowX = scroller.scrollLeft / scale();
      var txt = calYear(cal, yearAtX(nowX));
      if (txt !== nowText) { nowText = txt; nowSpan.textContent = txt; }
      var end = nowX >= CW - 22;
      data.nodes.forEach(function (n) {
        var f = !end && chainPos[n.id].x > nowX + 2;
        if (f !== !!nodeFut[n.id]) { nodeFut[n.id] = f; nodeEls[n.id].classList.toggle("future", f); }
      });
      edges.forEach(function (e) {
        var f = !end && chainPos[e.to].x > nowX + 2;
        if (f !== e.future) { e.future = f; e.g.classList.toggle("future", f); }
      });
      kick();
    }
    scroller.addEventListener("scroll", function () { if (!nowQueued) { nowQueued = true; requestAnimationFrame(readNow); } }, { passive: true });
    window.addEventListener("resize", function () { scl = 0; if (layout === "chain") { var x = nowX; sizeTrack(); scrollToX(x); } });

    // on a phone the dish runs wider than the screen and pans: open on its middle
    function centre() { scroller.scrollLeft = Math.max(0, (scroller.scrollWidth - scroller.clientWidth) / 2); }

    // fourteen names stand at rest, the ones most of the chain runs through; the others answer a hover, a focus or a tap
    var headline = {};
    data.nodes.filter(function (n) { return n.id !== "you" && !FAINT[n.tier]; })
      .map(function (n) { return { id: n.id, w: (n.knot ? 100 : n.tier === "major" ? 40 : 0) + up[n.id].length + down[n.id].length }; })
      .sort(function (a, b) { return b.w - a.w; }).slice(0, 48).forEach(function (o, i) { headline[o.id] = i + 1; });
    // ── names: as many as stand clear of one another, the weightiest first ──
    // Type holds one size on the glass whatever the dish measures.
    var RANK = { major: 2, contributor: 3, minor: 5, noted: 5, read: 5 }, lastNames = 0, nameK = 0, reachK = "", zoom = 1;
    var phone = window.matchMedia("(max-width: 760px)");
    var ruler = document.createElement("canvas").getContext("2d");
    function names() {
      lastNames = performance.now();
      var k = stack.clientWidth / (layout === "mesh" ? MW : CW);
      if (!k) return;
      var fs = (LITE ? 12 : 13.5) / k, ys = fs * .92;
      if (Math.abs(k - nameK) > .001) {
        nameK = k;
        top.style.setProperty("--lf", fs.toFixed(2) + "px"); top.style.setProperty("--yf", ys.toFixed(2) + "px");
        ruler.font = "520 " + fs.toFixed(2) + "px Archivo, sans-serif";
        data.nodes.forEach(function (n) { n.lw = ruler.measureText(n.lab.textContent).width + fs * .5; });
      }
      // every name takes a tap at least 24 pixels across, unless a neighbour stands closer than that
      if (reachK !== k + layout && !morph) {
        reachK = k + layout;
        data.nodes.forEach(function (n) {
          var gap = 1e9, a = pos[n.id];
          data.nodes.forEach(function (o) { if (o !== n) { var b = pos[o.id]; gap = Math.min(gap, Math.hypot(a.x - b.x, a.y - b.y)); } });
          n.reach.setAttribute("r", Math.max(n.r + 3, Math.min(Math.max(n.r + 6, 12.6 / k), Math.max(gap / 2, gap - 20))).toFixed(1));
        });
      }
      var resting = layout === "mesh" && !tracing, shown = 0;
      // the whole wheel fits a phone with six names; drawn closer, it gives up the rest
      var snug = phone.matches && layout === "mesh", most = snug && zoom < 1.7 ? 6 : resting ? 15 : 1e3, big = snug ? 1.5 : 1;
      var taken = [], P = morph ? null : pos;
      if (!P) { P = {}; data.nodes.forEach(function (n) { P[n.id] = target(n.id); }); }
      top.classList.toggle("snug", snug && zoom < 1.7);
      // small on a phone, a name may cross the set-back pieces, never a lit one
      function solid(n) { return !FAINT[n.tier] && (!snug || zoom >= 1.7 || n.id === "you" || (tracing ? /\blit\b(?!.*\bfar\b)/.test(nodeEls[n.id].getAttribute("class")) : headline[n.id] <= 6)); }
      data.nodes.forEach(function (n) { if (solid(n)) { var q = P[n.id], h = n.r * 1.02 * big; taken.push([q.x - h, q.y - h, q.x + h, q.y + h, n.id]); } });
      if (layout === "chain") Object.keys(data.worlds).forEach(function (w) { var y = data.worlds[w].y; taken.push([48, y - 24, 112, y - 4, ""]); });
      function free(b, id) {
        for (var i = 0; i < taken.length; i++) { var t = taken[i]; if (t[4] !== id && b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]) return false; }
        return true;
      }
      data.nodes.map(function (n) {
        var lit = nodeEls[n.id].classList.contains("lit");
        return { n: n, lit: lit, w: n.id === selected || n.id === hot ? -1 : n.id === "you" ? 0 : n.knot ? 1 : RANK[n.tier] };
      }).filter(function (o) {
        var ok = tracing ? o.lit && (layout === "chain" || !nodeEls[o.n.id].classList.contains("far")) : (layout === "chain" || o.n.id === "you" || headline[o.n.id]) && !FAINT[o.n.tier] && !/ (off|unkind)/.test(nodeEls[o.n.id].getAttribute("class"));
        if (!ok) nodeEls[o.n.id].classList.remove("lab", "yon");
        return ok;
      }).sort(function (a, b) {
        if (resting && a.w > 0 && b.w > 0) return headline[a.n.id] - headline[b.n.id];
        return a.w - b.w || a.n.year - b.n.year;
      }).forEach(function (o) {
        if (shown >= most && o.w > 0) { nodeEls[o.n.id].classList.remove("lab", "yon"); return; }
        var n = o.n, q = P[n.id], w = n.lw / 2 * (resting ? 1.16 : 1), pad = big * (n.r + (n.kind === "practice" || n.kind === "myth" ? n.r * .25 : 4));
        // near the rim a name slides inward rather than run off the glass
        var dx = layout === "mesh" ? Math.max(0, 8 - q.x + w) - Math.max(0, q.x + w - MW + 8) : 0;
        n.lab.setAttribute("x", dx.toFixed(1)); q = { x: q.x + dx, y: q.y };
        var spots = { b: [q.x - w, q.y + pad, q.x + w, q.y + pad + fs * 1.15], t: [q.x - w, q.y - pad - fs * 1.15, q.x + w, q.y - pad] };
        var pick = null, want = n.at === "t" ? ["t", "b"] : ["b", "t"];
        want.forEach(function (s) { if (!pick && (free(spots[s], n.id) || o.w < 0 && s === "t")) pick = s; });
        var g = nodeEls[n.id];
        g.classList.toggle("lab", !!pick);
        if (!pick) { g.classList.remove("yon"); return; }
        n.at = pick; shown++;
        var box = spots[pick]; taken.push(box.concat(""));
        n.lab.setAttribute("y", (pick === "b" ? pad + fs * .92 : -pad - fs * .22).toFixed(1));
        var y2 = [q.x - fs * 2.6, box[3], q.x + fs * 2.6, box[3] + ys * 1.2], yr = pick === "b" && free(y2, n.id);
        g.classList.toggle("yon", yr);
        if (yr) { taken.push(y2.concat("")); yrEls[n.id].setAttribute("y", (pad + fs * 1.15 + ys * .9).toFixed(1)); }
      });
    }
    var hot = null;
    // ── a chosen name pulls its chain taut: the lit links straighten, overshoot
    //    once, and hold; let go and they sag back ──
    var pull = 0, pullTo = 0, pullV = 0;
    function strain(to) { pullTo = still ? 0 : to; kick(); }
    if (document.fonts && document.fonts.load) document.fonts.load("520 16px Archivo").then(function () { nameK = 0; names(); });

    // ── the instrument leans: at rest it turns a shoulder to the sun, and a
    //    pointer tips it a little further. Phones and reduced motion hold the rest. ──
    var leanStage = root.querySelector(".chain-stage");
    if (!still && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      leanStage.addEventListener("pointermove", function (ev) {
        if (layout !== "mesh") return;
        var b = leanStage.getBoundingClientRect(), x = (ev.clientX - b.left) / b.width * 2 - 1, y = (ev.clientY - b.top) / b.height * 2 - 1;
        stack.style.setProperty("--lx", x.toFixed(3)); stack.style.setProperty("--ly", y.toFixed(3));
      }, { passive: true });
      leanStage.addEventListener("pointerleave", function () { stack.style.setProperty("--lx", 0); stack.style.setProperty("--ly", 0); });
    }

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
      tipBox = stage.getBoundingClientRect();
      tip.hidden = false; moveTip(ev);
    }
    var stage = root.querySelector(".chain-stage"), tipBox = null;
    function moveTip(ev) { // the box measured on entry: a read per move would force layout
      var r = tipBox || stage.getBoundingClientRect();
      tip.style.left = (ev.clientX - r.left) + "px"; tip.style.top = (ev.clientY - r.top) + "px";
    }
    function hideTip() { tip.hidden = true; edges.forEach(function (e) { e.g.classList.remove("hot"); }); }

    // tracing
    var tracing = false;
    function clearLit() { stack.querySelectorAll(".lit, .far").forEach(function (x) { x.classList.remove("lit", "far"); }); edges.forEach(function (e) { e.lit = e.far = false; }); }
    // the shortest way through the links, from a chosen name to another
    function route(map, from, to) {
      var back = {}, queue = [from]; back[from] = from;
      while (queue.length && !(to in back)) {
        var cur = queue.shift();
        map[cur].forEach(function (h) { if (!(h.id in back)) { back[h.id] = cur; queue.push(h.id); } });
      }
      var path = []; if (!(to in back)) return path;
      for (var at = to; at !== from; at = back[at]) path.push([at, back[at]]);
      return path;
    }
    // Three things stand forward: the links that touch the name, the way back to
    // its oldest source, and the way on to the middle. The rest of the line dims.
    function near(id, anc, des) {
      var oldest = Object.keys(anc).sort(function (a, b) { return byId[a].year - byId[b].year; })[0];
      var keep = {}, pairs = {}; keep[id] = true;
      up[id].concat(down[id]).forEach(function (h) { keep[h.id] = true; });
      route(up, id, oldest).concat("you" in des ? route(down, id, "you") : []).forEach(function (p) {
        keep[p[0]] = keep[p[1]] = true; pairs[p[0] + ">" + p[1]] = pairs[p[1] + ">" + p[0]] = true;
      });
      return { node: keep, edge: function (e) { return e.from === id || e.to === id || pairs[e.from + ">" + e.to]; } };
    }
    function light(ids, test, close) {
      clearLit();
      ids.forEach(function (id) { nodeEls[id].classList.add("lit"); });
      edges.forEach(function (e) { if (test(e)) { e.g.classList.add("lit"); e.lit = true; if (close && !close.edge(e)) { e.far = true; e.g.classList.add("far"); } } });
      if (close) ids.forEach(function (id) { if (!close.node[id]) nodeEls[id].classList.add("far"); });
      both(function (x) { x.classList.add("tracing"); });
      tracing = true; names(); kick();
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
      pulses.push({ e: e, start: start, reverse: reverse });
      kick();
    }
    function line(id, pulse) {
      var anc = walk(up, id), des = walk(down, id);
      light(Object.keys(anc).concat(Object.keys(des)), function (e) {
        return (e.to in anc && e.from in anc) || (e.from in des && e.to in des);
      }, near(id, anc, des));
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

    // Sound only ever answers a visitor's own click, at a quarter volume; it
    // keeps the site's gong mute and stays silent under reduced motion.
    var sounds = {};
    function strike(name, rate, loud) {
      if (still) return;
      try { if (localStorage.getItem("daat-gong") === "off") return; } catch (err) {}
      if (window.DaatQuiet && window.DaatQuiet("assets/" + name + ".mp3", loud || .25, rate)) return;
      var a = sounds[name] || (sounds[name] = new Audio("assets/" + name + ".mp3"));
      a.preservesPitch = a.mozPreservesPitch = a.webkitPreservesPitch = false;
      a.playbackRate = rate || 1; a.volume = loud || .25; a.currentTime = 0;
      var played = a.play();
      if (played && played.catch) played.catch(function () {});
    }

    // Each gear rings at its own weight: the hub answers with the gong, the
    // great wheels low, the small ones high, and a name keeps its note.
    function ring(id) {
      if (id === "you") return strike("gong");
      var t = byId[id].tier, step = [0, 2, 4, 7, 9][id.length % 5];
      strike("chime", (t === "major" ? .72 : t === "contributor" ? .95 : 1.3) * Math.pow(2, step / 12), .2);
    }
    function tick() { strike("chime", 2.1, .09); }

    var selected = null;
    function restore() { if (selected) line(selected, false); else { clearLit(); both(function (x) { x.classList.remove("tracing"); }); tracing = false; names(); kick(); } }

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
    // All, a tap on bare enamel, Escape, or the same name again: the whole map comes back
    function release() {
      if (!selected) return;
      nodeEls[selected].classList.remove("selected"); selected = null; hot = null;
      edges.forEach(function (e) { e.taut = e.based = false; e.ax = null; }); pull = pullTo = pullV = 0;
      card.hidden = true; history.replaceState(null, "", location.pathname + location.search);
      lampAll(); restore(); shape(); kick();
    }
    function lampAll() {
      root.querySelector("[data-world-all]").setAttribute("aria-pressed", String(!selected && count(worldOn) === WORLDS.length));
      root.querySelector("[data-kind-all]").setAttribute("aria-pressed", String(!selected && count(kindOn) === KINDS.length));
    }
    document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && !ringOpen) release(); });
    function select(id, scroll, quiet, unasked) {
      if (!byId[id]) return;
      if (selected) nodeEls[selected].classList.remove("selected");
      selected = id;
      nodeEls[id].classList.add("selected");
      line(id, !quiet);
      pull = pullV = 0; pullLast = 1;
      edges.forEach(function (e) { e.based = false; e.ax = null; e.taut = e.lit && !e.far; });
      strain(layout === "mesh" ? .9 : 0);
      fillCard(id);
      lampAll();
      if (!unasked) history.replaceState(null, "", "#" + id);
      if (scroll && layout === "chain") scrollToX(chainPos[id].x, scroll !== "instant");
    }
    card.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-go]");
      if (!b) return;
      ring(b.dataset.go); select(b.dataset.go, true);
      nodeEls[b.dataset.go].focus({ preventScroll: true });
    });

    // node events
    var dragged = false, hovering = false;
    stack.addEventListener("pointerenter", function () { hovering = true; });
    stack.addEventListener("pointerleave", function () { hovering = false; });
    order.forEach(function (n, i) {
      var g = nodeEls[n.id];
      g.addEventListener("mouseenter", function () { hot = n.id; neighbours(n.id); });
      g.addEventListener("mouseleave", function () { hot = null; restore(); });
      g.addEventListener("focus", function () { neighbours(n.id); });
      g.addEventListener("blur", restore);
      g.addEventListener("click", function () { if (dragged) return; ring(n.id); if (selected === n.id) release(); else select(n.id, true); });
      g.addEventListener("dblclick", function () { chime(n.id); strike("chime"); });
      g.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ring(n.id); select(n.id, true); }
        var step = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
        if (step && order[i + step]) { ev.preventDefault(); var nx = order[i + step]; nodeEls[nx.id].focus({ preventScroll: true }); select(nx.id, true); }
      });
    });

    // ── the dials: two filters, worlds and kinds, each opening on All ──
    // From All, a turn of one dial isolates it; further turns add or remove
    // dials; the last one off, or all four on, returns to All. While worlds
    // stand apart each chain burns in its own world's colour, and where
    // colours cross they add; with every world on, the chain goes back to gold.
    var WORLDS = ["fire", "air", "water", "earth"], KINDS = ["myth", "text", "practice", "order", "person", "media"];
    var worldOn = {}, kindOn = {};
    WORLDS.forEach(function (w) { worldOn[w] = true; });
    KINDS.forEach(function (k) { kindOn[k] = true; });
    function count(set) { return Object.keys(set).filter(function (k) { return set[k]; }).length; }
    function turn(set, keys, key) {
      var all = count(set) === keys.length;
      if (all) keys.forEach(function (k) { set[k] = k === key; });
      else set[key] = !set[key];
      if (!count(set) || count(set) === keys.length) keys.forEach(function (k) { set[k] = true; });
    }
    function nodeKindOn(id) { return id === "you" || kindOn[byId[id].kind || "person"] !== false; }
    function applyFilters() {
      var allW = count(worldOn) === WORLDS.length, allK = count(kindOn) === KINDS.length;
      root.querySelectorAll("[data-world]").forEach(function (b) { b.setAttribute("aria-pressed", allW ? "false" : String(worldOn[b.dataset.world])); });
      root.querySelectorAll("[data-kind]").forEach(function (b) { b.setAttribute("aria-pressed", allK ? "false" : String(kindOn[b.dataset.kind])); });
      lampAll();
      both(function (x) { x.classList.toggle("tinted", !allW); });
      data.nodes.forEach(function (n) {
        var wOff = !allW && n.id !== "you" && !n.worlds.some(function (w) { return worldOn[w]; });
        nodeEls[n.id].classList.toggle("off", wOff);
        nodeEls[n.id].classList.toggle("unkind", !nodeKindOn(n.id));
      });
      edges.forEach(function (e) {
        var hue = allW ? null : e.worlds.filter(function (w) { return worldOn[w]; })[0] || null;
        e.off = (!allW && !hue) || !(nodeKindOn(e.from) && nodeKindOn(e.to));
        e.g.classList.toggle("off", e.off);
        if (hue !== e.tint) {
          e.tint = hue;
          e.g.classList.toggle("tint", !!hue);
          if (hue) e.g.style.setProperty("--ec", "var(--w-" + hue + ")"); else e.g.style.removeProperty("--ec");
          if (e.kind === "attested") e.sp = sprite("--w-" + (hue || e.world), 3, LITE ? 0 : 4);
        }
      });
      names(); kick();
    }
    root.querySelectorAll("[data-world]").forEach(function (b) {
      var w = b.dataset.world;
      b.addEventListener("click", function () { tick(); release(); turn(worldOn, WORLDS, w); applyFilters(); });
    });
    root.querySelector("[data-world-all]").addEventListener("click", function () { tick(); release(); WORLDS.forEach(function (w) { worldOn[w] = true; }); applyFilters(); });

    // the cabinet of specimens: the same dials, one per silhouette
    var cabinet = root.querySelector(".chain-kinds");
    [["myth", "Myth"], ["text", "Text"], ["practice", "Practice"], ["order", "Order"], ["person", "Person"], ["media", "Media"]].forEach(function (kd) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "knob kind k-" + kd[0]; b.setAttribute("aria-pressed", "false");
      b.dataset.kind = kd[0];
      b.innerHTML = '<span class="knob-cap"><svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="' + silhouette(kd[0], 11) + '"/></svg></span><b>' + kd[1] + "</b>";
      cabinet.appendChild(b);
      b.addEventListener("click", function () { tick(); release(); turn(kindOn, KINDS, kd[0]); applyFilters(); });
    });
    root.querySelector("[data-kind-all]").addEventListener("click", function () { tick(); release(); KINDS.forEach(function (k) { kindOn[k] = true; }); applyFilters(); });
    applyFilters();

    // orbits <-> timeline
    var flatBtn = root.querySelector("[data-flat]"), morph = null;
    function target(id) { return layout === "mesh" ? meshAt(id) : chainPos[id]; }
    flatBtn.addEventListener("click", function () {
      var toChain = layout === "mesh"; strike("gong", 1.35, .14);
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
          data.nodes.forEach(function (n) { nodeEls[n.id].classList.remove("future"); nodeFut[n.id] = false; });
          edges.forEach(function (e) { e.g.classList.remove("future"); e.future = false; });
        }
        edges.forEach(function (e) { e.ax = null; });
        skySized = false; scl = 0;
        sizeTrack();
        if (!toChain) centre(); // the timeline's scroll would shove the orbits sideways
        if (toChain) { scrollToX(selected ? chainPos[selected].x : CW - 20); readNow(); }
        morph = { t0: performance.now(), from: from, dur: still ? 0 : 1400 };
        nameK = 0; names();
        kick();
        both(function (x) { x.classList.remove("fading"); });
      }, 350);
    });

    // ── by touch: two fingers draw the wheel closer, a double tap does the same
    //    in one go, and a tap takes the nearest name within a fingertip ──
    function closer(z, cx, cy) {
      z = Math.max(1, Math.min(3.2, z)); if (Math.abs(z - zoom) < .004) return;
      var a = stack.getBoundingClientRect(), fx = (cx - a.left) / a.width, fy = (cy - a.top) / a.height;
      zoom = z; root.style.setProperty("--zoom", z.toFixed(3));
      var b = stack.getBoundingClientRect();
      scroller.scrollLeft += b.left + fx * b.width - cx;
      window.scrollBy({ top: b.top + fy * b.height - cy, behavior: "instant" });
      skySized = false; nameK = 0; names(); kick();
    }
    var grip = null, tapped = 0;
    function spread(ev) { var a = ev.touches[0], b = ev.touches[1]; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; }
    scroller.addEventListener("touchstart", function (ev) { if (ev.touches.length === 2 && phone.matches && layout === "mesh") { grip = spread(ev); grip.z = zoom; } }, { passive: true });
    scroller.addEventListener("touchmove", function (ev) { if (!grip || ev.touches.length !== 2) return; ev.preventDefault(); var s = spread(ev); closer(grip.z * s.d / grip.d, s.x, s.y); }, { passive: false });
    scroller.addEventListener("touchend", function (ev) { if (ev.touches.length < 2) grip = null; });
    scroller.addEventListener("click", function (ev) {
      if (dragged || ringOpen) return;
      if (phone.matches && layout === "mesh") {
        var r = stack.getBoundingClientRect(), k = r.width / MW, x = (ev.clientX - r.left) / k, y = (ev.clientY - r.top) / k, best = null, d0 = 24 / k;
        if (ev.detail) {
          data.nodes.forEach(function (n) { var p = pos[n.id], d = Math.hypot(p.x - x, p.y - y) * (FAINT[n.tier] || nodeEls[n.id].classList.contains("far") ? 1.6 : 1); if (d < d0) { d0 = d; best = n.id; } });
          ev.stopPropagation();
          if (best) { if (best === selected) release(); else select(best, true); return; }
          if (ev.timeStamp - tapped < 360) { tapped = 0; closer(zoom > 1.3 ? 1 : 2.2, ev.clientX, ev.clientY); return; }
          tapped = ev.timeStamp; setTimeout(function () { if (tapped) { tapped = 0; release(); } }, 380);
          return;
        }
      }
      if (!ev.target.closest(".node, .edge")) release();
    }, true);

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
    var lite = LITE;
    var SHAPE_MS = lite ? 650 : 220, lastShape = 0, onscreen = true, running = false;
    // margin sparks never show; on phones the spokes into the centre rest too
    edges.forEach(function (e) { e.idle = e.faint || (lite && e.core); });
    var pulseSp = sprite("#fff6dc", 4.5, 6, "--gold-bright"), pt = { x: 0, y: 0 };
    function pointAt(e, s) { // writes into one shared point: no garbage per spark per frame
      var c = e.cum, i = 1;
      while (i < c.length - 1 && c[i] < s) i++;
      var seg = c[i] - c[i - 1] || 1, f = Math.max(0, Math.min(1, (s - c[i - 1]) / seg));
      var a = e.pts[i - 1], b = e.pts[i];
      var x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
      if (!e.ang) { pt.x = x; pt.y = y; return pt; }
      var dx = x - MC, dy = y - MC;
      pt.x = MC + dx * e.ca - dy * e.sa; pt.y = MC + dx * e.sa + dy * e.ca;
      return pt;
    }
    // a world filter hides a spark, the spokes stay a haze, the future dims,
    // and a trace keeps only its own lit
    function sparkAlpha(e) {
      if (e.off) return 0;
      if (layout === "mesh" && !tracing && !e.tint) return e.core ? .06 : .22;
      if (layout === "mesh" && e.core && !tracing) return .35;
      if (e.future && !e.lit) return .06;
      if (tracing) return e.lit ? (e.far && layout === "mesh" ? .12 : 1) : layout === "mesh" ? .04 : .14;
      return e.kind === "claimed" ? .6 : 1;
    }
    function stamp(sp, x, y) { ctx.drawImage(sp.c, x - sp.h, y - sp.h, sp.h * 2, sp.h * 2); }
    function kick() { if (!running && onscreen && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { onscreen = es[es.length - 1].isIntersecting; kick(); }).observe(scroller);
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
        if (done) { morph = null; names(); }
        shape();
      } else if (moving && t - lastShape > SHAPE_MS) {
        lastShape = t;
        if (t - lastNames > 1400) names();
        data.nodes.forEach(function (n) { pos[n.id] = meshAt(n.id); });
        shape();
      }
      if (layout === "mesh" && !morph && (Math.abs(pullTo - pull) > .003 || Math.abs(pullV) > .01)) {
        pullV += ((pullTo - pull) * 95 - pullV * 11) * dt; pull += pullV * dt; shape();
      }
      var flat = layout === "chain";
      // the rim's gears are geared to the outer rings: each tick lands when its
      // ring has turned one tooth further
      if (rimGears && layout === "mesh") {
        var gA = Math.floor(SPIN[4] * spinT * 180 / Math.PI), gB = Math.ceil(SPIN[5] * spinT * 180 / Math.PI / 3.75) * 3.75;
        if (gA !== gearDeg[0]) { gearDeg[0] = gA; rimGears[0].style.transform = "rotate(" + gA + "deg)"; }
        if (gB !== gearDeg[1]) { gearDeg[1] = gB; rimGears[1].style.transform = "rotate(" + gB + "deg)"; }
        ouroTick();
      }
      if (!skySized) sizeSky();
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, sky.width, sky.height);
      ctx.setTransform(skyK, 0, 0, skyK, skyX, skyY);
      edges.forEach(function (e) {
        if (e.idle || (flat && e.core)) return;
        var s;
        if (e.kind === "attested") { e.phase = (e.phase + dt * 72 / e.len) % 1; s = e.phase * e.len; }
        else { var ph = ((t / 1000) * 0.09 + e.phase) % 1; s = (0.5 - 0.5 * Math.cos(ph * Math.PI * 2)) * e.len; }
        var a = sparkAlpha(e);
        if (!a) return;
        var p = pointAt(e, s);
        ctx.globalAlpha = a; stamp(e.sp, p.x, p.y);
      });
      for (var i = pulses.length - 1; i >= 0; i--) {
        var pu = pulses[i], u = (t - pu.start) / 650;
        if (u < 0) continue;
        if (u >= 1) { pulses.splice(i, 1); continue; }
        var q = pu.e.kind === "claimed" ? (u < .8 ? u / .8 : 1 - (u - .8) * 1.4) : u;
        if (pu.reverse) q = 1 - q;
        var pp = pointAt(pu.e, q * pu.e.len);
        ctx.globalAlpha = Math.sin(u * Math.PI); stamp(pulseSp, pp.x, pp.y);
      }
      ctx.globalAlpha = 1;
      if (!still || morph || pulses.length) requestAnimationFrame(frame); else running = false;
    }
    relabel();
    kick();
    var start = location.hash.slice(1);
    // the page opens on one lineage, lit: the name in the address, or Hermes
    if (byId[start]) select(start, "instant", true); else select("hermes", "instant", true, true);
    // a link to another name, followed on the open page, turns to that card
    addEventListener("hashchange", function () { var id = location.hash.slice(1); if (byId[id] && id !== selected) select(id, "smooth", true); });
  }
})();
