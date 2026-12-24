// Pure logic: ridgelines -> score, Hangul -> ridgelines, share codes. No DOM, no audio.
export const N = 96;            // samples across the painting for every ridge
export const LAYERS = ["far", "mid", "near"];
export const TOP = 62;          // ridge heights are integers 0..62; null = left blank (silence)

// Janggu strokes by step. Simplified basic patterns; players vary them freely.
export const JANGDAN = {
  gutgeori:  { name: "굿거리", steps: 12, beat: 3, bars: 8,  step: 0.30,
    hits: { 0: "deong", 2: "gideok", 3: "kung", 5: "roll", 6: "kung", 8: "gideok", 9: "kung", 11: "roll" } },
  semachi:   { name: "세마치", steps: 9,  beat: 3, bars: 10, step: 0.235,
    hits: { 0: "deong", 3: "deong", 5: "deok", 6: "kung", 7: "deok" } },
  jajinmori: { name: "자진모리", steps: 12, beat: 3, bars: 12, step: 0.165,
    hits: { 0: "deong", 3: "deong", 6: "deong", 8: "deok", 9: "kung", 10: "deok" } },
  hwimori:   { name: "휘모리", steps: 8,  beat: 2, bars: 16, step: 0.145,
    hits: { 0: "deong", 2: "deok", 3: "deok", 4: "kung", 5: "deok", 6: "kung" } },
};
export const MODES = {
  pyeong:   { name: "평조",   scale: [0, 2, 5, 7, 9] },
  gyemyeon: { name: "계면조", scale: [0, 3, 5, 7, 10] },
};
export const SEASONS = { spring: "봄", summer: "여름", autumn: "가을", winter: "겨울" };
export const PROPS = { fall: "폭포", pavilion: "정자", geese: "기러기" };
const BASE = { far: 62, mid: 50, near: 38 };
const DEGREES = { far: 8, mid: 12, near: 6 };   // mid = the 12 strings of a gayageum

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}

export function midiOf(layer, degree, mode) {
  const s = MODES[mode].scale;
  return BASE[layer] + 12 * Math.floor(degree / 5) + s[((degree % 5) + 5) % 5];
}
export const degreeOf = (layer, v) => Math.round((clamp(v, 0, TOP) / TOP) * (DEGREES[layer] - 1));

// Height at a fractional position 0..1; null where the painting is blank.
export function heightAt(ridge, u) {
  const p = clamp(u, 0, 1) * (N - 1), i = Math.floor(p), a = ridge[i], b = ridge[Math.min(N - 1, i + 1)];
  if (a == null) return p - i > 0.5 ? b : null;
  if (b == null) return p - i > 0.5 ? null : a;
  return a + (b - a) * (p - i);
}

export function totalSteps(jd) { return JANGDAN[jd].steps * JANGDAN[jd].bars; }
export function duration(song) { return totalSteps(song.jd) * JANGDAN[song.jd].step; }

function gayageum(song, total) {
  const { beat, steps } = JANGDAN[song.jd], out = [];
  let last = null, lastStep = -99;
  for (let s = 0; s < total; s++) {
    const u = s / total, v = heightAt(song.ridges.mid, u);
    if (v == null) { last = null; continue; }
    const d = degreeOf("mid", v), inBeat = s % beat;
    const before = heightAt(song.ridges.mid, Math.max(0, u - 1 / total)), after = heightAt(song.ridges.mid, Math.min(1, u + 1 / total));
    const peak = before != null && after != null && v > before && v >= after;
    const move = last == null ? 99 : Math.abs(d - last), gap = s - lastStep;
    // On the beat and just before it (long-short lilt) small moves count; elsewhere only steep slopes do.
    const need = inBeat === 0 || (beat === 3 && inBeat === 2) ? 1 : 2;
    const hold = inBeat === 0 && (gap >= beat * 2 || s % steps === 0);
    if (!(move >= need || hold || (peak && move >= 1))) continue;
    out.push({ s, u, inst: "gayageum", degree: d, midi: midiOf("mid", d, song.mode),
      vel: clamp(0.62 + (s % steps === 0 ? 0.25 : inBeat === 0 ? 0.12 : 0) + (peak ? 0.15 : 0), 0, 1),
      from: last == null ? 0 : d - last, peak });
    last = d; lastStep = s;
  }
  out.forEach((e, i) => {
    e.len = (i + 1 < out.length ? out[i + 1].s : total) - e.s;
    // Flat ground: shake the string (nonghyeon). Gyemyeonjo falling onto its third or seventh: break the note.
    const deg = e.degree % 5;
    e.orn = song.mode === "gyemyeon" && e.from < 0 && (deg === 1 || deg === 4) && e.len >= 2 ? "break"
      : e.len >= beat ? "shake" : e.peak && e.len >= 2 ? "scoop" : null;
  });
  return out;
}

function daegeum(song, total) {
  const { beat, steps } = JANGDAN[song.jd], out = [];
  let phrase = null;
  const close = (s) => { if (phrase && s - phrase.s >= beat) { phrase.len = s - phrase.s; out.push(phrase); } phrase = null; };
  for (let s = 0; s < total; s += beat) {
    const v = heightAt(song.ridges.far, s / total);
    if (v == null) { close(s); continue; }
    if (phrase && s - phrase.s >= steps * 2) close(s - beat / 2);          // breathe every two bars
    const d = degreeOf("far", v), midi = midiOf("far", d, song.mode);
    if (!phrase) phrase = { s, u: s / total, inst: "daegeum", points: [{ s: 0, midi }], vel: 0.8 };
    else {
      const p = phrase.points.at(-1);
      if (p.midi !== midi && (s - phrase.s - p.s >= beat * 2 || Math.abs(p.midi - midi) >= 5)) phrase.points.push({ s: s - phrase.s, midi });
    }
  }
  close(total);
  return out;
}

function geomungo(song, total) {
  const { beat, steps } = JANGDAN[song.jd], out = [];
  let last = null;
  for (let s = 0; s < total; s += beat) {
    const v = heightAt(song.ridges.near, s / total);
    if (v == null) { last = null; continue; }
    const bar = s % steps, first = bar === 0, half = bar === Math.floor(steps / beat / 2) * beat;
    let d = degreeOf("near", v);
    if (first) d = d < 2 ? 0 : d < 5 ? 3 : 5;                                // bar lines rest on the root or the fifth
    if (!(first || half || (last != null && Math.abs(d - last) >= 1))) continue;
    out.push({ s, u: s / total, inst: "geomungo", degree: d, midi: midiOf("near", d, song.mode), vel: first ? 0.95 : 0.7, len: beat * 2 });
    last = d;
  }
  return out;
}

function props(song, total) {
  return song.props.flatMap((p) => {
    const s = Math.min(total - 1, Math.round(p.x * total)), u = p.x;
    if (p.type === "pavilion") return [{ s, u, inst: "chime", vel: 0.7, y: p.y }];
    if (p.type === "geese") return [[0, 6], [1, 5], [2, 7], [3, 5]].map(([k, d]) =>
      ({ s: s + k * 0.8, u, inst: "sogeum", midi: midiOf("far", d + 1, song.mode), len: 1.4, vel: 0.5, y: p.y }));
    return Array.from({ length: 10 }, (_, k) =>                              // waterfall: a run down the strings
      ({ s: s + k * 0.38, u, inst: "gayageum", degree: 11 - k, midi: midiOf("mid", 11 - k, song.mode), vel: 0.42, len: 3, orn: null, run: true, y: p.y }));
  });
}

function janggu(song) {
  const j = JANGDAN[song.jd], out = [];
  for (let b = 0; b < j.bars; b++) {
    const fill = b % 4 === 3;
    for (const [k, hit] of Object.entries(j.hits)) {
      const s = b * j.steps + +k;
      out.push({ s, u: s / (j.steps * j.bars), inst: "janggu", hit: fill && +k === j.steps - j.beat ? "deong" : hit, vel: +k === 0 ? 1 : 0.72 });
    }
  }
  return out;
}

export function compose(song) {
  const total = totalSteps(song.jd);
  return [{ s: 0, u: 0, inst: "jing", vel: 0.6 }, ...janggu(song), ...geomungo(song, total), ...gayageum(song, total), ...daegeum(song, total), ...props(song, total)]
    .sort((a, b) => a.s - b.s);
}

// ---- making ridges ----
const smooth = (t) => t * t * (3 - 2 * t);
export function through(points, from = 0, to = 1) {
  const r = Array(N).fill(null);
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    if (u < from || u > to) continue;
    let k = points.findIndex((p) => p[0] >= u);
    if (k < 0) k = points.length - 1;
    const b = points[k], a = points[Math.max(0, k - 1)], w = b[0] - a[0];
    r[i] = Math.round(clamp(w > 0 ? a[1] + (b[1] - a[1]) * smooth((u - a[0]) / w) : b[1], 0, TOP));
  }
  return r;
}

export function randomSong(seed, keep = {}) {
  const r = rng(seed), flip = r() < 0.5, X = (x) => (flip ? 1 - x : x);
  const range = (from, to, count, lo, hi, crown) => {
    const pts = [];
    for (let i = 0; i <= count * 2; i++) {
      const x = from + ((to - from) * (i + (i % 2 ? (r() - 0.5) * 0.5 : 0))) / (count * 2);
      const env = Math.exp(-(((x - crown) / 0.3) ** 2));
      pts.push([X(x), lo + (hi - lo) * (i % 2 ? env * (0.7 + 0.3 * r()) + 0.16 * r() : env * 0.42 * r() + 0.06)]);
    }
    pts.sort((a, b) => a[0] - b[0]);
    return through(pts, Math.min(X(from), X(to)), Math.max(X(from), X(to)));
  };
  const ridges = {
    far: range(0.16, 1, 5, 12, 58, 0.72),
    mid: range(0, 0.94, 6 + Math.floor(r() * 3), 5, 60, 0.3 + r() * 0.12),
    near: range(0.46, 1, 3, 4, 44, 0.94),
  };
  // The pavilion stands on the front hill; 0.9 and 0.48 are the near band of the painting.
  const px = X(0.66 + r() * 0.1), py = 0.92 - (heightAt(ridges.near, px) ?? 20) / TOP * 0.48;
  return { jd: "gutgeori", mode: "pyeong", season: "spring", night: false, name: "산조", ...keep, seed, ridges,
    props: [{ type: "pavilion", x: px, y: py }, { type: "geese", x: X(0.62 + r() * 0.1), y: 0.17 }],
  };
}

// Split a precomposed Hangul syllable into initial / vowel / final indexes.
export function jamo(ch) {
  const c = ch.codePointAt(0) - 0xac00;
  return c < 0 || c > 11171 ? null : [Math.floor(c / 588), Math.floor((c % 588) / 28), c % 28];
}
const TENSE = [1, 4, 8, 10, 13], ASPIRATED = [14, 15, 16, 17, 18];           // ㄲㄸㅃㅆㅉ / ㅊㅋㅌㅍㅎ
const BRIGHT = [0, 1, 2, 3, 8, 9, 10, 11, 12], DARK = [4, 5, 6, 7, 13, 14, 15, 16, 17]; // ㅏㅗ family / ㅓㅜ family
// Bright vowels raise high peaks and dark vowels low ones; hard initials sharpen them; a final consonant cuts a valley.
export function nameSong(text, keep = {}) {
  const chars = [...text.replace(/\s+/g, "")].slice(0, 12);
  if (!chars.length) return null;
  const seed = hash(chars.join("")), r = rng(seed), reps = Math.max(1, Math.ceil(5 / chars.length));
  const pts = [], n = chars.length * reps;
  for (let i = 0; i < n; i++) {
    const c = chars[i % chars.length];
    const [ini, vow, fin] = jamo(c) || [c.codePointAt(0) % 19, c.codePointAt(0) % 21, c.codePointAt(0) % 28];
    const rep = Math.floor(i / chars.length), lift = [0, -7, 5, -3, 2][rep % 5];
    const peak = (BRIGHT.includes(vow) ? 48 : DARK.includes(vow) ? 30 : 39) + (vow % 4) * 2.5 + lift;
    const hard = TENSE.includes(ini) ? 2 : ASPIRATED.includes(ini) ? 1 : 0, width = [0.36, 0.22, 0.14][hard];
    const x0 = i / n, w = 1 / n, at = x0 + w * (0.34 + (ini % 5) * 0.05);
    pts.push([x0 + w * 0.02, fin ? 14 + (ini % 4) * 2 : 22 + (ini % 4) * 2], [at - w * width * 0.5, peak * 0.74], [at, peak + hard * 4], [at + w * width, peak * 0.7]);
    if (fin) pts.push([x0 + w * 0.88, 6 + (fin % 7) * 2]);
  }
  pts.push([1, 16]);
  pts.sort((a, b) => a[0] - b[0]);
  const base = randomSong(seed, keep);
  return { ...base, name: chars.slice(0, 4).join(""), ridges: { ...base.ridges, mid: through(pts, 0.02 + r() * 0.02, 0.98) } };
}

// ---- share code: "s1" + base64url of packed bits ----
const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const JD = Object.keys(JANGDAN), MD = Object.keys(MODES), SN = Object.keys(SEASONS), PR = Object.keys(PROPS);
export const MAX_PROPS = 12;
export function encode(song) {
  const q = [JD.indexOf(song.jd) | (MD.indexOf(song.mode) << 2) | (song.night ? 8 : 0), SN.indexOf(song.season)];
  for (let i = 0; i < 6; i++) q.push(Math.floor(song.seed / 64 ** i) % 64);
  for (const l of LAYERS) for (const v of song.ridges[l]) q.push(v == null ? 63 : v);
  q.push(song.props.length);
  for (const p of song.props) q.push(PR.indexOf(p.type), Math.round(p.x * 63), Math.round(p.y * 63));
  for (const c of [...song.name].slice(0, 4)) { const n = c.codePointAt(0); q.push(n % 64, Math.floor(n / 64) % 64, Math.floor(n / 4096) % 64, Math.floor(n / 262144)); }
  return "s1" + q.map((v) => ALPHA[v]).join("");
}
export function decode(text) {
  const code = String(text).trim().replace(/^.*#/s, "");
  if (!code.startsWith("s1")) return null;
  const q = [...code.slice(2)].map((c) => ALPHA.indexOf(c));
  if (q.includes(-1) || q.length < 9 + N * 3) return null;
  let i = 0;
  const head = q[i++], season = SN[q[i++]];
  let seed = 0;
  for (let k = 0; k < 6; k++) seed += q[i++] * 64 ** k;
  const ridges = {};
  for (const l of LAYERS) { ridges[l] = q.slice(i, i + N).map((v) => (v === 63 ? null : v)); i += N; }
  const count = q[i++], props = [];
  if (!season || head > 15 || count > MAX_PROPS || q.length < i + count * 3 || (q.length - i - count * 3) % 4) return null;
  for (let k = 0; k < count; k++) { const type = PR[q[i++]]; if (!type) return null; props.push({ type, x: q[i++] / 63, y: q[i++] / 63 }); }
  let name = "";
  while (i < q.length && [...name].length < 4) { const n = q[i] + q[i + 1] * 64 + q[i + 2] * 4096 + q[i + 3] * 262144; i += 4; if (n > 0x10ffff) return null; name += String.fromCodePoint(n); }
  return { jd: JD[head & 3], mode: MD[(head >> 2) & 1], night: !!(head & 8), season, seed: seed >>> 0, ridges, props, name };
}

// Write a drawn stroke (list of {u, v}) into a ridge, filling the samples between points.
export function drawInto(ridge, pts, erase = false) {
  const out = ridge.slice();
  const put = (i, v) => { if (i >= 0 && i < N) out[i] = erase ? null : Math.round(clamp(v, 0, TOP)); };
  pts.forEach((p, k) => {
    const a = pts[Math.max(0, k - 1)], i0 = Math.round(a.u * (N - 1)), i1 = Math.round(p.u * (N - 1)), n = Math.abs(i1 - i0);
    for (let j = 0; j <= n; j++) put(i0 + Math.sign(i1 - i0) * j, n ? a.v + ((p.v - a.v) * j) / n : p.v);
  });
  return out;
}
