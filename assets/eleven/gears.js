/* THE BACK OF THE DIAL on /eleven-days: a train of corroded bronze wheels.
 * ----------------------------------------------------------------------------
 * A nod to the Antikythera mechanism, and no copy of it. The two spiral tracks
 * borrow the real layout: 235 months above, 223 below. The wheels, their tooth
 * counts and their places came out of this repo, so nothing here teaches how
 * the original meshed, and nothing on the plate pretends to say anything.
 *
 * Each wheel renders alone in Blender under an even light, so it can turn; the
 * lamp, the shadows and the dark lie over the top and stay put. The ratios come
 * from the teeth: a wheel of 64 turns a wheel of 24 two and two-thirds times,
 * the other way.
 *
 * The great wheel goes round once a year of the chosen date. A new date sets
 * the train running and it coasts to rest; a hand on the plate pushes it along,
 * and it settles back to the day it tells. It moves transforms alone, and only
 * while somebody can see it.
 *
 * window.ElevenGears() returns {node, day(rataDie), load(), show(on)}; load()
 * promises that every picture stands ready.
 */
(function () {
  "use strict";

  var M = 0.0105, SPAN = 3.2;             /* radius per tooth; the dial's width, in the renders' units */
  /* [sprite, teeth, x, y, angle that seats its teeth, turns per turn of the great wheel] */
  var TRAIN = [
    ["c", 24, 0.464, 0, 187.5, -64 / 24],
    ["a", 64, -0.46, 0, 0, 1],
    ["f", 36, 0, 0, 0, 40 / 36],
    ["b", 40, -0.46, 0, 0, 1],
    ["d", 26, 0, 0, 0, -40 / 26],
    ["e", 20, 0, 0, 0, -40 / 20]
  ];
  /* seat each driven wheel against its driver: driver, bearing in degrees */
  var HUNG = { d: ["b", 95], e: ["b", -105], f: ["e", -12], c: ["a", 0] };

  function seatAll() {
    var by = {};
    TRAIN.forEach(function (g) { by[g[0]] = g; });
    ["c", "d", "e", "f"].forEach(function (k) {
      var g = by[k], on = by[HUNG[k][0]], t = HUNG[k][1], a = t * Math.PI / 180, d = M * (g[1] + on[1]);
      g[2] = on[2] + d * Math.cos(a); g[3] = on[3] + d * Math.sin(a);
      g[4] = 180 + t - (0.5 - (t - on[4]) * on[1] / 360) * 360 / g[1];
    });
  }
  seatAll();

  var MONTH = 29.530588, YEAR = 365.2425;
  var HANDS = [[0.55, 0.565, 235 / 5], [0.55, -0.565, 223 / 4]];   /* x, y, months to one round */

  function pc(v) { return (v / SPAN * 100).toFixed(3) + "%"; }

  function pic(name, cls) {
    var im = new Image();
    im.className = cls;
    im.alt = "";
    im.draggable = false;
    im.decoding = "async";
    im.setAttribute("data-src", "assets/props/eleven-days-gear" + name + ".webp");
    return im;
  }

  window.ElevenGears = function () {
    var node = document.createElement("div");
    node.className = "eleven-back";
    var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    var wheels = [], hands = [];

    node.appendChild(pic("s-base", "whole"));
    TRAIN.forEach(function (g) {
      var box = document.createElement("div"), w = 2 * (M * g[1] + 0.03);
      box.className = "cog";
      box.style.cssText = "left:" + pc(SPAN / 2 + g[2] - w / 2) + ";top:" + pc(SPAN / 2 - g[3] - w / 2) + ";width:" + pc(w);
      var im = pic("-" + g[0], "spin");
      box.appendChild(im);
      node.appendChild(box);
      wheels.push([im, g[4], g[5]]);
    });
    node.appendChild(pic("s-plate", "whole plate"));
    HANDS.forEach(function (h) {
      var im = pic("-hand", "hand");
      im.style.left = pc(SPAN / 2 + h[0] - 0.09);
      im.style.top = pc(SPAN / 2 - h[1] - 0.032);
      node.appendChild(im);
      hands.push({ im: im, months: h[2], at: null, to: 0 });
    });
    var dusk = document.createElement("i");
    dusk.className = "dusk";
    node.appendChild(dusk);

    /* turns of the great wheel: where it stands, and where the date puts it */
    var at = null, to = 0, shown = null, up = false, seen = false, raf = 0, last = 0, grip = null, vel = 0;

    function set() {
      wheels.forEach(function (w) {
        w[0].style.transform = "rotate(" + (-(w[1] + at * w[2] * 360)).toFixed(3) + "deg)";
      });
      hands.forEach(function (h) {
        h.im.style.transform = "rotate(" + (180 - h.at * 360).toFixed(3) + "deg)";
      });
    }
    function rest() { at = to; vel = 0; hands.forEach(function (h) { h.at = h.to; }); set(); }

    function frame(now) {
      raf = 0;
      if (!up || !seen) { rest(); return; }
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var ease = 1 - Math.exp(-dt * 1.25), gap = 0;
      if (grip) vel *= Math.exp(-dt * 12);
      else {
        at += vel * dt; vel *= Math.exp(-dt * 1.8);
        if (Math.abs(vel) < 0.03) at += (to - at) * ease;
        gap = Math.abs(to - at) + Math.abs(vel);
      }
      hands.forEach(function (h) { h.at += (h.to - h.at) * ease; gap += Math.abs(h.to - h.at); });
      set();
      if (grip || gap > 0.0004) raf = requestAnimationFrame(frame);
    }
    function run() {
      if (at === null) return;
      if (calm.matches || !up) { rest(); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }

    node.addEventListener("pointerdown", function (e) {
      if (e.button || calm.matches) return;
      grip = { x: e.clientX, t: e.timeStamp }; vel = 0;
      try { node.setPointerCapture(e.pointerId); } catch (x) { /* nothing to capture */ }
      run();
    });
    node.addEventListener("pointermove", function (e) {
      if (!grip) return;
      var d = (e.clientX - grip.x) / node.clientWidth * -0.45, dt = Math.max(8, e.timeStamp - grip.t) / 1000;
      at += d; vel = vel * 0.6 + d / dt * 0.4;
      grip = { x: e.clientX, t: e.timeStamp };
    });
    function drop(e) {
      if (!grip) return;
      if (e.timeStamp - grip.t > 90) vel = 0;
      vel = Math.max(-1.2, Math.min(1.2, vel));
      grip = null;
    }
    node.addEventListener("pointerup", drop);
    node.addEventListener("pointercancel", drop);

    new IntersectionObserver(function (es) {
      seen = es[es.length - 1].isIntersecting;
      if (seen) run();
    }).observe(node);

    var got = null;
    function load() {
      return got = got || Promise.all([].map.call(node.querySelectorAll("[data-src]"), function (im) {
        im.src = im.getAttribute("data-src"); im.removeAttribute("data-src");
        return im.decode ? im.decode().catch(function () {}) : null;
      }));
    }

    return {
      node: node,
      load: load,
      day: function (rd) {
        /* a near day turns the train its true amount; a far one gets a good
           long run of the wheels rather than centuries of them */
        var part = rd / YEAR;
        if (shown === null) { to = part - Math.floor(part); at = to; }
        else {
          var go = (rd - shown) / YEAR;
          if (Math.abs(go) < 1.5) to += go;
          else { var d = part - to; d -= Math.round(d); to += d + (go > 0 ? 1 : -1); }
        }
        hands.forEach(function (h) {
          var p = rd / MONTH / h.months, q = p - h.to;
          if (h.at === null) { h.to = h.at = p - Math.floor(p); return; }
          h.to += q - Math.round(q);
        });
        shown = rd;
        run();
      },
      show: function (on) {
        if (on && !up) {
          load();
          if (!calm.matches && at !== null) at = to - 0.3;   /* it comes round already running */
        }
        up = on;
        run();
      }
    };
  };
})();
