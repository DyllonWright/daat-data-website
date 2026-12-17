/* The 404's small jobs.
 *   .lost-path    ←  the address the visitor tried, read back via textContent
 *   [data-random] ←  the red pill: a real page, picked from the masthead nav
 *                    (the blue pill keeps its own address: it leaves the site)
 *   [data-pill]   ←  both pills turn under the pointer and spin on a press
 *   .lost-stage   ←  a press swaps Saturn between its gold and matrix skins
 *   .lost-gold    ←  the gold pill: one upside down thought from data/thoughts.json
 *   .lost-rain    ←  digital rain; one still frame under reduced motion
 * Every URL resolves against <base href="/">, so the page works at any depth.
 */
(function () {
  'use strict';

  /* ── the path, read back ── */
  var pathEl = document.querySelector('.lost-path');
  if (pathEl) {
    var tried = location.pathname + location.search + location.hash;
    try { tried = decodeURIComponent(tried); } catch (e) { /* keep it raw */ }
    if (tried.length > 160) { tried = tried.slice(0, 160) + '…'; }
    pathEl.textContent = tried;
  }

  /* ── the red pill ── */
  var red = document.querySelector('[data-random]');
  var pages = Array.prototype.map.call(
    document.querySelectorAll('.sitenav a[href]'),
    function (a) { return a.href; }
  ).filter(function (href) { return href && href !== location.href; });
  if (red && pages.length) {
    /* A fresh page each time the pill draws the eye, set before the press, so
       a middle click or a long press lands somewhere random as well. */
    var deal = function () { red.href = pages[Math.floor(Math.random() * pages.length)]; };
    deal();
    window.addEventListener('pageshow', deal);
  }

  /* ── the glass ──
     Each sheet holds 40 frames of one full turn, eight across and five down.
     A mouse over a pill turns it under its light; a press spins it once and
     then follows the link. */
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  Array.prototype.forEach.call(document.querySelectorAll('[data-pill]'), function (pill) {
    var img = pill.querySelector('.pill-glass img');
    if (!img || calm) { return; }
    var N = 40, pos = 0, want = 0, shown = 0, going = false, then = 0, spin = null, through = false;
    function tick(now) {
      var dt = Math.min(50, now - (then || now));
      then = now;
      if (spin) {
        if (spin.t0 === null) { spin.t0 = now; }
        var p = Math.min(1, (now - spin.t0) / 620);
        pos = spin.from + N * (p * p * (3 - 2 * p));
        if (p === 1) { pos = spin.from; spin = null; }
      } else {
        pos += (want - pos) * (1 - Math.exp(-dt / 150));
      }
      var f = ((Math.round(pos) % N) + N) % N;
      if (f !== shown) {
        shown = f;
        img.style.setProperty('--col', f % 8);
        img.style.setProperty('--row', Math.floor(f / 8));
      }
      if (spin || Math.abs(want - pos) > 0.05) { requestAnimationFrame(tick); } else { going = false; then = 0; }
    }
    function wake() { if (!going) { going = true; requestAnimationFrame(tick); } }
    if (fine) {
      pill.addEventListener('pointermove', function (e) {
        var b = pill.getBoundingClientRect();
        want = ((e.clientX - b.left) / b.width - 0.5) * 15;
        wake();
      });
      pill.addEventListener('pointerleave', function () { want = 0; wake(); });
    }
    pill.addEventListener('click', function (e) {
      if (through || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { return; }
      e.preventDefault();
      if (spin) { return; }
      spin = { from: pos, t0: null };
      wake();
      /* The link's own click carries its rel, so the blue pill sends no referrer. */
      setTimeout(function () { through = true; pill.click(); through = false; }, 520);
    });
  });

  /* ── the terminal leans toward the pointer ── */
  var term = document.querySelector('.lost-term');
  if (term && fine && !calm) {
    term.addEventListener('pointermove', function (e) {
      var b = term.getBoundingClientRect();
      term.style.setProperty('--ry', (((e.clientX - b.left) / b.width - 0.5) * 5).toFixed(2) + 'deg');
      term.style.setProperty('--rx', ((0.5 - (e.clientY - b.top) / b.height) * 4).toFixed(2) + 'deg');
    });
    term.addEventListener('pointerleave', function () {
      term.style.setProperty('--ry', '0deg');
      term.style.setProperty('--rx', '0deg');
    });
  }

  /* ── Saturn's two skins ── */
  var stage = document.querySelector('.lost-stage');
  if (stage) {
    stage.addEventListener('click', function () {
      stage.dataset.skin = stage.dataset.skin === 'gold' ? 'matrix' : 'gold';
    });
  }

  /* ── the gold pill: an upside down thought of the day ── */
  var gold = document.querySelector('.lost-gold');
  if (gold && window.fetch) {
    var link = gold.querySelector('.lost-vid');
    var title = link.querySelector('b');
    var tag = link.querySelector('q');
    var thoughts = [], last = -1;
    var draw = function () {
      var i = Math.floor(Math.random() * thoughts.length);
      if (thoughts.length > 1 && i === last) { i = (i + 1) % thoughts.length; }
      last = i;
      var t = thoughts[i];
      link.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(t.yt);
      title.textContent = t.title;
      tag.textContent = (t.sub || '').replace(/[^\p{L}\p{N}\p{P}\p{Zs}]/gu, '').trim();
      tag.hidden = !tag.textContent;
    };
    fetch('data/thoughts.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        thoughts = ((data && data.thoughts) || []).filter(function (t) {
          return t && t.yt && t.title;
        });
        if (!thoughts.length) { return; }
        draw();
        gold.hidden = false;
        gold.querySelector('.lost-again').addEventListener('click', draw);
      })
      .catch(function () { /* no gold pill today; the other two still work */ });
  }

  /* ── digital rain ── */
  var cv = document.querySelector('.lost-rain');
  if (!cv || !cv.getContext) { return; }
  var ctx = cv.getContext('2d');
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var glyphs = 'אבגדהוזחטיכלמנסעפצקרשת0123456789ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ∴☿♄';
  /* Two depths: small dim columns far off, larger bright ones nearer. */
  var sheets = [{ size: 13, pace: 0.6, lit: 0.42 }, { size: 22, pace: 1, lit: 1 }];
  var w = 0, h = 0;

  function fit() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = cv.clientWidth; h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sheets.forEach(function (s) {
      s.drops = [];
      for (var i = 0; i < Math.ceil(w / s.size); i++) {
        s.drops[i] = (Math.random() * 2 - (still ? 0 : 1)) * h / s.size;
      }
    });
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
  }

  function step() {
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.075)';
    ctx.fillRect(0, 0, w, h);
    sheets.forEach(function (s) {
      ctx.globalAlpha = s.lit;
      ctx.font = s.size + 'px ui-monospace, Menlo, Consolas, monospace';
      for (var i = 0; i < s.drops.length; i++) {
        var was = Math.floor(s.drops[i]);
        s.drops[i] += s.pace;
        if (Math.floor(s.drops[i]) === was) { continue; }
        var y = was * s.size, r = Math.random();
        ctx.fillStyle = r < 0.03 ? '#ffdf9c' : (r < 0.5 ? '#4dff7c' : '#1fa847');
        ctx.fillText(glyphs.charAt(Math.floor(Math.random() * glyphs.length)), i * s.size, y);
        if (y > h && Math.random() > 0.965) { s.drops[i] = 0; }
      }
    });
  }

  fit();
  if (still) {
    for (var n = 0; n < 60; n++) { step(); }
    return;
  }
  var then = 0;
  (function loop(t) {
    if (t - then > 55) { step(); then = t; }
    requestAnimationFrame(loop);
  })(0);
  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(fit, 150);
  });
})();
