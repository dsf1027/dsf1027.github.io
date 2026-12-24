import test from "node:test";
import assert from "node:assert/strict";
import * as L from "../logic.js";
import { LAYERS } from "../data.js";
// An ordinary player: a few actions a second, taps now and then, starts a new hole once progress drags.
function play(taps, limit = 8 * 3600) {
  const s = L.fresh(), log = [], met = []; let t = 0, stageT = 0, worst = 0; const dt = 0.5;
  while (t < limit && s.n < L.LAST) {
    t += dt; stageT += dt; worst = Math.max(worst, stageT); if (L.advance(s, dt).length + L.hit(s, L.tapPower(s) * taps * dt).length) stageT = 0; for (const i of L.meet(s)) if (!s.stars) met.push(`${i}:${Math.round(t / 6) / 10}`);
    let best = -1, v = 0; s.lv.forEach((l, i) => { if (!l) return; const nx = Math.ceil((l + 1) / 10) * 10, one = (L.dig1(i, l + 1) - L.dig1(i, l)) / L.friendCost(s, i), run = (L.dig1(i, nx) - L.dig1(i, l)) / (L.friendCost(s, i) * (1.16 ** (nx - l) - 1) / 0.16), q = Math.max(one, run); if (q > v) { v = q; best = i; } });
    const k = ["meal", "purse", "hand"].filter((k) => (k !== "hand" || taps) && L.upCost(s, k) < L.friendCost(s, best) * 3)[0]; if (!(k && L.upgrade(s, k))) L.feed(s, best);
    if (Math.floor(t * 2) % 90 === 0) L.take(s, L.dig(s, () => (t * 0.618) % 1));
    const g = L.starsFor(s.n); if (stageT > 25 && g >= Math.max(3, s.stars * 0.6)) { log.push(`${Math.round(t / 60)}m@${s.n}+${g}`); L.rebirth(s); stageT = 0; }
  } return { s, t, log, met };
}
test("an active player gets through the Earth in an evening; an idle one in a few hours", () => { const a = play(4), b = play(0.2); for (const [n, r] of [["active", a], ["idle", b]]) console.log("#", n, (r.t / 60).toFixed(0), "min n", r.s.n, "lv", r.s.lv.join(","), r.log.join(" "), "met", r.met.join(" ")); assert.equal(a.s.n, L.LAST); assert.equal(b.s.n, L.LAST); assert.ok(a.t > 45 * 60 && a.t < 150 * 60); });
test("depth only grows, and every layer is met going down and again coming up", () => { let d = -1; const seen = []; for (let n = 0; n <= L.LAST; n++) { assert.ok(L.depth(n) > d); d = L.depth(n); const k = L.layerAt(n); if (seen.at(-1) !== k) seen.push(k); } assert.equal(d, 12742000); const m = LAYERS.length - 1; assert.deepEqual(seen.slice(0, m + 1), LAYERS.map((_, i) => i)); assert.equal(seen.at(-1), 0); for (let i = m + 1; i < seen.length; i++) assert.ok(seen[i] < seen[i - 1]); });
test("feeding costs money and each tenth level doubles", () => { const s = L.fresh(); assert.equal(L.feed(s, 0), false); s.coins = 1e6; assert.equal(L.feed(s, 1), false); const c = L.friendCost(s, 0); assert.ok(L.feed(s, 0)); assert.equal(s.coins, 1e6 - c); assert.equal(s.lv[0], 2); assert.ok(L.dig1(0, 10) / L.dig1(0, 9) > 2); });
test("friends join once, when their depth is reached", () => { const s = L.fresh(); assert.deepEqual(L.meet(s), []); s.n = 10; assert.deepEqual(L.meet(s), [1, 2]); assert.deepEqual(L.meet(s), []); s.n = L.LAST; L.meet(s); assert.ok(s.lv.every((l) => l)); });
test("rebirth keeps stars and finds only; saves survive nonsense; offline is capped", () => {
  const s = L.fresh(); assert.equal(L.rebirth(s), 0); s.n = 80; s.finds = { 3: 1 }; const g = L.starsFor(80); assert.equal(L.rebirth(s), g); assert.equal(s.n, 0); assert.equal(s.stars, g); assert.deepEqual(s.finds, { 3: 1 });
  for (const t of [null, "x", "{}", '{"v":1,"lv":[9,"a"],"n":-4,"coins":null}', '{"v":1,"n":1e9,"lv":[0,0]}']) { const r = L.load(t, 1).s; assert.ok(L.power(r) > 0 && r.n <= L.LAST && r.coins >= 0); }
  const o = L.fresh(); o.last = 1; const a = L.load(JSON.stringify(o), 1 + 9e9), b = L.load(JSON.stringify(o), 1 + L.OFFLINE * 1000); assert.equal(a.s.n, b.s.n); assert.ok(a.got > 0);
});
test("numbers and depths read well", () => { assert.equal(L.num(9999), "9,999"); assert.equal(L.num(12345), "1.2만"); assert.equal(L.num(1e8), "1억"); assert.equal(L.num(3.456e12), "3.4조"); assert.equal(L.depthText(5.25), "5.3m"); assert.equal(L.depthText(12262), "12.2km"); assert.equal(L.depthText(12742000), "12,742km"); });
