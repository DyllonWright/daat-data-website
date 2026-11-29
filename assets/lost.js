/* Chapel Perilous: the 404's three small jobs.
 *   .lost-path    ←  the address the visitor tried, read back via textContent
 *   .lost-idea    ←  one random line from data/jokes.json (the Horrible Ideas list)
 *   [data-random] ←  a door to a real page, picked from the masthead nav
 * Every URL here resolves against <base href="/">, so the page works at any
 * depth Cloudflare Pages serves it from.
 */
(function () {
  'use strict';

  /* ── the path, read back ── */
  var pathEl = document.querySelector('.lost-path');
  if (pathEl) {
    var tried = location.pathname + location.search + location.hash;
    try { tried = decodeURIComponent(tried); } catch (e) { /* keep it raw */ }
    if (tried.length > 240) { tried = tried.slice(0, 240) + '…'; }
    pathEl.textContent = tried;
  }

  /* ── a door to somewhere random ── */
  var randomBtn = document.querySelector('[data-random]');
  var pages = Array.prototype.map.call(
    document.querySelectorAll('.sitenav a[href]'),
    function (a) { return a.href; }
  ).filter(function (href) { return href && href !== location.href; });
  if (randomBtn && pages.length) {
    randomBtn.hidden = false;
    randomBtn.addEventListener('click', function () {
      location.href = pages[Math.floor(Math.random() * pages.length)];
    });
  }

  /* ── one horrible idea ── */
  var idea = document.querySelector('.lost-idea');
  if (!idea || !window.fetch) { return; }
  var quoteEl = idea.querySelector('blockquote');
  var srcEl = idea.querySelector('.lost-src');
  var sepEl = idea.querySelector('.lost-src-sep');
  var againBtn = idea.querySelector('[data-again]');
  var jokes = [], last = -1;

  function show() {
    var i = Math.floor(Math.random() * jokes.length);
    if (jokes.length > 1 && i === last) { i = (i + 1) % jokes.length; }
    last = i;
    var q = jokes[i];
    quoteEl.textContent = q.text;
    if (q.back) {
      var back = document.createElement('span');
      back.className = 'back';
      back.textContent = q.back;
      quoteEl.appendChild(back);
    }
    srcEl.textContent = q.src || '';
    if (sepEl) { sepEl.hidden = !q.src; }
  }

  fetch('data/jokes.json')
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      jokes = ((data && data.jokes) || []).filter(function (q) {
        return q && typeof q.text === 'string' && q.text;
      });
      if (!jokes.length) { return; }
      show();
      idea.hidden = false;
      if (againBtn && jokes.length > 1) {
        againBtn.hidden = false;
        againBtn.addEventListener('click', show);
      }
    })
    .catch(function () { /* the room stays quiet; the doors still work */ });
})();
