/* ─── THE POETRY TAB ───────────────────────────────────────────────────────
   Renders data/poetry.json and nothing else; if `poems` is empty the page
   keeps its waiting line and none of this draws. That file is written by
   `python scripts/poetry-curate.py --publish` in the hub repo. Nothing
   reaches it by hand and the private fields never travel — the hub's
   projects/poetry/README.md says which, and poetry-curate.py's PUBLIC list
   enforces it upstream of here.

   Replaced the chronology rail and facet bar on 2026-11-02, when the verse
   actually arrived and the shape of it became knowable. Two things now:

     the dial   a spiral, one loop per year, winding INWARD — 2021 at the rim,
                2026 at the centre. Inward on purpose: 2021 alone holds nearly
                half the pieces and wants the circumference. Angle is position
                in the year, so a season keeps a fixed bearing across five
                loops. Dotted stretches are months he kept nothing from; that
                negative space is the point, not an artefact. The animated
                layer is a SEPARATE svg behind the interactive one, drawn once
                and never touched, so a click never restarts a 7-minute turn.

     the book   28 chapters, which were the journal notes, shut by default.
                One poem opens at a time, with its verse, its photograph where
                one exists, and the reviewed note behind the "?".
───────────────────────────────────────────────────────────────────────────*/
(function () {
  "use strict";

  var SEASONS = [["spring", "Spring"], ["summer", "Summer"],
                 ["autumn", "Autumn"], ["winter", "Winter"]];
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
             "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MOOD_FACE = { happy: "sat-smile", sad: "sat-done-for" };
  var QUIET_MONTHS = 3;
  var CX = 300, CY = 300, ROUT = 252, RIN = 62;

  var POEMS = [], CHAPTERS = [], PAIRS = [], MOODS = {}, SILENCES = [], ERA = null;
  var season = null, sel = null, lastPick = {};

  /* Phones: no hover, and a fingertip covers several dots at once. */
  function mq(q) { return !!(window.matchMedia && window.matchMedia(q).matches); }
  var NOHOVER = mq("(hover: none)");
  var REACH = 22; /* px a finger may miss by */
  function touchy(e) {
    return e.pointerType === "touch" || e.pointerType === "pen" || mq("(pointer: coarse)");
  }
  /* Nearest dot or season label to a tap, by distance to its edge; a dimmed
     dot yields to a lit one. Inside a dot counts as zero and ties go to the
     later (topmost) one, so a tap on a dot picks what a click would. Mouse
     clicks never come here. */
  function nearest(dial, x, y) {
    var best = null, bd = REACH;
    Array.prototype.forEach.call(dial.querySelectorAll(".front .pp-dot, .front .pp-slab"),
      function (el) {
        var r = el.getBoundingClientRect(), d;
        if (el.classList.contains("pp-dot")) {
          /* the tap areas overlap inside a cluster, so the closest centre wins */
          d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
          if (el.classList.contains("dim")) { d += 8; }
        } else {
          d = Math.hypot(Math.max(r.left - x, 0, x - r.right),
                         Math.max(r.top - y, 0, y - r.bottom));
        }
        if (d <= bd) { bd = d; best = el; }
      });
    return best;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  /* each line of verse gets its own box, so a line too long for a phone hangs
     its overflow inward and never passes for a break he made */
  function lines(t) {
    return String(t).split("\n").map(function (l) {
      return '<span class="' + (l.length < 90 ? "l" : "l long") + '">' + esc(l) + "\n</span>";
    }).join("");
  }
  /* something kept between the pages: what that season let fall */
  function pressed(se, cls) {
    return '<img class="pp-press ' + cls + ' is-' + se + '" src="assets/props/poetry-' + se + '.webp" width="1000" height="1000" alt="" aria-hidden="true" loading="lazy" decoding="async">';
  }
  function T(iso) { return new Date(iso + "T00:00:00Z").getTime(); }
  function months(a, b) { return Math.round((T(b) - T(a)) / 2629800000); }
  function pretty(iso) {
    var p = iso.split("-");
    return MON[+p[1] - 1] + " " + (+p[2]) + ", " + p[0];
  }
  function shortd(iso) {
    var p = iso.split("-");
    return MON[+p[1] - 1] + " ’" + p[0].slice(2);
  }
  function cvar(name) {
    return getComputedStyle(document.documentElement)
             .getPropertyValue("--pp-" + name).trim() || "#888";
  }
  function count(k) {
    return POEMS.filter(function (p) { return p.season === k; }).length;
  }

  /* ── the spiral ───────────────────────────────────────────────────────── */
  function yearFrac(iso) {
    var p = iso.split("-").map(Number);
    return (((p[1] - 3 + 12) % 12) + (p[2] - 1) / 31) / 12;
  }
  function polar(iso, t0, t1) {
    var prog = (T(iso) - t0) / (t1 - t0);
    var r = ROUT - (ROUT - RIN) * prog;
    var a = (yearFrac(iso) * 360 - 90) * Math.PI / 180;
    return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
  }
  /* seeded, so the debris does not shimmer every time the dial redraws */
  function rng(seed) {
    return function () {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  var DEBRIS = (function () {
    var r = rng(20210402), out = [], i, ang, rad, q;
    for (i = 0; i < 320; i++) {
      ang = r() * Math.PI * 2;
      rad = RIN + 10 + Math.pow(r(), 0.62) * (ROUT + 18 - RIN - 10);
      q = Math.floor(((((ang * 180 / Math.PI + 90) % 360) + 360) % 360) / 90);
      out.push({ x: CX + rad * Math.cos(ang), y: CY + rad * Math.sin(ang),
                 r: 0.4 + r() * 1.5, k: SEASONS[q][0], o: 0.10 + r() * 0.30 });
    }
    return out;
  })();

  /* The whole spiral as one continuous path, used only by the falling motes.
     The data's own line is drawn separately in front, broken at the silences. */
  function spiralPath(t0, t1) {
    var d = "", i, pt;
    for (i = 0; i <= 420; i++) {
      pt = polar(new Date(t0 + (t1 - t0) * (i / 420)).toISOString().slice(0, 10), t0, t1);
      d += (i ? " L " : "M ") + pt[0].toFixed(1) + " " + pt[1].toFixed(1);
    }
    return d;
  }

  function backdrop(t0, t1) {
    var s = '<svg class="back" viewBox="-34 -30 668 662" aria-hidden="true">';
    s += '<defs><radialGradient id="pp-fade">' +
         '<stop offset="18%" stop-color="#fff" stop-opacity="0"/>' +
         '<stop offset="78%" stop-color="#fff" stop-opacity="1"/>' +
         '<stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
         '<mask id="pp-softmask"><circle cx="' + CX + '" cy="' + CY + '" r="' + (ROUT + 20) +
         '" fill="url(#pp-fade)"/></mask>' +
         /* the quadrants have no edges of their own; this is what makes them weather */
         '<filter id="pp-nebula" x="-14%" y="-14%" width="128%" height="128%">' +
         '<feGaussianBlur stdDeviation="19"/></filter>' +
         '<radialGradient id="pp-eh">' +
         '<stop offset="48%" stop-color="var(--pp-horizon)" stop-opacity="1"/>' +
         '<stop offset="100%" stop-color="var(--pp-horizon)" stop-opacity="0"/>' +
         '</radialGradient></defs>';
    s += '<g class="pp-wedges" mask="url(#pp-softmask)" opacity="var(--pp-wedge)">' +
         '<g filter="url(#pp-nebula)">';
    SEASONS.forEach(function (sn, i) {
      /* overlapping past 90 degrees, so neighbours bleed into one another */
      var a0 = (i * 90 - 90 - 13) * Math.PI / 180,
          a1 = ((i + 1) * 90 - 90 + 13) * Math.PI / 180, R = ROUT + 26;
      s += '<path class="s-' + sn[0] + '" d="M ' + CX + ' ' + CY +
           ' L ' + (CX + R * Math.cos(a0)).toFixed(1) + ' ' + (CY + R * Math.sin(a0)).toFixed(1) +
           ' A ' + R + ' ' + R + ' 0 0 1 ' + (CX + R * Math.cos(a1)).toFixed(1) + ' ' +
           (CY + R * Math.sin(a1)).toFixed(1) + ' Z" fill="' + cvar(sn[0]) + '"/>';
    });
    s += '</g></g>';
    /* the field. Each mote's pulse is delayed by how far out it sits, so the
       swell reads as one ripple travelling through them rather than 320 twitches. */
    s += '<g class="pp-debris" mask="url(#pp-softmask)" opacity="var(--pp-debris)">';
    DEBRIS.forEach(function (d) {
      var dist = Math.sqrt((d.x - CX) * (d.x - CX) + (d.y - CY) * (d.y - CY));
      var delay = -((dist - RIN) / (ROUT - RIN)) * 5.2;
      s += '<circle class="s-' + d.k + '" style="--o:' + d.o.toFixed(2) +
           ';--d:' + delay.toFixed(2) + 's" cx="' + d.x.toFixed(1) + '" cy="' +
           d.y.toFixed(1) + '" r="' + d.r.toFixed(2) + '" fill="' + cvar(d.k) + '"/>';
    });
    s += '</g>';
    /* three motes running the spiral inward, which is the only direction it goes */
    var dpath = spiralPath(t0, t1);
    s += '<g class="pp-stream" mask="url(#pp-softmask)">';
    [0, 1, 2].forEach(function (n) {
      s += '<path class="pp-mote m' + n + '" d="' + dpath + '" pathLength="1000" ' +
           'fill="none" stroke="var(--pp-gold)" stroke-linecap="round"/>';
    });
    s += "</g>";
    /* the centre. The spiral stops at r=62, so nothing ever crosses it. */
    s += '<circle cx="' + CX + '" cy="' + CY + '" r="44" fill="url(#pp-eh)"/>' +
         '<circle cx="' + CX + '" cy="' + CY + '" r="22" fill="var(--pp-horizon)" ' +
         'stroke="var(--pp-gold)" stroke-width="1.2" stroke-opacity=".55"/>' +
         '<text class="pp-ehlab" x="' + CX + '" y="' + (CY + 48) + '" text-anchor="middle" ' +
         'fill="var(--pp-gold)">DA’AT</text>';
    return s + "</svg>";
  }

  /* The spiral starts on 1 March of the first year, not at the first poem, so every
     year label lands on the same ray straight up. It opens with a few empty weeks;
     that costs nothing and buys a readable axis. */
  function span() {
    var y0 = +POEMS[0].date.slice(0, 4);
    var t0 = T(y0 + "-03-01");
    if (t0 > T(POEMS[0].date)) { t0 = T((y0 - 1) + "-03-01"); }
    return [t0, T(POEMS[POEMS.length - 1].date)];
  }

  function drawDial() {
    var sp = span(), t0 = sp[0], t1 = sp[1];
    var s = '<svg class="front" viewBox="-34 -30 668 662" role="img" aria-label="' +
      'A spiral of ' + POEMS.length + ' poems. One loop is one year, winding inward from the ' +
      'first year at the rim toward a dark centre at the last. Position around each loop is the ' +
      'time of year, so every season keeps a fixed bearing. Dotted stretches are months with ' +
      'nothing written.">';
    /* No spokes. The quadrants are weather in the backdrop, not compartments. */
    /* the guide, broken wherever he stopped writing */
    var run = [], runSilent = null, i, ms, pt, quiet;
    function flush() {
      if (run.length > 1) {
        s += '<polyline class="' + (runSilent ? "pp-silent" : "pp-guide") +
             '" points="' + run.join(" ") + '"/>';
      }
    }
    for (i = 0; i <= 900; i++) {
      ms = t0 + (t1 - t0) * (i / 900);
      pt = polar(new Date(ms).toISOString().slice(0, 10), t0, t1);
      quiet = SILENCES.some(function (v) { return ms > v.a && ms < v.b; });
      if (runSilent === null) { runSilent = quiet; }
      if (quiet !== runSilent) {
        run.push(pt[0].toFixed(1) + "," + pt[1].toFixed(1));
        flush(); run = []; runSilent = quiet;
      }
      run.push(pt[0].toFixed(1) + "," + pt[1].toFixed(1));
    }
    flush();
    SILENCES.filter(function (v) { return v.g >= 6; }).forEach(function (v) {
      var p = polar(new Date((v.a + v.b) / 2).toISOString().slice(0, 10), t0, t1);
      var ang = Math.atan2(p[1] - CY, p[0] - CX);
      s += '<text class="pp-sillab" data-x="' + p[0].toFixed(1) + '" data-y="' + p[1].toFixed(1) + '" x="' + (p[0] + 13 * Math.cos(ang)).toFixed(1) +
           '" y="' + (p[1] + 13 * Math.sin(ang) + 3).toFixed(1) +
           '" text-anchor="middle">' + v.g + ' mo</text>';
    });
    SEASONS.forEach(function (sn, i) {
      var a = ((i * 90) + 45 - 90) * Math.PI / 180, rr = ROUT + 30, act = (season === sn[0]);
      s += '<text class="pp-slab" data-x="' + (CX + rr * Math.cos(a)).toFixed(0) + '" data-y="' + (CY + rr * Math.sin(a)).toFixed(0) + '" data-season="' + sn[0] + '" tabindex="0" role="button" ' +
           'aria-pressed="' + act + '" x="' + (CX + rr * Math.cos(a)).toFixed(0) +
           '" y="' + (CY + rr * Math.sin(a) + 4).toFixed(0) + '" text-anchor="middle" fill="' +
           (act ? cvar(sn[0]) : "var(--pp-soft)") + '" style="font-weight:' +
           (act ? 500 : 400) + '">' + sn[1] + "</text>";
    });
    /* every year on the same ray, the first one included */
    var y, iso, p;
    for (y = +POEMS[0].date.slice(0, 4);
         y <= +POEMS[POEMS.length - 1].date.slice(0, 4); y++) {
      iso = y + "-03-01";
      if (T(iso) < t0 || T(iso) > t1) { continue; }
      p = polar(iso, t0, t1);
      var pin = ' data-x="' + p[0].toFixed(1) + '" data-y="' + p[1].toFixed(1) + '"';
      s += '<circle' + pin + ' cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) +
           '" r="2" fill="var(--pp-soft)"/><text class="pp-ylab"' + pin + ' x="' +
           (p[0] + 7).toFixed(1) + '" y="' + (p[1] - 5).toFixed(1) + '">' + y + "</text>";
    }
    /* The era boundary: one small lens set across the loop, and a footnote in
       the corner that wears the same lens and says what it means. */
    if (ERA && T(ERA) > t0 && T(ERA) < t1) {
      var ep = polar(ERA, t0, t1);
      var edeg = Math.atan2(ep[1] - CY, ep[0] - CX) * 180 / Math.PI;
      s += '<ellipse class="pp-eralens" data-x="' + ep[0].toFixed(1) + '" data-y="' + ep[1].toFixed(1) + '" cx="' + ep[0].toFixed(1) + '" cy="' + ep[1].toFixed(1) +
           '" rx="12" ry="4.6" transform="rotate(' + edeg.toFixed(1) + " " +
           ep[0].toFixed(1) + " " + ep[1].toFixed(1) + ')"/>' +
           '<ellipse class="pp-eralens" cx="-11" cy="613.5" rx="9" ry="3.6" ' +
           'transform="rotate(-24 -11 613.5)"/>' +
           '<text class="pp-eralab" x="5" y="617">Generative AI is born</text>';
    }
    POEMS.forEach(function (q) {
      var pt2 = spot(q, t0, t1);
      var r = 2 + Math.min(5, Math.sqrt(+q.lines || 1) * 0.75);
      var on = (season === null || q.season === season);
      s += '<circle class="pp-dot' + (on ? "" : " dim") + (sel === q.slug ? " sel" : "") +
           '" data-x="' + pt2[0].toFixed(1) + '" data-y="' + pt2[1].toFixed(1) + '" data-s="' + q.slug + '" tabindex="0" role="button" cx="' + pt2[0].toFixed(1) +
           '" cy="' + pt2[1].toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + cvar(q.season) +
           '" fill-opacity=".88" aria-label="' + esc(q.title) + ', ' + pretty(q.date) +
           '"><title>' + esc(q.title) + " · " + q.lines + " lines</title></circle>";
    });
    var dial = document.getElementById("poem-dial");
    raiseSky(dial, t0, t1);
    if (!sky && !dial.querySelector(".back")) {
      dial.insertAdjacentHTML("afterbegin", backdrop(t0, t1));
    }
    if (sky) {
      s += '<text class="pp-ehlab" data-x="' + CX + '" data-y="' + CY + '" x="' + CX + '" y="' + (CY - 15) +
           '" text-anchor="middle">DA’AT</text>';
    }
    var old = dial.querySelector(".front");
    if (old) { old.outerHTML = s + "</svg>"; }
    else { dial.insertAdjacentHTML("beforeend", s + "</svg>"); }
    if (season) { dial.setAttribute("data-season", season); }
    else { dial.removeAttribute("data-season"); }
    pinned = Array.prototype.map.call(dial.querySelectorAll(".front [data-x]"), function (n) {
      return { n: n, x: +n.getAttribute("data-x"), y: +n.getAttribute("data-y"),
               c: n.tagName === "circle", r: +n.getAttribute("r") };
    });
    /* the era's lens already carries a turn, so it rides inside a group */
    pinned.forEach(function (o) {
      if (o.n.tagName !== "ellipse") { return; }
      var g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      o.n.parentNode.insertBefore(g, o.n); g.appendChild(o.n); o.n = g;
    });
    if (sky) { sky.refresh(); }
  }

  /* ── the spiral in the round ───────────────────────────────────────────
     The same spiral, tipped back like a disc of stars and sunk at the middle,
     so every year falls toward the hole. The SVG on top keeps each poem's hit
     area, key, name and label; this canvas paints behind it, and both read
     their places from place(). Without WebGL the flat dial stands. */
  var sky = null, EYE = 1050, TIP = 0.74, ROLL = -0.11;
  var pose = { tip: TIP, yaw: 0.06, spin: 0 };
  function well(r) { return -230 * Math.exp(-r / 88); }
  function place(x, y) {
    if (!sky) { return [x, y, 0, 1]; }
    var a = pose.spin, dx = x - CX, dy = y - CY, z = well(Math.hypot(dx, dy));
    var px = dx * Math.cos(a) - dy * Math.sin(a), py = dx * Math.sin(a) + dy * Math.cos(a);
    var qx = px * Math.cos(pose.yaw) + z * Math.sin(pose.yaw); z = -px * Math.sin(pose.yaw) + z * Math.cos(pose.yaw);
    var qy = py * Math.cos(pose.tip) - z * Math.sin(pose.tip); z = py * Math.sin(pose.tip) + z * Math.cos(pose.tip);
    var k = 1.13 * EYE / (EYE - z);
    var rx = qx * Math.cos(ROLL) - qy * Math.sin(ROLL), ry = qx * Math.sin(ROLL) + qy * Math.cos(ROLL);
    return [CX + rx * k, CY - 34 + ry * k, z, k];
  }
  var pinned = [];   // everything in the SVG that rides the disc
  function ride() {
    pinned.forEach(function (o) {
      var p = place(o.x, o.y), n = o.n;
      if (o.c) {
        n.setAttribute('cx', p[0].toFixed(1)); n.setAttribute('cy', p[1].toFixed(1)); n.setAttribute('r', (o.r * p[3]).toFixed(1));
      } else {
        n.setAttribute('transform', 'translate(' + (p[0] - o.x).toFixed(1) + ' ' + (p[1] - o.y).toFixed(1) + ')');
      }
    });
  }

  /* Compile without asking how it went: a cold driver answers that question by
     freezing the page. Ask once a frame whether it finished, then read the
     results one program at a time. */
  function brew(gl, jobs, done) {
    var ext = gl.getExtension('KHR_parallel_shader_compile'), out = [], waited = 0;
    var made = jobs.map(function (j) {
      var p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, j[0]], [gl.FRAGMENT_SHADER, j[1]]].map(function (x) {
        var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(p, s); return s;
      });
      j[2].forEach(function (name, i) { gl.bindAttribLocation(p, i, name); });
      return { p: p, sh: sh };
    });
    made.forEach(function (m) { gl.linkProgram(m.p); });
    (function poll() {
      if (gl.isContextLost()) { done(null); return; }
      var m = made[out.length];
      if (ext ? !gl.getProgramParameter(m.p, ext.COMPLETION_STATUS_KHR) : waited++ < 40) { setTimeout(poll, 32); return; }
      if (!gl.getProgramParameter(m.p, gl.LINK_STATUS)) {
        console.error('shader: ' + m.sh.map(function (s) { return gl.getShaderInfoLog(s) || ''; }).join(' ') + gl.getProgramInfoLog(m.p)); done(null); return;
      }
      var U = {}, n = gl.getProgramParameter(m.p, gl.ACTIVE_UNIFORMS), i, info;
      for (i = 0; i < n; i++) { info = gl.getActiveUniform(m.p, i); U[info.name] = gl.getUniformLocation(m.p, info.name); }
      out.push({ p: m.p, U: U });
      if (out.length < made.length) { setTimeout(poll, 16); } else { done(out); }
    })();
  }
  /* run once, when the element comes within a screen of view */
  function whenNear(el, start) {
    /* the page settles first: the first canvas on a cold machine also pays to
       wake the graphics driver, and no reader should wait on that. So this one
       holds until the words show, and gives the planet its turn before it. */
    function go() {
      var tries = 0;
      (function look() {
        var seen = !window.performance || !performance.getEntriesByName || performance.getEntriesByName('first-contentful-paint').length;
        if (document.readyState === 'complete' && (seen || tries++ > 40)) { setTimeout(start, 1100); } else { setTimeout(look, 120); }
      }());
    }
    if (!('IntersectionObserver' in window)) { go(); return; }
    var io = new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting) { io.disconnect(); go(); } }, { rootMargin: '90% 0px' });
    io.observe(el);
  }

  function raiseSky(dial, t0, t1) {
    if (sky || raiseSky.tried) { return; }
    raiseSky.tried = true;
    var cv = document.createElement('canvas');
    cv.className = 'pp-gl'; cv.setAttribute('aria-hidden', 'true');
    whenNear(dial, open3d);

    function open3d() {
    var gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { return; }
    var calm = mq('(prefers-reduced-motion: reduce)');
    /* the canvas reaches past the dial on every side, so no star meets an edge */
    var VX = -184, VY = -130, VW = 968, VH = 830;
    var PLACE = [
      'precision highp float;uniform vec2 uView;uniform vec4 uPose;uniform float uTime,uPx;',
      'float well(float r){return -230.*exp(-r/88.);}',
      'vec4 place(vec2 d,float up){float c=cos(uPose.z),s=sin(uPose.z);vec3 p=vec3(d.x*c-d.y*s,d.x*s+d.y*c,well(length(d))+up);',
      ' c=cos(uPose.y);s=sin(uPose.y);p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);c=cos(uPose.x);s=sin(uPose.x);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);',
      ' float k=1.13*1050./(1050.-p.z);c=cos(uPose.w);s=sin(uPose.w);vec2 q=vec2(p.x*c-p.y*s,p.x*s+p.y*c)*k;return vec4(q+vec2(484.,396.),p.z,k);}',
      'vec4 clip(vec2 v){return vec4(v.x/uView.x*2.-1.,1.-v.y/uView.y*2.,0.,1.);}'
    ].join('\n');
    /* the weather of the year: each mote wears the season it drifts through */
    var DUST = [PLACE,
      'attribute vec4 a;attribute vec2 b;uniform vec3 uS0,uS1,uS2,uS3;uniform vec4 uLit;varying vec4 c;',
      'void main(){float w=a.x+uTime*(.10*pow(70./a.y,1.35));vec4 p=place(vec2(cos(w),sin(w))*a.y,a.z);',
      ' float q=mod((w-uPose.z*0.)/6.28318+.25,1.)*4.;',   /* spring opens at the top */
      ' vec4 m=vec4(max(0.,1.-abs(q-.5)),max(0.,1.-abs(q-1.5)),max(0.,1.-abs(q-2.5)),max(0.,1.-abs(q-3.5)));m.x+=max(0.,q-3.5);m.w+=max(0.,.5-q);',
      ' vec3 col=uS0*m.x+uS1*m.y+uS2*m.z+uS3*m.w;float lit=dot(m,uLit);',
      ' float tw=.72+.28*sin(uTime*(.4+b.y)+b.y*40.);c=vec4(mix(col,vec3(1.,.96,.88),b.y*b.y*.55),b.x*tw*lit*smoothstep(52.,92.,a.y));',
      ' gl_Position=clip(p.xy);gl_PointSize=max(a.w*p.w/uPx,1.2);}'].join('\n');
    var DUSTF = 'precision mediump float;varying vec4 c;void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);if(d>1.)discard;gl_FragColor=vec4(c.rgb*c.a*(1.-d)*(1.-d),0.);}';
    /* the thread: solid where he wrote, dotted where he kept silent, with a
       glint falling inward along it now and then */
    var THREAD = [PLACE,
      'attribute vec4 a;attribute vec2 b;varying vec3 v;',
      'void main(){vec4 p=place(a.xy,0.),n=place(a.zw,0.);vec2 t=normalize(n.xy-p.xy+vec2(1e-4));float w=(1.5+uPx)*p.w;',
      ' float side=b.y>0.?1.:-1.;v=vec3(side,abs(b.y)-1.,b.x);gl_Position=clip(p.xy+vec2(-t.y,t.x)*side*w*2.4);}'].join('\n');
    var THREADF = [
      'precision highp float;varying vec3 v;uniform float uTime;uniform vec3 uCol;',
      'void main(){float s=v.z;float quiet=step(.5,v.y);float core=exp(-v.x*v.x*9.);',
      ' float dash=mix(1.,smoothstep(.30,.38,abs(fract(s*.11)-.5)),quiet);',
      ' float len=6200.;float g=0.;for(int i=0;i<3;i++){float f=float(i);float h=mod(uTime*(150.-30.*f)+f*2300.,len+1800.)-300.;float d=h-s;g+=step(0.,d)*exp(-d/110.)*(1.-.25*f);}',
      ' vec3 c=uCol*core*dash*mix(.50,.62,quiet)+vec3(1.,.93,.74)*core*g*1.2+uCol*exp(-v.x*v.x*2.5)*g*.5;gl_FragColor=vec4(c,0.);}'].join('\n');
    /* the hole: nothing in the middle, light bent round it, a disc of embers
       turning about it, brighter on the side that comes toward you */
    var HOLE = PLACE + '\nattribute vec2 a;varying vec2 q;varying float k;void main(){vec4 p=place(vec2(0.),40.);k=p.w;q=a*175.;gl_Position=clip(p.xy+q*p.w);}';
    var HOLEF = [
      'precision highp float;varying vec2 q;uniform float uTime,uSq,uRoll,uPx;',
      'float sq(float x){return x*x;}',
      'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
      'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
      'void main(){float c=cos(uRoll),s=sin(uRoll);vec2 p=vec2(q.x*c+q.y*s,-q.x*s+q.y*c)/27.;float d=length(p);',
      ' vec2 e=vec2(p.x,p.y/uSq);float r=length(e),a=atan(e.y,e.x);',
      ' float t=a+uTime*.55*pow(2./max(r,1.),1.5);vec2 u=vec2(cos(t),sin(t));',
      ' float st=.35+.65*n(vec2(r*9.,2.)+u*1.6)*(.6+.8*n(u*4.+r*3.));',
      ' float body=smoothstep(1.30,1.62,r)*exp(-(r-1.6)*.95);float dop=1.+.75*(-p.x/max(d,.6));',
      ' vec3 hotc=mix(vec3(1.,.86,.60),vec3(.62,.90,.44),smoothstep(1.5,3.4,r));hotc=mix(hotc,vec3(.16,.42,.24),smoothstep(2.8,5.2,r));',
      ' vec3 col=hotc*body*st*dop*1.25;',
      /* light from the far side of the disc, lifted over the top */
      ' float arc=exp(-sq((d-1.22)/.10))*(.35+.65*smoothstep(.4,-1.,p.y));col+=vec3(1.,.88,.62)*arc*dop*.75;',
      ' col+=vec3(1.,.96,.86)*exp(-sq((d-1.05)/(.022+uPx*.03)))*.95;',
      ' float dark=smoothstep(1.04,.99,d);col*=1.-dark;float haze=exp(-d*1.05)*.10;col+=vec3(.5,.9,.5)*haze*(1.-dark);',
      ' col*=smoothstep(6.4,4.,d);gl_FragColor=vec4(col,max(dark,clamp(body*.5,0.,.5)*smoothstep(5.,2.,r)));}'].join('\n');
    /* a poem: a small sun, white at heart, its season around it */
    var STAR = PLACE + '\nattribute vec4 a;attribute vec4 b;uniform vec4 uLit;varying vec4 c;varying float k;void main(){vec4 p=place(a.xy,0.);c=vec4(b.rgb,b.a);k=a.w;gl_Position=clip(p.xy);gl_PointSize=a.z*p.w*9./uPx;}';
    var STARF = [
      'precision highp float;varying vec4 c;varying float k;uniform float uTime;',
      'float sq(float x){return x*x;}',
      'void main(){vec2 p=(gl_PointCoord*2.-1.)*4.5;float d=length(p);if(d>4.5)discard;',
      ' float live=c.a;vec3 s=c.rgb;float z=sqrt(max(1.-d*d,0.));vec3 n=vec3(p.x,-p.y,z);float l=.35+.65*max(dot(n,normalize(vec3(.62,.60,.5))),0.);',
      ' float body=smoothstep(1.02,.86,d);float gran=.92+.08*sin(p.x*7.+k*9.)*sin(p.y*8.-k*5.);',
      ' vec3 core=mix(s*s*1.5,vec3(1.,.97,.90),pow(z,1.7)*.86)*l*1.25*gran;',
      ' float halo=exp(-(d-.9)*1.75)*.50+exp(-(d-.9)*.75)*.11;halo*=smoothstep(4.5,2.6,d);',
      ' vec3 col=mix(s*halo*step(0.,1.)*(.4+.6*live),core,body*1.);',
      /* the chosen one throws long thin rays and keeps a ring about itself */
      ' float pick=step(1.5,live);float ray=exp(-abs(p.x)*7.)*exp(-abs(p.y)*.62)+exp(-abs(p.y)*7.)*exp(-abs(p.x)*.62);ray*=smoothstep(4.5,1.5,d);',
      ' col+=pick*(vec3(1.,.97,.9)*ray*.8+mix(s,vec3(1.),.5)*exp(-sq((d-1.75)/.09))*.9);',
      ' float f=min(live,1.);gl_FragColor=vec4(col*f,body*f);}'].join('\n');

    brew(gl, [[DUST, DUSTF, ['a', 'b']], [THREAD, THREADF, ['a', 'b']], [HOLE, HOLEF, ['a']], [STAR, STARF, ['a', 'b']]], function (made) { if (made) { light(made[0], made[1], made[2], made[3]); } });

    function light(dust, thread, hole, star) {
    function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); }
    var TINT = SEASONS.map(function (s) { return rgb(cvar(s[0])); });
    function buffer(v) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); return b; }

    /* dust gathers along the thread's own loops and thins between them */
    var r = rng(20210402), D = [], i, N = NOHOVER ? 1500 : 3200;
    for (i = 0; i < N; i++) {
      var big = i % 26 === 0, t = Math.pow(r(), 0.8), rad = 58 + t * 262, up = (r() + r() + r() - 1.5) * (6 + rad * 0.045);
      D.push(r() * Math.PI * 2, rad, up, big ? 60 + r() * 110 : 1.5 + Math.pow(r(), 5) * 5, big ? 0.035 + r() * 0.04 : 0.16 + r() * 0.62, r());
    }
    var dustB = buffer(D), M = D.length / 6;
    var L = [], s = 0, prev = null, pts = [];
    for (i = 0; i <= 1400; i++) {
      var ms = t0 + (t1 - t0) * (i / 1400), fine = fineAt(ms, t0, t1);
      if (prev) { s += Math.hypot(fine[0] - prev[0], fine[1] - prev[1]); }
      pts.push([fine[0] - CX, fine[1] - CY, s, SILENCES.some(function (v) { return ms > v.a && ms < v.b; }) ? 2 : 1]); prev = fine;
    }
    pts.forEach(function (p, j) {
      var q = pts[j + 1] || [2 * p[0] - pts[j - 1][0], 2 * p[1] - pts[j - 1][1]];
      L.push(p[0], p[1], q[0], q[1], p[2], p[3], p[0], p[1], q[0], q[1], p[2], -p[3]);
    });
    var threadB = buffer(L), holeB = buffer([-1, -1, 1, -1, -1, 1, 1, 1]), starB = gl.createBuffer();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    var w = 2, h = 2, scale = 1, clock = 40, seen = false, raf = 0, last = 0, lost = false, slow = 0, stir = 0;
    var lit = [1, 1, 1, 1], glow = {}, over = null, want = { tip: TIP, yaw: 0.06 }, turn = 0, drag = null, swung = false, ridden = 0;
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, NOHOVER ? 1.75 : 2) * scale;
      w = Math.max(2, Math.round(cv.clientWidth * dpr)); h = Math.max(2, Math.round(cv.clientHeight * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    }
    function use(P) {
      gl.useProgram(P.p); gl.uniform2f(P.U.uView, VW, VH); gl.uniform4f(P.U.uPose, pose.tip, pose.yaw, pose.spin, ROLL);
      gl.uniform1f(P.U.uTime, clock); gl.uniform1f(P.U.uPx, VW / w);
    }
    function attr(b, sizes) {
      var st = sizes.reduce(function (a, c) { return a + c; }, 0) * 4, off = 0;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      sizes.forEach(function (n, j) { gl.enableVertexAttribArray(j); gl.vertexAttribPointer(j, n, gl.FLOAT, false, st, off); off += n * 4; });
      if (sizes.length < 2) { gl.disableVertexAttribArray(1); }
    }
    function paint() {
      if (lost) { return; }
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      use(dust); attr(dustB, [4, 2]);
      TINT.forEach(function (c, j) { gl.uniform3f(dust.U['uS' + j], c[0], c[1], c[2]); });
      gl.uniform4f(dust.U.uLit, lit[0], lit[1], lit[2], lit[3]);
      gl.drawArrays(gl.POINTS, 0, M);
      use(thread); attr(threadB, [4, 2]); gl.uniform3f(thread.U.uCol, 0.62, 0.80, 0.52);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, L.length / 6);
      use(hole); attr(holeB, [2]); gl.uniform1f(hole.U.uSq, Math.cos(pose.tip)); gl.uniform1f(hole.U.uRoll, ROLL);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      var S = [];
      POEMS.forEach(function (p, j) {
        var c = spot(p, t0, t1), k = SEASONS.map(function (x) { return x[0]; }).indexOf(p.season), g = glow[p.slug] || 0;
        var base = (2.3 + Math.min(4.2, Math.sqrt(+p.lines || 1) * 0.58)) * (1 + 0.45 * g), on = (0.12 + 0.88 * lit[k]);
        S.push(c[0] - CX, c[1] - CY, base, j * 0.7, TINT[k][0], TINT[k][1], TINT[k][2], sel === p.slug ? 2 : Math.min(1, on));
      });
      use(star); gl.bindBuffer(gl.ARRAY_BUFFER, starB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(S), gl.DYNAMIC_DRAW);
      attr(starB, [4, 4]); gl.drawArrays(gl.POINTS, 0, POEMS.length);
    }
    function step(dt) {
      var f = 1 - Math.exp(-dt * 4);
      pose.tip += (want.tip - pose.tip) * f; pose.yaw += (want.yaw - pose.yaw) * f;
      if (!drag) {
        pose.spin += turn * dt; turn *= Math.exp(-dt * 1.7);
        /* it coasts, then swings home, since each season keeps its bearing */
        if (Math.abs(turn) < 0.35) { var home = Math.round(pose.spin / (2 * Math.PI)) * 2 * Math.PI; pose.spin += (home - pose.spin) * (1 - Math.exp(-dt * 1.6)); if (Math.abs(home - pose.spin) < 0.0004) { pose.spin = 0; } }
      }
      SEASONS.forEach(function (x, j) { lit[j] += ((season === null ? 1 : season === x[0] ? 1.5 : 0.1) - lit[j]) * f; });
      POEMS.forEach(function (p) { var g = glow[p.slug] || 0, to = over === p.slug || sel === p.slug ? 1 : 0; if (g !== to) { glow[p.slug] = Math.abs(to - g) < 0.01 ? to : g + (to - g) * (1 - Math.exp(-dt * 9)); } });
      stir = Math.max(0, stir - dt);
      var key = pose.tip + pose.yaw * 7 + pose.spin * 13;
      if (Math.abs(key - ridden) > 0.00004) { ridden = key; ride(); }
    }
    function frame(ts) {
      raf = 0;
      if (!seen || document.hidden || lost) { last = 0; return; }
      raf = requestAnimationFrame(frame);
      var lively = drag || stir > 0 || Math.abs(turn) > 0.05;
      if (last && ts - last < (lively ? 12 : 30)) { return; }
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
      if (last && lively) { slow = ts - last > 40 ? slow + 1 : Math.max(0, slow - 1); if (slow > 14 && scale > 0.55) { scale *= 0.75; slow = 0; size(); } }
      last = ts; clock += dt; step(dt); paint();
    }
    function wake() { if (!calm && seen && !raf && !lost) { last = 0; raf = requestAnimationFrame(frame); } }
    sky = {
      refresh: function () { ride(); if (calm) { step(9); paint(); } else { stir = 1; wake(); } },
      over: function (slug) { if (over !== slug) { over = slug; stir = 1; if (calm) { step(9); paint(); } } }
    };
    dial.insertBefore(cv, dial.firstChild);
    dial.classList.add('has-gl');
    size();
    if (!calm) {
      dial.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || drag) { return; }
        var b = dial.getBoundingClientRect();
        want.yaw = 0.06 + ((e.clientX - b.left) / b.width * 2 - 1) * 0.24; want.tip = TIP - ((e.clientY - b.top) / b.height * 2 - 1) * 0.16; stir = 1;
      }, { passive: true });
      dial.addEventListener('pointerleave', function () { want.yaw = 0.06; want.tip = TIP; over = null; stir = 1.5; });
      dial.addEventListener('pointerdown', function (e) { if (e.button) { return; } drag = { x: e.clientX, from: e.clientX, t: performance.now(), v: 0 }; swung = false; });
      window.addEventListener('pointermove', function (e) {
        if (!drag || (!swung && Math.abs(e.clientX - drag.from) < 7)) { return; }
        swung = true;
        var now = performance.now(), b = dial.getBoundingClientRect(), p = place(CX, CY);
        /* below the hole a push turns the disc one way, above it the other */
        var side = e.clientY > b.top + b.height * (p[1] + 30) / 662 ? -1 : 1, a = (e.clientX - drag.x) * 0.0058 * side;
        pose.spin += a; drag.v = 0.6 * drag.v + 0.4 * a / Math.max(0.008, (now - drag.t) / 1000); drag.x = e.clientX; drag.t = now; wake();
      }, { passive: true });
      var letGo = function () { if (drag) { turn = swung ? Math.max(-5, Math.min(5, drag.v)) : 0; drag = null; stir = 3; } };
      window.addEventListener('pointerup', letGo); window.addEventListener('pointercancel', letGo);
      dial.addEventListener('click', function (e) { if (swung) { swung = false; e.stopPropagation(); e.preventDefault(); } }, true);
    }
    if ('ResizeObserver' in window) { new ResizeObserver(function () { size(); paint(); }).observe(cv); }
    else { window.addEventListener('resize', function () { size(); paint(); }); }
    document.addEventListener('visibilitychange', wake);
    cv.addEventListener('webglcontextlost', function () { lost = true; sky = null; dial.classList.remove('has-gl'); cv.remove(); dial.insertAdjacentHTML('afterbegin', backdrop(t0, t1)); drawDial(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; wake(); }, { rootMargin: '80px' }).observe(dial);
    } else { seen = true; wake(); }
    var flat = dial.querySelector('.back');
    if (flat) { flat.remove(); }
    drawDial();
    if (calm) { paint(); }
    }
    }
  }
  /* 72 poems share 28 dates. Poems of one day open into a small cluster around
     their date, so each one keeps a place the hand can reach. */
  function spot(p, t0, t1) {
    var c = polar(p.date, t0, t1), kin = POEMS.filter(function (q) { return q.date === p.date; }), i = kin.indexOf(p);
    if (kin.length < 2) { return c; }
    var rad = 11.5 * Math.sqrt(i + (kin.length < 4 ? 0.35 : 0)), a = i * (kin.length < 4 ? 2 * Math.PI / kin.length : 2.39996) + 0.6;
    return [c[0] + rad * Math.cos(a), c[1] + rad * Math.sin(a)];
  }
  /* polar() by the day steps visibly along a thread; this one runs smooth */
  function fineAt(ms, t0, t1) {
    var d = new Date(ms), y = d.getUTCFullYear(), day = 86400000;
    var a = polar(new Date(Math.floor(ms / day) * day).toISOString().slice(0, 10), t0, t1), b = polar(new Date(Math.floor(ms / day) * day + day).toISOString().slice(0, 10), t0, t1);
    var f = (ms % day) / day;
    return y ? [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] : a;
  }

  /* ── side rail ────────────────────────────────────────────────────────── */
  function readout(p) {
    document.getElementById("poem-readout").innerHTML = p
      ? '<p class="t">' + esc(p.title) + '</p><p class="m">' + pretty(p.date) +
        (p.age ? " · age " + p.age : "") + " · " + p.lines +
        (+p.lines === 1 ? " line" : " lines") + " · " + p.season + "</p>"
      : '<p class="e">' + (NOHOVER ? "Tap a dot on the spiral." :
        "Hover the spiral, or pick a dot.") + "</p>";
  }
  function choose(slug) {
    sel = (sel === slug ? null : slug);
    render();
    if (!sel) { readout(null); return; }
    var p = POEMS.filter(function (q) { return q.slug === sel; })[0];
    var ch = document.getElementById("pp-ch-" + p.ci);
    var row = document.getElementById("pp-p-" + sel);
    if (ch) { ch.open = true; }
    if (row) { row.open = true; row.scrollIntoView({ behavior: "smooth", block: "center" }); }
    readout(p);
  }
  function pickSeason(k) { season = (season === k ? null : k); sel = null; render(); }

  /* ── the book ─────────────────────────────────────────────────────────── */
  function buildBook() {
    var h = "";
    CHAPTERS.forEach(function (c, ci) {
      var items = POEMS.filter(function (p) { return p.ci === ci; });
      if (!items.length) { return; }
      if (ci > 0 && CHAPTERS[ci - 1]) {
        var g = months(CHAPTERS[ci - 1].date, c.date);
        if (g > QUIET_MONTHS) {
          h += '<div class="pp-gap" style="--w:' + Math.min(34, g * 3) + 'px">' +
               '<span class="lb">' + g + ' months</span><span class="ln2"></span></div>';
        }
      }
      /* The one heavy rule in the book: where the era facet's own boundary
         falls between two journal notes. The date comes from the data
         (facets.era.boundary), never from here. */
      if (ERA && ci > 0 && CHAPTERS[ci - 1].date < ERA && c.date >= ERA) {
        var pre = POEMS.filter(function (p) { return p.date < ERA; }).length;
        h += '<div class="pp-era" role="separator" aria-label="' + pre +
             ' poems above, written before AI. ' + (POEMS.length - pre) + ' below, written after.">' +
             '<span class="a">&uarr; Pre-AI &middot; ' + pre + '</span>' +
             '<span class="m">No machine thoughts before this line</span>' +
             '<span class="b">' + (POEMS.length - pre) + ' &middot; Post-AI &darr;</span></div>';
      }
      var lay = { 3: "spring", 9: "autumn", 16: "winter", 22: "summer" }[ci];
      if (lay) { h += '<div class="pp-lay" aria-hidden="true">' + pressed(lay, "") + "</div>"; }
      h += '<details class="pp-ch" id="pp-ch-' + ci + '"><summary>' +
           '<span class="no">' + String(ci + 1).padStart(2, "0") + '</span>' +
           '<span class="ti">' + esc(c.title) + '</span>' +
           '<span class="me">' + shortd(c.date) + " · " + items.length +
           '</span></summary><div class="pp-chbody">';
      items.forEach(function (p) {
        var mir = PAIRS.filter(function (x) { return x[0] === p.slug || x[1] === p.slug; })
          .map(function (x) {
            var other = POEMS.filter(function (q) {
              return q.slug === (x[0] === p.slug ? x[1] : x[0]);
            })[0];
            return other ? esc(other.title) +
              ' <span style="color:var(--pp-soft)">— ' + esc(x[2]) + "</span>" : null;
          }).filter(Boolean);
        var tags = [p.age ? "age " + p.age : "", p.season + " " + (p.year || ""),
                    (p.theme || []).join(" · ")].filter(Boolean).join(" · ");
        h += '<details class="pp-p" id="pp-p-' + p.slug + '" data-s="' + p.slug +
             '" data-se="' + p.season + '"><summary>' +
             '<span class="dt">' + shortd(p.date) + '</span>' +
             '<span class="nm">' + esc(p.title) + '</span>' +
             '<span class="rt">' +
             (p.image ? '<span class="pp-pic" title="Has a photograph">ph</span>' : "") +
             '<span class="se" style="background:' + cvar(p.season) + '" title="' + p.season +
             '"></span><span class="ln">' + p.lines + '</span>' +
             '<span class="pp-q" title="Context">?</span></span></summary>' +
             '<div class="pp-pbody">' + pressed(p.season, "pp-press-in") +
             '<div class="pp-bay"><p class="pp-verse">' + lines(p.text) + "</p></div>" +
             (p.image ? '<figure class="pp-shot"><img src="assets/poetry/' +
               esc(p.image.file) + '" alt="' + esc(p.image.caption) + '" loading="lazy">' +
               '<figcaption>' + esc(p.image.caption) + "</figcaption></figure>" : "") +
             '<div class="pp-ctx">' +
             (p.notes && p.notes.length
               ? "<ul>" + p.notes.map(function (n) {
                   return "<li>" + esc(n) + "</li>";
                 }).join("") + "</ul>"
               : "") +
             (mir.length ? '<p class="mir">Answers → ' + mir.join("; ") + "</p>" : "") +
             '<p class="tags">' + esc(tags) + "</p>" +
             "</div></div></details>";
      });
      h += "</div></details>";
    });
    document.getElementById("grimoire").innerHTML =
      h + '<p class="pp-empty" id="pp-none" hidden>Nothing from that season.</p>';
  }

  function syncAll() {
    var btn = document.getElementById("pp-allbtn");
    var shut = Array.prototype.slice
      .call(document.querySelectorAll("#grimoire .pp-ch:not(.hide)"))
      .some(function (d) { return !d.open; });
    btn.textContent = shut ? "Open all" : "Close all";
  }

  function render() {
    drawDial();
    Array.prototype.forEach.call(document.querySelectorAll(".pp-chip"), function (b) {
      var a = (season === b.getAttribute("data-season"));
      b.setAttribute("aria-pressed", String(a));
      b.classList.toggle("dim", season !== null && !a);
    });
    var shown = 0;
    Array.prototype.forEach.call(document.querySelectorAll("#grimoire .pp-p"), function (el) {
      var on = (season === null || el.getAttribute("data-se") === season);
      el.classList.toggle("hide", !on);
      el.classList.toggle("sel", sel === el.getAttribute("data-s"));
      if (!on && el.open) { el.open = false; }
      if (on) { shown++; }
    });
    Array.prototype.forEach.call(document.querySelectorAll("#grimoire .pp-ch"), function (el) {
      var any = Array.prototype.slice.call(el.querySelectorAll(".pp-p"))
        .some(function (p) { return !p.classList.contains("hide"); });
      el.classList.toggle("hide", !any);
      if (season !== null && any) { el.open = true; }
      if (season === null && !sel) { el.open = false; }
    });
    Array.prototype.forEach.call(document.querySelectorAll("#grimoire .pp-gap, #grimoire .pp-era"), function (el) {
      el.hidden = (season !== null);
    });
    document.getElementById("pp-none").hidden = (shown > 0);
    syncAll();
  }

  /* ── wiring ───────────────────────────────────────────────────────────── */
  function start(data) {
    POEMS = (data.poems || []).filter(function (p) { return p.date; });
    if (!POEMS.length) { return; }          /* the waiting line stays */
    CHAPTERS = data.chapters || [];
    PAIRS = data.pairs || [];
    ERA = (data.facets && data.facets.era && data.facets.era.boundary) || null;
    MOODS = {};
    POEMS.forEach(function (p) {
      (p.moods || []).forEach(function (m) {
        MOODS[m] = MOODS[m] || [];
        MOODS[m].push(p.slug);
      });
    });
    var i, g;
    for (i = 1; i < POEMS.length; i++) {
      g = months(POEMS[i - 1].date, POEMS[i].date);
      if (g > QUIET_MONTHS) {
        SILENCES.push({ a: T(POEMS[i - 1].date), b: T(POEMS[i].date), g: g });
      }
    }
    var waiting = document.getElementById("poem-waiting");
    if (waiting) { waiting.hidden = true; }
    document.getElementById("poem-stage").hidden = false;

    var quiet = SILENCES.reduce(function (n, v) { return n + v.g; }, 0);
    var run = months(POEMS[0].date, POEMS[POEMS.length - 1].date);
    var lens = POEMS.map(function (p) { return +p.lines || 0; });
    var ages = POEMS.map(function (p) { return +p.age; }).filter(function (a) { return a; });
    document.getElementById("pp-nerd").innerHTML = [
      [POEMS.length, "pieces kept, of 89"],
      [lens.reduce(function (a, b) { return a + b; }, 0).toLocaleString(), "lines of verse"],
      [CHAPTERS.length, "journal notes"],
      [ages.length ? Math.min.apply(null, ages) + "–" + Math.max.apply(null, ages) : "—",
       "my age across it"],
      [quiet + " / " + run, "months I wrote nothing"],
      [18, "failed romances, one per woman"],
      [1, "powerlifting mentor lost"],
      [PAIRS.length, "poems answering another poem"],
      [Math.max.apply(null, lens) + " / " + Math.min.apply(null, lens),
       "longest and shortest, in lines"]
    ].map(function (r) {
      return "<div><b>" + r[0] + "</b><span>" + r[1] + "</span></div>";
    }).join("");

    document.getElementById("poem-chips").innerHTML = SEASONS.map(function (s) {
      return '<button class="pp-chip" type="button" data-season="' + s[0] +
             '" style="--sw:' + cvar(s[0]) + '"><i></i>' + s[1] +
             " <u>" + count(s[0]) + "</u></button>";
    }).join("");
    document.getElementById("poem-picks").innerHTML =
      Object.keys(MOOD_FACE).filter(function (m) { return (MOODS[m] || []).length; })
      .map(function (m) {
        return '<button type="button" data-mood="' + m + '"><span class="lbl">' +
          '<svg class="sat" aria-hidden="true"><use href="assets/planet-sprite.svg#' +
          MOOD_FACE[m] + '"/></svg>' + m.charAt(0).toUpperCase() + m.slice(1) +
          "</span><u>" + MOODS[m].length + "</u></button>";
      }).join("");
    var years = POEMS.map(function (p) { return p.date.slice(0, 4); })
      .filter(function (v, i2, a) { return a.indexOf(v) === i2; });
    document.getElementById("poem-jump").innerHTML =
      years.map(function (y) {
        return '<button type="button" data-y="' + y + '">' + y + "</button>";
      }).join("") + '<button type="button" data-y="top">top</button>';

    buildBook();

    /* the cover in the hero: the same spiral, one plain dot per poem */
    var cover = document.getElementById("pp-cover-dots");
    if (cover) {
      var csp = span();
      cover.innerHTML = POEMS.map(function (q) {
        var c = polar(q.date, csp[0], csp[1]);
        return '<circle cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="' +
               (3 + Math.min(7, Math.sqrt(+q.lines || 1))).toFixed(1) + '" fill="' +
               cvar(q.season) + '" fill-opacity=".85"/>';
      }).join("");
    }

    var dial = document.getElementById("poem-dial");
    dial.addEventListener("click", function (e) {
      var hit = touchy(e) ? nearest(dial, e.clientX, e.clientY) : null;
      var t = (hit || e.target).closest("[data-season]");
      if (t) { pickSeason(t.getAttribute("data-season")); return; }
      var d = (hit || e.target).closest("[data-s]");
      if (d) { choose(d.getAttribute("data-s")); }
    });
    dial.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") { return; }
      var t = e.target.closest("[data-season]");
      if (t) { e.preventDefault(); pickSeason(t.getAttribute("data-season")); return; }
      var d = e.target.closest("[data-s]");
      if (d) { e.preventDefault(); choose(d.getAttribute("data-s")); }
    });
    dial.addEventListener("pointerover", function (e) {
      var d = e.target.closest("[data-s]");
      if (d) {
        readout(POEMS.filter(function (p) {
          return p.slug === d.getAttribute("data-s");
        })[0]);
      }
      if (sky) { sky.over(d ? d.getAttribute("data-s") : null); }
    });
    dial.addEventListener("focusin", function (e) {
      var d = e.target.closest("[data-s]");
      if (!d) { return; }
      readout(POEMS.filter(function (p) { return p.slug === d.getAttribute("data-s"); })[0]);
      if (sky) { sky.over(d.getAttribute("data-s")); }
    });
    document.getElementById("poem-chips").addEventListener("click", function (e) {
      var b = e.target.closest(".pp-chip");
      if (b) { pickSeason(b.getAttribute("data-season")); }
    });
    document.getElementById("poem-picks").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-mood]");
      if (!b) { return; }
      var m = b.getAttribute("data-mood");
      var pool = MOODS[m].filter(function (s) { return s !== lastPick[m]; });
      if (!pool.length) { return; }
      var slug = pool[Math.floor(Math.random() * pool.length)];
      lastPick[m] = slug;
      season = null; sel = null; render(); choose(slug);
    });
    document.getElementById("poem-jump").addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) { return; }
      if (b.getAttribute("data-y") === "top") {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      var p = POEMS.filter(function (q) {
        return q.date.slice(0, 4) === b.getAttribute("data-y");
      })[0];
      if (!p) { return; }
      var ch = document.getElementById("pp-ch-" + p.ci);
      if (ch) { ch.open = true; ch.scrollIntoView({ behavior: "smooth", block: "start" }); }
    });
    document.getElementById("grimoire").addEventListener("toggle", function (e) {
      var d = e.target;
      if (!d.classList || !d.classList.contains("pp-p")) { return; }
      if (d.open) {
        sel = d.getAttribute("data-s");
        readout(POEMS.filter(function (p) { return p.slug === sel; })[0]);
        Array.prototype.forEach.call(
          document.querySelectorAll("#grimoire .pp-p[open]"),
          function (o) { if (o !== d) { o.open = false; } });
        Array.prototype.forEach.call(document.querySelectorAll("#grimoire .pp-p"),
          function (o) { o.classList.toggle("sel", o === d); });
        drawDial();
      } else if (sel === d.getAttribute("data-s")) {
        sel = null; d.classList.remove("sel"); drawDial(); readout(null);
      }
      syncAll();
    }, true);
    document.getElementById("pp-allbtn").addEventListener("click", function () {
      var open = document.getElementById("pp-allbtn").textContent.trim() === "Open all";
      Array.prototype.forEach.call(
        document.querySelectorAll("#grimoire .pp-ch:not(.hide)"),
        function (d) { d.open = open; });
      syncAll();
    });

    readout(null);
    render();
    bookLean();
  }

  /* the book answers the hand: it leans a few degrees toward the pointer */
  function bookLean() {
    var book = document.querySelector(".pp-book"), hero = book && book.closest("header");
    if (!hero || NOHOVER || mq("(prefers-reduced-motion: reduce)")) { return; }
    hero.addEventListener("pointermove", function (e) {
      var b = book.getBoundingClientRect(), x = (e.clientX - b.left - b.width / 2) / window.innerWidth, y = (e.clientY - b.top - b.height / 2) / window.innerHeight;
      book.style.setProperty("--ry", (x * 13).toFixed(2) + "deg"); book.style.setProperty("--rx", (-y * 9).toFixed(2) + "deg");
    }, { passive: true });
    hero.addEventListener("pointerleave", function () { book.style.setProperty("--ry", "0deg"); book.style.setProperty("--rx", "0deg"); });
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (!document.getElementById("poem-dial")) { return; }
    var req = new XMLHttpRequest();
    req.open("GET", "data/poetry.json", true);
    req.onload = function () {
      var data;
      try { data = JSON.parse(req.responseText); } catch (e) { return; }
      if (!Array.isArray(data.poems)) { return; }
      start(data);
    };
    req.send();
  });
})();
