/* NON-NOMINALISM: the pyramid as a place.
   ──────────────────────────────────────────────────────────────────────────
   Four carved tiers and a gold capstone, drawn in WebGL1 with no library.
   Blender path-traced the stone (its light, its shadows, its wedge marks);
   this file sets those pictures on real geometry, niches and all, and adds
   what only a live scene can give: a lamp in the visitor's hand, a turn of
   the stone under a drag, all the way round, tiers that part.

   WHO STANDS HERE. Black stick figures fight, argue, make peace and worship
   their way up the tiers; nn-folk.js draws them. They stand for people, never
   for the names cut above them. One golden figure stands for the One, and no
   name wears no body at all: only a socket in the gold, until the whole climb
   opens it. The wedge marks at the base spell nothing.

   IT DECORATES, IT DOES NOT DECIDE. The SVG over the canvas keeps every
   button, label, hidden thing and screen-reader name; nn.js runs them. This
   file only reads which tier stands pressed, and moves the SVG's shapes to
   follow the stone. Without WebGL, or before the pictures arrive, the drawn
   pyramid stands as it always did.

   It draws only while on screen. With reduced motion it draws single frames. */
(function () {
  "use strict";
  var fig = document.getElementById("nn-pyr");
  if (!fig) return;
  var svg = fig.querySelector(".nn-pyr-svg");
  var calmQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  var BASE = "assets/props/non-nominalism-";

  /* The scene's own measurements; the Blender scene used the same ones. */
  var B = 0.09, EW = 7.6, EH = 5.2;
  var T = { 4: [0, 1.42, 3.62], 3: [1.42, 1.12, 2.78], 2: [2.54, 1.30, 2.06], 1: [3.84, 1.18, 1.28] };
  var CAP = [5.34, 1.0, 0.66];

  var canvas, gl, par, aniso;

  // ─── shaders ───────────────────────────────────────────────────────────
  var VS = [
    "attribute vec3 p; attribute vec3 n; attribute vec2 uv; attribute vec4 k;",   // k: tier, side (0 front 1 left 2 right 3 top), depth behind the face, and on a niche's inner wall 1 + the share of sun that reaches it
    "uniform mat4 M; uniform float lift[5]; uniform float mir;",
    "varying vec3 P, N; varying vec2 U; varying vec4 K;",
    "void main(){ int t = int(k.x + .5); float l = t==0?lift[0]:t==1?lift[1]:t==2?lift[2]:t==3?lift[3]:lift[4];",
    " vec3 q = p + vec3(0.,0.,l); q.z *= mir; P = q; N = n; U = uv; K = k; gl_Position = M * vec4(q, 1.); }"
  ].join("\n");
  var FS = [
    "precision highp float; varying vec3 P, N; varying vec2 U; varying vec4 K;",
    "uniform sampler2D tF, tL, tR, tT, tD, tA; uniform vec3 eye, lamp; uniform float lampOn, mir, time, born; uniform float sel[5]; uniform float lead; uniform vec4 opens, wakes;",
    "float S(float t){ return t<.5?sel[0]:t<1.5?sel[1]:t<2.5?sel[2]:t<3.5?sel[3]:sel[4]; }",
    "float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }",
    "float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }",
    "float fb(vec2 p){ return vn(p)*.5+vn(p*2.1+3.)*.25+vn(p*4.3+9.)*.15+vn(p*9.)*.1; }",
    "float dent(vec2 g){ vec2 p = g*11., i = floor(p); float m = 9.; for (int y=-1;y<2;y++) for (int x=-1;x<2;x++) { vec2 c = i+vec2(float(x),float(y)); c += .5+.36*(vec2(hash(c),hash(c+7.7))*2.-1.); vec2 d = p-c; m = min(m, dot(d,d)); } return .075*smoothstep(0., .75, m); }",   // hammer marks, round and shallow
    "vec3 sky(vec3 r){",                       // what the gold sees: a warm window high on the left, red stone below, a cold edge right
    " float key = pow(max(0., dot(r, normalize(vec3(-.72,-.45,.55)))), 5.);",
    " float hot = pow(max(0., dot(r, normalize(vec3(-.60,-.62,.50)))), 60.);",
    " float cold = pow(max(0., dot(r, normalize(vec3(.95,.05,.25)))), 4.);",
    " return vec3(.20,.15,.10) + key*vec3(2.1,1.6,1.0) + hot*vec3(2.2,1.9,1.4) + cold*vec3(.16,.26,.5) + max(0.,-r.z)*vec3(.28,.11,.05); }",
    "void main(){",
    " vec3 Q = vec3(P.xy, P.z*mir); vec3 V = normalize(eye - P); float t = K.x, side = K.y; float s = S(t);",
    " vec3 c; float a = 1.;",
    " if (t < .5) {",                           // the capstone: hammered leaf, seams where the sheets overlap
      "  vec3 R = normalize(cross(vec3(0,0,1), N)); vec2 g = vec2(dot(Q,R), Q.z);",
    "  float e = .01; float h0=dent(g), hx=dent(g+vec2(e,0.)), hy=dent(g+vec2(0.,e));",
    "  float ed = min(min(U.x - U.y*.5, 1. - U.x - U.y*.5), 1.); float roll = smoothstep(.030, .0, ed);",      // the folded edge, same on every face
    "  vec3 n2 = normalize(N + (R*(h0-hx) + vec3(0,0,1)*(h0-hy))*2.1); n2 = normalize(mix(n2, normalize(N + R*sign(U.x-.5)*.7), roll*.8));",
    "  float turn = clamp(dot(N, normalize(vec3(-.62,-.62,.40))), 0., 1.);",
    "  vec3 col = (sky(reflect(-V, n2))*.62 + .46*max(0., dot(n2, normalize(vec3(-.55,-.62,.55)))) + .10) * vec3(1.,.60,.17) * (.80 + .35*turn);",
    "  col *= .90 + .2*fb(g*3.); col += vec3(1.,.72,.34) * roll * .22;",
    "  float top = clamp((U.y), 0., 1.); col += vec3(1.,.58,.16) * (.08 + .34*top*top + s*.5);",
    "  if (side > 3.5) col = vec3(1.,.78,.42) * 1.15;",
    "  vec3 Lm = lamp - Q; col += lampOn * vec3(1.,.74,.36) * pow(max(0., dot(reflect(-V,n2), normalize(Lm))), 26.) * 1.4;",
    "  if (side < .5) {",                        // the eye: an empty socket in the gold, until somebody climbs the whole way
    "   vec4 me = K.z<.5?vec4(1,0,0,0):K.z<1.5?vec4(0,1,0,0):K.z<2.5?vec4(0,0,1,0):vec4(0,0,0,1); float open = dot(opens,me), wake = dot(wakes,me);",
    "   vec3 gd = lamp - vec3(N.xy*.45, 5.7); vec2 gaze = vec2(dot(gd,R), gd.z); gaze = gaze/max(1.,length(gaze))*min(1.,length(gaze)/2.5);",
    "   float tk = floor(time*.55 + K.z*.37); gaze = mix(vec2(hash(vec2(tk,K.z))-.5, hash(vec2(K.z,tk+3.))-.5)*1.5, gaze, lampOn)*vec2(.075,.028);",      // it follows the hand, or glances about when left alone
    "   vec2 q = vec2((U.x-.5)*1.32, (U.y-.35)*1.2); float H = .118, W = .25, r0 = (W*W+H*H)/(2.*H);",
    "   float d = length(vec2(q.x, abs(q.y)+r0-H)) - r0;",                                        // below zero inside the almond
    "   float h2 = max(.0005, H*open), r2 = (W*W*.94+h2*h2)/(2.*h2), gap = length(vec2(q.x, abs(q.y)+r2-h2)) - r2;",
    "   float bowl = smoothstep(.0, -.085, d), lip = smoothstep(.030, .0, abs(d-.006));",
    "   vec2 g2 = normalize(q*vec2(.35,1.)+1e-5); vec3 ns = normalize(N + (R*g2.x + vec3(0,0,1)*g2.y)*(-1.5*smoothstep(.012,-.03,d)*(1.-bowl*.75)));",
    "   vec3 pit = (sky(reflect(-V,ns))*.34 + .30*max(0.,dot(ns,normalize(vec3(-.55,-.62,.55)))) + .03)*vec3(1.,.55,.14)*mix(1.,.30,bowl*(1.-open));",
    "   pit *= mix(.35, 1., smoothstep(.10,-.10,q.y+q.x*.4));",                                      // the brow throws its shadow down the hollow
    "   float ro = length(q - gaze); vec2 gq = q - gaze; float an = atan(gq.y,gq.x);",
    "   vec3 ball = vec3(.93,.86,.72)*(.62+.5*smoothstep(.2,-.1,abs(q.x)))*(.72+.28*smoothstep(.10,-.04,q.y));",
    "   vec3 iris = mix(vec3(1.,.72,.20), vec3(.50,.16,.02), smoothstep(.035,.098,ro))*(.75+.45*vn(vec2(an*9.,ro*30.)))*1.25;",
    "   ball = mix(ball, iris, smoothstep(.100,.094,ro)); ball = mix(ball, vec3(.012,.008,.006), smoothstep(.043,.037,ro)); ball *= mix(1.,.35,smoothstep(.10,.094,ro)*smoothstep(.082,.098,ro));",
    "   ball += vec3(1.,.95,.85)*smoothstep(.017,.010,length(gq-vec2(-.032,.034)));",
    "   vec3 lid = col*(.50+.55*smoothstep(-.10,.07,q.y))*(1.-.75*smoothstep(.012,.0,abs(gap))*step(.02,open)) * (1.-.6*smoothstep(.006,.0,abs(q.y+.02*cos(q.x*9.)))*step(open,.08));",
    "   pit = mix(pit, lid, smoothstep(.05,.5,wake));",
    "   ball *= smoothstep(.0,-.034,gap)*.75+.25; pit = mix(pit, ball, smoothstep(.004,-.004,gap)*smoothstep(.02,.12,open));",
    "   col = mix(col, pit, smoothstep(.004,-.004,d)); col += vec3(1.,.74,.34)*lip*(.22+.30*smoothstep(.06,-.12,q.y)) ; col += open*vec3(1.,.62,.2)*.5*exp(-max(0.,d)*16.)*step(0.,d);",
    "  }",
    "  c = col;",
    " } else if (side > 2.5) {",                // a terrace
    "  c = pow(texture2D(tT, U).rgb, vec3(2.2)); float inn = step(max(abs(Q.x),abs(Q.y)), K.y > 3.2 ? 0. : N.x);",
    "  vec3 Lm = lamp - Q; float d2 = dot(Lm,Lm); c += lampOn * pow(c+.02, vec3(.7)) * vec3(1.,.72,.42) * max(0.,normalize(Lm).z) * 2.2/(1.+d2*1.3);",
    "  c = mix(c, vec3(1.,.66,.28)*(.30+.75*s), inn);",        // the joint between two tiers opens onto light
    "  float rim = max(abs(Q.x),abs(Q.y)) - N.x; c += (1.-inn) * s * vec3(1.,.55,.2) * .9 * exp(-rim*5.);",
    " } else {",
    "  vec3 O = N; vec3 R = side<.5 ? vec3(1,0,0) : side<1.5 ? vec3(0,-1,0) : side<2.1 ? vec3(0,1,0) : vec3(-1,0,0);",
    "  vec3 alb = pow(texture2D(tA,U).rgb, vec3(2.2)), base, nw; float in_, wall = step(.5, K.w);",
    "  if (wall > .5) {",                       // the inner wall of a niche: the sun as far as it gets, then the niche's own low flame
    "   nw = N; float sun = max(0., dot(N, normalize(vec3(-.637,-.683,.358)))) * (K.w - 1.);",
    "   base = alb * (vec3(.13,.12,.13) + vec3(1.75,1.28,.80)*sun + (t<2.5 ? vec3(.62,.36,.14) : vec3(.04,.02,.01)) * smoothstep(0.,.2,K.z) * (.55+.45*N.z)); in_ = smoothstep(0., .10, K.z);",
    "  } else {",
    "   vec4 d = texture2D(tD, U); base = (side > 2.1 ? 1.5 : 1.) * pow((side<.5?texture2D(tF,U):side<1.5?texture2D(tL,U):texture2D(tR,U)).rgb, vec3(2.2));",
    "   vec2 nn = d.rg*2.-1.; nw = normalize(R*nn.x + vec3(0,0,1)*nn.y + O*sqrt(max(.02, 1.-dot(nn,nn))));",
    "   in_ = t > 3.5 ? step(.01,K.z)*smoothstep(.60,.48,d.b) : smoothstep(0., .06, K.z);",
    "  }",
    "  vec3 Lm = lamp - Q; float d2 = dot(Lm,Lm); vec3 l = Lm/sqrt(d2);",
    "  float nl = max(0., dot(nw,l)); float sp = pow(max(0., dot(nw, normalize(l+V))), 24.);",
    "  c = base; c += lampOn * vec3(1.,.70,.40) * (alb*nl*2.5 + sp*.08) / (1. + d2*1.15);",
    "  float flick = .94 + .06*sin(time*1.7 + t*2.)*sin(time*.73+1.);",
    "  float facing = smoothstep(-.2,.9,dot(nw,O));",
    "  float lit = s + (t < 1.5 ? .12 : t < 2.5 ? .30 : t < 3.5 ? 1.15 : 0.);",                     // a lamp burns in every niche, so whoever stands there shows black
    "  c += lit * flick * in_ * vec3(.95,.42,.11) * (.35+.65*facing) * (.25+1.6*dot(base, vec3(.33)));",                      // the chosen tier burns from inside its niches
    "  c += s * (1.-in_) * alb * vec3(1.,.62,.30) * .30 * (1.1-facing);",
    " }",
    " if (t > .5) { float pool = smoothstep(-.35, .95, dot(normalize(Q - vec3(0.,0.,1.2)), normalize(vec3(-.62,-.45,.64)))*.5+.42); float near = exp(-max(0., 5.0-Q.z)*.10);",
    "  c = mix(c*vec3(.30,.34,.46), c*vec3(1.06,.96,.84), pool) * mix(.60, .90, near); c += c*vec3(1.,.72,.36)*.5*exp(-length(Q-vec3(0.,0.,5.3))*.95); }",
    " c *= mix(1., .26, clamp(lead - s, 0., 1.));",
    " c *= born;",
    " if (mir < 0.) { a = .34 * exp(P.z * 1.5); }",
    " c = c/(1.+max(vec3(0.),c-.75)*.6); c = pow(max(c,0.), vec3(1./2.2)); gl_FragColor = vec4(c*a, a); }"
  ].join("\n");

  /* Light in the air: the halo behind the gold, the shaft it throws, and dust. */
  var VG = "attribute vec4 q; uniform mat4 M; uniform vec3 at; uniform vec2 sz; uniform vec3 rx; varying vec2 o; void main(){ o=q.xy; gl_Position = M*vec4(at + rx*q.x*sz.x + vec3(0,0,1)*q.y*sz.y, 1.); }";
  var FG = "precision mediump float; varying vec2 o; uniform float mode, pow_; void main(){ float r=length(o); float a; if(mode<.5){ a = pow(max(0.,1.-r),2.6)*.62 + pow(max(0.,1.-r),9.)*.5; } else { float w = mix(1., .16, o.y*.5+.5); a = pow(max(0.,1.-abs(o.x)/w),1.6)*smoothstep(-1.,-.1,o.y)*smoothstep(1.,.6,o.y)*.16; } a*=pow_; gl_FragColor = vec4(vec3(1.,.74,.38)*a, 0.); }";
  var VD = "attribute vec4 q; uniform mat4 M; uniform float time, px; varying float a; void main(){ vec3 p=q.xyz; p.z = mod(p.z + time*.035*(.4+q.w), 6.4) ; p.x += sin(time*.13+q.w*40.)*.35; p.y += cos(time*.11+q.w*60.)*.3; gl_Position=M*vec4(p,1.); float sh = smoothstep(2.6,.2,length(p.xy)-.35*(6.-p.z)); a = sh*(.25+.75*pow(abs(sin(time*.21+q.w*90.)),3.))*smoothstep(0.,.8,p.z)*smoothstep(6.4,5.4,p.z); gl_PointSize = px*(1.+2.2*q.w); }";
  var FD = "precision mediump float; varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.82,.55)*a*.55*smoothstep(1.,.1,r),0.); }";

  /* Asking a fresh program for its status stalls the page until the driver has
     finished with it, two seconds on a cold Windows browser. So the programs
     compile in the background, a poll asks once a frame whether they have
     landed, and only then does anything read their status or their names. */
  var main, air, dust, folk = null, vb, ib, qb, db;
  function prog(v, f) {
    var P = gl.createProgram(), sh = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(function (s) {
      var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h); gl.attachShader(P, h); return h;
    });
    gl.linkProgram(P);
    return { p: P, sh: sh, u: {}, a: {} };
  }
  function landed(o) { return !par || gl.getProgramParameter(o.p, par.COMPLETION_STATUS_KHR); }
  function read(o) {
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(o.p) || gl.getShaderInfoLog(o.sh[1]) || "no link");
    var i, n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS), nm;
    for (i = 0; i < n; i++) { nm = gl.getActiveUniform(o.p, i).name; o.u[nm.replace("[0]", "")] = gl.getUniformLocation(o.p, nm); }
    n = gl.getProgramParameter(o.p, gl.ACTIVE_ATTRIBUTES);
    for (i = 0; i < n; i++) { nm = gl.getActiveAttrib(o.p, i).name; o.a[nm] = gl.getAttribLocation(o.p, nm); }
  }
  function frameOnce() { return new Promise(function (ok) { requestAnimationFrame(function () { setTimeout(ok, 0); }); }); }
  function compile() {
    main = prog(VS, FS); air = prog(VG, FG); dust = prog(VD, FD);
    folk = window.NNFolk ? window.NNFolk(gl) : null;
    function poll() { return frameOnce().then(function () { return landed(main) && landed(air) && landed(dust) && (!folk || folk.landed(par)) ? null : poll(); }); }
    return poll().then(function () { read(main); return frameOnce(); }).then(function () { read(air); read(dust); if (folk) try { folk.read(); } catch (e) { folk = null; } });
  }
  function openGL() {
    canvas = document.createElement("canvas");
    canvas.className = "nn-stone";
    canvas.setAttribute("aria-hidden", "true");
    gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl) return false;
    par = gl.getExtension("KHR_parallel_shader_compile"); aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); ready = running = false; clearTimeout(stay); stay = setTimeout(undraw, 2500); });
    canvas.addEventListener("webglcontextrestored", function () { clearTimeout(stay); raise().catch(undraw); });
    return true;
  }

  // ─── geometry ──────────────────────────────────────────────────────────
  var V = [], I = [], n = 0;
  var SIDE = [[[1, 0, 0], [0, -1, 0]], [[0, -1, 0], [-1, 0, 0]], [[0, 1, 0], [1, 0, 0]], [[-1, 0, 0], [0, 1, 0]]];   // right and outward, per side; the back wears the right side's pictures
  function vert(p, nn, u, t, s, d, k) { V.push(p[0], p[1], p[2], nn[0], nn[1], nn[2], u[0], u[1], t, s, d || 0, k || 0); return n++; }
  function quad(a, b, c, d) { I.push(a, b, c, a, c, d); }
  /* The carved field of each tier, cut as real openings: rows of round-headed
     niches (one or two steps deep) or plain sunk panels. Blender cut the same
     shapes, so its pictures land on the back walls where they belong. */
  function row(xs, hw, z1, zs, deep, inner) { return { xs: xs, hw: hw, z1: z1, zs: zs, deep: deep, inner: inner }; }
  var many = []; for (var q = 0; q < 14; q++) many.push((q - 6.5) * .37);
  var OPEN = {
    4: [{ xs: [0], box: [3.22, .185, .665], deep: .05 }, { xs: [0], box: [3.17, .745, 1.2], deep: .05 }],
    3: [row(many, .13, .17, .37, .14), row(many, .13, .56, .76, .14)],
    2: [row([-1.48, -.74, 0, .74, 1.48], .31, .15, .50, .07, [.24, .23])],
    1: [row([0], .42, .15, .36, .07, [.34, .42])]
  };
  function outline(o, cx, hw) {            // right foot, up over the head, down to the left foot
    if (o.box) return [[cx + o.box[0], o.box[1]], [cx + o.box[0], o.box[2]], [cx - o.box[0], o.box[2]], [cx - o.box[0], o.box[1]]];
    var p = [[cx + hw, o.z1]], N = o.xs.length > 5 ? 12 : 28;
    for (var i = 0; i <= N; i++) p.push([cx + hw * Math.cos(i / N * Math.PI), o.zs + hw * Math.sin(i / N * Math.PI)]);
    p.push([cx - hw, o.z1]); return p;
  }
  var SUN = [-.637, -.683, .358];
  function carve(t, s, zLo, zHi) {
    var id = s === 3 ? 2.25 : s;
    var z0 = T[t][0], w = T[t][2], R = SIDE[s][0], O = SIDE[s][1];
    var lx_ = SUN[0] * R[0] + SUN[1] * R[1], lo = SUN[0] * O[0] + SUN[1] * O[1];
    function at(u, z, d, nn, uv, k) {
      var hw = w - B * z - d, x = uv ? uv[0] : u, y = uv ? uv[1] : z;
      return vert([R[0] * u + O[0] * hw, R[1] * u + O[1] * hw, z0 + z], nn || O, [x / EW + .5, (z0 + y + .05) / EH], t, id, d, k);
    }
    function flat(x1, x2, z1, z2, d) { if (z2 - z1 > 1e-4) quad(at(x1, z1, d), at(x2, z1, d), at(x2, z2, d), at(x1, z2, d)); }
    function edge(z) { return w - B * z; }
    function band(z1, z2) { quad(at(-edge(z1), z1, 0), at(edge(z1), z1, 0), at(edge(z2), z2, 0), at(-edge(z2), z2, 0)); }
    function inside(p, P) { for (var i = 0, j = P.length - 1, c = false; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; }
    function reveal(P, d1, d2) {           // the thickness of the stone round an opening, floor included
      var mx = 0, mz = 0; P.forEach(function (p) { mx += p[0] / P.length; mz += p[1] / P.length; });
      for (var i = 0; i < P.length; i++) {
        var a = P[i], b = P[(i + 1) % P.length], ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez) || 1, nu = -ez / L, nz = ex / L;
        if (nu * (mx - a[0]) + nz * (mz - a[1]) < 0) { nu = -nu; nz = -nz; }
        var smooth = !(i === P.length - 1) && P.length > 4, last = null;
        for (var st = 0; st <= 4; st++) {
          var d = d1 + (d2 - d1) * st / 4, pair = [a, b].map(function (p) {
            var u = nu, v = nz;
            if (smooth && p[1] > P[1][1] + 1e-6) { var r = Math.hypot(p[0] - mid, p[1] - P[1][1]); u = (mid - p[0]) / r; v = (P[1][1] - p[1]) / r; }
            var lit = 0; if (lo > 0) for (var q = 0; q < 5; q++) { var f = d / lo * (.86 + q * .07); if (inside([p[0] + u * .004 + lx_ * f, p[1] + v * .004 + SUN[2] * f], P) || d < 1e-4) lit += .2; }
            return at(p[0], p[1], d, [R[0] * u, R[1] * u, v], [p[0] - nu * d * .4, p[1] - nz * d * .4], 1 + lit);
          });
          if (last) quad(last[0], last[1], pair[1], pair[0]);
          last = pair;
        }
      }
    }
    var mid = 0, z = zLo;
    OPEN[t].forEach(function (o, k) {
      var next = OPEN[t][k + 1], zB = next ? ((o.box ? o.box[2] : o.zs + o.hw) + (next.box ? next.box[1] : next.z1)) / 2 : zHi;
      var bot = o.box ? o.box[1] : o.z1, hw = o.box ? o.box[0] : o.hw, sh = o.box ? o.box[2] : o.zs, x = null;
      band(z, bot); if (o.box) band(sh, zB);
      o.xs.forEach(function (cx, i) {
        mid = cx;
        var P = outline(o, cx, hw), l = cx - hw, rr = cx + hw;
        [[bot, sh]].concat(o.box ? [] : [[sh, zB]]).forEach(function (g) {          // the piers
          if (x === null) quad(at(-edge(g[0]), g[0], 0), at(l, g[0], 0), at(l, g[1], 0), at(-edge(g[1]), g[1], 0));
          else flat(x, l, g[0], g[1], 0);
          if (i === o.xs.length - 1) quad(at(rr, g[0], 0), at(edge(g[0]), g[0], 0), at(edge(g[1]), g[1], 0), at(rr, g[1], 0));
        });
        if (!o.box) for (var j = 1; j < P.length - 2; j++) quad(at(P[j][0], P[j][1], 0), at(P[j][0], zB, 0), at(P[j + 1][0], zB, 0), at(P[j + 1][0], P[j + 1][1], 0));
        reveal(P, 0, o.deep);
        var back = P, deep = o.deep;
        if (o.inner) {                     // the second, smaller order stands one step in
          back = outline(o, cx, o.inner[0]); deep = o.inner[1];
          for (j = 0; j < P.length - 1; j++) quad(at(P[j][0], P[j][1], o.deep), at(P[j + 1][0], P[j + 1][1], o.deep), at(back[j + 1][0], back[j + 1][1], o.deep), at(back[j][0], back[j][1], o.deep));
          reveal(back, o.deep, deep);
        }
        var ids = back.map(function (p) { return at(p[0], p[1], deep); });
        for (j = 1; j < ids.length - 1; j++) I.push(ids[0], ids[j], ids[j + 1]);
        x = rr;
      });
      z = zB;
    });
  }
  [4, 3, 2, 1].forEach(function (t) {
    var z0 = T[t][0], h = T[t][1], w = T[t][2], big = t === 4 ? 1.15 : t === 1 ? 0.9 : 1;
    var prof = [[0, .07], [.07, .07], [.085, .045], [.11, .045], [.125, 0], [h - .165, 0], [h - .125, .05], [h - .10, .065], [h - .09, .09], [h - .03, .09], [h - .02, .07], [h, .06]]
      .map(function (q) { return [q[0], w - B * q[0] + q[1] * (q[1] ? big : 1)]; });
    SIDE.forEach(function (S, s) {
      var R = S[0], O = S[1];
      for (var i = 0; i < prof.length - 1; i++) {
        if (i === 4) { carve(t, s, prof[4][0], prof[5][0]); continue; }
        var ids = [[i, -1], [i, 1], [i + 1, 1], [i + 1, -1]].map(function (c) {
          var z = prof[c[0]][0], hw = prof[c[0]][1], x = c[1] * hw;
          return vert([R[0] * x + O[0] * hw, R[1] * x + O[1] * hw, z0 + z], O, [x / EW + .5, (z0 + z + .05) / EH], t, s === 3 ? 2.25 : s);
        });
        quad.apply(null, ids);
      }
    });
    var hw = prof[prof.length - 1][1], inner = t === 1 ? CAP[2] * .92 : T[t - 1][2] + .04;
    var ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (c) { return vert([c[0] * hw, c[1] * hw, z0 + h], [inner, 0, 0], [c[0] * hw / EW + .5, c[1] * hw / EW + .5], t, 3); });
    quad.apply(null, ids);
  });
  (function () {
    var z = CAP[0], h = CAP[1], w = CAP[2], L = Math.sqrt(h * h + w * w);
    [[0, -1], [-1, 0], [1, 0], [0, 1]].forEach(function (o, s) {
      var r = [-o[1], o[0]], N = [o[0] * h / L, o[1] * h / L, w / L];
      I.push(vert([o[0] * w - r[0] * w, o[1] * w - r[1] * w, z], N, [0, 0], 0, 0, s), vert([o[0] * w + r[0] * w, o[1] * w + r[1] * w, z], N, [1, 0], 0, 0, s), vert([0, 0, z + h], N, [.5, 1], 0, 0, s));
    });
    quad.apply(null, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (c) { return vert([c[0] * w, c[1] * w, z], [0, 0, -1], [0, 0], 0, 4); }));
  })();
  function buf(kind, data) { var b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; }
  var motes = []; for (var m = 0; m < 90; m++) motes.push((Math.random() - .5) * 8, (Math.random() - .5) * 6 - 1, Math.random() * 6.4, Math.random());
  function buffers() {
    vb = buf(gl.ARRAY_BUFFER, new Float32Array(V)); ib = buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I));
    qb = buf(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 1, -1, 0, 0, -1, 1, 0, 0, 1, 1, 0, 0]));
    db = buf(gl.ARRAY_BUFFER, new Float32Array(motes));
  }

  // ─── pictures ──────────────────────────────────────────────────────────
  var tex = {}, wanted = { tF: "front", tL: "left", tR: "right", tT: "top", tD: "relief", tA: "stone" };
  function picture(name) {           // decoded off the page's own thread where the browser can
    var im = new Image(); im.src = BASE + name + ".webp";
    return im.decode().then(function () { return window.createImageBitmap ? createImageBitmap(im, { imageOrientation: "flipY", colorSpaceConversion: "none", premultiplyAlpha: "none" }).catch(function () { return im; }) : im; });
  }
  function upload(k, im) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, im instanceof Image); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);     // the driver clamps it to what it has
    if (im.close) im.close();
    tex[k] = t;
  }
  function load() {                  // all fetched together, handed to the card one a frame
    var ks = Object.keys(wanted), got = ks.map(function (k) { return picture(wanted[k]); });
    return ks.reduce(function (p, k, i) { return p.then(function () { return got[i]; }).then(function (im) { upload(k, im); return frameOnce(); }); }, Promise.all(got));
  }

  // ─── camera ────────────────────────────────────────────────────────────
  var UNIT = 74, UNIT_S = 75, REST = 0.36, yaw = REST, yawTo = REST, vel = 0, nod = 0.15, nodTo = 0.15;
  var PADX = 0.10, PADY = 0.16, Mx = new Float32Array(16), eye = [0, 0, 0], frameBox = [0, 0, 1060, 620], box = frameBox, right = [1, 0, 0];
  function view() {
    // the canvas runs past the SVG's frame on every side (nn.css gives the same shares), so no glow meets an edge
    frameBox = svg.getAttribute("viewBox").split(/\s+/).map(Number);
    box = [-PADX * frameBox[2], -PADY * frameBox[3], frameBox[2] * (1 + 2 * PADX), frameBox[3] * (1 + 2 * PADY)];
    var narrow = fig.classList.contains("nn-tall");
    var unit = narrow ? UNIT_S : UNIT, cx = narrow ? 346 : 374, cy = narrow ? 316 : 364;       // svg units per metre at the axis, and where the axis stands
    var dist = 17, tz = 2.95, cp = Math.cos(nod), sp = Math.sin(nod);
    var f = [Math.sin(yaw) * cp, Math.cos(yaw) * cp, -sp];                                 // forward
    right = [Math.cos(yaw), -Math.sin(yaw), 0];
    var up = [f[0] * sp / cp, f[1] * sp / cp, cp];
    eye = [-f[0] * dist, -f[1] * dist, tz - f[2] * dist];
    var sx = 2 * unit * dist / box[2], sy = 2 * unit * dist / box[3], ox = 2 * (cx - box[0]) / box[2] - 1, oy = 1 - 2 * (cy - box[1]) / box[3];
    var N = 5, F = 40, A = -(F + N) / (F - N), C = -2 * F * N / (F - N);
    var e = function (a) { return -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]); };
    var tr = e(right), tu = e(up), tf = e(f);
    for (var i = 0; i < 3; i++) { Mx[i * 4] = sx * right[i] + ox * f[i]; Mx[i * 4 + 1] = sy * up[i] + oy * f[i]; Mx[i * 4 + 2] = -A * f[i]; Mx[i * 4 + 3] = f[i]; }
    Mx[12] = sx * tr + ox * tf; Mx[13] = sy * tu + oy * tf; Mx[14] = -A * tf + C; Mx[15] = tf;
  }
  function pr(x, y, z) {
    var w = Mx[3] * x + Mx[7] * y + Mx[11] * z + Mx[15];
    return [box[0] + ((Mx[0] * x + Mx[4] * y + Mx[8] * z + Mx[12]) / w * .5 + .5) * box[2], box[1] + (.5 - (Mx[1] * x + Mx[5] * y + Mx[9] * z + Mx[13]) / w * .5) * box[3]];
  }

  /* A phone gives the stone its whole width, and the five names stand in rows
     under it, top tier first, where no line of the drawing can cross them. */
  var slimQ = window.matchMedia("(max-width: 640px)"), ROW0 = 742, ROW = 74;
  function frame() {
    var slim = slimQ.matches;
    fig.classList.toggle("nn-tall", slim);
    svg.setAttribute("viewBox", slim ? "0 0 756 1070" : "0 0 1060 730");
  }

  // ─── the SVG follows the stone ─────────────────────────────────────────
  var tiers = [0, 1, 2, 3, 4].map(function (t) {
    var g = fig.querySelector(".nn-tier-" + t);
    var hit = document.createElementNS("http://www.w3.org/2000/svg", "path");
    hit.setAttribute("class", "nn-hit"); g.insertBefore(hit, g.firstChild);
    return { g: g, hit: hit, band: g.querySelector(".nn-band"), lead: g.querySelector(".nn-lead"), label: g.querySelector(".nn-pyr-label"), words: [].slice.call(g.querySelectorAll(".nn-pyr-word")) };
  });
  /* The same words in other mouths, round the other three sides: the few names
     in the order of the hats below them, and the One with its unity beside it. */
  var FEW = [null, ["\u0398\u03b5\u03cc\u03c2", "\u0627\u0644\u0644\u0647", "\u092c\u094d\u0930\u0939\u094d\u092e\u0928\u094d", "\u9053", "\u05d0\u05d9\u05df \u05e1\u05d5\u05e3"],
    ["\u039a\u03cd\u03c1\u03b9\u03bf\u03c2", "\u0627\u0644\u062d\u0642", "\u0908\u0936\u094d\u0935\u0930", "\u592a\u6975", "\u05d4\u05e9\u05dd"],
    ["Deus", "Al-\u1e24aqq", "\u0100tman", "Taiji", "HaShem"]];
  var ONE = [[null, "Unum", "Unitas"], ["\u03a4\u1f78 \u1f19\u03bd", "\u039c\u03bf\u03bd\u03ac\u03c2", "\u1f19\u03bd\u03cc\u03c4\u03b7\u03c2"],
    ["\u05d0\u05d7\u05d3", "\u0623\u062d\u062f", "\u062a\u0648\u062d\u064a\u062f"], ["\u592a\u4e00", "\u090f\u0915\u092e\u094d", "\u5408\u4e00"]];
  var carved = [];
  function cutWord(t, sd, x, z, text) {
    if (!text) return;
    var w = document.createElementNS("http://www.w3.org/2000/svg", "text");
    w.setAttribute("class", "nn-pyr-word nn-pyr-side" + (t === 1 ? " nn-pyr-one" : "") + (sd > 1 ? " nn-pyr-gilt" : "")); w.textContent = text;
    tiers[t].g.querySelector(".nn-folk").appendChild(w); carved.push([w, x, z, t, sd]);
  }
  FEW.forEach(function (ws, sd) { (ws || []).forEach(function (w, i) { cutWord(2, sd, (i - 2) * .74, T[2][0] + .90, w); }); });
  ONE.forEach(function (ws, sd) { [0, -.80, .80].forEach(function (x, i) { cutWord(1, sd, x, T[1][0] + (i ? .42 : .86), ws[i]); }); });
  fig.querySelectorAll(".nn-flank-text").forEach(function (x) { x.setAttribute("dy", "-15"); });
  var downP = document.getElementById("nn-flank-down"), upP = document.getElementById("nn-flank-up");
  var daat = fig.querySelectorAll(".nn-daat circle"), saturn = fig.querySelector(".nn-saturn"), eyeG = fig.querySelector(".nn-eye");
  var lift = [0, 0, 0, 0, 0], r1 = function (v) { return Math.round(v * 10) / 10; };
  function hull(pts) {
    pts.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var c = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }, L = [], U = [];
    pts.forEach(function (p) { while (L.length > 1 && c(L[L.length - 2], L[L.length - 1], p) <= 0) L.pop(); L.push(p); });
    pts.reverse().forEach(function (p) { while (U.length > 1 && c(U[U.length - 2], U[U.length - 1], p) <= 0) U.pop(); U.push(p); });
    return L.slice(0, -1).concat(U.slice(0, -1));
  }
  /* A tier answers a press only where it shows: its outline less the outlines
     of everything standing on it, cut into convex pieces. */
  function cut(poly, a, b, keep) {           // the part of poly on one side of the line a-b
    var out = [], side = function (p) { return keep * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])); };
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if (sp * sq < 0) { var f = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); }
    }
    return out;
  }
  function less(pieces, B) {
    var out = [];
    pieces.forEach(function (A) {
      for (var i = 0; i < B.length && A.length > 2; i++) {
        var a = B[i], b = B[(i + 1) % B.length], o = cut(A, a, b, -1);       // hull() runs with its inside on the positive side
        if (o.length > 2) out.push(o);
        A = cut(A, a, b, 1);
      }
    });
    return out;
  }
  function path(H) { return "M" + H.map(function (p) { return r1(p[0]) + " " + r1(p[1]); }).join(" L") + " Z"; }
  function onFace(node, x, z, t, sd) {       // lettering cut on one face, in that face's own perspective
    var S = SIDE[sd || 0], R = S[0], O = S[1], y = T[t][2] - B * (z - T[t][0]) + .005, l = lift[t], e = .05, s = .01;
    var see = (O[0] * eye[0] + O[1] * eye[1] - y) / 17; node.style.visibility = see > .03 ? "visible" : "hidden"; if (see <= .03) return;
    function on(u, v) { return pr(R[0] * u + O[0] * y, R[1] * u + O[1] * y, v); }
    var p = on(x, z + l), a = on(x + e, z + l), b = on(x, z + l - e);
    node.setAttribute("x", 0); node.setAttribute("y", 0);
    node.setAttribute("transform", "matrix(" + [(a[0] - p[0]) / e * s, (a[1] - p[1]) / e * s, (b[0] - p[0]) / e * s, (b[1] - p[1]) / e * s, p[0], p[1]].map(function (v) { return v.toFixed(4); }).join(" ") + ")");
  }
  function print(node, x, y) { node.style.visibility = "visible"; node.removeAttribute("transform"); node.setAttribute("x", r1(x)); node.setAttribute("y", y); }
  function wide(node) { if (node.wide_) return node.wide_; var v = node.getComputedTextLength(); if (document.fonts && document.fonts.status === "loaded") node.wide_ = v; return v; }
  function settle() {
    var narrow = fig.classList.contains("nn-tall"), R = [], Lx = [], Y = [], hulls = [];
    tiers.forEach(function (o, t) {
      var z0 = t ? T[t][0] : CAP[0], h = t ? T[t][1] : CAP[1], w0 = (t ? T[t][2] : CAP[2]) + .08, w1 = t ? T[t][2] - B * h + .09 : 0, l = lift[t], pts = [];
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { pts.push(pr(c[0] * w0, c[1] * w0, z0 + l), pr(c[0] * w1, c[1] * w1, z0 + h + l)); });
      var H = hull(pts);
      o.band.setAttribute("d", path(H)); hulls[t] = H;
      var open = [H]; for (var k = t - 1; k >= 0; k--) open = less(open, hulls[k]);
      o.hit.setAttribute("d", open.map(path).join(" "));
      var y = pr(0, 0, z0 + h * .5 + l)[1], mx = -1e9, mn = 1e9;
      pts.forEach(function (p) { if (p[0] > mx) mx = p[0]; if (p[0] < mn) mn = p[0]; });
      R[t] = mx; Lx[t] = mn; Y[t] = y;
    });
    /* The two arrows run outside every ledge and stop above the widest tier;
       the lines to the labels set off from beyond the arrow and its word. */
    var foot = pr(0, 0, T[4][1] + lift[4])[1] - 12, head = pr(0, 0, T[1][0] + .95 + lift[1])[1], a1 = 36, a4 = narrow ? -8 : 8, LX = Math.max(830, r1(R[4] + 24));
    function beyond(y) { return R[1] + a1 + (R[4] + a4 - R[1] - a1) * Math.max(0, Math.min(1, (y - head) / (foot - head))); }
    tiers.forEach(function (o, t) {
      var y = Y[t], mx = R[t];
      if (narrow) {
        var ry = ROW0 + t * ROW + (t > 2 ? 40 : 0);          // the five names take a line of their own
        o.label.setAttribute("x", 32); o.label.setAttribute("y", ry);
        o.lead.setAttribute("d", "M32 " + (ry + (t === 2 ? 65 : 25)) + " H724");
      } else {
        var from = t === 0 ? mx + 24 : t === 4 ? mx + 10 : beyond(y) + 48;
        o.label.setAttribute("x", LX); o.label.setAttribute("y", r1(y + 9));
        o.lead.setAttribute("d", LX - 14 - from > 16 ? "M" + r1(from) + " " + r1(y) + " H" + (LX - 14) : "");
      }
    });
    var wd = tiers[2].words, nx = [-1.48, -.74, 0, .74, 1.48];
    if (narrow) {                            // on a phone the names print beside their tier's own label, at reading size
      var end = 32;
      for (var j = 0; j < wd.length; j++) { end += wide(wd[j]); print(wd[j], end, ROW0 + 2 * ROW + 42); end += 30; }
      print(tiers[1].words[0], 724, ROW0 + ROW);
    } else {
      wd.forEach(function (w, i) { onFace(w, nx[i], T[2][0] + .90, 2); });
      onFace(tiers[1].words[0], 0, T[1][0] + .86, 1);
    }
    carved.forEach(function (c) { onFace(c[0], c[1], c[2], c[3], c[4]); });
    downP.setAttribute("d", "M" + r1(Lx[4] - a4) + " " + r1(foot) + " L" + r1(Lx[1] - a1) + " " + r1(head));
    upP.setAttribute("d", "M" + r1(R[1] + a1) + " " + r1(head) + " L" + r1(R[4] + a4) + " " + r1(foot));
    var d = pr(0, 0, (T[1][0] + T[1][1] + CAP[0] + lift[0] + lift[1]) / 2);
    for (var i = 0; i < daat.length; i++) { daat[i].setAttribute("cx", r1(d[0])); daat[i].setAttribute("cy", r1(d[1])); }
    saturn.setAttribute("transform", "translate(" + ((narrow ? 92 : 84) - 690) + " " + ((narrow ? 92 : 118) - 338) + ") ");
    var ey = pr(0, 0, CAP[0] + CAP[1] * .36 + lift[0]), ef = pr(0, -CAP[2] * .64, CAP[0] + CAP[1] * .36 + lift[0]);
    eyeG.setAttribute("transform", "translate(" + r1(ef[0] - 400) + " " + r1(ef[1] - 92) + ")");
  }

  // ─── the living part ───────────────────────────────────────────────────
  var sel = [0, 0, 0, 0, 0], leadS = 0, lamp = [-2, -6, 4], lampTo = [-2, -6, 4], lampOn = 0, lampWant = 0, born = 0, drop = [1, 1, 1, 1, 1], t0 = 0, last = 0, running = false, seen = false, ready = false;
  function pressed() {
    for (var t = 0; t < 5; t++) if (tiers[t].g.getAttribute("aria-pressed") === "true") return t;
    return -1;
  }
  function size() {
    var r = canvas.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (w && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
  }
  function ease(a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); }
  function step(now) {
    var dt = Math.min(.05, (now - last) / 1000 || .016), time = now / 1000, calm = calmQ.matches, p = pressed();
    last = now;
    if (calm) dt = 10;
    for (var t = 0; t < 5; t++) {
      sel[t] = ease(sel[t], t === p ? 1 : 0, 5, dt);
      // tiers fall into place once, base first; afterwards the ones above a chosen tier rise off it
      var k = calm ? 1 : Math.max(0, Math.min(1, (now - t0) / 1000 / 1.15 - (4 - t) * .17)); k = 1 - Math.pow(1 - k, 4);
      var want = p > t ? .17 : 0; drop[t] = ease(drop[t] === 1 ? 0 : drop[t], want, 6, dt);
      lift[t] = drop[t] + (1 - k) * (1.1 + (4 - t) * .55) + (t === 0 && !calm ? .035 * Math.sin(time * .55) : 0);
    }
    leadS = ease(leadS, p < 0 ? 0 : 1, 5, dt); born = ease(born, 1, 1.9, dt); lampOn = ease(lampOn, lampWant, 4, dt);
    for (var i = 0; i < 3; i++) lamp[i] = ease(lamp[i], lampTo[i], 9, dt);
    if (!dragging) { yawTo += vel * dt; vel *= Math.exp(-3 * dt); }
    var sway = calm || dragging ? 0 : .018 * Math.sin(time * .17);
    yaw = ease(yaw, yawTo + sway, 8, dt); nod = ease(nod, nodTo, 5, dt);
    for (t = 0; t < 5; t++) if (!calm) clock[t] += dt * (1 + .8 * sel[t]);       // a chosen tier quickens
    var all = fig.classList.contains("nn-eye-found");                             // the finished climb opens all four
    for (t = 0; t < 4; t++) {
      awake[t] = ease(awake[t], all || waked === t ? 1 : 0, 2.6, dt);
      var b1 = (time + t * 1.13) % 4.6, b2 = (time + t * 1.13) % 13.8, wink = calm ? 0 : Math.max(0, 1 - Math.abs(b1 - .13) / .13, b2 < 4.6 ? 1 - Math.abs(b1 - .42) / .12 : 0);
      opens[t] = awake[t] * (1 - .97 * wink);
    }
    draw(time); settle();
  }
  function attr(P, name, sz, stride, off) { var l = P.a[name]; if (l === undefined) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, sz, gl.FLOAT, false, stride, off); }
  function draw(time) {
    size(); view();
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    var capZ = CAP[0] + CAP[1] * .42 + lift[0];
    function glow(mode, at, w, h, power) {
      gl.useProgram(air.p); gl.bindBuffer(gl.ARRAY_BUFFER, qb); attr(air, "q", 4, 0, 0); gl.uniformMatrix4fv(air.u.M, false, Mx);
      gl.uniform3fv(air.u.at, at); gl.uniform2f(air.u.sz, w, h); gl.uniform3fv(air.u.rx, right); gl.uniform1f(air.u.mode, mode); gl.uniform1f(air.u.pow_, power * born); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.DEPTH_TEST); glow(0, [0, 0, capZ], 3.4, 3.4, .9 - .45 * leadS + .7 * sel[0]);
    gl.useProgram(main.p); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    attr(main, "p", 3, 48, 0); attr(main, "n", 3, 48, 12); attr(main, "uv", 2, 48, 24); attr(main, "k", 4, 48, 32);
    gl.uniformMatrix4fv(main.u.M, false, Mx); gl.uniform3fv(main.u.eye, eye); gl.uniform3fv(main.u.lamp, lamp); gl.uniform1f(main.u.lampOn, lampOn); gl.uniform1f(main.u.time, time); gl.uniform1f(main.u.born, born); gl.uniform1f(main.u.lead, leadS); gl.uniform4fv(main.u.opens, opens); gl.uniform4fv(main.u.wakes, awake);
    gl.uniform1fv(main.u.sel, sel); gl.uniform1fv(main.u.lift, lift);
    Object.keys(wanted).forEach(function (k, i) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[k]); gl.uniform1i(main.u[k], i); });
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.uniform1f(main.u.mir, -1); gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0);       // the floor gives the stone back, faintly
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1f(main.u.mir, 1); gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0);
    if (folk) {
      folk.pose(clock, lift, eye);
      folk.draw({ M: Mx, eye: eye, lamp: lamp, lampOn: lampOn, born: born, lead: leadS, sel: sel }, 1);
    }
    gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE);
    glow(1, [0, 0, 3.0], 4.6, 3.0, .75 - .35 * leadS + .5 * sel[0]);
    if (folk) { gl.disable(gl.DEPTH_TEST); folk.glow().forEach(function (g) { glow(0, g, .85, .85, .20 + .4 * sel[1]); }); }
    gl.disable(gl.DEPTH_TEST); glow(0, [0, 0, capZ], 1.5, 1.5, .16 + .5 * sel[0]); gl.enable(gl.DEPTH_TEST);
    gl.useProgram(dust.p); gl.bindBuffer(gl.ARRAY_BUFFER, db); attr(dust, "q", 4, 0, 0); gl.uniformMatrix4fv(dust.u.M, false, Mx); gl.uniform1f(dust.u.time, calmQ.matches ? 7 : time); gl.uniform1f(dust.u.px, canvas.height / 420); gl.drawArrays(gl.POINTS, 0, motes.length / 4);
    gl.depthMask(true);
  }
  function loop(now) { if (!running) return; step(now); requestAnimationFrame(loop); }
  function wake() {
    var go = ready && seen && !document.hidden;
    if (go && calmQ.matches) { running = false; requestAnimationFrame(step); return; }
    if (go && !running) { running = true; last = performance.now(); requestAnimationFrame(loop); }
    if (!go) running = false;
  }
  function nudge() { if (ready && calmQ.matches) requestAnimationFrame(step); }

  // ─── the hand: a lamp that follows, a drag that turns ──────────────────
  var dragging = false, clock = [0, 3, 3, 3, 3], awake = [0, 0, 0, 0], opens = [0, 0, 0, 0], waked = -1, px = 0, py = 0, lx = 0, moved = 0, vert_ = false;
  function lampAt(ev) {
    if (!ready) return;              // a touch before the stone stands would divide by a canvas of no width, and the light would stay NaN (black on phones) until a reload
    var r = canvas.getBoundingClientRect(), x = box[0] + (ev.clientX - r.left) / r.width * box[2], y = box[1] + (ev.clientY - r.top) / r.height * box[3];
    var c = pr(0, 0, 2.95), u = fig.classList.contains("nn-tall") ? UNIT_S : UNIT, dx = (x - c[0]) / u, dz = 2.95 + (c[1] - y) / u;
    var out = Math.max(.9, 4.1 - Math.max(0, dz) * .62) + .75;                              // keep it a hand's breadth off whichever tier it passes
    lampTo = [right[0] * dx - Math.sin(yaw) * out, right[1] * dx - Math.cos(yaw) * out, dz + .25];
  }
  fig.addEventListener("pointermove", function (ev) {
    if (dragging) {
      var d = ev.clientX - lx; lx = ev.clientX; moved += Math.abs(d);
      if (moved > 6) { yawTo += d * .0052; vel = vel * .6 + d * .0052 * 60 * .4; fig.classList.add("nn-turning"); }
    } else if (ev.pointerType === "mouse" && !calmQ.matches) nodTo = .15 + ((ev.clientY / window.innerHeight) - .5) * .07;
    lampAt(ev); lampWant = 1; nudge();
  });
  svg.addEventListener("pointerdown", function (ev) {
    if (ev.button) return;
    if (ev.target.closest && ev.target.closest(".nn-egg")) return;
    dragging = true; moved = 0; vel = 0; lx = ev.clientX; lampAt(ev); lampWant = 1;
  });
  function drop_() { dragging = false; setTimeout(function () { fig.classList.remove("nn-turning"); moved = 0; }, 0); }
  window.addEventListener("pointerup", drop_); window.addEventListener("pointercancel", drop_);
  svg.addEventListener("click", function (ev) { if (moved > 6) { ev.stopPropagation(); ev.preventDefault(); } }, true);   // a turn of the stone never counts as a press
  /* Each side of the gold hides a sleeping eye. A press wakes the one under the
     hand, and it alone stays open; arrow keys walk round the pyramid. */
  function wakeEye(x, y) {
    var best = 1e9, r = canvas.getBoundingClientRect();
    [[0, -1], [-1, 0], [1, 0], [0, 1]].forEach(function (o, i) {
      if (o[0] * eye[0] + o[1] * eye[1] < CAP[2] * 1.5) return;
      var p = pr(o[0] * .43, o[1] * .43, CAP[0] + .35 + lift[0]), sx = r.left + (p[0] - box[0]) / box[2] * r.width, sy = r.top + (p[1] - box[1]) / box[3] * r.height;
      var d = x === undefined ? -(o[0] * eye[0] + o[1] * eye[1]) : Math.hypot(sx - x, sy - y);
      if (d < best) { best = d; waked = i; }
    });
    nudge();
  }
  tiers[0].g.addEventListener("click", function (ev) { if (ready) { if (ev.detail) wakeEye(ev.clientX, ev.clientY); else wakeEye(); } });
  tiers[0].g.addEventListener("keydown", function (ev) { if (ready && (ev.key === "Enter" || ev.key === " ")) wakeEye(); });
  svg.addEventListener("keydown", function (ev) {
    var d = ev.key === "ArrowLeft" ? -1 : ev.key === "ArrowRight" ? 1 : 0; if (!d || !ready) return;
    ev.preventDefault(); vel = 0; yawTo += d * Math.PI / 4; nudge();
  });
  fig.addEventListener("pointerleave", function () { lampWant = 0; nodTo = .15; nudge(); });
  new MutationObserver(nudge).observe(fig, { attributes: true, subtree: true, attributeFilter: ["aria-pressed"] });

  /* A phone may take the graphics card back while the tab sleeps. It usually
     hands it over again on return, and the stone gets built afresh. If not,
     the drawn pyramid comes back exactly as the page wrote it: the stone had
     bent every outline to its own perspective. */
  var stay = 0, asWritten = null, KEEP = { "aria-pressed": 1, "class": 1 };
  function remember() {
    asWritten = [svg].concat([].slice.call(svg.querySelectorAll("*"))).map(function (el) {
      return { el: el, at: [].slice.call(el.attributes).map(function (a) { return [a.name, a.value]; }) };
    });
  }
  function undraw() {
    ready = running = false; canvas.remove(); fig.classList.remove("nn-3d", "nn-tall");
    asWritten.forEach(function (o) {
      [].slice.call(o.el.attributes).forEach(function (a) { if (!KEEP[a.name]) o.el.removeAttribute(a.name); });
      o.at.forEach(function (a) { if (!KEEP[a[0]]) o.el.setAttribute(a[0], a[1]); });
    });
  }
  function raise() {
    par = gl.getExtension("KHR_parallel_shader_compile"); aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    buffers();
    return Promise.all([compile(), load()]).then(function () { ready = true; wake(); });
  }

  // ─── arrival ───────────────────────────────────────────────────────────
  function start() {
    if (!openGL()) return;           // no WebGL: the drawn pyramid stays
    remember();
    buffers();
    Promise.all([compile(), load()]).then(function () {
      fig.insertBefore(canvas, svg); fig.classList.add("nn-3d"); frame();
      slimQ.addEventListener && slimQ.addEventListener("change", function () { if (!ready) return; frame(); requestAnimationFrame(step); });
      ready = true; t0 = performance.now(); last = t0;
      new IntersectionObserver(function (es) {
        var on = es[es.length - 1].isIntersecting;
        if (on && !seen && !start.shown) { start.shown = true; t0 = performance.now(); born = 0; }
        seen = on; wake();
      }, { threshold: .05 }).observe(fig);
    }).catch(function (e) { if (window.console) console.warn("nn-stone:", e && e.message); /* the drawn pyramid stays */ });
  }
  if (!window.IntersectionObserver || !window.Promise) return;
  var near = new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting) { near.disconnect(); start(); } }, { rootMargin: "600px 0px" });
  /* The planet takes the graphics card first; the stone asks once the page has
     loaded and gone quiet, so the two never queue behind each other. */
  function quiet() { setTimeout(function () { (window.requestIdleCallback || function (f) { setTimeout(f, 200); })(function () { near.observe(fig); }); }, 700); }
  if (document.readyState === "complete") quiet(); else window.addEventListener("load", quiet);
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("resize", function () { if (ready) requestAnimationFrame(step); });
  calmQ.addEventListener && calmQ.addEventListener("change", wake);
})();
