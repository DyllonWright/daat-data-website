/* Project Exodus: two ears, one beat.
   ──────────────────────────────────────────────────────────────────────────
   A pair of faint earcups sits in the hero's corner. Pressed, they draw what
   the page measures: one tone in the left ear, a slightly higher one in the
   right, and between them the slow swell where the two fall in and out of
   step. A picture of arithmetic, nothing more: no sound plays, and the
   drawing claims nothing about a listener. Under reduced motion the waves
   hold still.

   The page's copy changes often, so this file brings its own styles and
   hangs off nothing but the hero itself; the page needs only the one script
   tag. */
(function () {
  "use strict";

  var hero = document.querySelector("header.page-hero") || document.querySelector("header");
  if (!hero) return;
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SVG = "http://www.w3.org/2000/svg";

  var css = document.createElement("style");
  css.textContent =
    ".xo-cups{position:absolute;right:1rem;bottom:.7rem;z-index:2;" +
    "width:44px;height:44px;padding:11px;border:0;border-radius:50%;background:none;color:var(--world,#9cc3ea);" +
    "opacity:.5;cursor:pointer;transition:opacity .3s ease}" +
    ".xo-cups:hover,.xo-cups:focus-visible,.xo-cups[aria-pressed=true]{opacity:.9}" +
    ".xo-cups:focus-visible{outline:2px solid #fff;outline-offset:-2px}" +
    ".xo-cups svg{display:block;width:100%;height:100%}" +
    ".xo-beat{position:absolute;left:0;right:0;bottom:0;height:40px;width:100%;pointer-events:none;" +
    "opacity:0;transition:opacity .8s ease}" +
    ".xo-beat.xo-on{opacity:1}" +
    ".xo-beat path{fill:none;stroke-linecap:round}" +
    "@media (max-width:760px){.xo-beat{height:24px}.xo-cups{bottom:0}}" +
    "@media (prefers-reduced-motion:reduce){.xo-cups,.xo-beat{transition:none}}";
  document.head.appendChild(css);

  if (getComputedStyle(hero).position === "static") hero.style.position = "relative";

  var cups = document.createElement("button");
  cups.type = "button";
  cups.className = "xo-cups";
  cups.setAttribute("aria-pressed", "false");
  cups.setAttribute("aria-label", "Left ear, right ear");
  cups.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">' +
    '<path d="M4 15 V12 a8 8 0 0 1 16 0 V15"/><rect x="2.5" y="13.5" width="4" height="7" rx="1.6"/>' +
    '<rect x="17.5" y="13.5" width="4" height="7" rx="1.6"/></svg>';
  hero.appendChild(cups);

  var band = document.createElementNS(SVG, "svg");
  band.setAttribute("class", "xo-beat");
  band.setAttribute("aria-hidden", "true");
  band.setAttribute("focusable", "false");
  band.setAttribute("preserveAspectRatio", "none");
  function path(stroke, width, op) {
    var p = document.createElementNS(SVG, "path");
    p.setAttribute("stroke", stroke);
    p.setAttribute("stroke-width", width);
    p.setAttribute("opacity", op);
    p.setAttribute("vector-effect", "non-scaling-stroke");
    band.appendChild(p);
    return p;
  }
  var swell = path("#7fb8f2", 7, 0.28);
  var left = path("#f4f3f1", 1, 0.75);
  var right = path("#7fb8f2", 1, 0.85);
  hero.appendChild(band);

  var W = 1000, H = 64, MID = 32, A = 11;
  band.setAttribute("viewBox", "0 0 " + W + " " + H);
  // Twenty-four cycles in one ear, twenty-six in the other: two beats across the band.
  var F1 = 24, F2 = 26;

  function draw(shift) {
    var l = [], r = [], s = [];
    for (var x = 0; x <= W; x += 2) {
      var t = x / W;
      var a = 2 * Math.PI * F1 * t;
      var b = 2 * Math.PI * F2 * t + shift;
      l.push(x + " " + (MID - 7 + A * 0.5 * Math.sin(a)).toFixed(2));
      r.push(x + " " + (MID + 7 + A * 0.5 * Math.sin(b)).toFixed(2));
      s.push(x + " " + (MID - A * Math.abs(Math.cos((b - a) / 2))).toFixed(2));
    }
    left.setAttribute("d", "M" + l.join(" L"));
    right.setAttribute("d", "M" + r.join(" L"));
    swell.setAttribute("d", "M" + s.join(" L"));
  }
  draw(0);

  var raf = 0, start = 0;
  function tick(now) {
    if (!start) start = now;
    // The right ear's phase creeps on, so the swell walks slowly across.
    draw(((now - start) / 1000) * 0.6);
    raf = requestAnimationFrame(tick);
  }

  /* The cassette leans toward the pointer. A press sets its reels running;
     they coast back to an idle turn the way a deck does when let go. */
  var tape = hero.querySelector(".ex-tape"), shown = true;
  if (tape && !calm) (function () {
    var lean = tape.querySelector(".ex-tape-lean"), reels = tape.querySelectorAll(".ex-well img");
    var tx = 0, ty = 0, x = 0, y = 0, push = 0, speed = 1, last = 0, move = 0;
    function step(now) {
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      x += (tx - x) * 0.06; y += (ty - y) * 0.06;
      push *= Math.exp(-dt * 5);
      speed = 1 + (speed - 1) * Math.exp(-dt * 0.9);
      if (speed < 1.02) speed = 1;
      lean.style.setProperty("--ry", (x * 6).toFixed(2) + "deg");
      lean.style.setProperty("--rx", (-y * 5 + push * 6).toFixed(2) + "deg");
      lean.style.setProperty("--gl", (12 - x * 16 + y * 5).toFixed(1) + "%");
      for (var i = 0; i < reels.length; i++) {
        var run = reels[i].getAnimations ? reels[i].getAnimations()[0] : null;
        if (run && run.playbackRate !== speed) run.updatePlaybackRate(speed);
      }
      var busy = Math.abs(tx - x) + Math.abs(ty - y) > 0.004 || push > 0.01 || speed !== 1;
      move = busy && shown ? requestAnimationFrame(step) : 0;
      if (!move) last = 0;
    }
    function go() { if (!move) move = requestAnimationFrame(step); }
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      hero.addEventListener("pointermove", function (e) {
        tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; go();
      }, { passive: true });
      hero.addEventListener("pointerleave", function () { tx = ty = 0; go(); });
    }
    // the page's own scroll winds the tape, the faster the quicker
    var was = window.scrollY;
    window.addEventListener("scroll", function () {
      var by = Math.abs(window.scrollY - was); was = window.scrollY;
      if (shown && by > 2) { speed = Math.min(16, speed + by * 0.02); go(); }
    }, { passive: true });
    tape.addEventListener("click", function () { speed = Math.min(26, speed + 13); push = 1; go(); });
  })();

  // Off screen the reels rest, and the waves with them.
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (es) {
      shown = es[es.length - 1].isIntersecting;
      hero.classList.toggle("ex-rest", !shown);
      cancelAnimationFrame(raf);
      raf = shown && !calm && cups.getAttribute("aria-pressed") === "true" ? requestAnimationFrame(tick) : 0;
    }).observe(hero);
  }

  cups.addEventListener("click", function () {
    var on = cups.getAttribute("aria-pressed") !== "true";
    cups.setAttribute("aria-pressed", on ? "true" : "false");
    band.classList.toggle("xo-on", on);
    cancelAnimationFrame(raf);
    start = 0;
    if (on && !calm) raf = requestAnimationFrame(tick);
  });
})();
