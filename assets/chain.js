// The Golden Chain: renders data/chain.json as one braided lineage, or, in
// its second skin, as the Synchromesh: the same links as an acausal web.
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var CW = 3320, CH = 540, MW = 1000;
  var root = document.querySelector("[data-chain]");
  if (!root) return;
  var scroller = root.querySelector(".chain-scroller");
  var card = root.querySelector(".chain-card");
  var tip = root.querySelector(".chain-tip");
  var ringBox = root.querySelector(".chain-ring");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TEXT = "︎";
  var KIND = { record: "attested", legend: "claimed" };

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

  fetch("data/chain.json?v=3").then(function (r) { return r.json(); }).then(build);

  function build(data) {
    var byId = {}, up = {}, down = {};
    data.nodes.forEach(function (n) { byId[n.id] = n; up[n.id] = []; down[n.id] = []; });
    data.edges.forEach(function (e) {
      down[e[0]].push({ id: e[1], kind: KIND[e[2]] });
      up[e[1]].push({ id: e[0], kind: KIND[e[2]] });
    });
    var b0 = engine();
    if (b0) {
      var today = b0();
      CALS = Object.keys(today).map(function (k) { return { key: k, name: today[k].name }; });
    } else CALS = [{ key: "gregorian", name: "Gregorian" }];

    // positions: chain layout from the data, mesh layout on a spiral
    var chainPos = {}, meshPos = {}, pos = {};
    data.nodes.forEach(function (n) { chainPos[n.id] = { x: n.x, y: n.y }; });
    var chrono = data.nodes.filter(function (n) { return n.id !== "you"; })
      .sort(function (a, b) { return a.year - b.year || a.x - b.x; });
    chrono.forEach(function (n, i) {
      var t = i / (chrono.length - 1);
      var ang = -Math.PI / 2 + t * Math.PI * 2 * 2.15;
      var r = 460 - t * 285;
      meshPos[n.id] = { x: MW / 2 + Math.cos(ang) * r, y: MW / 2 + Math.sin(ang) * r };
    });
    meshPos.you = { x: MW / 2, y: MW / 2 };
    var layout = "chain";
    Object.keys(chainPos).forEach(function (k) { pos[k] = { x: chainPos[k].x, y: chainPos[k].y }; });

    var svg = el("svg", { class: "chain-svg", viewBox: "0 0 " + CW + " " + CH, role: "group", "aria-label": "The Golden Chain" });
    var defs = el("defs", {}, svg);
    var grad = el("linearGradient", { id: "chain-gold", x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
    el("stop", { offset: 0, "stop-color": "#8a6a2a" }, grad);
    el("stop", { offset: .5, "stop-color": "#e8c887" }, grad);
    el("stop", { offset: 1, "stop-color": "#c9a24b" }, grad);

    // eras, with their spans in the chosen calendar
    var gEra = el("g", { class: "eras" }, svg), spans = [];
    data.eras.forEach(function (e, i) {
      var g = el("g", { class: "era" }, gEra);
      el("line", { x1: e.from, x2: e.from, y1: 64, y2: CH - 70 }, g);
      el("text", { class: "e-name", x: e.from + 14, y: 34 }, g).textContent = e.label;
      spans.push({ t: el("text", { class: "e-span", x: e.from + 14, y: 53 }, g), from: e.year, to: data.eras[i + 1] ? data.eras[i + 1].year : null });
    });

    // lanes
    var gLane = el("g", { class: "lanes" }, svg);
    Object.keys(data.worlds).forEach(function (w) {
      var y = data.worlds[w].y;
      el("line", { class: "lane", x1: 40, x2: CW - 20, y1: y, y2: y, stroke: "var(--w-" + w + ")" }, gLane);
      el("text", { class: "lane-name", x: 52, y: y - 9, fill: "var(--w-" + w + ")" }, gLane).textContent = data.worlds[w].label;
    });

    var spiral = el("path", { class: "spiral" }, svg);

    // edges
    var gEdge = el("g", { class: "edges" }, svg);
    var gSpark = el("g", { class: "sparks" }, svg);
    var gPulse = el("g", { class: "pulses" }, svg);
    var edges = data.edges.map(function (e, i) {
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
        spark.style.filter = "drop-shadow(0 0 4px var(--w-" + world + "))";
      }
      var ed = { i: i, from: e[0], to: e[1], kind: kind, world: world, g: g, rail: rail, bore: bore,
        mark: mark, hit: hit, spark: spark, len: 1, phase: Math.random() };
      hit.addEventListener("pointerenter", function (ev) { showTip(ed, ev); });
      hit.addEventListener("pointermove", function (ev) { moveTip(ev); });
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
      return [a, { x: mx + nx * 0.18, y: my + ny * 0.18 }, b];
    }
    function at(p, t) {
      var u = 1 - t;
      if (p.length === 3) return { x: u * u * p[0].x + 2 * u * t * p[1].x + t * t * p[2].x, y: u * u * p[0].y + 2 * u * t * p[1].y + t * t * p[2].y };
      return { x: u*u*u*p[0].x + 3*u*u*t*p[1].x + 3*u*t*t*p[2].x + t*t*t*p[3].x,
               y: u*u*u*p[0].y + 3*u*u*t*p[1].y + 3*u*t*t*p[2].y + t*t*t*p[3].y };
    }
    function dOf(p) {
      return p.length === 3
        ? "M" + p[0].x + "," + p[0].y + " Q" + p[1].x + "," + p[1].y + " " + p[2].x + "," + p[2].y
        : "M" + p[0].x + "," + p[0].y + " C" + p[1].x + "," + p[1].y + " " + p[2].x + "," + p[2].y + " " + p[3].x + "," + p[3].y;
    }
    function waver(p, seed) { // a claimed descent never runs straight
      var pts = [], N = 48, amp = layout === "chain" ? 5 : 4;
      for (var k = 0; k <= N; k++) {
        var t = k / N, q = at(p, t), q2 = at(p, Math.min(1, t + 0.01)), q1 = at(p, Math.max(0, t - 0.01));
        var tx = q2.x - q1.x, ty = q2.y - q1.y, L = Math.hypot(tx, ty) || 1;
        var off = amp * Math.sin(t * Math.PI * 7 + seed) * Math.sin(t * Math.PI);
        pts.push((k ? "L" : "M") + (q.x - ty / L * off).toFixed(1) + "," + (q.y + tx / L * off).toFixed(1));
      }
      return pts.join(" ");
    }
    function shape() {
      edges.forEach(function (e) {
        var p = bez(pos[e.from], pos[e.to]);
        if (layout === "mesh" && e.kind === "claimed") { // undirected filaments bow the other way
          p = [p[0], { x: 2 * (p[0].x + p[2].x) / 2 - p[1].x, y: 2 * (p[0].y + p[2].y) / 2 - p[1].y }, p[2]];
        }
        var d = e.kind === "claimed" ? waver(p, e.i) : dOf(p);
        e.rail.setAttribute("d", d); e.bore.setAttribute("d", d); e.hit.setAttribute("d", dOf(p));
        var m = at(p, 0.5);
        if (e.kind === "attested") e.mark.setAttribute("transform", "translate(" + m.x + "," + m.y + ") rotate(45)");
        else { e.mark.setAttribute("cx", m.x); e.mark.setAttribute("cy", m.y); }
      });
      data.nodes.forEach(function (n) { nodeEls[n.id].setAttribute("transform", "translate(" + pos[n.id].x + "," + pos[n.id].y + ")"); });
      if (layout === "mesh") {
        spiral.setAttribute("d", chrono.map(function (n, i) { return (i ? "L" : "M") + meshPos[n.id].x.toFixed(1) + "," + meshPos[n.id].y.toFixed(1); }).join(" "));
      }
    }
    function measure() { edges.forEach(function (e) { e.len = e.rail.getTotalLength() || 1; }); }

    // nodes
    var gNode = el("g", { class: "nodes" }, svg);
    var order = data.nodes.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    var nodeEls = {}, yrEls = {};
    order.forEach(function (n) {
      var g = el("g", { class: "node" + (n.knot ? " knot" : ""), tabindex: 0, role: "button", "aria-label": n.name + ", " + n.when }, gNode);
      g.dataset.id = n.id;
      var r = n.knot ? 22 : 17;
      if (n.saturn) el("ellipse", { class: "saturn", rx: 46, ry: 11 }, el("g", { class: "saturn-spin" }, g));
      el("circle", { class: "ring", r: r + 5 }, g);
      el("circle", { class: "disc", r: r }, g);
      el("text", { class: "glyph" + (/^\d+$/.test(n.glyph) ? " num" : ""), x: 0, y: 1 }, g).textContent = glyph(n.glyph);
      var k = n.worlds.length;
      n.worlds.forEach(function (w, i) {
        var ang = Math.PI / 2 + (i - (k - 1) / 2) * 0.42;
        el("circle", { r: 2.5, cx: Math.cos(ang) * (r + 5), cy: Math.sin(ang) * (r + 5), fill: "var(--w-" + w + ")" }, g);
      });
      el("text", { class: "label", x: 0, y: r + 24 }, g).textContent = n.short || n.name;
      yrEls[n.id] = el("text", { class: "yr", x: 0, y: r + 39 }, g);
      nodeEls[n.id] = g;
    });

    // the time handle: drag it back and the future goes dark
    var anchors = [[40, -1300]].concat(data.eras.slice(1).map(function (e) { return [e.from, e.year]; })).concat([[CW - 20, 2026]]);
    function yearAtX(x) {
      for (var i = 1; i < anchors.length; i++) {
        if (x <= anchors[i][0]) {
          var a = anchors[i - 1], b = anchors[i];
          return Math.round(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]));
        }
      }
      return 2026;
    }
    var gScrub = el("g", { class: "scrub" }, svg);
    var TY = CH - 34;
    el("line", { class: "track", x1: 40, x2: CW - 20, y1: TY, y2: TY }, gScrub);
    anchors.forEach(function (a) { el("line", { class: "tick", x1: a[0], x2: a[0], y1: TY - 4, y2: TY + 4 }, gScrub); });
    var nowLine = el("line", { class: "now", y1: 64, y2: TY }, gScrub);
    var handle = el("g", { class: "handle", tabindex: 0, role: "slider", "aria-label": "Year" }, gScrub);
    el("path", { d: "M0,-11 L8,0 L0,11 L-8,0 Z" }, handle);
    var readout = el("text", { class: "readout", y: TY + 5 }, gScrub);
    var hx = CW - 20;
    function setHandle(x) {
      hx = Math.max(40, Math.min(CW - 20, x));
      handle.setAttribute("transform", "translate(" + hx + "," + TY + ")");
      nowLine.setAttribute("x1", hx); nowLine.setAttribute("x2", hx);
      var yr = yearAtX(hx);
      readout.textContent = calYear(cal, yr);
      var right = hx > CW - 260;
      readout.setAttribute("x", right ? hx - 16 : hx + 16);
      readout.setAttribute("text-anchor", right ? "end" : "start");
      handle.setAttribute("aria-valuetext", readout.textContent);
      var ghost = hx < CW - 21;
      data.nodes.forEach(function (n) { nodeEls[n.id].classList.toggle("future", ghost && chainPos[n.id].x > hx + 2); });
      edges.forEach(function (e) {
        var f = ghost && (chainPos[e.to].x > hx + 2);
        e.g.classList.toggle("future", f); e.spark.classList.toggle("future", f);
      });
    }
    var scrubbing = false;
    handle.addEventListener("pointerdown", function (ev) { ev.stopPropagation(); scrubbing = true; handle.setPointerCapture(ev.pointerId); });
    handle.addEventListener("pointermove", function (ev) {
      if (!scrubbing) return;
      var pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      setHandle(pt.matrixTransform(svg.getScreenCTM().inverse()).x);
    });
    handle.addEventListener("pointerup", function () { scrubbing = false; });
    handle.addEventListener("keydown", function (ev) {
      var d = { ArrowLeft: -40, ArrowRight: 40, PageDown: -300, PageUp: 300 }[ev.key];
      if (ev.key === "Home") d = -CW; if (ev.key === "End") d = CW;
      if (d) { ev.preventDefault(); setHandle(hx + d); }
    });

    scroller.appendChild(svg);
    shape(); measure(); setHandle(hx);

    function relabel() {
      data.nodes.forEach(function (n) { yrEls[n.id].textContent = n.id === "you" ? calYear(cal, 2026) : fmt(n.year, n.approx); });
      spans.forEach(function (s) {
        s.t.textContent = fmt(s.from, s.from < 0) + (s.to !== null ? " – " + calYear(cal, s.to) : " – now");
      });
      setHandle(hx);
      root.querySelector(".chain-cal-name").textContent = CALS.filter(function (c) { return c.key === cal; })[0].name;
      if (selected) fillCard(selected);
    }
    relabel();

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
      svg.classList.add("tracing");
    }
    function neighbours(id) {
      light([id].concat(up[id].concat(down[id]).map(function (h) { return h.id; })), function (e) { return e.from === id || e.to === id; });
    }
    function walk(map, start) { // id -> depth
      var depth = {}, queue = [start]; depth[start] = 0;
      while (queue.length) {
        var cur = queue.shift();
        map[cur].forEach(function (h) { if (!(h.id in depth)) { depth[h.id] = depth[cur] + 1; queue.push(h.id); } });
      }
      return depth;
    }
    function line(id, pulse) {
      var anc = walk(up, id), des = walk(down, id);
      var ids = Object.keys(anc).concat(Object.keys(des));
      var onLine = function (e) { return (e.to in anc && e.from in anc) || (e.from in des && e.to in des); };
      light(ids, onLine);
      if (pulse && !still) {
        var now = performance.now();
        edges.forEach(function (e) {
          if (e.to in anc && e.from in anc) addPulse(e, now + anc[e.to] * 380, true);
          else if (e.from in des && e.to in des) addPulse(e, now + des[e.from] * 380, false);
        });
      }
    }
    var pulses = [];
    function addPulse(e, start, reverse) {
      pulses.push({ e: e, start: start, reverse: reverse, c: el("circle", { class: "pulse", r: 4.5, opacity: 0 }, gPulse) });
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
    function restore() { if (selected) line(selected, false); else { clearLit(); svg.classList.remove("tracing"); } }

    // the card
    function hops(list) {
      return list.map(function (h) {
        var n = byId[h.id];
        return '<button type="button" class="' + h.kind + '" data-go="' + n.id + '">' + esc(n.short || n.name) + "</button>";
      }).join("");
    }
    function fillCard(id) {
      var n = byId[id];
      var w = n.worlds.map(function (k) {
        return "<span>" + iconHTML(k) + esc(data.worlds[k].label) + "</span>";
      }).join("");
      var other = cal !== "gregorian" ? " · <b>" + esc(id === "you" ? calYear(cal, 2026) : fmt(n.year, n.approx)) + "</b>" : "";
      var html = '<div class="c-glyph" aria-hidden="true">' + esc(glyph(n.glyph)) + "</div>" +
        '<div class="c-body"><h2>' + esc(n.name) + '</h2><p class="c-when">' + esc(n.when) + other + "</p>" +
        '<div class="c-worlds">' + w + '</div><p class="c-spark">' + esc(n.spark) + "</p>";
      if (up[id].length) html += '<div class="c-row"><b>Came through</b>' + hops(up[id]) + "</div>";
      if (down[id].length) html += '<div class="c-row"><b>Passed to</b>' + hops(down[id]) + "</div>";
      if (n.read && n.read.length) html += '<div class="c-row"><b>Read</b>' + n.read.map(function (l) {
        return '<a class="out" href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.label) + "</a>";
      }).join("") + "</div>";
      if (n.links.length) html += '<div class="c-row"><b>Here</b>' + n.links.map(function (l) {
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
      if (scroll && layout === "chain") {
        var target = chainPos[id].x * (svg.getBoundingClientRect().width / CW) - scroller.clientWidth / 2;
        scroller.scrollTo({ left: Math.max(0, target), behavior: still || scroll === "instant" ? "auto" : "smooth" });
      }
    }
    card.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-go]");
      if (!b) return;
      select(b.dataset.go, true);
      nodeEls[b.dataset.go].focus({ preventScroll: true });
    });

    // node events
    var dragged = false;
    order.forEach(function (n, i) {
      var g = nodeEls[n.id];
      g.addEventListener("mouseenter", function () { neighbours(n.id); });
      g.addEventListener("mouseleave", restore);
      g.addEventListener("focus", function () { neighbours(n.id); });
      g.addEventListener("blur", restore);
      g.addEventListener("click", function () { if (!dragged) select(n.id, false); });
      g.addEventListener("dblclick", function () { chime(n.id); });
      g.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); select(n.id, false); }
        var step = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
        if (step && order[i + step]) { ev.preventDefault(); var nx = order[i + step]; nodeEls[nx.id].focus({ preventScroll: true }); select(nx.id, true); }
      });
    });

    // worlds: hover lights a lane's links, a press keeps only that world awake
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
        if (on) svg.setAttribute("data-world", w); else svg.removeAttribute("data-world");
        data.nodes.forEach(function (n) { nodeEls[n.id].classList.toggle("off", on && n.worlds.indexOf(w) < 0); });
        edges.forEach(function (e) { e.spark.classList.toggle("off", on && e.world !== w); });
      });
    });

    // the Synchromesh: same links, no arrow of time
    var skinBtn = root.querySelector("[data-skin]"), morph = null;
    skinBtn.addEventListener("click", function () {
      var toMesh = layout === "chain";
      skinBtn.setAttribute("aria-pressed", toMesh);
      svg.classList.add("fading");
      setTimeout(function () {
        layout = toMesh ? "mesh" : "chain";
        root.classList.toggle("mesh", toMesh);
        svg.setAttribute("viewBox", toMesh ? "0 0 " + MW + " " + MW : "0 0 " + CW + " " + CH);
        var target = toMesh ? meshPos : chainPos;
        var from = {};
        Object.keys(target).forEach(function (k) {
          from[k] = toMesh ? { x: MW / 2, y: MW / 2 } : { x: target[k].x - 90, y: CH / 2 };
        });
        if (!toMesh) setHandle(hx); else data.nodes.forEach(function (n) { nodeEls[n.id].classList.remove("future"); });
        if (toMesh) edges.forEach(function (e) { e.g.classList.remove("future"); e.spark.classList.remove("future"); });
        morph = { t0: performance.now(), from: from, to: target, dur: still ? 0 : 1500 };
        svg.classList.remove("fading");
        if (selected && !toMesh) select(selected, "instant", true);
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
      for (var k = 0; k < 66; k++) {
        var a = k / 66 * Math.PI * 2, r1 = k % 6 ? 198 : 190;
        el("line", { class: "spoke", x1: 220 + Math.cos(a) * r1, y1: 220 + Math.sin(a) * r1, x2: 220 + Math.cos(a) * 204, y2: 220 + Math.sin(a) * 204 }, slow);
      }
      for (k = 0; k < 23; k++) {
        a = k / 23 * Math.PI * 2;
        el("line", { class: "spoke", x1: 220 + Math.cos(a) * 92, y1: 220 + Math.sin(a) * 92, x2: 220 + Math.cos(a) * 126, y2: 220 + Math.sin(a) * 126 }, slow2);
      }
      dial = el("g", { class: "dial" }, s);
      calEls = CALS.map(function (c, i) {
        var a = (i / CALS.length) * Math.PI * 2 - Math.PI / 2;
        var g = el("g", { class: "cal", tabindex: 0, role: "button", "aria-label": c.name }, dial);
        var t = el("text", { x: 220 + Math.cos(a) * 160, y: 220 + Math.sin(a) * 160 }, g);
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
    function choose(i) {
      cal = CALS[i].key; turnTo(i); relabel();
      setTimeout(closeRing, still ? 0 : 900);
    }
    function closeRing() { ringOpen = false; ringBox.hidden = true; root.querySelector("[data-cal-open]").focus(); }
    root.querySelector("[data-cal-open]").addEventListener("click", function () {
      if (!dial) buildRing();
      ringOpen = true; ringBox.hidden = false;
      var i = 0; CALS.forEach(function (c, j) { if (c.key === cal) i = j; });
      turnTo(i);
      calEls[i].g.focus();
    });

    // one clock for sparks, pulses and the unfurl
    function frame(t) {
      if (morph) {
        var k = morph.dur ? Math.min(1, (t - morph.t0) / morph.dur) : 1, e = 1 - Math.pow(1 - k, 3);
        Object.keys(morph.to).forEach(function (id, j) {
          var kk = morph.dur ? Math.min(1, Math.max(0, (t - morph.t0 - j * 18) / morph.dur)) : 1;
          var ee = 1 - Math.pow(1 - kk, 3);
          pos[id].x = morph.from[id].x + (morph.to[id].x - morph.from[id].x) * ee;
          pos[id].y = morph.from[id].y + (morph.to[id].y - morph.from[id].y) * ee;
        });
        shape(); measure();
        if (k >= 1 && t - morph.t0 > morph.dur + 30 * 18) morph = null;
      }
      edges.forEach(function (e) {
        var s;
        if (e.kind === "attested") s = ((t / 1000) * 72 + e.phase * e.len) % e.len;
        else { // a claimed spark drifts, hesitates, drifts back
          var ph = ((t / 1000) * 0.09 + e.phase) % 1;
          s = (0.5 - 0.5 * Math.cos(ph * Math.PI * 2)) * e.len;
        }
        var p = e.rail.getPointAtLength(s);
        e.spark.setAttribute("cx", p.x); e.spark.setAttribute("cy", p.y);
      });
      for (var i = pulses.length - 1; i >= 0; i--) {
        var pu = pulses[i], dt = (t - pu.start) / 650;
        if (dt < 0) continue;
        if (dt >= 1) { pu.c.remove(); pulses.splice(i, 1); continue; }
        var q = pu.e.kind === "claimed" ? (dt < .8 ? dt / .8 : 1 - (dt - .8) * 1.4) : dt;
        if (pu.reverse) q = 1 - q;
        var pp = pu.e.rail.getPointAtLength(q * pu.e.len);
        pu.c.setAttribute("cx", pp.x); pu.c.setAttribute("cy", pp.y);
        pu.c.setAttribute("opacity", Math.sin(dt * Math.PI));
      }
      if (!still || morph) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    var start = location.hash.slice(1);
    if (byId[start]) select(start, "instant", true); else select("jeshurun", false, true);
  }
})();
