/* HOP: pokes in quick succession bounce her, whole.
 *
 *   rig.hop(t, px)      leave the ground at t, with enough push to rise px
 *
 * She moves as one solid figure; what hangs off her arrives late. The halo
 * trails on a spring, the bangs part on the way down, the chin dips on landing
 * and her hair swings wider until she settles. A hop in mid-air adds to the
 * one under way, under a ceiling, so a flurry climbs without leaving the niche.
 *
 * Follows the rig's contract: render(t) depends on t and the calls alone. The
 * motion replays from the first hop in fixed steps, and starts over when t
 * runs backwards or a hop arrives in the past. The bust spring in the core
 * reads rig.bounce() and never sees this one.
 */
GolemRig.define("hop", {
  order: 25,
  defaults: { gravity: 2600, ceiling: 74, spring: 0.28 },   // px/s², px, share of the speed a landing gives back
  init(rig, m) {
    const D = m.data; D.hops = []; D.sim = null;
    rig.hop = (t, px = 24) => {
      D.hops.push({ t, px }); D.hops.sort((a, b) => a.t - b.t);
      if (D.sim && D.sim.n > Math.floor((t - D.sim.t0) * 240)) D.sim = null;
      // long settled: forget the old ones, so the replay stays short
      if (D.hops.length > 1 && t - D.hops[D.hops.length - 2].t > 6) { D.hops = D.hops.slice(-1); D.sim = null; }
    };
  },
  pose(t, S, rig, m) {
    const D = m.data, o = m.opts, dt = 1 / 240;
    if (!D.hops.length || t < D.hops[0].t) return;
    let s = D.sim;
    const t0 = D.hops[0].t, want = Math.floor((t - t0) / dt);
    if (want > 240 * 60) return;
    if (!s || s.t0 !== t0 || s.n > want) s = D.sim = { t0, n: 0, i: 0, y: 0, v: 0, h: 0, hv: 0, d: 0, dv: 0, b: 0, bv: 0, e: 0, side: 1 };
    for (; s.n < want; s.n++) {
      const at = t0 + s.n * dt;
      while (s.i < D.hops.length && D.hops[s.i].t <= at + 1e-9) {
        const room = Math.max(0, o.ceiling - s.y), up = Math.sqrt(2 * o.gravity * Math.min(room, D.hops[s.i].px));
        if (up > s.v) { s.hv += 0.16 * (up - s.v); s.v = up; } s.side = -s.side; s.e = Math.min(1, s.e + 0.3); s.i++;
      }
      const v0 = s.v;
      if (s.y > 0 || s.v > 0) { s.v -= o.gravity * dt; s.y += s.v * dt; }
      if (s.y <= 0 && s.v < 0) {                             // she lands: the chin takes it
        s.dv += Math.min(420, -s.v) * 0.55; s.y = 0; s.v = -s.v * o.spring; if (s.v < 60) s.v = 0;
      }
      const acc = (s.v - v0) / dt;
      s.hv += (-170 * s.h - 13 * s.hv + 0.16 * acc) * dt; s.h += s.hv * dt;   // halo, behind
      s.dv += (-420 * s.d - 26 * s.dv) * dt; s.d += s.dv * dt;                                                 // chin
      s.bv += (-260 * s.b - 11 * s.bv - 2.2 * s.v) * dt; s.b += s.bv * dt;                                     // bangs
      s.e *= Math.exp(-dt / 0.9);
    }
    const clamp = GolemRig.util.clamp;
    S.lift += s.y;
    S.nod = (S.nod || 0) + clamp(s.d, -8, 14);
    S.head += s.side * 0.016 * s.e * Math.min(1, s.y / 30);
    S.haloOff = [S.haloOff[0], S.haloOff[1] + clamp(s.h, -16, 16)];
    S.gust += clamp(s.b, -9, 9);
    S.hairAmp += 9 * s.e;
  }
});
