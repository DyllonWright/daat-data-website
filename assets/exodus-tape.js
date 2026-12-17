/* Project Exodus: the cassette in the hero.
   The page's copy changes often, so this file hangs off nothing but the hero
   and the tape inside it; the page needs only the one script tag. */
(function () {
  "use strict";

  var hero = document.querySelector("header.page-hero") || document.querySelector("header");
  if (!hero) return;
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

  /* Side B. A press turns the tape over; the label changes at the instant it
     stands edge on, where nobody can see the swap. */
  if (tape) (function () {
    var flip = tape.querySelector(".ex-tape-flip"), turn = document.createElement("button"), busy = false;
    if (!flip) return;
    function name() { turn.setAttribute("aria-label", tape.classList.contains("side-b") ? "Side B: Definitely not a loosh trap. Turn the tape back over" : "Turn the tape over"); }
    function at(deg, up) { return { transform: "perspective(1400px) translateY(" + up + "%) rotate3d(.22,.97,0," + deg + "deg)" }; }
    turn.type = "button"; turn.className = "ex-turn"; name(); tape.appendChild(turn);
    turn.addEventListener("click", function () {
      if (busy) return;
      var back = tape.classList.contains("side-b"), way = back ? -1 : 1;
      function swap() { tape.classList.toggle("side-b", !back); name(); }
      if (calm || !flip.animate) { swap(); return; }
      busy = true;
      flip.animate([at(0, 0), at(90 * way, -5)], { duration: 330, easing: "cubic-bezier(.5,0,.9,.6)" }).onfinish = function () {
        swap();
        flip.animate([at(-90 * way, -5), at(9 * way, 0), at(0, 0)], { duration: 620, easing: "cubic-bezier(.15,.6,.3,1)" }).onfinish = function () { busy = false; };
      };
    });
  })();

  // Off screen the reels rest.
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (es) {
      shown = es[es.length - 1].isIntersecting;
      hero.classList.toggle("ex-rest", !shown);
    }).observe(hero);
  }
})();
