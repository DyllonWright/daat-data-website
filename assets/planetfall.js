/* ═══════════════════════════════════════════════════════════════════════════
   PLANETFALL
   ───────────────────────────────────────────────────────────────────────────
   The hub shows twelve bodies from far off. Each project page opens in orbit
   around its own: the visitor falls out of the dark, the stars stretch, and
   the world the hub drew as a marble fills the window.

   One fragment shader, no libraries, no build step. The surface maps in
   assets/worlds/ start from the hub's own, enlarged four times (Exodus alone
   gets drawn from scratch, as waves crossing a sphere). Phones take the
   -small files.

   <body data-world="techne"> picks the world. No WebGL, no canvas: the page
   then reads exactly as it did before this file existed.

   Cost: one triangle. Nothing draws while the canvas sits off screen or the
   tab hides, a slow machine drops resolution rather than frames, and reduced
   motion gets one still frame with no arrival.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var slug = document.body.getAttribute("data-world");
  if (!slug) { return; }

  /* at / small: where the world stands. x runs -1 to 1 across the window, y
     runs -1 to 1 up it, r counts half-window-heights.
     sun: the light's direction, x right, y up, z toward the visitor.
     air: the atmosphere's colour. turn: radians a second.
     gloss: wet glint. lamps: copper that glows after dark. cloud: weather.
     life: what moves on the dark side: 1 towns, 2 aurora, 3 lightning.
     ring: Saturn's. flip: hangs upside down. */
  var WORLDS = {
    "transcripture":  { at: [0, -2.02, 2.0], small: [0, -2.15, 1.9], sun: [-0.42, 0.62, 0.62], air: [1.0, 0.80, 0.50], tilt: 0.12 },
    "poetry":         { at: [0.52, -0.30, 1.12], small: [0.72, 0.02, 0.66], sun: [0.78, 0.50, 0.24], air: [0.55, 0.95, 0.62], life: 2, tilt: 0.18, cloud: 0.5, from: -1.35 },
    "exit-interview": { at: [0.60, 0.14, 0.74], small: [0.72, 0.02, 0.66], sun: [0.62, 0.52, 0.05], air: [1.0, 0.42, 0.25], life: 3, tilt: -0.2 },
    "horrible-ideas": { at: [0.70, -0.62, 1.30], small: [0.72, 0.02, 0.66], sun: [0.30, 0.80, 0.34], air: [1.0, 0.45, 0.42], life: 3, tilt: 0.5 },
    "thoughts":       { at: [0.58, 0.98, 1.28], small: [0.5, 0.75, 0.95], sun: [-0.3, -0.75, 0.42], air: [0.70, 0.55, 1.0], life: 3, tilt: 0.1, flip: 1 },
    "techne":         { at: [0.60, -0.06, 1.06], small: [0.72, 0.02, 0.66], sun: [0.74, 0.56, 0.20], air: [0.35, 0.95, 0.82], tilt: 0.16, pitch: -0.3, lamps: 1, gloss: 0.5, from: -1.2 },
    "non-nominalism": { at: [0.66, -0.10, 1.12], small: [0.72, 0.02, 0.66], sun: [-0.45, 0.70, 0.40], air: [1.0, 0.78, 0.40], tilt: 0.42 },
    "exodus":         { at: [0.58, -0.08, 1.10], small: [0.72, 0.02, 0.66], sun: [0.50, 0.66, 0.30], air: [0.42, 0.72, 1.0], life: 2, tilt: 0.2, gloss: 0.55 },
    "eleven-days":    { at: [0.30, -1.55, 1.75], small: [0.5, 0.2, 0.8], sun: [0.5, 0.7, 0.3], air: [1.0, 0.74, 0.34], tilt: 0.18, clock: 1 },
    "synchromesh":    { at: [0.62, -0.02, 1.08], small: [0.72, 0.02, 0.66], sun: [-0.42, 0.62, 0.50], air: [1.0, 0.55, 0.28], life: 3, tilt: -0.2, from: -1.75 },
    /* the plain pages: home, an eclipse, the house planet, and one under cloud */
    "contact":        { at: [0.66, -0.06, 0.98], small: [0.72, 0.02, 0.66], sun: [-0.40, 0.55, 0.60], air: [0.45, 0.72, 1.0], life: 1, tilt: 0.38, cloud: 0.8, sky: 1, gloss: 0.35, from: 3.3 },
    "faq":            { at: [0.56, 0.06, 0.66], small: [0.6, 0.04, 0.46], sun: [-0.16, 0.36, -0.34], air: [1.0, 0.88, 0.72], tilt: 0.1, from: 1.2 },
    "patronage":      { at: [0.60, 0.10, 0.58], small: [0.62, 0.06, 0.34], sun: [-0.62, 0.50, 0.36], air: [1.0, 0.84, 0.55], tilt: 0.42, ring: 1 },
    "privacy":        { at: [0.56, 0.16, 0.50], small: [0.62, 0.10, 0.34], sun: [-0.45, 0.62, 0.45], air: [0.72, 0.92, 0.98], life: 2, tilt: -0.3 }
  };
  var world = WORLDS[slug];
  if (!world) { return; }

  /* a page may turn its world a little toward the light (the FAQ does) */
  var dawn = 0, repaint = null;
  window.DaatWorld = { sun: function (v) { dawn = Math.max(0, Math.min(1, v)); if (repaint) { repaint(); } } };

  /* The map starts downloading at once and unpacks off the main thread. The
     graphics wait until the words have appeared, then build in the background:
     asking for the result too early froze a cold browser for two seconds. */
  var touch = window.matchMedia("(hover: none)").matches;
  function fetched(name) {
    var im = new Image();
    im.ready = new Promise(function (ok) { im.onload = function () { (im.decode ? im.decode().catch(function () {}) : Promise.resolve()).then(ok); }; });
    im.src = "assets/worlds/" + name + (touch ? "-small" : "") + ".webp";
    return im;
  }
  var img = fetched(slug), sky = world.sky ? fetched(slug + "-sky") : null;
  var unpacked = Promise.all([img.ready, sky && sky.ready]);
  /* waking the graphics card can stall a fresh browser, so the page paints first */
  var begun = false, landed = false;
  function begin() { if (!begun) { begun = true; setTimeout(boot, 0); } }
  try {
    new PerformanceObserver(begin).observe({ type: "paint", buffered: true });
    setTimeout(begin, 1500);
  } catch (e) { window.requestAnimationFrame(begin); }

  function boot() {
  var canvas = document.createElement("canvas");
  canvas.className = "planetfall";
  canvas.setAttribute("aria-hidden", "true");
  var gl = canvas.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
  if (!gl) { return; }

  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  /* With derivatives the maps can shrink cleanly toward the limb instead of
     breaking into a weave; without them they stay merely sharp. */
  var deriv = gl.getExtension("OES_standard_derivatives");
  var grad = deriv && gl.getExtension("EXT_shader_texture_lod");
  var aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  /* ask before compiling: any question asked afterwards waits for the answer */
  var later = gl.getExtension("KHR_parallel_shader_compile");
  var FS = [
    (deriv ? "#extension GL_OES_standard_derivatives : enable\n#define SMOOTH 1" : ""),
    (grad ? "#extension GL_EXT_shader_texture_lod : enable\n#define GRAD 1" : ""),
    /* each world builds only the weather it owns: one shader holding all of it
       took a cold browser several seconds */
    "#define LIFE " + (world.life || 0),
    "#define CLOUD " + (world.cloud ? 1 : 0),
    "#define RING " + (world.ring ? 1 : 0),
    "#define GLOSS " + (world.gloss ? 1 : 0),
    "#define LAMPS " + (world.lamps ? 1 : 0),
    "precision highp float;",
    "uniform vec2 uRes; uniform float uTime, uSpin, uFall, uRush, uTilt, uGloss, uLamps, uCloud, uRing, uFlip, uShade, uFoot, uLife, uPitch;",
    "uniform vec3 uAt, uSun, uAir; uniform sampler2D uMap, uSky; uniform vec2 uTexel;",
    "const float PI = 3.14159265;",
    "float hash(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}",
    "float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);",
    " return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),",
    "  mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}",
    "float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}",
    "mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}",

    /* stars in three depths; while falling each one smears outward from the target */
    "vec3 stars(vec2 uv, vec2 c){",
    " vec3 o=vec3(0.);",
    " for(int l=0;l<3;l++){float fl=float(l);vec2 q=(uv-c)*(1.-.12*fl*(1.-uFall))*(9.+7.*fl)+fl*17.3;vec2 id=floor(q);vec2 f=fract(q)-.5;",
    "  float h=hash(vec3(id,fl));vec2 off=vec2(hash(vec3(id,fl+3.)),hash(vec3(id,fl+7.)))-.5;",
    "  float d=length(f-off*.7);float on=step(.80,h);",
    "  float tw=.75+.25*sin(uTime*(.6+h*2.)+h*90.);",
    "  o+=on*tw*smoothstep(.075,.0,d)*(.25+1.1*pow(fract(h*53.),3.))*mix(vec3(1.,.86,.66),vec3(.72,.84,1.),fract(h*91.));}",
    " return o;}",
    "vec3 rush(vec2 uv, vec2 c){",
    " vec2 d=uv-c;float r=length(d)+.001,a=atan(d.y,d.x),o=0.;",
    " for(int l=0;l<3;l++){float fl=float(l);vec2 g=vec2(a/(2.*PI)*(90.+50.*fl),log(r)*(1.5+.5*fl)-uTime*(1.6+fl)-uFall*5.);vec2 f=fract(g);",
    "  float h=hash(vec3(floor(g),fl+4.));float head=smoothstep(.1,.92,f.y)*smoothstep(1.,.95,f.y);",
    "  o+=step(.72,h)*smoothstep(.10,.0,abs(f.x-.2-fract(h*91.)*.6))*head*head*(.3+.7*fract(h*37.));}",
    " return mix(vec3(.62,.82,1.),uAir,.35)*o*smoothstep(.02,.6,r);}",

    /* dust drifting between the visitor and the world, seen only where the
       sun catches it; and now and then, a meteor far off */
    "vec3 dust(vec2 uv, vec3 L){float o=0.;",
    " for(int l=0;l<2;l++){float fl=float(l);vec2 q=uv*(2.6+1.9*fl)+vec2(uTime*(.018+.011*fl),sin(uTime*.05+fl*2.)*.12-uTime*.007)+fl*7.7;",
    "  vec2 id=floor(q);vec2 f=fract(q)-.5;float h=hash(vec3(id,fl+21.));vec2 off=vec2(hash(vec3(id,fl+23.)),hash(vec3(id,fl+27.)))-.5;",
    "  float sz=mix(.010,.034,fract(h*47.));float d=length(f-off*.8);",
    "  o+=step(.74,h)*smoothstep(sz,sz*.15,d)*(.18+.25*fract(h*83.))*(.55+.45*sin(uTime*(.25+h*.4)+h*60.));}",
    " return mix(vec3(1.,.84,.6),uAir,.4)*o*smoothstep(-1.,1.1,dot(uv,normalize(L.xy+1e-4)));}",
    "vec3 meteor(vec2 uv){float T=uTime/19.+.55;float k=floor(T);float t=fract(T)*19.;if(t>1.1){return vec3(0.);}",
    " float h=hash(vec3(k,3.,8.));vec2 a=vec2(mix(-1.2,.6,h),mix(.35,.95,fract(h*37.)));vec2 d=normalize(vec2(mix(.7,1.,fract(h*71.)),-mix(.18,.5,fract(h*13.))));",
    " vec2 q=uv-a-d*t*.95;float al=dot(q,-d);float ac=abs(q.x*d.y-q.y*d.x);",
    " return vec3(.95,.93,1.)*smoothstep(.0035,.0,ac)*step(0.,al)*exp(-al*9.)*smoothstep(0.,.15,t)*smoothstep(1.1,.5,t)*.8;}",

    /* Longitude jumps a full turn at its seam, and a map read across that jump
       comes back as one blurred colour. So count round the globe two ways, each
       with its seam on the far side of the other, and take the slope from
       whichever runs smooth here. Only the slope may come from that contest:
       over half the globe the two tie, and rounding picks a winner pixel by
       pixel (iPhones showed it as speckle down the planet's right side). */
    "vec2 gX=vec2(0.),gY=vec2(0.);",
    "vec2 ll(vec3 n){float u=atan(n.x,n.z)/(2.*PI)+.5;float a=fract(u);vec2 st=vec2(a+uSpin,acos(clamp(n.y,-1.,1.))/PI);",
    "#ifdef GRAD",
    " float b=fract(u+.5);float ax=dFdx(a),bx=dFdx(b),ay=dFdy(a),by=dFdy(b);",
    " gX=vec2(abs(bx)<abs(ax)?bx:ax,dFdx(st.y));gY=vec2(abs(by)<abs(ay)?by:ay,dFdy(st.y));",
    "#elif defined(SMOOTH)",
    /* no say over the slope: swap counts only where the first one truly jumps */
    " if(fwidth(a)>.5){st.x=fract(u+.5)-.5+uSpin;}",
    "#endif",
    " return st;}",
    "vec3 map(sampler2D t,vec2 st){",
    "#ifdef GRAD",
    " return texture2DGradEXT(t,st,gX,gY).rgb;",
    "#else",
    " return texture2D(t,st).rgb;",
    "#endif",
    "}",
    "float lum(vec2 st){return dot(map(uMap,st),vec3(.35,.5,.15));}",

    "void main(){",
    " vec2 uv=(gl_FragCoord.xy*2.-uRes)/uRes.y;",
    " vec2 c=uAt.xy;float R=uAt.z;vec2 p=(uv-c)/R;float d=length(p);",
    " vec3 L=normalize(uSun);",
    " vec3 col=stars(uv,c)*(1.-.6*uRush)*(uFoot<0.?.5:1.)+rush(uv,c)*uRush*1.5;",
    " float px=2./(uRes.y*R);",

    /* air outside the limb: thick on the lit side, gone on the dark one */
    " vec2 dir=p/max(d,.001);float lit=dot(vec3(dir,0.),L);",
    " float sunny=smoothstep(-.45,.75,lit);",
    " float h=max(d-1.,0.);",
    " vec3 halo=uAir*(exp(-h*26.)*.95+exp(-h*6.)*.22)*sunny*step(1.-px,d);",
    " halo+=mix(uAir,vec3(1.),.6)*exp(-h*90.)*sunny*.9*step(1.-px,d);",
    " col=col*(1.-.75*exp(-h*9.)*sunny)+halo;",

    " float z=sqrt(max(1.-d*d,0.));vec3 n=vec3(p,z);",
    " vec3 m=n;m.xy=rot(uTilt+uFlip*PI)*m.xy;m.yz=rot(uPitch)*m.yz;vec2 st=ll(m);",
    " if(d<1.+px){",
    "  vec3 alb=map(uMap,st);",
    /* relief: the map's own light and dark, read as height and lit from the sun */
    "  vec2 e=uTexel*.7;float coslat=max(sin(st.y*PI),.2);",
    "  float gx=lum(st+vec2(e.x,0.))-lum(st-vec2(e.x,0.));float gy=lum(st+vec2(0.,e.y))-lum(st-vec2(0.,e.y));",
    "  vec2 e2=e*.25;gx+=.8*(lum(st+vec2(e2.x,0.))-lum(st-vec2(e2.x,0.)));gy+=.8*(lum(st+vec2(0.,e2.y))-lum(st-vec2(0.,e2.y)));",
    "  float grain=fbm(m*34.)-.47;float fine=fbm(m*95.)-.47;",
    "  vec3 east=normalize(vec3(m.z,0.,-m.x)+1e-4),north=normalize(cross(m,east));",
    "  vec3 bump=(east*gx-north*gy)*1.05*smoothstep(.10,.50,coslat);",
    "  vec3 q=m*34.;bump+=(vec3(noise(q+vec3(.7,0.,0.)),noise(q+vec3(0.,.7,0.)),noise(q+vec3(0.,0.,.7)))-noise(q))*.16;",
    "  bump.yz=bump.yz*rot(uPitch);bump.xy=bump.xy*rot(uTilt+uFlip*PI);",
    "  float veil=0.;",
    "#if LIFE == 1",
    "  float deep=smoothstep(.06,.20,alb.b-alb.r);",
    /* home: the sea lies smooth and near black, the land under a little haze */
    "  alb=mix(mix(vec3(dot(alb,vec3(.33))),alb,.56)*vec3(.88,.84,.84),vec3(.010,.050,.125)+alb*.22,deep);bump*=1.-.96*deep;",
    "#endif",
    "  vec3 nn=normalize(n-bump*(1.-.8*uRing)*smoothstep(0.,.35,z));",
    "  float sea=smoothstep(.10,.30,alb.b-alb.r)*step(.001,uGloss);grain*=1.-.8*sea;fine*=1.-.7*sea;bump*=1.-.6*sea;",
    /* a gas giant has weather, not ground */
    "  grain*=1.-.65*uRing;fine*=1.-.6*uRing;",
    "  alb*=1.+(grain*.22+fine*.24);",
    "  float day=dot(n,L);float diff=max(dot(nn,L),0.)*smoothstep(-.05,.22,day);",
    "  vec3 warm=mix(vec3(1.,.50,.26),vec3(1.,.965,.91),smoothstep(0.,.42,day));",
    "  vec3 s=pow(alb,vec3(1.35))*(diff*1.9*warm+mix(vec3(.010,.016,.034),uAir*.03,.5)*(.4+z));",
    "#if CLOUD == 1 && LIFE == 1",
    /* home's weather comes ready painted: drawn live, it took seconds to start */
    "  vec2 cs=st+vec2(uTime*.00045+.6,0.);float big=map(uSky,cs).r;",
    "  vec2 toSun=vec2(dot(L,east)/max(coslat,.3),-dot(L,north)*2.)*.0016;float kl=map(uSky,cs+toSun).r;",
    "  veil=smoothstep(.06,.92,big);s*=1.-.45*kl*(1.-veil);",
    "  s=mix(s,vec3(.93,.96,1.)*(max(day,0.)*1.5*warm*clamp(1.-(kl-big)*.9,.5,1.2)+vec3(.006,.010,.020)),veil*.95);",
    "#elif CLOUD == 1",
    "  {vec3 w=m;w.xz=rot(uTime*.006)*w.xz;float k=fbm(w*vec3(3.2,6.,3.2)+fbm(w*5.)*1.6);k=smoothstep(.50,.74,k)*uCloud;",
    "   s=mix(s,vec3(1.)*(max(day,0.)*1.25*warm+.01),k*.85);}",
    "#endif",
    "#if GLOSS == 1",
    "  {vec3 hv=normalize(L+vec3(0.,0.,1.));float wet=1.-smoothstep(.18,.5,dot(alb,vec3(.33)));",
    "   s+=uGloss*wet*warm*(pow(max(dot(nn,hv),0.),70.)*.9+pow(max(dot(nn,hv),0.),9.)*.10)*smoothstep(-.02,.2,day)*(1.-veil);}",
    "#endif",
    "  float dark=smoothstep(.16,-.16,day);",
    /* 1: towns along the coasts after dark */
    "#if LIFE == 1",
    "  {float land=smoothstep(.02,.14,alb.r-alb.b*.8)*(1.-smoothstep(.55,.75,alb.b));land*=1.-deep;float town=smoothstep(.50,.85,noise(m*11.+4.))*smoothstep(.62,.95,noise(m*210.))*1.5+smoothstep(.90,.99,noise(m*80.))*.5;",
    "   s+=vec3(1.,.66,.30)*land*town*smoothstep(.04,-.16,day)*z*(1.-veil*.8)*1.5;}",
    "#endif",
    /* 2: an aurora hung round the pole, its curtains slowly folding */
    "#if LIFE == 2",
    "  {vec3 a=m;a.xy=rot(.16)*a.xy;float w=noise(vec3(a.x*3.,uTime*.05,a.z*3.));a.y=abs(a.y);float band=.56+.12*(w-.5);",
    "   float up=(a.y-band);float cur=smoothstep(-.012,.004,up)*exp(-max(up,0.)*17.);float fold=noise(vec3(a.x*26.+w*7.,uTime*.11,a.z*26.));",
    "   s+=mix(vec3(.20,1.,.58),vec3(.52,.34,1.),smoothstep(.0,.13,up))*cur*(.2+1.1*fold*fold)*smoothstep(.22,-.12,day)*z*.8;}",
    "#endif",
    /* 3: weather on the night side, lit from within */
    "#if LIFE == 3",
    "  for(int i=0;i<2;i++){float fi=float(i);float T=uTime/(5.3+2.6*fi)+fi*.37;float k=floor(T);float t=fract(T)*(5.3+2.6*fi);",
    "   float h1=hash(vec3(k,fi,5.)),h2=hash(vec3(k,fi,9.));vec3 at=normalize(vec3(-L.xy*.62+vec2(h1-.5,h2-.5)*.95,.72));",
    "   float fl=exp(-t*7.)+.7*exp(-abs(t-.22)*16.)*step(.5,h2);float q2=1.-dot(n,at);",
    "   s+=mix(vec3(.75,.82,1.),uAir,.35)*fl*exp(-q2*70.)*(.25+1.5*smoothstep(.38,.72,fbm(m*15.)))*dark*.9;}",
    "#endif",
    "#if LAMPS == 1",
    "  {float cu=smoothstep(.06,.22,alb.r-alb.g*.82);float seed=noise(m*70.);",
    "   float edge=clamp((abs(gx)+abs(gy))*3.2-.12,0.,1.);s+=vec3(1.,.60,.22)*cu*edge*smoothstep(.10,-.22,day)*(.06+.6*smoothstep(.6,.9,seed))*smoothstep(-.05,.45,uv.x*uRes.y/uRes.x)*(.85+.15*sin(uTime*1.7+seed*30.));}",
    "#endif",
    /* air inside the limb */
    "  float rim=pow(1.-z,3.2);float sl=smoothstep(-.32,.55,day);",
    "  s=mix(s,uAir*1.15,clamp(rim*sl*.82,0.,1.));s+=uAir*pow(1.-z,1.4)*sl*.10;",
    "  col=mix(s,col,smoothstep(1.-px,1.+px,d));",
    " }",

    /* the ring, with the planet's shadow across it and its own across the planet */
    "#if RING == 1",
    " {",
    "  vec2 rq=rot(-.42)*p;vec2 pl=vec2(rq.x,rq.y/.24);float rr=length(pl);",
    "  float body=smoothstep(1.28,1.31,rr)*smoothstep(2.42,2.38,rr);",
    "  float g=.35+.65*noise(vec3(rr*34.,2.,1.));g*=.55+.45*noise(vec3(rr*110.,5.,3.));",
    "  g*=1.-.93*smoothstep(1.93,1.95,rr)*smoothstep(2.04,2.02,rr);g*=.45+.55*smoothstep(1.3,1.6,rr);",
    "  bool front=rq.y<0.;float hide=(!front&&d<1.)?0.:1.;",
    "  vec2 sh=rot(-.42)*L.xy;vec2 sd=normalize(vec2(sh.x,sh.y/.24));float along=dot(pl,-sd);float off=abs(pl.x*sd.y-pl.y*sd.x);",
    "  float shadow=1.-.94*smoothstep(0.,.5,along)*smoothstep(1.22,.80,off)*smoothstep(3.2,1.2,along);",
    "  float a=body*g*hide;col=mix(col,vec3(.96,.82,.58)*(.30+.85*g)*shadow,a*.92);",
    " }",
    "#endif",

    " col+=meteor(uv)*step(1.,d)*uFall+dust(uv,L)*uFall;",

    /* the column the words stand in stays dark enough to read */
    " float asp=uRes.x/uRes.y;float x=uv.x/asp;",
    " col*=mix(1.,mix(.12,1.,smoothstep(-.18,.66,x)),uShade);",
    /* and the menu gets a dimmer sky behind it */
    " col*=mix(.34,1.,smoothstep(1.,.48,uv.y));if(uFoot<0.){col*=.62;}",
    /* filmic: bright ground rolls off instead of bleaching, shadow keeps its depth */
    " col*=.92;col=clamp(col*(2.51*col+.03)/(col*(2.43*col+.59)+.14),0.,1.);",
    " col+=(hash(vec3(gl_FragCoord.xy,1.))-.5)/190.;",
    " float y=gl_FragCoord.y/uRes.y;",
    " float a=(uFoot>0.?smoothstep(0.,uFoot,y):smoothstep(1.,.62,y))*smoothstep(0.,.18,uFall+.02);",
    " gl_FragColor=vec4(max(col,0.)*a,a*.94);",
    "}"
  ].join("\n");

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  var vs = shader(gl.VERTEX_SHADER, VS), fs = shader(gl.FRAGMENT_SHADER, FS);
  var prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  (function built() {
    if (later && !gl.isContextLost() && !gl.getProgramParameter(prog, later.COMPLETION_STATUS_KHR)) { setTimeout(built, 30); return; }
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error("planetfall: " + (gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog)));
      return;
    }
    unpacked.then(fly);
  }());

  function fly() {
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var U = {};
  ["uRes", "uTime", "uSpin", "uFall", "uRush", "uTilt", "uGloss", "uLamps", "uCloud", "uRing", "uFlip", "uShade", "uFoot", "uLife", "uPitch",
   "uAt", "uSun", "uAir", "uMap", "uSky", "uTexel"].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var W = 1, H = 1, scale = 1, slow = 0;
  var raf = 0, last = 0, clock = 0, fall = landed ? 1 : 0, onscreen = true, ready = false, lost = false;
  var mx = 0, my = 0, tx = 0, ty = 0;
  var FALL = 1.9;

  var sun = world.sun.slice();
  if (world.clock) {
    /* Eleven Days keeps time, so its sun stands where the visitor's clock puts
       it: rising from the left, overhead at noon, down on the right, and a thin
       lit edge through the night. */
    var now = new Date(), hr = now.getHours() + now.getMinutes() / 60;
    var arc = (hr - 12) / 12 * Math.PI;
    sun = [Math.sin(arc) * 0.9, 0.62 + 0.3 * Math.cos(arc), 0.12 + 0.42 * Math.cos(arc)];
  }

  /* The same world waits at the far end of the page: once the reader comes near
     the footer the one canvas moves down there and the planet sets behind it. */
  var foot = false;
  var FOOT = [0, -2.5, 2.05], DUSK = [0.5, 0.72, 0.1];
  function place() {
    if (!ready) { return; }
    var doc = document.documentElement.scrollHeight, y = window.scrollY, view = window.innerHeight;
    var long = doc > H * 2.05, want = long && y + view > doc - H && y > H;
    if (want) { canvas.style.top = (doc - H) + "px"; }
    if (want !== foot) {
      foot = want;
      if (!foot) { canvas.style.top = ""; }
      draw(); wake();
    }
  }
  window.addEventListener("scroll", place, { passive: true });
  repaint = function () { if (ready && !raf) { draw(); } };

  function size() {
    W = canvas.clientWidth || window.innerWidth;
    H = canvas.clientHeight || window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, touch ? 1.25 : 1.5);
    /* past about four million dots the eye gains nothing and the card labours */
    dpr = Math.min(dpr, Math.sqrt(4e6 / (W * H))) * scale;
    var w = Math.max(2, Math.round(W * dpr)), h = Math.max(2, Math.round(H * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  function draw() {
    var asp = W / H, small = W < 760;
    var at = foot ? FOOT : small ? world.small : world.at;
    var e = foot ? 1 : 1 - Math.pow(1 - fall, 4);                       // falls fast, settles soft
    var s = foot ? 0 : Math.max(0, Math.min(1, window.scrollY / H));
    var r = at[2] * (0.03 + 0.97 * e) * (1 + 0.16 * s);
    /* a tall window narrows the world rather than letting it swallow the words */
    if (!small && !foot) { r *= Math.min(1, 0.62 + asp * 0.24); }
    var cx = (0.12 + (at[0] - 0.12) * e) * asp - mx * 0.035 * e;
    var cy = 0.1 + (at[1] - 0.1) * e - s * 0.55 + my * 0.025 * e;
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, clock);
    gl.uniform1f(U.uSpin, 0.25 + (world.from || 0) / 6.2832 - clock * 0.0022 - (1 - e) * 0.10 - s * 0.03);
    gl.uniform1f(U.uFall, foot ? 1 : fall);
    gl.uniform1f(U.uRush, foot ? 0 : Math.pow(1 - fall, 1.5));
    /* at the page's end only the planet's crown shows, so its pole lies over on
       its side there: a flat map always pinches at the pole */
    gl.uniform1f(U.uTilt, foot && !world.ring ? 1.25 : world.tilt || 0);
    gl.uniform1f(U.uPitch, world.pitch || 0.22);
    gl.uniform1f(U.uGloss, world.gloss || 0);
    gl.uniform1f(U.uLamps, world.lamps || 0);
    gl.uniform1f(U.uLife, world.life || 0);
    gl.uniform1f(U.uCloud, world.cloud || 0);
    gl.uniform1f(U.uRing, world.ring || 0);
    gl.uniform1f(U.uFlip, world.flip || 0);
    gl.uniform1f(U.uShade, foot ? 0 : slug === "transcripture" ? 0 : 1);
    gl.uniform1f(U.uFoot, foot ? -1 : slug === "transcripture" ? (small ? 0.62 : 0.46) : 0.36);
    gl.uniform3f(U.uAt, cx, cy, r);
    var lit = foot ? DUSK : sun;
    gl.uniform3f(U.uSun, lit[0], lit[1], lit[2] + dawn * 0.9);
    gl.uniform3f(U.uAir, world.air[0], world.air[1], world.air[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(t) {
    raf = 0;
    if (!onscreen || document.hidden || lost) { return; }
    raf = window.requestAnimationFrame(frame);
    /* once in orbit the world turns slowly; thirty frames a second carries it */
    var gap = fall >= 1 ? 1000 / (touch ? 30 : 60) - 3 : 0;
    if (last && t - last < gap) { return; }
    var gone = last ? (t - last) / 1000 : 0.016, dt = Math.min(0.05, gone);
    if (last && t - last > 45) { slow += t - last > 110 ? 5 : 1; } else if (slow > 0) { slow--; }
    if (slow > 12 && scale > 0.5) { scale *= 0.75; slow = 0; size(); }
    last = t;
    clock += dt;
    /* a slow machine drops frames, never time: the planet still lands on schedule */
    if (fall < 1) { fall = Math.min(1, fall + Math.min(0.3, gone) / FALL); }
    mx += (tx - mx) * 0.05; my += (ty - my) * 0.05;
    draw();
  }
  function wake() {
    if (!ready || lost) { return; }
    if (reduce.matches) { fall = 1; draw(); return; }
    if (!raf && onscreen && !document.hidden) { last = 0; raf = window.requestAnimationFrame(frame); }
  }

  window.addEventListener("resize", function () { if (ready) { size(); place(); if (!raf) { draw(); } } });
  if (!touch) {
    window.addEventListener("pointermove", function (ev) {
      tx = (ev.clientX / window.innerWidth) * 2 - 1;
      ty = (ev.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
  }
  document.addEventListener("visibilitychange", wake);
  /* a phone may take the graphics card back while the tab sleeps; when it hands
     it over again a fresh planet takes this one's place, already landed */
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); lost = true; ready = false; canvas.style.display = "none"; });
  canvas.addEventListener("webglcontextrestored", function () { canvas.remove(); landed = fall >= 1; boot(); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      onscreen = es[es.length - 1].isIntersecting;
      wake();
    }).observe(canvas);
  }

  function wrap(unit, pic) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pic);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, deriv ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (deriv) { gl.generateMipmap(gl.TEXTURE_2D); }
    if (aniso) { gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, touch ? 2 : 6); }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  wrap(0, img);
  if (sky) { wrap(1, sky); gl.uniform1i(U.uSky, 1); }
  gl.uniform1i(U.uMap, 0);
  gl.uniform2f(U.uTexel, 1 / 512, 1 / 256);
  document.body.insertBefore(canvas, document.body.firstChild);
  size();
  ready = true;
  place();
  wake();
  }
  }
}());
