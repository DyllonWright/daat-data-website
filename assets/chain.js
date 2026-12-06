// The Chain: renders data/chain.json as one braided lineage.
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var W = 3320, H = 500;
  var root = document.querySelector("[data-chain]");
  if (!root) return;
  var scroller = root.querySelector(".chain-scroller");
  var card = root.querySelector(".chain-card");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TEXT = "︎"; // keep symbols as text, never emoji

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function worldIcon(w, parent, x, y, size) {
    var u = el("use", { href: "#w-" + w, x: x, y: y, width: size, height: size }, parent);
    u.setAttribute("style", "color:var(--w-" + w + ")");
    return u;
  }
  function iconHTML(w) {
    return '<svg aria-hidden="true" style="color:var(--w-' + w + ')"><use href="#w-' + w + '"/></svg>';
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }

  fetch("data/chain.json").then(function (r) { return r.json(); }).then(build);

  function build(data) {
    var byId = {}, up = {}, down = {};
    data.nodes.forEach(function (n) { byId[n.id] = n; up[n.id] = []; down[n.id] = []; });
    data.edges.forEach(function (e) {
      down[e[0]].push({ id: e[1], kind: e[2] });
      up[e[1]].push({ id: e[0], kind: e[2] });
    });

    var svg = el("svg", { class: "chain-svg", viewBox: "0 0 " + W + " " + H, width: W, height: H,
      role: "group", "aria-label": "The Chain" });
    svg.setAttribute("data-mode", "both");

    // eras
    var gEra = el("g", { class: "eras" }, svg);
    data.eras.forEach(function (e) {
      var g = el("g", { class: "era" }, gEra);
      el("line", { x1: e.from, x2: e.from, y1: 54, y2: H - 20 }, g);
      el("text", { x: e.from + 12, y: 40 }, g).textContent = e.label;
    });

    // lanes
    var gLane = el("g", { class: "lanes" }, svg);
    var lanes = {};
    Object.keys(data.worlds).forEach(function (w) {
      var y = data.worlds[w].y;
      lanes[w] = el("line", { class: "lane", x1: 40, x2: W - 20, y1: y, y2: y, stroke: "var(--w-" + w + ")" }, gLane);
      var ic = worldIcon(w, gLane, 14, y - 8, 16);
      ic.setAttribute("class", "lane-icon");
    });

    // edges
    var gEdge = el("g", { class: "edges" }, svg);
    var gSpark = el("g", { class: "sparks" }, svg);
    var edges = data.edges.map(function (e) {
      var a = byId[e[0]], b = byId[e[1]];
      var dx = Math.max(60, (b.x - a.x) * 0.5);
      var d = "M" + a.x + "," + a.y + " C" + (a.x + dx) + "," + a.y + " " + (b.x - dx) + "," + b.y + " " + b.x + "," + b.y;
      var g = el("g", { class: "edge " + e[2] }, gEdge);
      el("path", { class: "link-outer", d: d }, g);
      var inner = el("path", { class: "link-inner", d: d }, g);
      var shared = a.worlds.filter(function (w) { return b.worlds.indexOf(w) > -1; });
      var world = shared[0] || a.worlds[0];
      var spark = el("circle", { class: "spark " + e[2], r: e[2] === "record" ? 3.2 : 2.4,
        fill: "var(--w-" + world + ")" }, gSpark);
      spark.style.filter = "drop-shadow(0 0 4px var(--w-" + world + "))";
      return { from: e[0], to: e[1], kind: e[2], world: world, g: g, path: inner, spark: spark,
        len: 0, phase: Math.random() };
    });

    // nodes
    var gNode = el("g", { class: "nodes" }, svg);
    var order = data.nodes.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    var nodeEls = {};
    order.forEach(function (n) {
      var g = el("g", { class: "node" + (n.knot ? " knot" : ""), transform: "translate(" + n.x + "," + n.y + ")",
        tabindex: 0, role: "button", "aria-label": n.name + ", " + n.when }, gNode);
      g.dataset.id = n.id;
      var r = n.knot ? 22 : 17;
      if (n.saturn) {
        var s = el("g", { class: "saturn-spin" }, g);
        el("ellipse", { class: "saturn", cx: 0, cy: 0, rx: 46, ry: 11 }, s);
      }
      el("circle", { class: "ring", r: r + 5 }, g);
      el("circle", { class: "disc", r: r }, g);
      var t = el("text", { class: "glyph" + (/^\d+$/.test(n.glyph) ? " num" : ""), x: 0, y: 1 }, g);
      t.textContent = /^\d+$/.test(n.glyph) ? n.glyph : n.glyph + TEXT;
      // world pips: one per world the node carries, along the rim's lower arc
      var k = n.worlds.length;
      n.worlds.forEach(function (w, i) {
        var ang = Math.PI / 2 + (i - (k - 1) / 2) * 0.42;
        el("circle", { class: "pip", r: 2.6, cx: Math.cos(ang) * (r + 5), cy: Math.sin(ang) * (r + 5),
          fill: "var(--w-" + w + ")" }, g);
      });
      el("text", { class: "label", x: 0, y: r + 24 }, g).textContent = n.short || n.name;
      nodeEls[n.id] = g;
    });

    scroller.appendChild(svg);
    edges.forEach(function (e) { e.len = e.path.getTotalLength(); });

    // tracing
    function clearLit() {
      svg.querySelectorAll(".lit").forEach(function (x) { x.classList.remove("lit"); });
    }
    function light(ids, edgeTest) {
      clearLit();
      ids.forEach(function (id) { nodeEls[id].classList.add("lit"); });
      edges.forEach(function (e) {
        if (edgeTest(e)) { e.g.classList.add("lit"); e.spark.classList.add("lit"); }
      });
      svg.classList.add("tracing");
    }
    function neighbours(id) {
      var ids = [id];
      up[id].concat(down[id]).forEach(function (h) { ids.push(h.id); });
      light(ids, function (e) { return e.from === id || e.to === id; });
    }
    function line(id) { // every ancestor and every descendant: the whole chain through one link
      var seen = {}; seen[id] = 1;
      var walk = function (map, start) {
        var stack = [start];
        while (stack.length) {
          var cur = stack.pop();
          map[cur].forEach(function (h) { if (!seen[h.id]) { seen[h.id] = 1; stack.push(h.id); } });
        }
      };
      walk(up, id); walk(down, id);
      var ids = Object.keys(seen);
      light(ids, function (e) {
        return seen[e.from] && seen[e.to] && (e.from === id || e.to === id ||
          isAncestor(e.to, id) || isAncestor(id, e.from));
      });
    }
    var ancCache = {};
    function isAncestor(a, b) { // a lies upstream of b
      var key = a + ">" + b;
      if (key in ancCache) return ancCache[key];
      var stack = [b], seen = {};
      while (stack.length) {
        var cur = stack.pop();
        if (cur === a) return (ancCache[key] = true);
        up[cur].forEach(function (h) { if (!seen[h.id]) { seen[h.id] = 1; stack.push(h.id); } });
      }
      return (ancCache[key] = false);
    }

    var selected = null;
    function restore() {
      if (selected) line(selected); else { clearLit(); svg.classList.remove("tracing"); }
    }

    // the card
    function hops(list) {
      return list.map(function (h) {
        var n = byId[h.id];
        return '<button type="button" class="' + h.kind + '" data-go="' + n.id + '">' + esc(n.short || n.name) + "</button>";
      }).join("");
    }
    function select(id, scroll) {
      var n = byId[id];
      if (!n) return;
      if (selected) nodeEls[selected].classList.remove("selected");
      selected = id;
      nodeEls[id].classList.add("selected");
      line(id);
      var w = n.worlds.map(function (k) {
        var x = data.worlds[k];
        return "<span>" + iconHTML(k) + esc(x.name) + " · " + esc(x.faculty) + "</span>";
      }).join("");
      var html = '<div class="c-glyph" aria-hidden="true">' + esc(n.glyph) + (/^\d+$/.test(n.glyph) ? "" : TEXT) + "</div>" +
        '<div class="c-body"><h2>' + esc(n.name) + '</h2><p class="c-when">' + esc(n.when) + "</p>" +
        '<div class="c-worlds">' + w + "</div><dl>" +
        "<dt>The spark</dt><dd>" + esc(n.spark) + "</dd>" +
        "<dt>The pedigree</dt><dd>" + esc(n.pedigree) + "</dd>";
      if (up[id].length) html += '<dt>Came through</dt><dd class="c-hops">' + hops(up[id]) + "</dd>";
      if (down[id].length) html += '<dt>Passed to</dt><dd class="c-hops">' + hops(down[id]) + "</dd>";
      html += "</dl>";
      if (n.links.length) {
        html += '<p class="c-links">' + n.links.map(function (l) {
          return '<a href="' + esc(l.href) + '">' + esc(l.label) + "</a>";
        }).join("") + "</p>";
      }
      card.innerHTML = html + "</div>";
      card.hidden = false;
      history.replaceState(null, "", "#" + id);
      if (scroll) {
        var target = n.x * (svg.getBoundingClientRect().width / W) - scroller.clientWidth / 2;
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
      g.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); select(n.id, false); }
        var step = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
        if (step) {
          ev.preventDefault();
          var next = order[i + step];
          if (next) { nodeEls[next.id].focus({ preventScroll: true }); select(next.id, true); }
        }
      });
    });

    // modes and worlds
    root.querySelectorAll("[data-mode]").forEach(function (b) {
      b.addEventListener("click", function () {
        svg.setAttribute("data-mode", b.dataset.mode);
        root.querySelectorAll("[data-mode]").forEach(function (o) { o.setAttribute("aria-pressed", o === b); });
      });
    });
    root.querySelectorAll("[data-world]").forEach(function (b) {
      b.addEventListener("click", function () {
        var w = b.dataset.world;
        var on = svg.getAttribute("data-world") !== w;
        root.querySelectorAll("[data-world]").forEach(function (o) { o.setAttribute("aria-pressed", on && o === b); });
        if (on) svg.setAttribute("data-world", w); else svg.removeAttribute("data-world");
        data.nodes.forEach(function (n) { nodeEls[n.id].classList.toggle("off", on && n.worlds.indexOf(w) < 0); });
        edges.forEach(function (e) { e.spark.classList.toggle("off", on && e.world !== w); });
        Object.keys(lanes).forEach(function (k) { lanes[k].classList.toggle("off", on && k !== w); });
      });
    });

    // drag to pan
    var startX = 0, startLeft = 0, down0 = false;
    scroller.addEventListener("pointerdown", function (ev) {
      if (ev.pointerType !== "mouse" || ev.button !== 0) return;
      down0 = true; dragged = false; startX = ev.clientX; startLeft = scroller.scrollLeft;
    });
    window.addEventListener("pointermove", function (ev) {
      if (!down0) return;
      var dx = ev.clientX - startX;
      if (Math.abs(dx) > 4) { dragged = true; scroller.classList.add("dragging"); }
      if (dragged) scroller.scrollLeft = startLeft - dx;
    });
    window.addEventListener("pointerup", function () {
      down0 = false; scroller.classList.remove("dragging");
      setTimeout(function () { dragged = false; }, 0);
    });

    // sparks: each link carries one, upstream to downstream
    function place(t) {
      edges.forEach(function (e) {
        var speed = e.kind === "record" ? 70 : 45;
        var s = ((t / 1000) * speed + e.phase * e.len) % e.len;
        var p = e.path.getPointAtLength(s);
        e.spark.setAttribute("cx", p.x); e.spark.setAttribute("cy", p.y);
      });
    }
    if (still) place(0);
    else (function frame(t) { place(t); requestAnimationFrame(frame); })(0);

    var start = location.hash.slice(1);
    if (byId[start]) select(start, "instant"); else select("jeshurun", false);
  }
})();
