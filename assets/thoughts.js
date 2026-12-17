/* ── THE THOUGHT OF THE DAY ──────────────────────────────────────────────────
   Loaded only by thoughts.html. Reads data/thoughts.json on load and
   data/thoughts-said.json (every transcript, ~55 KB gzipped) only once a
   reader opens one or searches, so a cold visit stays light.

   Three instruments, one selection:
     the Tree     — eleven sefirot, each carrying its thoughts as moons; a
                    spark runs the lightning flash down to whatever gets drawn,
                    and the whole tree turns over on request (upside down,
                    as advertised)
     the almanac  — the shorts walk the Tree one sefirah a day, so every
                    eleven days make one row
     the catalogue — every thought, searchable through its transcript

   Every string reaches the DOM through textContent, never innerHTML.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var W = 400, H = 640, CX = 200, CY = 320;
  var VX = -104, VY = -100, VW = 608, VH = 824;   // the window the arch frames

  /* Queen-scale colours, nudged to read on near-black. Binah's black gets a
     violet-grey rim; Malkuth draws quartered; Da'at wears the house ring. */
  var SEF = {
    "Keter":    { en: 'Crown',         he: 'כתר',           x: 200, y: 52,  c: '#f4efe2' },
    "Chokhmah": { en: 'Wisdom',        he: 'חכמה',     x: 322, y: 122, c: '#a7afbc' },
    "Binah":    { en: 'Understanding', he: 'בינה',     x: 78,  y: 122, c: '#8f86a8', dark: true },
    "Da'at":    { en: 'Knowledge',     he: 'דעת',           x: 200, y: 196, c: '#c9a24b', ring: true },
    "Chesed":   { en: 'Mercy',         he: 'חסד',           x: 322, y: 262, c: '#5f8fd0' },
    "Gevurah":  { en: 'Severity',      he: 'גבורה', x: 78, y: 262, c: '#d0563f' },
    "Tiferet":  { en: 'Beauty',        he: 'תפארת', x: 200, y: 336, c: '#e2b84a' },
    "Netzach":  { en: 'Victory',       he: 'נצח',           x: 322, y: 432, c: '#5fae6e' },
    "Hod":      { en: 'Splendor',      he: 'הוד',           x: 78,  y: 432, c: '#e08a3c' },
    "Yesod":    { en: 'Foundation',    he: 'יסוד',     x: 200, y: 506, c: '#9a6fd0' },
    "Malkuth":  { en: 'Kingdom',       he: 'מלכות', x: 200, y: 588, c: '#b3a84e', quartered: true }
  };

  /* The twenty-two paths. Da'at sits on none of them: it hangs over the abyss. */
  var PATHS = [
    ['Keter', 'Chokhmah'], ['Keter', 'Binah'], ['Keter', 'Tiferet'],
    ['Chokhmah', 'Binah'], ['Chokhmah', 'Tiferet'], ['Chokhmah', 'Chesed'],
    ['Binah', 'Tiferet'], ['Binah', 'Gevurah'],
    ['Chesed', 'Gevurah'], ['Chesed', 'Tiferet'], ['Chesed', 'Netzach'],
    ['Gevurah', 'Tiferet'], ['Gevurah', 'Hod'],
    ['Tiferet', 'Netzach'], ['Tiferet', 'Yesod'], ['Tiferet', 'Hod'],
    ['Netzach', 'Hod'], ['Netzach', 'Yesod'], ['Netzach', 'Malkuth'],
    ['Hod', 'Yesod'], ['Hod', 'Malkuth'], ['Yesod', 'Malkuth']
  ];

  var R = 31;              // a sefirah's radius
  var MOON_R = R + 9;     // the orbit its thoughts ride
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var data = null, list = [], tree = [], byId = {}, bySef = {};
  var said = null, saidWait = null;
  var cur = -1;            // index into list
  var flip = 0, flipTarget = 0, flipping = 0;
  var nodes = {}, lines = [], flash, abyss, sparkLayer;
  var searchTerm = '', filterSef = null, sortBy = 'new';

  /* ── small helpers ───────────────────────────────────────────────────── */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text != null) { n.textContent = text; }
    return n;
  }
  function sv(tag, attrs, parent) {
    var n = document.createElementNS(SVGNS, tag);
    for (var k in attrs) { if (attrs.hasOwnProperty(k)) { n.setAttribute(k, attrs[k]); } }
    if (parent) { parent.appendChild(n); }
    return n;
  }
  function $(id) { return document.getElementById(id); }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function day(iso) {
    var p = iso.split('-');
    return (+p[2]) + ' ' + MONTHS[+p[1] - 1] + ' ' + p[0];
  }
  function shortDay(iso) {
    var p = iso.split('-');
    return (+p[2]) + ' ' + MONTHS[+p[1] - 1];
  }
  function clock(s) {
    if (s == null) { return ''; }
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function watchUrl(t, at) {
    return 'https://www.youtube.com/watch?v=' + encodeURIComponent(t.yt) + (at ? '&t=' + at + 's' : '');
  }
  function num(n) { return n == null ? '' : n.toLocaleString('en-US'); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }


  /* ── transcripts, on demand ─────────────────────────────────────────── */
  function needSaid() {
    if (said) { return Promise.resolve(said); }
    if (!saidWait) {
      saidWait = fetch('data/thoughts-said.json', { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) { throw new Error('HTTP ' + r.status); } return r.json(); })
        .then(function (d) { said = d.said || {}; return said; })
        .catch(function (e) { saidWait = null; throw e; });
    }
    return saidWait;
  }

  /* ── the Tree ──────────────────────────────────────────────────────── */
  /* Phones: a moon paints a few pixels wide. A tap on a node resolves to the
     nearest moon within REACH px of its painted edge; a tap on the sefirah's
     own body still walks it. Mouse clicks keep the target-based path. */
  var REACH = 22, lastPointer = 'mouse';
  function touchy() {
    return lastPointer === 'touch' || lastPointer === 'pen' ||
      (lastPointer !== 'mouse' && !!(window.matchMedia && matchMedia('(pointer: coarse)').matches));
  }
  function nearestMoon(g, list, x, y) {
    var body = g.querySelector('.tt-hit').getBoundingClientRect();
    var bx = body.left + body.width / 2, by = body.top + body.height / 2;
    var scale = body.width / (2 * (MOON_R + 6));
    if (Math.hypot(x - bx, y - by) < R * scale) { return null; }
    var best = null, bd = REACH;
    list.forEach(function (m) {
      var r = m.getBoundingClientRect();
      var d = Math.max(0, Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) - r.width / 2);
      if (d <= bd) { bd = d; best = m; }
    });
    return best;
  }

  function buildTree() {
    var host = $('tt-tree');
    var view = VX + ' ' + VY + ' ' + VW + ' ' + VH;
    var sky = sv('svg', { class: 'tt-sky', viewBox: view, 'aria-hidden': 'true', focusable: 'false' });
    var svg = sv('svg', { class: 'tt-top', viewBox: view, role: 'group', 'aria-label': 'The Tree of Life, eleven sefirot' });
    var defs = sv('defs', {}, svg);
    var glow = sv('radialGradient', { id: 'tt-glow' }, defs);
    sv('stop', { offset: '0%', 'stop-color': '#e8c887', 'stop-opacity': '.30' }, glow);
    sv('stop', { offset: '100%', 'stop-color': '#e8c887', 'stop-opacity': '0' }, glow);
    var shade = sv('radialGradient', { id: 'tt-shade', cx: '36%', cy: '30%', r: '78%' }, defs);
    sv('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '.5' }, shade);
    sv('stop', { offset: '28%', 'stop-color': '#ffffff', 'stop-opacity': '.08' }, shade);
    sv('stop', { offset: '62%', 'stop-color': '#000000', 'stop-opacity': '0' }, shade);
    sv('stop', { offset: '100%', 'stop-color': '#000000', 'stop-opacity': '.55' }, shade);
    var spark = sv('radialGradient', { id: 'tt-spark' }, defs);
    sv('stop', { offset: '0%', 'stop-color': '#fffaf0', 'stop-opacity': '1' }, spark);
    sv('stop', { offset: '45%', 'stop-color': '#e8c887', 'stop-opacity': '.8' }, spark);
    sv('stop', { offset: '100%', 'stop-color': '#e8c887', 'stop-opacity': '0' }, spark);

    buildCosmos(sky, defs, svg);

    abyss = sv('line', { class: 'tt-abyss' }, svg);
    var pathG = sv('g', { class: 'tt-paths' }, svg);
    PATHS.forEach(function (p) {
      lines.push({ a: p[0], b: p[1], n: sv('line', { class: 'tt-path' }, pathG) });
    });
    flash = sv('polyline', { class: 'tt-flash' }, svg);
    pillar = sv('polyline', { class: 'tt-pillar' }, svg);
    sparkLayer = sv('g', { class: 'tt-sparks' }, svg);
    boltLayer = sv('g', { class: 'tt-bolts' }, svg);

    var nodeG = sv('g', { class: 'tt-nodes' }, svg);
    tree.forEach(function (name) {
      var s = SEF[name];
      var g = sv('g', { class: 'tt-node', tabindex: '0', role: 'button',
        'data-sef': name }, nodeG);
      g.style.setProperty('--c', s.c);
      var count = (bySef[name] || []).length;
      g.setAttribute('aria-label', name + ', ' + s.en + ', ' + plural(count, 'thought', 'thoughts'));

      sv('circle', { class: 'tt-orbit', r: MOON_R, cx: 0, cy: 0 }, g);
      sv('circle', { class: 'tt-halo', r: R + 4, cx: 0, cy: 0 }, g);
      if (s.ring) {
        // Da'at: a dark body inside the house ring, tilted like the masthead's
        sv('circle', { class: 'tt-body tt-hidden', r: R, cx: 0, cy: 0 }, g);
        sv('ellipse', { class: 'tt-ring', cx: 0, cy: 0, rx: R + 17, ry: 8, transform: 'rotate(-18)' }, g);
      } else if (s.quartered) {
        var q = ['#c8b84a', '#7c7c3c', '#9a4a2a', '#141110'];
        var pts = [[0, -R, R, 0], [R, 0, 0, R], [0, R, -R, 0], [-R, 0, 0, -R]];
        // citrine above, olive and russet to the sides, black below
        var order = [0, 1, 3, 2];
        pts.forEach(function (p, i) {
          sv('path', { d: 'M0 0 L' + p[0] + ' ' + p[1] + ' A' + R + ' ' + R + ' 0 0 1 ' + p[2] + ' ' + p[3] + ' Z',
            fill: q[order[i]], transform: 'rotate(-45)' }, g);
        });
        sv('circle', { class: 'tt-rim', r: R, cx: 0, cy: 0 }, g);
      } else {
        sv('circle', { class: 'tt-body' + (s.dark ? ' tt-dark' : ''), r: R, cx: 0, cy: 0 }, g);
      }
      // light from the upper left, the same on every sphere, whichever way the Tree turns
      sv('circle', { class: 'tt-shade', r: R, cx: 0, cy: 0, fill: 'url(#tt-shade)' }, g);
      sv('path', { class: 'tt-rimlight', d: 'M' + (-R * 0.82).toFixed(1) + ' ' + (-R * 0.36).toFixed(1) +
        ' A ' + (R - 1.2) + ' ' + (R - 1.2) + ' 0 0 1 ' + (R * 0.36).toFixed(1) + ' ' + (-R * 0.82).toFixed(1) }, g);
      sv('circle', { class: 'tt-hit', r: MOON_R + 6, cx: 0, cy: 0 }, g);

      var moons = sv('g', { class: 'tt-moons' }, g);
      var label = sv('g', { class: 'tt-label' }, g);
      var t1 = sv('text', { class: 'tt-name', y: 1 }, label);
      t1.textContent = name;
      var t2 = sv('text', { class: 'tt-en', y: 17 }, label);
      t2.textContent = s.en + ' · ' + count;

      var mlist = [];
      (bySef[name] || []).forEach(function (t, i, arr) {
        var a = -Math.PI / 2 + (i / arr.length) * Math.PI * 2;
        var r = 2.2 + Math.min(2.6, Math.log10((t.views || 0) + 1) * 0.95);
        var m = sv('circle', { class: 'tt-moon', r: r.toFixed(2),
          cx: (Math.cos(a) * MOON_R).toFixed(2), cy: (Math.sin(a) * MOON_R).toFixed(2) }, moons);
        m.style.opacity = (0.45 + Math.min(0.55, Math.log10((t.views || 0) + 1) / 5)).toFixed(2);
        var tip = sv('title', {}, m);
        tip.textContent = t.title + ' — ' + shortDay(t.date);
        m._t = t;
        m.addEventListener('click', function (e) {
          if (touchy()) { return; }   // a finger goes through the node's own reach test
          e.stopPropagation(); select(t._i, 'tree');
        });
        mlist.push(m);
        t._moon = m;
      });

      if (name === "Da'at") { holdToFind(g); }
      g.addEventListener('click', function (e) {
        if (g._held) { g._held = false; return; }
        climb(name);
        var m = touchy() && nearestMoon(g, mlist, e.clientX, e.clientY);
        if (m) { select(m._t._i, 'tree'); } else { stepSef(name); }
      });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (e.repeat) { return; }   // a held key belongs to holdToFind
          climb(name); stepSef(name);
        }
      });
      g.addEventListener('pointerenter', function () { if (gl3) { gl3.hover(tree.indexOf(name)); } });
      g.addEventListener('focus', function () { if (gl3) { gl3.hover(tree.indexOf(name)); } });
      nodes[name] = { g: g, label: label, t1: t1, t2: t2, moons: moons };
    });

    svg.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType || 'mouse'; }, true);
    host.textContent = '';
    host.appendChild(sky);
    var deep = raise3d(host);
    host.appendChild(svg);
    if (!deep) { vectorEarth(); }
    layout();
  }

  /* ── the catalogue's rail: the zodiac sign of each day ─────────────────
     Tropical signs, cusps fixed to the usual civil dates; the rail takes the
     colour of the sign's element. */
  var ELEMENT = { fire: 'rgba(208,100,60,.8)', earth: 'rgba(150,160,80,.8)',
    air: 'rgba(214,202,150,.8)', water: 'rgba(80,134,176,.85)' };
  // [name, glyph, start month, start day, element]
  var SIGNS = [
    ['Capricorn', '♑', 12, 22, 'earth'], ['Aquarius', '♒', 1, 20, 'air'],
    ['Pisces', '♓', 2, 19, 'water'], ['Aries', '♈', 3, 21, 'fire'],
    ['Taurus', '♉', 4, 20, 'earth'], ['Gemini', '♊', 5, 21, 'air'],
    ['Cancer', '♋', 6, 21, 'water'], ['Leo', '♌', 7, 23, 'fire'],
    ['Virgo', '♍', 8, 23, 'earth'], ['Libra', '♎', 9, 23, 'air'],
    ['Scorpio', '♏', 10, 23, 'water'], ['Sagittarius', '♐', 11, 22, 'fire']
  ];
  function zodiac(iso) {
    var y = +iso.slice(0, 4), m = +iso.slice(5, 7), d = +iso.slice(8, 10), md = m * 100 + d;
    var pick = SIGNS[0];   // Capricorn wraps the new year
    SIGNS.forEach(function (s) { if (s[2] !== 12 && md >= s[2] * 100 + s[3]) { pick = s; } });
    if (md >= 1222) { pick = SIGNS[0]; }
    // a Capricorn that began in December belongs to that December's run
    var runYear = pick[0] === 'Capricorn' && m === 1 ? y - 1 : y;
    return { key: pick[0] + runYear, name: pick[0], glyph: pick[1] + '︎',
      c: ELEMENT[pick[4]] };
  }

  /* ── hidden things ──────────────────────────────────────────────────
     Three things hide on this page. Each find fills a slot; the line in the
     tree bar nudges toward the next. Nothing persists: every visit starts
     the hunt over. */
  var pillar = null;
  var CLIMB = ['Malkuth', 'Yesod', 'Tiferet', "Da'at", 'Keter'];
  var HUNT = ['saturn', 'daat', 'pillar'];
  var HUNT_GLYPH = { saturn: '\u2644', daat: '\u25C9', pillar: '\u269A' };
  var HUNT_HINT = {
    saturn: 'The little planet beside the title hangs upside down. Set it right.',
    daat: "Da'at, the hollow dashed sphere, waits empty. Press and hold it.",
    pillar: 'Climb the middle column, Malkuth up to Keter, one sphere at a time.'
  };
  var HUNT_DONE = 'Three of three. The rose opens on the cross.';
  var haveHunt = {}, climbed = 0, climbTimer = 0;
  function tallyHunt() {
    var box = $('tt-hunt'), hint = $('tt-hunt-hint');
    if (!box || !hint) { return; }
    var got = 0, next = null;
    HUNT.forEach(function (k) {
      var slot = box.querySelector('[data-slot="' + k + '"]');
      if (haveHunt[k]) { got++; slot.textContent = HUNT_GLYPH[k]; slot.className = 'tt-got'; }
      else if (!next) { next = k; }
    });
    box.setAttribute('aria-label', 'Hidden things found: ' + got + ' of 3');
    var lead = got === 0 ? 'Three things hide on this page. ' : got + ' of 3 found. ';
    hint.textContent = next ? lead + HUNT_HINT[next] : HUNT_DONE;
    box.classList.toggle('is-done', !next);
  }
  function foundHunt(k) {
    if (haveHunt[k]) { return; }
    haveHunt[k] = true;
    document.body.classList.add('tt-found-' + k);
    if (gl3 && cur >= 0) { gl3.still(); }
    tallyHunt();
    // all three: the Rosy Cross rises behind the Tree
    if (HUNT.every(function (h) { return haveHunt[h]; })) { document.body.classList.add('tt-found-all'); }
  }
  // Malkuth to Keter up the middle pillar, one sefirah at a time
  function climb(name) {
    clearTimeout(climbTimer);
    climbed = name === CLIMB[climbed] ? climbed + 1 : (name === CLIMB[0] ? 1 : 0);
    if (climbed === CLIMB.length) { climbed = 0; foundHunt('pillar'); return; }
    climbTimer = setTimeout(function () { climbed = 0; }, 15000);
  }
  // Da'at fills for a hand (or a key) that stays put
  function holdToFind(g) {
    var timer = 0, reps = 0;
    function start() {
      clearTimeout(timer);
      g.classList.add('is-holding');
      timer = setTimeout(function () {
        g.classList.remove('is-holding');
        g._held = true;
        foundHunt('daat');
      }, 1400);
    }
    function stop() { clearTimeout(timer); g.classList.remove('is-holding'); }
    g.addEventListener('pointerdown', start);
    g.addEventListener('pointerup', stop);
    g.addEventListener('pointerleave', stop);
    g.addEventListener('pointercancel', stop);
    g.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    g.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.repeat && ++reps > 12) { reps = 0; foundHunt('daat'); }
    });
    g.addEventListener('keyup', function () { reps = 0; });
  }
  function wireSaturn() {
    var sat = $('tt-sat');
    if (!sat) { return; }
    /* set the little planet right and the whole arch goes over, the next time
       it stands in view; it hangs a moment, then swings home */
    function topple() {
      var arch = document.querySelector('.tt-arch');
      if (!arch || reduceMotion || !arch.animate || !('IntersectionObserver' in window) || arch.dataset.due) { return; }
      arch.dataset.due = '1';
      var io = new IntersectionObserver(function (es) {
        if (!es[es.length - 1].isIntersecting) { return; }
        io.disconnect();
        arch.style.pointerEvents = 'none';
        arch.animate([
          { transform: 'rotate(0deg)', easing: 'cubic-bezier(.5,0,.75,0)' }, { transform: 'rotate(-5deg)', offset: 0.09, easing: 'cubic-bezier(.6,0,.3,1)' },
          { transform: 'rotate(186deg)', offset: 0.40, easing: 'ease-in-out' }, { transform: 'rotate(178deg)', offset: 0.47, easing: 'ease-in-out' }, { transform: 'rotate(180deg)', offset: 0.53 },
          { transform: 'rotate(180deg)', offset: 0.66, easing: 'cubic-bezier(.6,0,.3,1)' }, { transform: 'rotate(363deg)', offset: 0.93, easing: 'ease-in-out' }, { transform: 'rotate(360deg)' }
        ], { duration: 6400 }).onfinish = function () { arch.style.pointerEvents = ''; delete arch.dataset.due; };
      }, { threshold: 0.55 });
      io.observe(arch);
    }
    function right() { topple(); foundHunt('saturn'); sat.setAttribute('aria-label', 'A small ringed planet, right way up'); }
    sat.addEventListener('click', right);
    sat.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); right(); }
    });
  }

  /* ── the backdrop: space, the three veils above the crown, Earth below
     the kingdom. Everything here turns with the Tree. Above Keter sit the
     veils of negative existence, innermost first: Ein Sof Aur (limitless
     light), Ein Sof (the limitless), Ein (nothing). */
  var cosmos = null, ground = null, landLayer = null;
  /* the drawn globe, for a browser without WebGL */
  function vectorEarth() {
    var land = landLayer;
    fetch('data/thoughts-earth.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) { throw new Error('HTTP ' + r.status); } return r.json(); })
      .then(function (e) {
        if (!Array.isArray(e.rings)) { return; }
        earth = { rings: e.rings, lakes: e.lakes, lon: 32,
          grid: sv('path', { class: 'tt-grat' }, land), coast: sv('path', { class: 'tt-coast' }, land),
          lake: sv('path', { class: 'tt-lake' }, land), shore: sv('path', { class: 'tt-shore' }, land) };
        drawEarth();
        spinEarth();
      })
      .catch(function () { /* the bare globe stands */ });
  }
  function buildCosmos(svg, defs, top) {
    var sea = sv('radialGradient', { id: 'tt-earth', cx: '50%', cy: '0%', r: '75%' }, defs);
    sv('stop', { offset: '0%', 'stop-color': '#2f6f8f', 'stop-opacity': '.55' }, sea);
    sv('stop', { offset: '18%', 'stop-color': '#1d4a3a', 'stop-opacity': '.45' }, sea);
    sv('stop', { offset: '60%', 'stop-color': '#0d1a1c', 'stop-opacity': '.5' }, sea);
    sv('stop', { offset: '100%', 'stop-color': '#0b0a08', 'stop-opacity': '0' }, sea);
    var light = sv('radialGradient', { id: 'tt-aur' }, defs);
    sv('stop', { offset: '0%', 'stop-color': '#fff4d6', 'stop-opacity': '.16' }, light);
    sv('stop', { offset: '100%', 'stop-color': '#fff4d6', 'stop-opacity': '0' }, light);

    cosmos = sv('g', { class: 'tt-cosmos', 'aria-hidden': 'true' }, svg);
    // the light sits between Keter and Tiferet and falls away toward the edges
    var mid = (SEF.Keter.y + SEF.Tiferet.y) / 2;
    sv('ellipse', { class: 'tt-aura', cx: CX, cy: mid, rx: 250, ry: 310, fill: 'url(#tt-glow)' }, cosmos);
    // space: a fixed scatter, the same every visit
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var i = 0; i < 70; i++) {
      sv('circle', { class: 'tt-star tt-drawn', cx: (-70 + rnd() * (W + 140)).toFixed(1), cy: (-52 + rnd() * (H + 104)).toFixed(1),
        r: (0.4 + rnd() * 0.9).toFixed(2), style: 'opacity:' + (0.15 + rnd() * 0.4).toFixed(2) }, cosmos);
    }
    // constellations, loosely, in the margins: Cassiopeia, the Big Dipper,
    // Orion, Scorpius' tail
    [
      [[-18, 44], [0, 62], [16, 46], [36, 66], [52, 38]],
      [[300, 2], [318, 12], [336, 22], [352, 38], [384, 36], [392, 64], [360, 68], [352, 38]],
      [[-30, 386], [-12, 426], [-3, 429], [6, 432], [22, 382], [-30, 386], null, [-12, 426], [-36, 472], null, [6, 432], [26, 470], null, [-4, 366], [-30, 386]],
      [[372, 430], [386, 446], [394, 464], [398, 484], [406, 504], [422, 520], [442, 522], [454, 510], [450, 494]]
    ].forEach(function (c) {
      var d = '', pen = 'M';
      c.forEach(function (p) {
        if (!p) { pen = 'M'; return; }
        d += pen + p[0] + ' ' + p[1] + ' '; pen = 'L';
        sv('circle', { class: 'tt-cstar', cx: p[0], cy: p[1], r: 1.2 }, cosmos);
      });
      sv('path', { class: 'tt-cline', d: d }, cosmos);
    });
    // Earth, its limb just under Malkuth: oceans, a few faint lands, a name
    var ecx = CX, ecy = H + 404, er = 430;
    var clip = sv('clipPath', { id: 'tt-earth-clip' }, defs);
    sv('circle', { cx: ecx, cy: ecy, r: er }, clip);
    sv('circle', { class: 'tt-earth tt-drawn', cx: ecx, cy: ecy, r: er, fill: 'url(#tt-earth)' }, cosmos);
    // real coastlines (Natural Earth, public domain), fetched once the Tree
    // stands, projected here so the globe can turn
    var land = sv('g', { class: 'tt-land', 'clip-path': 'url(#tt-earth-clip)' }, cosmos);
    landLayer = land;
    ground = sv('g', { 'aria-hidden': 'true' }, top);
    var eName = sv('text', { class: 'tt-veil-name tt-earth-name', x: ecx, y: H + 34, 'text-anchor': 'middle' }, ground);
    var eHe = sv('tspan', { class: 'tt-veil-he', lang: 'he' }, eName);
    eHe.textContent = 'ארץ';
    eHe.setAttribute('direction', 'rtl');
    sv('tspan', { dx: 4 }, eName).textContent = 'Eretz';
    rosyCross(defs);
    sv('path', { class: 'tt-limb tt-drawn', d: 'M' + (CX - 300) + ' ' + (H + 86) + ' Q ' + CX + ' ' + (H - 54) + ' ' + (CX + 300) + ' ' + (H + 86) }, cosmos);
    // the veils, arcs over the crown
    var k = SEF.Keter, veils = [['Ein Sof Aur', 'אין סוף אור', 43],
      ['Ein Sof', 'אין סוף', 64], ['Ein', 'אין', 85]];
    sv('circle', { cx: k.x, cy: k.y, r: 60, fill: 'url(#tt-aur)' }, cosmos);
    veils.forEach(function (v, n) {
      var r = v[2];
      sv('path', { class: 'tt-veil tt-veil-' + n,
        d: 'M' + (k.x - r) + ' ' + k.y + ' A ' + r + ' ' + r + ' 0 0 1 ' + (k.x + r) + ' ' + k.y }, cosmos);
      var t = sv('text', { class: 'tt-veil-name', x: k.x, y: k.y - r - 5, 'text-anchor': 'middle' }, cosmos);
      var he = sv('tspan', { class: 'tt-veil-he', lang: 'he' }, t);
      he.textContent = v[1];
      he.setAttribute('direction', 'rtl');
      var en = sv('tspan', { dx: 4 }, t);
      en.textContent = v[0];
    });
  }

  /* ── the Rosy Cross: hidden until all three hidden things turn up. A plain
     wooden cross down the middle pillar, planted in the Earth, its bar just
     above Tiferet, the rose at the crossing. */
  function rosyCross(defs) {
    var wood = sv('linearGradient', { id: 'tt-wood', x1: '0', y1: '0', x2: '1', y2: '0' }, defs);
    sv('stop', { offset: '0%', 'stop-color': '#4a301a' }, wood);
    sv('stop', { offset: '45%', 'stop-color': '#6b4a2b' }, wood);
    sv('stop', { offset: '100%', 'stop-color': '#3a2412' }, wood);
    var woodH = sv('linearGradient', { id: 'tt-wood-h', x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
    sv('stop', { offset: '0%', 'stop-color': '#6b4a2b' }, woodH);
    sv('stop', { offset: '100%', 'stop-color': '#3a2412' }, woodH);
    var petal = sv('radialGradient', { id: 'tt-petal', cx: '50%', cy: '85%', r: '90%' }, defs);
    sv('stop', { offset: '0%', 'stop-color': '#5e0f1c' }, petal);
    sv('stop', { offset: '60%', 'stop-color': '#a3202f' }, petal);
    sv('stop', { offset: '100%', 'stop-color': '#d9566a' }, petal);

    // the bar and the rose sit just above Tiferet, the heart, near enough to
    // touch it, clear enough not to hide behind it
    var t = { y: SEF.Tiferet.y - 50 }, BW = 22, top = 104, foot = H + 30, half = 150;
    var g = sv('g', { class: 'tt-rosecross', 'aria-hidden': 'true' }, cosmos);
    sv('rect', { class: 'tt-beam', x: CX - BW / 2, y: top, width: BW, height: foot - top, fill: 'url(#tt-wood)' }, g);
    sv('rect', { class: 'tt-beam', x: CX - half, y: t.y - BW / 2, width: half * 2, height: BW, fill: 'url(#tt-wood-h)' }, g);
    // a little grain, nothing carved
    [[-4, top + 12, foot - 30], [3, top + 40, t.y - 30], [5, t.y + 30, foot - 10]].forEach(function (l) {
      sv('path', { class: 'tt-grain', d: 'M' + (CX + l[0]) + ' ' + l[1] + ' Q ' + (CX + l[0] + 2) + ' ' + ((l[1] + l[2]) / 2) + ' ' + (CX + l[0]) + ' ' + l[2] }, g);
    });
    [[-3, CX - half + 14, CX - 30], [4, CX + 30, CX + half - 12]].forEach(function (l) {
      sv('path', { class: 'tt-grain', d: 'M' + l[1] + ' ' + (t.y + l[0]) + ' Q ' + ((l[1] + l[2]) / 2) + ' ' + (t.y + l[0] + 1.5) + ' ' + l[2] + ' ' + (t.y + l[0]) }, g);
    });
    // the rose: three rings of five petals, outermost darkest
    var rose = sv('g', { class: 'tt-rose' }, sv('g', { transform: 'translate(' + CX + ' ' + t.y + ')' }, g));
    [[33, 0, 1], [25, 36, 0.92], [17, 0, 0.85], [10, 36, 0.8]].forEach(function (ring) {
      for (var k = 0; k < 5; k++) {
        sv('ellipse', { cx: 0, cy: -ring[0] * 0.55, rx: ring[0] * 0.44, ry: ring[0] * 0.58, fill: 'url(#tt-petal)',
          'fill-opacity': ring[2], transform: 'rotate(' + (k * 72 + ring[1]) + ')' }, rose);
      }
    });
    sv('circle', { r: 3, fill: '#e8c887' }, rose);
  }

  /* ── the turning Earth: orthographic, viewed from 25S so only the
     northern half ever shows at the crest; a full turn takes four minutes */
  var earth = null;
  var WIND = -1;   // Natural Earth winds its land rings this way, seen from the near side
  var E_LAT0 = -25 * Math.PI / 180, E_R = 430, E_CY = H + 404, E_YMAX = H + 76;
  function drawEarth() {
    var lon0 = earth.lon * Math.PI / 180;
    var s0 = Math.sin(E_LAT0), c0 = Math.cos(E_LAT0);
    // a point as a unit vector, turned so the view sits at longitude 0
    function vec(lon, lat) {
      var p = lat * Math.PI / 180, l = lon * Math.PI / 180 - lon0, cp = Math.cos(p);
      return [cp * Math.cos(l), cp * Math.sin(l), Math.sin(p)];
    }
    function facing(u) { return c0 * u[0] + s0 * u[2]; }       // > 0: on the near side
    function scr(u) { return [CX + E_R * u[1], E_CY - E_R * (c0 * u[2] - s0 * u[0])]; }
    function horizon(a, b, da, db) {                           // where a-b crosses the rim
      var t = da / (da - db), m = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
      var n = Math.hypot(m[0], m[1], m[2]) || 1;
      return [m[0] / n, m[1] / n, m[2] / n];
    }
    function ang(u) { return Math.atan2(c0 * u[2] - s0 * u[0], u[1]); }
    // along the limb from where a ring leaves the near side to where it comes
    // back; which way round follows the ring's own winding (dir +1 or -1)
    function rim(from, to, dir, out) {
      var d = (to - from) * dir;
      while (d < 0) { d += 2 * Math.PI; }
      for (var k = 0.07; k < d; k += 0.07) {
        var t = from + k * dir;
        out.push((CX + E_R * Math.cos(t)).toFixed(1) + ' ' + (E_CY - E_R * Math.sin(t)).toFixed(1));
      }
    }
    function pt(u) { var q = scr(u); return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }
    var fill = [], water = [], line = [], TAU = 2 * Math.PI;
    earth.rings.forEach(function (r) { clipRing(r, WIND, fill); });
    (earth.lakes || []).forEach(function (r) { clipRing(r, -WIND, water); });
    function clipRing(r, wind, fill) {
      var n = r.length / 2, U = [], D = [], i, anyIn = false, anyOut = false;
      for (i = 0; i < n; i++) {
        U.push(vec(r[2 * i], r[2 * i + 1])); D.push(facing(U[i]));
        if (D[i] > 0) { anyIn = true; } else { anyOut = true; }
      }
      if (!anyIn) { return; }                                  // wholly behind the globe
      // the shore: every visible stretch, minus the 180th-meridian cut
      var seg = [];
      for (i = 0; i < n; i++) {
        var ia = i, ib = (i + 1) % n, a = U[ia], b = U[ib];
        var seam = Math.abs(r[2 * ia]) > 179.9 && Math.abs(r[2 * ib]) > 179.9;
        if (D[ia] > 0 && D[ib] > 0 && !seam) {
          if (!seg.length) { seg.push(pt(a)); }
          seg.push(pt(b));
        } else if (D[ia] > 0 && D[ib] <= 0) {
          if (!seg.length) { seg.push(pt(a)); }
          seg.push(pt(horizon(a, b, D[ia], D[ib])));
          line.push('M' + seg.join(' L')); seg = [];
        } else if (D[ia] <= 0 && D[ib] > 0) {
          seg = [pt(horizon(a, b, D[ia], D[ib])), pt(b)];
        } else if (seg.length > 1) { line.push('M' + seg.join(' L')); seg = []; } else { seg = []; }
      }
      if (seg.length > 1) { line.push('M' + seg.join(' L')); }
      // the land: whole if it never crosses the rim
      if (!anyOut) {
        var whole = [];
        for (i = 0; i < n; i++) { whole.push(pt(U[i])); }
        fill.push('M' + whole.join(' L') + 'Z');
        return;
      }
      // otherwise cut it into visible stretches, entry to exit ...
      var start = 0;
      while (!(D[start] <= 0 && D[(start + 1) % n] > 0)) { start++; }
      var segs = [], cur = null;
      for (var k = 0; k < n; k++) {
        var xa = (start + k) % n, xb = (xa + 1) % n, da = D[xa], db = D[xb];
        if (da <= 0 && db > 0) {
          var hin = horizon(U[xa], U[xb], da, db);
          cur = { inA: ang(hin), pts: [pt(hin), pt(U[xb])] };
        } else if (da > 0 && db > 0 && cur) {
          cur.pts.push(pt(U[xb]));
        } else if (da > 0 && db <= 0 && cur) {
          var hout = horizon(U[xa], U[xb], da, db);
          cur.pts.push(pt(hout)); cur.outA = ang(hout); segs.push(cur); cur = null;
        }
      }
      // ... and close each piece by running round the rim to the nearest
      // entry ahead, whichever stretch it belongs to
      var used = segs.map(function () { return false; });
      for (var s0 = 0; s0 < segs.length; s0++) {
        if (used[s0]) { continue; }
        var poly = [], sI = s0, guard = 0;
        while (guard++ <= segs.length) {
          used[sI] = true;
          poly = poly.concat(segs[sI].pts);
          var best = -1, bd = Infinity;
          for (var t = 0; t < segs.length; t++) {
            if (used[t] && t !== s0) { continue; }
            var dd = ((segs[t].inA - segs[sI].outA) * wind) % TAU;
            if (dd < 0) { dd += TAU; }
            if (dd < bd) { bd = dd; best = t; }
          }
          if (best < 0) { break; }
          rim(segs[sI].outA, segs[best].inA, wind, poly);
          if (best === s0) { break; }
          sI = best;
        }
        fill.push('M' + poly.join(' L') + 'Z');
      }
    }
    earth.coast.setAttribute('d', fill.join(' '));
    earth.lake.setAttribute('d', water.join(' '));
    earth.shore.setAttribute('d', line.join(' '));
    var g = [];
    function grat(pts) {
      var cur = [];
      pts.forEach(function (ll) {
        var u = vec(ll[0], ll[1]), q = scr(u);
        if (facing(u) > 0 && q[1] < E_YMAX) { cur.push(q[0].toFixed(1) + ' ' + q[1].toFixed(1)); }
        else { if (cur.length > 1) { g.push('M' + cur.join(' L')); } cur = []; }
      });
      if (cur.length > 1) { g.push('M' + cur.join(' L')); }
    }
    var lat, lon, pts;
    for (lat = 15; lat < 90; lat += 15) {
      pts = []; for (lon = -180; lon <= 180; lon += 3) { pts.push([lon, lat]); } grat(pts);
    }
    for (lon = -180; lon < 180; lon += 15) {
      pts = []; for (lat = 0; lat <= 90; lat += 3) { pts.push([lon, lat]); } grat(pts);
    }
    earth.grid.setAttribute('d', g.join(' '));
  }
  function spinEarth() {
    if (reduceMotion || !earth) { return; }
    var seen = true, last = null;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }).observe($('tt-tree'));
    }
    requestAnimationFrame(function frame(ts) {
      if (last === null) { last = ts; }
      if (seen && !document.hidden && ts - last > 40) {
        earth.lon -= (ts - last) * 360 / 240000;   // the surface runs west to east
        last = ts;
        drawEarth();
      } else if (!seen || document.hidden) { last = ts; }
      requestAnimationFrame(frame);
    });
  }

  /* ── the Tree in the round ─────────────────────────────────────────────
     Eleven turned stones on twisted brass, hung in real depth behind the
     carved arch. The SVG above keeps every label, hit area, key and ring of
     focus; this canvas only paints, and both read their places from proj().
     Without WebGL the drawn Tree stands exactly as before. */
  var SHAPE = { "Keter": -34, "Chokhmah": -58, "Binah": -58, "Da'at": 96, "Chesed": 18, "Gevurah": 18,
    "Tiferet": 74, "Netzach": -26, "Hod": -26, "Yesod": 44, "Malkuth": 8 };
  var EYE = 1150, REST = { yaw: -0.2, pitch: 0.05 }, LEAN = -0.028, LIFT = 20;
  var pose = { yaw: REST.yaw, pitch: REST.pitch }, spin = 0;
  /* one point of the Tree, turned, leaned and seen through a lens:
     [x, y, depth, scale] in the drawing's own units */
  function proj(x, y, z) {
    var a = Math.PI * flip + (gl3 ? LEAN * Math.cos(Math.PI * flip) : 0), dx = (x - CX) * 0.82, dy = y - CY;
    var px = dx * Math.cos(a) - dy * Math.sin(a), py = dx * Math.sin(a) + dy * Math.cos(a);
    if (!gl3) { return [CX + px, CY + py - LIFT * flip, 0, 1]; }
    var yaw = pose.yaw + Math.sin(Math.PI * flip) * 1.05;
    var qx = px * Math.cos(yaw) + z * Math.sin(yaw), qz = -px * Math.sin(yaw) + z * Math.cos(yaw);
    var qy = py * Math.cos(pose.pitch) + qz * Math.sin(pose.pitch);
    qz = -py * Math.sin(pose.pitch) + qz * Math.cos(pose.pitch);
    var k = EYE / (EYE - qz);
    return [CX + qx * k - (slim ? 10 : 0), CY + qy * k - LIFT * flip, qz, k];
  }
  function at(name) {
    var i = tree.indexOf(name);
    return proj(SEF[name].x, SEF[name].y + (gl3 ? gl3.bob(i) : 0), SHAPE[name]);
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

  var gl3 = null;
  function raise3d(host) {
    var cv = document.createElement('canvas');
    cv.className = 'tt-gl';
    cv.setAttribute('aria-hidden', 'true');
    if (!window.WebGLRenderingContext) { return false; }
    var arch = host.parentNode;
    function fail() { arch.classList.remove('has-gl'); cv.remove(); vectorEarth(); }
    arch.classList.add('has-gl');
    whenNear(host, open3d);
    return true;

    function open3d() {
    var gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { fail(); return; }
    var small = !(window.matchMedia && matchMedia('(hover: hover)').matches);
    var LIGHT = [
      'precision highp float;',
      'uniform vec3 uPtr;uniform float uTime;',
      'const vec3 KEY=vec3(-.58,.62,.53);',
      'vec3 warm(){return vec3(1.,.79,.55)*(1.+.035*sin(uTime*.43)+.02*sin(uTime*1.13+1.));}',
      /* the room the stones reflect: one tall warm window high on the left,
         the violet of the planet underneath, the visitor's own small lamp */
      'vec3 room(vec3 r,float ro){',
      ' vec3 c=mix(vec3(.030,.018,.060),vec3(.050,.042,.055),smoothstep(-.6,.8,r.y));',
      ' float d=dot(r,KEY);float w=.16+ro*.5;',
      ' c+=warm()*smoothstep(1.-w,1.-w*.35,d)*mix(4.6,1.3,ro);',
      ' c+=warm()*pow(max(d,0.),5.)*.34;',
      ' float b=dot(r,normalize(vec3(.62,-.70,.05)));c+=vec3(.50,.34,1.)*smoothstep(.45,1.,b)*mix(1.25,.7,ro);',
      ' c+=vec3(.95,.9,1.)*pow(max(dot(r,uPtr),0.),mix(60.,14.,ro))*mix(1.1,.4,ro);',
      ' return c;}',
      'vec3 film(vec3 c){c*=.9;return clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);}'
    ].join('\n');
    var QV = 'attribute vec2 p;uniform vec2 uView;uniform vec4 uBox;uniform vec2 uAx;varying vec2 q;' +
      'void main(){q=p*uBox.zw;vec2 w=uBox.xy+vec2(uAx.x*q.x-uAx.y*q.y,uAx.y*q.x+uAx.x*q.y);' +
      'gl_Position=vec4(w.x/uView.x*2.-1.,1.-w.y/uView.y*2.,0.,1.);}';
    var STONE = LIGHT + '\n' + [
      'varying vec2 q;uniform sampler2D uMap;uniform mat3 uRot;uniform vec2 uTile;uniform vec4 uMat;uniform vec3 uCol;',
      'uniform float uR,uPx,uHot,uSel,uHollow,uFound,uFog;',
      'vec2 st(vec3 m){float z=min(abs(m.z),1.);float r=acos(z)/1.5708*.47;vec2 d=m.xy/max(length(m.xy),1e-4);return (uTile+vec2(.5+d.x*r,.5-d.y*r))/4.;}',
      'vec3 alb(vec3 m){vec3 c=texture2D(uMap,st(m)).rgb;return c*c*(.7+.3*c);}',
      'float lines(vec3 m){float la=asin(clamp(m.y,-1.,1.)),lo=atan(m.x,m.z);',
      ' float a=abs(fract(la/.7854+.5)-.5)*.7854;float b=abs(fract(lo/.7854+.5)-.5)*.7854*cos(la);',
      ' float da=step(.34,fract(lo*2.5465)),db=step(.34,fract(la*5.093));float w=.036+uPx*.5;',
      ' return max(da*smoothstep(w,w*.4,a),db*smoothstep(w,w*.4,b)*smoothstep(1.45,1.3,abs(la)));}',
      'void over(inout vec4 o,vec3 c,float a){o=vec4(mix(o.rgb,c,a),a+o.a*(1.-a));}',
      'void main(){vec2 p=vec2(q.x,-q.y)/uR;float d=length(p);float px=uPx;vec4 o=vec4(0.);vec3 K=KEY;',
      ' vec3 brass=vec3(.86,.55,.21);',
      /* a breath of the stone's own colour round the lit one */
      ' float gl=(uSel*.34+uHot*.8)*exp(-max(d-1.,0.)*3.6)*smoothstep(2.35,1.3,d);',
      ' vec3 glow=uCol*uCol*gl;',
      /* the orbit, a thin turned ring with a notch for each of twelve hours */
      ' float ro=1.29;float t=(d-ro)/.030;if(abs(t)<1.6){vec2 e=p/d;vec3 n=normalize(vec3(e*t*.9,sqrt(max(1.-t*t*.8,.05))));',
      '  vec3 r=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);vec3 c=brass*(room(r,.35)*1.1+max(dot(n,K),0.)*.35*warm());over(o,c,smoothstep(1.,1.-px/.030,abs(t))*(.62+.38*uSel));}',
      /* Da'at wears a wide tilted ring that passes behind it and before it */
      ' float rf=0.;vec3 rc=vec3(0.);float rz=0.;if(uHollow>.5){vec3 N=normalize(vec3(.30,.90,.36));rz=-(N.x*p.x+N.y*p.y)/N.z;float rr=length(vec3(p,rz));',
      '  rf=smoothstep(1.40-px,1.40+px,rr)*smoothstep(1.86+px,1.86-px,rr);float g=.6+.4*sin(rr*46.);g*=1.-.85*smoothstep(1.60,1.615,rr)*smoothstep(1.66,1.645,rr);',
      '  vec3 r=vec3(2.*N.z*N.xy,2.*N.z*N.z-1.);vec3 hp=vec3(p,rz);float sh=1.-.8*smoothstep(1.05,.85,length(hp-K*dot(hp,K)))*step(dot(hp,K),0.);',
      '  rc=brass*g*(.10+.95*pow(max(dot(normalize(hp+K*1.3),K),0.),2.))*warm()*1.25*sh+brass*vec3(.5,.4,1.)*.10;if(rz<0.)over(o,rc,rf*.95);}',
      ' if(d<1.+px){float z=sqrt(max(1.-d*d,0.));vec3 n=vec3(p,z);vec3 m=uRot*n;float cov=smoothstep(1.+px*.5,1.-px,d);',
      '  float lam=dot(n,K);float soft=smoothstep(-.16,1.,lam);soft*=soft;vec3 r=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);float fr=pow(1.-z,4.);',
      '  if(uHollow>.5){',
      /* blown glass, a net of dashed gold on its near and far walls */
      '   vec3 b=uRot*vec3(p,-z);float f1=lines(m),f2=lines(b);vec3 gold=vec3(1.,.70,.30);',
      '   vec3 c=vec3(.016,.011,.030)+vec3(.42,.32,.80)*pow(1.-z,2.2)*.75;c+=gold*f2*.22;',
      '   float core=exp(-d*d*(6.-4.*uFound))*(uHot*.6+uFound*2.2);c+=mix(vec3(1.,.62,.22),vec3(1.,.92,.7),core*.5)*core;',
      '   c+=gold*f1*(.18+1.15*soft+uFound*.9);c+=room(r,.05)*(.07+.8*fr);',
      '   over(o,c,cov*(.80+.2*max(f1,f2)));',
      '  }else{',
      '   vec3 a=alb(m);vec3 e1=normalize(vec3(n.z,0.,-n.x)+1e-4),e2=cross(n,e1);float L0=dot(a,vec3(.4));',
      '   float gx=dot(alb(uRot*normalize(n+e1*.03)),vec3(.4))-L0,gy=dot(alb(uRot*normalize(n+e2*.03)),vec3(.4))-L0;',
      '   vec3 nn=normalize(n+(e1*gx+e2*gy)*uMat.z);r=vec3(2.*nn.z*nn.xy,2.*nn.z*nn.z-1.);lam=dot(nn,K);soft=smoothstep(-.16,1.,lam);soft*=soft;',
      '   vec3 c=a*(soft*2.35*warm()+vec3(.50,.36,.95)*(.030+.34*pow(max(dot(nn,normalize(vec3(.62,-.70,.2))),0.),2.))+.22*vec3(.95,.9,1.)*pow(max(dot(nn,uPtr),0.),3.));',
      '   vec3 spec=room(r,uMat.y);c=mix(c+spec*(uMat.w+(1.-uMat.w)*fr)*mix(1.,.6,uMat.y),a*spec*vec3(2.1,2.1,1.05)+a*soft*.5,uMat.x);',
      '   c+=a*uHot*2.4+uCol*uHot*pow(1.-z,2.)*.9;',
      /* light drains from the foot of the ball: the weight it carries */
      '   c*=mix(.62,1.,smoothstep(-1.,.25,p.y*.8+z*.5));over(o,c,cov);',
      '  }}',
      ' if(uHollow>.5&&rz>=0.)over(o,rc,rf);',
      ' vec3 c=film(mix(o.rgb,vec3(.030,.020,.060),uFog));',
      ' gl_FragColor=vec4(c*o.a+film(glow)*(1.-o.a),o.a+(1.-o.a)*gl*.25);}'
    ].join('\n');
    var ROD = LIGHT + '\n' + [
      'varying vec2 q;uniform float uW,uPx,uLen,uHot,uFog;',
      'void main(){float t=q.y/uW;if(abs(t)>1.)discard;vec2 ax=vec2(0.);',
      /* twisted by hand: the strand wanders a little as it goes */
      ' float tw=sin(q.x*.36+t*1.7+.5*sin(q.x*.05));float z=sqrt(max(1.-t*t,0.));vec3 n=normalize(vec3(tw*.22,-t,z+.12));',
      ' n.xy=uDir*n.xy;vec3 r=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);float cut=.74+.26*smoothstep(-.95,-.1,tw);',
      ' vec3 c=vec3(.82,.52,.20)*cut*(room(r,.4)*.95+pow(max(dot(n,KEY),0.),1.5)*.55*warm());',
      ' float e=abs(q.x)/(uLen*.5);c*=.35+.65*smoothstep(1.,.72,e);c+=vec3(1.,.78,.42)*uHot*(.4+.6*z);',
      ' c=film(mix(c,vec3(.030,.020,.060),uFog));float a=smoothstep(1.,1.-uPx/uW*1.6,abs(t));gl_FragColor=vec4(c*a,a);}'
    ].join('\n').replace('uniform float uW', 'uniform mat2 uDir;uniform float uW');
    var EARTH = LIGHT + '\n' + [
      'varying vec2 q;uniform sampler2D uMap;uniform float uR,uPx,uLon;uniform vec2 uTurn;',
      'void main(){vec2 p=vec2(q.x,-q.y)/uR;float d=length(p);vec3 K=normalize(vec3(-.62*uTurn.x-.66*uTurn.y,-.62*-uTurn.y+.66*uTurn.x,.28));vec3 air=vec3(.36,.62,1.);',
      ' vec2 e=p/max(d,.001);float sun=smoothstep(-.15,.95,dot(e,normalize(K.xy)));float h=max(d-1.,0.);',
      ' vec3 c=air*(exp(-h*95.)*.75+exp(-h*26.)*.20)*(.12+.88*sun);float al=clamp(max(c.b,0.),0.,1.);',
      ' if(d<1.){float z=sqrt(1.-d*d);vec3 n=vec3(p,z);vec3 m=vec3(uTurn.x*n.x+uTurn.y*n.y,-uTurn.y*n.x+uTurn.x*n.y,n.z);',
      '  m=vec3(m.x,m.y*.9063-m.z*.4226,m.y*.4226+m.z*.9063);',
      '  vec2 s=vec2(fract((atan(m.x,m.z)+uLon)/6.28319+.5),acos(clamp(m.y,-1.,1.))/3.14159);vec3 a=texture2D(uMap,s).rgb;a=a*a;',
      '  float sea=smoothstep(.02,.16,a.b-a.r);a=mix(a,vec3(.006,.030,.085),sea*.82);',
      '  float l=max(dot(n,K),0.);vec3 g=a*l*2.5*warm()+air*.006;vec3 hv=normalize(K+vec3(0.,0.,1.));g+=sea*warm()*pow(max(dot(n,hv),0.),24.)*.35;',
      '  float f=pow(1.-z,3.);g=mix(g,air*(.04+.85*sun),clamp(f*.9,0.,1.));float k=smoothstep(1.,1.-uPx*1.5,d);c=mix(c,g,k);al=mix(al,1.,k);}',
      ' gl_FragColor=vec4(film(c),al);}'
    ].join('\n');
    /* beads, stars and dust share one buffer: x y size kind, then colour+light */
    var PV = 'attribute vec4 a;attribute vec4 b;uniform vec2 uView;uniform float uDpr;varying vec4 c;varying float k;' +
      'void main(){c=b;k=a.w;gl_Position=vec4(a.x/uView.x*2.-1.,1.-a.y/uView.y*2.,0.,1.);gl_PointSize=a.z*uDpr;}';
    var PF = LIGHT + '\n' + [
      'varying vec4 c;varying float k;',
      'void main(){vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;float d=length(p);if(d>1.)discard;',
      ' if(k>.5){float z=sqrt(1.-d*d);vec3 n=vec3(p,z);vec3 r=vec3(2.*z*p,2.*z*z-1.);float l=max(dot(n,KEY),0.);',
      '  vec3 s=c.rgb*c.rgb*(l*2.*warm()+vec3(.10,.07,.2)+c.a*c.a*2.2)+room(r,.15)*.35;float a=smoothstep(1.,.72,d);gl_FragColor=vec4(film(s)*a,a);}',
      ' else{float g=exp(-d*d*4.5)*(1.-d);gl_FragColor=vec4(c.rgb*g*c.a,0.);}}'
    ].join('\n');

    brew(gl, [[QV, STONE, ['p']], [QV, ROD, ['p']], [QV, EARTH, ['p']], [PV, PF, ['a', 'b']]], function (made) { if (made) { hang(made[0], made[1], made[2], made[3]); } else { fail(); } });

    function hang(stone, rod, globe, dots) {
    var quad = gl.createBuffer(), cloud = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    function texture(url, unit, mips, done) {
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        if (mips) { gl.generateMipmap(gl.TEXTURE_2D); }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        done();
      };
      im.src = url;
    }

    /* how each stone takes the light: metal, roughness, relief, sheen */
    var MAT = { "Keter": [0, .22, .5, .05], "Chokhmah": [.25, .3, .5, .07], "Binah": [0, .03, .2, .09], "Da'at": [0, 0, 0, 0],
      "Chesed": [0, .16, .5, .05], "Gevurah": [0, .10, .5, .06], "Tiferet": [1, .30, 1.1, 1], "Netzach": [0, .12, .4, .06],
      "Hod": [0, .10, .4, .06], "Yesod": [0, .05, .9, .08], "Malkuth": [0, .2, .7, .05] };
    var SLOT = ['Keter', 'Chokhmah', 'Binah', "Da'at", 'Chesed', 'Gevurah', 'Tiferet', 'Netzach', 'Hod', 'Yesod', 'Malkuth'];
    function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); }

    var hot = tree.map(function () { return 0; }), pop = tree.map(function () { return 1; }), pv = tree.map(function () { return 0; });
    var found = 0, hover = -1, clock = 0, lon = 0.55, ready = 0, dpr = 1, w = 0, h = 0, lost = false;
    var want = { yaw: REST.yaw, pitch: REST.pitch }, lamp = [-0.3, 0.5, 0.8], lampTo = [-0.3, 0.5, 0.8];
    var drag = null, stir = 0, seen = false, raf = 0, last = 0, scale = 1, slow = 0;

    /* the scatter holds still between visits; a third of it counts as dust */
    var seed = 11, specks = [];
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var n = 0; n < 210; n++) {
      specks.push({ x: VX + rnd() * VW, y: VY + rnd() * VH, z: n < 150 ? -500 - rnd() * 900 : -140 + rnd() * 330,
        r: n < 150 ? 1.6 + 3.2 * Math.pow(rnd(), 4) : 1.6 + rnd() * 1.6, f: rnd() * 6.28, dust: n >= 150, o: 0.25 + 0.75 * rnd(), cool: rnd() });
    }

    function size() {
      var bw = cv.clientWidth, bh = cv.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2) * scale;
      w = Math.max(2, Math.round(bw * dpr)); h = Math.max(2, Math.round(bh * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    }
    function use(P) {
      gl.useProgram(P.p);
      gl.uniform3f(P.U.uPtr, lamp[0], lamp[1], lamp[2]);
      gl.uniform1f(P.U.uTime, reduceMotion ? 0 : clock);
      gl.uniform2f(P.U.uView, VW, VH);
    }
    function box(P, x, y, hw, hh, c, s) {
      gl.uniform4f(P.U.uBox, x - VX, y - VY, hw, hh); gl.uniform2f(P.U.uAx, c, s);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    function fog(z) { return Math.max(0, Math.min(0.5, -z / 420)); }

    function paint() {
      if (lost || ready < 1 || !w) { return; }
      var u = VW / w, pos = {}, i;
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      tree.forEach(function (name) { pos[name] = at(name); });

      /* stars far behind, then the Earth, then brass, stone, beads and dust */
      var back = [], front = [];
      specks.forEach(function (s) {
        var y = s.y, x = s.x;
        if (s.dust) { x += 26 * Math.sin(clock * 0.021 + s.f) ; y = VY + (((s.y - VY - clock * 1.1 * s.o) % VH) + VH) % VH; }
        var k = EYE / (EYE - s.z), sx = CX + (x - CX) + Math.sin(pose.yaw) * s.z * 0.22, sy = y - Math.sin(pose.pitch) * s.z * 0.22;
        if (s.dust) {
          /* dust shows only where it crosses the shaft from the upper left */
          var shaft = Math.exp(-Math.pow(((sx - VX) * 0.66 - (sy - VY) * 0.75 + 70) / 120, 2));
          front.push(sx - VX, sy - VY, s.r * k * 2, 0, 1, 0.82, 0.62, shaft * 0.5 * s.o);
        } else {
          var tw = s.o * (0.82 + 0.18 * Math.sin(clock * (0.3 + s.o) + s.f));
          back.push(sx - VX, sy - VY, s.r * 2, 0, 0.75 + 0.25 * s.cool, 0.8, 1 - 0.3 * s.cool, tw);
        }
      });
      var sel = cur >= 0 ? list[cur] : null;
      tree.forEach(function (name, i) {
        var p = pos[name], a0 = Math.PI * flip;
        (bySef[name] || []).forEach(function (t, j, arr) {
          var a = -Math.PI / 2 + (j / arr.length) * Math.PI * 2 + a0, on = t === sel, k = p[3] * pop[i], c = on ? [1, 0.97, 0.9] : rgb(SEF[name].c);
          if (name === 'Binah' && !on) { c = [0.62, 0.56, 0.78]; }
          var r = (2.5 + Math.min(2.6, Math.log10((t.views || 0) + 1) * 0.95)) * (on ? 1.55 : 1);
          front.push(p[0] + Math.cos(a) * MOON_R * k - VX, p[1] + Math.sin(a) * MOON_R * k - VY, r * k * 2.2, 1, c[0], c[1], c[2], on ? 0.55 : 0.12);
        });
      });
      function cloudOf(v) {
        use(dots);
        gl.uniform1f(dots.U.uDpr, 1 / u);
        gl.bindBuffer(gl.ARRAY_BUFFER, cloud);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
        gl.drawArrays(gl.POINTS, 0, v.length / 8);
        gl.disableVertexAttribArray(1);
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      }
      gl.enableVertexAttribArray(0);
      cloudOf(back);

      if (ready > 1) {
        use(globe);
        var fa = Math.PI * flip, ER = 430, ex = CX, ey = H + 398, dx = ex - CX, dy = ey - CY;
        var gx = CX + dx * Math.cos(fa) - dy * Math.sin(fa) - Math.sin(pose.yaw) * 26, gy = CY + dx * Math.sin(fa) + dy * Math.cos(fa) + Math.sin(pose.pitch) * 40;
        gl.uniform1i(globe.U.uMap, 1);
        gl.uniform1f(globe.U.uR, ER); gl.uniform1f(globe.U.uPx, u / ER);
        gl.uniform1f(globe.U.uLon, lon - pose.yaw * 0.2); gl.uniform2f(globe.U.uTurn, Math.cos(fa), Math.sin(fa) * -1);
        box(globe, gx, gy, ER * 1.25, ER * 1.25, 1, 0);
      }

      use(rod);
      PATHS.map(function (pr) { return { a: pos[pr[0]], b: pos[pr[1]], i: tree.indexOf(pr[0]), j: tree.indexOf(pr[1]) }; })
        .sort(function (m, o) { return m.a[2] + m.b[2] - o.a[2] - o.b[2]; })
        .forEach(function (m) {
          var dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], len = Math.hypot(dx, dy) || 1, k = (m.a[3] + m.b[3]) / 2, wd = 3.1 * k;
          var c = dx / len, s = dy / len;
          gl.uniform1f(rod.U.uW, wd); gl.uniform1f(rod.U.uPx, u); gl.uniform1f(rod.U.uLen, len);
          gl.uniform1f(rod.U.uHot, Math.min(hot[m.i], hot[m.j]) * 1.5); gl.uniform1f(rod.U.uFog, fog((m.a[2] + m.b[2]) / 2 - 60));
          gl.uniformMatrix2fv(rod.U.uDir, false, [c, -s, s, c]);
          box(rod, (m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2, len / 2, wd + u, c, s);
        });

      use(stone);
      gl.uniform1i(stone.U.uMap, 0);
      tree.map(function (name, i) { return { n: name, i: i, p: pos[name] }; })
        .sort(function (a, b) { return a.p[2] - b.p[2]; })
        .forEach(function (o) {
          var r = R * o.p[3] * pop[o.i], m = MAT[o.n], c = rgb(SEF[o.n].c), slot = SLOT.indexOf(o.n), U = stone.U;
          /* each stone leans its own way and turns slowly against the Tree */
          var free = o.n === 'Malkuth' ? 0 : 1, ya = pose.yaw + free * (0.5 * Math.sin(o.i * 2.4) + 0.34 * Math.sin(clock * 0.09 + o.i)), ro = free * 0.5 * Math.sin(o.i * 1.7) - Math.PI * flip;
          if (o.n === "Da'at") { ya = pose.yaw + clock * 0.12; }
          var cy = Math.cos(ya), sy = Math.sin(ya), cr = Math.cos(ro), sr = Math.sin(ro);
          gl.uniformMatrix3fv(U.uRot, false, [cr * cy, sr * cy, sy, -sr, cr, 0, -cr * sy, -sr * sy, cy]);
          gl.uniform2f(U.uTile, slot % 4, Math.floor(slot / 4));
          gl.uniform4f(U.uMat, m[0], m[1], m[2], m[3]); gl.uniform3f(U.uCol, c[0], c[1], c[2]);
          gl.uniform1f(U.uR, r); gl.uniform1f(U.uPx, u / r); gl.uniform1f(U.uHot, hot[o.i]);
          gl.uniform1f(U.uSel, sel && sel.sefirah === o.n ? 1 : 0);
          gl.uniform1f(U.uHollow, o.n === "Da'at" ? 1 : 0); gl.uniform1f(U.uFound, found); gl.uniform1f(U.uFog, fog(o.p[2]));
          box(stone, o.p[0], o.p[1], r * 2.35, r * 2.35, 1, 0);
        });
      cloudOf(front);
    }

    function frame(ts) {
      raf = 0;
      if (!seen || document.hidden || lost) { last = 0; return; }
      raf = requestAnimationFrame(frame);
      var lively = drag || stir > 0 || flip !== flipTarget || bolts > 0;
      if (last && ts - last < (lively ? 12 : 30)) { return; }
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
      if (last && lively) { slow = ts - last > 40 ? slow + 1 : Math.max(0, slow - 1); if (slow > 14 && scale > 0.55) { scale *= 0.75; slow = 0; size(); } }
      last = ts; clock += dt; lon += dt * 6.28319 / 240;
      step(dt);
      layout();
    }
    function step(dt) {
      var f = 1 - Math.exp(-dt * 5);
      if (drag) { spin = drag.v; } else {
        pose.yaw += spin * dt; spin *= Math.exp(-dt * 2.6);
        if (Math.abs(spin) < 0.25) { pose.yaw += (want.yaw - pose.yaw) * (1 - Math.exp(-dt * 2.4)); }
        pose.yaw = Math.max(-1.15, Math.min(1.15, pose.yaw));
      }
      pose.pitch += (want.pitch - pose.pitch) * f;
      for (var i = 0; i < 3; i++) { lamp[i] += (lampTo[i] - lamp[i]) * f; }
      stir = Math.max(0, stir - dt);
      found += ((document.body.classList.contains('tt-found-daat') ? 1 : nodes["Da'at"] && nodes["Da'at"].g.classList.contains('is-holding') ? 0.5 : 0) - found) * (1 - Math.exp(-dt * 2));
      var on = cur >= 0 ? tree.indexOf(list[cur].sefirah) : -1;
      hot.forEach(function (v, i) {
        hot[i] = v * Math.exp(-dt * 2.6);
        var goal = i === on ? 1.2 : i === hover ? 1.1 : 1;   // a stone rises to the hand, and settles
        pv[i] += ((goal - pop[i]) * 170 - pv[i] * 15) * dt; pop[i] += pv[i] * dt;
      });
    }
    function wake() { if (!reduceMotion && seen && !raf && !lost) { last = 0; raf = requestAnimationFrame(frame); } }

    gl3 = {
      paint: paint,
      bob: function (i) { return reduceMotion ? 0 : 2.2 * Math.sin(clock * 0.5 + i * 1.9); },
      pop: function (i) { return pop[i]; },
      hit: function (i, v) { hot[i] = Math.max(hot[i], v); stir = Math.max(stir, 1.2); },
      hover: function (i) { hover = i; stir = 1; },
      still: function () { if (reduceMotion) { var on = tree.indexOf(list[cur].sefirah); pop.forEach(function (v, i) { pop[i] = i === on ? 1.2 : 1; }); found = document.body.classList.contains('tt-found-daat') ? 1 : 0; layout(); } else { stir = 1; } }
    };
    host.insertBefore(cv, host.firstChild);   /* under the drawing, so no rod crosses a name */
    size();
    function up() { if (ready === 1) { host.parentNode.classList.add('has-gl'); } layout(); wake(); }
    texture('assets/props/thoughts-stones.webp', 0, true, function () {
      ready = 1; up();
      texture('assets/worlds/contact' + (small ? '-small' : '') + '.webp', 1, false, function () { ready = 2; layout(); });
    });

    /* the hand: the Tree follows a pointer, swings under a drag, coasts, and
       comes back to its own lean. A finger still scrolls the page. */
    var stageEl = host.parentNode;
    stageEl.addEventListener('pointermove', function (e) {
      if (reduceMotion) { return; }
      var b = stageEl.getBoundingClientRect(), nx = (e.clientX - b.left) / b.width * 2 - 1, ny = (e.clientY - b.top) / b.height * 2 - 1;
      var l = Math.hypot(nx, ny, 0.8);
      lampTo = [nx / l, -ny / l, 0.8 / l];
      if (e.pointerType === 'mouse' && !drag) { want.yaw = REST.yaw * 0.5 + nx * 0.34; want.pitch = -ny * 0.16; }
      stir = 1; wake();
    }, { passive: true });
    stageEl.addEventListener('pointerleave', function () { want.yaw = REST.yaw; want.pitch = REST.pitch; lampTo = [-0.3, 0.5, 0.8]; hover = -1; stir = 1.5; });
    var swung = false;
    stageEl.addEventListener('pointerdown', function (e) {
      if (reduceMotion || e.button || e.target.closest('button')) { return; }
      drag = { x: e.clientX, t: performance.now(), v: 0, from: e.clientX }; swung = false;
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag) { return; }
      var now = performance.now(), dx = e.clientX - drag.x;
      if (!swung && Math.abs(e.clientX - drag.from) < 7) { return; }
      swung = true;
      pose.yaw = Math.max(-1.15, Math.min(1.15, pose.yaw + dx * 0.0065));
      drag.v = 0.6 * drag.v + 0.4 * (dx * 0.0065) / Math.max(0.008, (now - drag.t) / 1000);
      drag.x = e.clientX; drag.t = now; wake();
    }, { passive: true });
    function letGo() { if (drag) { if (!swung) { spin = 0; } else { spin = Math.max(-4, Math.min(4, drag.v)); } drag = null; stir = 2; } }
    window.addEventListener('pointerup', letGo);
    window.addEventListener('pointercancel', letGo);
    stageEl.addEventListener('click', function (e) { if (swung) { swung = false; e.stopPropagation(); e.preventDefault(); } }, true);

    window.addEventListener('resize', function () { size(); layout(); });
    document.addEventListener('visibilitychange', wake);
    cv.addEventListener('webglcontextlost', function () {
      lost = true; gl3 = null; host.parentNode.classList.remove('has-gl'); cv.remove(); layout(); vectorEarth();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; wake(); }, { rootMargin: '80px' }).observe(host);
    } else { seen = true; }
    }
    }
  }

  /* place everything for the current flip and the current lean */
  function layout() {
    var pos = {};
    tree.forEach(function (name) { pos[name] = at(name); });
    function pair(p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }
    if (!gl3) {
      lines.forEach(function (l) {
        var a = pos[l.a], b = pos[l.b];
        l.n.setAttribute('x1', a[0].toFixed(1)); l.n.setAttribute('y1', a[1].toFixed(1));
        l.n.setAttribute('x2', b[0].toFixed(1)); l.n.setAttribute('y2', b[1].toFixed(1));
      });
    }
    /* the far sky slides a little against the Tree, as distance does */
    var far = gl3 ? 'translate(' + (-Math.sin(pose.yaw) * 22).toFixed(1) + ' ' + (Math.sin(pose.pitch) * 18).toFixed(1) + ') ' : '';
    var turnT = far + 'rotate(' + (180 * flip).toFixed(1) + ' ' + CX + ' ' + CY + ')';
    if (cosmos && turnT !== layout.was) { cosmos.setAttribute('transform', 'translate(0 ' + (-LIFT * flip).toFixed(1) + ') ' + turnT); ground.setAttribute('transform', turnT); layout.was = turnT; }
    var ab1 = proj(46, SEF["Da'at"].y, -40), ab2 = proj(354, SEF["Da'at"].y, -40);
    abyss.setAttribute('x1', ab1[0].toFixed(1)); abyss.setAttribute('y1', ab1[1].toFixed(1));
    abyss.setAttribute('x2', ab2[0].toFixed(1)); abyss.setAttribute('y2', ab2[1].toFixed(1));
    flash.setAttribute('points', tree.map(function (n) { return pair(pos[n]); }).join(' '));
    pillar.setAttribute('points', CLIMB.filter(function (n) { return pos[n]; }).map(function (n) { return pair(pos[n]); }).join(' '));

    tree.forEach(function (name, i) {
      var p = pos[name], n = nodes[name], k = p[3] * (gl3 ? gl3.pop(i) : 1);
      n.g.setAttribute('transform', 'translate(' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ') scale(' + k.toFixed(3) + ')');
      // the moons ride with the turn; the label stays upright, on the outward side
      n.moons.setAttribute('transform', 'rotate(' + (180 * flip).toFixed(1) + ')');
      var side = p[0] < CX - 40 ? -1 : 1;
      /* the sphere swells, its name holds one size and only steps aside */
      n.label.setAttribute('transform', 'translate(' + (MOON_R + (slim ? 4 : 8)) * side + ' 0) scale(' + (1 / k).toFixed(3) + ')');
      if (n.side !== side) {
        n.side = side;
        var off = 0, anchor = side < 0 ? 'end' : 'start';
        n.t1.setAttribute('x', off); n.t2.setAttribute('x', off);
        n.t1.setAttribute('text-anchor', anchor); n.t2.setAttribute('text-anchor', anchor);
      }
    });
    if (gl3) { gl3.paint(); }
  }

  /* The drawing scales with the arch, and words must not shrink with it. Tell
     the stylesheet how many pixels one drawing unit covers; where the arch runs
     too narrow for both lines, the names stay and the meanings step aside. */
  var slim = false;
  function fitWords() {
    var host = $('tt-tree'), u = host.clientWidth / VW;
    if (!u) { return; }
    host.style.setProperty('--px', (1 / u).toFixed(4) + 'px');
    slim = u < 0.75;
    host.classList.toggle('is-narrow', slim);
    tree.forEach(function (name) {
      nodes[name].t1.setAttribute('y', u < 0.75 ? 6 : 0);
      nodes[name].t2.setAttribute('y', Math.max(17, 15.5 / u).toFixed(1));
    });
    layout();
  }

  function turnOver() {
    flipTarget = flipTarget ? 0 : 1;
    var btn = $('tt-turn');
    btn.setAttribute('aria-pressed', flipTarget ? 'true' : 'false');
    var word = flipTarget ? 'Turn it back' : 'Turn it over';
    btn.setAttribute('aria-label', word); btn.title = word;
    $('tt-tree').classList.toggle('is-over', !!flipTarget);
    sparkLayer.textContent = '';
    if (reduceMotion) { flip = flipTarget; layout(); return; }
    // a second press mid-turn reverses from wherever the tree has got to
    var run = ++flipping, from = flip, goal = flipTarget, t0 = null;
    var dur = (gl3 ? 2100 : 1100) * Math.abs(goal - from);
    requestAnimationFrame(function frame(ts) {
      if (run !== flipping) { return; }
      if (t0 === null) { t0 = ts; }
      var k = dur ? Math.min(1, (ts - t0) / dur) : 1;
      var e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      flip = from + (goal - from) * e;
      layout();
      if (k >= 1) { flip = goal; }
      if (k < 1) { requestAnimationFrame(frame); }
    });
  }

  /* the spark: from the crown down the lightning flash to the drawn sefirah */
  function strike(t, then) {
    var k = tree.indexOf(t.sefirah);
    if (reduceMotion || k < 0) { then(); return; }
    var pts = [];
    for (var i = 0; i <= k; i++) { pts.push(at(tree[i])); }
    var segs = [], total = 0;
    for (var j = 1; j < pts.length; j++) {
      var d = Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
      segs.push(d); total += d;
    }
    sparkLayer.textContent = '';
    var trail = sv('polyline', { class: 'tt-trail',
      points: pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') }, sparkLayer);
    var dot = sv('circle', { class: 'tt-spark', r: 11, cx: pts[0][0], cy: pts[0][1], fill: 'url(#tt-spark)' }, sparkLayer);
    trail.style.strokeDasharray = total + ' ' + total;
    trail.style.strokeDashoffset = total;
    if (!total) { flare(); return; }
    var dur = 260 + total * 1.15, t0 = null, lit = -1;
    requestAnimationFrame(function frame(ts) {
      if (t0 === null) { t0 = ts; }
      // the Tree may lean while the spark runs, so the spark keeps its place on it
      for (var n = 0; n <= k; n++) { pts[n] = at(tree[n]); }
      trail.setAttribute('points', pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '));
      var p = Math.min(1, (ts - t0) / dur);
      var e = 1 - Math.pow(1 - p, 2);
      var dist = e * total, s = 0;
      while (s < segs.length - 1 && dist > segs[s]) { dist -= segs[s]; s++; }
      var f = segs[s] ? Math.min(1, dist / segs[s]) : 1;
      while (gl3 && lit < s) { lit++; gl3.hit(lit, 0.8); }
      var x = pts[s][0] + (pts[s + 1][0] - pts[s][0]) * f;
      var y = pts[s][1] + (pts[s + 1][1] - pts[s][1]) * f;
      dot.setAttribute('cx', x.toFixed(1)); dot.setAttribute('cy', y.toFixed(1));
      trail.style.strokeDashoffset = (total * (1 - e)).toFixed(1);
      if (p < 1) { requestAnimationFrame(frame); } else { flare(); }
    });
    function flare() {
      if (gl3) { gl3.hit(k, 1.1); }
      sparkLayer.classList.add('is-done');
      setTimeout(function () { sparkLayer.textContent = ''; sparkLayer.classList.remove('is-done'); }, 700);
      then();
    }
  }

  /* ── the Flaming Sword ─────────────────────────────────────────────────
     Every press throws its own bolt into its own group, so presses stack
     rather than restart. A bolt lives about three seconds, give or take:
     a jagged white strike tears through all eleven spheres almost at once,
     dies fast, and leaves a gold residue that flows from Keter down the
     zigzag, ringing each sphere it touches. The jag differs every time. */
  var boltLayer = null, bolts = 0;
  function bolt() {
    if (!boltLayer) { return; }
    var pts = tree.map(function (n) { return at(n); }), thrown = [];
    var cum = [0], total = 0;
    for (var j = 1; j < pts.length; j++) {
      total += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
      cum.push(total);
    }
    function str(list) { return list.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
    // the strike's jag: each leg broken into a few kinks thrown off the line
    for (var a = 1; a < pts.length; a++) {
      var kinks = 2 + Math.floor(Math.random() * 3);
      for (var k = 1; k <= kinks; k++) { thrown.push([a, k / (kinks + 1), Math.random() - 0.5]); }
    }
    function jagged() {
      var out = [pts[0]], leg = 1;
      function close(to) { while (leg < to) { out.push(pts[leg]); leg++; } }
      thrown.forEach(function (j) {
        close(j[0]);
        var p0 = pts[j[0] - 1], p1 = pts[j[0]], dx = p1[0] - p0[0], dy = p1[1] - p0[1];
        var len = Math.hypot(dx, dy) || 1, off = j[2] * Math.min(26, len * 0.28);
        out.push([p0[0] + dx * j[1] - dy / len * off, p0[1] + dy * j[1] + dx / len * off]);
      });
      close(pts.length);
      return out;
    }
    var jag = jagged();
    var g = sv('g', { class: 'tt-bolt' }, boltLayer);
    var glow = sv('polyline', { class: 'tt-bolt-glow', points: str(jag) }, g);
    var fork = sv('polyline', { class: 'tt-bolt-core', points: str(jag) }, g);
    var resid = sv('polyline', { class: 'tt-bolt-resid', points: str(pts) }, g);
    var head = sv('circle', { class: 'tt-bolt-head', r: 7, cx: pts[0][0], cy: pts[0][1], fill: 'url(#tt-spark)' }, g);
    var jagLen = fork.getTotalLength ? fork.getTotalLength() : total * 1.3;
    [glow, fork].forEach(function (n) { n.style.strokeDasharray = jagLen + ' ' + jagLen; n.style.strokeDashoffset = jagLen; });
    var TAIL = total * 0.22;
    resid.style.strokeDasharray = TAIL + ' ' + (total + TAIL);
    resid.style.strokeDashoffset = TAIL;

    var T = 3000 * (0.8 + Math.random() * 0.4);           // the whole bolt
    var HIT = 110 + Math.random() * 90;                    // the strike
    var FADE = 280 + Math.random() * 140;                  // its death
    var FLOW0 = HIT * 0.6;                                 // the residue sets off
    var rung = pts.map(function () { return 0; });
    var t0 = null;
    bolts++;
    $('tt-sword').classList.add('is-striking');

    function ring(i, cls) {
      var r = sv('circle', { class: 'tt-bolt-ring ' + cls, cx: pts[i][0].toFixed(1), cy: pts[i][1].toFixed(1), r: R + 4 }, g);
      setTimeout(function () { if (r.parentNode) { r.parentNode.removeChild(r); } }, 900);
    }

    if (reduceMotion) {
      glow.style.strokeDashoffset = 0; fork.style.strokeDashoffset = 0;
      g.style.transition = 'opacity .6s ease'; g.style.opacity = '1';
      setTimeout(function () { g.style.opacity = '0'; }, 250);
      setTimeout(done, 900);
      return;
    }

    requestAnimationFrame(function frame(ts) {
      if (t0 === null) { t0 = ts; }
      var t = ts - t0;
      if (gl3) {
        pts = tree.map(function (n) { return at(n); });
        if (t < HIT + FADE) { var js = str(jagged()); glow.setAttribute('points', js); fork.setAttribute('points', js); }
        resid.setAttribute('points', str(pts));
      }
      // the strike: near-instant, trickling sphere to sphere
      var h = Math.min(1, t / HIT), he = 1 - Math.pow(1 - h, 3);
      glow.style.strokeDashoffset = fork.style.strokeDashoffset = (jagLen * (1 - he)).toFixed(1);
      for (var i = 0; i < pts.length; i++) {
        if (!(rung[i] & 1) && he * total >= cum[i] - 0.5) { rung[i] |= 1; ring(i, 'is-hit'); if (gl3) { gl3.hit(i, 1); } }
      }
      var fo = t <= HIT ? 1 : Math.max(0, 1 - (t - HIT) / FADE);
      fork.style.opacity = fo.toFixed(3);
      glow.style.opacity = (fo * 0.9).toFixed(3);
      // the residue: a gold comet down the zigzag, sphere by sphere
      var q = Math.max(0, Math.min(1, (t - FLOW0) / (T - FLOW0)));
      var qe = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
      var gone = qe * (total + TAIL);
      resid.style.strokeDashoffset = (TAIL - gone).toFixed(1);
      var hd = Math.min(total, gone), s = 0;
      while (s < cum.length - 2 && hd > cum[s + 1]) { s++; }
      var segL = cum[s + 1] - cum[s] || 1, fr = Math.min(1, (hd - cum[s]) / segL);
      head.setAttribute('cx', (pts[s][0] + (pts[s + 1][0] - pts[s][0]) * fr).toFixed(1));
      head.setAttribute('cy', (pts[s][1] + (pts[s + 1][1] - pts[s][1]) * fr).toFixed(1));
      head.style.opacity = (q <= 0 ? 0 : gone > total ? Math.max(0, 1 - (gone - total) / TAIL) : 0.9).toFixed(3);
      for (var m = 0; m < pts.length; m++) {
        if (!(rung[m] & 2) && q > 0 && hd >= cum[m] - 0.5) { rung[m] |= 2; ring(m, 'is-touch'); if (gl3) { gl3.hit(m, 0.55); } }
      }
      if (t < T) { requestAnimationFrame(frame); } else { done(); }
    });

    function done() {
      g.style.transition = 'opacity .25s ease'; g.style.opacity = '0';
      setTimeout(function () { if (g.parentNode) { g.parentNode.removeChild(g); } }, 300);
      if (--bolts <= 0) { bolts = 0; $('tt-sword').classList.remove('is-striking'); }
    }
  }

  function draw() {
    var i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === cur) { i = (i + 1) % list.length; }
    strike(list[i], function () { select(i, 'draw'); });
  }

  /* clicking a sefirah walks its moons, newest first */
  function stepSef(name) {
    var group = bySef[name] || [];
    if (!group.length) { return; }
    var at = cur >= 0 && list[cur].sefirah === name ? group.indexOf(list[cur]) : -1;
    var next = at < 0 ? group[group.length - 1] : group[(at - 1 + group.length) % group.length];
    select(next._i, 'tree');
  }

  /* the card's two marks: a play inside an orbit, and a small lightning flash */
  function icon(kind) {
    var g = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false', class: 'tt-act-ico' });
    if (kind === 'watch') {
      sv('circle', { cx: 12, cy: 12, r: 9.5, class: 'tt-ico-orbit' }, g);
      sv('circle', { cx: 12, cy: 2.5, r: 1.6, class: 'tt-ico-moon' }, g);
      sv('path', { d: 'M10 8.2v7.6l6-3.8z', class: 'tt-ico-fill' }, g);
    } else {
      sv('path', { d: 'M7 3l10 6-10 6 10 6', class: 'tt-ico-line' }, g);
      [[7, 3], [17, 9], [7, 15], [17, 21]].forEach(function (p, i) {
        sv('circle', { cx: p[0], cy: p[1], r: i === 3 ? 2.2 : 1.5, class: i === 3 ? 'tt-ico-fill' : 'tt-ico-dot' }, g);
      });
    }
    return g;
  }

  /* ── the reading card ──────────────────────────────────────────────── */
  function select(i, from) {
    if (i < 0 || i >= list.length) { return; }
    cur = i;
    var t = list[i], s = SEF[t.sefirah];

    tree.forEach(function (name) { nodes[name].g.classList.toggle('is-on', name === t.sefirah); });
    list.forEach(function (o) { if (o._moon) { o._moon.classList.toggle('is-on', o === t); } });
    var almanac = document.querySelectorAll('.tt-cell.is-on');
    for (var a = 0; a < almanac.length; a++) { almanac[a].classList.remove('is-on'); }
    if (t._cell) { t._cell.classList.add('is-on'); }

    if (gl3) { gl3.still(); }
    var card = $('tt-card');
    card.style.setProperty('--c', s.c);
    card.textContent = '';

    var head = el('p', 'tt-sef');
    head.appendChild(el('span', 'tt-swatch'));
    head.appendChild(document.createTextNode(t.sefirah + ' · ' + s.en));
    var he = el('span', 'tt-he', s.he);
    he.setAttribute('lang', 'he');
    he.setAttribute('dir', 'rtl');
    head.appendChild(he);
    card.appendChild(head);

    var q = el('h2', 'tt-thought', t.title);
    card.appendChild(q);
    if (t.sub) { card.appendChild(el('p', 'tt-sub', t.sub)); }

    var meta = el('p', 'tt-meta');
    var bits = [day(t.date), 'turn ' + t._turn];
    if (t.seconds) { bits.push(clock(t.seconds)); }
    if (t.views != null) { bits.push(plural(t.views, 'view', 'views')); }
    meta.textContent = bits.join(' · ');
    card.appendChild(meta);

    var row = el('div', 'tt-actions');
    var watch = el('a', 'tt-act tt-act-watch');
    watch.appendChild(icon('watch'));
    watch.appendChild(el('span', null, 'Watch the short'));
    watch.href = watchUrl(t); watch.target = '_blank'; watch.rel = 'noopener';
    row.appendChild(watch);
    var again = el('button', 'tt-act tt-act-draw');
    again.appendChild(icon('draw'));
    again.appendChild(el('span', null, 'Draw another'));
    again.type = 'button';
    again.addEventListener('click', draw);
    row.appendChild(again);
    card.appendChild(row);

    var walk = el('div', 'tt-walk');
    var prev = list[i - 1], next = list[i + 1];
    var pb = el('button', 'tt-step', prev ? '‹ ' + prev.sefirah : '‹ the first');
    pb.type = 'button'; pb.disabled = !prev;
    pb.setAttribute('aria-label', prev ? 'The day before: ' + prev.title : 'No earlier thought');
    pb.addEventListener('click', function () { select(i - 1, 'walk'); });
    var nb = el('button', 'tt-step', next ? next.sefirah + ' ›' : 'the latest ›');
    nb.type = 'button'; nb.disabled = !next;
    nb.setAttribute('aria-label', next ? 'The day after: ' + next.title : 'No later thought yet');
    nb.addEventListener('click', function () { select(i + 1, 'walk'); });
    walk.appendChild(pb);
    walk.appendChild(el('span', 'tt-walk-note', 'one day at a time'));
    walk.appendChild(nb);
    card.appendChild(walk);

    var said_ = el('details', 'tt-said');
    var sum = el('summary', null, 'The Words (Transcript)');
    said_.appendChild(sum);
    var bodyBox = el('div', 'tt-said-body');
    said_.appendChild(bodyBox);
    said_.addEventListener('toggle', function () {
      if (said_.open && !bodyBox.childNodes.length) { fillSaid(bodyBox, t); }
    });
    if (from === 'list' || $('tt-card').dataset.keepOpen === '1') { said_.open = true; fillSaid(bodyBox, t); }
    said_.addEventListener('toggle', function () { $('tt-card').dataset.keepOpen = said_.open ? '1' : ''; });
    card.appendChild(said_);

    if (from !== 'load' && history.replaceState) {
      history.replaceState(null, '', '#' + t.id);
    }
  }

  function fillSaid(box, t, term) {
    box.textContent = '';
    box.appendChild(el('p', 'tt-wait', 'Fetching the transcript…'));
    needSaid().then(function (all) {
      box.textContent = '';
      var paras = all[t.id] || [];
      if (!paras.length) { box.appendChild(el('p', 'tt-wait', 'No transcript for this one yet.')); return; }
      paras.forEach(function (p) {
        var para = el('p', 'tt-para');
        var stamp = el('a', 'tt-stamp', clock(p[0]));
        stamp.href = watchUrl(t, p[0]); stamp.target = '_blank'; stamp.rel = 'noopener';
        stamp.setAttribute('aria-label', 'Watch from ' + clock(p[0]));
        para.appendChild(stamp);
        marked(para, p[1], term || searchTerm);
        box.appendChild(para);
      });
      box.appendChild(el('p', 'tt-note', 'Machine-transcribed from the short’s audio, then corrected. Wording may slip.'));
    }, function () {
      box.textContent = '';
      box.appendChild(el('p', 'tt-wait', 'The transcript did not load.'));
    });
  }

  /* append text with every hit of term wrapped in <mark>, safely */
  function marked(parent, text, term) {
    if (!term) { parent.appendChild(document.createTextNode(text)); return; }
    var low = text.toLowerCase(), at = 0, k;
    while ((k = low.indexOf(term, at)) !== -1) {
      if (k > at) { parent.appendChild(document.createTextNode(text.slice(at, k))); }
      parent.appendChild(el('mark', null, text.slice(k, k + term.length)));
      at = k + term.length;
    }
    if (at < text.length) { parent.appendChild(document.createTextNode(text.slice(at))); }
  }

  /* ── the almanac: one row per turn of the Tree ──────────────────────── */
  function buildAlmanac() {
    var host = $('tt-almanac');
    host.textContent = '';
    var grid = el('div', 'tt-grid');
    grid.setAttribute('role', 'grid');
    grid.setAttribute('aria-label', 'Every thought, one row per turn down the Tree');

    var head = el('div', 'tt-row tt-row-head');
    head.setAttribute('role', 'row');
    head.appendChild(el('span', 'tt-rowlab', ''));
    tree.forEach(function (name) {
      var h = el('span', 'tt-colhead');
      h.setAttribute('role', 'columnheader');
      h.style.setProperty('--c', SEF[name].c);
      h.appendChild(el('i', null));
      h.appendChild(el('b', null, name));
      head.appendChild(h);
    });
    grid.appendChild(head);

    var turns = [];
    list.forEach(function (t) {
      if (!turns.length || t._turn !== turns.length) { turns.push([]); }
      turns[turns.length - 1].push(t);
    });
    turns.forEach(function (turn, n) {
      var r = el('div', 'tt-row');
      r.setAttribute('role', 'row');
      var lab = el('span', 'tt-rowlab');
      var tb = el('b');
      tb.appendChild(el('span', 'tt-tw', 'Turn '));
      tb.appendChild(document.createTextNode(String(n + 1)));
      lab.appendChild(tb);
      lab.appendChild(el('span', null, shortDay(turn[0].date)));
      r.appendChild(lab);
      tree.forEach(function (name) {
        var t = null;
        for (var j = 0; j < turn.length; j++) { if (turn[j].sefirah === name) { t = turn[j]; break; } }
        if (!t) {
          var gap = el('span', 'tt-cell tt-gap');
          gap.setAttribute('role', 'gridcell');
          gap.setAttribute('aria-label', name + ': skipped this turn');
          r.appendChild(gap);
          return;
        }
        var b = el('button', 'tt-cell');
        b.type = 'button';
        b.setAttribute('role', 'gridcell');
        b.style.setProperty('--c', SEF[name].c);
        b.style.setProperty('--o', (0.4 + Math.min(0.6, Math.log10((t.views || 0) + 1) / 4.2)).toFixed(2));
        b.setAttribute('aria-label', name + ', ' + day(t.date) + ': ' + t.title);
        b.title = t.title + ' — ' + shortDay(t.date);
        b.addEventListener('click', function () { select(t._i, 'almanac'); scrollToCard(); });
        t._cell = b;
        r.appendChild(b);
      });
      grid.appendChild(r);
    });
    host.appendChild(grid);
    paintFrames(host);
  }

  /* The collage: a still from the middle of each short, one sprite for all.
     A thought the sprite does not hold yet keeps its sefirah's colour. */
  function paintFrames(host) {
    fetch('data/thoughts-frames.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) { throw new Error('HTTP ' + r.status); } return r.json(); })
      .then(function (f) {
        var ids = Array.isArray(f.ids) ? f.ids : [], cols = f.cols || 1;
        var rows = Math.ceil(ids.length / cols) || 1;
        var size = (cols * 100) + '% ' + (rows * 100) + '%';
        var sheet = new Image();
        sheet.decoding = 'async';
        sheet.src = f.sprite;
        return (sheet.decode ? sheet.decode().catch(function () {}) : Promise.resolve()).then(function () { hang(f, ids, cols, rows, size); });
      })
      .catch(function () { /* the colours stand */ });
    function hang(f, ids, cols, rows, size) {
        host.classList.add('has-frames');
        if (!host.querySelector('.tt-laundry')) {
          host.appendChild(el('p', 'tt-laundry',
            'Yes, the same gym shirts, week after week. Laundry happens Sundays.'));
        }
        ids.forEach(function (id, i) {
          var t = byId[id];
          if (!t || !t._cell) { return; }
          var x = cols > 1 ? (i % cols) / (cols - 1) * 100 : 0;
          var y = rows > 1 ? Math.floor(i / cols) / (rows - 1) * 100 : 0;
          var b = t._cell;
          b.classList.add('tt-framed');
          b.style.backgroundImage = 'url(' + f.sprite + ')';
          b.style.backgroundSize = size;
          b.style.backgroundPosition = x.toFixed(4) + '% ' + y.toFixed(4) + '%';
        });
    }
  }

  function scrollToCard() {
    var card = $('tt-card');
    var rect = card.getBoundingClientRect();
    if (rect.top < 0 || rect.top > window.innerHeight * 0.6) {
      card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }

  /* ── the catalogue ─────────────────────────────────────────────────── */
  function buildCatalogue() {
    var chips = $('tt-chips');
    chips.textContent = '';
    var all = el('button', 'tt-chip', 'All');
    all.type = 'button';
    all.setAttribute('aria-pressed', 'true');
    all.addEventListener('click', function () { filterSef = null; syncChips(); renderList(); });
    chips.appendChild(all);
    tree.forEach(function (name) {
      var c = el('button', 'tt-chip');
      c.type = 'button';
      c.dataset.sef = name;
      c.style.setProperty('--c', SEF[name].c);
      c.appendChild(el('i', null));
      c.appendChild(document.createTextNode(name));
      c.appendChild(el('u', null, String((bySef[name] || []).length)));
      c.setAttribute('aria-pressed', 'false');
      c.addEventListener('click', function () { filterSef = filterSef === name ? null : name; syncChips(); renderList(); });
      chips.appendChild(c);
    });

    var input = $('tt-search');
    var timer = null;
    input.addEventListener('focus', function () { needSaid().catch(function () {}); });
    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        searchTerm = input.value.trim().toLowerCase();
        if (searchTerm) { needSaid().then(renderList, renderList); } else { renderList(); }
      }, 140);
    });
    $('tt-sort').addEventListener('change', function (e) { sortBy = e.target.value; renderList(); });
    renderList();
  }

  function syncChips() {
    var cs = $('tt-chips').querySelectorAll('.tt-chip');
    for (var i = 0; i < cs.length; i++) {
      var on = cs[i].dataset.sef ? cs[i].dataset.sef === filterSef : !filterSef;
      cs[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function hitIn(t) {
    if (!searchTerm) { return { ok: true }; }
    var head = (t.title + ' ' + (t.sub || '') + ' ' + t.sefirah).toLowerCase();
    if (head.indexOf(searchTerm) !== -1) { return { ok: true }; }
    var paras = (said && said[t.id]) || [];
    for (var i = 0; i < paras.length; i++) {
      var k = paras[i][1].toLowerCase().indexOf(searchTerm);
      if (k !== -1) { return { ok: true, para: paras[i], at: k }; }
    }
    return { ok: false };
  }

  /* A brass wheel of the twelve signs stands half out of the page beside the
     catalogue. It turns as the reader moves through the year, and brings the
     sign he reads to the pointer. */
  var ORDER = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
  var wheel = null, wheelAt = null, wheelTo = 0, wheelRun = 0;
  function hangWheel(host) {
    var rail = el('div', 'tt-wheel'), im = el('img');
    rail.setAttribute('aria-hidden', 'true');
    im.src = 'assets/props/thoughts-wheel.webp'; im.alt = ''; im.width = im.height = 1600; im.loading = 'lazy'; im.decoding = 'async'; im.draggable = false;
    rail.appendChild(el('div')).appendChild(im); host.insertBefore(rail, host.firstChild);
    wheel = im; readWheel();
  }
  function readWheel() {
    if (!wheel || !wheel.isConnected) { return; }
    var mid = window.innerHeight * 0.55, box = null, r;
    Array.prototype.forEach.call(document.querySelectorAll('.tt-group[data-sign]'), function (g) { var b = g.getBoundingClientRect(); if (b.top < mid || !box) { box = g; r = b; } });
    if (!box) { return; }
    var i = ORDER.indexOf(String(box.dataset.sign).toLowerCase()), k = Math.max(0, Math.min(1, (mid - r.top) / r.height));
    /* newest first, so the year runs backward down the page */
    var want = i * 30 + (sortBy === 'old' ? k - 0.5 : 0.5 - k) * 20;
    if (wheelAt === null) { wheelAt = want; }
    wheelTo = want + Math.round((wheelAt - want) / 360) * 360;
    if (reduceMotion) { wheelAt = i * 30; wheel.style.transform = 'rotate(' + wheelAt + 'deg)'; return; }
    if (!wheelRun) { wheelRun = requestAnimationFrame(turnWheel); }
  }
  function turnWheel() {
    wheelRun = 0;
    var d = wheelTo - wheelAt;
    wheelAt += d * 0.085;
    wheel.style.transform = 'rotate(' + wheelAt.toFixed(3) + 'deg)';
    if (Math.abs(d) > 0.02) { wheelRun = requestAnimationFrame(turnWheel); }
  }
  window.addEventListener('scroll', readWheel, { passive: true });

  function renderList() {
    var host = $('tt-list');
    host.textContent = '';
    var rows = list.filter(function (t) { return !filterSef || t.sefirah === filterSef; });
    var hits = [];
    rows.forEach(function (t) { var h = hitIn(t); if (h.ok) { hits.push({ t: t, h: h }); } });
    hits.sort(function (a, b) {
      if (sortBy === 'old') { return a.t._i - b.t._i; }
      if (sortBy === 'views') { return (b.t.views || 0) - (a.t.views || 0) || b.t._i - a.t._i; }
      if (sortBy === 'tree') { return tree.indexOf(a.t.sefirah) - tree.indexOf(b.t.sefirah) || a.t._i - b.t._i; }
      return b.t._i - a.t._i;
    });

    $('tt-count').textContent = searchTerm || filterSef
      ? plural(hits.length, 'thought', 'thoughts') + ' of ' + list.length
      : plural(list.length, 'thought', 'thoughts');

    if (!hits.length) {
      host.appendChild(el('p', 'tt-empty', searchTerm && !said
        ? 'Searching the transcripts…'
        : 'Nothing here says that.'));
      return;
    }

    var ol = null, groups = el('div', 'tt-groups');
    function group() { var box = el('div', 'tt-group'); ol = el('ol', 'tt-rows'); box.appendChild(ol); groups.appendChild(box); return box; }
    var byDate = sortBy === 'new' || sortBy === 'old', lastSign = null;
    hits.forEach(function (x) {
      var t = x.t;
      var z = zodiac(t.date);
      if (byDate && z.key !== lastSign) {
        var box = group();
        var head = el('p', 'tt-signhead');
        head.style.setProperty('--sig', z.c);
        head.appendChild(el('span', 'tt-signglyph', z.glyph));
        head.appendChild(el('span', null, z.name));
        box.insertBefore(head, ol);
        box.dataset.sign = z.name;
      }
      if (!ol) { group().classList.add('tt-group-plain'); }
      lastSign = z.key;
      var li = el('li', 'tt-item');
      li.style.setProperty('--c', SEF[t.sefirah].c);
      li.style.setProperty('--sig', z.c);
      li.title = z.name;
      var btn = el('button', 'tt-itembtn');
      btn.type = 'button';
      btn.setAttribute('aria-expanded', 'false');
      var when = el('span', 'tt-when', shortDay(t.date));
      var dot = el('i', 'tt-dot');
      dot.setAttribute('title', t.sefirah);
      var what = el('span', 'tt-what');
      var ti = el('span', 'tt-title');
      marked(ti, t.title, searchTerm);
      what.appendChild(ti);
      if (t.sub) {
        var su = el('span', 'tt-itemsub');
        marked(su, t.sub, searchTerm);
        what.appendChild(su);
      }
      btn.appendChild(when);
      btn.appendChild(dot);
      btn.appendChild(what);
      btn.appendChild(el('span', 'tt-views', t.views != null ? num(t.views) : ''));
      li.appendChild(btn);

      if (x.h.para) {
        var snip = el('p', 'tt-snip');
        var txt = x.h.para[1], k = x.h.at;
        var a = Math.max(0, k - 70), b = Math.min(txt.length, k + searchTerm.length + 90);
        marked(snip, (a ? '…' + txt.slice(a, b).replace(/^[^\s]*\s+/, '') : txt.slice(a, b)) + (b < txt.length ? '…' : ''), searchTerm);
        li.appendChild(snip);
      }

      var open = el('div', 'tt-open');
      open.hidden = true;
      li.appendChild(open);
      btn.addEventListener('click', function () {
        var was = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', was ? 'false' : 'true');
        open.hidden = was;
        li.classList.toggle('is-open', !was);
        if (!was && !open.childNodes.length) {
          var acts = el('p', 'tt-openacts');
          var w = el('a', null, 'Watch the short ↗\uFE0E');
          w.href = watchUrl(t); w.target = '_blank'; w.rel = 'noopener';
          acts.appendChild(w);
          var up = el('button', 'tt-linkbtn', 'Show it on the Tree ↑');
          up.type = 'button';
          up.addEventListener('click', function () { select(t._i, 'list'); scrollToCard(); });
          acts.appendChild(up);
          open.appendChild(acts);
          var box = el('div', 'tt-said-body');
          open.appendChild(box);
          fillSaid(box, t);
        }
      });
      ol.appendChild(li);
    });
    Array.prototype.forEach.call(groups.children, function (b) { b.style.containIntrinsicSize = 'auto ' + Math.ceil(b.querySelectorAll('.tt-item').length / 2) * 5.2 + 'rem'; });
    host.appendChild(groups);
    if (byDate) { hangWheel(groups); }
  }

  /* ── stats for nerds ───────────────────────────────────────────────── */
  function nerdStats() {
    var host = $('tt-nerd');
    if (!host) { return; }
    var secs = 0, words = 0, top = null, turns = 0;
    list.forEach(function (t) {
      secs += t.seconds || 0; words += t.words || 0;
      if (!top || (t.views || 0) > (top.views || 0)) { top = t; }
      turns = Math.max(turns, t._turn);
    });
    var full = 0;
    for (var n = 1; n <= turns; n++) {
      var seen = {};
      list.forEach(function (t) { if (t._turn === n) { seen[t.sefirah] = 1; } });
      if (Object.keys(seen).length === tree.length) { full++; }
    }
    var stats = [
      [list.length, 'thoughts out'],
      [turns, 'turns begun, ' + full + ' whole'],
      [Math.round(secs / 60), 'minutes said'],
      [num(words), 'words said'],
      [num(top ? top.views : 0), 'views on the most watched'],
      [shortDay(list[list.length - 1].date), 'the latest']
    ];
    host.textContent = '';
    stats.forEach(function (s) {
      var d = el('div');
      d.appendChild(el('b', null, String(s[0])));
      d.appendChild(el('span', null, s[1]));
      host.appendChild(d);
    });
    if (data.viewsAsOf) {
      var foot = el('p', 'tt-asof', 'Views as counted on ' + day(data.viewsAsOf) + '.');
      host.parentNode.appendChild(foot);
    }
  }

  /* ── boot ──────────────────────────────────────────────────────────── */
  function start(d) {
    data = d;
    tree = Array.isArray(d.tree) ? d.tree : [];
    list = (Array.isArray(d.thoughts) ? d.thoughts : []).filter(function (t) { return SEF[t.sefirah]; });
    if (!list.length) { return; }
    var turn = 0, prev = 99;
    list.forEach(function (t, i) {
      t._i = i;
      var k = tree.indexOf(t.sefirah);
      if (k <= prev) { turn++; }
      prev = k;
      t._turn = turn;
      byId[t.id] = t;
      (bySef[t.sefirah] = bySef[t.sefirah] || []).push(t);
    });

    wireSaturn();
    // the Flaming Sword: the spark runs the whole flash, crown to kingdom
    $('tt-sword').addEventListener('click', bolt);
    tallyHunt();
    $('tt-waiting').hidden = true;
    $('tt-stage').hidden = false;
    buildTree();
    fitWords();
    if ('ResizeObserver' in window) { new ResizeObserver(fitWords).observe($('tt-tree')); } else { window.addEventListener('resize', fitWords); }
    buildAlmanac();
    buildCatalogue();
    nerdStats();
    $('tt-turn').addEventListener('click', turnOver);

    window.addEventListener('hashchange', function () {
      var id = '';
      try { id = decodeURIComponent((location.hash || '').slice(1)); } catch (e) { return; }
      if (byId[id] && byId[id]._i !== cur) { select(byId[id]._i, 'load'); }
    });
    var want = decodeURIComponent((location.hash || '').slice(1));
    if (want && byId[want]) {
      select(byId[want]._i, 'load');
    } else {
      var i = Math.floor(Math.random() * list.length);
      select(i, 'load');
      if (!reduceMotion) {
        // the first draw lands with a strike once the tree scrolls into view
        var tr = $('tt-tree');
        var fired = false;
        var go = function () { if (fired) { return; } fired = true; strike(list[i], function () {}); };
        if ('IntersectionObserver' in window) {
          var io = new IntersectionObserver(function (es) {
            if (es[0].isIntersecting) { io.disconnect(); setTimeout(go, 250); }
          }, { threshold: 0.4 });
          io.observe(tr);
        }
      }
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    fetch('data/thoughts.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) { throw new Error('HTTP ' + r.status); } return r.json(); })
      .then(start)
      .catch(function () {
        var w = $('tt-waiting');
        if (!w) { return; }
        w.textContent = '';
        w.appendChild(el('h3', null, 'The Tree did not load'));
      });
  });
})();
