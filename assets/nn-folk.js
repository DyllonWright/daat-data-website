/* NON-NOMINALISM: the little people on the pyramid.
   ──────────────────────────────────────────────────────────────────────────
   Black stick figures with real volume. They fight on the ground, argue among
   the hundred names, join hands in their hats before the few, and one golden
   figure with many arms stands for the One. Nobody stands for "no name".

   Every limb, hat, sword and ray comes from a single capsule mesh, drawn many
   times with two ends and two radii. nn-stone.js owns the scene, the camera
   and the clock; it calls pose() and draw() here. Decoration only. */
window.NNFolk = function (gl) {
  "use strict";
  var inst = gl.getExtension("ANGLE_instanced_arrays");
  if (!inst) return null;

  var VS = "attribute vec4 q; attribute vec4 a, b, c; attribute vec2 k; uniform mat4 M; uniform float mir; varying vec3 P, N; varying vec4 C; varying vec2 K; varying float R;" +
    "void main(){ vec3 w = b.xyz - a.xyz; float l = length(w); w = l > 1e-5 ? w/l : vec3(0.,0.,1.); vec3 u = normalize(cross(w, abs(w.z) < .9 ? vec3(0.,0.,1.) : vec3(1.,0.,0.))), v = cross(w,u);" +
    " vec3 d = u*q.x + v*q.y + w*q.z*k.y; vec3 p = mix(a.xyz,b.xyz,q.w) + d*mix(a.w,b.w,q.w);" +
    " N = normalize(u*q.x + v*q.y + w*q.z*max(k.y,.35)); P = p; C = c; K = k; R = length(q.xy); gl_Position = M*vec4(p.xy, p.z*mir, 1.); }";
  var FS = "precision highp float; varying vec3 P, N; varying vec4 C; varying vec2 K; varying float R; uniform vec3 eye, lamp; uniform float lampOn, mir, born, lead; uniform float sel[5];" +
    "void main(){ if (C.a < 0.) { float s = .62*smoothstep(1.,.15,R)*born; if (mir < 0.) s = 0.; gl_FragColor = vec4(0.,0.,0.,s); return; }" +
    " vec3 n = normalize(N), V = normalize(eye-P); float t = K.x, s = t<.5?sel[0]:t<1.5?sel[1]:t<2.5?sel[2]:t<3.5?sel[3]:sel[4];" +
    " vec3 L = normalize(vec3(-.62,-.62,.48)); float key = max(0.,dot(n,L)), sp = pow(max(0.,dot(n,normalize(L+V))), 34.), rim = pow(1.-max(0.,dot(n,V)), 3.);" +
    " vec3 c = C.rgb*(.16+1.25*key*vec3(1.,.9,.74)) + sp*.34*vec3(1.,.86,.62) + rim*(.06+.22*max(0.,n.z))*vec3(1.,.72,.40) + rim*max(0.,n.x)*.10*vec3(.5,.7,1.);" +
    " c += C.a*C.rgb*(.55+.8*key) + C.a*rim*vec3(1.,.8,.4)*.6;" +
    " vec3 Lm = lamp-P; float d2 = dot(Lm,Lm); vec3 l = Lm/sqrt(d2); c += lampOn*vec3(1.,.72,.42)*(C.rgb*max(0.,dot(n,l))*2. + pow(max(0.,dot(n,normalize(l+V))),28.)*.5)/(1.+d2*.8);" +
    " c *= mix(1.,.34,clamp(lead-s,0.,1.))*born; float al = mir < 0. ? .30*exp(-P.z*1.5) : 1.;" +
    " c = c/(1.+max(vec3(0.),c-.75)*.6); gl_FragColor = vec4(pow(max(c,0.),vec3(1./2.2))*al, al); }";

  var prog = gl.createProgram(), sh = [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].map(function (s) {
    var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h); gl.attachShader(prog, h); return h;
  });
  gl.linkProgram(prog);

  // the one mesh: two half spheres joined by a wall
  var mv = [], mi = [], SEG = 12, rings = [[-1, 0], [-.71, 0], [-.3, 0], [0, 0], [0, 1], [.3, 1], [.71, 1], [1, 1]];
  rings.forEach(function (r, i) {
    var w = Math.sqrt(1 - r[0] * r[0]);
    for (var j = 0; j <= SEG; j++) {
      var f = j / SEG * Math.PI * 2; mv.push(Math.cos(f) * w, Math.sin(f) * w, r[0], r[1]);
      if (i && j) { var p = i * (SEG + 1) + j; mi.push(p - 1, p, p - SEG - 1, p - 1, p - SEG - 1, p - SEG - 2); }
    }
  });
  var mb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, mb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mv), gl.STATIC_DRAW);
  var eb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mi), gl.STATIC_DRAW);
  var ab = gl.createBuffer(), W = 14, MAX = 6000, data = new Float32Array(W * MAX), count = 0, U = null, A = null;

  var INK = [.012, .011, .012, 0], STEEL = [.42, .44, .48, 0], GOLD = [.95, .50, .09, .16], RAY = [1, .64, .18, .55], SHADE = [0, 0, 0, -1];
  var WHITE = [.80, .76, .66, 0], SAFFRON = [.86, .30, .04, 0], JADE = [.05, .42, .28, 0], TRIM = [.80, .50, .12, .15], RED = [.55, .03, .02, 0], BLUE = [.04, .12, .42, 0], WOOD = [.16, .07, .03, 0];
  var tier = 4, rc = 1, rs = 0;                        // the scenes play on every side of the pyramid, each turned into place
  function seg(a, b, r1, r2, col, flat) {
    if (count >= MAX) return;
    data.set([a[0] * rc - a[1] * rs, a[0] * rs + a[1] * rc, a[2], r1, b[0] * rc - b[1] * rs, b[0] * rs + b[1] * rc, b[2], r2, col[0], col[1], col[2], col[3], tier, flat === undefined ? 1 : flat], W * count++);
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function limb(a, b, len, pole, r, col) {           // two bones and a joint that bends toward the pole
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d > len) b = mix(a, b, len / d);
    var h = Math.sqrt(Math.max(0, len * len - d * d)) / 2, m = mix(a, b, .5), j = [m[0] + pole[0] * h, m[1] + pole[1] * h, m[2] + pole[2] * h];
    seg(a, j, r, r * .95, col); seg(j, b, r * .95, r * .9, col); return b;
  }
  /* One person. Places inside the body read [side, forward, up] in body heights;
     `turn` gives the way they face: 0 toward the reader, 1 toward +x, -1 toward -x. */
  function man(o) {
    var h = o.h, t = (o.turn || 0) * Math.PI / 2, F = [Math.sin(t), -Math.cos(t), 0], S = [Math.cos(t), Math.sin(t), 0], col = o.col || INK, r = (o.r || .036) * h;
    function at(p) { return [o.x + (S[0] * p[0] + F[0] * p[1]) * h, o.y + (S[1] * p[0] + F[1] * p[1]) * h, o.z + p[2] * h]; }
    function way(s, f, u) { return [S[0] * s + F[0] * f, S[1] * s + F[1] * f, u]; }
    var lean = o.lean || 0, hip = o.hip || [0, 0, .46], neck = o.neck || [0, lean, .78 + (hip[2] - .46)], feet = o.feet || [[-.10, 0, .03], [.10, 0, .03]];
    var sh = [neck[0] + (hip[0] - neck[0]) * .10, neck[1] + (hip[1] - neck[1]) * .10, neck[2] + (hip[2] - neck[2]) * .10];
    var hd = o.head || [neck[0], neck[1] + lean * .25 + .01, neck[2] + .115];
    if (!o.air) { var f0 = at([(feet[0][0] + feet[1][0]) / 2, (feet[0][1] + feet[1][1]) / 2, 0]); f0[2] = o.z + .006; seg(f0, [f0[0], f0[1], f0[2] + .001], h * .30, h * .30, SHADE, 0); }
    seg(at(hip), at(neck), r * 1.15, r * 1.1, col); seg(at(hd), at(hd), h * .095, h * .095, col);
    feet.forEach(function (f, i) { limb(at(hip), at(f), .47 * h, o.knee || way(i ? .25 : -.25, 1, 0), r, col); });
    var out = (o.hands || []).map(function (p, i) { return limb(at(sh), o.world ? p : at(p), (o.arm || .40) * h, way(i % 2 ? .5 : -.5, -.3, -.8), r * .92, col); });
    return { hands: out, head: at(hd), at: at, F: F, S: S, h: h };
  }
  function shift(p, d, k) { return [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + (d[2] || 0) * k]; }

  // ─── hats ───────────────────────────────────────────────────────────────
  function disc(p, z, th, r1, r2, col) { seg([p[0], p[1], p[2] + z], [p[0], p[1], p[2] + z + th], r1, r2, col, .08); }
  var HAT = [
    function mitre(p, h) { disc(p, h * .045, h * .05, h * .098, h * .105, TRIM); disc(p, h * .09, h * .12, h * .10, h * .112, WHITE); disc(p, h * .21, h * .13, h * .112, h * .012, WHITE); seg([p[0], p[1] - h * .105, p[2] + h * .11], [p[0], p[1] - h * .075, p[2] + h * .27], h * .014, h * .012, TRIM); },
    function turban(p, h) { for (var i = 0; i < 3; i++) seg([p[0] - h * .035, p[1], p[2] + h * (.075 + i * .045)], [p[0] + h * .035, p[1], p[2] + h * (.095 + i * .045)], h * (.112 - i * .022), h * (.112 - i * .022), WHITE, .6); },
    function pagri(p, h) { for (var i = 0; i < 4; i++) seg([p[0] - h * .04, p[1], p[2] + h * (.06 + i * .04)], [p[0] + h * .04, p[1], p[2] + h * (.085 + i * .04)], h * (.108 - i * .016), h * (.108 - i * .016), SAFFRON, .6); seg([p[0], p[1] - h * .10, p[2] + h * .12], [p[0], p[1] - h * .09, p[2] + h * .27], h * .020, h * .006, TRIM); },
    function taoist(p, h) { disc(p, h * .05, h * .10, h * .10, h * .105, INK); disc(p, h * .15, h * .022, h * .17, h * .17, INK); disc(p, h * .062, h * .022, h * .108, h * .108, JADE); seg([p[0], p[1], p[2] + h * .20], [p[0], p[1], p[2] + h * .21], h * .026, h * .022, JADE); },
    function brim(p, h) { disc(p, h * .055, h * .022, h * .20, h * .20, INK); disc(p, h * .07, h * .13, h * .105, h * .092, INK); disc(p, h * .08, h * .028, h * .108, h * .107, WHITE); }
  ];

  // ─── the four scenes ────────────────────────────────────────────────────
  var FIGHT = [[-2.95, -4.12, 0], [-1.78, -4.42, 1], [-.62, -4.10, 2], [.58, -4.44, 0], [1.72, -4.12, 1], [2.92, -4.36, 2]];
  function blow(f) { f = f - Math.floor(f); return f < .55 ? f / .55 : f < .68 ? 1 - (f - .55) / .13 : 0; }        // wind up, strike, recover
  function swing(x, y, z, turn, f, kind, h) {
    var w = blow(f), hit = 1 - w, lunge = .10 * hit;
    var m = man({ x: x + turn * lunge * .5, y: y, z: z, h: h, turn: turn, lean: .05 + .12 * hit, hip: [0, 0, .44 - .03 * hit],
      feet: [[-.06, -.20, .03], [.06, .20 + lunge * .4, .03 + .05 * Math.max(0, Math.sin(w * 3.1)) * (w < .9 ? 1 : 0)]],
      hands: [[-.10, .20 - .12 * w, .74 - .04 * w], kind === 2 ? [.06, .20 + .28 * hit, .68 + .10 * w] : [.08, .30 * hit - .04 + .08 * w, .66 + .42 * w]] });
    var b = m.hands[1], g = m.hands[0];
    if (kind === 0) { var an = -.15 + 1.9 * w, d = [m.F[0] * Math.cos(an), m.F[1], Math.sin(an)]; seg(shift(b, d, -.05 * h), shift(b, d, .09 * h), h * .018, h * .018, TRIM); seg(b, shift(b, d, .52 * h), h * .021, h * .006, STEEL); seg(shift(b, [0, 1, 0], -.05 * h), shift(b, [0, 1, 0], .05 * h), h * .014, h * .014, TRIM);
      seg(g, shift(g, m.F, .03 * h), h * .135, h * .12, turn > 0 ? RED : BLUE, .15); }
    if (kind === 1) { var s = [m.F[0], 0, .10 + .5 * w]; seg(shift(b, s, -.42 * h), shift(b, s, .48 * h), h * .014, h * .014, WOOD); seg(shift(b, s, .48 * h), shift(b, s, .62 * h), h * .030, h * .002, STEEL); }
  }
  function flag(x, y, z, h, col, t) {
    seg([x, y, z], [x, y, z + h], .014, .012, WOOD); seg([x, y, z + h], [x, y, z + h + .05], .022, .002, TRIM);
    for (var i = 0; i < 9; i++) { var u = i / 8, v = Math.sin(t * 2.4 - u * 4.2) * .05 * u; seg([x + .02 + u * .32, y + v, z + h - .03 - u * .02 + v * .3], [x + .02 + u * .32, y + v, z + h - .24 + u * .015 + v * .3], .0235, .0235, col, .25); }
  }
  function fights(t, l) {
    tier = 4; var h = .62;
    FIGHT.forEach(function (p, i) {
      var z = Math.max(0, l), f = t * (.42 + .05 * (i % 3)) + i * .37;
      swing(p[0] - .25, p[1], z, 1, f, p[2], h); swing(p[0] + .25, p[1] - .03, z, -1, f + .5, p[2] === 1 ? 0 : p[2], h * (i % 2 ? .95 : 1.04));
    });
    [[-3.52, -4.30, 1, RED], [3.50, -4.14, -1, BLUE]].forEach(function (p, i) {        // the two camps' banner carriers, shouting
      var up = .04 * Math.sin(t * 3 + i), m = man({ x: p[0], y: p[1], z: l, h: .62, turn: p[2] * .75, lean: .03, hands: [[-.16, .10, 1.02 + up], [.14, .16, .66]] });
      flag(m.hands[1][0], m.hands[1][1], l + up * .3, 1.06, p[3], t + i);
    });
  }
  function shout(x, y, z, turn, h, f, calmDown) {
    var a = Math.sin(f), b = Math.sin(f * 2.3 + 1), mine = .5 + .5 * a;                // they take turns, loudly
    man({ x: x, y: y, z: z, h: h, turn: turn * .82, lean: .02 + .10 * mine, r: .042,
      hands: calmDown ? [[-.16, .04, .42], [.15, .10, .50 + .03 * a]] : [[-.12, .22 + .14 * mine, .70 + .07 * b * mine], [.16, .04 + .06 * mine, .50 + .52 * mine + .05 * b]] });
  }
  var many = []; for (var q = 0; q < 14; q++) many.push((q - 6.5) * .37);
  function arguing(t, l3, l4) {
    tier = 3;
    [.17, .56].forEach(function (z, r) {
      many.forEach(function (x, i) {
        var d = i % 2 ? -1 : 1, pair = i >> 1; if ((pair * 5 + r * 3) % 7 === 2) return;                     // a few niches stand empty: somebody stormed off
        shout(x + d * .012, -(2.78 - .09 * (z + .15)) + .055, 1.42 + z + l3, d, .285, t * 1.5 + pair * 1.9 + r * 2.7 + (d < 0 ? Math.PI : 0));
      });
    });
    [-2.25, -.95, .60, 1.75].forEach(function (x, i) {
      var y = -3.16 - (i % 2) * .1, f = t * 1.35 + i * 2.1;
      shout(x - .19, y, 1.42 + l4, 1, .43, f); shout(x + .19, y, 1.42 + l4, -1, .41, f + Math.PI);
    });
    var z = 1.42 + l4, s = .012 * Math.sin(t * 1.1);                                                           // and two who have stopped
    man({ x: 2.72 + s, y: -3.14, z: z, h: .43, turn: -.1, hands: [[-.14, .03, .42], [.40, -.05, .74]] }); man({ x: 2.93 + s, y: -3.14, z: z, h: .41, turn: .1, hands: [[-.36, -.05, .78], [.14, .05, .42]] });
  }
  var SEAT = [-1.48, -.74, 0, .74, 1.48];
  function peace(t, l) {
    tier = 2; var z = 2.54 + l, y = -2.36, h = .62;
    function hold(i) { return [(SEAT[i] + SEAT[i + 1]) / 2, y - .03, z + .67 + .022 * Math.sin(t * .9 + i * .8)]; }     // joined hands, lifted together
    SEAT.forEach(function (x, i) {
      var b = .008 * Math.sin(t * .9 + i), L = i ? hold(i - 1) : [x - .24, y - .04, z + .80 + b], R = i < 4 ? hold(i) : [x + .24, y - .04, z + .80 + b];
      var m = man({ x: x, y: y, z: z, h: h, turn: 0, world: true, r: .041, arm: .74, hands: [L, R] });
      HAT[i]([m.head[0], m.head[1], m.head[2] - .012], h * 1.22);
    });
    [-1.11, -.37, .37, 1.11].forEach(function (x, i) {                                                           // the faithful, bowing in their own time
      var d = x < 0 ? 1 : -1, w = .5 + .5 * Math.sin(t * .75 + i * 1.3), k = .46;
      man({ x: x - d * .06, y: -2.60, z: z, h: k, turn: d * .92, hip: [0, -.12, .24], neck: [0, .08 + .20 * w, .55 - .22 * w], head: [0, .13 + .26 * w, .65 - .28 * w],
        feet: [[-.06, -.20, .035], [.06, -.20, .035]], knee: [d * 1, 0, 0], hands: [[-.04, .26 + .18 * w, .56 - .48 * w], [.04, .26 + .18 * w, .56 - .48 * w]] });
    });
  }
  var ones = [];
  function golden(t, l) {
    tier = 1; var h = .62, y = -1.52, z = 3.84 + l + .035 + .012 * Math.sin(t * .8), hands = [], i, N = 12;
    for (i = 0; i < N; i++) { var a = (-.30 + 1.60 * ((i >> 1) / (N / 2 - 1))) * (1 + .02 * Math.sin(t + i)) + .05 * Math.sin(t * .7 + (i >> 1) * .9), s = i % 2 ? 1 : -1; hands.push([s * Math.cos(a) * .43, .03 - .012 * (i >> 1), .72 + Math.sin(a) * .40]); }
    var m = man({ x: 0, y: y, z: z, h: h, col: GOLD, r: .034, arm: .46, hands: hands, feet: [[-.08, 0, .03], [.08, 0, .03]] });
    m.hands.forEach(function (p) { seg(p, p, .021, .021, RAY); });
    ones.push([-(y + .05) * rs, (y + .05) * rc, z + .60 * h]);
    var c = [m.head[0], m.head[1] + .05, m.head[2]], R = .115;
    for (i = 0; i < 26; i++) { var p = i / 26 * 6.2832, q = (i + 1) / 26 * 6.2832; seg([c[0] + Math.cos(p) * R, c[1], c[2] + Math.sin(p) * R], [c[0] + Math.cos(q) * R, c[1], c[2] + Math.sin(q) * R], .0085, .0085, RAY); }
    for (i = 0; i < 20; i++) { var g = i / 20 * 6.2832 + t * .05, e = (i % 2 ? .20 : .255) + .012 * Math.sin(t * 1.6 + i * 2.1); seg([c[0] + Math.cos(g) * .138, c[1] + .01, c[2] + Math.sin(g) * .138], [c[0] + Math.cos(g) * e, c[1] + .01, c[2] + Math.sin(g) * e], .0078, .0015, RAY); }
  }

  return {
    landed: function (par) { return !par || gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR); },
    read: function () {
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || gl.getShaderInfoLog(sh[0]) || gl.getShaderInfoLog(sh[1]) || "no link");
      U = {}; A = {};
      ["M", "mir", "eye", "lamp", "lampOn", "born", "lead", "sel"].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
      ["q", "a", "b", "c", "k"].forEach(function (n) { A[n] = gl.getAttribLocation(prog, n); });
    },
    glow: function () { return ones; },
    pose: function (clock, lift, eye) {                  // clock: one time per tier, so a chosen tier can quicken
      count = 0; ones = [];
      var far = Math.hypot(eye[0], eye[1]);
      [0, -1, 2, 1].forEach(function (turn, i) {
        rc = Math.round(Math.cos(turn * Math.PI / 2)); rs = Math.round(Math.sin(turn * Math.PI / 2));
        if ((rs * eye[0] - rc * eye[1]) / far < -.22) return;                                  // nobody sees the far side
        var o = i * 17.3; fights(clock[4] + o, lift[4]); arguing(clock[3] + o, lift[3], lift[4]); peace(clock[2] + o, lift[3]); golden(clock[1] + o, lift[2]);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, ab); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * W), gl.DYNAMIC_DRAW);
    },
    draw: function (s, mir) {
      gl.useProgram(prog);
      gl.uniformMatrix4fv(U.M, false, s.M); gl.uniform1f(U.mir, mir); gl.uniform3fv(U.eye, s.eye); gl.uniform3fv(U.lamp, s.lamp); gl.uniform1f(U.lampOn, s.lampOn); gl.uniform1f(U.born, s.born); gl.uniform1f(U.lead, s.lead); gl.uniform1fv(U.sel, s.sel);
      gl.bindBuffer(gl.ARRAY_BUFFER, mb); gl.enableVertexAttribArray(A.q); gl.vertexAttribPointer(A.q, 4, gl.FLOAT, false, 16, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, ab);
      var slots = [[A.a, 4, 0], [A.b, 4, 16], [A.c, 4, 32], [A.k, 2, 48]];
      slots.forEach(function (x) { gl.enableVertexAttribArray(x[0]); gl.vertexAttribPointer(x[0], x[1], gl.FLOAT, false, W * 4, x[2]); inst.vertexAttribDivisorANGLE(x[0], 1); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb);
      inst.drawElementsInstancedANGLE(gl.TRIANGLES, mi.length, gl.UNSIGNED_SHORT, 0, count);
      slots.forEach(function (x) { inst.vertexAttribDivisorANGLE(x[0], 0); gl.disableVertexAttribArray(x[0]); }); gl.disableVertexAttribArray(A.q);
    }
  };
};
