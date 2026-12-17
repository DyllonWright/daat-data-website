/* Horrible Ideas: the quote list, the shirt bay and the downloadable card.
 *   .q-list  ←  data/jokes.json
 *   card QR  ←  data/quote-qr.json (baked by scripts/build-quote-qr.py)
 */
(function () {
  'use strict';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text != null) { n.textContent = text; }
    return n;
  }
  function getJSON(url) {
    return fetch(url).then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  var list = document.querySelector('.q-list');
  var bay = document.querySelector('.bay');
  if (!list || !bay) { return; }

  var stage = bay.querySelector('.stage');
  var shirt = bay.querySelector('.shirt');
  var front = bay.querySelector('.side.front');
  var rear = bay.querySelector('.side.rear');
  var canvas = bay.querySelector('canvas');
  var views = { shirt: bay.querySelector('.shirt-view'), card: bay.querySelector('.card-view') };
  var tabs = bay.querySelectorAll('[data-view]');
  var quotes = [], codes = {}, fallback = 'https://daatdata.net/horrible-ideas';
  var current = null, turn = 0;
  var logo = new Image();
  logo.src = 'assets/logo-mark-224.png';
  logo.onload = function () { if (current) { drawCard(current); } };

  /* ── shirt ──
     Four renders of one sewn and draped cloth: two sides, two dyes. The words
     go through the folds: each pixel of ink slides along the slope of the
     cloth under it and takes the light that cloth takes. */
  var TW = 800, TH = 864, cloth = {}, inks = [];
  [front, rear].forEach(function (side, k) {
    ['black', 'bone'].forEach(function (dye) {
      var im = el('img', 'tee tee-' + dye);
      im.alt = ''; im.draggable = false; im.decoding = 'async'; im.width = TW; im.height = TH;
      im.dataset.src = 'assets/props/horrible-tee-' + dye + '-' + 'fb'.charAt(k) + '.webp';
      side.appendChild(im);
    });
    var c = el('canvas', 'ink');
    c.width = TW; c.height = TH; c.setAttribute('role', 'img');
    side.appendChild(c); inks.push(c);
  });
  function unfold() {
    bay.querySelectorAll('.tee[data-src]').forEach(function (im) {
      im.onload = function () { if (im.classList.contains('tee-bone')) { readCloth(im); } };
      im.src = im.dataset.src; im.removeAttribute('data-src');
    });
  }
  function soften(src, w, h, r) {
    function pass(a, n, m, sn, sm) {
      var b = new Float32Array(a.length), i, j, t;
      for (i = 0; i < n; i++) {
        t = 0;
        for (j = -r; j <= r; j++) { t += a[i * sn + Math.max(0, j) * sm]; }
        for (j = 0; j < m; j++) { b[i * sn + j * sm] = t / (2 * r + 1); t += a[i * sn + Math.min(m - 1, j + r + 1) * sm] - a[i * sn + Math.max(0, j - r) * sm]; }
      }
      return b;
    }
    return pass(pass(src, h, w, w, 1), w, h, 1, w);
  }
  /* the pale cloth shows its folds best, so it serves as the map for both */
  function readCloth(im) {
    var k = rear.contains(im) ? 1 : 0, w = TW / 2, h = TH / 2, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    c.width = w; c.height = h; x.drawImage(im, 0, 0, w, h);
    var p = x.getImageData(0, 0, w, h).data, L = new Float32Array(w * h), i, sum = 0, n = 0;
    for (i = 0; i < w * h; i++) { L[i] = (p[i * 4] * 0.4 + p[i * 4 + 1] * 0.5 + p[i * 4 + 2] * 0.1) / 255; if (p[i * 4 + 3] > 250) { sum += L[i]; n++; } }
    /* outside the cloth, stand the mean in, so no edge can drag a letter */
    for (i = 0; i < w * h; i++) { if (p[i * 4 + 3] < 250) { L[i] = sum / (n || 1); } }
    cloth[k] = { L: soften(L, w, h, 1), S: soften(soften(L, w, h, 7), w, h, 7), w: w, h: h, mean: sum / (n || 1) };
    if (current) { dressShirt(current); }
  }
  /* Break a line the way a sign painter would: try every count of rows, keep
     the rows near one length, and never strand a short word by itself. */
  function compose(c, b) {
    var words = b.text.split(' '), n = words.length, best = null, WIDE = 340;
    face(c, 680, 100, true);
    function row(i, j) { var t = words.slice(i, j).join(' '); return { t: t, w: c.measureText(t).width, lone: j - i === 1 && n > 1 && words[i].replace(/[^A-Za-z]/g, '').length < 5 }; }
    for (var k = 1; k <= Math.min(n, 8); k++) {
      var mean = row(0, n).w / k, cost = [[0]], from = [[0]], i, j, m;
      for (m = 1; m <= k; m++) {
        cost[m] = []; from[m] = [];
        for (j = m; j <= n; j++) {
          cost[m][j] = Infinity;
          for (i = m - 1; i < j; i++) {
            if (cost[m - 1][i] === undefined) { continue; }
            var q = row(i, j), d = (q.w - mean) / mean, v = cost[m - 1][i] + d * d + (q.lone ? 4 : 0);
            if (v < cost[m][j]) { cost[m][j] = v; from[m][j] = i; }
          }
        }
      }
      var rows = [], at = n;
      for (m = k; m > 0; m--) { rows.unshift(row(from[m][at], at)); at = from[m][at]; }
      var wide = Math.max.apply(null, rows.map(function (q) { return q.w; }));
      var size = Math.min(b.size, WIDE / wide * 100, b.h / k / 1.06), score = size * Math.max(0.1, 1 - 0.55 * Math.sqrt(cost[k][n] / k));
      if (!best || score > best.score) { best = { score: score, size: Math.floor(size), lines: rows.map(function (q) { return q.t; }) }; }
    }
    return best;
  }
  function ink(k, blocks) {
    var out = inks[k], o = out.getContext('2d'), map = cloth[k], flat = document.createElement('canvas'), c = flat.getContext('2d', { willReadFrequently: true });
    var bone = shirt.classList.contains('bone');
    out.setAttribute('aria-label', blocks.map(function (b) { return b.text; }).join(' '));
    o.clearRect(0, 0, TW, TH);
    flat.width = TW; flat.height = TH;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    blocks.forEach(function (b) {
      var set = compose(c, b), lines = set.lines, lh = set.size * 1.06;
      face(c, 680, set.size, true);
      var y = b.y + (b.h - lines.length * lh) / 2 + lh / 2;
      c.fillStyle = b.tint ? (bone ? '#8d1f17' : '#ff9a8c') : bone ? '#191411' : '#f6efe9';
      lines.forEach(function (l) { c.fillText(l, TW / 2, y); y += lh; });
    });
    if (!map) { o.drawImage(flat, 0, 0); return; }
    var x0 = 210, y0 = 90, w = 380, h = 620, src, dst, x, y, q;
    src = c.getImageData(0, 0, TW, TH).data; dst = o.createImageData(w, h);
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        var mx = (x + x0) >> 1, my = (y + y0) >> 1, m = my * map.w + mx, L = map.L[m];
        var gx = (map.S[m + 4] - map.S[m - 4]) / map.mean, gy = (map.S[m + 4 * map.w] - map.S[m - 4 * map.w]) / map.mean;
        var fx = x + x0 + Math.max(-3, Math.min(3, gx * 14)), fy = y + y0 + Math.max(-3, Math.min(3, gy * 14 + gx * 8));
        var sx = fx | 0, sy = fy | 0, s = (sy * TW + sx) * 4, ax = fx - sx, ay = fy - sy;
        q = (y * w + x) * 4;
        var a0 = src[s + 3] * (1 - ax) + src[s + 7] * ax, a1 = src[s + TW * 4 + 3] * (1 - ax) + src[s + TW * 4 + 7] * ax, al = a0 + (a1 - a0) * ay;
        if (al < 1) { continue; }
        if (!src[s + 3]) { s = src[s + 7] ? s + 4 : src[s + TW * 4 + 3] ? s + TW * 4 : s + TW * 4 + 4; }
        var lit = Math.max(0.2, Math.min(1.12, Math.pow(L / map.mean, 1.25) * 0.94));
        /* folds shade the print, yet never swallow a letter */
        lit = bone ? 0.7 + lit * 0.5 : 0.58 + lit * 0.46;
        dst.data[q] = src[s] * lit; dst.data[q + 1] = src[s + 1] * lit; dst.data[q + 2] = src[s + 2] * lit;
        /* a little weave shows through, the way a worn print does */
        dst.data[q + 3] = al * (0.95 - 0.10 * (((x * 7 + y * 13) % 5) / 5));
      }
    }
    o.putImageData(dst, x0, y0);
  }
  function setTurn(deg) {
    turn = deg;
    shirt.style.setProperty('--turn', deg + 'deg');
  }
  function dressShirt(q) {
    unfold();
    var split = q.back ? Math.max(0.4, Math.min(0.66, q.text.length / (q.text.length + q.back.length))) : 1, H = 330;
    ink(0, q.back ? [{ text: q.text, y: 220, h: H * split, size: 92 }, { text: q.back, y: 226 + H * split, h: H * (1 - split), size: 92, tint: 1 }]
      : [{ text: q.text, y: 220, h: 330, size: 92 }]);
    ink(1, [{ text: 'Da’at Data', y: 158, h: 40, size: 32 }].concat(q.back ? [{ text: q.back, y: 236, h: 320, size: 92 }] : []));
    setTurn(Math.round(turn / 360) * 360);
  }

  var dragFrom = null;
  stage.addEventListener('pointerdown', function (e) {
    dragFrom = { x: e.clientX, turn: turn };
    stage.classList.add('drag');
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', function (e) {
    if (dragFrom) { setTurn(dragFrom.turn + (e.clientX - dragFrom.x) * 0.9); }
  });
  function drop(e) {
    if (!dragFrom) { return; }
    var moved = Math.abs(e.clientX - dragFrom.x);
    dragFrom = null;
    stage.classList.remove('drag');
    setTurn(moved < 4 ? turn + 180 : Math.round(turn / 180) * 180);
  }
  stage.addEventListener('pointerup', drop);
  stage.addEventListener('pointercancel', drop);
  bay.querySelector('.flip-btn').addEventListener('click', function () {
    setTurn(Math.round(turn / 180) * 180 + 180);
  });
  bay.querySelectorAll('.swatch').forEach(function (s) {
    s.addEventListener('click', function () {
      shirt.classList.toggle('bone', s.dataset.cloth === 'bone');
      if (current) { dressShirt(current); }
      bay.querySelectorAll('.swatch').forEach(function (o) {
        o.setAttribute('aria-pressed', String(o === s));
      });
    });
  });

  /* ── card ── */
  function wrap(ctx, text, maxW) {
    var lines = [], line = '';
    text.split(' ').forEach(function (word) {
      var test = line ? line + ' ' + word : word;
      if (line && ctx.measureText(test).width > maxW) { lines.push(line); line = word; }
      else { line = test; }
    });
    if (line) { lines.push(line); }
    return lines;
  }
  /* The card wears the page's own red moon: the planet's texture, projected
     onto a ball and lit from the right, drawn once and kept. */
  var SMALL = !(window.matchMedia && window.matchMedia('(hover: hover)').matches);
  var moon = null, skin = new Image();
  skin.onload = function () {
    var tw = 1024, th = 512, t = document.createElement('canvas');
    t.width = tw; t.height = th;
    var tc = t.getContext('2d', { willReadFrequently: true });
    tc.drawImage(skin, 0, 0, tw, th);
    var D = 880, R = D / 2, m = document.createElement('canvas'), mc, src, out, x, y;
    m.width = m.height = D;
    mc = m.getContext('2d');
    try { src = tc.getImageData(0, 0, tw, th).data; } catch (e) { return; }
    out = mc.createImageData(D, D);
    /* a strip at a time, so the page never stalls while the moon comes up */
    (function strip(from) {
    for (y = from; y < Math.min(D, from + 80); y++) {
      for (x = 0; x < D; x++) {
        var nx = (x + 0.5 - R) / R, ny = (y + 0.5 - R) / R, d2 = nx * nx + ny * ny;
        if (d2 >= 1) { continue; }
        var nz = Math.sqrt(1 - d2);
        var u = (Math.atan2(nx, nz) / (2 * Math.PI) + 0.52) * tw, v = (Math.asin(ny) / Math.PI + 0.5) * th;
        var light = Math.max(0, nx * 0.66 - ny * 0.3 + nz * 0.5);
        light = 0.02 + 1.5 * Math.pow(light, 1.35);
        var p = ((v | 0) * tw + ((u | 0) % tw)) * 4, o = (y * D + x) * 4;
        out.data[o] = src[p] * light;
        out.data[o + 1] = src[p + 1] * light * 0.86;
        out.data[o + 2] = src[p + 2] * light * 0.86;
        out.data[o + 3] = 255 * Math.min(1, (1 - Math.sqrt(d2)) * R);
      }
    }
    if (y < D) { setTimeout(function () { strip(y); }, 12); return; }
    mc.putImageData(out, 0, 0);
    moon = m;
    if (current) { drawCard(current); }
    })(0);
  };
  skin.src = 'assets/worlds/horrible-ideas' + (SMALL ? '-small' : '') + '.webp';

  function face(ctx, weight, size, tight) {
    ctx.font = weight + ' ' + size + 'px Archivo, "Segoe UI", sans-serif';
    if ('fontStretch' in ctx) { ctx.fontStretch = tight ? 'semi-expanded' : 'normal'; }
    if ('letterSpacing' in ctx) { ctx.letterSpacing = tight ? (-size * 0.03).toFixed(1) + 'px' : '0px'; }
  }
  function drawCard(q) {
    var W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d'), M = 64;
    ctx.fillStyle = '#060506';
    ctx.fillRect(0, 0, W, H);
    if (moon) {
      var glow = ctx.createRadialGradient(1010, 170, 380, 1010, 170, 620);
      glow.addColorStop(0, 'rgba(255, 110, 95, 0.26)');
      glow.addColorStop(1, 'rgba(255, 110, 95, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(moon, 570, -270);
      /* shade under the words, so the line reads across the craters */
      var veil = ctx.createLinearGradient(0, 0, W, 0);
      veil.addColorStop(0.35, 'rgba(6, 5, 6, 0.5)');
      veil.addColorStop(1, 'rgba(6, 5, 6, 0)');
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, W, H);
    }

    /* The quote: the largest size whose wrapped block clears the footer. */
    var parts = q.back ? [q.text, q.back] : [q.text];
    var maxW = W - M * 2 - 30, maxH = 370, size = 128, blocks, lh, widest;
    /* widths grow in step with the size, so one measure at 100 serves them all */
    face(ctx, 620, 100, true);
    var gapW = ctx.measureText(' ').width, words = parts.map(function (p) { return p.split(' ').map(function (w) { return [w, ctx.measureText(w).width]; }); });
    do {
      size -= 4;
      lh = size * 1.06; widest = 0;
      blocks = words.map(function (ws) {
        var lines = [], line = '', run = 0, room = maxW * 98 / size;
        ws.forEach(function (w) {
          if (line && run + gapW + w[1] > room) { lines.push(line); line = w[0]; run = w[1]; }
          else { line = line ? line + ' ' + w[0] : w[0]; run = run ? run + gapW + w[1] : w[1]; }
          widest = Math.max(widest, run * size / 100);
        });
        lines.push(line);
        return lines;
      });
    } while (size > 28 && (widest > maxW || (blocks[0].length + (blocks[1] ? blocks[1].length : 0)) * lh > maxH));
    face(ctx, 620, size, true);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    var y = M - size * 0.1 + lh / 2;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 26;
    blocks.forEach(function (b, i) {
      ctx.fillStyle = i ? '#ffb3a7' : '#ffffff';
      b.forEach(function (ln) { ctx.fillText(ln, M, y); y += lh; });
    });
    ctx.shadowBlur = 0;

    /* Footer: mark and name on the left, QR on the right. */
    var base = H - 56;
    if (logo.complete && logo.naturalWidth) { ctx.drawImage(logo, M - 6, base - 104, 104, 104); }
    ctx.fillStyle = '#ffffff';
    face(ctx, 600, 38, true);
    ctx.fillText('— Da’at Data', 186, base - 74);
    ctx.fillStyle = '#d3cac8';
    face(ctx, 450, 25, false);
    ctx.fillText('daatdata.net/horrible-ideas', 187, base - 30);

    var rows = codes[q.url] || codes[fallback];
    if (rows) {
      var box = 150, pad = 12, cell = (box - pad * 2) / rows.length;
      var x0 = W - M + 8 - box, y0 = base - box;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      if (ctx.roundRect) { ctx.roundRect(x0, y0, box, box, 14); } else { ctx.rect(x0, y0, box, box); }
      ctx.fill();
      ctx.fillStyle = '#060506';
      rows.forEach(function (row, r) {
        for (var c = 0; c < row.length; c++) {
          if (row.charAt(c) === '1') {
            ctx.fillRect(x0 + pad + c * cell, y0 + pad + r * cell, cell + 0.5, cell + 0.5);
          }
        }
      });
      ctx.textAlign = 'right';
      ctx.fillStyle = '#d3cac8';
      ctx.fillText(q.url && codes[q.url] ? 'watch the source' : 'more like this', x0 - 20, base - 30);
    }
  }
  bay.querySelector('.save-btn').addEventListener('click', function () {
    if (!current) { return; }
    canvas.toBlob(function (blob) {
      var a = el('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'daat-data-' + current.text.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/-$/, '') + '.png';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    }, 'image/png');
  });

  /* ── the slim bar ──
     On a phone the bay scrolls away with the page and leaves this behind: a
     thumbnail and the lit line. A tap drops the whole bay down over the list;
     a tap, a scroll or Escape folds it up again. */
  var mini = el('button', 'mini'), miniText = el('span', 'mini-text'), thumb = el('canvas'), gap = el('div', 'bay-gap'), openAt = 0;
  mini.type = 'button'; thumb.width = 192; thumb.height = 108; thumb.setAttribute('aria-hidden', 'true');
  mini.setAttribute('aria-expanded', 'false');
  mini.appendChild(thumb); mini.appendChild(miniText); mini.appendChild(el('i'));
  bay.parentNode.insertBefore(gap, bay); document.body.appendChild(mini);
  function drop_(open) {
    if (open === bay.classList.contains('is-down')) { return; }
    gap.style.height = open ? bay.offsetHeight + 'px' : '';
    bay.classList.toggle('is-down', open); mini.classList.toggle('is-open', open);
    mini.setAttribute('aria-expanded', String(open)); openAt = window.scrollY;
  }
  mini.addEventListener('click', function () { drop_(!bay.classList.contains('is-down')); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { drop_(false); } });
  window.addEventListener('scroll', function () { if (bay.classList.contains('is-down') && Math.abs(window.scrollY - openAt) > 90) { drop_(false); } }, { passive: true });
  if ('IntersectionObserver' in window) {
    var past = { gone: false, inList: false };
    var settle = function () { mini.classList.toggle('is-up', past.gone && past.inList); if (!past.inList) { drop_(false); } };
    new IntersectionObserver(function (es) {
      if (bay.classList.contains('is-down')) { return; }
      var r = es[es.length - 1]; past.gone = !r.isIntersecting && r.boundingClientRect.top < 0; settle();
    }).observe(bay);
    new IntersectionObserver(function (es) { past.inList = es[es.length - 1].isIntersecting; settle(); }, { rootMargin: '0px 0px -40% 0px' }).observe(list);
  }

  /* ── selection ── */
  function show(view) {
    Object.keys(views).forEach(function (k) { views[k].hidden = k !== view; });
    tabs.forEach(function (t) { t.setAttribute('aria-pressed', String(t.dataset.view === view)); });
    bay.classList.toggle('is-card', view === 'card');
    if (view === 'shirt' && current) { dressShirt(current); }
  }
  /* Until a hand picks a line, the one crossing mid-screen lights itself and
     prints. A picked line stays put, however far the page scrolls. */
  var pinned = false;
  function pick(i, byHand) {
    if (byHand) { pinned = true; }
    current = quotes[i];
    list.querySelectorAll('.q').forEach(function (li, n) {
      li.classList.toggle('on', n === i);
      if (n === i) { li.setAttribute('aria-current', 'true'); } else { li.removeAttribute('aria-current'); }
    });
    drawCard(current);
    if (!views.shirt.hidden) { dressShirt(current); }
    miniText.textContent = current.text + (current.back ? ' ' + current.back : '');
    mini.querySelector('canvas').getContext('2d').drawImage(canvas, 0, 0, 192, 108);
    if (byHand) {
      var li = list.querySelectorAll('.q')[i];
      li.classList.remove('struck'); void li.offsetWidth; li.classList.add('struck');
    }
  }
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function follow() {
    if (!('IntersectionObserver' in window)) { return; }
    var rows = Array.prototype.slice.call(list.querySelectorAll('.q'));
    var narrow = window.matchMedia('(max-width: 900px)').matches;
    var io = new IntersectionObserver(function (es) {
      if (pinned) { io.disconnect(); return; }
      es.forEach(function (e) {
        var i = rows.indexOf(e.target);
        if (e.isIntersecting && quotes[i] !== current) { pick(i, false); }
      });
    }, { rootMargin: narrow ? '-38% 0px -61% 0px' : '-46% 0px -53% 0px' });
    rows.forEach(function (r) { io.observe(r); });
  }
  var copyBtn = bay.querySelector('.copy-btn');
  copyBtn.addEventListener('click', function () {
    if (!current || !navigator.clipboard) { return; }
    var line = '“' + current.text + (current.back ? ' ' + current.back : '') + '” — Da’at Data';
    navigator.clipboard.writeText(line).then(function () {
      copyBtn.textContent = 'Copied';
      setTimeout(function () { copyBtn.textContent = 'Copy quote'; }, 1400);
    });
  });
  tabs.forEach(function (t) {
    t.addEventListener('click', function () { show(t.dataset.view); });
  });

  function render() {
    list.textContent = '';
    quotes.forEach(function (q, i) {
      var size = (q.text + (q.back || '')).length;
      var li = el('li', 'q' + (size < 32 ? ' q-loud' : size < 56 ? ' q-mid' : ''));
      var body = el('div');
      var p = el('p', 'q-text', q.text);
      if (q.back) { p.appendChild(document.createTextNode(' ')); p.appendChild(el('span', 'back', q.back)); }
      var meta = el('div', 'q-meta');
      if (q.url) {
        var a = el('a', null, (q.src || 'Source') + ' ↗\uFE0E');
        a.href = q.url; a.target = '_blank'; a.rel = 'noopener';
        meta.appendChild(a);
      } else if (q.src) { meta.appendChild(el('span', null, q.src)); }
      body.appendChild(p);
      if (meta.firstChild) { body.appendChild(meta); }
      li.appendChild(body);
      li.tabIndex = 0;
      li.addEventListener('click', function (e) {
        if (!e.target.closest('a')) { pick(i, true); }
      });
      li.addEventListener('keydown', function (e) {
        if ((e.key === 'Enter' || e.key === ' ') && e.target === li) { e.preventDefault(); pick(i, true); }
      });
      list.appendChild(li);
      var r = { 8: 1, 17: 2, 25: 3 }[i];
      if (r) {
        var fall = el('li', 'q-rock q-rock-' + r), im = el('img');
        fall.setAttribute('aria-hidden', 'true'); fall.setAttribute('role', 'presentation');
        im.src = 'assets/props/horrible-rock-' + r + '.webp'; im.alt = ''; im.width = 1200; im.height = 1000; im.loading = 'lazy'; im.decoding = 'async';
        fall.appendChild(im); list.appendChild(fall);
      }
    });
  }

  Promise.all([getJSON('data/jokes.json'), getJSON('data/quote-qr.json')]).then(function (got) {
    var data = got[0], qr = got[1];
    quotes = (data && Array.isArray(data.jokes)) ? data.jokes : [];
    if (qr && qr.codes) { codes = qr.codes; fallback = qr.fallback || fallback; }
    if (!quotes.length) {
      list.appendChild(el('li', 'q-text', (data && data.emptyState) || 'Nothing horrible enough yet.'));
      bay.hidden = true;
      return;
    }
    render();
    var ready = document.fonts && document.fonts.load
      ? document.fonts.load('600 60px Archivo').catch(function () {})
      : Promise.resolve();
    ready.then(function () { pick(0); show('card'); follow(); });
  });
})();
