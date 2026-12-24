import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../rules.js";
import { ENDS, EVENTS, say, NESTS } from "../story.js";
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// want: skills to train in turn. style: how events are answered. play: extra play sessions each week.
function raise(want, { seed = 1, style = "skill", play = 0, idle = false } = {}) {
  const r = rng(seed), s = R.fresh(); R.hatch(s, want[0], "보리"); let turn = 0, tired = 0;
  while (s.phase === "raise") {
    const plan = []; let e = s.e, m = s.m; for (let i = 0; i < 3; i++) { if (idle) plan.push(i % 2 ? "play" : "nap"); else if (e < 30) { plan.push("nap"); e += 42; } else if (m < 45 || i < play) { plan.push("play"); m += 24; e -= 7; } else { plan.push(want.reduce((a, k) => (s.s[k] + plan.filter((x) => x === k).length * 5 < s.s[a] + plan.filter((x) => x === a).length * 5 ? k : a))); e -= 14; m -= 4; turn++; } }
    const n = {}; for (const k of plan) { if (R.work(s, k, n[k] || 0, r).tired) tired++; n[k] = (n[k] || 0) + 1; }
    const o = R.endWeek(s, r); if (o && "feast" in o) R.feast(s, o.feast, R.best(s), 0.6, r); else if (o) { const v = EVENTS[o.event].a.map(([, , fx]) => (style === "skill" ? Math.max(0, ...want.map((k) => fx[k] || 0)) : fx[style] || 0)); R.choose(s, o.event, v[1] > v[0] ? 1 : 0); }
  } s.tired = tired; return s;
}
test("every ending can be reached by raising a dragon that way", () => {
  const ways = { fire: [["fire"]], water: [["water"]], sky: [["sky"]], book: [["book"]], cook: [["cook"]], song: [["song"]], firework: [["fire", "sky"]], grill: [["fire", "cook"]], rainbow: [["water", "sky"]], star: [["book", "sky"]], whale: [["song", "water"]], gold: [R.KEYS], guard: [["book"], { style: "heart", play: 1 }], prank: [["song"], { style: "prank" }], sleepy: [["fire"], { idle: true }] };
  assert.deepEqual(Object.keys(ways).sort(), Object.keys(ENDS).sort()); const low = [];
  for (const [end, [want, o = {}]] of Object.entries(ways)) { let hit = 0, top = 0, medals = 0; const other = {}; for (let i = 1; i <= 60; i++) { const s = raise(want, { ...o, seed: i * 31 }); if (s.end === end) hit++; else other[s.end] = (other[s.end] || 0) + 1; top += Math.max(...Object.values(s.s)) / 60; medals += s.medals.filter((m) => m === 1).length / 60; } console.log("#", end, `${Math.round((hit / 60) * 100)}%`, "top", Math.round(top), "golds", medals.toFixed(1), "heart", raise(want, { ...o, seed: 5 }).heart, JSON.stringify(other)); if (hit < 42) low.push(end); } assert.deepEqual(low, []);
});
test("careless play spreads over many endings", () => { const seen = {}; for (let i = 0; i < 400; i++) { const r = rng(i), s = R.fresh(); R.hatch(s, NESTS[Math.floor(r() * 6)][0], "콩"); const all = [...R.KEYS, "play", "nap", "nap"]; while (s.phase === "raise") { for (let j = 0; j < 3; j++) R.work(s, all[Math.floor(r() * all.length)], 0, r); const o = R.endWeek(s, r); if (o && "feast" in o) R.feast(s, o.feast, R.best(s), r(), r); else if (o) R.choose(s, o.event, Math.floor(r() * 2)); } seen[s.end] = (seen[s.end] || 0) + 1; } console.log("# random", JSON.stringify(seen)); assert.ok(Object.keys(seen).length >= 6); });
test("bars stay in range, tired dragons learn nothing", () => { const s = R.fresh(); R.hatch(s, "fire", "콩"); for (let i = 0; i < 300; i++) { R.work(s, [...R.KEYS, "play", "nap"][i % 8], i % 3, rng(i)); assert.ok(s.e >= 0 && s.e <= 100 && s.m >= 0 && s.m <= 100); } s.e = 3; const v = s.s.fire; assert.ok(R.work(s, "fire", 0).tired); assert.equal(s.s.fire, v); });
test("names take the right particle", () => { assert.equal(say("{이} {을} {은} {와} {아} {의} {}", "만두"), "만두가 만두를 만두는 만두와 만두야 만두의 만두"); assert.equal(say("{이} {을}", "구슬"), "구슬이 구슬을"); for (const e of EVENTS) for (const [l, t] of e.a) assert.ok(!/[{}]/.test(say(e.q + l + t, "콩"))); });
test("saves round-trip, nonsense gives a new egg, the album survives", () => { const s = R.fresh({ fire: { n: 2, name: "콩" } }, "sky"); R.hatch(s, "book", "두부"); s.week = 5; s.owed = { event: 1 }; assert.deepEqual(R.load(JSON.stringify(s)), s); for (const t of [null, "{", "{}", '{"v":1,"phase":"raise","album":{"zzz":{"n":1}}}', '{"v":1,"phase":"end","end":"no"}']) { const o = R.load(t); assert.equal(o.phase, "egg"); assert.deepEqual(o.album, {}); } const bad = R.load('{"v":1,"phase":"raise","week":-1,"album":{"gold":{"n":1,"name":"콩"}}}'); assert.equal(bad.album.gold.n, 1); });
