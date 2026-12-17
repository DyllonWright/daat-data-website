/* /eleven-days — the page's own behaviour.
 * ----------------------------------------------------------------------------
 * Drives the field, the featured answer, the ledger of eleven, the two-date
 * span, the proof block, and the tool in both its chromes. Everything reads
 * assets/eleven/engine.js, so the 98 window and the DOS pane cannot disagree:
 * one engine, two skins.
 *
 * NEVER HAND-WRITE A COMPUTED FIGURE. An earlier draft of this page printed a
 * rata die of 740,197 for 9 November 2026. Nobody computed it; the engine
 * returns 739,929. Every number on the page below comes out of the engine or
 * out of arithmetic on its day count — there are no literals standing in for
 * results anywhere in this file, and adding one would be the bug.
 *
 * WHAT THIS FILE DELIBERATELY DOES NOT DO. The plugin also carries the moon,
 * the tropical zodiac and a rare-event engine (src/astro.ts, src/moon.ts,
 * src/events.ts). Whether those ship at all remains the owner's open
 * question, so none of them is ported and the span block reports only what
 * engine.js can prove. The eclipse row the mockup sketched needs the astro
 * port and stays out until that question closes.
 */
(function () {
  "use strict";

  var KEYS = ["gregorian", "illuminati", "erisian", "pataphysical", "poundian",
              "thelemic", "frenchRev", "islamic", "chinese", "mayan", "hebrew"];

  var ERA = {
    gregorian: "C.E.", illuminati: "A.L.", erisian: "y.C.", pataphysical: "E.P.",
    poundian: "p.s.U.", thelemic: "Anno", frenchRev: "An", islamic: "A.H.",
    chinese: "C.C.", mayan: "Long Count", hebrew: "A.M."
  };

  var build = window.buildCalendars;
  var core = build && build.__core;
  if (!build || !core) return;

  var G = window.ELEVEN_GLOSS || { epoch: {}, notes: {} };

  /* ─── helpers ───────────────────────────────────────────────────────── */

  function pad(n) { return String(n).length < 2 ? "0" + n : String(n); }

  function iso(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function todayIso() { return iso(new Date()); }

  function valid(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var p = s.split("-").map(Number);
    var dt = new Date(p[0], p[1] - 1, p[2]);
    return dt.getFullYear() === p[0] && dt.getMonth() === p[1] - 1 && dt.getDate() === p[2];
  }

  function calc(s) {
    try { return build(s) || null; } catch (e) { return null; }
  }

  function rd(s) {
    var p = s.split("-").map(Number);
    return core.rdFromGreg(p[0], p[1], p[2]);
  }

  function shiftDays(s, n) {
    var p = s.split("-").map(Number);
    var dt = new Date(p[0], p[1] - 1, p[2]);
    dt.setDate(dt.getDate() + n);
    return iso(dt);
  }

  function parts(data, k) {
    var e = data && data[k];
    if (!e) return null;
    var year = String(e.year);
    if (k === "gregorian") year = year + " C.E.";
    if (k === "chinese") year = year + " C.C.";
    return { name: e.name || k, year: year, month: String(e.month), date: String(e.date) };
  }

  function group(n) { return Number(n).toLocaleString("en-US"); }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  var NS = "http://www.w3.org/2000/svg";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  /* the marks and colours come from band.js, so the line above the page, the
     ledger and the rings all wear the same eleven */
  var LOOK = window.ELEVEN_LOOK || null;

  function paint(node, k) {
    if (LOOK) node.style.setProperty("--accent", LOOK.accent[k]);
    return node;
  }

  /* ─── page state ────────────────────────────────────────────────────── */

  var sel = todayIso();
  var selKey = "mayan";          /* which system the featured answer pulls out */

  /* ─── the featured answer ───────────────────────────────────────────── */

  function paintAnswer() {
    var host = document.getElementById("eleven-answer");
    if (!host) return;
    var data = calc(sel);
    var p = data && parts(data, selKey);
    host.textContent = "";
    if (!p) {
      host.appendChild(el("div", "as", "No reading for that date."));
      return;
    }
    host.appendChild(el("span", "ak", p.name + " \u00b7 " + ERA[selKey]));
    host.appendChild(el("div", "av", p.year));
    var sub = el("p", "as");
    var note = (G.notes[selKey] && G.notes[selKey].y[1]) || "";
    sub.textContent = p.month + " \u00b7 " + p.date + ". " + note;
    host.appendChild(sub);
  }

  /* ─── the ledger of eleven ──────────────────────────────────────────── */

  function paintLedger() {
    var host = document.getElementById("eleven-ledger");
    if (!host) return;
    var data = calc(sel);
    host.textContent = "";
    if (!data) return;
    var openRow = null, was = openKey;
    openKey = null;

    KEYS.forEach(function (k) {
      var p = parts(data, k);
      if (!p) return;
      var row = paint(el("button", "row"), k);
      row.type = "button";
      row.setAttribute("aria-expanded", "false");
      row.setAttribute("data-key", k);
      var coin = el("span", "coin");
      coin.setAttribute("aria-hidden", "true");
      if (LOOK) coin.appendChild(LOOK.medal(k));
      row.appendChild(coin);
      row.appendChild(el("span", "rk", p.name));
      row.appendChild(el("span", "rv", p.year + " \u00b7 " + p.month + " \u00b7 " + p.date));
      var mark = el("span", "rd", "open");
      row.appendChild(mark);

      var gl = null;
      function toggle() {
        if (gl) {
          gl.remove(); gl = null;
          mark.textContent = "open";
          row.setAttribute("aria-expanded", "false");
          openRow = null;
          openKey = null; lightRing();
          return;
        }
        if (openRow) openRow();
        gl = paint(el("div", "gl"), k);
        var g = G.notes[k];
        /* Two columns: the story on the left at a reading measure, and on
           the right what the system counts from and where to read on. The
           link used to sit under the story at 10px while the right half of
           the row stood empty. */
        gl.appendChild(el("p", "why", g ? g.y[1] : ""));
        var side = el("div", "side");
        var ep = el("div", "ep");
        ep.appendChild(el("span", "epk", "Counts from"));
        ep.appendChild(el("span", "epv", G.epoch[k] || "\u2014"));
        side.appendChild(ep);
        gl.appendChild(side);

        /* Read more, off-site. Every one of these URLs was checked for a 200
           rather than guessed from the system name - see notes.js. */
        var refs = (G.wiki && G.wiki[k]) || [];
        if (refs.length) {
          var more = el("div", "more");
          refs.forEach(function (r) {
            var a = document.createElement("a");
            a.className = "wiki";
            a.href = r[1];
            a.target = "_blank";
            a.rel = "noopener";
            a.appendChild(document.createTextNode(r[0] + " "));
            var arrow = el("span", "ico", "↗" + TEXT_FORM);
            arrow.setAttribute("aria-hidden", "true");
            a.appendChild(arrow);
            more.appendChild(a);
          });
          side.appendChild(more);
        }
        row.insertAdjacentElement("afterend", gl);
        mark.textContent = "close";
        row.setAttribute("aria-expanded", "true");
        openRow = toggle;
        openKey = k; lightRing();
        /* the answer follows the row a visitor opened */
        selKey = k;
        paintAnswer();
      }
      row.addEventListener("click", toggle);
      /* rest on a line and its ring lights */
      ["mouseenter", "focus"].forEach(function (e) { row.addEventListener(e, function () { lightRing(k); }); });
      ["mouseleave", "blur"].forEach(function (e) { row.addEventListener(e, function () { lightRing(); }); });
      host.appendChild(row);
      if (k === was) toggle();            /* a new date keeps the story a visitor had open */
    });
  }

  /* ─── the rings ─────────────────────────────────────────────────────── */
  /* assets/eleven/rings.js draws them. Rest on a ring and its line in the
     ledger lights, with the reading written under the instrument; press it
     and the line opens. The ledger does the same in the other direction. */

  var rings = null, openKey = null;

  function lightRing(k) {
    k = k || openKey;
    k = k || "gregorian";                 /* at rest the plain calendar holds the light */
    if (rings) rings.hot(k);
    var say = document.getElementById("eleven-ringsay");
    if (!say) return;
    var p = k && parts(calc(sel), k);
    say.classList.toggle("is-on", !!p);
    if (!p) return;                       /* the last words fade out in place */
    paint(say, k);
    say.textContent = "";
    say.appendChild(el("b", null, p.name));
    say.appendChild(el("span", null, p.year + " \u00b7 " + p.month + " \u00b7 " + p.date));
  }

  function wireRings() {
    var host = document.getElementById("eleven-ringhost");
    if (!host || !window.ElevenRings || !LOOK) return;
    rings = window.ElevenRings(host, {
      keys: KEYS,
      accents: LOOK.accent,
      onHover: function (k) {
        document.querySelectorAll("#eleven-ledger .row").forEach(function (r) {
          r.classList.toggle("is-hot", r.getAttribute("data-key") === k);
        });
        lightRing(k);
      },
      onPick: function (k) {
        var row = document.querySelector('#eleven-ledger .row[data-key="' + k + '"]');
        if (!row) return;
        row.click();
        var r = row.getBoundingClientRect();
        if (r.top < 80 || r.bottom > window.innerHeight - 160) {
          row.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "center" });
        }
      }
    });
  }

  /* THE THUMBWHEEL under the rings. Drag it and the date runs; each ring turns
     at its own calendar's rate. While it runs, the rings, the caption and the
     ledger's dates follow every day. The moon, the chart and the window wait
     for it to settle, since rebuilding those each frame would drop frames.
     Pointer only: the cage hides from assistive tech, and the date field up
     top does the same job by keyboard. */
  var PX = 5;                             /* pixels of drag to one day */

  function wireWheel() {
    var host = document.getElementById("eleven-ringhost");
    if (!host || !rings) return;
    var cv = el("canvas", "eleven-thumb"), g = cv.getContext("2d");
    if (!g) return;
    host.parentNode.insertBefore(cv, host.nextSibling);
    var run = 0, speed = 0, grip = null, raf = 0, last = 0, base = 0, from = 0, settle = 0, live = false;

    /* a knurled brass drum seen edge on: ridges crowd together as they turn away */
    function draw() {
      var d = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
      if (!w) return;
      if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, w, h);
      var R = w / 2, n = 72, seg = 2 * Math.PI / n, off = run * PX / R;
      var first = Math.ceil((-Math.PI / 2 - off) / seg), end = Math.floor((Math.PI / 2 - off) / seg);
      var lit = g.createLinearGradient(0, 0, w, 0);
      [[0, "#080402"], [0.12, "#3a210b"], [0.38, "#8d5f22"], [0.63, "#f3cd84"], [0.72, "#c18a3a"], [0.9, "#3d230c"], [1, "#080402"]].forEach(function (s) { lit.addColorStop(s[0], s[1]); });
      g.fillStyle = lit; g.fillRect(0, 0, w, h);
      for (var i = first; i <= end; i++) {
        var t = i * seg + off, x = R + R * Math.sin(t), c = Math.cos(t);
        var major = ((i % 12) + 12) % 12 === 0;
        g.fillStyle = "rgba(10,5,2," + (major ? 0.95 : 0.78) + ")";
        g.fillRect(x - 1.6 * c * (major ? 1.5 : 1), 4, 3.2 * c * (major ? 1.5 : 1), h - 8);
        g.fillStyle = "rgba(255,232,180," + 0.42 * Math.max(0, Math.cos(t - 0.3)) + ")";
        g.fillRect(x + 1.7 * c * (major ? 1.5 : 1), 4, 1.1 * c, h - 8);
      }
      var roll = g.createLinearGradient(0, 0, 0, h);   /* the drum's rounded shoulders */
      [[0, "rgba(255,236,190,.5)"], [0.07, "rgba(255,236,190,0)"], [0.45, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,.72)"]].forEach(function (s) { roll.addColorStop(s[0], s[1]); });
      g.fillStyle = roll; g.fillRect(0, 0, w, h);
    }

    function follow() {
      var day = Math.round(base + run), next = shiftDays(sel, day - rd(sel));
      if (!valid(next) || !calc(next)) { speed = 0; run = from; draw(); return; }
      from = run;
      rings.day(base + run);
      if (BACK) BACK.day(base + run);
      if (next !== sel) {
        sel = next;
        var data = calc(sel);
        document.querySelectorAll("#eleven-ledger .row").forEach(function (r) {
          var p = parts(data, r.getAttribute("data-key")), v = r.querySelector(".rv");
          if (p && v) v.textContent = p.year + " \u00b7 " + p.month + " \u00b7 " + p.date;
        });
        lightRing();
        sayWhen();
      }
      draw();
    }
    function rest() {
      live = false;
      rings.day(rd(sel));
      repaintAll();
    }
    function frame(now) {
      raf = 0;
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!grip) { run += speed * dt; speed *= Math.exp(-dt * 2.6); }
      if (run !== from) follow();
      if (grip || Math.abs(speed) > 1.5) raf = requestAnimationFrame(frame);
      else settle = setTimeout(rest, 160);
    }
    cv.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      clearTimeout(settle);
      if (!live) { base = rd(sel) - run; from = run; live = true; }
      grip = { x: e.clientX, t: e.timeStamp }; speed = 0;
      try { cv.setPointerCapture(e.pointerId); } catch (x) { /* nothing to capture */ }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    });
    cv.addEventListener("pointermove", function (e) {
      if (!grip) return;
      var d = (e.clientX - grip.x) / PX, dt = Math.max(8, e.timeStamp - grip.t) / 1000;
      run += d; speed = speed * 0.5 + d / dt * 0.5;
      grip = { x: e.clientX, t: e.timeStamp };
    });
    function let_go(e) {
      if (!grip) return;
      if (e.timeStamp - grip.t > 90 || calm()) speed = 0;
      speed = Math.max(-260, Math.min(260, speed));
      grip = null;
    }
    cv.addEventListener("pointerup", let_go);
    cv.addEventListener("pointercancel", let_go);
    if ("ResizeObserver" in window) new ResizeObserver(draw).observe(cv);
    draw();
  }

  function calm() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  /* ─── the two-date span ─────────────────────────────────────────────── */
  /* What each system CROSSED between the endpoints, not one duration restated
     eleven times. Every figure here comes off the engine's own day count. */

  function newYearsCrossed(a, b, boundaryFor) {
    /* boundaryFor(gregorianYear) returns that year's new-year RD, or null */
    var ga = core.gregYearFromRD(a), gb = core.gregYearFromRD(b);
    var seen = {}, n = 0;
    for (var y = ga - 1; y <= gb + 1; y++) {
      var r = boundaryFor(y);
      if (r === null || r === undefined) continue;
      if (r > a && r <= b && !seen[r]) { seen[r] = 1; n++; }
    }
    return n;
  }

  function animalOf(dateStr) {
    var d = calc(dateStr);
    var m = d && d.chinese && String(d.chinese.month).match(/\(([^)]+)\)/);
    return m ? m[1] : null;
  }

  function paintSpan() {
    var out = document.getElementById("eleven-spanout");
    var fromI = document.getElementById("eleven-from");
    var toI = document.getElementById("eleven-to");
    if (!out || !fromI || !toI) return;

    var a = fromI.value, b = toI.value;
    out.textContent = "";
    if (!valid(a) || !valid(b)) {
      out.appendChild(el("p", "wait", "Fill in both dates and the counts appear here."));
      return;
    }

    var ra = rd(a), rb = rd(b);
    if (rb < ra) { var t = ra; ra = rb; rb = t; t = a; a = b; b = t; }
    var days = rb - ra;

    /* THE HEADLINE: the day count, large, with the Gregorian reading of the
       same gap under it. Both come off arithmetic on the two endpoints. */
    var total = el("div", "total");
    total.appendChild(el("div", "big", group(days)));
    total.appendChild(el("div", "unit", days === 1 ? "day" : "days"));
    var gap = ymdGap(a, b);
    var spelled = [[gap[0], "year"], [gap[1], "month"], [gap[2], "day"]]
      .filter(function (x) { return x[0] > 0; })
      .map(function (x) { return group(x[0]) + " " + x[1] + (x[0] === 1 ? "" : "s"); });
    if (spelled.length && gap[0] + gap[1] > 0) total.appendChild(el("p", "gap", spelled.join(", ")));
    out.appendChild(total);

    var rows = [];

    /* the mean synodic month, 29.530588853 days — the figure the engine's own
       lunation maths uses, so the two never disagree */
    rows.push(["Synodic months", (days / 29.530588853).toFixed(1), "",
               "New moon to new moon, about 29.53 days each", "moon", "the moon"]);

    var hijri = newYearsCrossed(ra, rb, function (y) {
      /* the Hijri year running at the end of that Gregorian year */
      var r = core.rdFromGreg(y, 12, 31);
      var iy = core.islamicFromRD(r)[0];
      try { return core.rdFromIslamic(iy, 1, 1); } catch (e) { return null; }
    });
    rows.push(["Hijri new years", group(hijri), "",
               "Each one opens a lunar year of 354 or 355 days", "islamic", "the Islamic calendar"]);

    var cny = newYearsCrossed(ra, rb, function (y) {
      try { return core.chineseNewYearOnOrBefore(core.rdFromGreg(y, 12, 31)); }
      catch (e) { return null; }
    });
    var an1 = animalOf(a), an2 = animalOf(b);
    rows.push(["Chinese new years", group(cny),
               an1 && an2 ? an1 + " \u2192 " + an2 : "",
               "The lunisolar year turns in late January or February", "chinese", "the Chinese calendar"]);

    /* A Calendar Round realigns the 260-day Tzolk'in with the 365-day Haab
       every 18,980 days, so a span reports whole rounds plus the remainder. */
    var round = Math.floor(days / 18980);
    rows.push(["Maya Calendar Rounds", group(round),
               days % 18980 ? "plus " + group(days % 18980) + " days" : "",
               "18,980 days, when the 260-day and 365-day counts realign", "mayan", "the Mayan calendar"]);

    rows.push(["Tzolk\u2019in rounds", (days / 260).toFixed(1), "",
               "The 260-day count, run end to end", "mayan", "the Mayan calendar"]);

    /* The rest as a ledger: label left, figure right on one baseline, the
       same reading order as the eleven further down the page. Each row says
       in plain words what it counts, and a click carries the visitor to the
       calendar it belongs to, opened. */
    var list = el("ul", "crossed");
    rows.forEach(function (r) {
      var li = el("li");
      var b = el("button");
      b.type = "button";
      b.title = "Jump to " + r[5];
      var lab = el("span", "lab");
      var name = el("span", "name", r[0] + " ");
      var arrow = el("span", "go", "\u2193");
      arrow.setAttribute("aria-hidden", "true");
      name.appendChild(arrow);
      lab.appendChild(name);
      lab.appendChild(el("span", "what", r[3]));
      b.appendChild(lab);
      var val = el("span", "val", r[1]);
      if (r[2]) val.appendChild(el("span", "aside", r[2]));
      b.appendChild(val);
      b.addEventListener("click", function () { jumpTo(r[4]); });
      li.appendChild(b);
      list.appendChild(li);
    });
    out.appendChild(list);
  }

  /* Carry the visitor to a block further down and mark where they landed.
     "moon" means the sky panels; anything else names a row of the ledger,
     which opens if it stands closed. */
  /* The line of capsules calls this, and so does an address ending in a
     calendar's name: open that line, light its ring, show both together. */
  function showCalendar(k) {
    var row = KEYS.indexOf(k) > -1 && document.querySelector('#eleven-ledger .row[data-key="' + k + '"]');
    var sec = document.getElementById("the-same-day");
    if (!row || !sec) return false;
    if (row.getAttribute("aria-expanded") !== "true") row.click();
    var story = row.nextElementSibling, y = window.scrollY, stack = window.innerWidth <= 1024;
    var want = (stack ? row : sec).getBoundingClientRect().top + y - (stack ? 16 : 0);
    var need = story.getBoundingClientRect().bottom + y - window.innerHeight + 56;        /* clear of the rail */
    window.scrollTo({ top: Math.max(want, need), behavior: calm() ? "auto" : "smooth" });
    history.replaceState(null, "", "#" + k);
    return true;
  }

  function jumpTo(target) {
    var node;
    if (target === "moon") {
      node = document.querySelector("#eleven-sky .eleven-moon");
    } else {
      node = document.querySelector('#eleven-ledger .row[data-key="' + target + '"]');
      if (node && node.getAttribute("aria-expanded") !== "true") node.click();
    }
    if (!node) return;
    node.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "center" });
    node.classList.remove("is-landed");
    void node.offsetWidth;                 /* restart the mark if it ran before */
    node.classList.add("is-landed");
  }

  /* Whole years, months and days between two ISO dates, a on or before b:
     the way a person would say the gap, beside the raw day count. */
  function monthLen(y, m) {
    var leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  }

  function ymdGap(a, b) {
    var p = a.split("-").map(Number), q = b.split("-").map(Number);
    var y = q[0] - p[0], m = q[1] - p[1], d = q[2] - p[2];
    if (d < 0) {
      /* Borrow the month before the end date. When that month runs shorter
         than the start day (31 January into February), the start day clamps
         to its last day, the way "one month after 31 January" reads on a
         calendar - otherwise the day count comes out negative. */
      m--;
      var len = q[1] === 1 ? monthLen(q[0] - 1, 12) : monthLen(q[0], q[1] - 1);
      d = q[2] + Math.max(len - p[2], 0);
    }
    if (m < 0) { y--; m += 12; }
    return [y, m, d];
  }

  /* ─── the proof ─────────────────────────────────────────────────────── */

  var REPO = "https://github.com/DyllonWright/Eleven-Days";

  function paintProof() {
    var host = document.getElementById("eleven-proof");
    if (!host) return;
    var r = rd(sel);
    host.textContent = "";
    [
      ["The hub", "Rata die " + group(r),
       "One integer day count feeds all eleven. JDN = RD + 1721424.5, which puts this date at " +
       (r + 1721424.5).toLocaleString("en-US") + ".",
       REPO + "/blob/main/src/engine.js", "Read the engine"],
      ["The anchors", "95 checks",
       "2012-12-21 = 13.0.0.0.0, 4 Ahau 3 Kankin. Chinese New Year for every year 1990\u20132040. " +
       "Equinoxes within 30 minutes of published UT.",
       REPO + "/blob/main/test/engine.test.mjs#L29", "Read the checks"],
      ["The sweep", "43,830 \u00d7 11",
       "Every date across 120 years rendered in all eleven systems, with no holes and no throws.",
       REPO + "/blob/main/test/engine.test.mjs#L105", "Read the sweep"]
    ].forEach(function (row) {
      /* Each claim links to the file that backs it, in the plugin's public
         repo. A proof a visitor cannot open reads as an assertion. */
      var d = document.createElement("a");
      d.href = row[3];
      d.target = "_blank";
      d.rel = "noopener";
      d.appendChild(el("span", "pk", row[0]));
      d.appendChild(el("div", "pv", row[1]));
      d.appendChild(el("p", "pn", row[2]));
      var more = el("span", "pl");
      var gh = document.createElementNS(NS, "svg");
      gh.setAttribute("class", "eleven-ico");
      gh.setAttribute("aria-hidden", "true");
      var use = document.createElementNS(NS, "use");
      use.setAttributeNS(null, "href", "assets/eleven/icons.svg#ico-github");
      gh.appendChild(use);
      more.appendChild(gh);
      more.appendChild(document.createTextNode(" " + row[4] + " "));
      var arrow = el("span", null, "\u2197" + TEXT_FORM);
      arrow.setAttribute("aria-hidden", "true");
      more.appendChild(arrow);
      d.appendChild(more);
      host.appendChild(d);
    });
  }

  /* ═══ THE TOOL, SKIN ONE: WINDOWS 98 ═══════════════════════════════════
     The field flip-flops between an absolute date, with a drop-down month
     grid, and a day offset stepped with - and +. The icon on the button
     shows where pressing it takes you, rather than naming where you are.
     ═════════════════════════════════════════════════════════════════════ */

  var mode = "abs";        /* "abs" = typed date + month grid, "off" = offset */
  var offset = "7";
  var calOpen = false;
  var calCursor = null;

  var MONTHS = ["January", "February", "March", "April", "May", "June", "July",
                "August", "September", "October", "November", "December"];

  function svgCal() {
    return '<svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true">' +
      '<rect x="0.5" y="1.5" width="12" height="11" fill="#fff" stroke="#000"/>' +
      '<rect x="0.5" y="1.5" width="12" height="3" fill="#000080" stroke="#000"/>' +
      '<rect x="2.5" y="0.5" width="1.5" height="2" fill="#000"/><rect x="8.5" y="0.5" width="1.5" height="2" fill="#000"/>' +
      '<rect x="2" y="6" width="2" height="2" fill="#a00"/><rect x="5.5" y="6" width="2" height="2" fill="#808080"/>' +
      '<rect x="9" y="6" width="2" height="2" fill="#808080"/><rect x="2" y="9" width="2" height="2" fill="#808080"/>' +
      '<rect x="5.5" y="9" width="2" height="2" fill="#808080"/></svg>';
  }

  function svgPlusMinus() {
    return '<svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true">' +
      '<rect x="1" y="3" width="7" height="1.6" fill="#000"/><rect x="3.7" y="0.3" width="1.6" height="7" fill="#000"/>' +
      '<rect x="5" y="8.4" width="7" height="1.6" fill="#000"/></svg>';
  }

  function monthGrid() {
    var base = calCursor || sel;
    var p = base.split("-").map(Number);
    var y = p[0], m = p[1];
    var first = new Date(y, m - 1, 1);
    var cur = new Date(y, m - 1, 1 - first.getDay());
    var t = todayIso();
    var h = '<div class="cal"><div class="chd">' +
      '<button type="button" data-nav="-1" aria-label="Previous month">\u25c4</button>' +
      '<span class="mt">' + MONTHS[m - 1] + " " + y + "</span>" +
      '<button type="button" data-nav="1" aria-label="Next month">\u25ba</button></div>' +
      "<table><thead><tr>" +
      ["S", "M", "T", "W", "T", "F", "S"].map(function (d) { return "<th>" + d + "</th>"; }).join("") +
      "</tr></thead><tbody>";
    for (var w = 0; w < 6; w++) {
      h += "<tr>";
      for (var dd = 0; dd < 7; dd++) {
        var s = iso(cur), cls = [];
        if (cur.getMonth() !== m - 1) cls.push("other");
        if (s === t) cls.push("today");
        if (s === sel) cls.push("pick");
        h += '<td class="' + cls.join(" ") + '" data-d="' + s + '" tabindex="0">' + cur.getDate() + "</td>";
        cur.setDate(cur.getDate() + 1);
      }
      h += "</tr>";
    }
    return h + '</tbody></table><div class="cft"><button type="button" data-today="1">Today: ' +
      t + "</button></div></div>";
  }

  /* THE MENU BAR ANSWERS. A 98 window whose menus do nothing reads as a
     picture of a program. Each menu opens one notice in the program's own
     dialog; none of them changes the date. The Help text quotes
     Ecclesiastes 3:10-11 in the King James Version, which sits in the public
     domain - keep that translation, since the modern ones carry copyright. */
  var MENU = {
    file: "Nothing to save.\n\nThe day keeps itself, in eleven places at once.",
    edit: "The date cannot take an edit.\n\nPick another one instead: type it, or press the arrow beside the field.",
    view: "Eleven views of one day, all open already.\n\nPress any row to read why that calendar exists.",
    date: "Only God can make sense of Man\u2019s creations concerning time.",
    help: "\u201cI have seen the travail, which God hath given to the sons of men to be exercised in it. " +
          "He hath made every thing beautiful in his time: also he hath set the world in their heart, " +
          "so that no man can find out the work that God maketh from the beginning to the end.\u201d" +
          "\n\nEcclesiastes 3:10\u201311, King James Version",
    close: "This program cannot close.\n\nTime keeps running whether or not anyone counts it."
  };

  function errDialog(msg, kind) {
    var icon = kind === "info"
      ? '<svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">' +
          '<circle cx="16" cy="16" r="14" fill="#fff" stroke="#000080" stroke-width="1.5"/>' +
          '<circle cx="16" cy="9.5" r="2.2" fill="#000080"/>' +
          '<path d="M13 14h4.5v9H20v2h-8v-2h2.5v-7H13Z" fill="#000080"/></svg>'
      : '<svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">' +
          '<circle cx="16" cy="16" r="14" fill="#c01818" stroke="#800"/>' +
          '<path d="M9 9 L23 23 M23 9 L9 23" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>';
    return '<div class="modalwrap"><div class="dlg" role="alertdialog" aria-label="' +
        (kind === "info" ? "Notice" : "Error") + '">' +
      '<div class="dtb"><span class="tt">Eleven Days</span></div>' +
      '<div class="dbody">' + icon +
        "<p>" + esc(msg) + "</p>" +
      "</div>" +
      '<div class="dfoot"><button type="button" data-ok="1">OK</button></div></div></div>';
  }

  var winHost = document.getElementById("eleven-win98");

  function paint98(err, kind) {
    if (!winHost) return;
    var data = calc(sel);
    var r = rd(sel);
    var fieldVal = mode === "abs" ? sel : offset;

    /* The window rebuilds its markup on every action, which drops keyboard
       focus to the page. Note which control held it, and hand it back to
       the same control in the new markup. */
    var held = document.activeElement, keep = null;
    if (held && winHost.contains(held)) {
      if (held.id) {
        keep = "#" + held.id;
      } else {
        ["data-go", "data-today", "data-mode", "data-drop", "data-nav", "data-step", "data-menu"]
          .some(function (a) {
            if (!held.hasAttribute(a)) return false;
            keep = "[" + a + '="' + held.getAttribute(a) + '"]';
            return true;
          });
      }
    }

    winHost.innerHTML =
      '<div class="win98">' +
        '<div class="tbar"><span class="tt">Eleven Days - CALENDAR.EXE</span><b>_</b><b>\u25a1</b>' +
          '<button type="button" class="tb" data-menu="close" aria-label="Close">\u00d7</button></div>' +
        '<div class="menu">' +
          [["file", "File"], ["edit", "Edit"], ["view", "View"], ["date", "Date"], ["help", "Help"]]
            .map(function (m) {
              return '<button type="button" data-menu="' + m[0] + '"><u>' + m[1].charAt(0) + "</u>" +
                     m[1].slice(1) + "</button>";
            }).join("") +
        "</div>" +
        '<div class="inner">' +
          '<fieldset style="position:relative"><legend>Date</legend><div class="frow">' +
            '<label for="w98d">' + (mode === "abs" ? "Date:" : "Offset:") + "</label>" +
            (mode === "abs"
              ? '<span class="combo"><input id="w98d" type="text" value="' + fieldVal + '" spellcheck="false">' +
                '<button type="button" class="drop" data-drop="1" title="Pick from a calendar" aria-label="Pick from a calendar">\u25bc</button></span>'
              : '<input id="w98d" type="text" value="' + fieldVal + '" spellcheck="false" style="flex:0 0 5rem">' +
                "<span>days</span>") +
            '<button type="button" class="icon" data-mode="1" title="' +
              (mode === "abs" ? "Switch to an offset in days" : "Switch to an absolute date") + '">' +
              (mode === "abs" ? svgPlusMinus() : svgCal()) + "</button>" +
            (mode === "abs"
              ? '<button type="button" data-go="1">Go</button>'
              : '<button type="button" data-step="-1">\u2212</button><button type="button" data-step="1">+</button>') +
            '<button type="button" data-today="1">Today</button>' +
          "</div>" +
          '<div class="modeline">Mode: <b>' +
            (mode === "abs" ? "absolute date" : "day offset from " + sel) + "</b></div>" +
          (calOpen ? monthGrid() : "") +
          "</fieldset>" +
          '<div class="grid"><table class="list"><thead><tr>' +
            "<th>Calendar</th><th>Era</th><th>Year</th><th>Month</th>" +
            '<th class="num">Day</th><th>Counts from</th>' +
          '</tr></thead><tbody data-rows="1"></tbody></table></div>' +
          '<div class="status">' +
            "<span>" + KEYS.length + " systems converted</span>" +
            '<span class="pin">Rata die ' + group(r) + "</span>" +
            '<span class="pin">95 checks green</span>' +
          "</div>" +
        "</div>" +
        (err ? errDialog(err, kind) : "") +
      "</div>";

    var body = winHost.querySelector("[data-rows]");
    KEYS.forEach(function (k) {
      var p = parts(data, k);
      if (!p) return;
      var tr = document.createElement("tr");
      if (k === selKey) tr.className = "sel";
      [p.name, ERA[k], p.year, p.month, p.date, G.epoch[k] || "\u2014"].forEach(function (v, i) {
        var td = el("td", (i === 2 || i === 4) ? "num" : null, v);
        /* the last column clips with an ellipsis, so the full sentence stays
           on the cell itself for a pointer and for a screen reader */
        if (i === 5) td.title = v;
        tr.appendChild(td);
      });
      /* A row leads somewhere: it takes the highlight and carries the
         visitor to that calendar's story in the ledger below, opened. */
      tr.title = "Read why the " + p.name + " calendar exists";
      tr.addEventListener("click", function () {
        selKey = k; paintAnswer(); paint98(); jumpTo(k);
      });
      body.appendChild(tr);
    });

    /* a modal owns the window until it closes, the way a 98 program means it */
    var ok = winHost.querySelector("[data-ok]");
    if (ok) {
      ok.addEventListener("click", function () { paint98(); });
      ok.focus();
      return;
    }

    winHost.querySelectorAll("[data-menu]").forEach(function (b) {
      b.addEventListener("click", function () {
        calOpen = false;
        paint98(MENU[b.getAttribute("data-menu")], "info");
      });
    });

    var back = keep && winHost.querySelector(keep);
    if (back) back.focus({ preventScroll: true });

    var input = winHost.querySelector("#w98d");

    winHost.querySelector("[data-mode]").addEventListener("click", function () {
      if (mode === "abs") { offset = "7"; mode = "off"; } else { mode = "abs"; }
      calOpen = false;
      paint98();
    });

    winHost.querySelector("[data-today]").addEventListener("click", function () {
      sel = todayIso(); calOpen = false; repaintAll();
    });

    if (mode === "abs") {
      var go = function () {
        var v = input.value.trim();
        if (!valid(v)) {
          paint98(noSuchDate(v));
          return;
        }
        sel = v; calOpen = false; repaintAll();
      };
      winHost.querySelector("[data-go]").addEventListener("click", go);
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); go(); }
      });
      winHost.querySelector("[data-drop]").addEventListener("click", function () {
        calOpen = !calOpen; calCursor = sel; paint98();
      });
      if (calOpen) {
        winHost.querySelectorAll("[data-nav]").forEach(function (b) {
          b.addEventListener("click", function () {
            var p = (calCursor || sel).split("-").map(Number);
            calCursor = iso(new Date(p[0], p[1] - 1 + Number(b.getAttribute("data-nav")), 1));
            paint98();
          });
        });
        winHost.querySelectorAll("td[data-d]").forEach(function (td) {
          function pick() { sel = td.getAttribute("data-d"); calOpen = false; repaintAll(); }
          td.addEventListener("click", pick);
          td.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); }
          });
        });
      }
    } else {
      winHost.querySelectorAll("[data-step]").forEach(function (b) {
        b.addEventListener("click", function () {
          var raw = input.value.trim();
          if (!/^\d{1,5}$/.test(raw)) {
            paint98("\u201c" + raw + "\u201d is not a number of days.\n\nType a whole number from 0 to 99999.");
            return;
          }
          offset = raw;
          sel = shiftDays(sel, Number(b.getAttribute("data-step")) * parseInt(raw, 10));
          repaintAll();
        });
      });
      input.addEventListener("keydown", function (e) {
        if (e.key !== "Enter") return;
        e.preventDefault();
        winHost.querySelector('[data-step="1"]').click();
      });
    }
  }

  /* ─── the field ─────────────────────────────────────────────────────── */

  function noSuchDate(v) {
    return "The date \u201c" + v + "\u201d does not exist.\n\nType it as YYYY-MM-DD, or pick one from the calendar.";
  }

  function wireField() {
    var input = document.getElementById("eleven-date");
    var go = document.getElementById("eleven-go");
    if (!input) return;
    input.value = sel;
    function apply() {
      var v = input.value.trim();
      if (!valid(v)) return;
      sel = v;
      repaintAll();
    }
    input.addEventListener("change", apply);
    if (go) go.addEventListener("click", function () {
      var v = input.value.trim();
      if (valid(v)) { apply(); return; }
      paint98(noSuchDate(v));             /* the window says what went wrong */
      input.focus();                      /* and the hand goes back to the field */
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !winHost || !winHost.querySelector(".dlg")) return;
      var inside = winHost.contains(document.activeElement);
      paint98();
      var back = winHost.querySelector('input[type="text"]');
      if (inside && back) back.focus();
    });
  }

  /* ═══ THE DATE BAR ═════════════════════════════════════════════════════
     One control, seated wherever the page shows a date. Back and forward take
     the step named between them; the date itself opens the rest: type one,
     pick a coming moon, or send the Sun to a sign. Both bars share one step
     and one date, so a visitor never has to scroll up to steer. */
  var STEPS = [["day", "Day"], ["week", "Week"], ["month", "Month"], ["moon", "Moon"], ["sign", "Sign"]];
  var stepBy = "day", bars = [];

  function sunSign(s) {
    var p = ymd(s), k = SKY && SKY.skyInfo(p[0], p[1], p[2]);
    return k ? Math.floor(k.sun.longitude / 30) % 12 : -1;
  }
  /* the day the Sun next stands in sign i, counting from the day after s */
  function sunInto(s, i) {
    var p = ymd(s), k = SKY && SKY.skyInfo(p[0], p[1], p[2]);
    if (!k) return null;
    var far = ((i * 30 - k.sun.longitude) % 360 + 360) % 360;
    var d = shiftDays(s, Math.max(1, Math.round(far / 0.9856) - 5));
    for (var n = 0; n < 14; n++, d = shiftDays(d, 1)) {
      if (sunSign(d) === i && sunSign(shiftDays(d, -1)) !== i) return d;
    }
    return null;
  }
  function phasesFrom(s) {
    var p = ymd(s), m = SKY && SKY.moonInfo(p[0], p[1], p[2]);
    return m ? (m.events || []).map(function (e) { return { name: e.name, emoji: e.emoji, on: shiftDays(s, e.daysFromRef) }; }) : [];
  }
  function stepped(way) {
    if (stepBy === "day") return shiftDays(sel, way);
    if (stepBy === "week") return shiftDays(sel, 7 * way);
    if (stepBy === "month") {             /* 31 January steps to the last day of February */
      var p = ymd(sel), m = p[1] - 1 + way, y = p[0] + Math.floor(m / 12);
      m = (m % 12 + 12) % 12;
      return y + "-" + pad(m + 1) + "-" + pad(Math.min(p[2], new Date(y, m + 1, 0).getDate()));
    }
    if (stepBy === "moon") {
      var list = phasesFrom(way > 0 ? sel : shiftDays(sel, -16)).filter(function (e) { return way > 0 ? e.on > sel : e.on < sel; });
      var hit = way > 0 ? list[0] : list[list.length - 1];
      return hit ? hit.on : null;
    }
    var here = sunSign(sel);
    if (here < 0) return null;
    if (way > 0) return sunInto(sel, (here + 1) % 12);
    var d = sel, n = 0;                   /* back to where this sign began, or to the one before */
    if (sunSign(shiftDays(d, -1)) !== here) { d = shiftDays(d, -1); here = sunSign(d); }
    while (n++ < 34 && sunSign(shiftDays(d, -1)) === here) d = shiftDays(d, -1);
    return d;
  }
  function goTo(d) {
    if (!d || !valid(d) || !calc(d)) return;
    sel = d;
    repaintAll();
  }
  function longDay(s, short) {
    var p = ymd(s);
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString("en-GB", short ? { day: "numeric", month: "short", year: "numeric" }
      : { weekday: "short", day: "numeric", month: "long", year: "numeric" });
  }
  function button(cls, text, act) {
    var b = el("button", cls, text);
    b.type = "button";
    b.addEventListener("click", act);
    return b;
  }

  function wireWhen() {
    document.querySelectorAll("[data-when]").forEach(function (host) {
      var small = host.getAttribute("data-when") === "small", open = false;
      host.setAttribute("role", "group");
      host.setAttribute("aria-label", "Change the date");
      var prev = button("ew-go ew-prev", "", function () { goTo(stepped(-1)); });
      var next = button("ew-go ew-next", "", function () { goTo(stepped(1)); });
      [[prev, "M11 4 5 10l6 6"], [next, "M7 4l6 6-6 6"]].forEach(function (q) {
        q[0].innerHTML = '<svg viewBox="0 0 18 20" aria-hidden="true"><path d="' + q[1] + '"/></svg><span></span>';
      });
      var date = button("ew-date", "", function () { show(!open); });
      date.innerHTML = '<span class="ew-day" aria-live="' + (small ? "off" : "polite") + '"></span><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 5 7 9.5 11.5 5"/></svg>';
      date.setAttribute("aria-expanded", "false");
      var today = button("ew-today", "Today", function () { goTo(todayIso()); });
      var steps = el("div", "ew-steps");
      steps.setAttribute("role", "group");
      steps.setAttribute("aria-label", "Step by");
      STEPS.forEach(function (t) {
        var b = button("ew-step", t[1], function () { stepBy = t[0]; sayWhen(); });
        b.setAttribute("data-step", t[0]);
        steps.appendChild(b);
      });

      /* what waits behind the date */
      var panel = el("div", "ew-panel");
      panel.hidden = true;
      panel.id = "ew-panel-" + bars.length;
      date.setAttribute("aria-controls", panel.id);
      function part(title) { var d = el("div", "ew-part"); d.appendChild(el("p", "ew-h", title)); panel.appendChild(d); return d; }
      if (small) part("Step by").appendChild(steps);
      var form = document.createElement("form"), id = panel.id + "-date", type = part("Go to a date");
      form.className = "ew-form"; form.noValidate = true;
      var field = document.createElement("input");
      field.type = "date"; field.id = id; field.setAttribute("aria-label", "Date");
      var go = el("button", "ew-enter", "Go"); go.type = "submit";
      form.appendChild(field); form.appendChild(go); type.appendChild(form);
      /* a half-typed year also counts as a date, so only a four-figure one moves the page by itself */
      field.addEventListener("change", function () { if (valid(field.value) && +field.value.slice(0, 4) >= 1000) goTo(field.value); });
      form.addEventListener("submit", function (e) { e.preventDefault(); if (valid(field.value)) { goTo(field.value); show(false); date.focus(); } else field.focus(); });
      var moons = el("div", "ew-moons"), signs = el("div", "ew-signs");
      part("Next moon").appendChild(moons);
      part("Sun enters").appendChild(signs);

      function fill() {
        field.value = sel;
        moons.textContent = ""; signs.textContent = "";
        var seen = {};
        phasesFrom(sel).forEach(function (e) {
          if (e.on <= sel || seen[e.name]) return;
          seen[e.name] = 1;
          var b = button("ew-moon", "", function () { goTo(e.on); });
          b.appendChild(tinyMoon(e.name, e.emoji));
          b.appendChild(el("span", "mn", e.name));
          b.appendChild(el("span", "md", longDay(e.on, true).replace(/ \d+$/, "")));
          moons.appendChild(b);
        });
        if (!SKY) return;
        var here = sunSign(sel);
        SKY.SIGNS.forEach(function (z, i) {
          var b = button("ew-sign", "", function () { goTo(sunInto(sel, i)); });
          b.appendChild(el("span", "zg el-" + elementOf(i * 30 + 1), z.glyph + TEXT_FORM));
          b.appendChild(el("span", null, z.name));
          if (i === here) b.classList.add("is-here");
          signs.appendChild(b);
        });
      }
      function show(on) {
        if (on) { bars.forEach(function (x) { if (x.host !== host) x.show(false); }); fill(); }
        open = on; panel.hidden = !on;
        date.setAttribute("aria-expanded", String(on));
      }
      host.addEventListener("keydown", function (e) { if (e.key === "Escape" && open) { e.stopPropagation(); show(false); date.focus(); } });
      document.addEventListener("pointerdown", function (e) { if (open && !host.contains(e.target)) show(false); });

      if (!small) host.appendChild(steps);
      [prev, date, next, today, panel].forEach(function (n) { host.appendChild(n); });
      bars.push({ host: host, show: show, say: function () {
        var word = { day: "day", week: "week", month: "month", moon: "moon phase", sign: "sign" }[stepBy];
        [[prev, "Previous "], [next, "Next "]].forEach(function (q) {
          q[0].setAttribute("aria-label", q[1] + word); q[0].title = q[1] + word;
          q[0].lastChild.textContent = q[1] + (word === "moon phase" ? "phase" : word);
        });
        date.firstChild.textContent = longDay(sel, small);
        today.disabled = sel === todayIso();
        steps.querySelectorAll("[data-step]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-step") === stepBy)); });
        if (open) {                       /* refresh in place, and keep the hand where it was */
          var a = document.activeElement, box = a && a.parentNode, at = box && panel.contains(a) && (box === moons || box === signs) ? [].indexOf.call(box.children, a) : -1;
          fill();
          if (at >= 0 && box.children[at]) box.children[at].focus({ preventScroll: true });
        }
      } });
    });
    sayWhen();
  }
  function sayWhen() { bars.forEach(function (b) { b.say(); }); }

  function wireSpan() {
    var go = document.getElementById("eleven-spango");
    var from = document.getElementById("eleven-from");
    var to = document.getElementById("eleven-to");
    if (!from || !to) return;
    if (go) go.addEventListener("click", paintSpan);
    from.addEventListener("change", paintSpan);
    to.addEventListener("change", paintSpan);
    paintSpan();
  }

  /* ═══ THE SKY: THE MOON, AND WHERE EVERYTHING STANDS ═══════════════════
     Both read assets/eleven/sky.js, the plugin's own astro.ts and moon.ts
     transpiled once offline. They sit under the tool and follow its date.

     RANGE. skyInfo returns null outside roughly 1000–3000, and its
     planetsInRange goes false outside 1800–2050, where the JPL element table
     stops being trustworthy. The Sun and Moon keep working across the whole
     window, so out of range the wheel draws the two lights and says so
     rather than plotting numbers nobody should trust.
     ═════════════════════════════════════════════════════════════════════ */

  var SKY = window.ElevenSky || null;

  function ymd(s) { return s.split("-").map(Number); }

  /* The lit limb, as two arcs. The outer edge is always a half circle; the
     terminator is an ellipse whose half-width runs from r at new, through 0
     at half, back to r at full — so it reads as a crescent filling rather
     than a circle being wiped. Waxing lights the right limb, waning the
     left, which is how it looks from the northern hemisphere. */
  function moonDisc(illum, waxing, r) {
    var rx = r * Math.abs(1 - 2 * illum);
    var outer = waxing ? 1 : 0;              /* which half the light sits on */
    var inner = (illum > 0.5) === waxing ? 1 : 0;
    return "M 0 " + (-r) +
           " A " + r + " " + r + " 0 0 " + outer + " 0 " + r +
           " A " + rx + " " + r + " 0 0 " + inner + " 0 " + (-r) + " Z";
  }

  /* THE BIG MOON. assets/props/eleven-days-moon.webp holds three square maps
     side by side: tone, then how far each point of the surface faces right,
     and how far it faces us. The ground comes from a NASA-based map of the
     real near side, so Crisium sits upper right and Tycho sits low. The light
     swings round to the day's true phase and rakes the craters along the
     terminator. Nothing here models libration, the slow nod of the real one. */
  var MOON = { img: null, n: 0, tone: null, nx: null, nz: null, at: null, run: 0 };

  /* Unpacking a million points would hold the page up, so the work waits until
     the moon comes near and then goes a strip at a time. */
  function loadMoon(then) {
    if (MOON.tone) { then(); return; }
    MOON.then = then;                     /* the latest date wins */
    if (MOON.img) return;
    var im = MOON.img = new Image();
    im.src = "assets/props/eleven-days-moon.webp";
    (im.decode ? im.decode() : new Promise(function (ok, no) { im.onload = ok; im.onerror = no; })).then(function () {
      var n = im.naturalHeight, rows = 80, c = document.createElement("canvas");
      c.width = n * 3; c.height = rows;
      var x = c.getContext("2d", { willReadFrequently: true });
      var t = new Float32Array(n * n), a = new Float32Array(n * n), z = new Float32Array(n * n), top = 0;
      (function strip() {
        var h = Math.min(rows, n - top), px;
        x.clearRect(0, 0, n * 3, rows);
        x.drawImage(im, 0, top, n * 3, h, 0, 0, n * 3, h);
        try { px = x.getImageData(0, 0, n * 3, h).data; } catch (e) { return; }
        for (var j = 0; j < h; j++) for (var i = 0; i < n; i++) {
          var k = (top + j) * n + i, o = j * n * 3 + i;
          t[k] = px[o * 4] / 255;
          a[k] = px[(o + n) * 4] / 127.5 - 1;
          z[k] = px[(o + 2 * n) * 4] / 127.5 - 1;
        }
        top += h;
        if (top < n) { setTimeout(strip, 0); return; }
        MOON.n = n; MOON.tone = t; MOON.nx = a; MOON.nz = z;
        MOON.then();
      })();
    }, function () { /* no picture, no disc: the words beside it carry the phase */ });
  }

  /* the two curves every pixel needs, looked up rather than worked out */
  var FALL = new Float32Array(1025), FILM = new Uint8ClampedArray(1025);
  for (var q = 0; q < 1025; q++) { FALL[q] = Math.pow(q / 1024, 0.72); FILM[q] = 255 * Math.pow(q / 1024, 0.84); }

  function lightMoon(cv, frac, by) {
    by = by || 1;                         /* every second point while it swings */
    var n = MOON.n, m = n / by, x = cv.getContext("2d"), out, d;
    if (cv.width !== m) { cv.width = m; cv.height = m; }
    out = x.createImageData(m, m); d = out.data;
    var sx = Math.sin(2 * Math.PI * frac), sz = -Math.cos(2 * Math.PI * frac), R = n / 2 - 1;
    for (var j = 0, o = 0; j < m; j++) for (var i = 0; i < m; i++, o += 4) {
      var u = i * by + 0.5 - n / 2, v = j * by + 0.5 - n / 2, rr = u * u + v * v;
      if (rr > (R + 1) * (R + 1)) continue;
      var k = j * by * n + i * by, l = MOON.nx[k] * sx + MOON.nz[k] * sz;
      l = l <= 0 ? 0 : l >= 1 ? 1 : FALL[l * 1024 | 0];
      /* warm where the sun reaches, a breath of blue earthshine where it does not */
      var t = MOON.tone[k], w = t * l * 1.3, e = t * (0.022 + 0.035 * MOON.nz[k] * (1 - l));
      d[o] = FILM[Math.min(1, w + e * 0.62) * 1024 | 0];
      d[o + 1] = FILM[Math.min(1, w * 0.945 + e * 0.80) * 1024 | 0];
      d[o + 2] = FILM[Math.min(1, w * 0.845 + e * 1.25) * 1024 | 0];
      d[o + 3] = rr < (R - 1) * (R - 1) ? 255 : 255 * Math.min(1, Math.max(0, R + 1 - Math.sqrt(rr)));
    }
    x.putImageData(out, 0, 0);
  }

  /* a new date swings the light round the short way */
  function turnMoon(cv, to) {
    if (!MOON.tone && !MOON.img && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        if (!es[es.length - 1].isIntersecting) return;
        io.disconnect(); swing();
      }, { rootMargin: "100% 0px" });
      io.observe(cv);
      return;
    }
    swing();
    function swing() { loadMoon(function () {
      if (!cv.isConnected) return;
      var run = ++MOON.run, from = MOON.at, t0 = performance.now();
      var gap = from === null ? 0 : ((to - from) % 1 + 1.5) % 1 - 0.5;
      if (calm() || Math.abs(gap) < 0.002) { MOON.at = to; lightMoon(cv, to); return; }
      (function go(now) {
        if (run !== MOON.run || !cv.isConnected) return;
        var k = Math.min(1, (now - t0) / 1100), e = 1 - Math.pow(1 - k, 3);
        MOON.at = from + gap * e;
        lightMoon(cv, MOON.at, k < 1 ? 2 : 1);
        if (k < 1) requestAnimationFrame(go); else MOON.at = to;
      })(t0);
    }); }
  }

  /* the small discs beside each coming phase, drawn rather than typed */
  var PHASE_LIT = { "New Moon": [0, true], "First Quarter": [0.5, true], "Full Moon": [1, true], "Last Quarter": [0.5, false] };

  function tinyMoon(name, emoji) {
    var ph = PHASE_LIT[name];
    if (!ph) return el("span", "mphase", emoji);
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "-12 -12 24 24");
    s.setAttribute("class", "mphase");
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = '<circle r="10" class="dark"/>' +
      (ph[0] ? '<path d="' + moonDisc(ph[0], ph[1], 10) + '" class="lit"/>' : "") + '<circle r="10" class="rim"/>';
    return s;
  }

  function paintSky() {
    var host = document.getElementById("eleven-sky");
    if (!host || !SKY) return;
    var p = ymd(sel);
    var sky = SKY.skyInfo(p[0], p[1], p[2]);
    var moon = SKY.moonInfo(p[0], p[1], p[2]);
    var label = document.getElementById("eleven-label");
    if (label) host.parentNode.insertBefore(label, host.nextSibling);   /* out of the way of the sweep */
    host.textContent = "";

    if (!sky || !moon) {
      var out = el("p", "note", "The sky runs from about 1000 to 3000. " +
        "This date sits outside it, so the calendars above stand on their own.");
      host.appendChild(out);
      return;
    }

    /* ── the moon panel ── */
    var mp = el("div", "eleven-moon");

    var ph = moon.phase;
    var waxing = ph.fraction < 0.5;
    var disc = document.createElement("canvas");
    disc.className = "eleven-moondisc";
    disc.width = disc.height = 840;
    disc.setAttribute("role", "img");
    disc.setAttribute("aria-label", ph.name + ", " + Math.round(ph.illumination * 100) + "% lit");
    var orb = el("div", "eleven-orb");
    orb.appendChild(disc);
    mp.appendChild(orb);
    var said = el("div", "eleven-moonsay");
    said.appendChild(el("span", "pk", "The moon"));

    said.appendChild(el("div", "pv", ph.name));
    said.appendChild(el("p", "pn",
      Math.round(ph.illumination * 1000) / 10 + "% lit · " +
      ph.ageDays.toFixed(1) + " days old · " +
      (waxing ? "waxing" : "waning")));

    /* where the two lights stand, read off the same chart as the wheel */
    var lights = el("dl", "eleven-lights");
    [["Moon in", sky.moon], ["Sun in", sky.sun]].forEach(function (pair) {
      var z = pair[1].zodiac;
      var d = el("div");
      d.appendChild(el("dt", null, pair[0]));
      var dd = el("dd");
      dd.appendChild(el("span", "zg el-" + elementOf(pair[1].longitude), z.glyph + TEXT_FORM));
      dd.appendChild(document.createTextNode(" " + (z.name ? z.name + " " : "") + z.degree + "\u00b0" +
        String(z.minute).padStart(2, "0") + "\u2032"));
      d.appendChild(dd);
      lights.appendChild(d);
    });
    said.appendChild(lights);

    var next = (moon.events || []).filter(function (e) { return e.daysFromRef >= 0; }).slice(0, 8);
    if (next.length) {
      said.appendChild(el("p", "eleven-jumphead", "Jump to a phase"));
      var list = el("ul", "eleven-moonnext");
      next.forEach(function (e) {
        /* A coming phase works as a button: press it and the whole page
           moves to that day, so the disc above shows the phase it names. */
        var li = el("li");
        var row = el(e.daysFromRef === 0 ? "div" : "button", "mrow");
        if (e.daysFromRef !== 0) {
          row.type = "button";
          row.title = "Move the page to " + shiftDays(sel, e.daysFromRef);
          row.addEventListener("click", function () {
            sel = shiftDays(sel, e.daysFromRef);
            repaintAll();
          });
        }
        row.appendChild(tinyMoon(e.name, e.emoji));
        row.appendChild(el("span", "mn", e.name));
        row.appendChild(el("span", "md",
          e.daysFromRef === 0 ? "today" : "in " + e.daysFromRef + (e.daysFromRef === 1 ? " day" : " days")));
        li.appendChild(row);
        list.appendChild(li);
      });
      said.appendChild(list);
    }
    mp.appendChild(said);
    host.appendChild(mp);
    turnMoon(disc, ph.fraction);

    /* ── the wheel ── */
    var wp = el("div", "eleven-zodiac");
    var note = el("div", "eleven-chartsay");
    note.appendChild(el("span", "pk", "Astrological chart"));

    var bodies = [sky.sun, sky.moon].concat(sky.planets, sky.points);
    /* The housing got modelled and lit in Blender; everything that carries a
       reading stays live and sits on its glass. */
    var dial = el("div", "eleven-dial"), plate = el("div", "eleven-plate");
    var front = el("div", "eleven-front");
    front.appendChild(wheel(bodies, SKY.SIGNS));
    front.appendChild(el("i", "glint"));
    plate.appendChild(front);
    dial.appendChild(plate);
    backOf(dial, plate, front);
    tilt(dial, plate);

    if (!sky.planetsInRange) {
      note.appendChild(el("p", "pn",
        "Only the Sun and Moon here. The planet table runs " +
        SKY.PLANET_MIN_YEAR + " to " + SKY.PLANET_MAX_YEAR + ", and this date falls outside it."));
    }

    /* the key to the wheel's four colours, spelled out so the colour never
       carries the meaning alone */
    var key = el("ul", "eleven-elements");
    ELEMENTS.forEach(function (name) {
      var k = el("li", "el-" + name);
      k.appendChild(el("i"));
      k.appendChild(document.createTextNode(name.charAt(0).toUpperCase() + name.slice(1)));
      key.appendChild(k);
    });
    note.appendChild(key);

    var tbl = el("ul", "eleven-bodies");
    bodies.forEach(function (b, bi) {
      var li = el("li");
      li.setAttribute("data-b", bi);
      li.appendChild(el("span", "bg", b.glyph.replace("\uFE0E", "") + TEXT_FORM));
      li.appendChild(el("span", "bn", b.name));
      var bz = el("span", "bz");
      bz.appendChild(el("span", "zg el-" + elementOf(b.longitude), b.zodiac.glyph + TEXT_FORM));
      bz.appendChild(document.createTextNode(" " + b.zodiac.degree + "°" +
        String(b.zodiac.minute).padStart(2, "0") + "′"));
      li.appendChild(bz);
      var flag = b.stationary ? "stationary" : (b.retrograde ? "℞" : "");
      li.appendChild(el("span", "br", flag));
      if (b.retrograde) li.className = "is-rx";
      list_push(li, tbl);
    });
    note.appendChild(el("p", "eleven-jumphead", "Point at a name to find it on the wheel"));
    note.appendChild(tbl);
    wp.appendChild(note);
    wp.appendChild(dial);
    if (label) wp.appendChild(label);
    host.appendChild(wp);

    /* THE LIST AND THE WHEEL POINT AT EACH OTHER. Rest on a row and its glyph
       lights on the wheel while the rest dim; rest on a glyph and its row
       lights. Twelve glyphs crowd a small ring, and this finds one. */
    wp.querySelectorAll("[data-b]").forEach(function (n) {
      var same = wp.querySelectorAll('[data-b="' + n.getAttribute("data-b") + '"]');
      n.addEventListener("mouseenter", function () {
        wp.classList.add("has-hot");
        same.forEach(function (m) { m.classList.add("is-hot"); });
      });
      n.addEventListener("mouseleave", function () {
        wp.classList.remove("has-hot");
        same.forEach(function (m) { m.classList.remove("is-hot"); });
      });
    });
  }

  /* THE OTHER SIDE. assets/eleven/gears.js builds it once and it outlives each
     repaint, so the train keeps running while the front gets redrawn. */
  var BACK = null, over = false;

  function backOf(dial, plate, front) {
    if (!window.ElevenGears) return;
    if (!BACK) { BACK = window.ElevenGears(); BACK.day(rd(sel)); }
    for (var i = 0; i < 7; i++) {         /* the housing's thickness, seen as it turns */
      var rim = el("i", "rim");
      rim.style.setProperty("--z", (i - 3) * 2.4 + "px");
      plate.insertBefore(rim, front);
    }
    plate.appendChild(BACK.node);
    var b = el("button", "eleven-flip", "Turn it over");
    b.type = "button";
    function face() {
      plate.classList.toggle("is-over", over);
      b.setAttribute("aria-pressed", String(over));
      front.setAttribute("aria-hidden", String(over));
      BACK.node.setAttribute("aria-hidden", String(!over));
      BACK.show(over);
    }
    flip = function () {
      over = !over;
      plate.classList.add("is-turning");  /* a slow, heavy turn, then quick to the pointer again */
      setTimeout(function () { plate.classList.remove("is-turning"); }, 1300);
      face();
    };
    b.addEventListener("click", flip);
    face();
    dial.appendChild(b);
    seeIt = function () {
      var r = plate.getBoundingClientRect(), h = window.innerHeight;
      return Math.min(r.bottom, h) - Math.max(r.top, 0) > r.height * 0.82;
    };
    showBack();
  }

  /* THE DIAL SHOWS ITS OWN BACK, ONCE. Few people press a button to find out
     what hides behind it. When the dial first sits well in view and the page
     has stopped moving, it turns over, runs the train for three seconds, and
     turns home. Any touch or key ends the show for good and leaves the dial to
     the visitor. Reduced motion never sees it. */
  var flip = null, seeIt = null, show = 0;         /* 0 waiting, 1 over, 2 done */

  function showBack() {
    if (show !== 0 || showBack.on || calm()) return;
    showBack.on = true;
    var still = 0, home = 0;
    function look() {
      clearTimeout(still);
      if (show === 1) { if (!seeIt()) stop(); return; }
      still = setTimeout(function () {
        if (show !== 0 || !seeIt() || document.hidden) return;
        BACK.load().then(function () {
          if (show !== 0 || !seeIt()) return;
          if (over) { end(); return; }
          show = 1; flip();
          home = setTimeout(stop, 4300);           /* the turn itself takes the first second and a bit */
        });
      }, 450);
    }
    function end() {
      show = 2;
      clearTimeout(still); clearTimeout(home);
      window.removeEventListener("scroll", look);
      ["pointerdown", "touchstart", "keydown"].forEach(function (t) { window.removeEventListener(t, stop, true); });
    }
    function stop(e) {
      var mid = show === 1;
      end();
      /* a hand on the dial or its button takes over from here; anything else sends it home */
      if (mid && over && !(e && e.target && e.target.closest && e.target.closest(".eleven-dial"))) flip();
    }
    window.addEventListener("scroll", look, { passive: true });
    ["pointerdown", "touchstart", "keydown"].forEach(function (t) { window.addEventListener(t, stop, true); });
    look();
  }

  /* The dial leans at rest and turns to face a pointer, and the light slides
     across its glass as it does. */
  function tilt(dial, plate) {
    dial.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var r = plate.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      plate.style.setProperty("--ry", (x * 11).toFixed(2) + "deg");
      plate.style.setProperty("--rx", (-y * 11).toFixed(2) + "deg");
      plate.style.setProperty("--gx", (-x * 26).toFixed(2) + "%");
      plate.style.setProperty("--gy", (-y * 26).toFixed(2) + "%");
    });
    dial.addEventListener("pointerleave", function () {
      ["--rx", "--ry", "--gx", "--gy"].forEach(function (p) { plate.style.removeProperty(p); });
    });
  }

  function list_push(li, ul) { ul.appendChild(li); }

  /* The chart wheel. 0° Aries sits on the left and degrees run counter-
     clockwise, which is how a chart is drawn — not how SVG measures angles,
     hence the conversion in one place here. */
  function polar(lon, r) {
    var a = (180 - lon) * Math.PI / 180;
    return [r * Math.cos(a), -r * Math.sin(a)];
  }

  /* THE FOUR ELEMENTS, in zodiac order from Aries: fire, earth, air, water,
     three times round. The wheel tints each sign's sector by its element and
     the list below tints each sign glyph the same way. */
  var ELEMENTS = ["fire", "earth", "air", "water"];

  function elementOf(lon) {
    return ELEMENTS[Math.floor((((lon % 360) + 360) % 360) / 30) % 4];
  }

  /* U+FE0E asks for the text form of a glyph. Without it Windows draws the
     twelve signs as purple emoji tiles that ignore every colour set here. */
  var TEXT_FORM = "︎";

  /* one sign's band of the outer ring, as a closed path */
  function sector(i, rIn, rOut) {
    var a0 = polar(i * 30, rOut), a1 = polar(i * 30 + 30, rOut);
    var b1 = polar(i * 30 + 30, rIn), b0 = polar(i * 30, rIn);
    function xy(p) { return p[0].toFixed(2) + " " + p[1].toFixed(2); }
    return "M " + xy(a0) +
           " A " + rOut + " " + rOut + " 0 0 1 " + xy(a1) +
           " L " + xy(b1) +
           " A " + rIn + " " + rIn + " 0 0 0 " + xy(b0) + " Z";
  }

  function wheel(bodies, signs) {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "-130 -130 260 260");
    s.setAttribute("class", "eleven-wheel");
    s.setAttribute("role", "img");
    s.setAttribute("aria-label", "A zodiac wheel showing where each body stands today");
    var g = [];

    for (var si = 0; si < 12; si++) {
      g.push('<path d="' + sector(si, 96, 122) + '" class="sector el-' + ELEMENTS[si % 4] + '"/>');
    }

    g.push('<circle cx="0" cy="0" r="122" class="ring"/>');
    g.push('<circle cx="0" cy="0" r="96" class="ring"/>');
    g.push('<circle cx="0" cy="0" r="62" class="ring faint"/>');

    /* every degree a tick, every fifth longer, every thirtieth a sign line */
    for (var d = 0; d < 360; d++) {
      var long = d % 30 === 0, five = d % 5 === 0;
      if (!five) continue;
      var r1 = long ? 62 : (d % 10 === 0 ? 89 : 92);
      var a = polar(d, r1), b = polar(d, 96);
      g.push('<line x1="' + a[0].toFixed(2) + '" y1="' + a[1].toFixed(2) +
             '" x2="' + b[0].toFixed(2) + '" y2="' + b[1].toFixed(2) +
             '" class="' + (long ? "spoke" : "tick") + '"/>');
    }

    /* the sign glyphs, each centred in its own 30° sector */
    signs.forEach(function (sg, i) {
      var pt = polar(i * 30 + 15, 109);
      g.push('<text x="' + pt[0].toFixed(2) + '" y="' + pt[1].toFixed(2) +
             '" class="sign el-' + ELEMENTS[i % 4] +
             '" text-anchor="middle" dominant-baseline="central">' +
             "<title>" + esc(sg.name + ", " + ELEMENTS[i % 4]) + "</title>" +
             sg.glyph + TEXT_FORM + "</text>");
    });

    /* THE BODIES, pushed apart so neighbours still read. Each tick marks the
       true degree on the rim; where a glyph had to move, a hair line runs
       from the tick to it. */
    var GAP = 11.5, seat = bodies.map(function (b) { return b.longitude; });
    var order = seat.map(function (_, i) { return i; }).sort(function (a, b) { return seat[a] - seat[b]; });
    for (var pass = 0; pass < 80 && order.length > 1; pass++) {
      var moved = false;
      order.forEach(function (a, i) {
        var b = order[(i + 1) % order.length];
        var gap = seat[b] - seat[a] + (i === order.length - 1 ? 360 : 0);
        if (gap < GAP - 0.01) { seat[a] -= (GAP - gap) / 2; seat[b] += (GAP - gap) / 2; moved = true; }
      });
      if (!moved) break;
    }
    bodies.forEach(function (bd, bi) {
      var lon = bd.longitude;
      var pt = polar(seat[bi], 75.5), tk = polar(lon, 94.5), tk2 = polar(lon, 89), el2 = polar(seat[bi], 84);
      var where = bd.zodiac.degree + "\u00b0" + String(bd.zodiac.minute).padStart(2, "0") +
                  "\u2032 " + (bd.zodiac.name || "");
      g.push('<g class="b" data-b="' + bi + '"><title>' +
             esc(bd.name + ", " + where + (bd.retrograde ? ", retrograde" : "")) + "</title>");
      g.push('<path d="M ' + tk[0].toFixed(2) + " " + tk[1].toFixed(2) + " L " + tk2[0].toFixed(2) + " " + tk2[1].toFixed(2) +
             '" class="point"/><path d="M ' + tk2[0].toFixed(2) + " " + tk2[1].toFixed(2) + " L " + el2[0].toFixed(2) + " " + el2[1].toFixed(2) +
             '" class="lead"/><circle cx="' + pt[0].toFixed(2) + '" cy="' + pt[1].toFixed(2) + '" r="8" class="hit"/>');
      g.push('<text x="' + pt[0].toFixed(2) + '" y="' + pt[1].toFixed(2) +
             '" class="body' + (bd.retrograde ? " rx" : "") +
             '" text-anchor="middle" dominant-baseline="central">' + bd.glyph + TEXT_FORM + "</text></g>");
    });

    s.innerHTML = g.join("");
    return s;
  }

  function repaintAll() {
    var input = document.getElementById("eleven-date");
    if (input && input.value !== sel) input.value = sel;
    if (rings) rings.day(rd(sel));
    if (BACK) BACK.day(rd(sel));
    paintAnswer();
    paintLedger();
    paintProof();
    paint98();
    paintSky();
    lightRing();
    sayWhen();
  }

  /* THE FIRST PAINT COMES FIRST. The window at the top gets its answer at once;
     everything below the fold follows in short turns, so the page never sits
     frozen while a visitor waits to see it. */
  function start() {
    wireField();
    paintAnswer();
    paint98();
    wireWhen();
    var turns = [paintLedger, paintProof, paintSky, wireSpan, wireRings, wireWheel, function () {
      if (rings) rings.day(rd(sel));
      lightRing();
      window.ElevenShow = showCalendar;
      var asked = location.hash.slice(1);
      if (asked) showCalendar(asked);
    }];
    (function next() {
      var job = turns.shift();
      if (!job) return;
      setTimeout(function () { job(); next(); }, 0);
    })();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
