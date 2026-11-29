/* PLUGINS.EXE: the plugin manager on techne.html.
 *
 * The markup already carries everything a reader needs: a list of seven links
 * and seven panels, each with its own GitHub button. Without this file the
 * list jumps down to each panel and every panel shows. With it, the list
 * becomes a vertical tablist (arrow keys, Home, End), one panel shows at a
 * time, a filter box narrows the list, and every row gains a toggle.
 *
 * The toggles do nothing to anyone's vault. They dim the row, stamp the
 * panel, and write one line in the status bar. That covers the whole joke.
 *
 * Every string reaches the DOM through textContent, never innerHTML.
 */
(function () {
  var win = document.getElementById('tk-win');
  if (!win) { return; }

  var list = document.getElementById('tk-list');
  var rows = Array.prototype.slice.call(list.querySelectorAll('.tk-row'));
  var q = document.getElementById('tk-q');
  var none = document.getElementById('tk-none');
  var countEl = document.getElementById('tk-count');
  var onEl = document.getElementById('tk-on');
  var msg = document.getElementById('tk-msg');
  var total = rows.length;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = [];

  function say(text) { msg.textContent = text; }

  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-orientation', 'vertical');
  list.setAttribute('aria-label', 'Installed plugins');

  rows.forEach(function (row, i) {
    var id = row.getAttribute('data-id');
    var a = row.querySelector('.tk-pick');
    var panel = document.getElementById('tk-' + id);
    var name = a.textContent;

    row.setAttribute('role', 'presentation');

    var tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'tk-pick';
    tab.id = 'tk-tab-' + id;
    tab.textContent = name;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    tab.setAttribute('aria-selected', 'false');
    tab.tabIndex = -1;

    var lab = document.createElement('label');
    lab.className = 'tk-tog';
    var box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = true;
    var sr = document.createElement('span');
    sr.className = 'tk-sr';
    sr.textContent = 'Enable ' + name;
    lab.appendChild(box);
    lab.appendChild(sr);

    row.textContent = '';
    row.appendChild(lab);
    row.appendChild(tab);

    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;

    var state = document.createElement('p');
    state.className = 'tk-state';
    var meta = panel.querySelector('.tk-meta');
    meta.parentNode.insertBefore(state, meta.nextSibling);

    var item = { id: id, name: name, row: row, tab: tab, box: box, panel: panel, state: state, index: i };
    items.push(item);
    paintState(item);

    tab.addEventListener('click', function () {
      select(item, true);
      if (window.matchMedia('(max-width: 699px)').matches) {
        panel.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
      }
    });
    tab.addEventListener('keydown', function (e) { onKey(e, item); });
    box.addEventListener('change', function () { toggled(item); });
  });

  win.classList.add('tk-live');

  function paintState(item) {
    var on = item.box.checked;
    item.row.classList.toggle('tk-off', !on);
    item.panel.classList.toggle('tk-off', !on);
    item.state.textContent = on ? 'Status: enabled' : 'Status: disabled';
  }

  function enabledCount() {
    return items.filter(function (it) { return it.box.checked; }).length;
  }

  function toggled(item) {
    paintState(item);
    var n = enabledCount();
    onEl.textContent = n + ' of ' + total + ' enabled';
    if (n === 0) {
      say('Every plugin off. The vault reads as plain text again.');
    } else if (n === total) {
      say('All seven running. Hail Eris.');
    } else if (item.box.checked) {
      say(item.name + ' loaded.');
    } else {
      say(item.name + ' unloaded. Your notes stay put.');
    }
  }

  var current = null;

  function select(item, fromUser) {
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

  function visible() {
    return items.filter(function (it) { return !it.row.hidden; });
  }

  function onKey(e, item) {
    var vis = visible();
    var at = vis.indexOf(item);
    var next = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { next = vis[(at + 1) % vis.length]; }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { next = vis[(at - 1 + vis.length) % vis.length]; }
    else if (e.key === 'Home') { next = vis[0]; }
    else if (e.key === 'End') { next = vis[vis.length - 1]; }
    if (next) {
      e.preventDefault();
      select(next, true);
      next.tab.focus();
    }
  }

  q.addEventListener('input', function () {
    var term = q.value.trim().toLowerCase();
    var shown = 0;
    items.forEach(function (it) {
      var text = (it.name + ' ' + it.panel.querySelector('.tk-desc').textContent).toLowerCase();
      var hit = !term || text.indexOf(term) !== -1;
      it.row.hidden = !hit;
      if (hit) { shown++; }
    });
    countEl.textContent = '(' + shown + (shown === total ? '' : ' of ' + total) + ')';
    none.hidden = shown !== 0;
    var vis = visible();
    if (vis.length && vis.indexOf(current) === -1) { select(vis[0], false); }
  });

  // Deep link: #tk-digital-dogear opens on that plugin.
  var start = items[0];
  var hash = (location.hash || '').replace(/^#tk-/, '');
  items.forEach(function (it) { if (it.id === hash) { start = it; } });
  select(start, false);
})();
