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
      ringed: li.hasAttribute("data-ring"),
      r: r, phase: i * GOLDEN + 0.4,
      period: BASE_PERIOD * Math.pow(r / R0, 1.5),
      x: 0, y: 0, k: 1
    };
  });

  /* ── build the sky ─────────────────────────────────────────────────── */
  bodies.forEach(function (b, i) {
    b.orbit = el("ellipse", { "class": "orr-orbit", cx: CX, rx: b.r });
    b.orbit.style.setProperty("--orr-c", b.c);
    gOrbits.appendChild(b.orbit);

    var g = el("g", { "class": "orr-body", "data-i": i });
    b.hit = el("circle", { "class": "orr-hit", r: b.s + 8 });
    g.appendChild(b.hit);
    g.appendChild(el("circle", { "class": "orr-glow", r: b.s * 2, fill: b.c }));
    if (b.ringed) {
      g.appendChild(el("ellipse", { rx: b.s * 1.9, ry: b.s * 0.5, fill: "none", stroke: b.c,
        "stroke-width": 1.6, opacity: 0.85, transform: "rotate(-18)" }));
    }
    g.appendChild(el("circle", { r: b.s, fill: b.c }));
    g.appendChild(el("circle", { r: b.s, fill: "url(#orr-shine)" }));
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
    btn.textContent = paused ? "Wind it up" : "Stop the clockwork";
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
