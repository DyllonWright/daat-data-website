/* ═══════════════════════════════════════════════════════════════════════════
   THE TOME, in the round
   ───────────────────────────────────────────────────────────────────────────
   A real book for the Transcripture cover: full-grain leather over boards,
   raised bands, worn gold leaf pressed into the grain, gilt edges, a silk
   ribbon. It tilts under the pointer, its light follows, a drag turns it all
   the way round, a hover cracks the board, and a click swings it open.

   Hand-written WebGL1, no libraries. The button, its name and its click stay
   in read-along.js; this file only paints over the CSS tome and hides it once
   the first frame lands. No WebGL: the CSS tome stays. Reduced motion: one
   still frame. It draws only while something moves and the canvas shows.

   The maps (assets/props/transcripture-*.webp) hold one channel each: gold
   tooling as a mask, leather as a height. Two lines of lettering carry live
   counts, so they get drawn into the masks here rather than baked.

   Nothing here may hold the page. A still of this same scene at rest
   (transcripture-poster.webp, set in read-along.css) shows from first paint;
   behind it the shaders build on the driver's own threads, and the mesh and
   maps go up in slices between frames. No status gets asked until the driver
   reports done, since asking early makes the page wait. The live book then
   replaces the still in one frame, from the same angle.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var cover = document.getElementById("cover"), stage = document.getElementById("tomeStage");
  if (!cover || !stage) { return; }
  var calm = matchMedia("(prefers-reduced-motion: reduce)");
  // the still holds the place while the real one loads, but never for long
  cover.classList.add("wait"); setTimeout(give, 12000);
  // taking off a class that already left still wakes the watcher below, forever
  function give() { if (cover.classList.contains("wait")) { cover.classList.remove("wait"); } }
  // work in short turns: each runs when the page has nothing better to do
  var turns = [], turning = false;
  function pump(d) {
    var t0 = performance.now();
    while (turns.length && performance.now() - t0 < 10) { turns.shift()(); }
    if (turns.length) { later(pump); } else { turning = false; }
  }
  function later(f) { if (window.requestIdleCallback) { requestIdleCallback(f, { timeout: 120 }); } else { setTimeout(f, 12); } }
  function turn(f) { turns.push(f); if (!turning) { turning = true; later(pump); } }
  // first paint comes before any of it
  (function hold(n) {
    if (n > 80 || performance.getEntriesByName("first-contentful-paint").length) { later(start); } else { setTimeout(function () { hold(n + 1); }, 40); }
  })(0);

  function start() {
  var canvas = document.createElement("canvas");
  canvas.className = "tome-gl"; canvas.setAttribute("aria-hidden", "true");
  var gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl || !gl.getExtension("OES_standard_derivatives")) { give(); return; }

  /* ── the binding: one unit to a hundred CSS pixels of the old cover ────── */
  var W = 4, H = 5.4, D = 1.9, TH = 0.16, HX = 0.0, HZ = D / 2 - TH;
  var V = [], I = [];
  function vert(p, n, u, v, mat, part) { V.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, mat, part); return V.length / 10 - 1; }
  // a grid of points; normals come from its own slope
  function grid(nu, nv, f, uvf, mat, part, flip) {
    var base = V.length / 10, e = 1e-3;
    for (var j = 0; j <= nv; j++) { for (var i = 0; i <= nu; i++) {
      var s = i / nu, t = j / nv, p = f(s, t);
      var a = f(Math.min(1, s + e), t), b = f(Math.max(0, s - e), t), c = f(s, Math.min(1, t + e)), d = f(s, Math.max(0, t - e));
      var x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      var n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = (Math.hypot(n[0], n[1], n[2]) || 1) * (flip ? -1 : 1);
      var uv = uvf(s, t, p); vert(p, [n[0] / l, n[1] / l, n[2] / l], uv[0], uv[1], mat, part);
    } }
    for (j = 0; j < nv; j++) { for (i = 0; i < nu; i++) {
      var k = base + j * (nu + 1) + i, m = k + nu + 1;
      I.push(k, k + 1, m, k + 1, m + 1, m);
    } }
  }
  // samples crowd the edges, where a board turns over
  function crowd(s) { return 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, s))); }
  function board(part, zIn, zOut, matOut, matIn) {
    var R = 0.075, dir = zOut > zIn ? 1 : -1;
    function drop(x, y) { // the turned edge, and the joint by the hinge
      var d = Math.min(x, W - x, y + H / 2, H / 2 - y), r = d < R ? R - Math.sqrt(Math.max(0, R * R - (R - d) * (R - d))) : 0;
      return r + 0.065 * Math.exp(-Math.pow((x - 0.21) / 0.075, 2)) - 0.012 * Math.exp(-Math.pow((x - 0.36) / 0.06, 2));
    }
    var xy = function (s, t) { return [crowd(s) * W, (crowd(t) - 0.5) * H]; };
    var uv = function (s, t, p) { return [p[0] / W, 0.5 - p[1] / H]; };
    grid(72, 40, function (s, t) { var q = xy(s, t); return [q[0], q[1], zOut - dir * drop(q[0], q[1])]; }, uv, matOut, part, dir < 0);
    grid(24, 24, function (s, t) { var q = xy(s, t); return [q[0], q[1], zIn + dir * Math.min(0.03, drop(q[0], q[1]) * 0.3)]; }, uv, matIn, part, dir > 0);
    // the four sides
    var per = [[0, -H / 2, 1, 0, W], [W, -H / 2, 0, 1, H], [W, H / 2, -1, 0, W], [0, H / 2, 0, -1, H]];
    per.forEach(function (e) {
      grid(2, 1, function (s, t) { return [e[0] + e[2] * e[4] * s, e[1] + e[3] * e[4] * s, zIn + (zOut - dir * R - zIn) * t]; },
        function (s, t) { return [s * e[4] / W, t * 0.03]; }, 2, part, dir < 0);
    });
  }
  turn(function () { board(1, HZ, D / 2, 0, 4); });
  turn(function () { board(0, -HZ, -D / 2, 2, 4); });

  // the spine: rounded, five raised bands' worth of cord under the skin, caps turned in
  var BANDS = [900, 1440, 1980, 2520].map(function (y) { return H / 2 - y / 3240 * H; });
  turn(function () { grid(44, 220, function (s, t) {
    var a = -Math.PI / 2 + Math.PI * s, y = (t - 0.5) * (H + 0.02);
    var out = 0.31, half = D / 2 - 0.015, k = 0;
    BANDS.forEach(function (b) { var d = Math.abs(y - b) / 0.085; k += 0.078 * Math.pow(Math.max(0, 1 - d * d), 0.6) + 0.02 * Math.exp(-d * d * 0.35); });
    var cap = Math.max(0, (Math.abs(y) - (H / 2 - 0.13)) / 0.14); k -= 0.11 * cap * cap * cap; k += 0.03 * Math.exp(-Math.pow((Math.abs(y) - H / 2 + 0.17) / 0.06, 2));
    var ease = Math.pow(Math.cos(a), 0.72);
    return [0.03 - (out + k) * ease, y, Math.sin(a) * (half + k * 0.25 * ease)];
  }, function (s, t) { return [s, 1 - t]; }, 1, 0, true); });

  // the text block: a hollow at the fore edge, flat head and tail
  var ZP = HZ - 0.002, PX = 3.86, PY = H / 2 - 0.1;
  function fore(z) { return PX - 0.17 * (1 - Math.pow(z / ZP, 2)); }
  turn(function () {
  grid(24, 2, function (s, t) { var z = ZP - 2 * ZP * s; return [fore(z), (t - 0.5) * 2 * PY, z]; }, function (s, t) { return [s, t]; }, 3, 0);
  [1, -1].forEach(function (d) {
    grid(24, 16, function (s, t) { var z = -ZP + 2 * ZP * t; return [0.02 + (fore(z) - 0.02) * s, d * PY, z]; }, function (s, t) { return [t, s]; }, 3.2, 0, d > 0);
    // a headband of red and gold silk
    grid(40, 8, function (s, t) { var z = (s - 0.5) * 2 * (ZP - 0.02), a = t * Math.PI; return [0.02 - 0.22 * Math.sqrt(Math.max(0, 1 - z * z / (ZP * ZP))) + 0.06 * Math.cos(a), d * (PY + 0.055 * Math.sin(a)), z]; }, function (s, t) { return [s, t]; }, 7, 0, d < 0);
  });
  grid(1, 1, function (s, t) { return [s * PX, (t - 0.5) * 2 * PY, ZP + 0.001]; }, function (s, t) { return [s, 1 - t]; }, 5, 0);
  // seven leaves that follow the board over
  for (var lf = 0; lf < 7; lf++) { grid(16, 1, function (s, t) { return [s * (PX - 0.02), (t - 0.5) * 2 * PY, 0]; }, function (s, t) { return [s, 1 - t]; }, 8, 10 + lf); }
  // the ribbon, out of the tail
  grid(6, 26, function (s, t) { return [2.35 + (s - 0.5) * 0.15, -PY + 0.1 - t * 0.74, 0.08]; }, function (s, t) { return [s, t]; }, 6, 2);
  });

  /* ── shaders ───────────────────────────────────────────────────────────── */
  var VS = "attribute vec3 aP,aN;attribute vec4 aX;uniform mat4 uMVP;uniform mat3 uR;uniform float uBoard,uLeaf,uSway;" +
    "varying vec3 vN,vP,vL;varying vec2 vU;varying float vM,vT;" +
    "void main(){vec3 p=aP,n=aN;float part=aX.w;vT=0.;" +
    " if(part>.5&&part<1.5){float c=cos(uBoard),s=sin(uBoard);vec2 q=p.xz-vec2(0.," + HZ.toFixed(3) + ");p.xz=vec2(q.x*c-q.y*s,q.x*s+q.y*c)+vec2(0.," + HZ.toFixed(3) + ");n.xz=vec2(n.x*c-n.z*s,n.x*s+n.z*c);vT=uBoard;}" +
    " if(part>1.5&&part<2.5){float t=aX.y;p.x+=sin(t*3.2)*.05+uSway*t*t*.55+.10*t*t;p.z+=sin(t*4.+.6)*.07+.22*t*t;n=normalize(vec3(-.35+aX.x*.7,.2,1.));}" +
    " if(part>9.5){float i=part-10.;float t=clamp(uLeaf*1.9-i*.13-.12,0.,1.);t=t*t*(3.-2.*t);float a=t*(2.90-i*.014);float s=aX.x;float bend=sin(t*3.1416)*.95;" +
    "  float ang=a-bend*s*s*.9+bend*.25;float r=p.x;p.x=cos(ang)*r;p.z=" + (ZP + 0.004).toFixed(4) + "+(7.-i)*.004+sin(ang)*r;n=vec3(-sin(ang),0.,cos(ang));if(uLeaf<.02)p*=0.;vT=t;}" +
    " vM=aX.z;vU=aX.xy;vL=p;vN=uR*n;vec4 w=uMVP*vec4(p,1.);vP=uR*p;gl_Position=w;}";
  var FS = "#extension GL_OES_standard_derivatives : enable\nprecision highp float;" +
    "varying vec3 vN,vP,vL;varying vec2 vU;varying float vM,vT;uniform sampler2D uCover,uSpine,uLeather,uPage;uniform vec3 uKey,uEye;uniform float uBoard,uOpen;uniform vec2 uPool;float gPool;" +
    "float sq(float x){return x*x;}" +
    "float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}" +
    "float noise(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}" +
    "float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+vec2(11.3,7.7);a*=.5;}return s;}" +
    /* the room the book hangs in: a tall warm window upper left, the planet's lit air below, a cool sliver behind */
    "vec3 env(vec3 r,float ro){vec3 c=vec3(.010,.010,.013);" +
    " float b=.20+ro*.9;vec3 k=normalize(uKey);float w=dot(r,k);vec3 t1=normalize(cross(vec3(0.,1.,0.),k)),t2=cross(k,t1);vec2 q=vec2(dot(r,t1),dot(r,t2)*.62);" +
    " c+=vec3(1.,.88,.68)*(4.4/(1.+ro*3.4))*mix(.10,1.,gPool)*smoothstep(.36+b,.36-b*.6,max(abs(q.x),abs(q.y)))*smoothstep(-.1,.3,w);" +
    " c+=vec3(1.,.80,.52)*(.85/(1.+ro))*exp(-sq((r.y+.34)/(.13+ro*.55)));" +
    " c+=vec3(.50,.40,.26)*.20*smoothstep(.05+ro*.4,-.9,r.y);" +
    " c+=vec3(.95,.84,.62)*(0.)+vec3(.46,.62,.95)*(1.1/(1.+ro*4.))*smoothstep(.80-ro*.5,.97,dot(r,normalize(vec3(.94,.18,-.18))));" +
    " c+=vec3(1.,.86,.62)*.62*mix(.2,1.,gPool)*smoothstep(.55-ro*.6,1.,r.y);" +
    " return c;}" +
    "float ggx(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d);}" +
    "vec3 bumpN(vec3 N,float h,float s){vec3 dx=dFdx(vP),dy=dFdy(vP);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);vec3 g=sign(det)*(hx*r1+hy*r2);return normalize(abs(det)*N-s*g);}" +
    "vec3 bump3(vec3 N,float h,float hx,float hy){vec3 dx=dFdx(vP),dy=dFdy(vP);vec3 r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);vec3 g=sign(det)*((hx-h)*r1+(hy-h)*r2);return normalize(abs(det)*N-g);}" +
    "float tool(vec2 u,bool cv,bool sp,float b){return cv?texture2D(uCover,u,b).r:sp?texture2D(uSpine,vec2((u.x-.535)*1.34+.5,u.y),b).r:0.;}" +
    "float skin(vec2 u,vec2 k,bool cv,bool sp){float so=tool(u,cv,sp,1.6);return texture2D(uLeather,u*k*.62).r*.017*(1.-.8*so)-so*.013;}" +
    "vec3 light(vec3 N,vec3 E,vec3 alb,float ro,float met,float ao,float spec){vec3 L=normalize(uKey);vec3 F0=mix(vec3(.04)*spec,alb,met);float nv=max(dot(N,E),.02);" +
    " vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);vec3 h=normalize(L+E);float nl=max(dot(N,L),0.);float a=ro*ro;" +
    " vec3 dif=alb*(1.-met)*(nl*vec3(1.,.86,.64)*2.75*gPool+vec3(.050,.060,.095)*(.6+.4*N.y)+vec3(.46,.33,.17)*max(-N.y*.8+.10,0.)*.6+vec3(.42,.58,.95)*.34*pow(max(dot(N,normalize(vec3(.94,.1,-.1))),0.),1.5));" +
    " vec3 sp=env(reflect(-E,N),ro)*F+F*min(ggx(max(dot(N,h),0.),max(a,.02)),12.)*nl*.6*gPool*vec3(1.,.90,.72);" +
    " return dif*ao+sp*mix(ao,1.,.25);}" +
    "vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}" +
    "void main(){vec2 sp0=(vP-uEye).xy-uPool;gPool=exp(-dot(sp0*vec2(1.,.82),sp0*vec2(1.,.82))/mix(5.6,26.,uOpen));gPool=.07+.93*gPool;vec3 N=normalize(vN);vec3 E=normalize(uEye-vP);if(dot(N,E)<0.)N=-N;vec3 col;float ao=1.,alpha=1.;" +
    " if(vM<2.5){" + // leather, with or without tooling
    "  bool sp=vM>.5&&vM<1.5,cv=vM<.5;vec2 k=sp?vec2(2.5,5.4):vec2(4.,5.4);vec2 lu=vU*k;" +
    "  float g=0.,soft=0.;g=tool(vU,cv,sp,-.6);soft=tool(vU,cv,sp,3.);" +
    "  float lh=texture2D(uLeather,lu*.62).r;float big=fbm(lu*1.1+3.);float mid=fbm(lu*5.+9.);" +
    // where hands go: corners, edges and the crown of each band
    "  float ex=cv||vM>1.5?min(min(vU.x*4.,(1.-vU.x)*4.),min(vU.y,1.-vU.y)*5.4):min(vU.y,1.-vU.y)*5.4;float wear=smoothstep(.22,.0,ex)*.9;" +
    "  float band=0.;if(sp){float y=vU.y*3240.;for(int i=0;i<4;i++)band+=smoothstep(46.,8.,abs(y-900.-540.*float(i)));wear+=band*.55*smoothstep(.15,.5,sin(vU.x*3.1416));}" +
    "  if(cv){vec2 c=abs(vU-.5)*vec2(4.,5.4);wear+=.7*smoothstep(.75,.0,length(c-vec2(2.,2.7)));wear+=.35*smoothstep(.5,.0,distance(vU*vec2(4.,5.4),vec2(3.75,2.9)));}" +
    // the blind-pressed lattice behind the words
    "  float bl=0.;if(cv){vec2 q=vU*vec2(2400.,3240.);vec2 c=q-vec2(1260.,1300.);float inA=step(abs(c.x),606.)*(c.y>0.?step(q.y,2640.):step(length(c),604.));vec2 d=vec2(q.x+q.y,q.x-q.y)/74.;vec2 f=abs(fract(d)-.5);bl=inA*max(smoothstep(.055,.02,min(.5-f.x,.5-f.y)),smoothstep(.13,.07,length(f)))*(1.-smoothstep(.02,.18,soft));}" +
    "  float quiet=cv?smoothstep(640.,560.,abs(vU.x*2400.-1260.))*smoothstep(900.,960.,vU.y*3240.):sp?smoothstep(.5,.36,abs(vU.x-.5)):0.;quiet=max(quiet,cv?smoothstep(2780.,2800.,vU.y*3240.)*smoothstep(2930.,2915.,vU.y*3240.):0.);float worn=smoothstep(.82,.62,mid+.16*(1.-lh)+.34*wear+.10*(big-.4)-.17*quiet);float gold=g*worn;gold*=.55+.45*smoothstep(.05,.28,lh);" +
    "  vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 Nb=bump3(N,skin(vU,k,cv,sp),skin(vU+ux,k,cv,sp),skin(vU+uy,k,cv,sp));" +
    "  vec3 deep=vec3(.026,.0072,.0036),tan_=vec3(.115,.036,.0145);vec3 alb=mix(deep,tan_,clamp(.18+.75*(big-.28)+.32*(lh-.5)+.55*wear*mid,0.,1.));" +
    "  alb*=.55+.6*smoothstep(.05,.6,lh);alb=mix(alb,vec3(.20,.088,.040),wear*smoothstep(.45,.78,mid+lh*.2)*.6);alb*=1.-.55*smoothstep(.05,.5,soft)*(1.-g);alb*=1.-.45*bl;" +
    "  ao=.62+.38*smoothstep(.0,.5,lh);if(cv||vM>1.5)ao*=1.-.55*exp(-sq((vU.x*4.-.21)/.07));if(sp){ao*=.35+.65*smoothstep(0.,.16,min(vU.x,1.-vU.x));ao*=1.-.35*smoothstep(80.,50.,0.);}" +
    "  float ro=mix(.50,.30,wear*.7)+.16*(mid-.5)-.06*lh;vec3 le=light(Nb,E,alb,clamp(ro,.2,.8),0.,ao,1.5);" +
    "  vec3 au=mix(vec3(1.,.66,.25),vec3(1.,.80,.44),mid);float gr=.24+.22*fbm(lu*26.)+.12*wear;vec3 gd=light(normalize(mix(N,Nb,.75)),E,au,gr,1.,.9,1.);gd+=au*.035;" +
    "  col=mix(le,gd,gold);" +
    " }else if(vM<3.5){" + // gilt edges: leaves stacked in their thousands, burnished
    "  float z=vM<3.1?vU.x:vU.x;float along=vM<3.1?vU.y*5.:vU.y*4.;float fz=fwidth(z);float l=mix(.5,noise(vec2(z*260.,along*.7)),smoothstep(.008,.002,fz))*.45+mix(.5,noise(vec2(z*90.,along*.35)),smoothstep(.02,.005,fz))*.55;float sig=smoothstep(.0,.12,abs(fract(z*16.+.05*noise(vec2(along,2.)))-.5));" +
    "  vec3 T=normalize(dFdx(vP)*dFdy(z)-dFdy(vP)*dFdx(z)+1e-6);vec3 Zd=normalize(cross(N,T));vec3 Nb=normalize(N+Zd*((l-.5)*.55+(1.-sig)*.18));float rub=smoothstep(.50,.78,fbm(vec2(along*1.4,z*5.)));vec3 au=mix(vec3(1.,.70,.29),vec3(.72,.46,.22),rub*.65);" +
    "  ao=smoothstep(0.,.10,z)*smoothstep(0.,.10,1.-z);ao=.22+.78*ao;if(vM>3.1)ao*=.35+.65*smoothstep(0.,.10,vU.y);else ao*=.5+.5*smoothstep(0.,.04,min(vU.y,1.-vU.y));" +
    "  col=light(Nb,E,au,.30+.24*l+.2*rub,.92,ao,1.)*(.55+.45*ao);" +
    " }else if(vM<4.5){" + // marbled endpaper, combed
    "  vec2 q=vU*vec2(4.,5.4);q.x+=.22*sin(q.y*3.1+1.6*fbm(q*1.3));vec2 w=vec2(fbm(q*1.5),fbm(q*1.5+9.));float m=fbm(q*1.7+w*2.6);float s=fract(m*7.+.2*w.x);" +
    "  vec3 a=vec3(.20,.018,.016),b=vec3(.020,.045,.085),c=vec3(.62,.42,.16),d=vec3(.60,.50,.36);float w2=clamp(fwidth(m)*9.,.02,.2);col=mix(a,b,smoothstep(.34-w2,.34+w2,s));col=mix(col,c,smoothstep(.60-w2,.60+w2,s));col=mix(col,d,smoothstep(.70-w2,.70+w2,s));col=mix(col,a*.6,smoothstep(.82-w2,.82+w2,s));col=mix(col,a,smoothstep(1.-w2*2.,1.,s));col*=.62;" +
    "  float ed=min(min(vU.x*4.,(1.-vU.x)*4.),min(vU.y,1.-vU.y)*5.4);float turn=smoothstep(.17,.15,ed);col=mix(col,vec3(.085,.026,.012),turn);col=light(bumpN(N,smoothstep(.15,.19,ed)*.01+turn*texture2D(uLeather,vU*vec2(2.5,3.3)).r*.012,1.),E,col,.42,0.,mix(.35,1.,smoothstep(.1,1.2,uBoard)),1.);" +
    " }else if(vM<5.5||vM>7.5){" + // paper, and the title leaf
    "  vec2 q=vU*vec2(3.86,5.2);float f=fbm(q*vec2(22.,3.))*.5+fbm(q*vec2(3.,26.))*.5;float st=fbm(q*.9+4.);vec3 alb=mix(vec3(.30,.175,.075),vec3(.43,.27,.125),st+.35*(f-.5));" +
    "  float ed=min(min(vU.x*3.86+.2,(1.-vU.x)*3.86),min(vU.y,1.-vU.y)*5.2);alb*=.72+.28*smoothstep(0.,.55,ed+.25*(st-.5));float ink=vM<5.5?texture2D(uPage,vU).r:0.;alb=mix(alb,vec3(.045,.018,.008),ink*.88);" +
    "  ao=mix(.25,1.,smoothstep(.0,.9,vU.x*3.86));float sh=vM<5.5?smoothstep(.15,1.5,uBoard):1.;col=light(bumpN(N,f*.006,1.),E,alb,.75,0.,ao*mix(.18,1.,sh),.7);if(vM>7.5)col+=alb*vec3(1.,.80,.50)*.42*(1.-dot(N,E)*.6);if(vM<5.5)col*=mix(.2,1.,sh);" +
    " }else if(vM<6.5){" + // silk
    "  if(vU.y>.93+.07*abs(vU.x-.5)*2.-.0)discard;float th=sin(vU.x*190.)*.5+.5;vec3 alb=mix(vec3(.30,.016,.012),vec3(.55,.045,.028),th*.5+.35*noise(vU*vec2(40.,9.)));col=light(bumpN(N,th*.0012,1.),E,alb,.36,0.,.85,2.4);col*=.45+.55*smoothstep(.02,.2,vU.y);" +
    " }else{float st=step(.5,fract(vU.x*26.));vec3 alb=mix(vec3(.40,.028,.018),vec3(.70,.46,.16),st);col=light(bumpN(N,abs(fract(vU.x*26.*2.)-.5)*.03,1.),E,alb,.45,0.,.8,1.6);}" +
    " col=aces(col*1.12);col=pow(col,vec3(1./2.2));gl_FragColor=vec4(col,1.);}";

  // every question to the driver comes before the build: one asked after it would wait for the whole build
  var par = gl.getExtension("KHR_parallel_shader_compile"), aniso = gl.getExtension("EXT_texture_filter_anisotropic"), pr = gl.createProgram(), U = {};
  [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (q) {
    var o = gl.createShader(q[0]); gl.shaderSource(o, q[1]); gl.compileShader(o); gl.attachShader(pr, o);
  });
  gl.linkProgram(pr);
  // without the extension, give the driver a fair while before asking
  var asked = performance.now();
  var built = new Promise(function (ok, no) {
    (function look() {
      if (par ? !gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR) : performance.now() - asked < 2500) { setTimeout(look, 50); return; }
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn("tome: " + gl.getProgramInfoLog(pr)); no(); return; }
      ok();
    })();
  });

  /* ── maps ──────────────────────────────────────────────────────────────── */
  // decoded off the page's thread where the browser can
  function load(src) {
    if (window.createImageBitmap && window.fetch) { return fetch(src).then(function (a) { if (!a.ok) { throw 0; } return a.blob(); }).then(function (b) { return createImageBitmap(b); }); }
    return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; });
  }
  // a map goes up in bands, one to a turn; `press` adds the live lettering last
  function upload(unit, pic, repeat, press) {
    var tex = gl.createTexture(), L = gl.LUMINANCE, B = gl.UNSIGNED_BYTE, band = 256, cut = document.createElement("canvas"), g = cut.getContext("2d", { willReadFrequently: true });
    cut.width = pic.width; cut.height = band;
    function on() { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); }
    turn(function () { on(); gl.texImage2D(gl.TEXTURE_2D, 0, L, pic.width, pic.height, 0, L, B, null); });
    for (var y = 0; y < pic.height; y += band) { (function (y) {
      turn(function () {
        var h = Math.min(band, pic.height - y); if (cut.height !== h) { cut.height = h; }
        g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(pic, 0, -y); if (press) { g.translate(0, -y); press(g); }
        on(); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, L, B, cut);
      });
    })(y); }
    turn(function () {
      on(); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      var w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
      if (aniso) { gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
    });
  }
  // the live counts, pressed into the mask in the spot the tooling leaves for them
  function letter(pic, max, txt, x, y, size, space, sw, shh) {
    return function (g) {
      g.scale(pic.width / sw, pic.height / shh); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = "700 " + size + 'px "Cormorant Garamond", Georgia, serif'; if ("letterSpacing" in g) { g.letterSpacing = space + "px"; }
      var m = g.measureText(txt).width; if (m > max) { g.translate(x, 0); g.scale(max / m, 1); g.translate(-x, 0); }
      g.fillText(txt, x + space / 2, y);
    };
  }
  var count = function (id) { var n = document.getElementById(id); return n ? n.textContent.trim() : ""; };
  var P = "assets/props/transcripture-";
  var fonts = document.fonts ? Promise.all([document.fonts.load('700 90px "Cormorant Garamond"')]).catch(function () {}) : Promise.resolve();
  Promise.all([load(P + "cover.webp"), load(P + "spine.webp"), load(P + "leather.webp"), load(P + "page.webp"), fonts, built]).then(function (m) {
    upload(0, m[0], false, letter(m[0], 1340, count("cover-count"), 1260, 2861, 88, 15, 2400, 3240));
    upload(1, m[1], false, letter(m[1], 900, count("spine-count"), 690, 2255, 110, 16, 1380, 3240));
    upload(2, m[2], true); upload(3, m[3]);
  }).then(function () {
    turn(function () {
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
      [["aP", 3, 0], ["aN", 3, 12], ["aX", 4, 24]].forEach(function (a) { var l = gl.getAttribLocation(pr, a[0]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, a[1], gl.FLOAT, false, 40, a[2]); });
      ["uMVP", "uR", "uBoard", "uLeaf", "uSway", "uCover", "uSpine", "uLeather", "uPage", "uKey", "uEye", "uOpen", "uPool"].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      gl.enable(gl.DEPTH_TEST);
      gl.uniform1i(U.uCover, 0); gl.uniform1i(U.uSpine, 1); gl.uniform1i(U.uLeather, 2); gl.uniform1i(U.uPage, 3);
      canvas.addEventListener("webglcontextlost", function () { ready = false; cover.classList.remove("gl"); canvas.remove(); });
    });
    // a warm-up frame nobody sees, then the swap once the driver has drawn it
    turn(function () { size(); ready = true; draw(); });
    turn(take);
  }).catch(give);
  function take() {
    // opened while the still stood: the CSS tome plays that one out
    if (cover.classList.contains("opening")) { setTimeout(take, 400); return; }
    cover.appendChild(canvas); draw(); cover.classList.add("gl"); give(); wake();
  }

  /* ── the hand on it: springs, not tweens ──────────────────────────────── */
  var ready = false, running = false, seen = true, last = 0;
  var REST = { yaw: 0.66, pitch: 0.17 };
  function spring(v, k, d) { return { x: v, v: 0, to: v, k: k, d: d }; }
  var yaw = spring(REST.yaw, 70, 11), pitch = spring(REST.pitch, 70, 12), lx = spring(0, 60, 13), ly = spring(0, 60, 13), crack = spring(0, 90, 13), sway = spring(0, 60, 5), zoom = spring(0, 60, 15);
  var all = [yaw, pitch, lx, ly, crack, sway, zoom], open = null, drag = null, spun = 0;

  function size() {
    var d = Math.min(window.devicePixelRatio || 1, 2) * Math.min(1.25, parseFloat(getComputedStyle(cover).getPropertyValue("--sc")) || 1);
    var w = Math.round(1200 * d), h = Math.round(860 * d); if (canvas.width !== w) { canvas.width = w; canvas.height = h; }
  }
  var ease = function (t) { t = Math.max(0, Math.min(1, t)); return t * t * t * (t * (6 * t - 15) + 10); };
  function draw() {
    if (!ready) { return; }
    var o = open === null ? 0 : open, y = yaw.x * (1 - ease(o * 1.5)), p = pitch.x + (0.30 - pitch.x) * ease(o * 1.3);
    var cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p);
    // yaw, then pitch; row by row
    var R = [cy, 0, sy, sp * sy, cp, -sp * cy, -cp * sy, sp, cp * cy];
    var far = 17 - 0.7 * zoom.x + 5.2 * ease(o * 1.4), f = 2 * 17 / 8.6, asp = canvas.width / canvas.height, n = 4, z = 40;
    var cx = (-W / 2 + 0.12) * (1 - ease((o - 0.12) * 1.25)), tx = [R[0] * cx, R[3] * cx, R[6] * cx - far];
    // weight on one corner: the book leans one way while it turns the other
    var ro = -0.05 * (1 - ease(o * 1.5)), cr = Math.cos(ro), sr = Math.sin(ro);
    for (var q = 0; q < 3; q++) { var u0 = R[q], u1 = R[3 + q]; R[q] = cr * u0 - sr * u1; R[3 + q] = sr * u0 + cr * u1; }
    tx = [R[0] * cx, R[3] * cx, R[6] * cx - far];
    var M = [f / asp * R[0], f * R[3], 0, 0, f / asp * R[1], f * R[4], 0, 0, f / asp * R[2], f * R[5], 0, 0, f / asp * tx[0], f * tx[1], 0, 0];
    var A = (z + n) / (n - z), B = 2 * z * n / (n - z);
    M[2] = A * R[6]; M[6] = A * R[7]; M[10] = A * R[8]; M[14] = A * tx[2] + B; M[3] = -R[6]; M[7] = -R[7]; M[11] = -R[8]; M[15] = -tx[2];
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U.uMVP, false, M); gl.uniformMatrix3fv(U.uR, false, [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]);
    gl.uniform3f(U.uEye, -tx[0], -tx[1], -tx[2]); gl.uniform3f(U.uKey, -0.52 + lx.x * 0.75, 0.60 + ly.x * 0.45, 0.72);
    gl.uniform2f(U.uPool, -0.75 + lx.x * 1.5, 0.95 + ly.x * 1.2); gl.uniform1f(U.uOpen, ease(o * 1.6));
    gl.uniform1f(U.uBoard, crack.x * 0.15 + ease(o * 1.12) * 3.02); gl.uniform1f(U.uLeaf, Math.max(0, (o - 0.22) / 0.78)); gl.uniform1f(U.uSway, sway.x);
    gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0);
  }
  function frame(t) {
    if (!seen || document.hidden) { running = false; return; }
    var dt = Math.max(0, Math.min(0.032, (t - last) / 1000)), busy = false; last = t;
    var before = yaw.x;
    for (var k = 0; k < 2; k++) { all.forEach(function (s) { s.v += ((s.to - s.x) * s.k - s.v * s.d) * dt / 2; s.x += s.v * dt / 2; if (Math.abs(s.v) > 8e-4 || Math.abs(s.to - s.x) > 4e-4) { busy = true; } }); }
    sway.v -= (yaw.x - before) * 9;
    if (open !== null && open < 1) { open = Math.min(1, open + dt / 1.55); busy = true; }
    draw();
    if (busy || drag) { requestAnimationFrame(frame); } else { running = false; }
  }
  function wake() { if (!running && ready && seen && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

  if ("IntersectionObserver" in window) { new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; wake(); }).observe(canvas); }
  document.addEventListener("visibilitychange", wake);
  addEventListener("resize", function () { if (ready) { setTimeout(function () { size(); draw(); }, 0); } });
  var shut = function () { return open === null && !calm.matches; };

  // left alone, the light itself wanders: every so often it crosses the gold and comes back
  function wander() {
    setTimeout(wander, 11000 + Math.random() * 9000);
    if (!shut() || drag || !seen || document.hidden || lx.to !== 0) { return; }
    lx.k = 2.2; lx.d = 2.6; lx.to = 0.85; wake();
    setTimeout(function () { if (lx.to === 0.85) { lx.to = 0; wake(); } setTimeout(function () { lx.k = 60; lx.d = 13; }, 4200); }, 4500);
  }
  setTimeout(wander, 5200);

  // the pointer anywhere near tilts it; a light touch, never a chase
  stage.parentElement.addEventListener("pointermove", function (e) {
    if (!shut() || drag || e.pointerType === "touch") { return; }
    var r = cover.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 620)), y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / 420));
    yaw.to = spun + REST.yaw + x * 0.42; pitch.to = REST.pitch + y * 0.20; lx.k = 60; lx.d = 13; lx.to = x; ly.to = -y; wake();
  });
  stage.parentElement.addEventListener("pointerleave", function () { if (!shut() || drag) { return; } yaw.to = spun + REST.yaw; pitch.to = REST.pitch; lx.to = ly.to = 0; wake(); });
  function near(on) { if (!shut()) { return; } crack.to = on ? 1 : 0; zoom.to = on ? 1 : 0; wake(); }
  cover.addEventListener("pointerenter", function (e) { if (e.pointerType !== "touch") { near(true); } });
  cover.addEventListener("pointerleave", function () { near(false); });
  cover.addEventListener("focus", function () { if (cover.matches(":focus-visible")) { near(true); } });
  cover.addEventListener("blur", function () { near(false); });

  // take hold and turn it over; let go and it swings to the nearest face
  cover.addEventListener("pointerdown", function (e) { if (!shut() || e.button) { return; } drag = { x: e.clientX, y: e.clientY, yaw: yaw.x, pitch: pitch.x, moved: 0 }; });
  addEventListener("pointermove", function (e) {
    if (!drag) { return; }
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx));
    if (drag.moved < 6) { return; }
    cover.classList.add("held"); crack.to = 0; yaw.to = drag.yaw + dx * 0.0095; pitch.to = Math.max(-0.5, Math.min(0.7, drag.pitch + dy * 0.004)); wake();
  });
  function drop() {
    if (!drag) { return; }
    var m = drag.moved; drag = null; cover.classList.remove("held");
    if (m >= 6) { spun = Math.round((yaw.x + yaw.v * 0.12 - REST.yaw) / (2 * Math.PI)) * 2 * Math.PI; yaw.to = spun + REST.yaw; pitch.to = REST.pitch; swallow = true; setTimeout(function () { swallow = false; }, 60); }
    wake();
  }
  var swallow = false;
  addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
  cover.addEventListener("click", function (e) { if (swallow) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

  // read-along.js owns the opening: it puts .opening on the button and takes it off
  new MutationObserver(function () {
    var on = cover.classList.contains("opening");
    if (on && !cover.classList.contains("gl")) { give(); return; }
    if (on && open === null) { yaw.x -= spun; yaw.to = REST.yaw; spun = 0; open = 0; crack.to = 0; lx.to = ly.to = 0; wake(); }
    if (!on && open !== null && stage.hidden) { open = null; near(false); yaw.x = yaw.to = REST.yaw; pitch.x = pitch.to = REST.pitch; }
  }).observe(cover, { attributes: true, attributeFilter: ["class"] });
  new MutationObserver(function () { if (!stage.hidden) { open = cover.classList.contains("opening") ? open : null; draw(); wake(); } }).observe(stage, { attributes: true, attributeFilter: ["hidden"] });
  window.__tome = { set: function (o) { open = o; draw(); }, still: function () { draw(); return canvas.toDataURL("image/png"); }, yaw: function (a, b) { yaw.x = yaw.to = a; pitch.x = pitch.to = b; draw(); } };
  }
})();
