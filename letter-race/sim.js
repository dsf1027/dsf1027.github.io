// Deterministic physics and evolution. Only + - * / and sqrt are used, because Math.sin and friends differ between browsers;
// the same word, training and seed must give the same race everywhere.
import { build } from "./body.js";
export const DT = 1 / 90, GOAL = 15, LIMIT = 45, G = 9;

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; }
export function wave(t) { t -= Math.floor(t); const u = t < 0.5 ? t : t - 0.5, p = 16 * u * (0.5 - u), v = 0.225 * (p * p - p) + p; return t < 0.5 ? v : -v; }  // sine of t turns

// Genes (0..1): [amplitude, phase] per muscle, then tempo.
export class Runner {
  constructor(word, genes, { power = 1, tempo = 1, delay = 0 } = {}) {
    const b = this.body = build(word); this.genes = genes; this.delay = delay; this.t = 0; this.finish = null;
    this.x = Float64Array.from(b.x); this.y = Float64Array.from(b.y, (v) => v + 0.02); this.ox = this.x.slice(); this.oy = this.y.slice(); this.hit = 0;
    this.hz = (0.9 + genes.at(-1) * 1.5) * tempo; this.amp = b.muscles.map((_, i) => (0.04 + genes[i * 2] * 0.36) * power);
    let m = 0; for (const v of b.x) m = Math.max(m, v); this.nose = m; const w = m; for (let i = 0; i < b.n; i++) { this.x[i] -= w; this.ox[i] -= w; } this.pos = this.lead(); this.reach = 0;
  }
  lead() { let s = 0; for (let i = 0; i < this.body.n; i++) s += this.x[i]; return s / this.body.n + this.nose / 2; }   // distance run, 0 at the start line
  step() {
    const { x, y, ox, oy, body: { n, bones, muscles }, genes } = this; this.t += DT; this.hit = 0;
    const on = this.t - this.delay, ramp = on <= 0 ? 0 : on < 0.6 ? on / 0.6 : 1;
    for (let i = 0; i < n; i++) {
      let vx = (x[i] - ox[i]) * 0.996, vy = (y[i] - oy[i]) * 0.996 - G * DT * DT; const v = vx * vx + vy * vy; if (v > 0.0064) { const k = 0.08 / Math.sqrt(v); vx *= k; vy *= k; }
      ox[i] = x[i]; oy[i] = y[i]; x[i] += vx; y[i] += vy;
    }
    for (let it = 0; it < 5; it++) {
      for (let k = 0; k < bones.length; k++) { const q = bones[k], a = q[0], b = q[1], dx = x[b] - x[a], dy = y[b] - y[a], d = Math.sqrt(dx * dx + dy * dy) || 1e-6, f = ((d - q[2]) / d) * 0.5; x[a] += dx * f; y[a] += dy * f; x[b] -= dx * f; y[b] -= dy * f; }
      for (let k = 0; k < muscles.length; k++) {
        const q = muscles[k], a = q[0], b = q[1], L = q[2] + this.amp[k] * ramp * wave(on * this.hz + genes[k * 2 + 1]) * (0.35 + q[2] * 0.5), dx = x[b] - x[a], dy = y[b] - y[a], d = Math.sqrt(dx * dx + dy * dy) || 1e-6, f = ((d - (L > 0.03 ? L : 0.03)) / d) * 0.16;
        x[a] += dx * f; y[a] += dy * f; x[b] -= dx * f; y[b] -= dy * f;
      }
      for (let i = 0; i < n; i++) if (y[i] < 0) {                               // ground: no sinking, Coulomb friction
        const pen = -y[i], s = x[i] - ox[i], g = 1.1 * pen; if (oy[i] > 0.012) this.hit += pen; y[i] = 0; x[i] = s > g ? x[i] - g : s < -g ? x[i] + g : ox[i];
      }
    }
    this.pos = this.lead(); if (this.pos > this.reach) this.reach = this.pos; if (this.finish == null && this.pos >= GOAL) this.finish = this.t;
  }
}
export function trial(word, genes, secs, opt) { const r = new Runner(word, genes, opt), n = Math.round(secs / DT); for (let i = 0; i < n && r.finish == null; i++) r.step(); return r; }

// ---- evolution. Level n is a pure function of (word, n), so a share link only needs the number.
const POP = 14, KEEP = 4, SECS = 9;
const memo = new Map();
const fit = (word, g) => { const r = trial(word, g, SECS); return r.pos !== r.pos ? -99 : r.finish != null ? r.pos + (SECS - r.finish) * 2 : r.pos; };
export function evolver(word) {
  if (!memo.has(word)) {
    const r = rng(hash(word)), len = build(word).genes;
    const pop = Array.from({ length: POP }, () => { const g = Array.from({ length: len }, () => Math.round(r() * 255) / 255); return { g, f: fit(word, g) }; }).sort((a, b) => b.f - a.f);
    memo.set(word, { r, pop, best: [pop[Math.floor(POP / 2)]] });              // level 0: an ordinary, unselected body
  }
  return memo.get(word);
}
export function grow(word, level) {
  const e = evolver(word), { r, pop } = e;
  while (e.best.length <= level) {
    const next = pop.slice(0, KEEP);
    while (next.length < POP) {
      const a = pop[Math.floor(r() * r() * POP)].g, b = pop[Math.floor(r() * KEEP)].g, wild = r() < 0.25 ? 0.3 : 0.09;
      const g = a.map((v, i) => { let q = r() < 0.5 ? v : b[i]; if (r() < 0.22) q += (r() + r() - 1) * wild * 2; if (i % 2 && i < a.length - 1) q -= Math.floor(q); else q = q < 0 ? 0 : q > 1 ? 1 : q; return Math.round(q * 255) / 255; });
      next.push({ g, f: fit(word, g) });
    }
    next.sort((p, q) => q.f - p.f); pop.splice(0, POP, ...next); e.best.push(pop[0]);
  }
  return e.best[level];
}
