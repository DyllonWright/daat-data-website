/* /golem — the speech bubble, click-to-load videos, and the live rig.
 *
 * THE RIG IS AN UPGRADE, NOT THE PAGE. The still (poster-*.webp) paints
 * first and stays for anyone who asks for less motion, sets Save-Data, runs
 * low on memory, or lacks WebGL2. Otherwise, once the page has loaded and the
 * browser goes idle, this script fetches the web copy of the rig (~1.5 MB,
 * scripts/build-golem-assets.py), draws her on the canvas in the same 4:5
 * frame, and crossfades. The loop sleeps while she sits offscreen or the tab
 * hides.
 *
 * REST repeats the build script's WINDOW: the patch of master px the hero
 * shows while nobody pokes her. Change one, change both, rebuild. NEAR frames
 * her face for the moments she leans in.
 *
 * WHERE A POKE LANDS DECIDES WHAT SHE DOES: halo, forehead, glasses, mouth,
 * cheek, hair, the eye at her collar, or anywhere else. Each place runs through
 * its own short list in order, so nobody meets the same line twice in a row.
 * A poke always interrupts: she never goes deaf while a move plays out.
 * Pokes in quick succession bounce her (hop.js), higher as they pile up.
 *
 * YOUTUBE. Nothing contacts YouTube until a visitor presses play; the iframe
 * points at youtube-nocookie.com. A .yt with an empty data-yt marks a video
 * not out yet and links to the channel instead ("Up next"). A data-release in
 * the future does the same until that time passes.
 */
(function () {
  "use strict";

  var STAMP = (/\?v=\w+$/.exec((document.currentScript || {}).src || "") || [""])[0];
  var REST = [356, 75, 800], NEAR = [466, 84, 580],      // left, top, width in master px; height follows 4:5
      AIR = [306, 0, 900];                                  // room over her head while she hops
  // NEAR holds the whole halo (499 to 1014 across, 98 at the top) plus its float: any tighter and the arch cuts it.
  var CHANNEL = "https://www.youtube.com/@DaatDataGolem";
  var fig = document.querySelector(".g-fig");
  var say = document.querySelector(".g-say");
  var button = document.querySelector(".g-poke");
  var emet = document.querySelector(".g-emet");
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  var rig = null, t0 = 0, running = false, onscreen = true;

  function now() { return performance.now() / 1000 - t0; }

  // ─── WHAT SHE DOES WHEN POKED ─────────────────────────────────────────
  // s: her line. f: the face for it. act: a move from the rig's eye module.
  // then: the face she drops back to, and when (s). do: anything else.
  var PLACES = {
    halo: [
      { s: "Careful. That holds the whole look together.", act: "sideeye", strike: true },
      { s: "Yes, it hovers. No, I won't explain.", strike: true, act: "slowblink" },
      { s: "Ding. Happy now?", strike: true, act: "eyeroll" }
    ],
    word: [
      { s: "Emet. Truth. Now put my bangs back.", near: true, reveal: true },
      { s: "It says truth. Nothing about polite.", near: true, reveal: true, f: "smile" },
      { s: "Still truth. Same as last time.", near: true, reveal: true, f: "half" }
    ],
    glasses: [
      { s: "Fingerprints. On a cracked lens. Bold.", near: true, act: "sideeye" },
      { s: "They cracked the night I woke up. They suit me.", near: true, f: "smile" },
      { s: "That counts as a blink. Don't start.", near: true, f: "wink", then: 1.5 },
      { s: "I can see you fine. Unfortunately.", near: true, act: "slowblink" }
    ],
    mouth: [
      { s: "There. Don't make it weird.", near: true, f: "kiss", then: 1.3 },
      { s: "Shh. I'm reading his script. Somebody has to.", near: true, f: "flirt" },
      { s: "I talk for a living. You poke for free.", near: true, f: "smile" }
    ],
    cheek: [
      { s: "I don't blush. Blame the lighting.", near: true, f: "blush" },
      { s: "Not clay. Stop checking.", near: true, f: "half" },
      { s: "Stop. I have a deadpan to maintain.", near: true, f: "laugh" }
    ],
    eye: [
      { s: "That one watches you. I just work here.", act: "sideeye" },
      { s: "It never blinks. I asked it to.", f: "half" }
    ],
    else: [
      { s: "Eyes up here.", near: true, f: "flirt" },
      { s: "Poking a golem. How medieval.", act: "eyeroll" },
      { s: "Try the hair. Or the halo. I react.", f: "smile" },
      { s: "Every poke counts as engagement. Keep going.", f: "laugh" }
    ]
  };
  var TOUR = ["word", "glasses", "hair", "halo", "cheek", "mouth", "eye", "else"];   // the keyboard visits each in turn
  var turnOf = {}, stop = 0;

  // ─── HER HAIR ─────────────────────────────────────────────────────────
  // A poke there sweeps it into a new colour, roots to tips (the rig's shader,
  // ~1 s), never the one she wears or the last two. It holds until the next
  // one and goes back to blue after IDLE ms alone. [hue turn, sat x, value x]
  var SWEEP = 1.1, IDLE = 25000;
  var COLOURS = [
    { n: "pink",   c: [0.26, 0.88, 1.16], s: "Pink. Fine. Half a point." },
    { n: "red",    c: [0.36, 1.05, 1.0],  s: "Red. Don't read into it." },
    { n: "orange", c: [0.45, 1.0, 1.15],  s: "Orange. Nobody asked for orange." },
    { n: "blonde", c: [0.50, 0.8, 1.3],   s: "Blonde. Same opinions." },
    { n: "green",  c: [0.70, 0.95, 1.0],  s: "Green. With envy. Yours, probably." },
    { n: "teal",   c: [0.85, 0.95, 1.05], s: "Teal. No sphere for that one." },
    { n: "purple", c: [0.14, 0.95, 1.0],  s: "Purple. Binah would approve." },
    { n: "silver", c: [0.0, 0.1, 1.3],    s: "Silver. I aged forty years. Still cute." },
    { n: "dark",   c: [0.0, 0.35, 0.38],  s: "Black. Just a phase." }
  ];
  var cur = -1, recent = [], hairTimer = 0, dropTimer = 0;
  var pinkStill = document.querySelector(".g-still-pink");

  function loadPinkStill() {                // fetched on first need, never for the live rig
    if (!pinkStill || pinkStill.getAttribute("src")) return;
    pinkStill.srcset = pinkStill.getAttribute("data-srcset");
    pinkStill.src = pinkStill.getAttribute("data-src");
  }
  // to a colour index, or -1 for her own blue
  function setHair(i) {
    cur = i;
    var dur = calm.matches ? 0.001 : SWEEP;
    if (rig) rig.tint(now(), i < 0 ? [0, 1, 1] : COLOURS[i].c, dur);
    else if (i >= 0) { fig.setAttribute("data-pink", ""); loadPinkStill(); }   // no live rig: the pink still stands in
    if (i < 0) fig.removeAttribute("data-pink");
    clearTimeout(hairTimer);
    if (i >= 0) hairTimer = setTimeout(washBack, IDLE);
  }
  function pickColour() {
    if (!rig) return 0;                     // the still fallback only owns pink
    var opts = [];
    COLOURS.forEach(function (c, i) { if (i !== cur && recent.indexOf(i) < 0) opts.push(i); });
    var i = opts[Math.floor(Math.random() * opts.length)];
    recent.push(i); if (recent.length > 2) recent.shift();
    return i;
  }
  function washBack() {
    if (dying) { hairTimer = setTimeout(washBack, 2000); return; }
    setHair(-1);
    speak("Blue again. You saw nothing.");
  }

  function speak(text) {
    say.firstElementChild.textContent = text;
    if (calm.matches) return;
    say.classList.remove("pop");
    void say.offsetWidth;                 // restart the pop
    say.classList.add("pop");
  }

  function face(name) { if (rig) rig.emote(name, now(), { fade: 0.14 }); }

  // what sits under a point of the hero, in her own coordinates
  function placeAt(px, py) {
    var r = fig.getBoundingClientRect();
    var x = cam[0] + (px - r.left) / r.width * cam[2], y = cam[1] + (py - r.top) / r.height * cam[2] * 1.25;
    var dx = Math.abs(x - 756), ring = Math.hypot(x - 756, y - 373);
    if (Math.hypot(x - 756, y - 717) < 46) return "eye";
    if (dx < 80 && y > 362 && y < 436) return "word";
    if (dx < 122 && y >= 436 && y < 532) return "glasses";
    if (dx < 46 && y >= 548 && y < 606) return "mouth";
    if (dx < 104 - Math.max(0, y - 560) * 0.7 && y >= 532 && y < 655) return "cheek";
    if (ring > 172 && ring < 252 && y < 470 && dx > 40) return "halo";
    if (dx < 205 && y > 330 && y < 930 && dx > 70) return "hair";
    return "else";
  }

  // ─── A FLURRY ─────────────────────────────────────────────────────────
  // Three pokes inside a moment and she leaves the ground; each one after that
  // sends her higher, up to a ceiling. She comments on the way, then sums up.
  var QUICK = 650, flurry = 0, pokedAt = 0, landTimer = 0, sums = 0;
  var MID = { 3: ["Hey.", "half"], 7: ["I have a spine. Probably.", "laugh"], 13: ["This counts as cardio.", "laugh"], 21: ["Put. Me. Down.", "half"], 34: ["I can see his house from here.", "laugh"] };
  var AFTER = ["Finished? Good.", "Noted. All of it.", "My halo has motion sickness."];
  function bounced() {
    var ms = performance.now();
    flurry = ms - pokedAt < QUICK ? flurry + 1 : 1;
    pokedAt = ms;
    if (flurry < 3 || !rig) return false;
    var t = now();
    if (flurry === 3) { rig.hush(t); clearTimeout(dropTimer); asleep = false; fig.setAttribute("data-poked", ""); }
    rested();
    rig.hop(t, 16 + Math.min(10, flurry - 3) * 4);
    near(false); goal = AIR;
    if (MID[flurry]) { speak(MID[flurry][0]); face(MID[flurry][1]); }
    if (cur >= 0) { clearTimeout(hairTimer); hairTimer = setTimeout(washBack, IDLE); }
    clearTimeout(landTimer);
    landTimer = setTimeout(function () {
      if (dying) return;
      near(false); face("neutral");
      speak(AFTER[sums++ % AFTER.length]);
      rig.act("eyeroll", now() + 0.1);
    }, 1300);
    return true;
  }

  function poke(place) {
    if (bounced()) return;
    clearTimeout(landTimer);
    var t = now();
    if (rig) rig.hush(t);                  // she drops whatever she was doing
    clearTimeout(dropTimer);
    asleep = false; rested();
    fig.setAttribute("data-poked", "");
    if (place === "hair") {
      var i = pickColour();
      setHair(i); speak(COLOURS[i].s); face(i === 0 ? "blush" : "smile");
      near(false);
      dropTimer = setTimeout(function () { face("neutral"); }, 3600);
      return;
    }
    var list = PLACES[place], n = turnOf[place] || 0, l = list[n % list.length];
    turnOf[place] = n + 1;
    if (cur >= 0) { clearTimeout(hairTimer); hairTimer = setTimeout(washBack, IDLE); }
    speak(l.s);
    near(!!l.near);
    face(l.f || "neutral");
    dropTimer = setTimeout(function () { face("neutral"); }, (l.then || 3.4) * 1000);
    if (!rig) return;
    if (l.strike) rig.strike(t + 0.05);
    if (l.reveal) rig.reveal(t + 0.15, 1.7, false);
    if (l.act) rig.act(l.act, t + 0.12);
  }

  button.addEventListener("click", function (e) {
    if (dying) return;                     // the one thing that does stop her
    // a keyboard press carries no point, so it tours the places instead
    poke(e.detail === 0 ? TOUR[stop++ % TOUR.length] : placeAt(e.clientX, e.clientY));
  });

  // ─── THE LENS ─────────────────────────────────────────────────────────
  // One window onto her, eased between REST and NEAR. The niche's arch clips it.
  var cam = REST.slice(), pace = [0, 0, 0], goal = REST, nearTimer = 0;
  function near(yes) {
    clearTimeout(nearTimer);
    goal = yes ? NEAR : REST;
    fig.toggleAttribute("data-near", yes && !!rig);
    if (yes) nearTimer = setTimeout(function () { near(false); }, 3800);
  }
  function moveLens(dt) {                  // a critically damped spring: quick off the mark, no wobble
    for (var i = 0; i < 3; i++) {
      var k = 70, a = k * (goal[i] - cam[i]) - 2 * Math.sqrt(k) * pace[i];
      pace[i] += a * dt; cam[i] += pace[i] * dt;
    }
  }

  // ─── HER EYES ─────────────────────────────────────────────────────────
  // They follow the pointer anywhere on the page, in quick small darts. After a
  // while without one they come back to the visitor; after longer, she dozes.
  var DOZE = 26, aim = [0, 0], eyes = [0, 0], movedAt = 0, asleep = false, dozed = false, dozeAt = 0;
  function rested() { movedAt = now(); dozed = false; }
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch" || !rig) return;
    var r = fig.getBoundingClientRect();
    var s = r.width / cam[2], hx = r.left + (756 - cam[0]) * s, hy = r.top + (480 - cam[1]) * s;
    var dx = (e.clientX - hx) / (r.width * 0.75), dy = (e.clientY - hy) / (r.height * 0.6);
    var far = Math.max(1, Math.hypot(dx, dy));
    aim = [dx / far, dy / far];
    if (asleep) { asleep = false; rig.hush(now()); speak("I was listening."); }
    rested();
  }, { passive: true });
  function moveEyes(t) {
    var idle = t - movedAt;
    if (idle > 4) aim = [0, 0];
    if (Math.hypot(aim[0] - eyes[0], aim[1] - eyes[1]) > 0.06) dart = 1;
    if (dart) {
      eyes = [eyes[0] + (aim[0] - eyes[0]) * 0.34, eyes[1] + (aim[1] - eyes[1]) * 0.34];
      if (Math.hypot(aim[0] - eyes[0], aim[1] - eyes[1]) < 0.01) dart = 0;
    }
    rig.watch(eyes);
    if (idle > DOZE && !dozed && !dying) {                        // once per stretch of quiet
      dozed = asleep = true; dozeAt = t;
      rig.hush(t); face("neutral"); rig.act("nodoff", t + 0.1, { hold: 2.2 });
    }
    if (asleep && t - dozeAt > 5.5) { asleep = false; speak("I was listening."); }
  }
  var dart = 0;

  // ─── THE מת GAG ───────────────────────────────────────────────────────
  // Rub out the alef: אמת (truth) becomes מת (dead). With the rig live she
  // goes dead-eyed for four seconds; the title's own alef falls either way.
  var dying = false;
  document.querySelector(".g-die").addEventListener("click", function () {
    if (dying) return;
    dying = true;
    if (rig) rig.hush(now());
    clearTimeout(dropTimer); asleep = false; near(false);
    var rect = fig.getBoundingClientRect();
    var seen = rect.bottom > 80 && rect.top < window.innerHeight - 80;
    if (!seen) fig.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "center" });
    setTimeout(function () {
      if (rig) {
        rig.die(now(), 4);
        speak("\u2026");
        setTimeout(function () { rested(); speak("Rude. Truth grows back."); }, 4200);
      } else {
        speak("Nice try. Still here.");
      }
      if (!calm.matches) emet.classList.add("fall");
      setTimeout(function () { emet.classList.remove("fall"); dying = false; }, 4600);
    }, seen ? 0 : 650);
  });

  // ─── VIDEOS, ON CLICK ONLY ────────────────────────────────────────────
  // A .yt with data-release (an ISO time) in the future stays a link to the
  // channel, wearing the premiere time in the visitor's own timezone; when the
  // clock passes it, this arms the player in place. No ID: "up next".
  var fmtWhen = function (ms) {
    try {
      return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric",
        hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(ms));
    } catch (e) { return new Date(ms).toUTCString(); }
  };

  var fmtDay = function (ms) {
    try { return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(ms)); }
    catch (e) { return new Date(ms).toUTCString().slice(5, 11); }
  };

  function link(box, strong, span) {
    var a = document.createElement("a");
    a.className = "yt-soon";
    a.href = CHANNEL + "?sub_confirmation=1";
    a.target = "_blank";
    a.rel = "noopener";
    a.innerHTML = "<strong></strong><span></span>";
    a.firstChild.textContent = strong;
    a.lastChild.textContent = span;
    box.appendChild(a);
  }

  function arm(box) {
    var id = (box.getAttribute("data-yt") || "").trim();
    var title = box.getAttribute("data-title") || "the video";
    var rel = Date.parse(box.getAttribute("data-release") || "");
    var when = box.parentNode.querySelector("time.g-when");
    box.querySelectorAll(".yt-soon, .yt-play").forEach(function (n) { n.remove(); });
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) {
      link(box, "Up next", "Subscribe and YouTube will tell you when it lands");
      return;
    }
    if (rel && rel > Date.now()) {
      link(box, "Premieres " + fmtDay(rel), "Subscribe and YouTube will tell you");
      if (when) when.textContent = "Premieres " + fmtWhen(rel);
      var wait = rel - Date.now() + 1000;     // flips by itself, no reload
      if (wait < 2147483000) setTimeout(function () { arm(box); }, wait);
      return;
    }
    if (when) when.textContent = "Out now";
    var b = document.createElement("button");
    b.type = "button";
    b.className = "yt-play";
    b.setAttribute("aria-label", "Play " + title + " (loads YouTube)");
    b.innerHTML = "<span>Press play</span>";
    b.addEventListener("click", function () {
      var f = document.createElement("iframe");
      f.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0&playsinline=1";
      f.title = title;
      f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      f.allowFullscreen = true;
      f.referrerPolicy = "strict-origin-when-cross-origin";
      box.querySelectorAll(".yt-soon, .yt-play").forEach(function (n) { n.remove(); });
      box.appendChild(f);
      face("smile");
    });
    box.appendChild(b);
  }
  document.querySelectorAll(".yt").forEach(arm);

  // ─── THE LIVE RIG ─────────────────────────────────────────────────────
  function wanted() {
    if (calm.matches) return false;
    var c = navigator.connection;
    if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""))) return false;
    if (navigator.deviceMemory && navigator.deviceMemory < 2) return false;
    return true;
  }

  function size() {
    var canvas = fig.querySelector(".g-live");
    var r = fig.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    aimLens();
  }

  function aimLens() {
    if (!rig) return;
    var s = fig.querySelector(".g-live").width / cam[2];
    rig.frame({ scale: s, offset: [-cam[0] * s, -cam[1] * s] });
  }

  // The phone took the graphics card back (a long spell in the background does
  // it): the still steps in, and a fresh start follows if the card returns.
  var gone = false;
  function watchCard(canvas) {
    canvas.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      gone = true; running = false; rig = null;
      near(false); cam = REST.slice(); pace = [0, 0, 0];
      clearTimeout(landTimer); clearTimeout(dropTimer);
      fig.setAttribute("data-state", "still");
    });
    canvas.addEventListener("webglcontextrestored", function () { gone = false; boot(); });
  }
  watchCard(fig.querySelector(".g-live"));

  var lastT = 0;
  function loop() {
    if (!running) return;
    var t = now(), dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
    for (var left = dt; left > 1e-4; left -= 0.016) moveLens(Math.min(0.016, left));
    moveEyes(t);
    aimLens();
    rig.render(t);
    requestAnimationFrame(loop);
  }
  function wake() {
    var go = rig && !gone && onscreen && !document.hidden && !calm.matches;
    if (go && !running) { running = true; lastT = now(); if (rig) rested(); requestAnimationFrame(loop); }
    if (!go) running = false;
  }

  // Everything she needs arrives at once: the script, her settings and every
  // texture the settings list, in parallel. The rig then asks for each texture
  // in turn and finds it already here. Waiting on them one by one took ~25
  // round trips end to end on a phone.
  // Her files carry this script's own ?v= stamp, so a new push never mixes an
  // old rig with new settings out of a visitor's cache.
  var BASE = "assets/golem/", V = STAMP;
  var keep = [];
  // how awake she looks, 0 to 1: drives the bar, the letters and her color
  var letters = fig.querySelectorAll(".g-wake b");
  function progress(p) {
    fig.style.setProperty("--wake", p.toFixed(3));
    letters.forEach(function (b, i) { b.classList.toggle("on", p >= (i + 1) / 3 - 0.001); });
  }
  function fetchAll(cfg) {
    var files = cfg.files || [], here = 0;
    progress(0.15);
    return Promise.all(files.map(function (f) {
      return new Promise(function (ok) {
        var im = new Image();
        im.onload = im.onerror = function () {
          progress(0.15 + 0.75 * ++here / files.length);
          ok();
        };
        im.src = BASE + f + V;
        keep.push(im);
      });
    }));
  }
  function script(name) {
    return new Promise(function (ok, no) {
      var s = document.createElement("script");
      s.src = BASE + name + V;
      s.onload = ok; s.onerror = no;
      document.head.appendChild(s);
    });
  }

  function boot() {
    if (!wanted()) return;
    progress(0);
    fig.setAttribute("data-state", "loading");
    // a stalled download must not leave her grey for good
    var giveUp = setTimeout(function () {
      if (!rig) fig.setAttribute("data-state", "still");
    }, 15000);
    var cfgP = fetch(BASE + "rig.json" + V).then(function (r) { return r.json(); })
      .then(function (c) { c.ext += V; return c; });      // the rig asks for the same stamped addresses fetchAll did
    Promise.all([script("golem-rig.js").then(function () { return Promise.all([script("sharp.js"), script("hop.js")]); }), cfgP, cfgP.then(fetchAll)]).then(function (got) {
      size();
      return window.GolemRig.create(fig.querySelector(".g-live"), BASE, got[1]);
    }).then(function (r) {
      return r.use("sharp").then(function () { return r.use("eyes"); }).then(function () { return r.use("hop"); }).then(function () { return r; });
    }).then(function (r) {
      // let the bar finish and her color land before the swap
      progress(1);
      return new Promise(function (ok) { setTimeout(function () { ok(r); }, 450); });
    }).then(function (r) {
      clearTimeout(giveUp);
      rig = r;
      t0 = performance.now() / 1000;
      size();
      // she wakes: same half smile as the still, so the swap lands in register,
      // and the halo flares as the still dissolves into her
      rig.emote("smile", -10);
      if (cur >= 0) { fig.removeAttribute("data-pink"); rig.tint(-1, COLOURS[cur].c, 0.001); }   // clicked before she woke
      rig.strike(0.12);
      rig.render(0);
      fig.setAttribute("data-state", "live");
      wake();
      keep = [];
      rested();
      clearTimeout(dropTimer);
      dropTimer = setTimeout(function () { face("neutral"); }, 2600);
      watchHero();
    }).catch(function () {
      // no WebGL2, or a texture refused: the still stays, in full color
      clearTimeout(giveUp);
      fig.setAttribute("data-state", "still");
    });
  }

  // she sleeps while nobody can see her
  function watchHero() {
    if (!("IntersectionObserver" in window)) return;
    new IntersectionObserver(function (es) {
      onscreen = es[es.length - 1].isIntersecting;
      wake();
    }).observe(fig);
  }

  document.addEventListener("visibilitychange", wake);
  window.addEventListener("resize", function () { if (rig) { size(); rig.render(now()); } });
  calm.addEventListener && calm.addEventListener("change", function () {
    if (calm.matches) { running = false; fig.setAttribute("data-state", "still"); }
    else if (rig) { fig.setAttribute("data-state", "live"); wake(); }
    else boot();
  });

  // ─── THE DOCK ─────────────────────────────────────────────────────────
  // It waits until the hero button has left over the top, keeps out of the way
  // while a visitor reads down the page, and comes back on the way up.
  var dock = document.querySelector(".g-dock");
  if (dock && "IntersectionObserver" in window) {
    var showing = new Set();
    var dio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) showing.add(e.target); else showing.delete(e.target); });
      place();
    });
    var subs = document.querySelectorAll(".room .g-btn--sub"), lastY = window.pageYOffset, up = false;
    var place = function () {
      var past = subs[0].getBoundingClientRect().bottom < 0;
      dock.toggleAttribute("data-hide", !past || !up || showing.size > 0);
    };
    dock.setAttribute("data-hide", "");
    subs.forEach(function (b) { dio.observe(b); });
    window.addEventListener("scroll", function () {
      var y = window.pageYOffset;
      if (Math.abs(y - lastY) < 6) return;
      up = y < lastY; lastY = y; place();
    }, { passive: true });
  }

  // golem.js runs deferred, after the still has been asked for at high
  // priority in <head>, so she can start waking straight away.
  boot();
})();
