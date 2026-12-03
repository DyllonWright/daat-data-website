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

  var R = 21;              // a sefirah's radius
  var MOON_R = R + 11;     // the orbit its thoughts ride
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

  /* the point p turned by the current flip about the tree's centre */
  function turned(x, y) {
    var a = Math.PI * flip;
    var dx = x - CX, dy = y - CY;
    return [CX + dx * Math.cos(a) - dy * Math.sin(a), CY + dx * Math.sin(a) + dy * Math.cos(a)];
  }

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
    var svg = sv('svg', { viewBox: '-74 -66 ' + (W + 148) + ' ' + (H + 132), role: 'group', 'aria-label': 'The Tree of Life, eleven sefirot' });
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

    buildCosmos(svg, defs);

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
        sv('ellipse', { class: 'tt-ring', cx: 0, cy: 0, rx: R + 15, ry: 6.5, transform: 'rotate(-18)' }, g);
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
      var t1 = sv('text', { class: 'tt-name', y: -2 }, label);
      t1.textContent = name;
      var t2 = sv('text', { class: 'tt-en', y: 12 }, label);
      t2.textContent = s.en.toUpperCase() + ' · ' + count;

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
      nodes[name] = { g: g, label: label, t1: t1, t2: t2 };
    });

    svg.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType || 'mouse'; }, true);
    host.textContent = '';
    host.appendChild(svg);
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
    function right() { foundHunt('saturn'); sat.setAttribute('aria-label', 'A small ringed planet, right way up'); }
    sat.addEventListener('click', right);
    sat.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); right(); }
    });
  }

  /* ── the backdrop: space, the three veils above the crown, Earth below
     the kingdom. Everything here turns with the Tree. Above Keter sit the
     veils of negative existence, innermost first: Ein Sof Aur (limitless
     light), Ein Sof (the limitless), Ein (nothing). */
  var cosmos = null;
  function buildCosmos(svg, defs) {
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
      sv('circle', { class: 'tt-star', cx: (-70 + rnd() * (W + 140)).toFixed(1), cy: (-52 + rnd() * (H + 104)).toFixed(1),
        r: (0.4 + rnd() * 0.9).toFixed(2), style: 'opacity:' + (0.15 + rnd() * 0.4).toFixed(2) }, cosmos);
    }
    // constellations, loosely, in the margins: Cassiopeia, the Big Dipper,
    // Orion, Scorpius' tail
    [
      [[-52, 8], [-32, 30], [-14, 12], [6, 34], [26, 6]],
      [[350, -44], [370, -36], [390, -26], [408, -12], [440, -14], [448, 14], [416, 18], [408, -12]],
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
    sv('circle', { class: 'tt-earth', cx: ecx, cy: ecy, r: er, fill: 'url(#tt-earth)' }, cosmos);
    // real coastlines (Natural Earth, public domain), fetched once the Tree
    // stands, projected here so the globe can turn
    var land = sv('g', { class: 'tt-land', 'clip-path': 'url(#tt-earth-clip)' }, cosmos);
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
    var eName = sv('text', { class: 'tt-veil-name tt-earth-name', x: ecx, y: H + 58, 'text-anchor': 'middle' }, cosmos);
    var eHe = sv('tspan', { class: 'tt-veil-he', lang: 'he' }, eName);
    eHe.textContent = 'ארץ';
    eHe.setAttribute('direction', 'rtl');
    sv('tspan', { dx: 4 }, eName).textContent = 'ERETZ';
    rosyCross(defs);
    sv('path', { class: 'tt-limb', d: 'M' + (CX - 300) + ' ' + (H + 86) + ' Q ' + CX + ' ' + (H - 54) + ' ' + (CX + 300) + ' ' + (H + 86) }, cosmos);
    // the veils, arcs over the crown
    var k = SEF.Keter, veils = [['Ein Sof Aur', 'אין סוף אור', 44],
      ['Ein Sof', 'אין סוף', 72], ['Ein', 'אין', 100]];
    sv('circle', { cx: k.x, cy: k.y, r: 60, fill: 'url(#tt-aur)' }, cosmos);
    veils.forEach(function (v, n) {
      var r = v[2];
      sv('path', { class: 'tt-veil tt-veil-' + n,
        d: 'M' + (k.x - r) + ' ' + k.y + ' A ' + r + ' ' + r + ' 0 0 1 ' + (k.x + r) + ' ' + k.y }, cosmos);
      var t = sv('text', { class: 'tt-veil-name', x: k.x, y: k.y - r - 3, 'text-anchor': 'middle' }, cosmos);
      var he = sv('tspan', { class: 'tt-veil-he', lang: 'he' }, t);
      he.textContent = v[1];
      he.setAttribute('direction', 'rtl');
      var en = sv('tspan', { dx: 4 }, t);
      en.textContent = v[0].toUpperCase();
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

  /* place everything for the current flip */
  function layout() {
    var pos = {};
    tree.forEach(function (name) { pos[name] = turned(SEF[name].x, SEF[name].y); });
    lines.forEach(function (l) {
      var a = pos[l.a], b = pos[l.b];
      l.n.setAttribute('x1', a[0].toFixed(1)); l.n.setAttribute('y1', a[1].toFixed(1));
      l.n.setAttribute('x2', b[0].toFixed(1)); l.n.setAttribute('y2', b[1].toFixed(1));
    });
    if (cosmos) { cosmos.setAttribute('transform', 'rotate(' + (180 * flip).toFixed(1) + ' ' + CX + ' ' + CY + ')'); }
    var ab1 = turned(46, SEF["Da'at"].y), ab2 = turned(354, SEF["Da'at"].y);
    abyss.setAttribute('x1', ab1[0].toFixed(1)); abyss.setAttribute('y1', ab1[1].toFixed(1));
    abyss.setAttribute('x2', ab2[0].toFixed(1)); abyss.setAttribute('y2', ab2[1].toFixed(1));
    flash.setAttribute('points', tree.map(function (n) { return pos[n][0].toFixed(1) + ',' + pos[n][1].toFixed(1); }).join(' '));
    pillar.setAttribute('points', CLIMB.filter(function (n) { return pos[n]; })
      .map(function (n) { return pos[n][0].toFixed(1) + ',' + pos[n][1].toFixed(1); }).join(' '));

    tree.forEach(function (name) {
      var p = pos[name], n = nodes[name];
      n.g.setAttribute('transform', 'translate(' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')');
      // the moons ride with the turn; the label stays upright, on the outward side
      n.g.querySelector('.tt-moons').setAttribute('transform', 'rotate(' + (180 * flip).toFixed(1) + ')');
      var side = p[0] < CX - 4 ? -1 : 1;
      var off = (MOON_R + 9) * side;
      var anchor = side < 0 ? 'end' : 'start';
      n.t1.setAttribute('x', off); n.t2.setAttribute('x', off);
      n.t1.setAttribute('text-anchor', anchor); n.t2.setAttribute('text-anchor', anchor);
    });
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
    var dur = 1100 * Math.abs(goal - from);
    requestAnimationFrame(function frame(ts) {
      if (run !== flipping) { return; }
      if (t0 === null) { t0 = ts; }
      var k = dur ? Math.min(1, (ts - t0) / dur) : 1;
      var e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      flip = from + (goal - from) * e;
      layout();
      if (k < 1) { requestAnimationFrame(frame); }
    });
  }

  /* the spark: from the crown down the lightning flash to the drawn sefirah */
  function strike(t, then) {
    var k = tree.indexOf(t.sefirah);
    if (reduceMotion || k < 0) { then(); return; }
    var pts = [];
    for (var i = 0; i <= k; i++) { pts.push(turned(SEF[tree[i]].x, SEF[tree[i]].y)); }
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
    var dur = 260 + total * 1.15, t0 = null;
    requestAnimationFrame(function frame(ts) {
      if (t0 === null) { t0 = ts; }
      var p = Math.min(1, (ts - t0) / dur);
      var e = 1 - Math.pow(1 - p, 2);
      var dist = e * total, s = 0;
      while (s < segs.length - 1 && dist > segs[s]) { dist -= segs[s]; s++; }
      var f = segs[s] ? Math.min(1, dist / segs[s]) : 1;
      var x = pts[s][0] + (pts[s + 1][0] - pts[s][0]) * f;
      var y = pts[s][1] + (pts[s + 1][1] - pts[s][1]) * f;
      dot.setAttribute('cx', x.toFixed(1)); dot.setAttribute('cy', y.toFixed(1));
      trail.style.strokeDashoffset = (total * (1 - e)).toFixed(1);
      if (p < 1) { requestAnimationFrame(frame); } else { flare(); }
    });
    function flare() {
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
    var pts = tree.map(function (n) { return turned(SEF[n].x, SEF[n].y); });
    var cum = [0], total = 0;
    for (var j = 1; j < pts.length; j++) {
      total += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
      cum.push(total);
    }
    function str(list) { return list.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
    // the strike's jag: each leg broken into a few kinks thrown off the line
    var jag = [pts[0]];
    for (var a = 1; a < pts.length; a++) {
      var p0 = pts[a - 1], p1 = pts[a], dx = p1[0] - p0[0], dy = p1[1] - p0[1];
      var len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, kinks = 2 + Math.floor(Math.random() * 3);
      for (var k = 1; k <= kinks; k++) {
        var f = k / (kinks + 1), off = (Math.random() - 0.5) * Math.min(26, len * 0.28);
        jag.push([p0[0] + dx * f + nx * off, p0[1] + dy * f + ny * off]);
      }
      jag.push(p1);
    }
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
      // the strike: near-instant, trickling sphere to sphere
      var h = Math.min(1, t / HIT), he = 1 - Math.pow(1 - h, 3);
      glow.style.strokeDashoffset = fork.style.strokeDashoffset = (jagLen * (1 - he)).toFixed(1);
      for (var i = 0; i < pts.length; i++) {
        if (!(rung[i] & 1) && he * total >= cum[i] - 0.5) { rung[i] |= 1; ring(i, 'is-hit'); }
      }
      var fo = t <= HIT ? 1 : Math.max(0, 1 - (t - HIT) / FADE);
      fork.style.opacity = fo.toFixed(3);
      glow.style.opacity = (fo * 0.9).toFixed(3);
      // the residue: a gold comet down the zigzag, sphere by sphere
      var q = Math.max(0, Math.min(1, (t - FLOW0) / (T - FLOW0)));
      var qe = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
      var at = qe * (total + TAIL);
      resid.style.strokeDashoffset = (TAIL - at).toFixed(1);
      var hd = Math.min(total, at), s = 0;
      while (s < cum.length - 2 && hd > cum[s + 1]) { s++; }
      var segL = cum[s + 1] - cum[s] || 1, fr = Math.min(1, (hd - cum[s]) / segL);
      head.setAttribute('cx', (pts[s][0] + (pts[s + 1][0] - pts[s][0]) * fr).toFixed(1));
      head.setAttribute('cy', (pts[s][1] + (pts[s + 1][1] - pts[s][1]) * fr).toFixed(1));
      head.style.opacity = (q <= 0 ? 0 : at > total ? Math.max(0, 1 - (at - total) / TAIL) : 0.9).toFixed(3);
      for (var m = 0; m < pts.length; m++) {
        if (!(rung[m] & 2) && q > 0 && hd >= cum[m] - 0.5) { rung[m] |= 2; ring(m, 'is-touch'); }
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
      })
      .catch(function () { /* the colours stand */ });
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

    var ol = el('ol', 'tt-rows');
    var byDate = sortBy === 'new' || sortBy === 'old', lastSign = null;
    hits.forEach(function (x) {
      var t = x.t;
      var z = zodiac(t.date);
      if (byDate && z.key !== lastSign) {
        var head = el('li', 'tt-signhead');
        head.style.setProperty('--sig', z.c);
        head.appendChild(el('span', 'tt-signglyph', z.glyph));
        head.appendChild(el('span', null, z.name));
        ol.appendChild(head);
      }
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
        if (!was && !open.childNodes.length) {
          var acts = el('p', 'tt-openacts');
          var w = el('a', null, 'Watch the short ↗');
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
    host.appendChild(ol);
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
    buildAlmanac();
    buildCatalogue();
    nerdStats();
    $('tt-turn').addEventListener('click', turnOver);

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
