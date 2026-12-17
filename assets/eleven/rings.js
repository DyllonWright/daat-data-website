/* THE ELEVEN RINGS: the instrument beside the ledger on /eleven-days.
 * ----------------------------------------------------------------------------
 * Eleven rings, one inside the next with even gaps, about a marble globe. One
 * per calendar, outermost first in the ledger's own order, the front face in
 * that calendar's enamel and the back in plain brass. They hang as three flat
 * nests of four, four and three, so the eye counts them at a glance. Choose
 * one and it lights while the other ten fall back to dim bronze.
 *
 * Hand-written WebGL1, no library. Every pixel of metal casts two rays: one
 * toward the lamp, so rings shadow each other, and one off its own surface,
 * so rings show in each other. Eleven flat rings cost little to test.
 *
 * WHAT IT CLAIMS. Each ring carries one pearl, which goes round once in that
 * system's year, season, month or round. The ledger carries the reading; this
 * carries the feeling.
 *
 * WHAT IT COSTS. It draws only while on screen: full rate while something
 * moves, about thirty frames a second while it drifts. Reduced motion draws
 * one still per change. Without WebGL a picture stands in.
 *
 * window.ElevenRings(host, {keys, accents, onHover, onPick}) returns
 * {day(rataDie), hot(key)} for page.js to drive.
 */
(function () {
  "use strict";

  var N = 11, GAP = 0.0275, HALF = 0.011, GLOBE = 0.25;
  /* rings narrow toward the middle while the gaps between them hold even */
  function wide(i) { return 0.046 - 0.0024 * i; }
  function rim(i) { return 1 - i * (0.046 + GAP) + 0.0012 * i * (i - 1); }
  /* days in one turn of each system, in the order of KEYS: a year, a season, a
     month or a round, whichever that system makes most of */
  var TURN = [365.2425, 365.2425, 73, 28, 365.2425, 365.2425, 30, 354.367, 29.530588, 260, 354.367];

  var VERT = [
    "attribute vec3 aPos, aNor; attribute float aId;",
    "uniform mat3 uRot[11]; uniform vec3 uEye; uniform float uZoom, uSpin[11];",
    "varying vec3 vPos, vNor, vObj; varying float vId;",
    "void main(){",
    "  vObj = aPos; vId = aId;",
    "  if (aId > 10.5) { vPos = uRot[10] * aPos; vNor = uRot[10] * aNor; }",
    "  else { mat3 m = uRot[int(aId + .5)]; vPos = m * aPos; vNor = m * aNor;",
    /* a ring turns in its own plane: the shape stays put and the engraving goes round */
    "    float c = cos(uSpin[int(aId + .5)]), s = sin(uSpin[int(aId + .5)]);",
    "    vObj.xy = vec2(c * aPos.x + s * aPos.y, c * aPos.y - s * aPos.x); }",
    "  float z = uEye.z - vPos.z;",
    "  gl_Position = vec4(vPos.xy * uZoom, (z - 3.) / 4. * 2. * z - z, z);",
    "}"
  ].join("\n");

  var FRAG = [
    "#extension GL_OES_standard_derivatives : enable",
    "precision highp float;",
    "uniform vec3 uAxis[11], uTint[11], uEye, uKey; uniform float uHot[11];",
    "varying vec3 vPos, vNor, vObj; varying float vId;",
    "const float GLOBE = " + GLOBE.toFixed(3) + ";",
    "float wide(float i){ return .046 - .0024 * i; }",
    "float rim(float i){ return 1. - i * (.046 + " + GAP + ") + .0012 * i * (i - 1.); }",
    "float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }",
    "float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);",
    "  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),",
    "    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }",
    "float fbm(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }",
    /* the room: one warm lamp high on the right, a cold sliver behind on the
       left, the planet's gold from below. Everything else stays dark. */
    "float box(float c, float edge, float soft){ return smoothstep(edge - soft, edge + soft, c); }",
    "vec3 room(vec3 d, float ro){",
    "  vec3 c = mix(vec3(.014,.010,.008), vec3(.030,.036,.052), smoothstep(-.6, .9, d.y));",
    "  float k = 1. / (1. + ro * 5.);",
    "  c += vec3(1., .80, .54) * 7.5 * k * box(dot(d, uKey), .90, .03 + ro * .5);",
    "  c += vec3(1., .86, .66) * 1.5 * k * box(dot(d, normalize(vec3(-.25, .95, .12))), .80, .06 + ro * .5);",
    "  c += vec3(.46, .60, 1.) * 1.0 * k * box(dot(d, normalize(vec3(-.86, -.10, -.34))), .80, .05 + ro * .4);",
    "  c += vec3(1., .62, .26) * .55 * box(dot(d, normalize(vec3(.62, -.70, .15))), .55, .35);",
    "  return c; }",
    /* does anything stand between here and the lamp? the farther it stands, the softer its edge */
    "float shade(vec3 o, vec3 d, float me){ float s = 1.;",
    "  for (int i = 0; i < 11; i++) { float fi = float(i); if (abs(fi - me) < .5) continue;",
    "    float dn = dot(d, uAxis[i]); if (abs(dn) < .02) continue;",
    "    float t = -dot(o, uAxis[i]) / dn; if (t < .012) continue;",
    "    float r = length(o + d * t), hi = rim(fi), WIDE = wide(fi), lo = hi - WIDE, w = .004 + t * .05;",
    "    s *= 1. - .93 * smoothstep(lo - w, lo + w, r) * (1. - smoothstep(hi - w, hi + w, r)) * min(1., WIDE / (w * 1.3)); }",
    "  if (me < 10.5) { float b = -dot(o, d); if (b > 0.) { float r = length(o + d * b); s *= mix(1., smoothstep(GLOBE - .03, GLOBE + .07, r), .95); } }",
    "  return s; }",
    "vec4 mirror(vec3 o, vec3 d, float me){ float best = 9.; vec4 c = vec4(0.);",
    "  for (int i = 0; i < 11; i++) { float fi = float(i); if (abs(fi - me) < .5) continue;",
    "    float dn = dot(d, uAxis[i]); if (abs(dn) < .01) continue;",
    "    float t = -dot(o, uAxis[i]) / dn; if (t < .008 || t > best) continue;",
    "    float r = length(o + d * t), hi = rim(fi), WIDE = wide(fi); if (r > hi || r < hi - WIDE) continue;",
    "    float u = (hi - r) / WIDE, inlay = smoothstep(.12, .30, u) * (1. - smoothstep(.80, .95, u)) * step(dn, 0.); best = t;",
    "    float l = .05 + .55 * abs(dot(uAxis[i], uKey)); c = vec4(mix(vec3(.80,.50,.19), uTint[i], inlay * .45) * l, smoothstep(.0, .12, abs(dn))); }",
    "  return c; }",
    "vec3 film(vec3 c){ c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }",
    "void main(){",
    "  vec3 n = normalize(vNor), v = normalize(uEye - vPos), col; float me = floor(vId + .5);",
    "  if (me > 10.5) {",
    /* the globe: warm marble, veined, a few veins filled with gold */
    "    vec3 p = vObj * 9.; float w = fbm(p); float q = abs(fbm(p * 1.15 + w * 2.6) - .5);",
    "    float vein = 1. - smoothstep(.0, .055, q), fine = 1. - smoothstep(0., .02, abs(fbm(p * 2.7 + w) - .48));",
    "    vec3 stone = mix(vec3(.66,.58,.48), vec3(.92,.87,.79), smoothstep(.3, .65, w)); stone = mix(stone, vec3(.27,.17,.10), vein * .62 + fine * .22);",
    "    float gold = (1. - smoothstep(.0, .016, q)) * smoothstep(.46, .54, noise(p * .45 + 3.));",
    "    vec3 bn = normalize(n + (vec3(noise(p * 6.), noise(p * 6. + 5.), noise(p * 6. + 9.)) - .5) * .10);",
    "    float s = shade(vPos, uKey, 11.), l = max(0., dot(bn, uKey) * .86 + .10); vec3 r = reflect(-v, bn);",
    "    col = stone * (vec3(1., .80, .56) * 1.45 * l * s + vec3(.05, .07, .12) * (.5 + .5 * n.y) + vec3(.10,.05,.02) * max(0., -n.y));",
    "    vec4 m = mirror(vPos, r, 11.); float fr = .04 + .5 * pow(1. - max(0., dot(bn, v)), 5.);",
    "    col += mix(room(r, .18) * mix(.5, 1., s), m.rgb, m.a) * mix(vec3(fr), vec3(1., .70, .30), gold);",
    "  } else {",
    "    float hi = rim(me), WIDE = wide(me), r = length(vObj.xy), u = (hi - r) / WIDE, a = atan(vObj.y, vObj.x);",
    "    vec3 tint = uTint[0]; float hot = uHot[0], top = uHot[0];",
    "    for (int i = 1; i < 11; i++) { top = max(top, uHot[i]); if (abs(float(i) - me) < .5) { tint = uTint[i]; hot = uHot[i]; } }",
    /* with one ring chosen, the rest fall back */
    "    float back = clamp(top - hot, 0., 1.); tint = mix(tint, vec3(.20, .115, .05), back * .86);",
    "    float face = smoothstep(.75, .95, (normalize(vNor).x * uAxisDot(me).x + normalize(vNor).y * uAxisDot(me).y + normalize(vNor).z * uAxisDot(me).z));",
    "    vec3 q = vObj + me * 3.7; float big = fbm(q * 6.), fin = fbm(q * 46.);",
    "    float rub = smoothstep(.40, .62, big);",
    "    vec3 metal = mix(vec3(.42,.205,.06), vec3(1.,.70,.31), rub); float ro = .16 + .30 * (1. - rub) + .16 * (fin - .4);",
    /* the maker's hand: the surface never runs quite flat */
    "    vec3 dent = vec3(noise(q * 17.), noise(q * 17. + 4.), noise(q * 17. + 8.)) - .5, hair = vec3(fbm(q * 70.), fbm(q * 70. + 3.), fbm(q * 70. + 6.)) - .48;",
    "    n = normalize(n + dent * .055 + hair * .085);",
    /* cut lines: a degree scale on the outer lip, a fillet each side of the inlay */
    "    float px = fwidth(r) + .0004, cnt = floor(hi * 180. + .5), turn = a / 6.2831853;",
    "    float f1 = abs(fract(turn * cnt) - .5), f5 = abs(fract(turn * cnt / 5. ) - .5);",
    "    float aw = (fwidth(vObj.x) + fwidth(vObj.y)) * .5 / r / 6.2831853;",
    "    float t1 = smoothstep(0., 1., (f1 - .5 + .13) / (aw * cnt + .02)) * step(.03, u) * step(u, .14);",
    "    float t5 = smoothstep(0., 1., (f5 - .5 + .045) / (aw * cnt / 5. + .01)) * step(.03, u) * step(u, .17);",
    "    float calm = clamp(1.6 - aw * cnt * 2.2, 0., 1.);",
    "    float cut = max(max(t1, t5) * calm, 1. - smoothstep(0., px / WIDE + .012, min(abs(u - .19), abs(u - .91)) - .006)) * face;",
    "    float inlay = smoothstep(.22 - px / WIDE, .22 + px / WIDE, u) * (1. - smoothstep(.88 - px / WIDE, .88 + px / WIDE, u)) * face;",
    "    vec3 refl = reflect(-v, n); float lit = shade(vPos, uKey, me); vec4 m = mirror(vPos, refl, me);",
    "    float seen = mix(.16, 1., lit);",
    "    vec3 spec = mix(room(refl, ro) * seen, m.rgb, m.a * (1. - ro));",
    "    float fr = pow(1. - max(0., dot(n, v)), 5.);",
    "    float kd = max(0., dot(n, uKey));",
    "    col = metal * (1. + fr * .6) * (spec + vec3(1., .80, .54) * pow(kd, 1.5) * lit * .50 + vec3(.020, .024, .034));",
    "    col *= (1. - cut * .88) * (1. - back * .38);",
    /* glass over an engine-turned ground */
    "    float wave = sin(a * cnt * 1.0 + sin(u * 22.) * 1.6) * calm; vec3 en = normalize(normalize(vNor) + dent * .03 + .16 * wave * normalize(vec3(-vNor.y, vNor.x, .2)));",
    "    vec3 er = reflect(-v, en), cr = reflect(-v, normalize(vNor + dent * .02)); vec4 cm = mirror(vPos, cr, me);",
    "    float deep = .30 + .70 * smoothstep(.30, .62, fbm(q * 9. + 2.));",
    "    vec3 pool = tint * mix(tint, vec3(1.), .42);",
    "    vec3 glass = pool * deep * (room(er, .34) * .26 * seen + vec3(1., .86, .68) * pow(max(0., dot(en, uKey)), 1.4) * lit * .95 + .30);",
    "    glass += mix(room(cr, .05) * seen, cm.rgb, cm.a) * (.016 + .5 * pow(1. - abs(dot(normalize(vNor), v)), 5.));",
    "    glass *= 1. - back * .38; glass += tint * hot * (.75 + .25 * wave);",
    /* one pearl set in each ring: where it stands, that system stands in its round */
    "    float pd = length(vec2(a * r, (u - .55) * WIDE)) / (WIDE * .30), pe = fwidth(r) / (WIDE * .30) + .04;",
    "    float pearl = (1. - smoothstep(1. - pe, 1. + pe, pd)) * face, ph = sqrt(max(0., 1. - pd * pd));",
    "    glass *= mix(1., smoothstep(.9, 1.7, pd), .8);",
    "    glass = mix(glass, vec3(1., .93, .82) * (.10 + 1.15 * lit * (.35 + .65 * ph)) + vec3(1., .9, .7) * pow(ph, 24.) * lit, pearl);",
    "    col = mix(col, glass, inlay); col += tint * hot * .10 * (1. - inlay);",
    "  }",
    /* air: what hangs farther off loses contrast and cools */
    "  float far = smoothstep(.35, -1., vPos.z); col = mix(col * mix(1., .50, far), vec3(.010, .014, .026), far * .25);",
    "  gl_FragColor = vec4(film(col * 1.12), 1.);",
    "}"
  ].join("\n").replace(/uAxisDot\(me\)/g, "ax")
   /* GLSL ES 1.00 indexes arrays in a fragment shader by loop counter alone */
   .replace("vec3 tint = uTint[0]; float hot = uHot[0], top = uHot[0];", "vec3 tint = uTint[0], ax = uAxis[0]; float hot = uHot[0], top = uHot[0];")
   .replace("{ tint = uTint[i]; hot = uHot[i]; }", "{ tint = uTint[i]; hot = uHot[i]; ax = uAxis[i]; }");

  /* column-major 3x3 helpers */
  function mul(a, b) {
    var o = new Array(9);
    for (var c = 0; c < 3; c++) for (var r = 0; r < 3; r++)
      o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
    return o;
  }
  function rx(t) { var c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, s, 0, -s, c]; }
  function ry(t) { var c = Math.cos(t), s = Math.sin(t); return [c, 0, -s, 0, 1, 0, s, 0, c]; }
  function rz(t) { var c = Math.cos(t), s = Math.sin(t); return [c, s, 0, -s, c, 0, 0, 0, 1]; }

  function linear(hex) {
    return [1, 3, 5].map(function (i) { return Math.pow(parseInt(hex.substr(i, 2), 16) / 255, 2.2); });
  }

  function solid() {
    var v = [], ix = [];
    function push(x, y, z, nx, ny, nz, id) { v.push(x, y, z, nx, ny, nz, id); }
    var SEG = 176, b = 0.003, prof;
    for (var i = 0; i < N; i++) {
      var hi = rim(i), lo = hi - wide(i), base = v.length / 7;
      prof = [];
      [[hi - b, -HALF + b, -90], [hi - b, HALF - b, 0], [lo + b, HALF - b, 90], [lo + b, -HALF + b, 180]].forEach(function (q) {
        for (var k = 0; k < 4; k++) {
          var t = (q[2] + k * 30) * Math.PI / 180;
          prof.push([q[0] + b * Math.cos(t), q[1] + b * Math.sin(t), Math.cos(t), Math.sin(t)]);
        }
      });
      var P = prof.length;
      for (var s = 0; s <= SEG; s++) {
        var a = s / SEG * 2 * Math.PI, c = Math.cos(a), d = Math.sin(a);
        prof.forEach(function (q) { push(q[0] * c, q[0] * d, q[1], q[2] * c, q[2] * d, q[3], i); });
      }
      for (s = 0; s < SEG; s++) for (var p = 0; p < P; p++) {
        var A = base + s * P + p, B = base + s * P + (p + 1) % P;
        ix.push(A, A + P, B, B, A + P, B + P);
      }
      /* the pins this ring hangs from, out in the gap to its neighbour */
      if (i) for (var e = -1; e < 2; e += 2) bead(e * (hi + GAP / 2), i < 8, 0.0085, i);
    }
    function bead(at, onX, r, id) {
      var b0 = v.length / 7, U = 14, V = 8;
      for (var y = 0; y <= V; y++) for (var x = 0; x <= U; x++) {
        var th = y / V * Math.PI, ph = x / U * 2 * Math.PI;
        var nx = Math.sin(th) * Math.cos(ph), ny = Math.sin(th) * Math.sin(ph), nz = Math.cos(th);
        push(nx * r + (onX ? at : 0), ny * r + (onX ? 0 : at), nz * r, nx, ny, nz, id);
      }
      weave(b0, U, V);
    }
    function weave(b0, U, V) {
      for (var y = 0; y < V; y++) for (var x = 0; x < U; x++) {
        var A = b0 + y * (U + 1) + x; ix.push(A, A + U + 1, A + 1, A + 1, A + U + 1, A + U + 2);
      }
    }
    var g0 = v.length / 7, GU = 72, GV = 44;
    for (var y = 0; y <= GV; y++) for (var x = 0; x <= GU; x++) {
      var th = y / GV * Math.PI, ph = x / GU * 2 * Math.PI;
      var nx = Math.sin(th) * Math.cos(ph), ny = Math.sin(th) * Math.sin(ph), nz = Math.cos(th);
      push(nx * GLOBE, ny * GLOBE, nz * GLOBE, nx, ny, nz, 11);
    }
    weave(g0, GU, GV);
    return { v: new Float32Array(v), i: new Uint16Array(ix) };
  }

  window.ElevenRings = function (host, opt) {
    var keys = opt.keys, calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    var cv = document.createElement("canvas");
    cv.className = "eleven-rings";
    cv.setAttribute("aria-hidden", "true");
    var gl = null;

    function still() {
      if (cv.parentNode) cv.remove();
      if (host.querySelector("img")) return;
      var im = new Image(900, 900);
      im.className = "eleven-rings";
      im.alt = "";
      im.src = "assets/props/eleven-days-rings.webp";
      host.appendChild(im);
    }

    /* Waking costs a shader compile, and asking how it went makes a cold
       browser stop and wait for the answer: two frozen seconds on Windows. So
       the request goes out as the section nears the screen, one cheap question
       a frame follows it, and the program gets touched only once it stands. */
    var prog, loc = {}, count, mesh, ready = false, asked = false;
    function wake() {
      if (asked) return;
      asked = true; ready = false;
      try { gl = cv.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true }); } catch (e) { gl = null; }
      if (!gl) { give(); return; }
      if (gl.isContextLost() || !gl.getExtension("OES_standard_derivatives")) { give(); return; }
      host.style.backgroundImage = "url(assets/props/eleven-days-rings.webp)";   /* a still holds the place meanwhile */
      var par = gl.getExtension("KHR_parallel_shader_compile"), t0 = performance.now();
      prog = gl.createProgram();
      [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (s) {
        var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(prog, sh);
      });
      gl.linkProgram(prog);
      (function wait() {
        if (gl.isContextLost()) { asked = false; return; }
        var done = par ? gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR) : performance.now() - t0 > 1500;
        if (!done) { requestAnimationFrame(wait); return; }
        if (!dress()) { give(); return; }
        /* the driver does its last work on the first draw, so that gets a frame of its own */
        requestAnimationFrame(function () { ready = true; size(); on = seen; kick(); cv.classList.add("is-up"); setTimeout(function () { host.style.backgroundImage = ""; }, 500); });
      })();
    }
    function give() { gl = null; host.style.backgroundImage = ""; still(); }
    function dress() {
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        if (window.console && !gl.isContextLost()) {
          gl.getAttachedShaders(prog).forEach(function (s) { console.warn("rings:", gl.getShaderInfoLog(s)); });
        }
        return false;
      }
      gl.useProgram(prog);
      mesh = mesh || solid(); count = mesh.i.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, mesh.v, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.i, gl.STATIC_DRAW);
      [["aPos", 3, 0], ["aNor", 3, 12], ["aId", 1, 24]].forEach(function (a) {
        var l = gl.getAttribLocation(prog, a[0]);
        gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, a[1], gl.FLOAT, false, 28, a[2]);
      });
      ["uRot", "uAxis", "uTint", "uHot", "uEye", "uKey", "uZoom", "uSpin"].forEach(function (u) {
        loc[u] = gl.getUniformLocation(prog, u) || gl.getUniformLocation(prog, u + "[0]");
      });
      gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
      var tint = [];
      keys.forEach(function (k) { tint.push.apply(tint, linear(opt.accents[k])); });
      gl.uniform3fv(loc.uTint, new Float32Array(tint));
      return true;
    }
    host.appendChild(cv);
    cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); on = ready = false; });
    cv.addEventListener("webglcontextrestored", function () { asked = false; wake(); });

    /* ── the mechanism ── */
    var EYE = 5.2, ZOOM = 4.85;
    /* three nests share three tilts: the fifth ring turns its nest one way and
       the ninth turns the last nest back */
    var REST_LEAN = { 4: 0.44, 8: -0.54 };
    var lean = [], want = [], vel = [], glow = [], goal = [];
    /* turns made so far, and the turn each ring heads for */
    var spin = [], due = [], shown = null;
    for (var i = 0; i < N; i++) { spin.push(0); due.push(0); lean.push(REST_LEAN[i] || 0); want.push(REST_LEAN[i] || 0); vel.push(0); glow.push(0); goal.push(0); }
    /* it stands with its weight on one hip: the whole cage leans one way and
       the rings inside turn back against it */
    var REST = [-0.27, 0.37], yaw = REST[1], pitch = REST[0], vy = 0, vp = 0, drag = null, rest = 0;
    var key = [0.52, 0.62, 0.59], aim = key.slice();
    var mats = [], axes = [], seen = false, on = false, raf = 0, last = 0, clock = 0, moving = 1;

    function pose() {
      var drift = calm.matches ? 0 : 1;
      var m = mul(rz(-0.20), mul(rx(pitch + 0.035 * drift * Math.sin(clock * 0.21)), ry(yaw + 0.09 * drift * Math.sin(clock * 0.13))));
      mats = []; axes = [];
      for (var i = 0; i < N; i++) {
        if (i) m = mul(m, i < 8 ? rx(lean[i]) : ry(lean[i]));
        mats.push(m); axes.push([m[6], m[7], m[8]]);
      }
    }

    function size() {
      if (!ready) return;
      var r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.max(2, Math.round(Math.min(r.width * d, 1400)));
      if (cv.width !== w) { cv.width = cv.height = w; if (gl) gl.viewport(0, 0, w, w); moving = 1; }
    }

    function draw() {
      pose();
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(loc.uRot, false, new Float32Array([].concat.apply([], mats)));
      gl.uniform3fv(loc.uAxis, new Float32Array([].concat.apply([], axes)));
      gl.uniform1fv(loc.uHot, new Float32Array(glow));
      gl.uniform1fv(loc.uSpin, new Float32Array(spin.map(function (t) { return (t - Math.floor(t)) * 2 * Math.PI; })));
      gl.uniform3f(loc.uEye, 0, 0, EYE); gl.uniform1f(loc.uZoom, ZOOM);
      var l = Math.hypot(key[0], key[1], key[2]);
      gl.uniform3f(loc.uKey, key[0] / l, key[1] / l, key[2] / l);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    }

    /* springs: a heavy outer ring answers slowly, a light inner one quickly */
    function step(dt) {
      var busy = 0, i;
      for (i = 0; i < N; i++) {
        var k = 9 + i * 3.2, f = 2 * Math.sqrt(k) * 0.34;
        vel[i] += ((want[i] - lean[i]) * k - vel[i] * f) * dt;
        lean[i] += vel[i] * dt;
        glow[i] += (goal[i] - glow[i]) * Math.min(1, dt * 7);
        var go = (due[i] - spin[i]) * Math.min(1, dt * 9);
        spin[i] += go;
        busy += Math.abs(vel[i]) + Math.abs(goal[i] - glow[i]) + Math.abs(due[i] - spin[i]) * 8;
      }
      if (!drag) {
        yaw += vy * dt; pitch += vp * dt;
        vy *= Math.exp(-dt * 1.5); vp *= Math.exp(-dt * 1.5);
        rest += dt;
        if (rest > 2.5) {                       /* left alone, it settles back */
          var pull = Math.min(1, dt * 0.5), turn = Math.round((yaw - REST[1]) / (2 * Math.PI)) * 2 * Math.PI;
          yaw += (REST[1] + turn - yaw) * pull; pitch += (REST[0] - pitch) * pull;
        }
      }
      for (i = 0; i < 3; i++) { var g = (aim[i] - key[i]) * Math.min(1, dt * 3); key[i] += g; busy += Math.abs(g) * 20; }
      pitch = Math.max(-1.35, Math.min(1.35, pitch));
      return busy + Math.abs(vy) + Math.abs(vp) + (drag ? 1 : 0);
    }

    function frame(now) {
      raf = 0;
      if (!on || !ready || !gl) return;
      var dt = Math.min(0.04, (now - last) / 1000 || 0.016);
      if (moving < 0.02 && now - last < 30) { raf = requestAnimationFrame(frame); return; }
      last = now; clock += dt; moving = step(dt);
      draw();
      raf = requestAnimationFrame(frame);
    }
    function kick() {
      if (!on || !ready || !gl) return;
      if (calm.matches) {
        for (var i = 0; i < N; i++) { lean[i] = want[i]; spin[i] = due[i]; glow[i] = goal[i]; vel[i] = 0; }
        key = aim.slice(); draw(); return;
      }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }

    new IntersectionObserver(function (es) {
      seen = on = es[es.length - 1].isIntersecting;
      if (on) { size(); kick(); }
    }, { rootMargin: "60px" }).observe(cv);
    /* a screen and a half ahead gives the driver time to finish unseen */
    var near = new IntersectionObserver(function (es) {
      if (es[es.length - 1].isIntersecting) { near.disconnect(); wake(); }
    }, { rootMargin: "150% 0px" });
    near.observe(cv);
    if ("ResizeObserver" in window) new ResizeObserver(function () { size(); kick(); }).observe(cv);

    /* ── the hand ── */
    function at(e) {
      var r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2];
    }
    function pick(p) {
      var d = [p[0] / ZOOM, p[1] / ZOOM, -1], best = 1e9, hit = -1;
      for (var i = 0; i < N; i++) {
        var a = axes[i]; if (!a) return -1;
        var dn = d[0] * a[0] + d[1] * a[1] + d[2] * a[2]; if (Math.abs(dn) < 0.02) continue;
        var t = -EYE * a[2] / dn, r = Math.hypot(d[0] * t, d[1] * t, EYE + d[2] * t), hi = rim(i), mid = Math.abs(r - hi + wide(i) / 2);
        var off = Math.max(0, Math.abs(r - rim(i) + wide(i) / 2) - wide(i) / 2);   /* a near miss takes the nearest ring */
        if (off < GAP * 0.6 && t + off * 40 < best) { best = t + off * 40; hit = i; }
      }
      return hit;
    }
    var over = -1;
    function hover(i) {
      if (i === over) return;
      over = i; cv.style.cursor = i < 0 ? "grab" : "pointer";
      opt.onHover(i < 0 ? null : keys[i]);
    }
    cv.addEventListener("pointermove", function (e) {
      var p = at(e);
      aim = [0.52 + p[0] * 0.38, 0.62 + p[1] * 0.30, 0.59];
      if (drag) {
        var dt = Math.max(8, e.timeStamp - drag.t) / 1000, dx = (p[0] - drag.p[0]) * 1.7, dy = (p[1] - drag.p[1]) * -1.7;
        if (e.pointerType === "touch") dy = 0;    /* a finger moving up or down scrolls the page */
        yaw += dx; pitch += dy; drag.far += Math.abs(dx) + Math.abs(dy);
        vy = vy * 0.6 + dx / dt * 0.4; vp = vp * 0.6 + dy / dt * 0.4;
        drag.p = p; drag.t = e.timeStamp;
        if (drag.far > 0.05) { cv.style.cursor = "grabbing"; hover(-1); }
      } else if (e.pointerType !== "touch") hover(pick(p));
      kick();
    });
    cv.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      drag = { p: at(e), t: e.timeStamp, far: 0 }; vy = vp = 0; rest = 0;
      try { cv.setPointerCapture(e.pointerId); } catch (x) { /* a synthetic pointer has nothing to capture */ }
      kick();
    });
    function drop(e) {
      if (!drag) return;
      var tap = drag.far < 0.05; drag = null; rest = 0;
      cv.style.cursor = "grab";
      if (tap && e.type === "pointerup") {
        vy = vp = 0;
        var i = pick(at(e));
        if (i >= 0) opt.onPick(keys[i]);
      } else if (e.timeStamp - last > 120) { vy = vp = 0; }
      if (calm.matches) vy = vp = 0;
    }
    cv.addEventListener("pointerup", drop);
    cv.addEventListener("pointercancel", drop);
    cv.addEventListener("pointerleave", function () { if (!drag) { hover(-1); aim = [0.52, 0.62, 0.59]; kick(); } });

    return {
      day: function (rd) {
        for (var i = 0; i < N; i++) {
          var part = ((rd % TURN[i]) + TURN[i]) % TURN[i] / TURN[i];
          if (REST_LEAN[i]) want[i] = REST_LEAN[i] + 0.07 * Math.sin(part * 2 * Math.PI);
          /* a nearby day gets its true count of turns, so the wheel under the
             instrument drives all eleven at eleven honest rates. A far jump
             takes the short way round instead of spinning for centuries. */
          if (shown !== null && Math.abs(rd - shown) < 120) due[i] += (rd - shown) / TURN[i];
          else { var d = part - (due[i] - Math.floor(due[i])); due[i] += d - Math.round(d); }
        }
        shown = rd;
        moving = 1; kick();
      },
      hot: function (k) {
        for (var i = 0; i < N; i++) goal[i] = keys[i] === k ? 1 : 0;
        moving = 1; kick();
      }
    };
  };
})();
