/* EXIT INTERVIEW — what the paperwork does.
   ──────────────────────────────────────────────────────────────────────────
   1. The folder tabs pull one folder to the front and file the others.
   2. The rubber stamps and the seal land when their paper scrolls in.
   3. Typed values get struck letter by letter, each a little uneven.
   4. Some redaction bars rub off under a finger or a mouse; Enter or Space
      wipes one clean for a keyboard.
   5. The empty reason box takes the cover's answer in ballpoint, and the
      interviewer's pencil answers back.
   6. The pencil also speaks when a visitor ticks more than one box.
   7. The desk lamp leans after the pointer, and dust drifts through it.

   NOTHING HERE STORES OR SENDS ANYTHING. State lives in the page and
   vanishes on reload; no request leaves the browser. Every string reaches
   the page through textContent.

   Without this file every folder's sheet shows in a column, each tab jumps
   to its own, the stamps sit already pressed, and the scratch bars stay
   plain marker. */
(function () {
  "use strict";

  var root = document.documentElement;

  /* the desk runs the width of the page, scrollbar left out */
  var measure = function () { root.style.setProperty("--ei-vw", root.clientWidth + "px"); };
  measure();
  window.addEventListener("resize", measure);
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  var still = reduce && reduce.matches;
  var pencil = document.querySelector("[data-ei-pencil]");

  /* a small seeded generator, so the same page looks the same each visit */
  var seed = 7;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }

  /* 1. tabs. Links become a tablist; arrow keys move along it. */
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
    var shown = null;
    var pick = function (n, focus) {
      for (var k = 0; k < tabs.length; k++) {
        var on = k === n;
        tabs[k].setAttribute("aria-selected", on ? "true" : "false");
        tabs[k].setAttribute("tabindex", on ? "0" : "-1");
        panels[k].classList.remove("ei-in", "ei-out");
        if (shown !== null && shown !== n) {
          if (on) { panels[k].classList.add("ei-in"); }
          if (k === shown) { panels[k].classList.add("ei-out"); }
        }
        panels[k].hidden = !on;
      }
      shown = n;
      if (focus) { tabs[n].focus(); }
      sizeScratches();
    };
    var start = 0;
    for (var h = 0; h < tabs.length; h++) {
      if (location.hash === tabs[h].getAttribute("href")) { start = h; }
    }
    root.classList.add("ei-tabbed");
    /* a finished swing drops its class, so the sheet rests without a transform */
    document.querySelector(".ei-jacket").addEventListener("animationend", function (e) {
      if (e.target.classList.contains("ei-panel")) { e.target.classList.remove("ei-in", "ei-out"); }
    });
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

  /* 2. stamps. The hiding rule hangs off html.ei-armed, which only this
     script adds, and only when motion and an observer both exist. The
     observer watches the paper the stamp sits on, not the stamp, and fires
     as soon as any of it passes the lower fifth of the screen: a folder runs
     taller than a phone, so a share-of-the-paper threshold may never trip. */
  var stamps = document.querySelectorAll(".ei-stamp, .ei-seal");
  var land = function (stamp, delay) {
    stamp.classList.remove("landed");
    void stamp.offsetWidth;
    stamp.style.animationDelay = delay + "s";
    stamp.classList.add("landed");
  };
  if (stamps.length && !still && window.IntersectionObserver) {
    root.classList.add("ei-armed");
    var watch = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (!entries[i].isIntersecting) { continue; }
        var held = entries[i].target.eiStamps || [];
        for (var k = 0; k < held.length; k++) { land(held[k], k * 0.22); }
        watch.unobserve(entries[i].target);
      }
    }, { rootMargin: "0px 0px -20% 0px", threshold: 0 });

    for (var s = 0; s < stamps.length; s++) {
      var host = stamps[s].parentNode;
      if (!host.eiStamps) { host.eiStamps = []; watch.observe(host); }
      host.eiStamps.push(stamps[s]);
    }
  }

  /* 3. typed letters. Each character becomes its own span with a faint
     opacity and baseline wobble, the way type bars strike unevenly. */
  var typed = document.querySelectorAll("[data-ei-typed], .ei-typed");
  for (var y = 0; y < typed.length; y++) {
    var nodes = [];
    var walk = document.createTreeWalker(typed[y], NodeFilter.SHOW_TEXT, null);
    while (walk.nextNode()) {
      if (!walk.currentNode.parentNode.closest(".ei-scratch, .ei-sr")) { nodes.push(walk.currentNode); }
    }
    for (var n = 0; n < nodes.length; n++) {
      var text = nodes[n].nodeValue;
      if (!text.trim()) { continue; }
      /* letters gather into a no-wrap word, so a line breaks only between
         words, never inside one */
      var frag = document.createDocumentFragment();
      var word = null;
      for (var c = 0; c < text.length; c++) {
        var ch = text.charAt(c);
        if (ch === " ") { frag.appendChild(document.createTextNode(" ")); word = null; continue; }
        if (!word) {
          word = document.createElement("span");
          word.className = "ei-w";
          frag.appendChild(word);
        }
        var k = document.createElement("span");
        k.className = "ei-k";
        k.textContent = ch;
        k.style.setProperty("--o", (0.7 + rand() * 0.3).toFixed(2));
        k.style.setProperty("--y", ((rand() - 0.5) * 0.07).toFixed(3) + "em");
        word.appendChild(k);
      }
      nodes[n].parentNode.replaceChild(frag, nodes[n]);
    }
  }

  /* 4. scratch-off bars. A canvas of marker over the typed hint; pointer
     strokes erase it, and past about half gone the rest wipes away. */
  var scratches = document.querySelectorAll("[data-ei-scratch]");
  var paint = function (el) {
    var cv = el.eiCanvas;
    var w = cv.clientWidth;
    var hgt = cv.clientHeight;
    if (!w || !hgt || el.classList.contains("revealed")) { return; }
    if (cv.eiW === w && cv.eiH === hgt) { return; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(hgt * dpr);
    cv.eiW = w;
    cv.eiH = hgt;
    var g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#141316";
    g.fillRect(0, 0, w, hgt);
    /* marker streaks: the felt tip drags lighter and darker */
    for (var i = 0; i < 9; i++) {
      g.fillStyle = "rgba(60,58,64," + (0.08 + rand() * 0.12).toFixed(2) + ")";
      g.fillRect(0, rand() * hgt, w, 0.6 + rand() * 1.4);
    }
    g.globalCompositeOperation = "destination-out";
    /* one bar arrives already rubbed at its end, so the trick shows itself */
    if (el.hasAttribute("data-ei-worn")) {
      g.lineCap = "round";
      g.lineWidth = hgt * 0.7;
      g.beginPath();
      g.moveTo(w * 0.86, hgt * 0.55);
      g.quadraticCurveTo(w * 0.93, hgt * 0.3, w * 1.02, hgt * 0.5);
      g.stroke();
      g.globalAlpha = 0.45;
      g.beginPath();
      g.arc(w * 0.8, hgt * 0.5, hgt * 0.3, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
    cv.eiCtx = g;
  };
  function sizeScratches() {
    if (!scratches) { return; }
    for (var i = 0; i < scratches.length; i++) {
      if (scratches[i].eiCanvas) { paint(scratches[i]); }
    }
  }
  var reveal = function (el) {
    if (el.classList.contains("revealed")) { return; }
    el.classList.add("revealed");
    el.removeAttribute("aria-label");
    el.removeAttribute("role");
    el.removeAttribute("tabindex");
    var hidden = el.querySelector(".ei-scratch-text");
    if (hidden) { hidden.removeAttribute("aria-hidden"); }
  };
  var cleared = function (el) {
    var cv = el.eiCanvas;
    var data = cv.eiCtx.getImageData(0, 0, cv.width, cv.height).data;
    var gone = 0;
    var seen = 0;
    for (var p = 3; p < data.length; p += 64) { seen++; if (data[p] < 40) { gone++; } }
    return gone / seen;
  };
  if (scratches.length && window.HTMLCanvasElement) {
    root.classList.add("ei-scratchable");
    for (var a = 0; a < scratches.length; a++) {
      var el = scratches[a];
      var word = el.textContent;
      el.textContent = "";
      var span = document.createElement("span");
      span.className = "ei-scratch-text";
      span.setAttribute("aria-hidden", "true");
      span.textContent = word;
      el.appendChild(span);
      var cv = document.createElement("canvas");
      cv.setAttribute("aria-hidden", "true");
      el.appendChild(cv);
      el.eiCanvas = cv;
      el.setAttribute("role", "button");
      el.setAttribute("tabindex", "0");
      el.setAttribute("aria-label", "Redacted. Press to scratch off.");

      (function (el, cv) {
        var down = false;
        var last = null;
        var scrape = function (e) {
          var r = cv.getBoundingClientRect();
          var x = e.clientX - r.left;
          var y = e.clientY - r.top;
          var g = cv.eiCtx;
          if (!g) { return; }
          g.lineCap = "round";
          g.lineWidth = Math.max(9, r.height * 0.75);
          g.beginPath();
          g.moveTo(last ? last.x : x, last ? last.y : y);
          g.lineTo(x, y);
          g.stroke();
          last = { x: x, y: y };
        };
        cv.addEventListener("pointerdown", function (e) {
          down = true;
          last = null;
          try { cv.setPointerCapture(e.pointerId); } catch (err) { /* a pointer the browser no longer tracks */ }
          scrape(e);
        });
        cv.addEventListener("pointermove", function (e) {
          if (!down && e.pointerType !== "mouse") { return; }
          if (!down && !(e.buttons & 1)) {
            /* a mouse rubs on hover too, lightly, so the trick discovers itself */
            if (cv.eiCtx) {
              var r = cv.getBoundingClientRect();
              cv.eiCtx.globalAlpha = 0.18;
              cv.eiCtx.beginPath();
              cv.eiCtx.arc(e.clientX - r.left, e.clientY - r.top, 4, 0, Math.PI * 2);
              cv.eiCtx.fill();
              cv.eiCtx.globalAlpha = 1;
            }
            return;
          }
          scrape(e);
        });
        var up = function () {
          if (!down) { return; }
          down = false;
          last = null;
          if (cleared(el) > 0.5) { reveal(el); }
        };
        cv.addEventListener("pointerup", up);
        cv.addEventListener("pointercancel", up);
        /* a scratch inside a checkbox label must not tick the box */
        cv.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); });
        el.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); reveal(el); }
        });
      })(el, cv);
    }
    sizeScratches();
    window.addEventListener("resize", sizeScratches);
    if (document.fonts && document.fonts.ready) { document.fonts.ready.then(sizeScratches); }
  }

  /* the front folder gets chosen only now, once the scratch canvases exist
     to be sized */
  if (tabbar) { pick(start, false); }

  /* The stamp on the desk picks itself up, strikes the target and goes back.
     hit runs at the moment it lands. On a narrow screen no stamp shows, so
     the ink simply lands. */
  var tool = document.querySelector(".ei-tool");
  var busy = false;
  var strike = function (b, hit) {
    if (still || !tool || !tool.animate || !tool.offsetWidth) { hit(); return; }
    var a = tool.getBoundingClientRect();
    /* the rubber sits at about 42% across and 66% down the picture */
    var dx = b.left + b.width / 2 - (a.left + a.width * 0.42);
    var dy = b.top + b.height / 2 - (a.top + a.height * 0.62);
    var at = function (x, y, s, r) { return "translate(" + x + "px," + y + "px) scale(" + s + ") rotate(" + r + "deg)"; };
    tool.animate([
      { transform: at(0, 0, 1, 0), easing: "cubic-bezier(.4,0,.2,1)" },
      { transform: at(dx * 0.5, dy * 0.5 - 90, 1.2, -9), offset: 0.26, easing: "cubic-bezier(.4,0,.6,1)" },
      { transform: at(dx, dy - 70, 1.22, -12), offset: 0.42, easing: "cubic-bezier(.8,0,1,.7)" },
      { transform: at(dx, dy, 1, -12), offset: 0.5, easing: "linear" },
      { transform: at(dx, dy, 1, -12), offset: 0.58, easing: "cubic-bezier(.3,0,.4,1)" },
      { transform: at(dx, dy - 80, 1.2, -8), offset: 0.7, easing: "cubic-bezier(.4,0,.2,1)" },
      { transform: at(0, 0, 1, 0) }
    ], { duration: 1900 }).onfinish = function () { busy = false; };
    busy = true;
    setTimeout(hit, 950);
  };

  /* A press on bare paper calls the stamp there. It leaves the same mark the
     form already wears, four at most; the oldest fades to make room. Fields,
     bars and boxes keep their own presses, and so does a text selection. */
  var marks = [];
  var sheets = document.querySelectorAll(".ei-sheet, .ei-dossier");
  for (var p = 0; p < sheets.length; p++) {
    sheets[p].addEventListener("click", function (e) {
      if (busy || !tool || !tool.offsetWidth || e.target.closest("button, label, input, .ei-scratch, .ei-attach")) { return; }
      if (String(window.getSelection())) { return; }
      var sheet = e.currentTarget;
      var r = sheet.getBoundingClientRect();
      var x = e.clientX - r.left;
      var y = e.clientY - r.top;
      strike({ left: e.clientX, top: e.clientY, width: 0, height: 0 }, function () {
        var ink = document.createElement("span");
        ink.className = "ei-stamp ei-stamp-extra";
        ink.setAttribute("aria-hidden", "true");
        ink.textContent = "Incomplete";
        ink.style.left = x + "px";
        ink.style.top = y + "px";
        ink.style.setProperty("--tilt", (-14 + rand() * 22).toFixed(1) + "deg");
        sheet.appendChild(ink);
        marks.push(ink);
        if (root.classList.contains("ei-armed")) { land(ink, 0); }
        if (marks.length > 4) { marks.shift().remove(); }
      });
    });
  }

  /* 5. the reason box takes the cover's answer, once */
  var box = document.querySelector("[data-ei-answer]");
  if (box) {
    box.addEventListener("click", function () {
      if (box.classList.contains("answered")) { return; }
      box.classList.add("answered");
      box.setAttribute("aria-label", "Reason for leaving: why not.");
      var incomplete = box.querySelector(".ei-stamp");
      setTimeout(function () {
        strike((incomplete || box).getBoundingClientRect(), function () {
          if (incomplete && root.classList.contains("ei-armed")) { land(incomplete, 0); }
          if (pencil) { pencil.textContent = "that is not a reason. see me. —Y"; }
        });
      }, still ? 0 : 1250);
    });
  }

  /* 6. the pencil, when the boxes multiply */
  var checks = document.querySelector("[data-ei-checks]");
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

  /* 7. the desk: a lamp that leans after the pointer, and dust in its light.
     Both stop while the desk sits off screen; neither runs under reduced
     motion. */
  var desk = document.querySelector(".ei-desk");
  var room = document.querySelector(".ei-cabinet");
  if (desk && room && !still) {
    for (var m = 0; m < 16; m++) {
      var mote = document.createElement("i");
      mote.className = "ei-mote";
      mote.style.left = (4 + rand() * 78).toFixed(1) + "%";
      mote.style.top = (14 + rand() * 60).toFixed(1) + "%";
      mote.style.setProperty("--x", (60 + rand() * 220).toFixed(0) + "px");
      mote.style.setProperty("--y", (-40 + rand() * 260).toFixed(0) + "px");
      mote.style.setProperty("--d", (26 + rand() * 34).toFixed(1) + "s");
      mote.style.setProperty("--w", (-rand() * 50).toFixed(1) + "s");
      mote.style.setProperty("--o", (0.2 + rand() * 0.4).toFixed(2));
      desk.appendChild(mote);
    }
    var lamp = desk.querySelector(".ei-lamp");
    var lx = 0, ly = 0, gx = 0, gy = 0, glow = 0, lit = true;
    var lean = function () {
      lx += (gx - lx) * 0.045;
      ly += (gy - ly) * 0.045;
      lamp.style.setProperty("--lx", lx.toFixed(1) + "px");
      lamp.style.setProperty("--ly", ly.toFixed(1) + "px");
      glow = lit && Math.abs(gx - lx) + Math.abs(gy - ly) > 1 ? requestAnimationFrame(lean) : 0;
    };
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      lx = gx = room.offsetWidth * 0.3;
      ly = gy = 288;
      room.addEventListener("pointermove", function (e) {
        var r = room.getBoundingClientRect();
        gx = e.clientX - r.left;
        gy = e.clientY - r.top;
        if (!glow) { glow = requestAnimationFrame(lean); }
      }, { passive: true });
    }
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (es) {
        lit = es[es.length - 1].isIntersecting;
        desk.classList.toggle("ei-dim", !lit);
      }).observe(room);
    }
  }
}());
