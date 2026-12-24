import test from "node:test";
import assert from "node:assert/strict";
import { build, cleanWord } from "../body.js";
import * as S from "../sim.js";
import * as R from "../race.js";
const E = (...w) => w.map((word) => ({ word, level: 5 }));

test("all 11172 syllables become one connected body in a sane box", () => {
  for (let c = 0xac00; c <= 0xd7a3; c++) {
    const b = build(String.fromCodePoint(c)), up = Array.from({ length: b.n }, (_, i) => i), find = (i) => (up[i] === i ? i : (up[i] = find(up[i])));
    for (const [p, q] of [...b.bones, ...b.muscles]) up[find(p)] = find(q);
    assert.equal(new Set(up.map((_, i) => find(i))).size, 1, b.word);
    assert.ok(b.x.every((v) => v >= -0.01 && v <= 1.01) && b.y.every((v) => v >= -0.01 && v <= 1.01), b.word); assert.ok(b.muscles.length >= 2 && b.bones.every((k) => k[2] > 0), b.word);
  }
});
test("words are cleaned", () => { assert.equal(cleanWord(" 김 밥!abc떡볶이집"), "김밥떡볶"); assert.equal(cleanWord("abc ㅋㅋ"), ""); assert.equal(cleanWord("가".normalize("NFD")), "가"); });
test("wave is a sine", () => { for (let t = -2; t < 3; t += 0.013) assert.ok(Math.abs(S.wave(t) - Math.sin(2 * Math.PI * t)) < 0.0012); });
test("training never gets worse and really helps", () => {
  for (const w of ["김밥", "라면", "아", "물"]) { const f = [0, 5, 10, 20].map((l) => S.grow(w, l).f); assert.ok(f[1] <= f[2] && f[2] <= f[3] && f[3] > f[0] + 4, w + f); }
});
test("same race twice, bodies stay whole, nobody sinks", () => {
  const g = S.grow("떡볶이", 5).g, a = S.trial("떡볶이", g, 20), b = S.trial("떡볶이", g, 20); assert.deepEqual(a.x, b.x); assert.ok(a.y.every((v) => v >= 0 && v < 4));
  for (const [p, q, l] of a.body.bones) assert.ok(Math.abs(Math.hypot(a.x[p] - a.x[q], a.y[p] - a.y[q]) - l) < 0.25);
});
test("every plan replays to the places it promises", () => {
  for (const even of [false, true]) for (const aim of ["first", "last"]) {
    const p = R.plan({ entries: E("김밥", "라면", "순대", "물"), seed: 11, aim, even }); assert.deepEqual(p.lanes.map((l) => l.place).sort(), [1, 2, 3, 4]);
    for (const l of p.lanes) assert.equal(R.score(S.trial(l.word, l.genes, S.LIMIT, l.opt)), l.score);
    if (even) assert.equal(p.order[aim === "first" ? 0 : 3], p.target);
  }
});
test("equal chances: the drawn place always lands on the drawn runner, evenly", () => {
  for (const aim of ["first", "last"]) {
    const n = 60, c = [0, 0, 0];
    for (let s = 0; s < n; s++) { const p = R.plan({ entries: [{ word: "슈퍼", level: 20 }, { word: "아", level: 5 }, { word: "집", level: 5 }], seed: s * 7919 + 1, aim, even: true }); const got = p.order.at(aim === "first" ? 0 : -1); assert.equal(got, p.target); c[got]++; }
    assert.ok(c.every((k) => k > n / 3 - 13 && k < n / 3 + 13), aim + c);
  }
});
test("links round-trip; junk is refused", () => {
  const s = { entries: E("김밥", "떡볶이"), seed: 4000000000, aim: "last", even: true }; assert.deepEqual(R.decode("https://x.y/#" + R.encode(s)), s);
  for (const j of ["", "r1", "r1####", "s1abc", null, R.encode({ ...s, entries: E("김밥") }), R.encode(s).slice(0, -6)]) assert.equal(R.decode(j), null);
});
