import test from "node:test";
import assert from "node:assert/strict";
import * as W from "../world.js";

// A bot of adjustable care: looks for a good mouthful nearby, reconsiders now and then, walks round big things badly.
export function bot(seed, lazy, limit = 1500) {
  const g = new W.Game(seed), r = W.rng(seed + 1), dt = 1 / 30, marks = []; let aim = null, think = 0, dx = 1, dz = 0, stuck = 0;
  while (!g.won && g.t < limit) {
    if ((think -= dt) <= 0 || (aim && aim.eaten)) { think = 0.25 + lazy * 0.6; let best = 0; aim = null;
      for (let k = 0; k < W.TIERS.length; k++) { const s = W.TIERS[k].size; if (s < g.P * 0.07 || s > g.P) continue; g.world.around(k, g.x, g.z, Math.min(12, 6 + 12 * s / g.P) * g.P, (it) => { if (it.eaten || it.size > g.P * W.BITE) return; const d = Math.hypot(it.x - g.x, it.z - g.z), v = (it.size ** 2 / (d + g.P)) * (1 - lazy * r()); if (v > best) { best = v; aim = it; } }); }
      if (g.moon && g.P >= W.MOON_AT) aim = g.moon; if (stuck > 3) { aim = null; stuck = 0; const a = r() * 6.28; dx = Math.cos(a); dz = Math.sin(a); think = 0.7; } }
    if (aim) { const d = Math.hypot(aim.x - g.x, aim.z - g.z) || 1; dx = (aim.x - g.x) / d; dz = (aim.z - g.z) / d; }
    const ev = g.step(dt, dx, dz); for (const e of ev) { if (e.type === "bump") stuck += dt * 5; if (e.type === "eat") stuck = 0; if (e.type === "tier") marks.push(Math.round(g.t)); }
    assert.ok(Number.isFinite(g.P + g.x + g.z));
  }
  return { g, marks };
}
test("a careful bot and a sloppy bot both reach the moon in a few minutes", () => {
  for (const [name, lazy, lo, hi] of [["careful", 0, 90, 300], ["sloppy", 1, 120, 480]]) { const t = [1, 2, 3, 4].map((s) => { const { g, marks } = bot(s * 101, lazy); if (s === 1) console.log("#", name, "tier times", marks.join(" ")); assert.ok(g.won); return g.t; }); console.log("#", name, t.map(Math.round).join(" ")); assert.ok(Math.min(...t) > lo && Math.max(...t) < hi, name + t); }
});
test("the same seed is the same world, and things do not overlap", () => {
  const a = new W.World(5), b = new W.World(5); for (const w of [a, b]) for (let k = 9; k >= 0; k--) w.around(k, 3, 4, W.TIERS[k].size * 40, () => {}); assert.deepEqual([...a.cells[4].values()], [...b.cells[4].values()]);
  const all = []; for (let k = 0; k < 10; k++) a.around(k, 0, 0, 2, (it) => all.push(it)); for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) >= (all[i].size + all[j].size) * 0.95);
  assert.ok(all.length > 100);
});
test("any start has food in reach and is not walled in", () => { for (let s = 0; s < 200; s++) { const g = new W.Game(s); let food = 0; g.world.around(0, 0, 0, 0.6, (it) => { if (it.size <= g.P * W.BITE) food++; }); assert.ok(food > 8, "seed " + s); for (let k = 1; k < 10; k++) g.world.around(k, 0, 0, W.TIERS[k].size + 0.1, (it) => assert.ok(Math.hypot(it.x, it.z) > it.size + g.P)); } });
test("too big blocks, small enough is eaten once, standing still changes nothing", () => {
  const g = new W.Game(3), p = g.P; for (let i = 0; i < 60; i++) g.step(1 / 60, 0, 0); assert.equal(g.P, p); let big; g.world.around(2, 0, 0, 3, (it) => (big ||= it)); g.x = big.x - big.size * 3; g.z = big.z; for (let i = 0; i < 300; i++) g.step(1 / 60, 1, 0); if (!big.eaten) assert.ok(Math.hypot(g.x - big.x, g.z - big.z) >= big.size * 0.86); 
  g.P = 1; g.x = big.x; g.z = big.z; const n = g.total; g.step(1 / 60, 0, 0); assert.ok(big.eaten && g.total > n); const m = g.eaten[W.TIERS[2].things[big.kind]]; g.step(1 / 60, 0, 0); assert.equal(g.eaten[W.TIERS[2].things[big.kind]], m);
});
test("size text", () => { assert.equal(W.sizeText(0.042), "8.4cm"); assert.equal(W.sizeText(0.3), "60cm"); assert.equal(W.sizeText(2), "4.0m"); assert.equal(W.sizeText(120), "240m"); });
