/* Web copy of the Golem rig for daatdata.net/golem, written by
   scripts/build-golem-assets.py. Patched to load cfg.ext textures and to
   sample through cfg.crop (a bust crop of the masters). Edit the source rig
   and re-run the script rather than editing this file. */
/* Da'at Data Golem: 2.5D rig (WebGL2).
 *
 * One figure texture, moved by displacement fields in the fragment shader:
 * whole-body lean about the feet, head bend about the neck (weight fades from
 * chin to shoulders, so the veil bends instead of tearing), breathing in the
 * chest, spring jiggle on the bust, hair sway inside the hair mask, a halo
 * that floats behind her. Hair colour and face texture follow the current
 * emotion and crossfade on every change.
 *
 * Deterministic: render(t) depends only on t and the scheduled events, so a
 * virtual-clock capture (DD00_Site_Tour/vclock.js) can step it frame by frame.
 *
 *   const rig = await GolemRig.create(canvas, 'assets/', cfg);
 *   rig.emote('annoyed', 3.0);        // switch emotion at t = 3 s
 *   rig.emote('smug', 7.6);           // aside face: halo strike, then it snaps in ahead of 7.6 s
 *   rig.bounce(5.2);                  // small hop at t = 5.2 s (jiggle!)
 *   rig.render(t);                    // draw frame at t seconds
 *
 * Modules (2026-12-16): opt-in upgrades live in modules/<name>.js. With none switched on, the shader and every
 * number in it match the 2026-12-15 rig. Contract: modules/README.md.
 */
(() => {
  const VS = `#version 300 es
  in vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

  const FS = `#version 300 es
  precision highp float;
  uniform sampler2D uFig, uHalo, uHair, uFaceA, uFaceB, uBlink, uBangs, uLetters;
  uniform sampler2D uMouth; uniform float uMouthAmt, uReveal; uniform vec4 uMouthBox;
  uniform vec4 uMouthWarp; uniform vec2 uMouthC; uniform float uJaw;
  uniform vec3 uGem; uniform vec4 uGemCol; uniform float uGemAmt;
  uniform sampler2D uBrowA, uBrowB; uniform vec4 uBrowRect; uniform float uBrowAmt;
  uniform sampler2D uAlef; uniform vec4 uAlefRect; uniform vec2 uAlefOff; uniform float uAlefRot, uAlefAmt, uAlefGone;
  uniform float uBangAmp, uBangPhase, uGust, uGlow, uSpill; uniform vec2 uBangBand; uniform vec3 uGlowCol;
  uniform vec2 uSize, uCanvas, uOffset; uniform vec4 uCrop; uniform float uScale;
  uniform float uLean; uniform vec2 uFeet;
  uniform float uHead; uniform vec2 uNeck, uHeadBand;
  uniform float uBreath; uniform vec2 uChest, uChestR;
  uniform vec2 uBustL, uBustR, uJig; uniform float uBustRad;
  uniform float uHairPhase, uHairAmp; uniform vec2 uHairBand;
  uniform vec3 uHairHSL; uniform float uPink; uniform vec3 uColA, uColB;
  uniform float uFaceMix; uniform vec4 uFaceBox;
  uniform float uBlinkAmt; uniform vec4 uEyeBox;
  uniform vec2 uHaloOff; uniform float uLift;
  uniform float uFlash, uBolt, uBoltSeed; uniform vec2 uBoltHit;
  out vec4 o;

  //@slot decl
  vec2 rot(vec2 q, vec2 c, float a){ float s = sin(a), k = cos(a); q -= c; return c + vec2(k*q.x - s*q.y, s*q.x + k*q.y); }
  float box(vec2 q, vec4 b, float f){
    vec2 a = smoothstep(b.xy - f, b.xy + f, q) * (1.0 - smoothstep(b.zw - f, b.zw + f, q));
    return a.x * a.y; }
  vec3 rgb2hsv(vec3 c){ vec4 K = vec4(0., -1./3., 2./3., -1.);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y); float e = 1e-10;
    return vec3(abs(q.z + (q.w - q.y) / (6.*d + e)), d / (q.x + e), q.x); }
  vec3 hsv2rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1., 2./3., 1./3.)) * 6. - 3.);
    return c.z * mix(vec3(1.), clamp(p - 1., 0., 1.), c.y); }
  vec3 hairShift(vec3 rgb){
    vec3 h = rgb2hsv(rgb);
    h.x = fract(h.x + uHairHSL.x); h.y = clamp(h.y * uHairHSL.y, 0., 1.);
    h.z = clamp(h.z + uHairHSL.z * h.z, 0., 1.);
    return hsv2rgb(h); }
  // hair colour: front uPink (0..1) sweeps uColB over uColA from the roots down
  vec3 pinkShift(vec3 rgb, float y){
    float s = (y - 340.0) / 1080.0, e = 0.12;
    float k = clamp((uPink * (1.0 + e) - s) / e, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k);
    vec3 t = mix(uColA, uColB, k);
    if (t == vec3(0.0, 1.0, 1.0)) return rgb;
    vec3 h = rgb2hsv(rgb);
    h.x = fract(h.x + t.x); h.y = clamp(h.y * t.y, 0.0, 1.0); h.z = clamp(h.z * t.z, 0.0, 1.0);
    return hsv2rgb(h); }
  float hash(float n){ return fract(sin(n * 91.345) * 47453.32); }
  // sideways wander of the bolt at height y: straight runs between random kinks
  float zig(float y, float step_, float amp, float seed){
    float k = floor(y / step_), u = fract(y / step_);
    return amp * (mix(hash(k + seed), hash(k + 1.0 + seed), u) * 2.0 - 1.0); }
  // distance from q to a jagged stroke that falls from y0 and lands on point b
  float stroke(vec2 q, vec2 b, float y0, float lean, float amp, float seed){
    if (q.y < y0 || q.y > b.y) return 1e5;
    float u = (b.y - q.y) / (b.y - y0);            // 0 at the hit, 1 at the sky
    float pin = smoothstep(0.0, 0.18, u);
    float x = b.x + lean * u + pin * (zig(q.y, 54.0, amp, seed) + zig(q.y, 19.0, amp * 0.35, seed + 7.0));
    return abs(q.x - x); }
  vec4 tex(sampler2D s, vec2 f){
    vec2 uv = (f - uCrop.xy) / uCrop.zw;
    if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return vec4(0.);
    return texture(s, uv); }

  //@slot functions
  void main(){
    vec2 f = (vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y) - uOffset) / uScale;
    //@slot place
    f.y += uLift;                                  // hop: the whole figure rises
    f = rot(f, uFeet, -uLean);                     // lean about the feet
    //@slot body
    vec2 fl = f;
    float wh = 1.0 - smoothstep(uHeadBand.x, uHeadBand.y, f.y);
    f = rot(f, uNeck, -uHead * wh);                // head bends, veil follows
    //@slot head
    vec2 fh = f;                                   // head space: bangs and letters live here
    float wc = exp(-dot((f - uChest) / uChestR, (f - uChest) / uChestR));
    f.y += uBreath * wc;                           // chest rises on the in-breath
    float bl = 1.0 - smoothstep(0.0, uBustRad, length(f - uBustL));
    float br = 1.0 - smoothstep(0.0, uBustRad, length(f - uBustR));
    f -= uJig * (bl*bl*(3.-2.*bl) + br*br*(3.-2.*br));
    float sway = tex(uHair, f).g * smoothstep(uHairBand.x, uHairBand.y, f.y);
    f.x -= sway * uHairAmp * sin(uHairPhase - f.y * 0.006);

    //@slot warp
    // jaw drop on stressed vowels: lower lip and chin slide down, fading into the neck
    f.y -= uJaw * smoothstep(uMouthC.y + 2.0, uMouthC.y + 16.0, f.y)
                * (1.0 - smoothstep(uMouthC.y + 48.0, uMouthC.y + 86.0, f.y))
                * (1.0 - smoothstep(32.0, 74.0, abs(f.x - uMouthC.x)));

    vec4 c = tex(uFig, f);
    vec4 fa = tex(uFaceA, f), fb = tex(uFaceB, f);
    float fm = box(f, uFaceBox, 14.0);
    c = mix(c, mix(fa, fb, uFaceMix), fm);
    c = mix(c, tex(uBlink, f), uBlinkAmt * box(f, uEyeBox, 8.0));
    //@slot eyes
    float mb = box(f, uMouthBox, 6.0);
    // persona accent: bend the talking mouth (x: corner lift, y: right-corner tilt, z: width, w: height)
    vec2 d = f - uMouthC;
    float near = (1.0 - smoothstep(14.0, 26.0, abs(d.y))) * (1.0 - smoothstep(34.0, 46.0, abs(d.x)));
    float n = clamp(d.x / 26.0, -1.3, 1.3);
    vec2 ms = uMouthC + d / mix(vec2(1.0), uMouthWarp.zw, near);
    ms.y += near * (uMouthWarp.x * (n * n - 0.3) + uMouthWarp.y * n);
    c = mix(c, tex(uMouth, ms), uMouthAmt * mb);

    //@slot face
    float hm = tex(uHair, f).r;
    if (hm > 0.0) c.rgb = mix(c.rgb, pinkShift(hairShift(c.rgb), f.y), hm);

    // the eye on her chest takes the persona's colour (rgb) at a brightness gain (a)
    if (uGemAmt > 0.0) {
      float gd = length(f - uGem.xy);
      float iris = (1.0 - smoothstep(uGem.z - 1.2, uGem.z + 0.8, gd)) * smoothstep(0.04, 0.14, c.b - c.r);
      float L = clamp(dot(c.rgb, vec3(0.3, 0.6, 0.1)) * uGemCol.a, 0.0, 1.0);
      vec3 gc = L < 0.6 ? uGemCol.rgb * (L / 0.6) : mix(uGemCol.rgb, vec3(1.0), (L - 0.6) / 0.4);
      c.rgb = mix(c.rgb, gc, iris * uGemAmt);
      c.rgb += uGemCol.rgb * exp(-pow(gd / (uGem.z * 1.7), 2.0)) * 0.22 * uGemAmt * c.a;
    }

    // the word under the bangs: it glows on the skin, so it only shows where the bangs part
    vec4 lt = tex(uLetters, fh);
    // once the alef has fallen, its spot on the forehead stops glowing
    vec2 ac = uAlefRect.xy + uAlefRect.zw * 0.5;
    float inA = 1.0 - smoothstep(0.85, 1.25, length((fh - ac) / (uAlefRect.zw * 0.5 + 6.0)));
    lt *= 1.0 - uAlefGone * inA;
    c.rgb += uGlowCol * lt.r * uGlow * c.a;

    // solid bangs: roots pinned under the headband, tips swing; neighbouring clumps
    // swing out of step so the gaps between them open and close
    float wb = smoothstep(uBangBand.x, uBangBand.y, fh.y);
    float dx = wb * (uBangAmp * sin(uBangPhase + fh.x * 0.045) + uGust * sin(fh.x * 0.06 + 0.8));
    // the reveal gag: the bangs slide up and tuck under the headband
    // (clipped at its lower edge), baring the forehead, then drop back
    float lift = uReveal * (uBangBand.y - uBangBand.x + 12.0);
    vec4 bg = tex(uBangs, fh - vec2(dx, -wb * uGust * 0.25 - lift));
    bg *= smoothstep(uBangBand.x - 8.0, uBangBand.x + 6.0, fh.y);
    bg.rgb = pinkShift(hairShift(bg.rgb), fh.y);
    c.rgb = mix(c.rgb, bg.rgb, bg.a); c.a = max(c.a, bg.a);
    c.rgb += uGlowCol * lt.g * uSpill * bg.a;      // warm light leaking onto the hair over it

    // brows ghosted over the bangs, as anime draws them, so the expression reads
    vec2 bu = (fh - uBrowRect.xy) / uBrowRect.zw;
    if (bu.x > 0.0 && bu.y > 0.0 && bu.x < 1.0 && bu.y < 1.0) {
      vec4 ba = texture(uBrowA, bu), bb = texture(uBrowB, bu);
      float wa = ba.a * (1.0 - uFaceMix), wb2 = bb.a * uFaceMix, w = wa + wb2;
      if (w > 0.0) {
        vec3 col = pinkShift(hairShift((ba.rgb * wa + bb.rgb * wb2) / w), fh.y) * 0.72;
        // on near-black hair a darker line vanishes, so the stroke turns lighter instead
        col = mix(bg.rgb + vec3(0.30, 0.29, 0.34), col, smoothstep(0.20, 0.42, dot(bg.rgb, vec3(0.3, 0.6, 0.1))));
        c.rgb = mix(c.rgb, col, w * uBrowAmt * bg.a);
      }
    }

    //@slot shade
    // the מת gag: the alef falls off her forehead, tumbling
    if (uAlefAmt > 0.0) {
      vec2 ctr = uAlefRect.xy + uAlefRect.zw * 0.5 + uAlefOff;
      vec2 q = rot(fl - ctr, vec2(0.0), -uAlefRot) + uAlefRect.zw * 0.5;
      if (q.x >= 0. && q.y >= 0. && q.x <= uAlefRect.z && q.y <= uAlefRect.w) {
        vec4 al = texture(uAlef, q / uAlefRect.zw);
        al.rgb += uGlowCol * 0.25 * al.a;
        c.rgb = mix(c.rgb, al.rgb, al.a * uAlefAmt); c.a = max(c.a, al.a * uAlefAmt);
      }
    }

    vec2 hf = rot(fl, uNeck, -uHead) - uHaloOff;   // halo rides the head, plus its float
    vec4 halo = tex(uHalo, hf);
    // the strike: the halo surges to white-gold and blooms
    halo.rgb = mix(halo.rgb, vec3(1.0, 0.96, 0.74), uFlash * 0.85);
    //@slot halo
    vec3 rgb = c.rgb * c.a + halo.rgb * halo.a * (1.0 - c.a);
    float a = c.a + halo.a * (1.0 - c.a);
    if (uFlash > 0.0) {
      vec2 uv = (hf - uCrop.xy) / uCrop.zw;
      float g = 0.0;
      if (uv.x > -0.1 && uv.y > -0.1 && uv.x < 1.1 && uv.y < 1.1)
        for (int i = 0; i < 12; i++) {             // two rings of taps on a coarse mip = soft bloom
          float an = float(i) * 0.5236, rad = i % 2 == 0 ? 18.0 : 44.0;
          g += textureLod(uHalo, uv + vec2(cos(an), sin(an)) * rad / uCrop.zw, 4.0).a;
        }
      g = clamp(g / 12.0 * 3.2, 0.0, 1.0) * uFlash;
      // bloom sits behind her; a thinner wash spills over the veil and hair
      float behind = g * (1.0 - a);
      rgb += vec3(1.0, 0.80, 0.30) * behind; a += behind;
      float top = 1.0 - smoothstep(150.0, 760.0, fh.y);
      rgb += vec3(1.0, 0.84, 0.46) * (g * 0.30 + uFlash * top * 0.10) * c.a;
    }
    if (uBolt > 0.0) {
      float side = hash(uBoltSeed) > 0.5 ? 1.0 : -1.0;
      float d = stroke(fl, uBoltHit, -420.0, side * 150.0, 34.0, uBoltSeed);
      // one fork that splits off above the halo
      vec2 fk = uBoltHit + vec2(side * 55.0 - side * 120.0, -35.0);
      float d2 = stroke(fl, fk, -150.0, side * 150.0, 20.0, uBoltSeed + 31.0);
      d = min(d, d2 * 1.8);
      float hit = length(fl - uBoltHit);
      float core = 1.0 - smoothstep(2.5, 6.0, d);
      float aura = exp(-d / 13.0) * 0.85 + exp(-hit / 34.0) * 0.9;
      float k = clamp(max(core, aura), 0.0, 1.0) * uBolt;
      vec3 col = mix(vec3(0.98, 0.72, 0.18), vec3(1.0, 0.99, 0.92), max(core, exp(-hit / 16.0)));
      rgb = col * k + rgb * (1.0 - k); a = k + a * (1.0 - k);
    }
    //@slot final
    o = vec4(rgb, a);                              // premultiplied
  }`;

  const load = (src) => new Promise((ok, no) => {
    const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('load ' + src)); im.src = src;
  });
  const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU_ = Math.PI * 2;

  // deterministic PRNG for blink timing
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  class GolemRig {
    static async create(canvas, base, cfg) {
      const r = new GolemRig(canvas, base, cfg);
      await r._init();
      return r;
    }

    constructor(canvas, base, cfg) {
      this.c = canvas; this.base = base; this.cfg = cfg;
      this.events = { emote: [{ t: -1e9, name: 'neutral', fade: 1, hairFade: 1 }], strike: [], bounce: [], gust: [], reveal: [], talk: [], die: [], tilt: [] };
      this.voiceTrack = null;                          // {levels, fps, t0}: narration loudness
      this.params = Object.assign({}, cfg.motion);   // live-tweakable (preview sliders)
      this.hairOverride = null;                        // {hue,sat,light} pins the colour
      this.view = null;
    }

    async _init() {
      const gl = this.gl = this.c.getContext('webgl2', { premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true });
      if (!gl) throw new Error('WebGL2 unavailable');
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const b = this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      this.mods = [];                                  // switched-on modules, in order
      this._sh = sh; this._build();

      this.tex = {};
      const need = { fig: 'master.png', halo: 'halo.png', hair: 'hair.png', bangs: 'bangs.png', letters: 'letters.png', alef: 'alef.png' };
      // mouth shapes (Preston Blair / Rhubarb letters); missing ones fall back
      this.mouths = {};
      const files = {};                                // one upload per file, shapes may share
      for (const [k, f] of Object.entries(this.cfg.mouths)) {
        try { this.mouths[k] = files[f] || (files[f] = this._upload(await this._load(this.base + 'face_' + f + '.png'))); }
        catch { /* fallback */ }
      }
      for (const [k, f] of Object.entries(need)) this.tex[k] = this._upload(await this._load(this.base + f));
      this.faces = { base: this.tex.fig }; for (const n of (this.cfg.sharp || { faces: [] }).faces) this.faces[n] = this.tex.fig;
      for (const e of Object.values(this.cfg.emotions)) {
        if (e.face !== 'base' && !this.faces[e.face]) {
          try { this.faces[e.face] = this._upload(await this._load(this.base + 'face_' + e.face + '.png')); }
          catch { this.faces[e.face] = this.tex.fig; }
        }
      }
      // persona talk mouths: mouth.open names a face whose own open mouth serves the open vowels
      this.openMouths = {};
      for (const e of Object.values(this.cfg.emotions)) {
        const o = e.mouth && e.mouth.open;
        if (o && !this.openMouths[o]) {
          try { this.openMouths[o] = this._upload(await this._load(this.base + 'face_' + o + '.png')); } catch { /* shared shapes */ }
        }
      }
      this.brows = new Map();                        // face texture -> its brow sprite
      for (const [name, t] of Object.entries(this.faces)) {
        if (this.brows.has(t) && name !== 'base') continue;
        try { this.brows.set(t, this._upload(await this._load(this.base + 'brows_' + name + '.png'))); } catch { /* no sprite */ }
      }
      try { this.tex.blinkHalf = this._upload(await this._load(this.base + 'face_eyes_half.png')); } catch { this.tex.blinkHalf = null; }
      try { this.tex.blink = this._upload(await this._load(this.base + 'face_blink.png')); this.hasBlink = true; }
      catch { this.tex.blink = this.tex.fig; this.hasBlink = false; }
      this._blinks();
    }

    /* a full-screen program {pr, u}; modules use it for their own passes (props, hands, backdrops) */
    program(fs, vs = VS) {
      const gl = this.gl, pr = gl.createProgram();
      gl.attachShader(pr, this._sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, this._sh(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      return { pr, u: new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(pr, k))) }) };
    }
    /* draw a full-screen pass over (or under) her; output must come premultiplied */
    pass(prog, set) {
      const gl = this.gl; gl.useProgram(prog.pr); set(gl, prog.u);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    _build() {                                       // the figure's shader, with every module's GLSL in its slot
      const gl = this.gl;
      const fs = FS.replace(/^[ ]*\/\/@slot (\w+)$/gm, (line, slot) =>
        this.mods.filter(m => m.def.glsl && m.def.glsl[slot]).map(m => `// ${m.name}\n${m.def.glsl[slot]}`).join('\n'));
      const { pr, u } = this.program(fs); this.pr = pr; this.u = u;
      gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    }

    /* switch a loaded module on: `await GolemRig.load(['eyes']); await rig.use('eyes', {...})` */
    async use(name, opts = {}) {
      const def = GolemRig.modules[name];
      if (!def) throw new Error('module not loaded: ' + name);
      if (this.mods.some(m => m.name === name)) throw new Error('module already on: ' + name);
      const m = { name, def, opts: Object.assign({}, def.defaults, opts), data: {} };
      if (def.init) await def.init(this, m);
      this.mods.push(m); this.mods.sort((a, b) => a.def.order - b.def.order);
      this._build();
      return m;
    }
    /* the episode's timing, for modules that act on it: {lines, clips, events, golem, ...} (timeline.json) */
    score(tl) { this.timeline = tl; for (const m of this.mods) if (m.def.score) m.def.score(this, m, tl); }
    async image(src) { return this._load(this.base + src); }

    _load(src) { return load(src.replace(/\.png$/, this.cfg.ext || '.png')); }

    _upload(im) {
      const gl = this.gl, t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    _blinks() {
      const rnd = mulberry(1725), out = []; let t = 1.2;
      while (t < 3600) { out.push(t); t += 2.6 + rnd() * 3.4; if (rnd() < 0.18) out.push(t - 0.32); }
      this.blinkTimes = out.sort((a, b) => a - b);
      // rare automatic hair flicks, seeded: a glimpse every 14-26 s
      const rg = mulberry(613), gs = []; let g = 9;
      while (g < 3600) { gs.push({ t: g, px: 5 + rg() * 4 }); g += 14 + rg() * 12; }
      this.autoGusts = gs;
    }

    /* --- scheduling --------------------------------------------------- */
    /* switch emotion for the line that starts at t.
       Emotions flagged `aside` in rig.json snap: the swap lands `lead` s before
       the line, over `fade` s, and a halo strike (`tell`) fires just ahead of it.
       Others crossfade over emotion_fade from t, as before.
       opts: {aside, lead, fade, hairFade, tell: 'strike' | null} */
    emote(name, t, opts = {}) {
      const e = this.cfg.emotions[name];
      if (!e) throw new Error('unknown emotion ' + name);
      const sw = this.cfg.switch, aside = opts.aside ?? !!e.aside, soft = this.cfg.emotion_fade;
      const lead = opts.lead ?? (aside ? sw.lead : 0);
      const fade = opts.fade ?? (aside ? sw.fade : soft);
      const hairFade = opts.hairFade ?? (aside ? sw.hair_fade : fade);
      const tell = opts.tell !== undefined ? opts.tell : (aside ? 'strike' : null);
      const at = t - lead;
      this.events.emote.push({ t: at, name, fade, hairFade });
      this.events.emote.sort((a, b) => a.t - b.t);
      if (tell === 'strike') this.strike(at - sw.tell_ahead);
    }
    /* hair colour: from t, sweep `to` ([hue turn, sat x, value x]) over the hair in dur s */
    tint(t, to, dur = 1.1) { (this.tintEv = this.tintEv || []).push({ t, to, dur: Math.max(1e-3, dur) }); this.tintEv.sort((a, b) => a.t - b.t); }
    _tintAt(t) {                                   // -> {a: front 0..1, from, to}
      let cur = [0, 1, 1], r = { a: 1, from: cur, to: cur };
      for (const e of this.tintEv || []) {
        if (t < e.t) break;
        const u = Math.min(1, (t - e.t) / e.dur);
        r = { a: u, from: cur, to: e.to }; cur = e.to;
      }
      return r;
    }
    /* lightning from above hits the halo at t */
    strike(t) { this.events.strike.push({ t }); }

    _strikeAt(t) {                                 // -> {flash, bolt, seed}
      let flash = 0, bolt = 0, seed = 1;
      const ahead = this.cfg.switch.tell_ahead;
      for (const [n, e] of this.events.strike.entries()) {
        const u = t - e.t + 1e-4;
        if (u < 0 || u > 0.7) continue;
        // surge on impact, a second pulse as the face snaps, then ring down
        const f = Math.max(Math.exp(-u / 0.13), u >= ahead ? 0.8 * Math.exp(-(u - ahead) / 0.15) : 0);
        flash = Math.max(flash, f * (1 - smooth((u - 0.5) / 0.2)));
        // two flickers of bolt, different shapes
        if (u < 0.067) { bolt = 1; seed = 3 + n * 13; }
        else if (u >= 0.1 && u < 0.134) { bolt = 0.8; seed = 11 + n * 13; }
      }
      return { flash, bolt, seed };
    }
    /* the gag: pull the bangs back and show the word for `hold` s */
    reveal(t, hold = 2.2, white = true) { this.events.reveal.push({ t, hold, white }); }
    /* the מת gag: bangs back, the alef drops off (אמת "truth" -> מת "dead"), she goes dead-eyed and ashen.
       revive: seconds until she comes back (neutral, alef restored); 0 = stays dead */
    die(t, revive = 0) {
      this.reveal(t, Math.max(2.5, revive ? revive - 0.6 : 3.5), false);
      this.emote('dead', t + 0.45);
      this.events.die.push({ t, revive });
      if (revive) this.emote('neutral', t + revive);
    }
    /* mouth flaps without audio, t0..t1 (tests, silent gags) */
    talk(t0, t1) { this.events.talk.push({ t0, t1 }); }
    /* mouth from narration loudness: levels 0..1 sampled at fps, starting at t0 */
    voice(levels, fps, t0 = 0) { this.voiceTrack = { levels, fps, t0 }; }

    _alefAt(t) {                                   // -> {amt, off:[x,y], rot}
      for (const e of this.events.die) {
        const u = t - (e.t + 0.8);
        const alive = !e.revive || t < e.t + e.revive;
        if (t >= e.t + 0.45 && alive && u < 1.6) {
          const v = Math.max(0, u);
          return { amt: 1, off: [55 * v, 0.5 * 2600 * v * v], rot: 3.2 * v };
        }
      }
      return { amt: 0, off: [0, 0], rot: 0 };
    }

    _revealAt(t, whiteOnly = false) {
      let r = 0;
      for (const e of this.events.reveal) {
        if (whiteOnly && e.white === false) continue;
        const u = t - e.t, inn = 0.45, out = 0.6;
        if (u > 0 && u < inn + e.hold + out)
          r = Math.max(r, u < inn ? smooth(u / inn) : u < inn + e.hold ? 1 : 1 - smooth((u - inn - e.hold) / out));
      }
      return r;
    }

    /* lip sync: cues [[t, shape]] from tools/lipsync.py, t relative to t0;
       cues.jaw [[t0, t1, amount]] drops the jaw on stressed vowels */
    lipsync(cues, t0 = 0) {
      this.jaws = (this.jaws || []).concat((cues.jaw || []).map(([a, b, k]) => [a + t0, b + t0, k]));
      const c = (cues.cues || cues).map(([t, sh]) => [t + t0, sh]).sort((a, b) => a[0] - b[0]);
      this.cueTracks = (this.cueTracks || []).concat([c]);
    }

    _jawAt(t) {                                    // 0..1: quick drop, softer close
      let j = 0;
      for (const [a, b, k] of this.jaws || []) {
        if (t > a - 0.05 && t < b + 0.12) j = Math.max(j, k * Math.min(smooth((t - a + 0.05) / 0.08), 1 - smooth((t - b) / 0.12)));
      }
      return j;
    }

    /* openRest: the face's resting mouth hangs open, so M/B/P borrow the base's closed one */
    _shapeAt(t, openRest = false, openTex = null) { // -> mouth texture or null (the face's own)
      let sh = null;
      for (const c of this.cueTracks || []) {
        if (!c.length || t < c[0][0] || t > c[c.length - 1][0] + 0.5) continue;
        let lo = 0, hi = c.length - 1;
        while (lo < hi) { const m = (lo + hi + 1) >> 1; if (c[m][0] <= t) lo = m; else hi = m - 1; }
        sh = c[lo][1];
      }
      if (sh === null) {                           // no cue track: loudness / talk() fallback
        const [ah, oh] = this._mouthAt(t);
        sh = ah ? 'D' : oh ? 'E' : 'X';
      }
      if (sh === 'A' && openRest) return this.tex.fig;
      if (openTex && (sh === 'D' || sh === 'E' || sh === 'C')) return openTex;
      for (const k of GolemRig.MOUTH_FALLBACK[sh] || []) if (this.mouths[k]) return this.mouths[k];
      return null;
    }

    _mouthAt(t) {                                  // -> [ah, oh] amounts
      let v = 0;
      const vt = this.voiceTrack;
      if (vt) { const i = Math.floor((t - vt.t0) * vt.fps); if (i >= 0 && i < vt.levels.length) v = vt.levels[i]; }
      for (const e of this.events.talk) if (t >= e.t0 && t <= e.t1) {
        const s = Math.sin(TAU_ * 4.7 * t) * 0.5 + Math.sin(TAU_ * 7.3 * t + 1.1) * 0.3 + Math.sin(TAU_ * 2.1 * t + 0.4) * 0.2;
        v = Math.max(v, Math.max(0, s) * 0.9);
      }
      // hard swaps, as sprite rigs do: a crossfade ghosts two mouths at once
      return v > 0.45 ? [1, 0] : v > 0.14 ? [0, 1] : [0, 0];
    }

    /* hair flick: the bangs swing apart for a beat and the word under them flares */
    gust(t, px = 10) { this.events.gust.push({ t, px }); this.events.gust.sort((a, b) => a.t - b.t); }
    /* head tilt (EP04, 2026-12-15): eases to `deg` at t, holds, eases back. No calls = no change. */
    tilt(t, deg = 4, hold = 1.2) { this.events.tilt.push({ t, deg, hold }); }
    _tilt(t) {
      let a = 0;
      for (const e of this.events.tilt) a += e.deg * smooth((t - e.t) / 0.28) * (1 - smooth((t - e.t - e.hold) / 0.4));
      return a * Math.PI / 180;
    }
    bounce(t, px = 26) { this.events.bounce.push({ t, px }); this.events.bounce.sort((a, b) => a.t - b.t); }

    /* framing: figure px -> canvas px. fit 'full' | 'bust' | {scale, offset} */
    frame(fit = 'full') {
      const W = this.c.width, H = this.c.height, [fw, fh] = this.cfg.size;
      if (typeof fit === 'object') { this.view = fit; return; }
      if (fit === 'bust') {                       // halo to waist fills the height
        const top = 60, bot = 1260, s = H / (bot - top);
        this.view = { scale: s, offset: [W / 2 - this.cfg.halo_center[0] * s, -top * s] };
      } else {
        const s = Math.min(W / fw, H / fh);
        this.view = { scale: s, offset: [(W - fw * s) / 2, (H - fh * s) / 2] };
      }
    }

    /* --- state at time t (pure) ----------------------------------------- */
    _emotionAt(t) {
      const ev = this.events.emote;
      let i = 0; while (i + 1 < ev.length && ev[i + 1].t <= t) i++;
      const cur = this.cfg.emotions[ev[i].name], prev = i > 0 ? this.cfg.emotions[ev[i - 1].name] : cur;
      const m = i > 0 ? smooth((t - ev[i].t) / ev[i].fade) : 1;
      const mh = i > 0 ? smooth((t - ev[i].t) / ev[i].hairFade) : 1;
      const hair = this.hairOverride || {
        hue: lerp(prev.hair.hue, cur.hair.hue, mh), sat: lerp(prev.hair.sat, cur.hair.sat, mh),
        light: lerp(prev.hair.light, cur.hair.light, mh) };
      const flag = (e, k) => (e[k] === false ? 0 : 1);
      const g0 = prev.gem, g1 = cur.gem;
      const gem = { col: (g0 || g1) ? (g0 && g1 ? g0.map((v, k) => lerp(v, g1[k], mh)) : g0 || g1) : [0, 0, 0, 1],
                    amt: lerp(g0 ? 1 : 0, g1 ? 1 : 0, mh) };
      return { nameA: prev.face, nameB: cur.face, faceA: this.faces[prev.face], faceB: this.faces[cur.face], mix: m, hair, gem, now: m > 0.5 ? cur : prev,
               blink: lerp(flag(prev, 'blink'), flag(cur, 'blink'), m), talk: lerp(flag(prev, 'talk'), flag(cur, 'talk'), m) };
    }

    _lift(t) {                                     // sum of hop arcs (px, up = +)
      let y = 0;
      for (const b of this.events.bounce) {
        const u = (t - b.t) / 0.42;
        if (u > 0 && u < 1) y += b.px * Math.sin(Math.PI * u);
      }
      return y;
    }

    _anchor(t) {                                   // where the bust "wants" to be (px)
      const P = this.params, TAU = Math.PI * 2;
      const lean = P.lean_deg * Math.PI / 180 * Math.sin(TAU * t / P.lean_period);
      const dy = this.cfg.feet[1] - this.cfg.bust_l[1];
      const breath = -P.breath_px * 0.5 * (1 - Math.cos(TAU * t / P.breath_period));
      return [lean * dy, breath - this._lift(t)];
    }

    _jiggle(t) {                                   // damped spring chasing the anchor, from t=0
      const P = this.params, dt = 1 / 240, k = P.jiggle_k, c = P.jiggle_damp;
      const steps = Math.max(0, Math.round(t / dt));
      let st = this._spring;
      if (!st || st.n > steps) st = { n: 0, x: this._anchor(0), v: [0, 0] };
      while (st.n < steps) {
        const a = this._anchor(st.n * dt);
        for (let i = 0; i < 2; i++) {
          const acc = -k * (st.x[i] - a[i]) - c * st.v[i];
          st.v[i] += acc * dt; st.x[i] += st.v[i] * dt;
        }
        st.n++;
      }
      this._spring = st;
      const a = this._anchor(t);
      return [(st.x[0] - a[0]) * P.jiggle * 2.2, (st.x[1] - a[1]) * P.jiggle * 2.2];
    }

    _gustAt(t) {                                   // px of extra bangs swing at t
      let g = 0;
      const all = this.events.gust.concat(this.autoGusts || []);
      for (const e of all) { const u = (t - e.t) / 0.75; if (u > 0 && u < 1) g += e.px * Math.sin(Math.PI * u) * Math.sin(Math.PI * 2.2 * u); }
      return g;
    }

    _blinkAt(t) {
      if (!this.hasBlink) return 0;
      // no blink across a strike: the snap has to be seen
      for (const e of this.events.strike) if (t > e.t - 0.15 && t < e.t + 0.45) return 0;
      // a 0.2 s blink as hard frames: half, shut, half (no ghosted lids)
      for (const b of this.blinkTimes) {
        const u = (t - b) / 0.2;
        if (u >= 0.1 && u <= 0.9) return (u < 0.3 || u > 0.7) && this.tex.blinkHalf ? 0.5 : 1;
        if (b > t) break;
      }
      return 0;
    }

    /* every number one frame needs. Modules receive this object and may change any field. */
    _state(t) {
      const P = this.params, cfg = this.cfg, TAU = Math.PI * 2;
      const em = this._emotionAt(t), jig = this._jiggle(t), bk = this._blinkAt(t);
      const gust = P.gust_auto ? this._gustAt(t) : this._gustAt.call({ events: this.events, autoGusts: [] }, t);
      const style = em.now.mouth || {};
      const openTex = (style.open && this.openMouths[style.open]) || null;
      const mt = this._shapeAt(t, !!style.open_rest, openTex), own = mt !== null && mt === openTex;   // own drawing: no bend
      const W = cfg.reveal_hair, rv = this._revealAt(t, true), reveal = this._revealAt(t);
      const ba = this.brows.get(em.faceA), bb = this.brows.get(em.faceB), st = this._strikeAt(t);
      let gone = 0;
      for (const e of this.events.die) if (t >= e.t + 0.45 && (!e.revive || t < e.t + e.revive)) gone = 1;
      return {
        t, em, view: this.view,
        lift: this._lift(t),                                                     // px up
        lean: P.lean_deg * Math.PI / 180 * Math.sin(TAU * t / P.lean_period),    // rad about the feet
        head: P.head_deg * Math.PI / 180 * (Math.sin(TAU * t / P.head_period) + 0.35 * Math.sin(TAU * t / (P.head_period * 0.43) + 1.3)) / 1.35 + this._tilt(t),
        breath: P.breath_px * 0.5 * (1 - Math.cos(TAU * t / P.breath_period)),   // px
        jig, gust, bangAmp: P.bang_px, bangPhase: TAU * t / P.bang_period,
        glow: P.glow * (0.75 + 0.25 * Math.sin(TAU * t / 3.7)) + Math.min(1, Math.abs(gust) / 8) * P.glow + reveal * 0.18,
        spill: P.spill * (0.7 + 0.3 * Math.sin(TAU * t / 3.7)), glowCol: [1.0, 0.78, 0.38],
        hairPhase: TAU * t / P.hair_period, hairAmp: P.hair_px,
        // the reveal blanches her hair white while the name shows, then the colour floods back
        hair: [lerp(em.hair.hue, W.hue, rv) / 360, lerp(em.hair.sat, W.sat, rv), lerp(em.hair.light, W.light, rv)],
        blinkTex: bk === 0.5 ? this.tex.blinkHalf : this.tex.blink, blink: (bk > 0 ? 1 : 0) * em.blink,
        mouthTex: mt || this.tex.fig, mouth: mt && em.now.talk !== false ? 1 : 0, mouthBox: style.box || cfg.mouth_box,
        mouthWarp: own ? [0, 0, 1, 1] : [style.smile || 0, style.tilt || 0, style.wide || 1, style.tall || 1],
        jaw: em.now.talk !== false ? this._jawAt(t) * P.jaw_px : 0, reveal,
        browA: ba || this.tex.fig, browB: bb || this.tex.fig, brow: ba && bb ? P.brow_alpha * (1 - this._revealAt(t)) : 0,
        // the reveal gag turns the chest eye gold along with the white hair
        gemCol: rv > em.gem.amt ? cfg.reveal_gem : em.gem.col, gem: Math.max(em.gem.amt, rv),
        alef: this._alefAt(t), alefGone: gone, haloOff: [0, -P.halo_float_px * Math.sin(TAU * t / P.halo_period)],
        flash: st.flash, bolt: st.bolt, boltSeed: st.seed,
      };
    }

    render(t) {
      const gl = this.gl, cfg = this.cfg;
      if (!this.view) this.frame('full');
      const S = this._state(t);
      for (const m of this.mods) if (m.def.pose) m.def.pose(t, S, this, m);
      this.S = S;                                    // the last frame's numbers, for the bench and for reading
      gl.viewport(0, 0, this.c.width, this.c.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const under = this.mods.filter(m => m.def.under), over = this.mods.filter(m => m.def.over);
      if (under.length || over.length) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
      for (const m of under) m.def.under(t, S, this, m);
      gl.useProgram(this.pr); const u = this.u;
      const bind = (name, t2, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t2); gl.uniform1i(u[name], unit); };
      bind('uFig', S.figTex || this.tex.fig, 0); bind('uHalo', this.tex.halo, 1); bind('uHair', this.tex.hair, 2);
      bind('uFaceA', S.em.faceA, 3); bind('uFaceB', S.em.faceB, 4); bind('uBlink', S.blinkTex, 5);
      bind('uBangs', this.tex.bangs, 6); bind('uLetters', this.tex.letters, 7);
      gl.uniform1f(u.uBangAmp, S.bangAmp); gl.uniform1f(u.uBangPhase, S.bangPhase);
      gl.uniform1f(u.uGust, S.gust); gl.uniform2f(u.uBangBand, ...cfg.bang_band);
      gl.uniform3f(u.uGlowCol, ...S.glowCol); gl.uniform1f(u.uGlow, S.glow); gl.uniform1f(u.uSpill, S.spill);
      gl.uniform2f(u.uSize, ...cfg.size); { const k = cfg.crop || [0, 0, cfg.size[0], cfg.size[1]]; gl.uniform4f(u.uCrop, k[0], k[1], k[2] - k[0], k[3] - k[1]); } gl.uniform2f(u.uCanvas, this.c.width, this.c.height);
      gl.uniform1f(u.uScale, S.view.scale); gl.uniform2f(u.uOffset, ...S.view.offset);
      gl.uniform1f(u.uLift, S.lift); gl.uniform1f(u.uLean, S.lean); gl.uniform2f(u.uFeet, ...cfg.feet);
      gl.uniform1f(u.uHead, S.head); gl.uniform2f(u.uNeck, ...cfg.neck); gl.uniform2f(u.uHeadBand, ...cfg.head_band);
      gl.uniform1f(u.uBreath, S.breath); gl.uniform2f(u.uChest, ...cfg.chest); gl.uniform2f(u.uChestR, ...cfg.chest_r);
      gl.uniform2f(u.uBustL, ...cfg.bust_l); gl.uniform2f(u.uBustR, ...cfg.bust_r); gl.uniform1f(u.uBustRad, cfg.bust_radius);
      gl.uniform2f(u.uJig, ...S.jig);
      gl.uniform1f(u.uHairPhase, S.hairPhase); gl.uniform1f(u.uHairAmp, S.hairAmp); gl.uniform2f(u.uHairBand, ...cfg.hair_band);
      gl.uniform3f(u.uHairHSL, ...S.hair);
      { const tk = this._tintAt(t); gl.uniform1f(u.uPink, tk.a); gl.uniform3f(u.uColA, ...tk.from); gl.uniform3f(u.uColB, ...tk.to); } gl.uniform1f(u.uFaceMix, S.em.mix); gl.uniform4f(u.uFaceBox, ...cfg.face_box);
      gl.uniform1f(u.uBlinkAmt, S.blink); gl.uniform4f(u.uEyeBox, ...cfg.eye_box);
      bind('uMouth', S.mouthTex, 8);
      gl.uniform1f(u.uMouthAmt, S.mouth); gl.uniform4f(u.uMouthBox, ...S.mouthBox);
      gl.uniform4f(u.uMouthWarp, ...S.mouthWarp); gl.uniform2f(u.uMouthC, ...cfg.mouth_center);
      gl.uniform1f(u.uJaw, S.jaw); gl.uniform1f(u.uReveal, S.reveal);
      bind('uBrowA', S.browA, 10); bind('uBrowB', S.browB, 11);
      gl.uniform4f(u.uBrowRect, ...cfg.brow_rect); gl.uniform1f(u.uBrowAmt, S.brow);
      gl.uniform3f(u.uGem, ...cfg.gem); gl.uniform4f(u.uGemCol, ...S.gemCol); gl.uniform1f(u.uGemAmt, S.gem);
      bind('uAlef', this.tex.alef, 9);
      gl.uniform4f(u.uAlefRect, cfg.alef.x, cfg.alef.y, cfg.alef.w, cfg.alef.h);
      gl.uniform2f(u.uAlefOff, ...S.alef.off); gl.uniform1f(u.uAlefRot, S.alef.rot); gl.uniform1f(u.uAlefAmt, S.alef.amt);
      gl.uniform1f(u.uAlefGone, S.alefGone); gl.uniform2f(u.uHaloOff, ...S.haloOff);
      gl.uniform1f(u.uFlash, S.flash); gl.uniform1f(u.uBolt, S.bolt); gl.uniform1f(u.uBoltSeed, S.boltSeed);
      gl.uniform2f(u.uBoltHit, cfg.halo_center[0], cfg.halo_top);
      for (const m of this.mods) if (m.def.uniforms) m.def.uniforms(gl, u, S, this, m, bind);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      for (const m of over) m.def.over(t, S, this, m);
      if (under.length || over.length) gl.disable(gl.BLEND);
    }
  }

  // --- modules: each file in modules/ calls GolemRig.define(name, {order, defaults, glsl, init, score, pose, uniforms, under, over})
  GolemRig.modules = {};
  GolemRig.define = (name, def) => { GolemRig.modules[name] = Object.assign({ order: 50 }, def); };
  GolemRig.load = async (names, dir = '') => {       // dir: path from the page to rig/
    for (const n of names) if (!GolemRig.modules[n]) await new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = `${dir}modules/${n}.js`;
      s.onload = ok; s.onerror = () => no(new Error('module file missing: ' + n)); document.head.appendChild(s);
    });
  };
  // shared maths, so modules agree on easing, randomness and springs
  GolemRig.util = { smooth, lerp, mulberry, clamp: (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)) };

  // shape letter -> face texture lives in rig.json "mouths". This table: which
  // shapes to try, in order. X = the face's own mouth; A = its closed mouth.
  GolemRig.MOUTH_FALLBACK = { X: [], A: [], I: ['I', 'B', 'C', 'E'], B: ['B', 'C', 'E'], C: ['C', 'E', 'D'], D: ['D'], E: ['E'],
                              F: ['F', 'E'], G: ['G', 'B', 'C', 'E'], H: ['H', 'C', 'E'] };
  window.GolemRig = GolemRig;
})();

/* Eyes that look at things. Art: tools/build_eyes.py -> assets/eyes/. Contract: README.md.
 *
 *   rig.look(t, [x, y], {move, head, blink})     aim at t: x -1 = viewer's left, y -1 = up; [0, 0] = the viewer
 *   rig.act('sideeye', t, {side: -1, hold: 1.2}) also: eyeroll, slowblink, doubletake, nodoff {hold}
 *
 * Her own drawn eyes stay on every face except the neutral one; an act borrows the moving eyes for its length.
 * Lids use drawings (open, half, shut) as hard frames, like the old blink, so no frame shows two sets of eyes.
 */
(() => {
  const { smooth, lerp, mulberry } = GolemRig.util;
  const OPEN = 0, HALF = 1, SHUT = 2;
  const REACH = [[12.5, 12.5], [12.0, 6.5]];       // px of iris travel: [left, right], [up, down]

  // keys [{t, v, d}] -> value at t: each key starts from wherever the last one left off
  const follow = (keys, t, v0) => {
    let v = v0;
    for (const k of keys) { if (t < k.t) break; const u = k.d > 0 ? smooth((t - k.t) / k.d) : 1; v = Array.isArray(v) ? v.map((a, i) => lerp(a, k.v[i], u)) : lerp(v, k.v, u); }
    return v;
  };
  const put = (list, ...ks) => { list.push(...ks); list.sort((a, b) => a.t - b.t); };

  GolemRig.define('eyes', {
    order: 20,
    defaults: { drift: 1, turn: 1 },               // size of the tiny idle eye movements; how far the face follows a look
    glsl: {
      decl: `uniform sampler2D uEyesTex; uniform vec4 uEyesRect, uEyesC; uniform vec4 uEyesLens; uniform float uEyesLensR, uEyesD, uEyesLid, uEyesAmt, uEyesNod, uEyesTurn; uniform vec2 uEyesGaze;`,
      // a nod slides the head down and lets the neck take it up; a glance carries the features a few px across the face
      head: `{ f.y -= uEyesNod * wh; vec2 ed = (f - vec2(756.0, 505.0)) / vec2(105.0, 130.0); f.x -= uEyesTurn * exp(-dot(ed, ed)); }`,
      eyes: `{
        vec2 gx = dFdx(f), gy = dFdy(f), q = (f - uEyesRect.xy) / uEyesRect.zw, dv = vec2(1.0, 0.25);
        if (uEyesAmt > 0.0 && q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0) {
          float lens = max(1.0 - smoothstep(uEyesLensR - 5.0, uEyesLensR, length(f - uEyesLens.xy)), 1.0 - smoothstep(uEyesLensR - 5.0, uEyesLensR, length(f - uEyesLens.zw)));
          vec4 e = textureGrad(uEyesTex, vec2(q.x, (clamp(q.y, 0.02, 0.98) + uEyesLid) * 0.25), gx / uEyesRect.zw * dv, gy / uEyesRect.zw * dv);
          float gap = clamp(e.a * 2.0 - 1.0, 0.0, 1.0); vec3 ec = e.rgb;
          for (int i = 0; i < 2; i++) {
            vec2 p = (f - (i == 0 ? uEyesC.xy : uEyesC.zw) - uEyesGaze) / uEyesD + 0.5;
            if (p.x > 0.0 && p.y > 0.0 && p.x < 1.0 && p.y < 1.0) {
              vec2 k = vec2(256.0 / 728.0, 256.0 / 1360.0);
              vec4 ir = textureGrad(uEyesTex, vec2(42.0 / 728.0, 1062.0 / 1360.0) + p * k, gx / uEyesD * k, gy / uEyesD * k);
              // the white's own shading (lid shadow, cracked lens) falls on the iris too
              ec = mix(ec, ir.rgb * mix(vec3(1.0), min(e.rgb / 0.98, 1.0), 0.75), clamp(ir.a * 2.0 - 1.0, 0.0, 1.0) * gap);
            }
          }
          c.rgb = mix(c.rgb, ec, lens * uEyesAmt);
        }
      }`,
    },

    async init(rig, m) {
      const D = m.data;
      D.meta = await (await fetch(rig.base + 'eyes/eyes.json')).json();
      D.tex = rig._upload(await rig.image('eyes/atlas.png'));
      Object.assign(D, { gaze: [], turn: [], nod: [], tip: [], lid: [], own: [] });
      // idle life: a glance-sized flick every 0.7 to 2.9 s, seeded
      const r = mulberry(1818); let t = 0.5; D.flick = [];
      while (t < 3600) { D.flick.push({ t, v: [(r() - 0.5) * 0.16, (r() - 0.5) * 0.1], d: 0.04 }); t += 0.7 + r() * 2.2; }

      const lids = (...ks) => put(D.lid, ...ks.map(([t, v]) => ({ t, v })));   // v null = back to ordinary blinking
      const hold = (a, b) => D.own.push([a, b]);
      const gaze = (t, v, d = 0.07) => put(D.gaze, { t, v, d });
      const turn = (t, v, d = 0.32) => put(D.turn, { t, v, d });
      const nod = (t, v, d) => put(D.nod, { t, v, d }), tip = (t, v, d) => put(D.tip, { t, v, d });
      const blink = (t) => lids([t, HALF], [t + 0.034, SHUT], [t + 0.1, HALF], [t + 0.134, null]);

      rig.watch = v => { D.live = v; };                         // [x, y], or null to let go
      rig.hush = t => {                                          // drop whatever she had planned after t
        for (const k of ['gaze', 'turn', 'nod', 'tip', 'lid']) D[k] = D[k].filter(e => e.t <= t);
        D.own = D.own.filter(o => o[0] <= t).map(([a, b]) => [a, Math.min(b, t)]);
        put(D.lid, { t, v: null }); gaze(t, [0, 0], 0.07); turn(t, 0, 0.3); nod(t, 0, 0.25); tip(t, 0, 0.25);
      };
      rig.look = (t, v, o = {}) => {
        const move = o.move ?? 0.07, head = o.head ?? 0.5;
        if (o.blink) { blink(t - 0.05); gaze(t, v, 0); } else gaze(t, v, move);
        turn(t + 0.06, v[0] * head);
      };
      const ACTS = {
        // the eyes go first, the head barely bothers, then the lids pass judgement
        sideeye(t, { side = -1, hold: h = 1.2 } = {}) {
          hold(t - 0.02, t + h + 0.2); gaze(t, [0.95 * side, 0.08]); turn(t + 0.1, -0.12 * side); tip(t + 0.12, -1.4 * side, 0.3);
          lids([t + 0.02, OPEN], [t + 0.34, HALF], [t + h, SHUT], [t + h + 0.067, HALF], [t + h + 0.1, null]);
          gaze(t + h + 0.03, [0, 0], 0); turn(t + h, 0); tip(t + h, 0, 0.35);
        },
        // up and around on an arc, the chin lifts with it, then a flat look back
        eyeroll(t, { side = 1 } = {}) {
          hold(t - 0.02, t + 2.0); lids([t, OPEN]);
          const P = [[0.0, -0.62, -0.35, 0.14], [0.15, -0.42, -0.9, 0.14], [0.3, 0.05, -1.08, 0.15], [0.46, 0.55, -0.85, 0.15], [0.62, 0.78, -0.3, 0.14], [0.77, 0.55, 0.12, 0.16]];
          for (const [a, x, y, d] of P) gaze(t + a, [x * side, y], d);
          nod(t + 0.1, -7, 0.35); tip(t + 0.15, 2.6 * side, 0.5); turn(t + 0.2, 0.5 * side, 0.5);
          lids([t + 0.95, HALF], [t + 1.5, SHUT], [t + 1.6, HALF], [t + 2.0, null]);
          gaze(t + 1.53, [0, 0], 0); nod(t + 0.95, 2, 0.4); nod(t + 1.5, 0, 0.5); tip(t + 1.45, 0, 0.5); turn(t + 1.45, 0, 0.4);
        },
        slowblink(t, { hold: h = 0.42 } = {}) {
          hold(t - 0.02, t + h + 0.32); lids([t, HALF], [t + 0.12, SHUT], [t + 0.12 + h, HALF], [t + 0.28 + h, null]); nod(t, 3, 0.3); nod(t + 0.15 + h, 0, 0.35);
        },
        // glance away, back to neutral, then the mind catches up
        doubletake(t, { side = -1 } = {}) {
          hold(t - 0.02, t + 2.1); lids([t, OPEN]); gaze(t, [0.8 * side, 0]); turn(t + 0.06, 0.4 * side, 0.2);
          gaze(t + 0.42, [0, 0]); turn(t + 0.46, 0, 0.2); lids([t + 0.62, HALF], [t + 0.66, SHUT], [t + 0.73, OPEN]);
          gaze(t + 0.7, [side, 0], 0.05); turn(t + 0.72, 1.1 * side, 0.14); nod(t + 0.72, -8, 0.12); nod(t + 0.9, -2, 0.4);
          blink(t + 1.9); gaze(t + 1.95, [0, 0], 0); turn(t + 1.9, 0, 0.3); nod(t + 1.9, 0, 0.3);
        },
        // three losing fights with sleep, then she surfaces and checks who saw
        nodoff(t, { hold: h = 1.4 } = {}) {
          hold(t - 0.02, t + 4.0 + h);
          lids([t, HALF], [t + 0.55, SHUT], [t + 0.95, HALF], [t + 1.5, SHUT]);
          gaze(t + 0.1, [0.1, 0.6], 0.5); nod(t + 0.2, 10, 0.75); nod(t + 0.95, 3, 0.16); nod(t + 1.3, 17, 0.8);
          nod(t + 2.1, 12, 0.14); nod(t + 2.35, 30, 0.75); tip(t + 1.3, 3.4, 1.6);
          const w = t + 3.1 + h;                                  // awake
          lids([w, OPEN]); gaze(w, [0, 0], 0); nod(w, -8, 0.1); nod(w + 0.12, 0, 0.35); tip(w, 0, 0.12);
          gaze(w + 0.22, [-0.9, 0]); gaze(w + 0.45, [0.9, 0]); blink(w + 0.68); gaze(w + 0.73, [0, 0], 0);
        },
      };
      rig.acts = Object.assign(rig.acts || {}, ACTS);
      rig.act = rig.act || ((name, t, o) => { if (!rig.acts[name]) throw new Error('unknown act ' + name); rig.acts[name](t, o); });
    },

    pose(t, S, rig, m) {
      const D = m.data, base = rig.faces.base, em = S.em;
      const own = D.own.some(([a, b]) => t >= a && t < b);
      const free = n => ['base', 'smile', 'blush'].includes(n);
      const w = own ? 1 : (free(em.nameA) ? 1 - em.mix : 0) + (free(em.nameB) ? em.mix : 0);
      let lid = null; for (const k of D.lid) { if (t < k.t) break; lid = k.v; }
      if (lid === null) lid = S.blink > 0 ? (S.blinkTex === rig.tex.blinkHalf ? HALF : SHUT) : OPEN;
      const live = !own && D.live, g = live || follow(D.gaze, t, [0, 0]), still = Math.min(1, 1 - Math.hypot(...g) * 0.6);
      let f = [0, 0], i = 0; for (; i < D.flick.length && D.flick[i].t <= t; i++); f = follow(D.flick.slice(Math.max(0, i - 2), i), t, f);
      S.gaze = g.map((v, k) => v + f[k] * still * m.opts.drift);
      const turn = (live ? live[0] * 0.6 : follow(D.turn, t, 0)) * m.opts.turn, nod = follow(D.nod, t, 0);
      S.turn = (S.turn || 0) + turn * 0.08; S.nod = (S.nod || 0) + nod;
      S.head += follow(D.tip, t, 0) * Math.PI / 180; S.haloOff = [S.haloOff[0] + turn * 2, S.haloOff[1] + nod * 0.75];
      if (w > 0.5) S.blink = 0;                                   // these lids replace the old blink drawing
      m.data.now = { lid, w, turn: turn * 7, nod };
    },

    uniforms(gl, u, S, rig, m, bind) {
      const M = m.data.meta, n = m.data.now, [x, y] = S.gaze;
      bind('uEyesTex', m.data.tex, 12);
      gl.uniform4f(u.uEyesRect, ...M.origin, ...M.tile); gl.uniform4f(u.uEyesC, ...M.centres[0], ...M.centres[1]);
      gl.uniform4f(u.uEyesLens, ...M.lens[0], ...M.lens[1]); gl.uniform1f(u.uEyesLensR, M.lens_r); gl.uniform1f(u.uEyesD, M.iris);
      gl.uniform1f(u.uEyesLid, n.lid); gl.uniform1f(u.uEyesAmt, n.w); gl.uniform1f(u.uEyesNod, n.nod); gl.uniform1f(u.uEyesTurn, n.turn);
      gl.uniform2f(u.uEyesGaze, x * REACH[0][x < 0 ? 0 : 1], y * REACH[1][y < 0 ? 0 : 1]);
    },
  });
})();
