/* The 404's five small jobs.
 *   .lost-path    ←  the address the visitor tried, read back via textContent
 *   [data-random] ←  the red pill: a real page, picked from the masthead nav
 *                    (the blue pill needs no script: it leaves the site)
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
    red.addEventListener('click', function (e) {
      e.preventDefault();
      location.href = pages[Math.floor(Math.random() * pages.length)];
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
    var img = link.querySelector('img');
    var title = link.querySelector('b');
    var tag = link.querySelector('q');
    var thoughts = [], last = -1;
    /* The first line of every thought names its sefirah; the tagline takes
       one of the lines after it. */
    var tagline = function (t) {
      var lines = (t.lines || []).slice(1);
      if (lines.length) { return lines[Math.floor(Math.random() * lines.length)]; }
      /* No lines: drop the sefirah sentence, then split the run-on where a
         lowercase word meets a capital one, and keep one clause. */
      var rest = (t.text || '').replace(/^[^.]*\.\s*/, '');
      var parts = rest.split(/(?<=[a-z]) (?=[A-Z])/).filter(function (p) {
        return p.split(" ").length > 3 && !/ (a|an|the|of|to|in|on|with|and|or|for|by|from)$/i.test(p);
      });
      return parts[Math.floor(Math.random() * parts.length)] || '';
    };
    var draw = function () {
      var i = Math.floor(Math.random() * thoughts.length);
      if (thoughts.length > 1 && i === last) { i = (i + 1) % thoughts.length; }
      last = i;
      var t = thoughts[i];
      link.href = t.url;
      img.src = t.thumb || '';
      title.textContent = t.title;
      tag.textContent = tagline(t).replace(/[^\p{L}\p{N}\p{P}\p{Zs}]/gu, '').trim();
      tag.hidden = !tag.textContent;
    };
    fetch('data/thoughts.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        thoughts = ((data && data.thoughts) || []).filter(function (t) {
          return t && t.url && t.title;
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
  var size = 16, cols = 0, drops = [], w = 0, h = 0;

  function fit() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = cv.clientWidth; h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(w / size);
    drops = [];
    for (var i = 0; i < cols; i++) { drops[i] = Math.random() * (still ? h : -h) / size; }
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
  }

  function step() {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.fillRect(0, 0, w, h);
    ctx.font = size + 'px ui-monospace, Menlo, Consolas, monospace';
    for (var i = 0; i < cols; i++) {
      var y = drops[i] * size;
      ctx.fillStyle = Math.random() < 0.04 ? '#e8c887' : (Math.random() < 0.5 ? '#39ff6a' : '#1fa847');
      ctx.fillText(glyphs.charAt(Math.floor(Math.random() * glyphs.length)), i * size, y);
      if (y > h && Math.random() > 0.975) { drops[i] = 0; }
      drops[i] += 1;
    }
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
