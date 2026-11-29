/* EXIT INTERVIEW — three small things the paperwork does.
   ──────────────────────────────────────────────────────────────────────────
   1. The rubber stamps land when their paper scrolls into view.
   2. The interviewer's pencil answers when a visitor ticks more than one of
      the "check one" boxes.
   3. The few redaction bars that hide filler lift on a tap or a key press.

   NOTHING HERE STORES OR SENDS ANYTHING. The ticks live in the page and
   vanish on reload; no request leaves the browser. Every string reaches the
   page through textContent.

   Without this file the stamps sit already pressed, the boxes still tick,
   and the bars still lift under a mouse, because CSS handles hover alone. */
(function () {
  "use strict";

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  var still = reduce && reduce.matches;

  /* 1. stamps. The hiding rule hangs off html.ei-armed, which only this
     script adds, and only when motion and an observer both exist. The
     observer watches the paper the stamp sits on, not the stamp, because a
     hidden stamp scaled up past its box reports oddly. */
  var stamps = document.querySelectorAll(".ei-stamp");
  if (stamps.length && !still && window.IntersectionObserver) {
    document.documentElement.classList.add("ei-armed");
    var watch = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (!entries[i].isIntersecting) { continue; }
        var held = entries[i].target.eiStamps || [];
        for (var k = 0; k < held.length; k++) {
          held[k].style.animationDelay = (k * 0.22) + "s";
          held[k].classList.add("landed");
        }
        watch.unobserve(entries[i].target);
      }
    }, { rootMargin: "0px 0px -20% 0px", threshold: 0.35 });

    for (var s = 0; s < stamps.length; s++) {
      var host = stamps[s].parentNode;
      if (!host.eiStamps) { host.eiStamps = []; watch.observe(host); }
      host.eiStamps.push(stamps[s]);
    }
  }

  /* 2. the pencil */
  var checks = document.querySelector("[data-ei-checks]");
  var pencil = document.querySelector("[data-ei-pencil]");
  if (checks && pencil) {
    var boxes = checks.querySelectorAll("input[type=checkbox]");
    checks.addEventListener("change", function () {
      var ticked = 0;
      for (var b = 0; b < boxes.length; b++) { if (boxes[b].checked) { ticked++; } }
      var note = "";
      if (ticked === boxes.length) { note = "all of the above?"; }
      else if (ticked > 1) { note = "one, please"; }
      pencil.textContent = note;
    });
  }

  /* 3. the lifting bars. Each starts with a label that says only what it
     looks like; once lifted, the label goes and the word speaks for itself. */
  var lifts = document.querySelectorAll("[data-ei-lift]");
  for (var l = 0; l < lifts.length; l++) {
    lifts[l].setAttribute("aria-label", "Redacted. Press to lift.");
    lifts[l].addEventListener("click", function () {
      var open = this.getAttribute("aria-pressed") === "true";
      this.setAttribute("aria-pressed", open ? "false" : "true");
      if (open) { this.setAttribute("aria-label", "Redacted. Press to lift."); }
      else { this.removeAttribute("aria-label"); }
    });
  }
}());
