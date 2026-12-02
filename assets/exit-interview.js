/* EXIT INTERVIEW — four small things the paperwork does.
   ──────────────────────────────────────────────────────────────────────────
   0. The folder tabs pull one folder to the front and file the others.
   1. The rubber stamps land when their paper scrolls into view.
   2. The interviewer's pencil answers when a visitor ticks more than one of
      the "check one" boxes.
   3. The few redaction bars that hide filler lift on a tap or a key press.

   NOTHING HERE STORES OR SENDS ANYTHING. The ticks live in the page and
   vanish on reload; no request leaves the browser. Every string reaches the
   page through textContent.

   Without this file every folder's sheet shows in a column and each tab
   jumps to its own; the stamps sit already pressed, the boxes still tick,
   and the bars still lift under a mouse, because CSS handles hover alone. */
(function () {
  "use strict";

  /* 0. the tabs. Links become a tablist; arrow keys move along it. */
  var tabbar = document.querySelector("[data-ei-tabs]");
  if (tabbar) {
    var tabs = tabbar.querySelectorAll(".ei-ftab");
    var panels = [];
    tabbar.setAttribute("role", "tablist");
    tabbar.setAttribute("aria-label", "Files");
    for (var t = 0; t < tabs.length; t++) {
      var id = tabs[t].getAttribute("href").slice(1);
      panels[t] = document.getElementById(id);
      tabs[t].setAttribute("role", "tab");
      tabs[t].setAttribute("aria-controls", id);
      panels[t].setAttribute("role", "tabpanel");
      panels[t].setAttribute("aria-labelledby", tabs[t].id);
    }
    var pick = function (n, focus) {
      for (var k = 0; k < tabs.length; k++) {
        var on = k === n;
        tabs[k].setAttribute("aria-selected", on ? "true" : "false");
        tabs[k].setAttribute("tabindex", on ? "0" : "-1");
        panels[k].hidden = !on;
      }
      if (focus) { tabs[n].focus(); }
    };
    var start = 0;
    for (var h = 0; h < tabs.length; h++) {
      if (location.hash === tabs[h].getAttribute("href")) { start = h; }
    }
    document.documentElement.classList.add("ei-tabbed");
    pick(start, false);
    tabbar.addEventListener("click", function (e) {
      var tab = e.target.closest(".ei-ftab");
      if (!tab) { return; }
      e.preventDefault();
      pick(Array.prototype.indexOf.call(tabs, tab), false);
    });
    tabbar.addEventListener("keydown", function (e) {
      var at = Array.prototype.indexOf.call(tabs, document.activeElement);
      if (at < 0) { return; }
      var to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1
        : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
      if (to === null) { return; }
      e.preventDefault();
      pick((to + tabs.length) % tabs.length, true);
    });
  }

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
