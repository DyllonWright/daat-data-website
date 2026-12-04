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
    ".xo-cups{position:absolute;right:max(1rem,calc((100% - 960px)/2));bottom:.7rem;z-index:2;" +
    "width:34px;height:34px;padding:4px;border:0;border-radius:50%;background:none;color:var(--gold,#c9a24b);" +
    "opacity:.32;cursor:pointer;transition:opacity .3s ease}" +
    ".xo-cups:hover,.xo-cups:focus-visible,.xo-cups[aria-pressed=true]{opacity:.9}" +
    ".xo-cups:focus-visible{outline:1px solid var(--gold,#c9a24b);outline-offset:2px}" +
    ".xo-cups svg{display:block;width:100%;height:100%}" +
    ".xo-beat{position:absolute;left:0;right:0;bottom:0;height:64px;width:100%;pointer-events:none;" +
    "opacity:0;transition:opacity .8s ease}" +
    ".xo-beat.xo-on{opacity:1}" +
    ".xo-beat path{fill:none;stroke-linecap:round}" +
    "@media (max-width:760px){.xo-beat{height:34px}.xo-cups{bottom:.2rem;width:30px;height:30px}}" +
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
  var swell = path("#e8c887", 7, 0.24);
  var left = path("#c9a24b", 1, 0.75);
  var right = path("#6f9ac4", 1, 0.75);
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

  cups.addEventListener("click", function () {
    var on = cups.getAttribute("aria-pressed") !== "true";
    cups.setAttribute("aria-pressed", on ? "true" : "false");
    band.classList.toggle("xo-on", on);
    cancelAnimationFrame(raf);
    start = 0;
    if (on && !calm) raf = requestAnimationFrame(tick);
  });
})();
