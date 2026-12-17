/* PLUGINS.EXE: the plugin manager on techne.html.
 *
 * Without this file the list links down to each panel and every panel and
 * picture shows. With it: a vertical tablist (arrow keys, Home, End), a
 * filter, toggles, picture tabs with click-to-zoom, working File / Edit /
 * View / Help menus, title-bar buttons, and a few surprises.
 *
 * Nothing here touches anyone's vault. Every string reaches the DOM through
 * textContent; the only markup this file builds comes from createElement.
 */
(function () {
  var win = document.getElementById('tk-win');
  if (!win) { return; }

  var list = document.getElementById('tk-list');
  var detail = win.querySelector('.tk-detail');
  var rows = Array.prototype.slice.call(list.querySelectorAll('.tk-row'));
  var q = document.getElementById('tk-q');
  var none = document.getElementById('tk-none');
  var countEl = document.getElementById('tk-count');
  var onEl = document.getElementById('tk-on');
  var msg = document.getElementById('tk-msg');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = [];
  var current = null;
  var LOGO = 'assets/obsidian-logo.svg';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text != null) { n.textContent = text; }
    return n;
  }

  function say(text) {
    msg.textContent = text;
    msg.classList.remove('tk-flash');
    void msg.offsetWidth;
    msg.classList.add('tk-flash');
  }

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  /* ── rows, tabs, toggles ─────────────────────────────────────────────── */
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-orientation', 'vertical');
  list.setAttribute('aria-label', 'Installed plugins');

  function wire(row) {
    var id = row.getAttribute('data-id');
    var a = row.querySelector('.tk-pick');
    var panel = document.getElementById('tk-' + id);
    var name = a.textContent;

    row.setAttribute('role', 'presentation');

    var tab = el('button', 'tk-pick', name);
    tab.type = 'button';
    tab.id = 'tk-tab-' + id;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    tab.setAttribute('aria-selected', 'false');
    tab.tabIndex = -1;

    var lab = el('label', 'tk-tog');
    var box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = true;
    lab.appendChild(box);
    lab.appendChild(el('span', 'tk-sr', 'Enable ' + name));

    row.textContent = '';
    row.appendChild(lab);
    row.appendChild(tab);
    var dl = panel.getAttribute('data-downloads');
    if (dl) {
      var n = +dl;
      var badge = el('span', 'tk-rowdl', '↓ ' + (n >= 1000 ? (Math.round(n / 100) / 10) + 'k' : n));
      badge.setAttribute('aria-hidden', 'true');
      row.appendChild(badge);
    }

    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;

    var state = el('p', 'tk-state');
    var meta = panel.querySelector('.tk-meta');
    meta.parentNode.insertBefore(state, meta.nextSibling);

    var item = { id: id, name: name, row: row, tab: tab, box: box, panel: panel, state: state };
    items.push(item);
    paintState(item);
    wireViews(panel, name);

    tab.addEventListener('click', function () {
      select(item, true);
      if (window.matchMedia('(max-width: 699px)').matches) {
        panel.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
      }
    });
    tab.addEventListener('keydown', function (e) { onKey(e, item); });
    box.addEventListener('change', function () { toggled(item); });
    return item;
  }

  function paintState(item) {
    var on = item.box.checked;
    item.row.classList.toggle('tk-off', !on);
    item.panel.classList.toggle('tk-off', !on);
    item.state.textContent = on ? 'Enabled' : 'Disabled';
  }

  function enabledCount() {
    return items.filter(function (it) { return it.box.checked; }).length;
  }

  function total() { return items.length; }

  function recount() { onEl.textContent = enabledCount() + ' of ' + total() + ' enabled'; }

  var offLines = [
    ' unloaded. Your notes stay put.',
    ' takes a nap. It earned one.',
    ' stepped out for tea.',
    ' off. It will wait for you.'
  ];
  var onLines = [
    ' loaded. Hello again!',
    ' back on and raring to go.',
    ' wakes up and stretches.',
    ' loaded. It missed you.'
  ];

  function toggled(item) {
    paintState(item);
    recount();
    var n = enabledCount();
    if (n === 0) {
      say('Every plugin off. The vault reads as plain text again. Very zen.');
    } else if (n === total()) {
      say('All ' + n + ' running. Hail Eris.');
    } else {
      say(item.name + (item.box.checked ? pick(onLines) : pick(offLines)));
    }
  }

  /* ── the gear train under the list: choosing a plugin turns it ─────────── */
  // One rendered train, thirty frames to a turn. Every wheel moves six teeth, a
  // whole number of its own spokes, so the last frame meets the first.
  var train = null, reel = null, spinning = 0, FRAMES = 30;
  (function () {
    var side = win.querySelector('.tk-side');
    if (!side) { return; }
    train = el('div', 'tk-train'); train.setAttribute('aria-hidden', 'true');
    train.appendChild(document.createElement('i')); side.appendChild(train);
    // the turning frames load the first time a pointer or the keyboard nears the window
    function fetchReel() { if (!reel && train.offsetWidth) { reel = new Image(); reel.src = 'assets/props/techne-train-turn.webp'; } }
    win.addEventListener('pointerenter', fetchReel); win.addEventListener('focusin', fetchReel);
  })();
  function turnTrain() {
    if (!train || !reel || !reel.complete || !reel.naturalWidth || matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }
    var cell = train.firstChild, t0 = performance.now(), mine = ++spinning;
    train.classList.add('turning');
    (function step(now) {
      if (mine !== spinning) { return; }
      var t = Math.min(1, Math.max(0, (now - t0) / 1500)), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, f = Math.round(e * FRAMES) % FRAMES;
      cell.style.backgroundPosition = (f % 5) * 25 + '% ' + Math.floor(f / 5) * 20 + '%';
      if (t < 1) { requestAnimationFrame(step); } else { train.classList.remove('turning'); }
    })(t0);
  }

  function select(item, fromUser) {
    if (fromUser && item !== current) { turnTrain(); }
    items.forEach(function (it) {
      var sel = it === item;
      it.tab.setAttribute('aria-selected', sel ? 'true' : 'false');
      it.tab.tabIndex = sel ? 0 : -1;
      it.row.classList.toggle('tk-sel', sel);
      it.panel.hidden = !sel;
    });
    current = item;
    if (fromUser && window.history && history.replaceState) {
      try { history.replaceState(null, '', '#tk-' + item.id); } catch (e) { /* file:// or sandbox */ }
    }
  }

  function visible() { return items.filter(function (it) { return !it.row.hidden; }); }

  function onKey(e, item) {
    var vis = visible();
    var at = vis.indexOf(item);
    var next = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { next = vis[(at + 1) % vis.length]; }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { next = vis[(at - 1 + vis.length) % vis.length]; }
    else if (e.key === 'Home') { next = vis[0]; }
    else if (e.key === 'End') { next = vis[vis.length - 1]; }
    else if (e.key === ' ' && e.shiftKey) { item.box.click(); e.preventDefault(); return; }
    if (next) {
      e.preventDefault();
      select(next, true);
      next.tab.focus();
    }
  }

  /* ── picture views: tabs when a plugin has two, zoom on click ─────────── */
  function wireViews(panel, name) {
    var views = panel.querySelector('.tk-views');
    if (!views) { return; }
    var figs = Array.prototype.slice.call(views.querySelectorAll('.tk-shot'));
    figs.forEach(function (fig) {
      var img = fig.querySelector('img');
      if (!img) { return; }
      fig.classList.add('tk-zoomable');
      var cap = fig.querySelector('figcaption');
      if (cap) { cap.appendChild(el('span', 'tk-zoomhint', 'click to enlarge')); }
      img.addEventListener('click', function () { zoom(img, name); });
    });
    if (figs.length < 2) { return; }

    views.classList.add('tk-tabbed');
    var strip = el('div', 'tk-vtabs');
    strip.setAttribute('role', 'tablist');
    strip.setAttribute('aria-label', name + ' pictures');
    var btns = figs.map(function (fig, i) {
      var b = el('button', 'tk-vtab', fig.getAttribute('data-view') || ('View ' + (i + 1)));
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { show(i, true); });
      b.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); show((i + d + figs.length) % figs.length, true); btns[(i + d + figs.length) % figs.length].focus(); }
      });
      strip.appendChild(b);
      return b;
    });
    views.insertBefore(strip, views.firstChild);

    function show(n, fromUser) {
      figs.forEach(function (f, i) {
        f.hidden = i !== n;
        btns[i].setAttribute('aria-selected', i === n ? 'true' : 'false');
        btns[i].tabIndex = i === n ? 0 : -1;
      });
      if (fromUser) { say('Showing ' + name + ': ' + btns[n].textContent.toLowerCase() + '.'); }
    }
    show(0, false);
  }

  /* ── dialogs ─────────────────────────────────────────────────────────── */
  var veil = el('div', 'tk-veil');
  veil.hidden = true;
  win.appendChild(veil);
  var lastFocus = null;

  function closeDialog() {
    veil.hidden = true;
    veil.textContent = '';
    if (lastFocus && lastFocus.focus) { lastFocus.focus(); }
  }

  // spec: { title, icon, lines: [[cls, text]], pic, wide, buttons: [[label, fn]] }
  function dialog(spec) {
    lastFocus = document.activeElement;
    veil.textContent = '';
    var dlg = el('div', 'tk-dlg' + (spec.wide ? ' tk-wide' : ''));
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.setAttribute('aria-label', spec.title);

    var bar = el('div', 'tk-tbar');
    var ico = el('img', 'tk-tico');
    ico.src = LOGO; ico.alt = '';
    bar.appendChild(ico);
    bar.appendChild(el('span', 'tk-tt', spec.title));
    var x = el('button', 'tk-tbtn', '×');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', closeDialog);
    bar.appendChild(x);
    dlg.appendChild(bar);

    if (spec.pic) {
      var pw = el('div', 'tk-dlg-pic');
      var im = el('img');
      im.src = spec.pic.src; im.alt = spec.pic.alt;
      pw.appendChild(im);
      dlg.appendChild(pw);
    } else {
      var body = el('div', 'tk-dlg-body');
      if (spec.icon) {
        var bi = el('img', 'tk-dlg-ico');
        bi.src = spec.icon; bi.alt = '';
        body.appendChild(bi);
      }
      var txt = el('div');
      (spec.lines || []).forEach(function (l) { txt.appendChild(el('p', l[0], l[1])); });
      body.appendChild(txt);
      dlg.appendChild(body);
      spec.body = txt;
    }

    var acts = el('div', 'tk-dlg-acts');
    var first = null;
    (spec.buttons || [['OK', null]]).forEach(function (b) {
      var btn;
      if (b[2]) {
        btn = el('a', 'tk-btn', b[0]);
        btn.href = b[2]; btn.target = '_blank'; btn.rel = 'noopener';
        btn.addEventListener('click', closeDialog);
      } else {
        btn = el('button', 'tk-btn', b[0]);
        btn.type = 'button';
        btn.addEventListener('click', function () {
          var keep = b[1] ? b[1](spec) : false;
          if (!keep) { closeDialog(); }
        });
      }
      if (!first) { first = btn; }
      acts.appendChild(btn);
    });
    dlg.appendChild(acts);
    veil.appendChild(dlg);
    veil.hidden = false;
    (first || x).focus({ preventScroll: true });
    dlg.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }

  veil.addEventListener('click', function (e) { if (e.target === veil) { closeDialog(); } });
  veil.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.stopPropagation(); closeDialog(); return; }
    if (e.key === 'Tab') {
      var f = veil.querySelectorAll('button, a[href]');
      if (!f.length) { return; }
      var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });

  function zoom(img, name) {
    dialog({
      title: 'PREVIEW.BMP — ' + name,
      wide: true,
      pic: { src: img.currentSrc || img.src, alt: img.alt },
      buttons: [['Close', null]]
    });
    say('Zoomed in on ' + name + '. Squint no more.');
  }

  /* ── easter eggs ─────────────────────────────────────────────────────── */
  var tips = [
    'Press ↑ and ↓ to walk the plugin list. Home and End jump to the ends.',
    'Type in the filter box to find a plugin by what it does, not just its name.',
    'Every toggle here changes only this page. Your vault stays perfectly safe.',
    'Click a picture to see it bigger.',
    'Every tool here costs nothing. Sharing one costs nothing too.',
    'The little logo in the title bar likes to be clicked. A lot.',
    'Rumour says View hides one more plugin than the list admits.',
    'Shift + Space on a plugin flips its toggle.',
    'Install in Obsidian opens the plugin in Obsidian’s own community store.',
    'Five of these run on your phone too. Agnostic, like all good gnostic tech.'
  ];
  var tipAt = Math.floor(Math.random() * tips.length);

  function tipOfDay() {
    dialog({
      title: 'Tip of the Day',
      icon: LOGO,
      lines: [['tk-big', 'Did you know…'], ['', tips[tipAt]]],
      buttons: [['Close', null], ['Next tip', function (spec) {
        tipAt = (tipAt + 1) % tips.length;
        spec.body.lastChild.textContent = tips[tipAt];
        return true;
      }]]
    });
  }

  function about() {
    dialog({
      title: 'About PLUGINS.EXE',
      icon: LOGO,
      lines: [
        ['tk-big', 'PLUGINS.EXE'],
        ['', 'Version 7.0, one point per plugin.'],
        ['', 'Freeware. Made by Dyllon Wright for anyone who needs it.'],
        ['', 'Licensed to: you, forever, for free.'],
        ['tk-small', 'Obsidian and its logo belong to Obsidian. These plugins come from one fan of it.']
      ],
      buttons: [['OK', null], ['Get Obsidian', null, 'https://obsidian.md/download']]
    });
  }

  var minimised = false;
  var chipWrap = el('div', 'tk-chipwrap');
  chipWrap.hidden = true;
  var chip = el('button', 'tk-chip');
  chip.type = 'button';
  var chipIco = el('img');
  chipIco.src = LOGO; chipIco.alt = '';
  chip.appendChild(chipIco);
  chip.appendChild(el('span', null, 'PLUGINS.EXE — click to bring it back'));
  chipWrap.appendChild(chip);
  win.parentNode.insertBefore(chipWrap, win.nextSibling);

  function minimise(line) {
    if (minimised) { return; }
    minimised = true;
    closeMenus();
    win.classList.add('tk-gone');
    setTimeout(function () {
      win.hidden = true;
      chipWrap.hidden = false;
      chip.focus();
    }, reduce ? 0 : 320);
    chip.lastChild.textContent = line || 'PLUGINS.EXE — click to bring it back';
  }

  chip.addEventListener('click', function () {
    minimised = false;
    chipWrap.hidden = true;
    win.hidden = false;
    void win.offsetWidth;
    win.classList.remove('tk-gone');
    say(pick(['Welcome back. Nobody really leaves.', 'Restored. It kept your seat warm.', 'Back again! The plugins cheered.']));
    if (current) { current.tab.focus(); }
  });

  function closeAsk() {
    dialog({
      title: 'PLUGINS.EXE',
      icon: LOGO,
      lines: [['tk-big', 'Close PLUGINS.EXE?'], ['', 'The plugins worked really hard on this window.']],
      buttons: [
        ['Stay', function () { say('Yay! Staying.'); }],
        ['Stay, but sadder', function () { say('Okay. Staying, sadly. (Still glad you did.)'); }],
        ['Close anyway', function () { setTimeout(function () { minimise('PLUGINS.EXE — hiding, not gone. Click me.'); }, 50); }]
      ]
    });
  }

  function setAll(on) {
    items.forEach(function (it, i) {
      setTimeout(function () {
        if (it.box.checked !== on) { it.box.checked = on; paintState(it); }
        it.row.classList.remove('tk-wave'); void it.row.offsetWidth; it.row.classList.add('tk-wave');
        recount();
      }, reduce ? 0 : i * 70);
    });
  }

  function toggleClass(cls, on) { win.classList.toggle(cls, on); return win.classList.contains(cls); }

  var kallistiShown = false;
  function revealKallisti() {
    if (kallistiShown) {
      select(items[items.length - 1], true);
      say('Still here. Still doing nothing. Beautifully.');
      return;
    }
    kallistiShown = true;
    var li = el('li', 'tk-row');
    li.setAttribute('data-id', 'kallisti');
    li.appendChild(el('a', 'tk-pick', 'KALLISTI.DLL'));
    list.appendChild(li);

    var art = el('article', 'tk-plug');
    art.id = 'tk-kallisti';
    art.appendChild(el('h3', 'tk-name', 'KALLISTI.DLL'));
    art.appendChild(el('p', 'tk-meta', 'by nobody in particular · not on GitHub, or anywhere'));
    var views = el('div', 'tk-views');
    var fig = el('figure', 'tk-shot tk-kallisti');
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    [['circle', { cx: 50, cy: 56, r: 30, fill: '#d8ab3f' }],
     ['path', { d: 'M50 26 Q60 14 70 18 Q62 28 51 27', fill: '#8b74f0' }],
     ['path', { d: 'M50 27 L50 20', stroke: '#5c4512', 'stroke-width': 2.5 }],
     ['path', { d: 'M38 40 A30 30 0 0 0 38 72', fill: 'none', stroke: '#f7ecd4', 'stroke-width': 2, opacity: 0.6 }]]
      .forEach(function (d) {
        var n = document.createElementNS(ns, d[0]);
        Object.keys(d[1]).forEach(function (k) { n.setAttribute(k, d[1][k]); });
        svg.appendChild(n);
      });
    var t = document.createElementNS(ns, 'text');
    t.setAttribute('x', 50); t.setAttribute('y', 60); t.setAttribute('text-anchor', 'middle');
    t.setAttribute('font-size', 8); t.setAttribute('fill', '#5c4512'); t.setAttribute('font-family', 'Georgia, serif');
    t.textContent = 'KALLISTI';
    svg.appendChild(t);
    fig.appendChild(svg);
    views.appendChild(fig);
    art.appendChild(views);
    art.appendChild(el('p', 'tk-desc', 'Does nothing. Does it beautifully. Ships with every vault that ever laughed at itself.'));
    detail.appendChild(art);

    var it = wire(li);
    countEl.textContent = '(' + total() + ')';
    recount();
    select(it, true);
    it.tab.focus();
    say('A hidden plugin appears! Hail Eris. All hail Discordia.');
  }

  var handshake = 0, handshakeTimer = null;
  var tico = document.getElementById('tk-tico');
  tico.addEventListener('click', function () {
    tico.classList.remove('tk-spin'); void tico.offsetWidth; tico.classList.add('tk-spin');
    handshake++;
    clearTimeout(handshakeTimer);
    handshakeTimer = setTimeout(function () { handshake = 0; }, 1500);
    if (handshake === 5) {
      handshake = 0;
      setAll(true);
      say('You found the secret handshake. Every plugin waves back.');
    } else if (handshake > 1) {
      say(pick(['Hee hee.', 'That tickles!', 'Again?', 'Ooh, spinny.']));
    }
  });

  /* ── title-bar buttons ───────────────────────────────────────────────── */
  var tbtns = document.getElementById('tk-tbtns');
  tbtns.textContent = '';
  [['_', 'Minimise', function () { minimise(); }],
   ['□', 'Maximise', function () {
     var on = toggleClass('tk-max');
     say(on ? 'Maximised. Room to breathe.' : 'Back to normal size. Cozy.');
   }],
   ['×', 'Close', closeAsk]].forEach(function (b) {
    var btn = el('button', 'tk-tbtn', b[0]);
    btn.type = 'button';
    btn.setAttribute('aria-label', b[1]);
    btn.title = b[1];
    btn.addEventListener('click', b[2]);
    tbtns.appendChild(btn);
  });

  /* ── menus ───────────────────────────────────────────────────────────── */
  var MENUS = [
    ['File', [
      ['New plugin…', 'Ctrl+N', function () { say(pick(['New plugin idea filed under Someday. It has friends there.', 'Idea noted! It goes on the pile marked Soon™.'])); }],
      ['Open vault…', 'Ctrl+O', function () {
        dialog({
          title: 'Open vault', icon: LOGO,
          lines: [['tk-big', 'Vaults open in Obsidian.'], ['', 'PLUGINS.EXE only shows the plugins off. Obsidian itself does the real work, and it costs nothing.']],
          buttons: [['Get Obsidian', null, 'https://obsidian.md/download'], ['Maybe later', null]]
        });
      }],
      ['Save', 'Ctrl+S', function () {
        var dots = 0;
        say('Saving');
        var t = setInterval(function () {
          dots++;
          msg.textContent = 'Saving' + new Array(dots + 1).join('.');
          if (dots >= 3) { clearInterval(t); say('Saved! (Nothing changed. Saved it anyway.)'); }
        }, reduce ? 0 : 250);
      }],
      null,
      ['Exit', 'Alt+F4', function () { minimise('PLUGINS.EXE — you can’t get rid of it that easily'); }]
    ]],
    ['Edit', [
      ['Undo', 'Ctrl+Z', function () { say(pick(['Undid nothing. Felt nice, though.', 'Undo complete. Nothing happened, backwards.'])); }],
      ['Find a plugin…', 'Ctrl+F', function () { q.focus(); say('Type to filter. Try “note” or “calendar”.'); }],
      ['Copy link to this plugin', '', function () {
        var url = location.origin + location.pathname + '#tk-' + current.id;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(function () { say('Link to ' + current.name + ' copied. Go share it!'); },
            function () { say('Link: ' + url); });
        } else { say('Link: ' + url); }
      }],
      null,
      ['Enable all', '', function () { setAll(true); say('All plugins on. Full power!'); }],
      ['Disable all', '', function () { setAll(false); say('All off. The quiet feels nice.'); }]
    ]],
    ['View', [
      ['Classic grey (1998)', '', function (mi) {
        var on = toggleClass('tk-classic');
        mi.setAttribute('aria-checked', on ? 'true' : 'false');
        say(on ? 'Classic skin on. Smells like a new beige tower.' : 'After-dark skin back on. Easier on the eyes.');
      }, 'check'],
      ['Disco mode', '', function (mi) {
        if (reduce) { say('Disco skipped: your device asks for less motion. Imagine a mirror ball.'); return; }
        var on = toggleClass('tk-disco');
        mi.setAttribute('aria-checked', on ? 'true' : 'false');
        say(on ? 'Disco mode! The plugins dance.' : 'Disco over. The plugins catch their breath.');
      }, 'check'],
      null,
      ['Show hidden plugins', '', function () { revealKallisti(); }]
    ]],
    ['Help', [
      ['Tip of the day…', '', tipOfDay],
      ['Get Obsidian (free)', '', function () { window.open('https://obsidian.md/download', '_blank', 'noopener'); say('Off to obsidian.md. Have fun!'); }],
      null,
      ['About PLUGINS.EXE', '', about]
    ]]
  ];

  var menuBar = document.getElementById('tk-menu');
  menuBar.removeAttribute('aria-hidden');
  menuBar.setAttribute('role', 'menubar');
  menuBar.setAttribute('aria-label', 'PLUGINS.EXE menu');
  menuBar.textContent = '';
  var menus = [];

  MENUS.forEach(function (m, mi) {
    var wrap = el('div', 'tk-mwrap');
    var btn = el('button', 'tk-mbtn');
    btn.type = 'button';
    btn.setAttribute('role', 'menuitem');
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', 'false');
    var u = el('u', null, m[0].charAt(0));
    btn.appendChild(u);
    btn.appendChild(document.createTextNode(m[0].slice(1)));
    btn.id = 'tk-m-' + m[0].toLowerCase();

    var drop = el('ul', 'tk-drop');
    drop.setAttribute('role', 'menu');
    drop.setAttribute('aria-labelledby', btn.id);
    drop.hidden = true;
    var entries = [];
    m[1].forEach(function (it) {
      var li = el('li');
      li.setAttribute('role', 'none');
      if (!it) { li.className = 'tk-sep'; li.setAttribute('role', 'separator'); drop.appendChild(li); return; }
      var b = el('button', 'tk-mi');
      b.type = 'button';
      b.setAttribute('role', it[3] === 'check' ? 'menuitemcheckbox' : 'menuitem');
      if (it[3] === 'check') { b.setAttribute('aria-checked', 'false'); }
      b.tabIndex = -1;
      b.appendChild(el('span', null, it[0]));
      if (it[1]) { b.appendChild(el('span', 'tk-key', it[1])); }
      b.addEventListener('click', function () { closeMenus(); it[2](b); });
      li.appendChild(b);
      drop.appendChild(li);
      entries.push(b);
    });

    wrap.appendChild(btn);
    wrap.appendChild(drop);
    menuBar.appendChild(wrap);
    var menu = { btn: btn, drop: drop, entries: entries, i: mi };
    menus.push(menu);

    btn.addEventListener('click', function () {
      if (btn.getAttribute('aria-expanded') === 'true') { closeMenus(); } else { openMenu(menu, false); }
    });
    btn.addEventListener('mouseenter', function () {
      if (menus.some(function (x) { return x !== menu && !x.drop.hidden; })) { openMenu(menu, false); }
    });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMenu(menu, true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); menus[(mi + 1) % menus.length].btn.focus(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); menus[(mi - 1 + menus.length) % menus.length].btn.focus(); }
    });
    drop.addEventListener('keydown', function (e) {
      var at = entries.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); entries[(at + 1) % entries.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); entries[(at - 1 + entries.length) % entries.length].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); closeMenus(); btn.focus(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        var n = menus[(mi + (e.key === 'ArrowRight' ? 1 : -1) + menus.length) % menus.length];
        openMenu(n, true);
      }
      else if (e.key === 'Tab') { closeMenus(); }
    });
  });

  function openMenu(menu, focusFirst) {
    menus.forEach(function (m) {
      var on = m === menu;
      m.drop.hidden = !on;
      m.btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    });
    if (focusFirst) { menu.entries[0].focus(); } else { menu.btn.focus(); }
  }

  function closeMenus() {
    menus.forEach(function (m) { m.drop.hidden = true; m.btn.setAttribute('aria-expanded', 'false'); });
  }

  document.addEventListener('click', function (e) { if (!menuBar.contains(e.target)) { closeMenus(); } });

  /* Konami code, anywhere on the page: disco. */
  var konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  var kAt = 0;
  document.addEventListener('keydown', function (e) {
    kAt = (e.key === konami[kAt]) ? kAt + 1 : (e.key === konami[0] ? 1 : 0);
    if (kAt === konami.length) {
      kAt = 0;
      if (reduce) { say('Cheat code accepted. (Motion stays off, as your device asks.)'); return; }
      win.classList.add('tk-disco');
      win.classList.add('tk-shake');
      setTimeout(function () { win.classList.remove('tk-shake'); }, 450);
      say('+30 lives. Disco mode unlocked.');
    }
  });

  /* ── boot ────────────────────────────────────────────────────────────── */
  rows.forEach(wire);
  win.classList.add('tk-live');

  /* Sort by: the HTML already arrives most-popular first; this re-deals the
     rows (and the arrow-key order) without touching the open panel. */
  var sortSel = document.getElementById('tk-sort');
  var sortLines = {
    popular: 'Sorted by downloads. The crowd has spoken.',
    newest: 'Newest first. Fresh out of the oven.',
    oldest: 'Oldest first. The classics.',
    name: 'Alphabetical. Very tidy.'
  };
  function num(it, attr) { return +(it.panel.getAttribute(attr) || 0); }
  function born(it) { return it.panel.getAttribute('data-born') || ''; }
  function sortItems(mode) {
    var cmp = {
      popular: function (a, b) { return num(b, 'data-downloads') - num(a, 'data-downloads'); },
      newest: function (a, b) { return born(b) < born(a) ? -1 : born(b) > born(a) ? 1 : 0; },
      oldest: function (a, b) {
        if (!born(a) || !born(b)) { return born(a) ? -1 : born(b) ? 1 : 0; }
        return born(a) < born(b) ? -1 : born(a) > born(b) ? 1 : 0;
      },
      name: function (a, b) { return a.name.localeCompare(b.name); }
    }[mode];
    var order = items.map(function (it, i) { return [it, i]; });
    order.sort(function (x, y) { return cmp(x[0], y[0]) || x[1] - y[1]; });
    items = order.map(function (p) { return p[0]; });
    items.forEach(function (it) { list.appendChild(it.row); });
    list.classList.remove('tk-shuffle'); void list.offsetWidth; list.classList.add('tk-shuffle');
  }
  document.getElementById('tk-sortwrap').hidden = false;

  /* Live counts. A GitHub Action writes downloads.json to the `stats` branch
     each day (.github/workflows/plugin-downloads.yml). The counts baked into
     the HTML stay on screen whenever this fetch fails or arrives older. */
  var STATS_URL = 'https://raw.githubusercontent.com/DyllonWright/daat-data-website/stats/downloads.json';
  function shortCount(n) { return n >= 1000 ? (Math.round(n / 100) / 10) + 'k' : String(n); }
  function applyCounts(data) {
    var totalEl = document.getElementById('tk-total');
    var asofEl = document.getElementById('tk-asof');
    if (!data || !data.plugins || !data.asof || !totalEl) { return; }
    if (data.asof <= (totalEl.getAttribute('data-asof') || '')) { return; }
    items.forEach(function (it) {
      var id = it.panel.getAttribute('data-store');
      var n = id && data.plugins[id];
      if (typeof n !== 'number') { return; }
      it.panel.setAttribute('data-downloads', String(n));
      var dl = it.panel.querySelector('.tk-dl');
      if (dl) { dl.textContent = n.toLocaleString('en-US') + ' downloads'; }
      var badge = it.row.querySelector('.tk-rowdl');
      if (badge) { badge.textContent = '↓ ' + shortCount(n); }
    });
    totalEl.textContent = Number(data.total).toLocaleString('en-US');
    totalEl.setAttribute('data-asof', data.asof);
    if (asofEl) {
      var d = new Date(data.asof + 'T12:00:00Z');
      asofEl.textContent = d.getUTCDate() + ' ' + d.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' }) + ' ' + d.getUTCFullYear();
    }
    if (sortSel.value === 'popular') { sortItems('popular'); list.classList.remove('tk-shuffle'); }
  }
  if (window.fetch) {
    fetch(STATS_URL, { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(applyCounts)
      .catch(function () { /* offline, or the branch has not run yet: keep the baked counts */ });
  }
  sortSel.addEventListener('change', function () {
    sortItems(sortSel.value);
    say(sortLines[sortSel.value]);
  });

  q.addEventListener('input', function () {
    var term = q.value.trim().toLowerCase();
    var shown = 0;
    items.forEach(function (it) {
      var d = it.panel.querySelector('.tk-desc');
      var text = (it.name + ' ' + (d ? d.textContent : '')).toLowerCase();
      var hit = !term || text.indexOf(term) !== -1;
      it.row.hidden = !hit;
      if (hit) { shown++; }
    });
    countEl.textContent = '(' + shown + (shown === total() ? '' : ' of ' + total()) + ')';
    none.hidden = shown !== 0;
    if (term === 'eris' || term === 'kallisti' || term === 'fnord') { none.textContent = 'You saw nothing. (Try View › Show hidden plugins.)'; none.hidden = false; }
    else { none.textContent = 'No plugin matches that.'; }
    var vis = visible();
    if (vis.length && vis.indexOf(current) === -1) { select(vis[0], false); }
  });

  // Deep link: #tk-digital-dogear opens on that plugin.
  var start = items[0];
  var hash = (location.hash || '').replace(/^#tk-/, '');
  items.forEach(function (it) { if (it.id === hash) { start = it; } });
  select(start, false);
  say(pick(['Ready.', 'Ready. Seven tools, zero dollars.', 'Ready. Try the menus.']));
})();
