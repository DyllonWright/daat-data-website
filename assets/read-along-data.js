/* ── TRANSCRIPTURE: the book's data ────────────────────────────────────────
   Builds window.CANON, the shape the reader expects, from the files the site
   already publishes, then loads the reader. No transcript of its own: every
   word here comes from the same generated files the videos and Thought of
   the Day pages read, so the Wednesday refresh keeps the book current.

     data/channel.json        titles, YouTube ids, lengths
     data/channel-said.json   each video's paragraphs, beat headings, word
                              count, and its shelf label (L01, M44, OO05)
     data/thoughts.json       every short: day, sefirah, YouTube id
     data/thoughts-said.json  each short's paragraphs
     data/golem.json, data/golem-said.json   the Golem's public episodes, in
                              the two channel files' shapes; the book opens
                              without them if they fail to load

   Still to come: the house quotes (the reader's starred epigraphs and
   verses) and per-chapter loading in place of four whole files.
   ────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  function get(path) {
    return fetch(path, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) { throw new Error(path + ': HTTP ' + r.status); }
      return r.json();
    });
  }
  function clock(s) {
    s = Math.max(0, Math.round(+s || 0));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return h ? h + ':' + pad(m) + ':' + pad(x) : m + ':' + pad(x);
  }
  // paragraphs [[t, text]] cut into sections wherever a beat heading starts
  function sections(said, beats) {
    said = Array.isArray(said) ? said : [];
    beats = (Array.isArray(beats) ? beats : []).slice().sort(function (a, b) { return a[0] - b[0]; });
    if (!beats.length) { return said.length ? [{ h: null, p: said }] : []; }
    var out = [], cur = { h: null, p: [] }, b = 0;
    said.forEach(function (p) {
      while (b < beats.length && p[0] >= beats[b][0]) {
        if (cur.p.length) { out.push(cur); }
        cur = { h: String(beats[b][1]), p: [] };
        b++;
      }
      cur.p.push(p);
    });
    if (cur.p.length) { out.push(cur); }
    return out;
  }

  Promise.all([get('data/channel.json'), get('data/channel-said.json'),
               get('data/thoughts.json'), get('data/thoughts-said.json'),
               get('data/thoughts-frames.json').catch(function () { return null; }),
               get('data/golem.json').catch(function () { return null; }),
               get('data/golem-said.json').catch(function () { return null; })])
    .then(function (d) {
      var channel = d[0], said = d[1], thoughts = d[2], tsaid = d[3], frames = d[4];
      // one channel's two files, as the reader's video rows
      function rows(channel, said) {
        var byYt = {}, shelf = said.shelf || {};
        (channel.videos || []).forEach(function (v) { byYt[v.id] = v; });
        return Object.keys(said.said || {}).filter(function (yt) { return shelf[yt] && byYt[yt]; })
        .map(function (yt) {
          var v = byYt[yt], s = shelf[yt];
          return {
            id: s.id, order: s.order, series: (String(s.id).match(/^[A-Za-z]+/) || ['X'])[0],
            title: v.title, yt: yt, published: '',
            duration: v.durationSeconds ? clock(v.durationSeconds) : '',
            words: (said.words || {})[yt] || 0,
            sections: sections(said.said[yt], (said.beats || {})[yt]),
            quotes: [], sha: null
          };
        })
        .sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      }
      var videos = rows(channel, said).concat(d[5] && d[6] ? rows(d[5], d[6]) : []);
      var shorts = (thoughts.thoughts || []).map(function (t) {
        var p = (tsaid.said || {})[t.id] || [];
        return {
          id: t.id, series: 'S', title: t.title, date: t.date, sephira: t.sefirah,
          yt: t.yt || null, words: t.words || 0,
          duration: t.seconds ? clock(t.seconds) : '',
          sections: p.length ? [{ h: null, p: p }] : [], quotes: [], sha: null
        };
      });
      // a still of each short, from the sprite the thoughts page already ships
      var stills = null;
      if (frames && frames.sprite && Array.isArray(frames.ids)) {
        var cols = frames.cols || 1, rows = Math.ceil(frames.ids.length / cols) || 1;
        stills = { sprite: frames.sprite, size: (cols * 100) + '% ' + (rows * 100) + '%', at: {} };
        frames.ids.forEach(function (id, i) {
          stills.at[id] = (cols > 1 ? (i % cols) / (cols - 1) * 100 : 0).toFixed(4) + '% ' +
                          (rows > 1 ? Math.floor(i / cols) / (rows - 1) * 100 : 0).toFixed(4) + '%';
        });
      }
      window.CANON = { videos: videos, shorts: shorts, stills: stills };
      var s = document.createElement('script');
      s.src = 'assets/read-along.js?v=' + (window.READ_ALONG_V || '0');
      s.onload = function () { var n = document.getElementById('ra-wait'); if (n) { n.textContent = ''; } };
      document.body.appendChild(s);
    })
    .catch(function () {
      var n = document.getElementById('ra-wait');
      if (n) { n.textContent = 'The book did not load.'; }
    });
})();
