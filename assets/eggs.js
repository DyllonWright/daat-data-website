/* Small hidden things, one or two per page.
   ──────────────────────────────────────────────────────────────────────────
   Each block below looks for its own hook in the page's existing markup and
   quits quietly when it finds none, so one file serves every page that loads
   it and a page that changes shape loses an egg rather than throwing. Nothing
   announces itself: a cursor, a wobble or a pressable glyph does the telling.
   Every added drawing carries aria-hidden. Eleven Days turns its Saturn
   into a real button (as Exodus does its earcups, in exodus-egg.js); the
   other eggs answer the pointer only, as ornaments. eggs.css holds the
   motion, and the calm case gets a swap or a fade. No network, no storage. */
(function () {
  "use strict";

  var SVG = "http://www.w3.org/2000/svg";
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function svg(tag, attrs, parent) {
    var n = document.createElementNS(SVG, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function useOf(id) {
    return document.querySelector('svg use[href$="#' + id + '"]');
  }
  function later(ms, fn) { return setTimeout(fn, calm ? Math.min(ms, 50) : ms); }

  /* ── Poetry ──────────────────────────────────────────────────────────────
     "The (Not So) Great Works end here. The Great Work starts now." Press the
     parenthesis in the title and it falls out; press the cover's hole and the
     year-dots wind into it. Either one does both, then the page puts itself
     back. The cover hides below 760px, so the title carries the phone. */
  (function poetry() {
    var h1 = document.querySelector(".pp-hero h1");
    if (!h1) return;
    var tn = h1.firstChild;
    if (!tn || tn.nodeType !== 3 || tn.nodeValue.indexOf("(Not So)") !== 0) return;
    var notso = document.createElement("span");
    notso.className = "egg-notso";
    notso.textContent = "(Not So)\u00a0";
    tn.nodeValue = tn.nodeValue.slice(8).replace(/^ /, "");
    h1.insertBefore(notso, tn);

    var cover = document.querySelector(".pp-cover");
    var title = cover && cover.querySelector(".pp-cover-title");
    var dots = cover && cover.querySelector("#pp-cover-dots");
    if (dots) {
      var wrap = svg("g", { "class": "egg-swallow" });
      dots.parentNode.insertBefore(wrap, dots);
      wrap.appendChild(dots);
      var rim = cover.querySelector('circle[r="19"]');
      if (rim) rim.classList.add("egg-rim");
      var hit = svg("circle", { cx: 150, cy: 200, r: 30, fill: "transparent", "class": "egg-hit" }, cover);
      hit.addEventListener("click", greatWork);
    }

    var busy = false;
    function swapTitle(text) {
      if (!title) return;
      title.classList.add("egg-fade");
      later(600, function () { title.textContent = text; title.classList.remove("egg-fade"); });
    }
    function greatWork() {
      if (busy) return;
      busy = true;
      notso.classList.add("egg-gone");
      if (cover) cover.classList.add("egg-gw");
      later(900, function () { swapTitle("The Great Work"); });
      setTimeout(function () {
        notso.classList.remove("egg-gone");
        if (cover) cover.classList.remove("egg-gw");
        swapTitle("(Not So) Great Works");
        later(1800, function () { busy = false; });
      }, 7000);
    }
    notso.addEventListener("click", greatWork);
  })();


  /* ── Horrible Ideas ──────────────────────────────────────────────────────
     "When in doubt blame Saturn." Press the horned one and the horns become a
     halo, and it whistles until the heat passes. */
  (function horrible() {
    var use = useOf("sat-devil-lg");
    var face = use && use.closest("h1 svg");
    if (!face) return;
    var href = use.getAttribute("href");
    var label = face.getAttribute("aria-label");
    face.setAttribute("viewBox", "0 0 64 64");
    face.classList.add("egg-blame");
    var notes = svg("g", { "aria-hidden": "true" }, face);
    svg("text", { x: 49, y: 20, "class": "egg-whistle" }, notes).textContent = "♪";
    svg("text", { x: 53, y: 15, "class": "egg-whistle" }, notes).textContent = "♫";
    var timer = 0;
    face.addEventListener("click", function () {
      clearTimeout(timer);
      use.setAttribute("href", href.replace("#sat-devil", "#sat-halo"));
      face.setAttribute("aria-label", "A small ringed planet wearing a halo");
      face.classList.add("egg-innocent");
      timer = setTimeout(function () {
        use.setAttribute("href", href);
        face.setAttribute("aria-label", label);
        face.classList.remove("egg-innocent");
      }, 3600);
    });
  })();

  /* ── Academia ────────────────────────────────────────────────────────────
     Einstein lets the grown-ups stay children. The pull-quote takes a crayon:
     each press scribbles the next doodle into its corner and turns up the
     next quote on curiosity, play and maps. Every line carries a checked
     source (list below); the 1921 Einstein opens, as the page loads. */
  (function academia() {
    var pull = document.querySelector("section.opening .pull");
    if (!pull || !document.querySelector(".clipboard")) return;
    pull.classList.add("egg-crayon");
    var DOODLES = [
      // Saturn, by a steady hand that has never seen Saturn.
      { paths: ["M60 34 C78 33 82 55 64 62 C46 68 34 52 42 40 C47 33 54 34 60 34",
                "M24 56 C34 42 92 34 98 42 C102 50 48 66 28 62 C22 60 22 58 24 56"] },
      // A rabbit hole, with its rabbit already halfway in.
      { paths: ["M62 52 C62 46 72 46 72 52 C72 60 56 62 54 52 C52 40 78 38 80 52 C82 68 48 72 46 52",
                "M60 30 C56 18 58 10 61 12 C64 14 64 24 63 31",
                "M68 31 C70 19 74 12 76 15 C78 18 74 26 70 32"] },
      // The numbers, checked twice.
      { text: ["2+2=4", "✓✓"] }
    ];
    // Sources: Einstein to Adriana Enriques, Oct 1921 (Dukas & Hoffmann,
    // The Human Side, 1979, p. 83); Nietzsche, Beyond Good and Evil §94
    // (Zimmern tr., 1907); Heraclitus DK B52 (Burnet tr.); Newton as recalled
    // in Brewster, Memoirs (1855); Einstein to Carl Seelig, 11 Mar 1952;
    // Einstein in LIFE, 2 May 1955; Feynman, "What Do You Care What Other
    // People Think?" (1988); Korzybski, Science and Sanity (1933).
    var QUOTES = [
      ["…the pursuit of truth and beauty is a sphere of activity in which we are permitted to remain children all our lives.", "Albert Einstein, 1921"],
      ["The maturity of man—that means, to have reacquired the seriousness that one had as a child at play.", "Friedrich Nietzsche, 1886"],
      ["Time is a child playing draughts; the kingly power is a child’s.", "Heraclitus, fragment 52"],
      ["To myself I seem to have been only like a boy playing on the sea-shore… whilst the great ocean of truth lay all undiscovered before me.", "Isaac Newton, as recalled"],
      ["I have no special talents. I am only passionately curious.", "Albert Einstein, 1952"],
      ["The important thing is not to stop questioning. Curiosity has its own reason for existing.", "Albert Einstein, 1955"],
      ["I learned very early the difference between knowing the name of something and knowing something.", "Richard Feynman, 1988"],
      ["A map is not the territory.", "Alfred Korzybski, 1933"]
    ];
    var qText = pull.querySelector(".pull-q"), qBy = pull.querySelector(".pull-by");
    var qAt = 0;
    function nextQuote() {
      if (!qText || !qBy) return;
      qAt = (qAt + 1) % QUOTES.length;
      qText.textContent = "“" + QUOTES[qAt][0] + "”";
      qBy.textContent = QUOTES[qAt][1];
      pull.classList.remove("egg-quote-in");
      void pull.offsetWidth;            // restart the fade on every press
      pull.classList.add("egg-quote-in");
    }
    var at = 0, current = null;
    pull.addEventListener("click", function () {
      nextQuote();
      if (current) current.remove();
      var d = DOODLES[at];
      at = (at + 1) % DOODLES.length;
      var pad = svg("svg", { "class": "egg-doodle", viewBox: "0 0 120 90", "aria-hidden": "true", focusable: "false" });
      (d.paths || []).forEach(function (p) { svg("path", { d: p, pathLength: 1 }, pad); });
      (d.text || []).forEach(function (t, i) {
        svg("text", { x: 22 + i * 52, y: 46 + i * 22, transform: "rotate(" + (i ? -8 : -4) + " 60 50)" }, pad).textContent = t;
      });
      pull.appendChild(pad);
      current = pad;
    });
  })();

  /* ── Contact ─────────────────────────────────────────────────────────────
     "Not listed here, or not of this world." The saucer on that card beams
     its question mark aboard and sends back an answer. The drawing repeats
     the sprite's c-unknown symbol inline, because CSS cannot reach inside a
     <use> clone to move one part of it. */
  (function contact() {
    var use = useOf("c-unknown");
    var ico = use && use.closest("svg");
    if (!ico) return;
    ico.removeChild(use);
    var beam = svg("path", { "class": "egg-beam", d: "M22 40 L14 58 H50 L42 40 Z", fill: "#e8c887" }, ico);
    var saucer = svg("g", { "class": "egg-saucer" }, ico);
    var hull = svg("g", { fill: "none", stroke: "#c9a24b", "stroke-width": 2, "stroke-linecap": "round" }, saucer);
    svg("ellipse", { cx: 32, cy: 34, rx: 22, ry: 6 }, hull);
    svg("path", { d: "M21 31 A 11 10 0 0 1 43 31" }, hull);
    [23, 32, 41].forEach(function (x, i) {
      svg("circle", { "class": "egg-lamp", cx: x, cy: i === 1 ? 35 : 34, r: 1.4, fill: "#e8c887" }, saucer);
    });
    var glyph = svg("text", { "class": "egg-glyph", x: 32, y: 56, "text-anchor": "middle", "font-family": "Georgia,serif", "font-size": 13, "font-weight": 700, fill: "#e8c887" }, ico);
    glyph.textContent = "?";
    svg("path", { d: "M10 12 l1.5 3 3 1.5 -3 1.5 -1.5 3 -1.5 -3 -3 -1.5 3 -1.5 z", fill: "#e8c887" }, ico);
    svg("circle", { cx: 52, cy: 14, r: 1.2, fill: "#f2ead9" }, ico);
    ico.classList.add("egg-ufo");
    void beam;

    var busy = false;
    ico.addEventListener("click", function () {
      if (busy) return;
      busy = true;
      var next = glyph.textContent === "?" ? "!" : "?";
      ico.classList.add("egg-abduct");
      later(350, function () { ico.classList.add("egg-lift"); });
      later(1400, function () {
        glyph.textContent = next;
        ico.classList.remove("egg-lift");
        ico.classList.add("egg-drop");
      });
      later(2300, function () {
        ico.classList.remove("egg-abduct", "egg-drop");
        busy = false;
      });
    });
  })();

  /* ── Eleven Days ─────────────────────────────────────────────────────────
     The page opens on Robert Anton Wilson, and Illuminatus! taught its
     readers that the fnords hide in plain print, unseen until someone learns
     to see them. The Saturn below the ledger turns into a button; pressed,
     five fnords surface at the ends of five lines, five by the Law of Fives.
     A second press lets them sink. A ledger repaint takes any fnord it held
     along with it, as a fnord would. */
  (function eleven() {
    var host = document.getElementById("eleven-ledger");
    var section = host && host.closest("section");
    var div = section && section.nextElementSibling;
    if (!div || !div.classList.contains("ring-divider")) return;
    var face = div.querySelector(".sat");
    if (!face) return;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "egg-ringbtn";
    btn.setAttribute("aria-pressed", "false");
    btn.setAttribute("aria-label", "A ringed planet, turning");
    div.removeAttribute("aria-hidden");
    face.parentNode.insertBefore(btn, face);
    btn.appendChild(face);

    function lines() {
      var pool = Array.prototype.slice.call(document.querySelectorAll(
        ".eleven-page main p, .eleven-page .wrap p, #eleven-ledger .rv, #eleven-spanout *"));
      return pool.filter(function (n) {
        return !n.closest("header, nav, footer, .masthead, [aria-hidden=true]") &&
               n.children.length < 4 && n.textContent.trim().length > 12 && n.offsetParent;
      });
    }
    function surface() {
      var pool = lines();
      for (var k = 0; k < 5 && pool.length; k++) {
        var n = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
        var f = document.createElement("span");
        f.className = "egg-fnord";
        f.setAttribute("aria-hidden", "true");
        f.textContent = " fnord";
        f.style.animationDelay = (k * 0.35).toFixed(2) + "s";
        n.appendChild(f);
      }
    }
    btn.addEventListener("click", function () {
      var on = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      Array.prototype.forEach.call(document.querySelectorAll(".egg-fnord"), function (f) { f.remove(); });
      if (on) surface();
    });
  })();
})();
