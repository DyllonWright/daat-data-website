/* HER FACE, SHARP. The rig draws her whole figure from one picture, about 300 px
   across the face. This module lays a drawing of nearly three times that detail over the same
   spot, registered to the same landmarks, one per expression. It runs before
   the eye module, so her moving eyes still land on top. Art and rectangle come
   from scripts/build-golem-assets.py (rig.json "sharp"). */
GolemRig.define("sharp", {
  order: 15,
  glsl: {
    decl: "uniform sampler2D uSharpA, uSharpB, uSharpShut; uniform vec3 uSharpRect; uniform vec2 uSharpOn;",
    eyes: `{
      vec2 gx = dFdx(f) / uSharpRect.z, gy = dFdy(f) / uSharpRect.z, q = (f - uSharpRect.xy) / uSharpRect.z;
      if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0) {
        vec2 e = min(q, 1.0 - q);
        float w = smoothstep(0.0, 0.045, min(e.x, e.y));
        vec3 lo = c.rgb;
        vec3 hi = mix(mix(lo, textureGrad(uSharpA, q, gx, gy).rgb, uSharpOn.x), mix(lo, textureGrad(uSharpB, q, gx, gy).rgb, uSharpOn.y), uFaceMix);
        float on = mix(uSharpOn.x, uSharpOn.y, uFaceMix);
        hi = mix(hi, textureGrad(uSharpShut, q, gx, gy).rgb, uBlinkAmt * on * box(f, uEyeBox, 6.0));
        c.rgb = mix(lo, hi, w);
      }
    }`
  },
  async init(rig, m) {
    m.data.tex = {};
    await Promise.all(rig.cfg.sharp.faces.map(async (n) => { m.data.tex[n] = rig._upload(await rig.image("sharp-" + n + ".png")); }));
  },
  uniforms(gl, u, S, rig, m, bind) {
    const T = m.data.tex, a = T[S.em.nameA], b = T[S.em.nameB];
    bind("uSharpA", a || T.base, 13); bind("uSharpB", b || T.base, 14); bind("uSharpShut", T.shut, 15);
    gl.uniform3f(u.uSharpRect, ...rig.cfg.sharp.rect);
    gl.uniform2f(u.uSharpOn, a ? 1 : 0, b ? 1 : 0);
  }
});
