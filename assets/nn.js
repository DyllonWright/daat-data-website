/* NON-NOMINALISM — the etymology dig.
   ──────────────────────────────────────────────────────────────────────────
   Reads data/nn.json and draws one shaft per word: the surface form on top,
   each older stratum buried beneath it until a visitor digs it up. Every
   string reaches the page through textContent, never innerHTML, because the
   data carries Greek, Latin and reconstructed forms that must arrive exactly
   as typed. No dependencies; the page works with the keyboard alone. */
(function () {
  "use strict";

  var ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  // A spade, drawn inline: a fixed constant, never data.
  var SPADE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2v11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8.5 2h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7 13h10v4.5a5 5 0 0 1-10 0z" fill="currentColor"/></svg>';
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var $ = function (id) { return document.getElementById(id); };
  var words = [];
  var dug = {};          // word id -> number of strata showing (1 = surface only)
  var current = 0;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function depthOf(w) { return dug[w.id] || 1; }

  /* What each depth cuts through: slate under the surface, red clay midway,
     gold-bearing rock at the root. d runs 0 (surface) to 1 (root). The drill
     cores in the rack (assets/props/non-nominalism-cores.webp) follow the
     same thresholds, one band per stratum, in the order CORES names. */
  var CORES = ["nominal", "denomination", "god", "spirit", "religion", "heresy", "symbol", "truth", "real"];
  function rock(lang) {
    if (lang === "Modern English") return "nn-paper";
    if (lang === "Latin" || lang === "Ancient Greek") return "nn-marble";
    return /^(Old English|Proto-|Origin)/.test(lang) ? "nn-clay" : "nn-vellum";
  }

  /* ─── one stratum ────────────────────────────────────────────────────── */
  function stratum(layer, i, total, open, fresh, next) {
    var li = el("li", "nn-layer");
    var depth = total > 1 ? i / (total - 1) : 0;
    li.style.setProperty("--d", depth.toFixed(3));
    li.classList.add(rock(layer.lang));
    li.style.setProperty("--sy", (i * 37 + current * 23) % 100 + "%");
    li.style.setProperty("--wx", 40 + (i * 13 + current * 17) % 31 + "%");
    li.style.zIndex = String(total - i);
    if (layer.star) li.classList.add("nn-recon");
    if (i === 0) li.classList.add("nn-surface");
    if (i === total - 1) li.classList.add("nn-root");

    if (!open) {
      li.classList.add("nn-buried");
      li.setAttribute("aria-label", "Stratum " + (i + 1) + ", still buried");
      // The whole buried band takes the spade; only the next one carries a
      // button, so the keyboard meets one dig target, not a dozen.
      li.addEventListener("click", function () { digTo(i + 1); });
      if (next) {
        li.classList.add("nn-next");
        var b = el("button", "nn-spade");
        b.type = "button";
        b.setAttribute("aria-label", "Dig to stratum " + (i + 1));
        b.innerHTML = SPADE;
        li.appendChild(b);
      }
      li.appendChild(el("span", "nn-buried-mark", i === total - 1 ? "the root" : "unexcavated"));
      return li;
    }
    if (fresh && !calm) {
      li.classList.add("nn-fresh");
      for (var k = 0; k < 7; k++) {            // the brush passes left to right; each clod goes its own way
        var clod = el("span", "nn-dirt");
        clod.setAttribute("aria-hidden", "true");
        clod.style.setProperty("--k", k);
        clod.addEventListener("animationend", function () { this.remove(); });
        li.appendChild(clod);
      }
    }

    var head = el("p", "nn-meta");
    head.appendChild(el("span", "nn-lang", layer.lang));
    head.appendChild(el("span", "nn-era", layer.era));
    li.appendChild(head);

    if (layer.forks) {
      li.appendChild(el("p", "nn-sense", layer.sense));
      var fk = el("ul", "nn-forks");
      layer.forks.forEach(function (f) {
        var c = el("li", "nn-fork");
        c.appendChild(el("span", "nn-form nn-form-sm", f.form));
        c.appendChild(el("span", "nn-fsense", f.sense));
        c.appendChild(el("span", "nn-by", f.by));
        fk.appendChild(c);
      });
      li.appendChild(fk);
    } else {
      var form = el("p", "nn-formline");
      form.appendChild(el("span", "nn-form", layer.form));
      if (layer.translit) form.appendChild(el("span", "nn-translit", layer.translit));
      li.appendChild(form);
      li.appendChild(el("p", "nn-sense", layer.sense));
    }
    if (layer.note) li.appendChild(el("p", "nn-note", layer.note));
    return li;
  }

  /* ─── the whole plate ────────────────────────────────────────────────── */
  function draw(fresh) {
    var w = words[current];
    var layers = w.layers;
    var n = layers.length;
    var d = Math.min(depthOf(w), n);

    $("nn-platenum").textContent = "Plate " + (ROMAN[current] || current + 1);
    $("nn-platename").textContent = w.surface;

    var shaft = $("nn-shaft");
    while (shaft.firstChild) shaft.removeChild(shaft.firstChild);
    layers.forEach(function (layer, i) {
      shaft.appendChild(stratum(layer, i, n, i < d, fresh && i === d - 1, i === d));
    });

    paintCores();
    $("nn-gauge-fill").style.setProperty("--deep", n > 1 ? (d - 1) / (n - 1) : 1);
    $("nn-count").textContent = d >= n ? "At the root · " + n + " strata" : "Stratum " + d + " of " + n;
    $("nn-dig").disabled = d >= n;
    $("nn-all").disabled = d >= n;
    $("nn-fill").disabled = d <= 1;

    var kin = $("nn-kin");
    var kl = $("nn-kinlist");
    while (kl.firstChild) kl.removeChild(kl.firstChild);
    if (d >= n && w.kin && w.kin.length) {
      w.kin.forEach(function (k) { kl.appendChild(el("li", null, k)); });
      $("nn-kinnote").textContent = w.kinNote || "";
      $("nn-kinnote").hidden = !w.kinNote;
      kin.hidden = false;
    } else {
      kin.hidden = true;
    }

    var src = $("nn-srclist");
    while (src.firstChild) src.removeChild(src.firstChild);
    (w.sources || []).forEach(function (s, i) {
      if (i) src.appendChild(document.createTextNode(" · "));
      var a = el("a", null, s.label);
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener";
      src.appendChild(a);
    });

    if (fresh) {
      var shown = shaft.children[d - 1];
      if (shown && shown.getBoundingClientRect) {
        var r = shown.getBoundingClientRect();
        if (r.bottom > window.innerHeight || r.top < 0) {
          shown.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
        }
      }
    }
  }

  function paintCores() {
    var cores = $("nn-words").children;
    for (var c = 0; c < cores.length; c++) {
      var deep = depthOf(words[c]), all = words[c].layers.length;
      // the cap above the top band and the brass foot below the last one keep their share of the picture
      cores[c].firstChild.style.setProperty("--dug", deep >= all ? 1 : ((8 + deep * 29) / (34 + all * 29)).toFixed(3));
    }
  }

  function announce(w, i) {
    var L = w.layers[i];
    var form = L.forks ? "a forked origin" : L.form;
    $("nn-live").textContent = L.lang + ", " + form + ": " + L.sense;
  }

  function dig(all) {
    var w = words[current];
    digTo(all ? w.layers.length : depthOf(w) + 1);
  }

  function digTo(target) {
    var w = words[current];
    var n = w.layers.length;
    var d = depthOf(w);
    if (d >= n || target <= d) return;
    dug[w.id] = Math.min(target, n);
    var spadeHadFocus = document.activeElement && document.activeElement.className === "nn-spade";
    draw(true);
    announce(w, dug[w.id] - 1);
    // A button that just went dead would drop keyboard focus to <body>.
    if (document.activeElement && document.activeElement.disabled) $("nn-fill").focus();
    if (spadeHadFocus || document.activeElement === document.body) {
      var s = document.querySelector(".nn-spade");
      (s || $("nn-fill")).focus({ preventScroll: true });
    }
    $("nn-stage").classList.add("nn-started");
  }

  function backfill() {
    var w = words[current];
    dug[w.id] = 1;
    draw(false);
    $("nn-dig").focus();
    $("nn-live").textContent = "Backfilled to the surface: " + w.surface;
  }

  /* ─── the word tabs ──────────────────────────────────────────────────── */
  function select(i, focus) {
    current = (i + words.length) % words.length;
    var tabs = $("nn-words").children;
    for (var t = 0; t < tabs.length; t++) {
      var on = t === current;
      tabs[t].setAttribute("aria-selected", on ? "true" : "false");
      tabs[t].tabIndex = on ? 0 : -1;
    }
    if (focus) tabs[current].focus();
    var rack = $("nn-words");
    if (rack.scrollWidth > rack.clientWidth) {
      var tb = tabs[current];
      rack.scrollTo({ left: tb.offsetLeft - (rack.clientWidth - tb.offsetWidth) / 2, behavior: calm ? "auto" : "smooth" });
    }
    $("nn-plate").setAttribute("aria-labelledby", tabs[current].id);
    draw(false);
    try { history.replaceState(null, "", "#dig-" + words[current].id); } catch (e) { /* file:// */ }
  }

  function build() {
    var row = $("nn-words");
    words.forEach(function (w, i) {
      var b = el("button", "nn-core");
      b.type = "button";
      b.id = "nn-tab-" + w.id;
      b.setAttribute("role", "tab");
      b.setAttribute("aria-controls", "nn-plate");
      b.style.setProperty("--n", w.layers.length);
      var tube = el("span", "nn-core-tube");
      tube.setAttribute("aria-hidden", "true");
      var at = CORES.indexOf(w.id);
      tube.style.setProperty("--i", at < 0 ? i % CORES.length : at);
      tube.style.setProperty("--lean", [-2.4, 1.6, -1.1, 2.7, -1.9, 1.2, -2.8, 2.1, -1.4][i % 9] + "deg");
      tube.appendChild(el("span", "nn-core-rock"));
      tube.appendChild(el("span", "nn-core-rock nn-core-lit"));
      b.appendChild(tube);
      b.appendChild(el("span", "nn-core-word", w.surface));
      b.addEventListener("click", function () { select(i, false); });
      row.appendChild(b);
    });
    row.addEventListener("keydown", function (e) {
      var k = e.key;
      if (k === "ArrowRight" || k === "ArrowDown") { e.preventDefault(); select(current + 1, true); }
      else if (k === "ArrowLeft" || k === "ArrowUp") { e.preventDefault(); select(current - 1, true); }
      else if (k === "Home") { e.preventDefault(); select(0, true); }
      else if (k === "End") { e.preventDefault(); select(words.length - 1, true); }
    });
    $("nn-dig").addEventListener("click", function () { dig(false); });
    $("nn-all").addEventListener("click", function () { dig(true); });
    $("nn-fill").addEventListener("click", backfill);

    var start = 0;
    var m = /^#dig-([a-z]+)$/.exec(location.hash || "");
    if (m) words.forEach(function (w, i) { if (w.id === m[1]) start = i; });
    $("nn-waiting").hidden = true;
    $("nn-stage").hidden = false;
    select(start, false);
  }

  /* ─── the climb ──────────────────────────────────────────────────────── */
  var TIERS = [
    " ",
    "The Monad. Climbers who set out from rival camps stand on the same step.",
    "God, Allah, Brahman, Tao, Ein Sof: five words, five hats, one line of joined hands.",
    "Traditions. The arguing goes on, but some neighbours have started to stand together.",
    "Denominations. Each camp guards its banner and fights the next camp over a word."
  ];
  (function climb() {
    var fig = $("nn-pyr");
    if (!fig) return;
    var cap = $("nn-pyr-cap");
    var tiers = fig.querySelectorAll(".nn-tier");

    /* Off screen the drawn crowd rests. */
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (es) {
        fig.classList.toggle("nn-asleep", !es[es.length - 1].isIntersecting);
      }).observe(fig);
    }
    function pick(g) {
      var on = g.getAttribute("aria-pressed") !== "true";
      for (var i = 0; i < tiers.length; i++) tiers[i].setAttribute("aria-pressed", "false");
      g.setAttribute("aria-pressed", on ? "true" : "false");
      fig.classList.toggle("nn-picked", on);
      fig.classList.add("nn-touched");
      cap.textContent = on ? TIERS[+g.getAttribute("data-tier")] : "";
      cap.classList.toggle("nn-nameless", on && g.getAttribute("data-tier") === "0");
      if (on) climbStep(+g.getAttribute("data-tier"));
    }
    for (var i = 0; i < tiers.length; i++) {
      tiers[i].addEventListener("click", function () { pick(this); });
      tiers[i].addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(this); }
      });
    }

    /* Hidden things. Each answers a patient hand: hold still on the spot
       and it surfaces. The keyboard reaches each one as a tab stop. */
    var EGGS = {
      daat: "Da’at: the sphere the Tree leaves empty. A zero, a small death, the gate to what has no name.",
      saturn: "Saturn keeps the boundary. Time and limit govern the hundred names and every name below them.",
      eye: "Ten thousand, a hundred, five, one, none."
    };
    var ORDER = ["saturn", "daat", "eye"];
    var GLYPH = { saturn: "\u2644", daat: "\u25CB", eye: "\u25EC" };
    var HINT = {
      saturn: "A small ringed light keeps time in the sky beside the pyramid.",
      daat: "Between one name and none, an emptiness waits for a still hand.",
      eye: "Start among the many and keep climbing until no name remains."
    };
    // The last secret: the line that claims none remain answers back.
    var DENIALS = [
      "The pyramid keeps no more secrets.",
      "Did you seriously think there were no more secrets? 😮‍💨",
      "Anyone who says no more secrets exist is hiding something",
      "Anyone who says no more secrets exist is hiding something.",
      "Anyone who says no more secrets exist is hiding something..",
      "Anyone who says no more secrets exist is hiding something...",
      "With persistence like that no secrets can remain hidden long. Congratulations on completing your (first?) lesson. 🥳🎉"
    ];
    var denial = 0;
    function pressOn() {
      if (denial >= DENIALS.length - 1) return;
      denial++;
      var h = $("nn-hunt-hint");
      h.textContent = DENIALS[denial];
      if (denial === DENIALS.length - 1) {
        h.classList.add("nn-lesson");
        h.removeAttribute("role");
        h.removeAttribute("tabindex");
      }
    }
    $("nn-hunt-hint").addEventListener("click", function () { if (this.classList.contains("nn-denial")) pressOn(); });
    $("nn-hunt-hint").addEventListener("keydown", function (e) {
      if ((e.key === "Enter" || e.key === " ") && this.classList.contains("nn-denial")) { e.preventDefault(); pressOn(); }
    });
    var have = {};
    function tally() {
      var hunt = $("nn-hunt"), n = 0, next = null;
      ORDER.forEach(function (k) {
        var s = hunt.querySelector('[data-slot="' + k + '"]');
        if (have[k]) { n++; s.textContent = GLYPH[k]; s.className = "nn-got"; }
        else if (!next) next = k;
      });
      $("nn-hunt-count").textContent = "Hidden things found: " + n + " of 3";
      var hint = $("nn-hunt-hint");
      if (next) {
        hint.textContent = HINT[next];
      } else if (!hint.classList.contains("nn-denial")) {
        hint.textContent = DENIALS[0];
        hint.classList.add("nn-denial");
        hint.setAttribute("role", "button");
        hint.setAttribute("tabindex", "0");
        hint.setAttribute("aria-live", "polite");
      }
      hunt.hidden = false;
    }
    tally();

    function found(name) {
      if (!have[name]) {
        have[name] = true;
        tally();
      }
      fig.classList.add("nn-" + name + "-found");
      for (var t = 0; t < tiers.length; t++) tiers[t].setAttribute("aria-pressed", "false");
      fig.classList.remove("nn-picked");
      cap.classList.remove("nn-nameless");
      cap.textContent = EGGS[name];
    }
    var eggs = fig.querySelectorAll(".nn-egg");
    for (var k = 0; k < eggs.length; k++) (function (egg) {
      var name = egg.getAttribute("data-egg");
      var wait = +egg.getAttribute("data-hold") || 1000;
      var timer = 0;
      function start() {
        clearTimeout(timer);
        egg.classList.add("nn-holding");
        timer = setTimeout(function () { egg.classList.remove("nn-holding"); found(name); }, wait);
      }
      function stop() { clearTimeout(timer); egg.classList.remove("nn-holding"); }
      egg.addEventListener("pointerenter", start);
      egg.addEventListener("pointerdown", start);
      if (name === "saturn") egg.addEventListener("click", function () { stop(); found(name); });
      egg.addEventListener("pointerleave", stop);
      egg.addEventListener("pointercancel", stop);
      egg.addEventListener("contextmenu", function (e) { e.preventDefault(); });
      // iOS reads a resting finger as the start of a text selection, shows
      // its loupe and cancels the pointer; refusing the touch keeps the hold.
      egg.addEventListener("touchstart", function (e) { e.preventDefault(); }, { passive: false });
      egg.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); found(name); }
      });
    })(eggs[k]);

    // The eye opens for whoever climbs the whole pyramid, base to capstone.
    var climbed = 0, climbTimer = 0;
    function climbStep(tier) {
      clearTimeout(climbTimer);
      climbed = tier === 4 - climbed ? climbed + 1 : (tier === 4 ? 1 : 0);
      if (climbed === 5) { climbed = 0; found("eye"); return; }
      climbTimer = setTimeout(function () { climbed = 0; }, 12000);
    }
  })();

  fetch("data/nn.json")
    .then(function (r) {
      if (!r.ok || (r.headers.get("content-type") || "").indexOf("json") < 0) throw new Error("no strata");
      return r.json();
    })
    .then(function (data) {
      words = (data && data.words) || [];
      if (words.length) build();
    })
    .catch(function () { /* the waiting note stays up */ });
})();
