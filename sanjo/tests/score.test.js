import test from "node:test";
import assert from "node:assert/strict";
import * as S from "../score.js";

const blank = () => Array(S.N).fill(null);
const song = (o = {}) => ({ ...S.randomSong(7), props: [], ...o });
const only = (mid, o = {}) => song({ ridges: { far: blank(), mid, near: blank() }, ...o });
const plucks = (s) => S.compose(s).filter((e) => e.inst === "gayageum");

test("blank ridges are silent, drums keep going", () => {
  const e = S.compose(only(blank()));
  assert.deepEqual([...new Set(e.map((x) => x.inst))].sort(), ["janggu", "jing"]);
});
test("a rising ridge gives a rising melody", () => {
  const n = plucks(only(Array.from({ length: S.N }, (_, i) => Math.round((i / (S.N - 1)) * 62))));
  assert.ok(n.length >= 11);
  assert.equal(n[0].degree, 0); assert.equal(n.at(-1).degree, 11);
  n.slice(1).forEach((x, i) => assert.ok(x.midi >= n[i].midi));
});
test("flat ground shakes; steep ground is busier than flat", () => {
  const flat = plucks(only(Array(S.N).fill(30)));
  const steep = plucks(only(Array.from({ length: S.N }, (_, i) => (i % 8 < 4 ? 10 : 55))));
  assert.ok(flat.every((x) => x.orn === "shake"));
  assert.ok(steep.length > flat.length);
});
test("every pitch belongs to the chosen mode", () => {
  for (const mode of ["pyeong", "gyemyeon"]) for (let seed = 0; seed < 40; seed++) {
    const allowed = S.MODES[mode].scale.map((x) => (x + 50) % 12);
    for (const e of S.compose(S.randomSong(seed, { mode })))
      for (const m of [e.midi, ...(e.points || []).map((p) => p.midi)]) if (m != null) assert.ok(allowed.includes(m % 12));
  }
});
test("no event is NaN or outside the loop; phrases fit", () => {
  for (const jd of Object.keys(S.JANGDAN)) for (let seed = 0; seed < 60; seed++) {
    const s = S.randomSong(seed, { jd }), total = S.totalSteps(jd);
    for (const e of S.compose(s)) {
      assert.ok(e.s >= 0 && e.s < total + 4);
      if (e.inst === "gayageum" && !e.run) assert.ok(e.len > 0 && e.s + e.len <= total);
      if (e.inst === "daegeum") { assert.ok(e.len > 0 && e.s + e.len <= total); assert.ok(e.points.every((p) => p.s < e.len)); }
    }
  }
});
test("gap in a ridge is a rest", () => {
  const r = Array(S.N).fill(30); for (let i = 40; i < 60; i++) r[i] = null;
  assert.ok(plucks(only(r)).every((e) => e.u < 0.43 || e.u > 0.61));
});
test("hangul is decomposed", () => {
  assert.deepEqual(S.jamo("가"), [0, 0, 0]); assert.deepEqual(S.jamo("힣"), [18, 20, 27]); assert.equal(S.jamo("A"), null);
});
test("same name same mountain; different name different mountain; vowels set height", () => {
  assert.deepEqual(S.nameSong("홍길동"), S.nameSong(" 홍 길동 "));
  assert.notDeepEqual(S.nameSong("홍길동").ridges.mid, S.nameSong("홍길순").ridges.mid);
  const top = (t) => Math.max(...S.nameSong(t).ridges.mid.filter((v) => v != null));
  assert.ok(top("가나다") > top("거너더"));
  assert.equal(S.nameSong("   "), null);
  for (const t of ["A", "🙂", "가나다라마바사아자차카타파하", "Kim"]) assert.equal(S.nameSong(t).ridges.mid.length, S.N);
});
test("share code round-trips, also from a full link", () => {
  for (let seed = 1; seed < 50; seed++) {
    const s = S.randomSong(seed * 80000001 >>> 0, { name: "봄🙂a", night: seed % 2 === 0, mode: "gyemyeon", jd: "hwimori", season: "winter" });
    const d = S.decode("https://x.test/sanjo/#" + S.encode(s));
    assert.deepEqual({ ...d, props: 0 }, { ...s, props: 0 });
    d.props.forEach((p, i) => assert.ok(Math.abs(p.x - s.props[i].x) < 0.01));
    assert.equal(S.encode(d), S.encode(s));
  }
});
test("broken codes are refused, never thrown", () => {
  const good = S.encode(S.randomSong(3));
  for (const c of ["", "hello", "s1", good.slice(0, 200), good.slice(0, -1), good + "!", null, "s1" + "_".repeat(320)]) assert.equal(S.decode(c), null);
  for (let i = 0; i < 300; i++) { const a = [...good]; a[2 + ((i * 37) % (a.length - 2))] = "_-9zA"[i % 5]; const d = S.decode(a.join("")); if (d) S.compose(d); }
});
test("a fast stroke leaves no holes, in either direction; erase blanks", () => {
  for (const pts of [[{ u: 0, v: 0 }, { u: 1, v: 62 }], [{ u: 1, v: 62 }, { u: 0, v: 0 }]]) {
    const r = S.drawInto(blank(), pts); assert.ok(r.every((v) => v != null)); assert.ok(r[90] > r[5]);
  }
  assert.ok(S.drawInto(Array(S.N).fill(9), [{ u: 0, v: 0 }, { u: 1, v: 0 }], true).every((v) => v == null));
});
