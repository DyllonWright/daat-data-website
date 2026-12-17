/* /golem — the speech bubble, click-to-load videos, and the live rig.
 *
 * THE RIG IS AN UPGRADE, NOT THE PAGE. The still (poster-*.webp) paints
 * first and stays for anyone who asks for less motion, sets Save-Data, runs
 * low on memory, or lacks WebGL2. Otherwise, once the page has loaded and the
 * browser goes idle, this script fetches the web copy of the rig (~1 MB,
 * scripts/build-golem-assets.py), draws her on the canvas in the same 4:5
 * frame, and crossfades. The loop sleeps while she sits offscreen or the tab
 * hides.
 *
 * WINDOW repeats the build script's window: the patch of master px the hero
 * shows. Change one, change both, rebuild.
 *
 * YOUTUBE. Nothing contacts YouTube until a visitor presses play; the iframe
 * points at youtube-nocookie.com. A .yt with an empty data-yt marks a video
 * not out yet and links to the channel instead ("Up next"). A data-release in
 * the future does the same until that time passes.
 */
(function () {
  "use strict";

  var WINDOW = [296, 70, 1216, 1220];
  var CHANNEL = "https://www.youtube.com/@DaatDataGolem";
  var fig = document.querySelector(".g-fig");
  var say = document.querySelector(".g-say");
  var poke = document.querySelector(".g-poke");
  var emet = document.querySelector(".g-emet");
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  var rig = null, t0 = 0, running = false, onscreen = true;

  function now() { return performance.now() / 1000 - t0; }

  // ─── WHAT SHE SAYS ────────────────────────────────────────────────────
  // Each line names the face she wears for it; gust flicks the bangs so the word shows.
  var LINES = [
    { s: "Yes, I'm real. Please stop checking.", f: "bored" },
    { s: "Keep clicking, they jiggle.", f: "smug", hop: true },
    { s: "I read the script. I have notes.", f: "skeptical" },
    { s: "Ten spheres on the Tree. Count them. Now count the dotted one.", f: "neutral" },
    { s: "You poked me! Nobody pokes me! I love you already!", f: "starstruck" },
    { s: "The word under my bangs? None of your business.", f: "smirk", gust: true },
    { s: "My glasses cracked the night I woke up. I kept them.", f: "neutral" },
    { s: "Another redditor discovers Kabbalah. Adorable.", f: "smug" },
    { s: "Poking a golem. Bold choice for a human made of clay.", f: "skeptical" },
    { s: "Subscribe. Or keep poking. Both count as engagement.", f: "smirk" },
    { s: "Uh. That tickles. Never mind.", f: "starstruck", hop: true }
  ];
  var line = -1;

  // ─── HAIR COLOURS AND POSES ───────────────────────────────────────────
  // A click sweeps her hair into a new colour, roots to tips (the rig's shader,
  // ~1 s), picked at random but never the one she wears or the last two. It
  // holds until the next click, and goes back to blue after IDLE ms alone. Now
  // and then a click hits a still pose instead; the poses wear blue, so her
  // hair resets to blue under the cover. Colours are [hue turn, sat x, value x].
  var SWEEP = 1.1, IDLE = 25000, POSE_FOR = 3400;
  var COLOURS = [
    { n: "pink",   c: [0.26, 0.88, 1.16], s: "Pink. The script never mentioned this." },
    { n: "red",    c: [0.36, 1.05, 1.0],  s: "Red. Don't read into it." },
    { n: "orange", c: [0.45, 1.0, 1.15],  s: "Orange. I contain multitudes." },
    { n: "blonde", c: [0.50, 0.8, 1.3],   s: "Blonde. Better lighting, same opinions." },
    { n: "green",  c: [0.70, 0.95, 1.0],  s: "Green. I'm told that means envy. Noted." },
    { n: "teal",   c: [0.85, 0.95, 1.05], s: "Teal. The Tree has no sphere for this." },
    { n: "purple", c: [0.14, 0.95, 1.0],  s: "Purple. Binah would approve." },
    { n: "silver", c: [0.0, 0.1, 1.3],    s: "Silver. I aged forty years. No charge." },
    { n: "dark",   c: [0.0, 0.35, 0.38],  s: "Dark. A phase. One minute, tops." }
  ];
  var POSES = [
    { f: "waving",      s: "Hi again. Still here." },
    { f: "shrug",       s: "Don't look at me. He wrote it." },
    { f: "pointing-up", s: "Look up. Ten spheres. Eleven, if you ask him." },
    { f: "arms-crossed", s: "I'm not impressed. Continue." }
  ];
  var cur = -1, recent = [], hairBusy = false, hairTimer = 0, clicks = 0, posing = false, poseTimer = 0;
  var pinkStill = document.querySelector(".g-still-pink");
  var poseImg = document.querySelector(".g-pose");

  function loadPinkStill() {                // fetched on first need, never for the live rig
    if (!pinkStill || pinkStill.getAttribute("src")) return;
    pinkStill.srcset = pinkStill.getAttribute("data-srcset");
    pinkStill.src = pinkStill.getAttribute("data-src");
  }
  // to a colour index, or -1 for her own blue
  function setHair(i) {
    cur = i;
    hairBusy = true;
    var dur = calm.matches ? 0.001 : SWEEP;
    if (rig) rig.tint(now(), i < 0 ? [0, 1, 1] : COLOURS[i].c, dur);
    else if (i >= 0) { fig.setAttribute("data-pink", ""); loadPinkStill(); }   // no live rig: the pink still stands in
    if (i < 0) fig.removeAttribute("data-pink");
    setTimeout(function () { hairBusy = false; }, rig ? dur * 1000 + 80 : 0);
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
    if (dying || posing) { hairTimer = setTimeout(washBack, 2000); return; }
    setHair(-1);
    speak("Blue again. Nobody saw anything.");
    face("neutral");
  }
  function pose() {
    var p = POSES[Math.floor(Math.random() * POSES.length)];
    posing = true;
    if (cur >= 0) { clearTimeout(hairTimer); cur = -1; fig.removeAttribute("data-pink"); if (rig) rig.tint(now(), [0, 1, 1], 0.001); }   // the poses wear blue: she resets under the cover
    poseImg.src = "assets/golem/pose-" + p.f + ".webp";
    fig.setAttribute("data-pose", "");
    speak(p.s);
    clearTimeout(poseTimer);
    poseTimer = setTimeout(function () { fig.removeAttribute("data-pose"); posing = false; }, POSE_FOR);
  }
  // warm the pose pictures on the first click, so a hit never waits on the network
  var warmed = false;
  function warm() {
    if (warmed) return; warmed = true;
    POSES.forEach(function (p) { new Image().src = "assets/golem/pose-" + p.f + ".webp"; });
  }

  function speak(text) {
    say.firstElementChild.textContent = text;
    if (calm.matches) return;
    say.classList.remove("pop");
    void say.offsetWidth;                 // restart the pop
    say.classList.add("pop");
  }

  // A face asked for before she wakes waits for her, so a line and its face
  // never part company.
  var pendingFace = "", settle = 0;
  function face(name) {
    clearTimeout(settle);                 // a face asked for outranks the wake-up settle
    if (rig) rig.emote(name, now()); else pendingFace = name;
  }

  poke.addEventListener("click", function () {
    if (dying || posing) return;          // busy being dead, or mid-pose
    warm();
    clicks++;
    var l;
    if (!hairBusy && clicks > 1 && Math.random() < 0.25) { pose(); return; }
    if (!hairBusy && clicks % 3 !== 0) {
      var i = pickColour();
      setHair(i);
      l = { s: COLOURS[i].s, f: i === 8 ? "smug" : "smirk" };
    } else {
      line = (line + 1) % LINES.length;
      l = LINES[line];
      if (cur >= 0) { clearTimeout(hairTimer); hairTimer = setTimeout(washBack, IDLE); }
    }
    speak(l.s);
    face(l.f);
    if (!rig) return;
    if (l.gust) rig.gust(now() + 0.2, 14);
    if (l.hop) rig.bounce(now());
  });

  // ─── THE מת GAG ───────────────────────────────────────────────────────
  // Rub out the alef: אמת (truth) becomes מת (dead). With the rig live she
  // goes dead-eyed for four seconds; the title's own alef falls either way.
  var dying = false;
  document.querySelector(".g-die").addEventListener("click", function () {
    if (dying) return;
    dying = true;
    var rect = fig.getBoundingClientRect();
    var seen = rect.bottom > 80 && rect.top < window.innerHeight - 80;
    if (!seen) fig.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "center" });
    setTimeout(function () {
      if (rig) {
        rig.die(now(), 4);
        speak("…");
        setTimeout(function () { speak("Rude. I'm back. Truth regenerates."); }, 4200);
      } else {
        speak("Nice try. I don't die that easily.");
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
      face("starstruck");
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
    var s = canvas.width / (WINDOW[2] - WINDOW[0]);
    if (rig) rig.frame({ scale: s, offset: [-WINDOW[0] * s, -WINDOW[1] * s] });
  }

  function loop() {
    if (!running) return;
    rig.render(now());
    requestAnimationFrame(loop);
  }
  function wake() {
    var go = rig && onscreen && !document.hidden && !calm.matches;
    if (go && !running) { running = true; requestAnimationFrame(loop); }
    if (!go) running = false;
  }

  // Everything she needs arrives at once: the script, her settings and every
  // texture the settings list, in parallel. The rig then asks for each texture
  // in turn and finds it already here. Waiting on them one by one took ~25
  // round trips end to end on a phone.
  var BASE = "assets/golem/";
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
        im.src = BASE + f;
        keep.push(im);
      });
    }));
  }
  function script() {
    return new Promise(function (ok, no) {
      var s = document.createElement("script");
      s.src = BASE + "golem-rig.js";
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
    var cfgP = fetch(BASE + "rig.json").then(function (r) { return r.json(); });
    Promise.all([script(), cfgP, cfgP.then(fetchAll)]).then(function (got) {
      size();
      return window.GolemRig.create(fig.querySelector(".g-live"), BASE, got[1]);
    }).then(function (r) {
      // let the bar finish and her color land before the swap
      progress(1);
      return new Promise(function (ok) { setTimeout(function () { ok(r); }, 450); });
    }).then(function (r) {
      clearTimeout(giveUp);
      rig = r;
      t0 = performance.now() / 1000;
      size();
      // she wakes: same smirk as the still, so the swap lands in register,
      // and the halo flares as the still dissolves into her
      rig.emote("smirk", -10);
      if (cur >= 0) { fig.removeAttribute("data-pink"); rig.tint(-1, COLOURS[cur].c, 0.001); }   // clicked before she woke
      rig.strike(0.12);
      rig.render(0);
      fig.setAttribute("data-state", "live");
      wake();
      keep = [];
      var first = pendingFace;
      pendingFace = "";
      if (first) setTimeout(function () { face(first); }, 450);
      else settle = setTimeout(function () { face("neutral"); }, 2600);
      watchSections();
    }).catch(function () {
      // no WebGL2, or a texture refused: the still stays, in full color
      clearTimeout(giveUp);
      fig.setAttribute("data-state", "still");
    });
  }

  // a face per section, once she has been scrolled past it
  function watchSections() {
    if (!("IntersectionObserver" in window)) return;
    var last = "";
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var f = e.target.getAttribute("data-face");
        if (f && f !== last) { last = f; face(f); }
      });
    }, { rootMargin: "-45% 0px -45% 0px" });
    document.querySelectorAll("[data-face]").forEach(function (el) { io.observe(el); });
    var hero = document.querySelector(".g-hero");
    new IntersectionObserver(function (es) {
      onscreen = es[0].isIntersecting;
      wake();
    }).observe(fig);
    new IntersectionObserver(function (es) {
      if (es[0].isIntersecting && last && last !== "neutral") { last = "neutral"; face("neutral"); }
    }, { threshold: 0.6 }).observe(hero);
  }

  var hoverTimer = 0;
  fig.addEventListener("pointerenter", function (e) {
    if (e.pointerType !== "mouse") return;
    clearTimeout(hoverTimer);
    face("skeptical");
  });
  fig.addEventListener("pointerleave", function (e) {
    if (e.pointerType !== "mouse") return;
    hoverTimer = setTimeout(function () { face("neutral"); }, 1800);
  });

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
