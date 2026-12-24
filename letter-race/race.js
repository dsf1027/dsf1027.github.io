// Who runs in what condition today. Pure and seeded, so a link replays the same race.
import { cleanWord } from "./body.js";
import { rng, grow, trial, LIMIT, GOAL } from "./sim.js";
export const MAX = 8, MAX_LEVEL = 50, MIN_LEVEL = 5;

// Lower is better: finishing time, or past the limit by how much of the track was left.
export const score = (r) => (r.finish != null ? r.finish : LIMIT + 1 + (GOAL - r.reach));
const condition = (r, power) => ({ power: power * (0.9 + r() * 0.16), tempo: 0.92 + r() * 0.14, delay: r() * 0.35 });
const run = (e, genes, opt) => ({ ...e, genes, opt, score: score(trial(e.word, genes, LIMIT, opt)) });

// aim: "first" | "last" (the place people care about). even: that place is drawn with equal chances, then a race that ends so is staged.
export function plan({ entries, seed, aim, even }, progress = () => {}) {
  const r = rng(seed), n = entries.length, genes = entries.map((e, i) => { const g = grow(e.word, e.level).g; progress((i + 1) / n / 2); return g; });
  let lanes;
  if (!even) lanes = entries.map((e, i) => { progress(0.5 + (i + 1) / n / 2); return run(e, genes[i], condition(r, 1)); });
  else {
    const target = Math.floor(r() * n), sign = aim === "last" ? 1 : -1;        // sign 1: target must have the highest score
    const table = entries.map((e, i) => { const t = [{ power: 1, tempo: 1, delay: 0 }, ...[1, 0.92, 0.8, 0.65, 0.5].map((p) => condition(r, p))].map((o) => run(e, genes[i], o)); progress(0.5 + (i + 1) / n / 2); return t; });
    const by = (list, dir) => list.slice().sort((a, b) => (a.score - b.score) * dir);
    lanes = table.map((t, i) => (i === target ? by(t, sign)[Math.floor(t.length / 2)] : t[1 + Math.floor(r() * 3)]));
    const beats = (a, b) => (a.score - b.score) * sign > 0.12;                 // a is safely on the target's side of b
    for (let i = 0; i < n; i++) if (i !== target && !beats(lanes[target], lanes[i])) lanes[i] = by(table[i], sign).filter((c) => beats(lanes[target], c)).at(-1) || by(table[i], sign)[0];
    if (lanes.some((l, i) => i !== target && !beats(lanes[target], l))) lanes[target] = by(table[target], -sign)[0];
    // Still not enough? Whoever must be slower oversleeps, longer and longer.
    for (let i = 0; i < n; i++) if (i !== target) for (let d = 1.5; !beats(lanes[target], lanes[i]); d *= 1.7) {
      const k = sign > 0 ? target : i, slow = lanes[k];
      if (d > LIMIT * 2) break;
      lanes[k] = run(entries[k], genes[k], { ...slow.opt, delay: Math.min(LIMIT, d) });
    }
    lanes.target = target;
  }
  const order = lanes.map((_, i) => i).sort((a, b) => lanes[a].score - lanes[b].score || a - b);
  return { lanes: lanes.map((l, i) => ({ ...l, place: order.indexOf(i) + 1 })), order, target: lanes.target };
}

const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const encode = (s) => "r1" + b64(JSON.stringify([s.entries.map((e) => [e.word, e.level]), s.seed, s.aim === "last" ? 1 : 0, s.even ? 1 : 0]));
export function decode(text) {
  try {
    const code = String(text).trim().replace(/^.*#/s, ""); if (!code.startsWith("r1")) return null;
    const [list, seed, last, even] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.slice(2).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))));
    const entries = list.slice(0, MAX).map(([w, l]) => ({ word: cleanWord(w), level: Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, Math.round(+l) || MIN_LEVEL)) })).filter((e, i, a) => e.word && a.findIndex((o) => o.word === e.word) === i);
    return entries.length >= 2 && Number.isInteger(seed) ? { entries, seed: seed >>> 0, aim: last ? "last" : "first", even: !!even } : null;
  } catch { return null; }
}
