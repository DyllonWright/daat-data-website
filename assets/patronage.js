/* Copy an address, receive a blessing.
 *
 * The page shows one line of thanks on arrival and deals another each time a
 * visitor presses anywhere on an address row, or presses the line itself. The lines live in data/blessings.json — add
 * one there rather than here.
 *
 * NO REPEATS UNTIL THE POOL RUNS OUT. The script deals from a shuffled bag and
 * remembers, per browser, which lines it has already shown, so a returning
 * visitor meets a new one. When the bag empties it reshuffles. If storage
 * refuses, the bag simply lasts for the visit.
 *
 * THE CHANGE READS AS SHIFTING SAND. The old line blurs, squints and breaks
 * into grain; the new one settles back out of it. An SVG turbulence filter in
 * the page supplies the grain, and this script drives its strength frame by
 * frame. Anyone who asks the system for reduced motion gets a plain swap.
 *
 * Nothing here talks to a wallet, a chain or any other host. The copy control
 * writes one public address to the clipboard and that ends its business.
 */
(function () {
  var out = document.querySelector('[data-blessing]');
  if (!out) { return; }

  var KEY = 'daat-blessings-seen';
  var OUT_MS = 420;
  var IN_MS = 780;
  var GRAIN = 38;
  var BLUR = 5;

  var reduced = window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var map = document.getElementById('sand-map');
  var noise = document.getElementById('sand-noise');

  var pool = [];
  var bag = [];
  var seen = [];
  var last = -1;
  var run = 0;

  /* ── the bag ─────────────────────────────────────────────────────────── */
  function recall() {
    try {
      var kept = JSON.parse(window.localStorage.getItem(KEY) || 'null');
      if (kept && kept.n === pool.length && kept.seen instanceof Array) {
        return kept.seen;
      }
    } catch (e) { /* storage refused or held something else: start clean */ }
    return [];
  }

  function remember() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ n: pool.length, seen: seen }));
    } catch (e) { /* the bag lasts for the visit instead */ }
  }

  function refill() {
    bag = [];
    for (var i = 0; i < pool.length; i++) {
      if (seen.indexOf(i) === -1) { bag.push(i); }
    }
    if (!bag.length) {
      seen = [];
      for (var j = 0; j < pool.length; j++) {
        if (j !== last) { bag.push(j); }
      }
    }
    for (var k = bag.length - 1; k > 0; k--) {
      var r = Math.floor(Math.random() * (k + 1));
      var held = bag[k]; bag[k] = bag[r]; bag[r] = held;
    }
  }

  function deal() {
    if (!bag.length) { refill(); }
    last = bag.pop();
    seen.push(last);
    remember();
    return pool[last];
  }

  /* ── the sand ────────────────────────────────────────────────────────── */
  function settle() {
    out.style.filter = '';
    out.style.transform = '';
    out.style.opacity = '';
  }

  function scatter(p) {
    map.setAttribute('scale', (GRAIN * p).toFixed(2));
    out.style.filter = 'url(#sand) blur(' + (BLUR * p).toFixed(2) + 'px)';
    out.style.transform = 'scaleY(' + (1 - 0.42 * p).toFixed(3) + ')';
    out.style.opacity = (1 - 0.6 * p).toFixed(3);
  }

  function shift(text, arriving) {
    var mine = ++run;
    if (reduced || !map || !window.requestAnimationFrame) {
      out.textContent = text;
      settle();
      return;
    }
    var swapped = false;
    var start = null;
    var lead = arriving ? 0 : OUT_MS;
    if (noise) { noise.setAttribute('seed', String(Math.floor(Math.random() * 999))); }
    if (arriving) { out.textContent = text; swapped = true; scatter(1); }

    function finish() {
      if (mine !== run) { return; }
      if (!swapped) { out.textContent = text; swapped = true; }
      settle();
    }

    function frame(now) {
      if (mine !== run) { return; }
      if (start === null) { start = now; }
      var t = now - start;
      if (t < lead) {
        var a = t / lead;
        scatter(a * a);
      } else {
        if (!swapped) { out.textContent = text; swapped = true; }
        var b = 1 - (t - lead) / IN_MS;
        if (b <= 0) { finish(); return; }
        scatter(b * b);
      }
      window.requestAnimationFrame(frame);
    }
    window.requestAnimationFrame(frame);
    /* A background tab pauses animation frames. The line still has to change. */
    window.setTimeout(finish, lead + IN_MS + 400);
  }

  /* ── the copy control ────────────────────────────────────────────────── */
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var box = document.createElement('textarea');
      box.value = text;
      box.setAttribute('readonly', '');
      box.style.position = 'absolute';
      box.style.left = '-9999px';
      document.body.appendChild(box);
      box.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(box);
      if (ok) { resolve(); } else { reject(); }
    });
  }

  /* The whole row answers: the mark, the label, the address and the word
     "copy" all do the same thing, so a thumb never has to find a small target.
     A press that ends a drag-selection stays a selection and copies nothing. */
  function wire(row) {
    var source = row.querySelector('.coin-addr');
    var button = row.querySelector('[data-copy]');
    if (!source || !button) { return; }
    var timer = 0;
    function say(word) {
      button.textContent = word;
      button.classList.add('did');
      window.clearTimeout(timer);
      timer = window.setTimeout(function () {
        button.textContent = 'copy';
        button.classList.remove('did');
      }, 1600);
    }
    row.addEventListener('click', function () {
      if (window.getSelection && String(window.getSelection())) { return; }
      copy(source.textContent.trim()).then(
        function () { say('copied'); },
        function () { say('select it'); }
      );
      if (pool.length) { shift(deal(), false); }
    });
  }

  out.addEventListener('click', function () {
    if (pool.length) { shift(deal(), false); }
  });

  var rows = document.querySelectorAll('.coin');
  for (var i = 0; i < rows.length; i++) { wire(rows[i]); }
  if (rows.length) { document.documentElement.classList.add('has-copy'); }

  fetch('data/blessings.json')
    .then(function (r) {
      var type = (r.headers.get('content-type') || '').toLowerCase();
      if (!r.ok || type.indexOf('json') === -1) { throw new Error('no blessings'); }
      return r.json();
    })
    .then(function (data) {
      pool = (data && data.blessings) || [];
      if (!pool.length) { return; }
      seen = recall();
      shift(deal(), true);
    })
    .catch(function () { /* the line written into the page stays put */ });
})();

/* The ticker: one request to CoinGecko's free, keyless endpoint on arrival,
   another each minute while the tab stays in view. Any failure leaves the
   line hidden, and nothing else on the page waits on it. */
(function () {
  var line = document.querySelector('[data-ticker]');
  if (!line || !window.fetch) return;
  var ids = ['bitcoin', 'ethereum', 'solana'];
  var url = 'https://api.coingecko.com/api/v3/simple/price?ids=' + ids.join(',') +
            '&vs_currencies=usd&include_24hr_change=true';
  var money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD',
                                               maximumFractionDigits: 2 });
  function paint(data) {
    ids.forEach(function (id) {
      var el = line.querySelector('[data-tick="' + id + '"]');
      var d = data[id];
      if (!el || !d || typeof d.usd !== 'number') return;
      var ch = d.usd_24h_change || 0;
      var sym = el.textContent.split(' ')[0];
      el.textContent = sym + ' ' + money.format(d.usd) + ' ';
      var mv = document.createElement('span');
      mv.className = ch >= 0 ? 'up' : 'down';
      mv.textContent = (ch >= 0 ? '\u25B2' : '\u25BC') + Math.abs(ch).toFixed(1) + '%';
      el.appendChild(mv);
    });
    line.hidden = false;
  }
  function pull() {
    if (document.hidden) return;
    fetch(url).then(function (r) { if (!r.ok) throw r; return r.json(); })
      .then(paint).catch(function () {});
  }
  pull();
  window.setInterval(pull, 60000);
})();

/* The turn sign beside the fortune: a press turns it once and deals the
   next fortune through the line's own handler. */
(function () {
  var deal = document.querySelector('[data-deal]');
  var line = document.querySelector('[data-blessing]');
  if (!deal || !line) return;
  var timer = null;
  deal.addEventListener('click', function () {
    deal.classList.remove('turning');
    void deal.offsetWidth;
    deal.classList.add('turning');
    line.click();
    window.clearTimeout(timer);
    timer = window.setTimeout(function () {
      deal.classList.remove('turning');
    }, 650);
  });
})();
