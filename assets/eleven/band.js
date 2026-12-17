/* THE CALENDAR RAIL: today in eleven calendars, along the bottom of every page.
 * ----------------------------------------------------------------------------
 * Fills every element carrying [data-eleven-band], in one of two forms.
 *
 *   THE RAIL, on every page, fixed to the foot: one line of type per system on
 *   dark glass, with one of the site's eight Saturn expressions between
 *   entries. It takes a single accent, the page's own --world colour. Eleven
 *   hues down here fought every page they sat on and came out on 2026-11-09;
 *   leave them out.
 *
 *   THE LINE, data-variant="chain", under the masthead of Eleven Days alone:
 *   eleven glass capsules in the plugin's own colours, strung on one luminous
 *   conduit. A light runs the conduit and each capsule flares as it passes
 *   through. Rebuilt 2026-12-16; it replaced boxes joined by drawn links.
 *
 * WHY TWO RUNS. The loop animates translateX(0) -> translateX(-50%), which
 * closes seamlessly only when the two runs match in width AND in content.
 * Every cell takes a joint after it, the LAST ONE INCLUDED: drop that trailing
 * one from a run and the seam shows a gap. Both runs also read the same
 * randomly drawn faces, or the seam shows one changing expression. The light
 * on the line keeps the same promise: each run carries its own, and the first
 * run's light arrives at the second run's start as the second one sets off.
 *
 * FAILING SAFE. site.css reserves the rail's height on <body> whether or not
 * this script runs, because an unreserved fixed strip covers the last line of
 * every page. So a rail that cannot render must not leave an empty lit strip:
 * on any failure it writes one plain line pointing at the page.
 *
 * WHERE THE LOOK LIVES. In LOOK, below, rather than in site.css. The band
 * appears on pages that share no other recent stylesheet (legacy.html loads
 * site.css alone), and a stylesheet this script linked would land a moment
 * late and flash the older dress. site.css still holds the base layout, the
 * slide keyframes and --rail-h, the reserved height; nothing here changes it.
 */
(function () {
  "use strict";

  var KEYS = ["gregorian", "illuminati", "erisian", "pataphysical", "poundian",
              "thelemic", "frenchRev", "islamic", "chinese", "mayan", "hebrew"];

  var LOOK = `
/* ── both bands ── */
.eleven-band {
  --lamp: var(--world, #e8c887);
  --lamp-hi: color-mix(in srgb, var(--lamp) 62%, #fff);
  font-family: "Archivo", "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif;
  font-size: 16px;
  line-height: 1.2;
}
.eleven-lens {
  flex: 1 1 100%;
  min-width: 0;
  height: 100%;
  display: flex;
  align-items: center;
  overflow: hidden;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent);
}

/* ── the rail ── */
.eleven-band--rail {
  overflow: visible;
  border-top: 0;
  background: linear-gradient(180deg, rgba(17, 18, 24, 0.88), rgba(5, 5, 8, 0.97));
  -webkit-backdrop-filter: blur(16px) saturate(1.5);
  backdrop-filter: blur(16px) saturate(1.5);
  box-shadow: 0 -10px 26px -16px rgba(0, 0, 0, 0.6);
}
.eleven-band--rail .eleven-cell {
  align-items: baseline;
  gap: 0.6rem;
  padding: 0 1.35rem;
}
.eleven-band--rail .eleven-l1 {
  font-family: inherit;
  font-size: 14.5px;
  font-weight: 640;
  font-stretch: 112%;
  letter-spacing: 0;
  text-transform: none;
  color: var(--lamp-hi);
}
.eleven-band--rail .eleven-oneline {
  font-family: inherit;
  font-size: 16px;
  font-weight: 480;
  letter-spacing: -0.005em;
  color: #fbfaf8;
}
.eleven-band--rail .eleven-yr { color: #b4b3b8; }
.eleven-band--rail .eleven-cell:hover .eleven-l1 { color: #fff; }
.eleven-band--rail .eleven-cell:hover .eleven-oneline,
.eleven-band--rail .eleven-cell:hover .eleven-yr { color: var(--lamp-hi); }
.eleven-band--rail .eleven-joint { opacity: 1; }
.eleven-band--rail .eleven-plain {
  font-family: inherit;
  font-size: 15px;
  font-weight: 560;
  color: var(--lamp-hi);
}

/* the wire along the rail's top edge, and the spark that runs it */
.eleven-wire {
  position: absolute;
  left: 0;
  right: 0;
  top: -12px;
  height: 24px;
  overflow: hidden;
  pointer-events: none;
}
.eleven-wire::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 12px;
  height: 1px;
  background: linear-gradient(90deg,
    color-mix(in srgb, var(--lamp) 22%, transparent),
    color-mix(in srgb, var(--lamp) 75%, transparent) 50%,
    color-mix(in srgb, var(--lamp) 22%, transparent));
}
.eleven-spark {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 24px;
  animation: eleven-spark 14s linear infinite;
}
.eleven-spark::before,
.eleven-spark::after {
  content: "";
  position: absolute;
  right: 0;
}
.eleven-spark::before {
  top: 11.5px;
  width: min(22rem, 45vw);
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, transparent, var(--lamp) 70%, #fff);
}
.eleven-spark::after {
  top: 0;
  width: 90px;
  height: 24px;
  margin-right: -45px;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--lamp) 75%, transparent), transparent);
}
@keyframes eleven-spark {
  from { transform: translateX(-100%); }
  to   { transform: translateX(45vw); }
}

/* ── the line ── */
.eleven-band--inflow {
  height: 8.5rem;
  overflow: visible;
  align-items: center;
  border: 0;
  background: none;
}
.eleven-band--inflow .eleven-track,
.eleven-band--inflow .eleven-run { align-items: center; }
.eleven-band--inflow .eleven-run { position: relative; }
.eleven-band--inflow .eleven-cell {
  position: relative;
  z-index: 1;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  gap: 0.95rem;
  min-width: 0;
  height: 5rem;
  padding: 0 1.9rem 0 0.3rem;
  overflow: visible;
  text-align: left;
  border: 1px solid color-mix(in srgb, var(--accent) 60%, transparent);
  border-radius: 999px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.13), rgba(255, 255, 255, 0) 46%),
    linear-gradient(90deg, color-mix(in srgb, var(--accent) 42%, transparent), color-mix(in srgb, var(--accent) 10%, transparent) 72%),
    rgba(7, 7, 11, 0.66);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    0 0 26px -6px color-mix(in srgb, var(--accent) 60%, transparent);
}
/* the flare: lit by the passing light, or by a pointer */
.eleven-band--inflow .eleven-cell::after {
  content: "";
  position: absolute;
  inset: -1px;
  border-radius: inherit;
  pointer-events: none;
  opacity: 0;
  border: 1px solid color-mix(in srgb, var(--accent) 45%, #fff);
  background: linear-gradient(90deg, color-mix(in srgb, var(--accent) 34%, transparent), color-mix(in srgb, var(--accent) 16%, transparent));
  box-shadow:
    inset 0 0 22px color-mix(in srgb, var(--accent) 60%, transparent),
    0 0 24px 0 color-mix(in srgb, var(--accent) 70%, transparent);
}
.eleven-band--inflow .eleven-cell:hover::after { opacity: 1; animation: none; }
.eleven-band--inflow .eleven-cell:hover .eleven-coin { animation: none; transform: rotate3d(0.35, -1, 0, -8deg); }
.eleven-band--inflow .eleven-cell > :not(.eleven-art) { z-index: auto; }

/* the medal, a real coin with a real edge. At rest it leans away; as the
   light comes through, it turns to face you and turns back. */
.eleven-band--inflow .eleven-art {
  position: relative;
  inset: auto;
  flex: none;
  display: block;
  width: 4.4rem;
  height: 4.4rem;
  opacity: 1;
  perspective: 420px;
  border-radius: 50%;
  filter: drop-shadow(3px 7px 6px rgba(0, 0, 0, 0.6));
}
.eleven-coin {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  transform: rotate3d(0.35, -1, 0, 26deg);
  transition: transform 0.7s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.eleven-coin::before,
.eleven-coin::after {
  content: "";
  position: absolute;
  inset: 0.5px;
  border-radius: 50%;
  background: linear-gradient(120deg, #6d4414, #e2a955 45%, #5a3610);
  transform: translateZ(-3px);
}
.eleven-coin::after { background: #3c230a; transform: translateZ(-6px); }
.eleven-band--inflow .eleven-medal,
.eleven-band--inflow .eleven-coin svg {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  color: #fff;
}
@keyframes eleven-turn {
  0%   { transform: rotate3d(0.35, -1, 0, 26deg); }
  10%  { transform: rotate3d(0.35, -1, 0, -10deg); }
  20%  { transform: rotate3d(0.35, -1, 0, -4deg); }
  42%, 100% { transform: rotate3d(0.35, -1, 0, 26deg); }
}
.eleven-words { display: flex; flex-direction: column; gap: 0.2rem; }
.eleven-head { display: flex; align-items: baseline; gap: 0.6rem; }
.eleven-band--inflow .eleven-l1 {
  font-family: inherit;
  font-size: 15px;
  font-weight: 640;
  font-stretch: 112%;
  letter-spacing: 0;
  text-transform: none;
  color: color-mix(in srgb, var(--accent) 42%, #fff);
}
.eleven-band--inflow .eleven-l2 {
  font-family: inherit;
  font-size: 14px;
  letter-spacing: 0;
  text-transform: none;
  color: #c3c2c8;
}
.eleven-band--inflow .eleven-l3 {
  font-family: inherit;
  font-size: 23px;
  font-weight: 560;
  font-stretch: 112%;
  letter-spacing: -0.02em;
  line-height: 1.1;
  color: #fff;
}

/* the conduit between two capsules */
.eleven-joint--line {
  position: relative;
  width: 4.5rem;
  height: 2px;
  opacity: 1;
  background: linear-gradient(90deg, var(--from), var(--to));
  box-shadow: 0 0 12px color-mix(in srgb, var(--to) 80%, transparent);
}
.eleven-joint--line::before,
.eleven-joint--line::after {
  content: "";
  position: absolute;
  z-index: 2;
  top: -3px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #fff;
}
.eleven-joint--line::before { left: -4px; box-shadow: 0 0 10px 2px var(--from); }
.eleven-joint--line::after { right: -4px; box-shadow: 0 0 10px 2px var(--to); }

/* the light itself: zero-width, so only its glow takes up any paint */
.eleven-light {
  position: absolute;
  left: 0;
  top: 50%;
  width: 0;
  height: 0;
  visibility: hidden;
}
.eleven-light::before,
.eleven-light::after { content: ""; position: absolute; right: 0; }
.eleven-light::before {
  top: -1.5px;
  width: 220px;
  height: 3px;
  border-radius: 3px;
  background: linear-gradient(90deg, transparent, #fff);
}
.eleven-light::after {
  right: -38px;
  top: -38px;
  width: 76px;
  height: 76px;
  background: radial-gradient(closest-side, #fff 10%, rgba(255, 255, 255, 0.4) 26%, transparent);
}
@keyframes eleven-run-light {
  from { transform: translateX(0); }
  to   { transform: translateX(var(--run)); }
}
@keyframes eleven-flare {
  0%   { opacity: 0; }
  10%  { opacity: 1; }
  24%, 100% { opacity: 0; }
}
@media (prefers-reduced-motion: no-preference) {
  .is-lit .eleven-light {
    visibility: visible;
    animation: eleven-run-light var(--lap) linear var(--lit) infinite;
  }
  .is-lit .eleven-coin { animation: eleven-turn var(--lap) cubic-bezier(0.45, 0, 0.3, 1) var(--at) infinite; }
  .is-lit .eleven-cell::after { animation: eleven-flare var(--lap) linear var(--at) infinite; }
}
.eleven-band:hover .eleven-light,
.eleven-band:hover .eleven-cell::after,
.eleven-band:hover .eleven-spark,
.eleven-band.is-paused .eleven-light,
.eleven-band.is-paused .eleven-cell::after,
.eleven-band.is-paused .eleven-spark,
.eleven-band.is-away .eleven-track,
.eleven-band.is-away .eleven-light,
.eleven-band.is-away .eleven-cell::after,
.eleven-band:hover .eleven-coin,
.eleven-band.is-paused .eleven-coin,
.eleven-band.is-away .eleven-coin { animation-play-state: paused; }

.eleven-lens { cursor: grab; touch-action: pan-y; -webkit-user-select: none; user-select: none; }
.eleven-lens .eleven-cell { cursor: pointer; -webkit-user-drag: none; }
.eleven-band.is-held .eleven-lens, .eleven-band.is-held .eleven-cell { cursor: grabbing; }

@media (max-width: 560px) {
  .eleven-lens {
    -webkit-mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
    mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
  }
  .eleven-band--rail .eleven-cell { padding: 0 1rem; gap: 0.5rem; }
  .eleven-band--rail .eleven-l1 { font-size: 14px; }
  .eleven-band--rail .eleven-oneline { font-size: 15px; }
  .eleven-band--inflow { height: 6.5rem; }
  .eleven-band--inflow .eleven-cell { height: 4.25rem; padding-right: 1.5rem; gap: 0.75rem; }
  .eleven-band--inflow .eleven-art { width: 3.7rem; height: 3.7rem; }
  .eleven-band--inflow .eleven-l3 { font-size: 20px; }
  .eleven-joint--line { width: 2.75rem; }
}

/* Reduced motion: the light goes out and the lens scrolls by hand. */
@media (prefers-reduced-motion: reduce) {
  .eleven-band { overflow-x: visible; }
  .eleven-lens { overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; }
  .eleven-spark { display: none; }
}
`;

  var NS = "http://www.w3.org/2000/svg";

  /* the plugin's own COLOR_MAP, src/calendars.ts */
  var ACCENT = {
    illuminati: "#d97706", chinese: "#e11d48", thelemic: "#dc2626",
    erisian: "#db2777", poundian: "#7c3aed", frenchRev: "#2563eb",
    hebrew: "#0284c7", pataphysical: "#059669", islamic: "#16a34a",
    mayan: "#65a30d", gregorian: "#00b4d8"
  };

  /* One motif per system, stroked in currentColor so the entry's own accent
     tints it. Each says what the system counts by rather than merely
     decorating it: the eye in the triangle for the Year of Light, the
     gidouille for Jarry, a cash coin for the Chinese year, a stepped pyramid
     for the Long Count. */
  var MOTIF = {
    gregorian: '<rect x="12" y="24" width="76" height="66"/><path d="M12 44h76M34 44v46M56 44v46M78 44v46M12 66h76"/><path d="M30 14v16M70 14v16"/>',
    illuminati: '<path d="M50 12 92 86H8Z"/><path d="M28 62q22-22 44 0-22 22-44 0Z"/><circle cx="50" cy="62" r="7"/>',
    erisian: '<path d="M50 32c-14-14-34-6-34 16 0 20 16 40 34 40s34-20 34-40c0-22-20-30-34-16Z"/><path d="M50 32V14"/><path d="M50 22q14-12 24-6-4 12-24 6Z"/>',
    pataphysical: '<path d="M50 50a6 6 0 1 1 0-12 12 12 0 1 1 0 24 18 18 0 1 1 0-36 24 24 0 1 1 0 48 30 30 0 1 1 0-60"/>',
    poundian: '<path d="M22 20h56M26 28h48M34 28v44M50 28v44M66 28v44M26 72h48M20 80h60M14 88h72"/>',
    thelemic: '<circle cx="50" cy="50" r="30"/><circle cx="50" cy="50" r="7"/><path d="M50 8v10M50 82v10M8 50h10M82 50h10M22 22l7 7M71 71l7 7M78 22l-7 7M29 71l-7 7"/>',
    frenchRev: '<circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="25"/><circle cx="50" cy="50" r="12"/>',
    islamic: '<path d="M66 14a40 40 0 1 0 0 72 44 44 0 0 1 0-72Z"/><path d="M78 36l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z"/>',
    chinese: '<circle cx="50" cy="50" r="36"/><rect x="36" y="36" width="28" height="28"/><path d="M50 14v22M50 64v22M14 50h22M64 50h22"/>',
    mayan: '<path d="M8 88h84M18 88V72h64v16M28 72V56h44v16M38 56V40h24v16M46 40V26h8v14"/><path d="M44 88V72h12v16"/>',
    hebrew: '<path d="M50 24v52M34 88h32M42 76h16M50 76v12"/><path d="M50 50q-9 0-9-14M50 50q9 0 9-14M50 44q-18 0-18-20M50 44q18 0 18-20"/><path d="M14 20v6M32 20v6M41 16v6M50 14v6M59 16v6M68 20v6M86 20v6"/>'
  };

  function motifSVG(key) {
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 100 100");
    s.setAttribute("fill", "none");
    s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", "5");
    s.setAttribute("stroke-linecap", "round");
    s.setAttribute("stroke-linejoin", "round");
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = MOTIF[key] || "";
    return s;
  }

  /* THE MEDAL. Each system's mark, drawn in gold wire over engine-turned
     enamel, modelled from the motif paths above and path-traced in Blender.
     The drawn motif steps in if the picture goes missing. */
  function medal(key) {
    var i = document.createElement("img");
    i.className = "eleven-medal";
    i.alt = "";
    i.width = i.height = 224;
    i.decoding = "async";
    i.draggable = false;
    i.addEventListener("error", function () { if (i.parentNode) i.parentNode.replaceChild(motifSVG(key), i); });
    i.src = "assets/props/eleven-days-" + key + ".webp";
    return i;
  }

  /* ONE STRETCH OF CONDUIT between two capsules. It starts in the colour on its
     left and hands over to the colour on its right, so the line reads as one
     wire passing through eleven lamps. */
  function conduit(fromKey, toKey) {
    var d = document.createElement("span");
    d.className = "eleven-joint eleven-joint--line";
    d.style.setProperty("--from", ACCENT[fromKey]);
    d.style.setProperty("--to", ACCENT[toKey]);
    return d;
  }

  /* THE PUNCTUATION BETWEEN ENTRIES on the rail: the site's own mascot, one of
     its eight expressions, picked at random (the owner's call, 2026-11-09).

     THE SEQUENCE IS DRAWN ONCE AND REUSED BY BOTH RUNS. The loop animates
     translateX(0) -> translateX(-50%), which only closes seamlessly when the
     two runs are identical — in width AND in content. Pick a fresh face per
     joint in each run and the two halves disagree, so the seam shows a
     mascot changing expression mid-scroll. Hence faceRun() below, built once
     and read twice.

     The faces, not the parts: sat-base, sat-ring, sat-eyes and the rest are
     pieces the expressions are assembled from, and a lone pair of eyes is
     not a mascot. */
  var FACES = ["sat-cool", "sat-devil", "sat-done-for", "sat-shock",
               "sat-sleepy", "sat-smile", "sat-smug", "sat-wink"];

  function faceRun(n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(FACES[Math.floor(Math.random() * FACES.length)]);
    return out;
  }

  function joint(face) {
    var d = document.createElement("span");
    d.className = "eleven-joint";
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("class", "sat");
    s.setAttribute("aria-hidden", "true");
    var u = document.createElementNS(NS, "use");
    /* setAttributeNS(null, ...) rather than href=: an SVG <use> takes a plain
       href attribute, and setting it through the XLink namespace instead
       silently resolves to nothing in a current browser. */
    u.setAttributeNS(null, "href", "assets/planet-sprite.svg#" + face);
    s.appendChild(u);
    d.appendChild(s);
    return d;
  }

  /* The engine names the era inside .year for most systems; two it does not,
     so they get theirs here rather than showing a bare number. */
  function parts(data, key) {
    var e = data && data[key];
    if (!e) return null;
    var year = String(e.year);
    if (key === "gregorian") year = year + " C.E.";
    if (key === "chinese") year = year + " C.C.";
    return { name: e.name || key, year: year, month: String(e.month), date: String(e.date) };
  }

  function span(cls, text) {
    var n = document.createElement("span");
    n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function cell(data, key, href, chain) {
    var p = parts(data, key);
    if (!p) return null;
    var c = document.createElement("a");
    c.className = "eleven-cell";
    c.href = href + "#" + key;           /* elsewhere the link lands on this calendar, opened */
    c.setAttribute("data-key", key);
    c.draggable = false;
    if (chain) {
      c.style.setProperty("--accent", ACCENT[key] || "#c9a24b");
      var art = document.createElement("span");
      art.className = "eleven-art";
      var coin = span("eleven-coin");
      coin.appendChild(medal(key));
      art.appendChild(coin);
      c.appendChild(art);
    }
    /* The run reads as one piece of chrome, announced once on the rail. A
       screen reader walking eleven identical links learns nothing from them. */
    c.setAttribute("tabindex", "-1");
    c.setAttribute("aria-hidden", "true");

    var name = document.createElement("span");
    name.className = "eleven-l1";
    name.textContent = p.name;

    if (chain) {
      /* Two lines beside the lamp: the system and its year, then the month and
         day, set large. The second line carries the thing worth reading. */
      var head = document.createElement("span");
      head.className = "eleven-head";
      head.appendChild(name);
      head.appendChild(span("eleven-l2", p.year));
      var words = document.createElement("span");
      words.className = "eleven-words";
      words.appendChild(head);
      words.appendChild(span("eleven-l3", p.month + " · " + p.date));
      c.appendChild(words);
      return c;
    }
    c.appendChild(name);

    /* the year steps back a shade, so the day leads */
    var line = document.createElement("span");
    line.className = "eleven-oneline";
    line.appendChild(span("eleven-yr", p.year + " · "));
    line.appendChild(document.createTextNode(p.month + " · " + p.date));
    c.appendChild(line);
    return c;
  }

  function fallback(host, href) {
    host.classList.add("eleven-band--plain");
    host.textContent = "";
    var a = document.createElement("a");
    a.className = "eleven-plain";
    a.href = href;
    a.textContent = "Today in eleven calendars";
    host.appendChild(a);
  }

  /* CARRYING ON ACROSS A NAVIGATION.
     Every page load restarts a CSS animation at zero and re-rolls the random
     faces, so walking from one tab to the next made the rail visibly jump
     back to its first entry. Both now persist for the life of the browser
     tab:

       the START TIME, stored once. The loop runs linearly, so a page that
       opens later computes how far in it should already sit and applies that
       as a NEGATIVE animation-delay. The rail therefore keeps running on
       wall-clock time rather than on page time, and a navigation costs it
       nothing.

       the FACES, stored as drawn. Re-rolling them on each load reads as a
       reset even when the scroll position survives.

     sessionStorage, not localStorage: this should follow one tab's journey
     and start fresh in a new one. Every read and write sits in a try/catch —
     a private window or blocked site data throws on access, and the rail has
     to render anyway. */
  var STORE_T = "eleven-rail-start";
  var STORE_F = "eleven-rail-faces";

  function remembered(key) {
    try { return window.sessionStorage.getItem(key); } catch (e) { return null; }
  }

  function remember(key, value) {
    try { window.sessionStorage.setItem(key, value); } catch (e) { /* no store, no memory */ }
  }

  function startedAt() {
    var raw = Number(remembered(STORE_T));
    if (raw && isFinite(raw) && raw <= Date.now()) return raw;
    var now = Date.now();
    remember(STORE_T, String(now));
    return now;
  }

  function facesFor(n) {
    var raw = remembered(STORE_F);
    if (raw) {
      var kept = raw.split(",");
      if (kept.length === n && kept.every(function (f) { return FACES.indexOf(f) > -1; })) return kept;
    }
    var fresh = faceRun(n);
    remember(STORE_F, fresh.join(","));
    return fresh;
  }

  /* THE LIGHT ON THE LINE. It crosses one run in LAP seconds, and each capsule
     flares at the moment the light reaches its middle. Those moments depend on
     real widths, so they get measured once the font lands and again whenever
     the width changes. Unmeasured, the light simply stays dark. */
  var LAP = 18;

  function lightTheLine(host, track, elapsed) {
    var last = 0;
    function measure() {
      var run = track.firstChild;
      var w = run.getBoundingClientRect().width;
      if (!w || Math.abs(w - last) < 1) return;
      last = w;
      host.style.setProperty("--run", w.toFixed(1) + "px");
      host.style.setProperty("--lap", LAP + "s");
      host.style.setProperty("--lit", "-" + (elapsed % LAP).toFixed(3) + "s");
      [].forEach.call(track.children, function (r) {
        [].forEach.call(r.querySelectorAll(".eleven-cell"), function (c) {
          var mid = (c.offsetLeft - r.offsetLeft + c.offsetWidth / 2) / w * LAP;
          /* the flare peaks 10% into its own cycle, hence the lead */
          var at = mid - LAP * 0.1 - (elapsed % LAP);
          while (at > 0) at -= LAP;
          c.style.setProperty("--at", at.toFixed(3) + "s");
        });
      });
      host.classList.add("is-lit");
    }
    measure();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    window.addEventListener("resize", measure);
    /* nothing loops while the line sits off screen */
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        host.classList.toggle("is-away", !es[es.length - 1].isIntersecting);
      }).observe(host);
    }
  }

  /* THE LINE ANSWERS TO THE HAND. Hold and drag to run it either way; let go
     with some speed and it coasts. A plain press on a capsule picks that
     calendar: on the Eleven Days page it opens on the rings without a reload,
     and anywhere else the link goes there. A press between capsules does
     nothing, and the end of a drag never counts as a press. */
  function byHand(host, lens, track, secs, chain) {
    var grip = null, moved = false, speed = 0, raf = 0, last = 0;
    function clock() { return track.getAnimations ? track.getAnimations()[0] : null; }
    function push(px) {
      var a = clock();
      if (!a || a.currentTime === null) { lens.scrollLeft -= px; return; }      // reduced motion: the lens scrolls
      var full = secs * 1000, w = track.firstChild.getBoundingClientRect().width;
      if (w) a.currentTime = (((a.currentTime - px / w * full) % full) + full) % full;
    }
    function coast(now) {
      raf = 0;
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      push(speed * dt); speed *= Math.exp(-dt * 3);
      if (Math.abs(speed) > 12) raf = requestAnimationFrame(coast); else keep();
    }
    function keep() {                     // the next page picks the rail up from here
      var a = clock();
      if (chain || !a || a.currentTime === null) return;
      var d = parseFloat(track.style.animationDelay) || 0;
      remember(STORE_T, String(Math.round(Date.now() - (a.currentTime - d * 1000))));
    }
    lens.addEventListener("dragstart", function (e) { e.preventDefault(); });
    lens.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      cancelAnimationFrame(raf); raf = 0; speed = 0; moved = false;
      grip = { id: e.pointerId, from: e.clientX, x: e.clientX, t: e.timeStamp };
      host.classList.add("is-paused");
    });
    window.addEventListener("pointermove", function (e) {
      if (!grip || e.pointerId !== grip.id) return;
      if (!moved) {
        if (Math.abs(e.clientX - grip.from) < 6) return;
        moved = true; host.classList.add("is-held");
      }
      var d = e.clientX - grip.x, dt = Math.max(8, e.timeStamp - grip.t) / 1000;
      push(d); speed = speed * 0.5 + d / dt * 0.5;
      grip.x = e.clientX; grip.t = e.timeStamp;
    });
    function drop(e) {
      if (!grip || e.pointerId !== grip.id) return;
      if (e.timeStamp - grip.t > 90) speed = 0;
      speed = Math.max(-2600, Math.min(2600, speed));
      grip = null;
      host.classList.remove("is-held", "is-paused");
      if (!moved) return;
      last = performance.now();
      if (speed && clock()) raf = requestAnimationFrame(coast); else keep();
      setTimeout(function () { moved = false; }, 0);
    }
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);
    lens.addEventListener("click", function (e) {
      if (moved) { e.preventDefault(); e.stopPropagation(); return; }
      var c = e.target.closest ? e.target.closest(".eleven-cell") : null;
      if (!c || e.ctrlKey || e.metaKey || e.shiftKey || !window.ElevenShow) return;
      e.preventDefault();
      window.ElevenShow(c.getAttribute("data-key"));
    }, true);
  }

  function build(host) {
    var href = host.getAttribute("data-href") || "eleven-days";
    var chain = host.getAttribute("data-variant") === "chain";
    var data;
    try {
      data = window.buildCalendars(null);
    } catch (e) {
      data = null;
    }
    if (!data) { fallback(host, href); return; }

    var track = document.createElement("div");
    track.className = "eleven-track";
    var faces = chain ? null : facesFor(KEYS.length);
    var built = 0;
    for (var pass = 0; pass < 2; pass++) {
      var run = document.createElement("div");
      run.className = "eleven-run";
      for (var i = 0; i < KEYS.length; i++) {
        var c = cell(data, KEYS[i], href, chain);
        if (!c) continue;
        run.appendChild(c);
        /* the trailing joint belongs here too, and in the mascot variant both
           runs read the same face at the same index - see the header note */
        run.appendChild(chain
          ? conduit(KEYS[i], KEYS[(i + 1) % KEYS.length])
          : joint(faces[i]));
        built++;
      }
      if (chain) run.appendChild(span("eleven-light"));
      track.appendChild(run);
    }
    if (!built) { fallback(host, href); return; }

    /* The two run at different speeds on purpose. Match them and the page
       reads as one scrolling surface with the content sitting in a hole.
       The delay is negative and taken modulo the duration, which is what
       places this page's rail where the last page's had got to. */
    var secs = chain ? 150 : 96;
    var elapsed = (Date.now() - startedAt()) / 1000;
    track.style.animationDuration = secs + "s";
    track.style.animationDelay = "-" + (elapsed % secs).toFixed(3) + "s";

    /* The lens clips the track and fades both ends into the dark. It also
       becomes the scroller under reduced motion, so the host itself can stay
       unclipped and let its light spill past the edge. */
    var lens = document.createElement("div");
    lens.className = "eleven-lens";
    lens.appendChild(track);

    host.textContent = "";
    host.appendChild(lens);
    byHand(host, lens, track, secs, chain);
    if (chain) {
      lightTheLine(host, track, elapsed);
    } else {
      var wire = span("eleven-wire");
      wire.setAttribute("aria-hidden", "true");
      wire.appendChild(span("eleven-spark"));
      /* keep the spark's place across a navigation too */
      wire.firstChild.style.animationDelay = "-" + (elapsed % 14).toFixed(3) + "s";
      host.appendChild(wire);
    }

    /* Pause on hover and on focus. Focus matters as much as hover: a reader
       who tabs to a link inside the rail cannot read a line that keeps
       moving underneath them. */
    host.addEventListener("focusin", function () { host.classList.add("is-paused"); });
    host.addEventListener("focusout", function () { host.classList.remove("is-paused"); });
  }

  /* page.js draws the same marks in the same colours beside the ledger */
  window.ELEVEN_LOOK = { accent: ACCENT, mark: motifSVG, medal: medal };

  function dress() {
    if (document.getElementById("eleven-look")) return;
    var s = document.createElement("style");
    s.id = "eleven-look";
    s.textContent = LOOK;
    document.head.appendChild(s);
  }

  function start() {
    dress();
    var hosts = document.querySelectorAll("[data-eleven-band]");
    for (var i = 0; i < hosts.length; i++) build(hosts[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
