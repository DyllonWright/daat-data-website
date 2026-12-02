/* ── THE ORRERY (hub page) ──────────────────────────────────────────────────
   Loaded only by index.html. Reads every body from the plain list in
   #orrery (name, kind, line, colour, size), so the copy lives once, in the
   HTML, and the list keeps working on its own if this file never runs.
   Every string reaches the page through textContent; nothing here builds
   markup from text.

   Motion: one requestAnimationFrame loop on a virtual clock, so a pause
   never makes the planets jump. It stops when the stage leaves the screen,
   when the tab hides, while a visitor points at or focuses a body, and for
   good under prefers-reduced-motion, which draws the bodies where they
   start and leaves them there.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  "use strict";

  var root = document.getElementById("orrery");
  if (!root || !window.requestAnimationFrame || !document.createElementNS) return;

  var stage = root.querySelector(".orr-stage");
  var sky = root.querySelector(".orr-sky");
  var plate = root.querySelector(".orr-plate");
  var list = root.querySelector(".orr-index");
  if (!stage || !sky || !plate || !list) return;

  var NS = "http://www.w3.org/2000/svg";
  var W = 1000, CX = 500, R0 = 140, R1 = 462, PAD = 58;
  var GOLDEN = 2.39996323;
  var BASE_PERIOD = 80;            // seconds per turn for the innermost body

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var narrow = window.matchMedia("(max-width: 640px)");

  var gOrbits = sky.querySelector(".orr-orbits");
  var gBodies = sky.querySelector(".orr-bodies");
  var core = sky.querySelector(".orr-core");
  var label = sky.querySelector(".orr-label");
  var ticks = sky.querySelector(".orr-ticks");

  var pTag = plate.querySelector(".orr-tag");
  var pTitle = plate.querySelector(".orr-title");
  var pLine = plate.querySelector(".orr-line");
  var pGo = plate.querySelector(".orr-go");
  var centre = { tag: pTag.textContent, name: pTitle.textContent, line: pLine.textContent };

  function el(name, attrs) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  function text(node, sel) {
    var n = node.querySelector(sel);
    return n ? n.textContent.replace(/\s+/g, " ").trim() : "";
  }

  var items = Array.prototype.slice.call(list.querySelectorAll("li[data-c]"));
  var n = items.length;
  var bodies = items.map(function (li, i) {
    var a = li.querySelector("a");
    var r = n > 1 ? R0 + (R1 - R0) * i / (n - 1) : R0;
    return {
      li: li, a: a, href: a.getAttribute("href"),
      name: text(li, ".orr-name"), tag: text(li, ".orr-kind").replace(/\.$/, ""), line: text(li, ".orr-line-i"),
      more: li.getAttribute("data-more") || "Go there",
      c: li.getAttribute("data-c"), s: parseFloat(li.getAttribute("data-s")) || 10,
      look: li.getAttribute("data-look") || "",
      r: r, phase: i * GOLDEN + 0.4,
      period: BASE_PERIOD * Math.pow(r / R0, 1.5),
      x: 0, y: 0, k: 1, moons: []
    };
  });

  /* ── build the sky ─────────────────────────────────────────────────────
     Every body gets a temperament from its data-look: a silhouette, a
     surface, or a companion, each a nod to the work it stands for. */
  var defs = sky.querySelector("defs");

  function circleD(r) {
    return "M" + (-r) + " 0a" + r + " " + r + " 0 1 0 " + (2 * r) + " 0a" + r + " " + r + " 0 1 0 " + (-2 * r) + " 0z";
  }

  // A closed outline from a radius function of the angle.
  function polarD(fn) {
    var d = "";
    for (var k = 0; k <= 96; k++) {
      var a = k / 96 * 2 * Math.PI, r = fn(a);
      d += (k ? "L" : "M") + (Math.cos(a) * r).toFixed(2) + " " + (Math.sin(a) * r).toFixed(2);
    }
    return d + "z";
  }

  function outline(b) {
    var s = b.s;
    if (b.look === "lumpy") return polarD(function (a) { return s * (1 + 0.16 * Math.sin(3 * a + 1) + 0.09 * Math.sin(5 * a + 2.3)); });
    if (b.look === "gear") return polarD(function (a) { return s * (Math.sin(10 * a) > 0 ? 1.1 : 0.94); });
    return circleD(s);
  }

  // A moon: a small body that circles its planet on the virtual clock.
  function moon(b, g, dist, r, fill, period, phase) {
    var m = el("circle", { r: r, fill: fill, "class": "orr-moon" });
    g.appendChild(m);
    b.moons.push({ node: m, dist: dist, period: period, phase: phase || 0 });
  }

  var LOOKS = {
    reel: function (b, surf, g) {         // banded giant, a red light always recording
      [-0.45, 0, 0.42].forEach(function (y, j) {
        surf.appendChild(el("rect", { x: -b.s, y: (y - 0.09) * b.s, width: 2 * b.s, height: (0.12 + j * 0.03) * b.s, fill: "#000", opacity: 0.22 }));
      });
      moon(b, g, b.s * 1.75, 2.6, "#ff3b30", 6, 0);
    },
    pulse: function (b, surf, g, under) { // binaural: ripples leave it in pairs
      under.appendChild(el("circle", { r: b.s, "class": "orr-ripple", stroke: b.c }));
      under.appendChild(el("circle", { r: b.s, "class": "orr-ripple orr-ripple--late", stroke: b.c }));
      g.appendChild(el("ellipse", { rx: b.s * 1.9, ry: b.s * 0.5, fill: "none", stroke: b.c, "stroke-width": 1.6, opacity: 0.85, transform: "rotate(-18)" }));
    },
    strata: function (b, surf) {           // the dig: earth laid down in layers
      ["#5c4512", "#8a6a2a", "#3d2c10", "#a8843a", "#2a1e0b"].forEach(function (c, j) {
        surf.appendChild(el("rect", { x: -b.s, y: b.s * (-0.1 + j * 0.24), width: 2 * b.s, height: b.s * 0.24, fill: c, opacity: 0.85 }));
      });
    },
    redacted: function (b, surf) {         // a black bar across what it says
      surf.appendChild(el("rect", { x: -b.s, y: -b.s * 0.22, width: 2 * b.s, height: b.s * 0.42, fill: "#0b0906", transform: "rotate(-9)" }));
    },
    crescent: function (b, surf) {         // a poem written in the dark half
      surf.appendChild(el("circle", { cx: b.s * 0.62, cy: -b.s * 0.1, r: b.s, fill: "#050403", opacity: 0.88 }));
    },
    spiral: function (b, surf) {           // a loop a year, wound inward
      var d = "";
      for (var k = 0; k <= 80; k++) {
        var a = k / 80 * 6 * Math.PI, r = b.s * 0.95 * (1 - k / 80);
        d += (k ? "L" : "M") + (Math.cos(a) * r).toFixed(2) + " " + (Math.sin(a) * r).toFixed(2);
      }
      surf.appendChild(el("path", { d: d, fill: "none", stroke: "#000", "stroke-width": 1.4, opacity: 0.35 }));
    },
    lumpy: function (b, surf) {            // a horrible idea: lopsided, cratered
      [[-0.35, -0.2, 0.22], [0.3, 0.35, 0.16], [0.2, -0.45, 0.1]].forEach(function (c) {
        surf.appendChild(el("circle", { cx: c[0] * b.s, cy: c[1] * b.s, r: c[2] * b.s, fill: "#000", opacity: 0.28 }));
      });
    },
    flipped: function (b, surf, g) {       // upside down, and its moon runs backwards
      surf.appendChild(el("rect", { x: -b.s, y: b.s * 0.15, width: 2 * b.s, height: b.s, fill: "#000", opacity: 0.25 }));
      g.appendChild(el("ellipse", { rx: b.s * 1.8, ry: b.s * 0.45, fill: "none", stroke: b.c, "stroke-width": 1.3, opacity: 0.8, transform: "rotate(162)" }));
      moon(b, g, b.s * 2.3, 1.8, "#f2ead9", -4, 1);
    },
    gear: function (b, surf, g) {          // a tool: teeth on the rim, a ring for the belt
      surf.appendChild(el("circle", { r: b.s * 0.32, fill: "#000", opacity: 0.35 }));
      g.appendChild(el("ellipse", { rx: b.s * 2, ry: b.s * 0.5, fill: "none", stroke: b.c, "stroke-width": 1.4, opacity: 0.75, transform: "rotate(-24)" }));
    },
    eleven: function (b, surf, g) {        // eleven moons, one per calendar
      for (var k = 0; k < 11; k++) moon(b, g, b.s * 1.7, 1.25, k % 2 ? b.c : "#f2ead9", 14, k / 11 * 2 * Math.PI);
    },
    ice: function (b, surf, g) {           // cold, careful, peer-reviewed
      surf.appendChild(el("ellipse", { cy: -b.s * 0.92, rx: b.s * 0.75, ry: b.s * 0.35, fill: "#fff", opacity: 0.8 }));
      surf.appendChild(el("ellipse", { cy: b.s * 0.95, rx: b.s * 0.6, ry: b.s * 0.28, fill: "#fff", opacity: 0.6 }));
      moon(b, g, b.s * 2, 1.5, "#9aa7b8", 9, 2);
    }
  };

  bodies.forEach(function (b, i) {
    b.orbit = el("ellipse", { "class": "orr-orbit", cx: CX, rx: b.r });
    b.orbit.style.setProperty("--orr-c", b.c);
    gOrbits.appendChild(b.orbit);

    var g = el("g", { "class": "orr-body orr-look-" + (b.look || "plain"), "data-i": i });
    b.hit = el("circle", { "class": "orr-hit", r: b.s + 8 });
    g.appendChild(b.hit);
    g.appendChild(el("circle", { "class": "orr-glow", r: b.s * 2, fill: b.c }));
    var under = el("g");
    g.appendChild(under);

    var shape = outline(b);
    var clip = el("clipPath", { id: "orr-clip-" + i });
    clip.appendChild(el("path", { d: shape }));
    defs.appendChild(clip);

    var face = el("g", { "class": "orr-face" });
    face.appendChild(el("path", { d: shape, fill: b.c }));
    var surf = el("g", { "clip-path": "url(#orr-clip-" + i + ")" });
    face.appendChild(surf);
    g.appendChild(face);
    if (LOOKS[b.look]) LOOKS[b.look](b, surf, g, under);
    face.appendChild(el("circle", { r: b.s * 1.15, fill: "url(#orr-shine)", "clip-path": "url(#orr-clip-" + i + ")" }));
    g.appendChild(el("circle", { "class": "orr-mark", r: b.s + 7 }));
    b.g = g;
    gBodies.appendChild(g);
  });

  var tilt = 0.5, H = 560, CY = 280, scale = 1;

  function layout() {
    tilt = narrow.matches ? 0.78 : 0.5;
    H = Math.round(2 * R1 * tilt + 2 * PAD);
    CY = H / 2;
    sky.setAttribute("viewBox", "0 0 " + W + " " + H);
    core.setAttribute("transform", "translate(" + CX + " " + CY + ")");
    bodies.forEach(function (b) {
      b.orbit.setAttribute("cy", CY);
      b.orbit.setAttribute("ry", (b.r * tilt).toFixed(1));
    });
    // A degree ring just outside the last orbit: five-degree ticks, long ones
    // every thirty, the way an engraved plate marks the ecliptic.
    var d = "", rr = R1 + 26;
    for (var deg = 0; deg < 360; deg += 5) {
      var t = deg * Math.PI / 180, len = deg % 30 === 0 ? 14 : 6;
      var c = Math.cos(t), s = Math.sin(t);
      d += "M" + (CX + c * rr).toFixed(1) + " " + (CY + s * rr * tilt).toFixed(1) +
           "L" + (CX + c * (rr + len)).toFixed(1) + " " + (CY + s * (rr + len) * tilt).toFixed(1);
    }
    ticks.setAttribute("d", d);
    measure();
  }

  // Keep every body's hit circle at least 44 CSS px across, whatever the
  // stage's rendered width.
  function measure() {
    var w = sky.getBoundingClientRect().width || W;
    scale = w / W;
    var min = 22 / scale;
    bodies.forEach(function (b) { b.hit.setAttribute("r", Math.max(b.s + 8, min).toFixed(1)); });
    label.setAttribute("font-size", Math.max(15, 12 / scale).toFixed(1));
  }

  /* ── drawing ───────────────────────────────────────────────────────── */
  var clock = 0;                   // virtual milliseconds
  var active = -1;

  function draw() {
    var sec = clock / 1000;
    for (var i = 0; i < n; i++) {
      var b = bodies[i];
      var ang = b.phase - sec * 2 * Math.PI / b.period;
      var sn = Math.sin(ang);
      b.x = CX + Math.cos(ang) * b.r;
      b.y = CY + sn * b.r * tilt;
      // Nearer half a touch larger: the cheapest depth cue going.
      b.k = tilt < 1 ? 0.86 + 0.14 * (sn + 1) / 2 : 1;
      b.g.setAttribute("transform", "translate(" + b.x.toFixed(1) + " " + b.y.toFixed(1) +
        ") scale(" + b.k.toFixed(3) + ")");
      for (var m = 0; m < b.moons.length; m++) {
        var mo = b.moons[m], ma = mo.phase + sec * 2 * Math.PI / mo.period;
        mo.node.setAttribute("cx", (Math.cos(ma) * mo.dist).toFixed(2));
        mo.node.setAttribute("cy", (Math.sin(ma) * mo.dist * 0.42).toFixed(2));
      }
    }
    placeLabel();
  }

  function placeLabel() {
    if (active < 0) { label.setAttribute("visibility", "hidden"); return; }
    var b = bodies[active];
    var gap = b.s * b.k + 12;
    var right = b.x > 660;
    label.setAttribute("text-anchor", right ? "end" : "start");
    label.setAttribute("x", (right ? b.x - gap : b.x + gap).toFixed(1));
    label.setAttribute("y", (b.y + 5).toFixed(1));
    label.setAttribute("visibility", "visible");
  }

  /* ── selection ─────────────────────────────────────────────────────── */
  function select(i) {
    if (i === active) return;
    if (active >= 0) {
      var o = bodies[active];
      o.g.classList.remove("is-lit"); o.orbit.classList.remove("is-lit"); o.li.classList.remove("is-lit");
    }
    active = i;
    if (i < 0) {
      plate.style.removeProperty("--orr-c");
      pTag.textContent = centre.tag;
      pTitle.textContent = centre.name;
      pLine.textContent = centre.line;
      pGo.hidden = true;
    } else {
      var b = bodies[i];
      b.g.classList.add("is-lit"); b.orbit.classList.add("is-lit"); b.li.classList.add("is-lit");
      gBodies.appendChild(b.g);    // lift the lit body above its neighbours
      plate.style.setProperty("--orr-c", b.c);
      pTag.textContent = b.tag;
      pTitle.textContent = b.name;
      pLine.textContent = b.line;
      pGo.textContent = b.more + " →";
      pGo.setAttribute("href", b.href);
      pGo.hidden = false;
      label.textContent = b.name;
    }
    placeLabel();
  }

  /* ── the loop ──────────────────────────────────────────────────────── */
  var hold = { hover: false, focus: false, pin: false };
  var paused = false, onScreen = true, raf = 0, last = 0;

  function shouldRun() {
    return !reduce.matches && !paused && onScreen && !document.hidden &&
      !hold.hover && !hold.focus && !hold.pin;
  }

  function tick(now) {
    if (!shouldRun()) { raf = 0; return; }
    clock += Math.min(now - last, 100);
    last = now;
    draw();
    raf = window.requestAnimationFrame(tick);
  }

  function wake() {
    if (raf || !shouldRun()) return;
    last = performance.now();
    raf = window.requestAnimationFrame(tick);
  }

  function setHold(key, on) { hold[key] = on; if (!on) wake(); }

  /* ── pointer: hover reads, click goes; on touch the first tap reads ── */
  var lastType = "mouse";

  sky.addEventListener("pointerdown", function (e) { lastType = e.pointerType || "mouse"; });

  function bodyIndex(target) {
    var g = target.closest ? target.closest(".orr-body") : null;
    return g ? parseInt(g.getAttribute("data-i"), 10) : -1;
  }

  sky.addEventListener("pointerover", function (e) {
    if (e.pointerType === "touch") return;
    var i = bodyIndex(e.target);
    if (i >= 0) { select(i); setHold("hover", true); }
    else if (core.contains(e.target)) { select(-1); }
  });

  sky.addEventListener("pointerout", function (e) {
    if (e.pointerType === "touch") return;
    var to = e.relatedTarget;
    if (bodyIndex(e.target) >= 0 && (!to || bodyIndex(to) < 0)) setHold("hover", false);
  });

  sky.addEventListener("click", function (e) {
    var i = bodyIndex(e.target);
    if (i < 0) {
      if (core.contains(e.target)) select(-1);
      setHold("pin", false);
      return;
    }
    if (lastType !== "mouse" && active !== i) {
      select(i);
      setHold("pin", true);
      return;
    }
    window.location.href = bodies[i].href;
  });

  // A tap anywhere outside the stage and the plate lets a pinned body go.
  document.addEventListener("pointerdown", function (e) {
    if (hold.pin && !stage.contains(e.target) && !plate.contains(e.target)) setHold("pin", false);
  });

  /* ── the list steers it too: keyboard and pointer ──────────────────── */
  bodies.forEach(function (b, i) {
    b.a.addEventListener("focus", function () { select(i); setHold("focus", true); });
    b.a.addEventListener("blur", function () { setHold("focus", false); });
    b.a.addEventListener("mouseenter", function () { select(i); setHold("hover", true); });
    b.a.addEventListener("mouseleave", function () { setHold("hover", false); });
  });

  /* ── the stop switch ───────────────────────────────────────────────── */
  var btn = stage.querySelector(".orr-pause");
  function syncButton() {
    btn.setAttribute("aria-pressed", paused ? "true" : "false");
    btn.setAttribute("aria-label", paused ? "Wind it up" : "Stop the clockwork");
  }
  btn.addEventListener("click", function () { paused = !paused; syncButton(); wake(); });

  /* ── when to stop looking ──────────────────────────────────────────── */
  document.addEventListener("visibilitychange", wake);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
      wake();
    }).observe(stage);
  }

  function onMedia(mq, fn) {
    if (mq.addEventListener) mq.addEventListener("change", fn);
    else if (mq.addListener) mq.addListener(fn);
  }
  onMedia(reduce, function () { draw(); wake(); });
  onMedia(narrow, function () { layout(); draw(); });

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(measure, 120);
  });

  /* ── go ────────────────────────────────────────────────────────────── */
  stage.hidden = false;
  plate.hidden = false;
  root.classList.add("orr-on");
  syncButton();
  layout();
  draw();
  wake();
})();
