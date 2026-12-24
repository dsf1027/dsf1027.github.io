import test from "node:test";
import assert from "node:assert/strict";
import * as L from "../logic.js";
import { KINDS, TEMPERS, TALKS } from "../data.js";
import { rng } from "./rng.js";

// A plausible player who wants one temper: taps now and then, wipes when dusty, answers for the goal.
function play(s, kind, goal, r) {
  assert.ok(L.adopt(s, kind)); let t = 0;
  while (s.obj.age < 100) {
    L.advance(s, 1); t++; assert.ok(t < 3600, "takes over an hour"); if (t % 2 === 0) L.tap(s);
    const o = s.obj; if (o.dust > 14) for (let i = 0; i < 6; i++) L.wipe(s);
    if (o.food < 25) L.feed(s);
    const q = L.nextTalk(s, r); if (q != null && t % 3 === 0) { const [x, y] = [TALKS[q][2][1], TALKS[q][3][1]]; L.answer(s, q, x === goal ? 0 : y === goal ? 1 : o.t[x] <= o.t[y] ? 0 : 1); }   // else feed the lower bar
    if (o.sumo === 0 && (goal === "him" || o.t.him < 6)) L.sumo(s, r() < 0.6 ? 2 : 1);
  }
  return t;
}
test("a player who aims for a temper gets it, for every object, in minutes", () => {
  const r = rng(4); let hit = 0, n = 0; const times = [];
  for (const kind in KINDS) for (const goal in TEMPERS) for (let k = 0; k < 5; k++) { const s = L.fresh(); times.push(play(s, kind, goal, r)); const h = L.hatch(s); n++; if (h.temper === goal) hit++; assert.equal(s.obj, null); assert.equal(s.done[h.id], 1); }
  times.sort((a, b) => a - b); console.log("# minutes to a dokkaebi:", (times[0] / 60).toFixed(1), (times.at(-1) / 60).toFixed(1), "aimed and got:", hit + "/" + n);
  assert.ok(hit / n > 0.9); assert.ok(times[0] > 150 && times.at(-1) < 600);
});
test("the whole collection never gets stuck for sparks", () => {
  const s = L.fresh(), r = rng(9); let t = 0;
  for (const kind in KINDS) for (const goal in TEMPERS) { let w = 0; while (s.sparks < L.adoptCost(s)) { L.advance(s, 1); L.tap(s); w++; assert.ok(w < 600); } t += w + play(s, kind, goal, r); L.hatch(s); for (const u of ["lamp", "cushion", "bat"]) if (s.sparks > L.upCost(s, u) + 150) L.buy(s, u); }
  console.log("# hours for 24:", (t / 3600).toFixed(1)); assert.ok(L.kin(s) === 24 && t < 3 * 3600);
});
test("neglect slows growth but never kills or reverses", () => { const s = L.fresh(); L.adopt(s, "fan"); let p = 0; for (let i = 0; i < 2000; i++) { L.advance(s, 1); assert.ok(s.obj.age >= p); p = s.obj.age; } assert.ok(L.unwell(s.obj) && p > 40); });
test("actions respect cost, cooldown and limits", () => {
  const s = L.fresh(); assert.equal(L.feed(s), false); assert.equal(L.adopt(s, "nope"), false); assert.ok(L.adopt(s, "shoe")); assert.equal(L.adopt(s, "shoe"), false); assert.equal(L.feed(s), false); assert.equal(L.nextTalk(s), null); assert.equal(L.hatch(s), null);
  s.obj.age = 10; const q = L.nextTalk(s); assert.ok(L.answer(s, q, 0)); assert.equal(L.answer(s, q, 0), null); assert.equal(L.nextTalk(s), null); L.sumo(s, 3); const a = s.obj.age; L.sumo(s, 3); assert.equal(s.obj.age, a); s.obj.dust = 0.5; assert.equal(L.wipe(s), false); assert.equal(L.buy(s, "lamp"), false); s.sparks = 1e9; for (let i = 0; i < 30; i++) L.buy(s, "lamp"); assert.equal(s.up.lamp, 8);
});
test("coming home: credit is capped, the last year waits, clocks turned back are harmless", () => {
  const s = L.fresh(); s.done["fan-him"] = 2; L.adopt(s, "fan"); s.last = 1e12; const txt = JSON.stringify(s);
  let r = L.load(txt, 1e12 + 1e10); assert.equal(r.away, L.OFFLINE); assert.equal(r.s.obj.age, 99); assert.equal(Math.round(r.sparks), 0.5 * L.OFFLINE); r = L.load(txt, 1e12 - 1e9); assert.equal(r.away, 0); assert.equal(r.s.obj.age, 0);
});
test("damaged saves never throw", () => { for (const t of [null, "", "{", "[]", "null", '{"v":1}', '{"v":1,"obj":{"kind":"constructor"}}', '{"v":1,"obj":{"kind":"fan","age":"x","t":5,"seen":[999,"a"]},"up":null,"done":{"zzz":3},"sparks":-5,"last":"q"}']) { const { s } = L.load(t, 5); L.advance(s, 1); assert.ok(s.sparks >= 0 && Number.isFinite(s.sparks)); if (s.obj) { L.nextTalk(s); L.temper(s.obj); } } });
test("content is complete and steers every way", () => {
  for (const k in KINDS) { assert.equal(Object.keys(KINDS[k].endings).length, 4); assert.equal(TALKS.filter((t) => t[0] === k).length, 3); }
  const c = {}; for (const [, q, a, b] of TALKS) { assert.ok(q && a[0] && a[2] && b[0] && b[2]); assert.notEqual(a[1], b[1]); for (const x of [a, b]) { assert.ok(TEMPERS[x[1]]); c[x[1]] = (c[x[1]] || 0) + 1; } } console.log("#", JSON.stringify(c)); assert.ok(Object.values(c).every((n) => n >= 14));
});
