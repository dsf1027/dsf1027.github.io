// Hangul -> skeleton. Every jamo is a rigid part made of strokes; muscles tie the parts together.
const INI = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", VOW = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
const FIN = ["", "ㄱ", "ㄲ", "ㄱㅅ", "ㄴ", "ㄴㅈ", "ㄴㅎ", "ㄷ", "ㄹ", "ㄹㄱ", "ㄹㅁ", "ㄹㅂ", "ㄹㅅ", "ㄹㅌ", "ㄹㅍ", "ㄹㅎ", "ㅁ", "ㅂ", "ㅂㅅ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const ring = (cx, cy, rx, ry) => [[0, 1], [0.7071, 0.7071], [1, 0], [0.7071, -0.7071], [0, -1], [-0.7071, -0.7071], [-1, 0], [-0.7071, 0.7071], [0, 1]].map(([x, y]) => [cx + x * rx, cy + y * ry]);
// Strokes in a unit box, y up.
const C = {
  ㄱ: [[[0, 1], [1, 1], [0.85, 0]]], ㄴ: [[[0, 1], [0, 0], [1, 0]]], ㄷ: [[[1, 1], [0, 1], [0, 0], [1, 0]]], ㄹ: [[[0, 1], [1, 1], [1, 0.5], [0, 0.5], [0, 0], [1, 0]]],
  ㅁ: [[[0, 1], [1, 1], [1, 0], [0, 0], [0, 1]]], ㅂ: [[[0, 1], [0, 0], [1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]], ㅅ: [[[0.5, 1], [0.5, 0.65], [0, 0]], [[0.5, 0.65], [1, 0]]], ㅇ: [ring(0.5, 0.5, 0.5, 0.5)],
  ㅈ: [[[0, 1], [0.5, 1], [1, 1]], [[0.5, 1], [0.5, 0.6], [0, 0]], [[0.5, 0.6], [1, 0]]], ㅊ: [[[0.5, 1], [0.5, 0.78]], [[0, 0.78], [0.5, 0.78], [1, 0.78]], [[0.5, 0.78], [0.5, 0.5], [0, 0]], [[0.5, 0.5], [1, 0]]],
  ㅋ: [[[0, 1], [1, 1], [0.93, 0.5], [0.85, 0]], [[0, 0.5], [0.93, 0.5]]], ㅌ: [[[1, 1], [0, 1], [0, 0.5], [0, 0], [1, 0]], [[0, 0.5], [1, 0.5]]],
  ㅍ: [[[0, 1], [0.28, 1], [0.72, 1], [1, 1]], [[0, 0], [0.28, 0], [0.72, 0], [1, 0]], [[0.28, 1], [0.28, 0]], [[0.72, 1], [0.72, 0]]], ㅎ: [[[0.5, 1], [0.5, 0.82]], [[0, 0.82], [0.5, 0.82], [1, 0.82]], [[0.5, 0.82], [0.5, 0.62]], ring(0.5, 0.31, 0.42, 0.31)],
};
for (const [d, s] of [["ㄲ", "ㄱ"], ["ㄸ", "ㄷ"], ["ㅃ", "ㅂ"], ["ㅆ", "ㅅ"], ["ㅉ", "ㅈ"]]) C[d] = pair(C[s], C[s]);
function pair(a, b) { const f = (o) => (l) => l.map(([x, y]) => [x * 0.46 + o, y]); return [...a.map(f(0)), ...b.map(f(0.54))]; }
const finStrokes = (f) => (f.length === 1 ? C[f] : pair(C[f[0]], C[f[1]]));
// Vowels: [box kind, strokes of the upright part (box 0..1), strokes of the lying part]
const up = (bars, right, legs = 1) => legs === 1 ? [[[right ? 0.2 : 0.8, 1], ...bars.map((y) => [right ? 0.2 : 0.8, y]), [right ? 0.2 : 0.8, 0]], ...bars.map((y) => [[right ? 0.2 : 0.8, y], [right ? 1 : 0, y]])]
  : [[[0.35, 1], ...bars.map((y) => [0.35, y]), [0.35, 0]], [[1, 1], ...bars.map((y) => [1, y]), [1, 0]], ...bars.map((y) => (right ? [[0.35, y], [1, y]] : [[0, y], [0.35, y]]))];
const flat = (xs, above) => [[[0, above ? 0 : 1], ...xs.map((x) => [x, above ? 0 : 1]), [1, above ? 0 : 1]], ...xs.map((x) => [[x, above ? 0 : 1], [x, above ? 1 : 0]])];
const V = {
  ㅏ: [up([0.5], true)], ㅐ: [up([0.5], true, 2)], ㅑ: [up([0.65, 0.35], true)], ㅒ: [up([0.65, 0.35], true, 2)], ㅓ: [up([0.5], false)], ㅔ: [up([0.5], false, 2)], ㅕ: [up([0.65, 0.35], false)], ㅖ: [up([0.65, 0.35], false, 2)], ㅣ: [[[[0.6, 1], [0.6, 0.5], [0.6, 0]]]],
  ㅗ: [null, flat([0.5], true)], ㅛ: [null, flat([0.3, 0.7], true)], ㅜ: [null, flat([0.5], false)], ㅠ: [null, flat([0.3, 0.7], false)], ㅡ: [null, [[[0, 0.5], [0.5, 0.5], [1, 0.5]]]],
};
for (const [k, a, b] of [["ㅘ", "ㅏ", "ㅗ"], ["ㅙ", "ㅐ", "ㅗ"], ["ㅚ", "ㅣ", "ㅗ"], ["ㅝ", "ㅓ", "ㅜ"], ["ㅞ", "ㅔ", "ㅜ"], ["ㅟ", "ㅣ", "ㅜ"], ["ㅢ", "ㅣ", "ㅡ"]]) V[k] = [V[a][0], V[b][1]];

export const cleanWord = (t) => [...String(t).normalize("NFC").replace(/\s+/g, "")].filter((c) => c >= "가" && c <= "힣").slice(0, 4).join("");
function parts(ch) {
  const c = ch.codePointAt(0) - 0xac00, ini = INI[Math.floor(c / 588)], vow = VOW[Math.floor((c % 588) / 28)], fin = FIN[c % 28], [stand, lie] = V[vow], out = [];
  const lo = fin ? 0.44 : 0, put = (name, role, strokes, x0, y0, x1, y1) => out.push({ name, role, strokes: strokes.map((l) => l.map(([x, y]) => [x0 + x * (x1 - x0), y0 + y * (y1 - y0)])) });
  const h = 1 - lo;
  if (stand && lie) { put(ini, "ini", C[ini], 0.06, lo + h * 0.46, 0.56, 1); put(vow, "vow", lie, 0, lo + h * 0.06, 0.64, lo + h * 0.34); put(vow, "vow", stand, 0.7, lo, 1, 1); }
  else if (stand) { put(ini, "ini", C[ini], 0, lo + h * (fin ? 0.12 : 0.2), 0.54, lo + h * 0.95); put(vow, "vow", stand, 0.64, lo, 1, 1); }
  else { put(ini, "ini", C[ini], 0.2, lo + h * 0.48, 0.8, 1); put(vow, "vow", lie, 0, lo + h * 0.03, 1, lo + h * 0.36); }
  if (fin) put(fin, "fin", finStrokes(fin), 0.14, 0, 0.86, 0.34);
  return out;
}

const cache = new Map();
// { x, y: node positions; parts: [{role, ch, nodes, lines}]; bones: [a, b, length]; muscles: [a, b, length] }
export function build(word) {
  if (cache.has(word)) return cache.get(word);
  const x = [], y = [], P = [], bones = [], muscles = [], dist = (a, b) => Math.sqrt((x[a] - x[b]) ** 2 + (y[a] - y[b]) ** 2);
  [...word].forEach((ch, s) => parts(ch).forEach((p) => {
    const nodes = [], lines = p.strokes.map((l) => l.map(([px, py]) => {
      const X = px + s * 1.14; let n = nodes.find((k) => (x[k] - X) ** 2 + (y[k] - py) ** 2 < 1e-4);
      if (n == null) { n = x.length; x.push(X); y.push(py); nodes.push(n); } return n;
    }));
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) bones.push([nodes[i], nodes[j], dist(nodes[i], nodes[j])]);
    P.push({ role: p.role, name: p.name, s, nodes, lines });
  }));
  // Tie two parts with four crossing muscles between their nearest and widest corners.
  const tie = (A, B) => {
    const pairs = A.nodes.flatMap((a) => B.nodes.map((b) => [a, b, dist(a, b)])).sort((p, q) => p[2] - q[2] || p[0] - q[0] || p[1] - q[1]), used = [];
    for (const p of pairs) { if (used.length === 4) break; if (used.filter((q) => q[0] === p[0]).length < 2 && used.filter((q) => q[1] === p[1]).length < 2) used.push(p); }
    muscles.push(...used);
  };
  for (let s = 0; s < word.length; s++) {
    const here = P.filter((p) => p.s === s), next = P.filter((p) => p.s === s + 1);
    for (let i = 0; i < here.length; i++) for (let j = i + 1; j < here.length; j++) tie(here[i], here[j]);
    if (next.length) { tie(here.find((p) => p.role === "vow" ), next[0]); tie(here.at(-1), next.at(-1)); }
  }
  const b = { word, n: x.length, x, y, parts: P, bones, muscles, genes: muscles.length * 2 + 1 };
  cache.set(word, b); return b;
}
