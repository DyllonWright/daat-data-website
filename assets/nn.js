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

  /* ─── one stratum ────────────────────────────────────────────────────── */
  function stratum(layer, i, total, open, fresh, next) {
    var li = el("li", "nn-layer");
    li.style.setProperty("--d", total > 1 ? (i / (total - 1)).toFixed(3) : "0");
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
    if (fresh && !calm) li.classList.add("nn-fresh");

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

    $("nn-gauge-fill").style.height = (n > 1 ? ((d - 1) / (n - 1)) * 100 : 100) + "%";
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
    $("nn-plate").setAttribute("aria-labelledby", tabs[current].id);
    draw(false);
    try { history.replaceState(null, "", "#dig-" + words[current].id); } catch (e) { /* file:// */ }
  }

  function build() {
    var row = $("nn-words");
    words.forEach(function (w, i) {
      var b = el("button", "nn-word");
      b.type = "button";
      b.id = "nn-tab-" + w.id;
      b.setAttribute("role", "tab");
      b.setAttribute("aria-controls", "nn-plate");
      b.appendChild(el("span", "nn-word-n", ROMAN[i] || String(i + 1)));
      b.appendChild(el("span", "nn-word-w", w.surface));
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
    "God, Allah, Brahman, Tao, Ein Sof: five words, one gesture. Every hand points up.",
    "Traditions. The arguing goes on, but some neighbours have started to stand together.",
    "Denominations. Each camp guards its banner and fights the next camp over a word."
  ];
  (function climb() {
    var fig = $("nn-pyr");
    if (!fig) return;
    var cap = $("nn-pyr-cap");
    var tiers = fig.querySelectorAll(".nn-tier");
    function pick(g) {
      var on = g.getAttribute("aria-pressed") !== "true";
      for (var i = 0; i < tiers.length; i++) tiers[i].setAttribute("aria-pressed", "false");
      g.setAttribute("aria-pressed", on ? "true" : "false");
      fig.classList.toggle("nn-picked", on);
      fig.classList.add("nn-touched");
      cap.textContent = on ? TIERS[+g.getAttribute("data-tier")] : "";
      cap.classList.toggle("nn-nameless", on && g.getAttribute("data-tier") === "0");
    }
    for (var i = 0; i < tiers.length; i++) {
      tiers[i].addEventListener("click", function () { pick(this); });
      tiers[i].addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(this); }
      });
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
