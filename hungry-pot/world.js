// The endless world and the rules of eating. No rendering here. Lengths are metres; a thing's size is its radius.
// Every size class has its own grid of cells, filled by a hash, so beans, houses and mountains all exist everywhere at once.
export const TIERS = [
  { size: 0.025, things: ["콩", "바둑돌", "단추", "동전", "도토리"] },
  { size: 0.065, things: ["딱지", "귤", "달걀", "구슬", "밤송이"] },
  { size: 0.17, things: ["고무신", "밥그릇", "주전자", "리모컨", "참새"] },
  { size: 0.43, things: ["닭", "수박", "고양이", "선풍기", "화분"] },
  { size: 1.1, things: ["장독", "소", "자전거", "허수아비", "개집"] },
  { size: 2.8, things: ["자동차", "소나무", "경운기", "원두막", "은행나무"] },
  { size: 7, things: ["초가집", "기와집", "슈퍼마켓", "버스", "물탱크"] },
  { size: 18, things: ["학교", "빌라", "석탑", "풍차", "주유소"] },
  { size: 45, things: ["아파트", "고층 빌딩", "전망대", "경기장", "굴뚝"] },
  { size: 112, things: ["산", "눈산", "바위산", "화산", "과자 산"] },
];
export const START = 0.042, BITE = 0.9, MOON = 250, MOON_AT = 285, GAIN = 0.14, SPEED = 7.2, CELL = 4.3, FILL = 0.66;
export const NAMES = TIERS.flatMap((t) => t.things);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mix = (seed, k, i, j) => { let h = seed ^ Math.imul(k + 1, 0x9e3779b1); h = Math.imul(h ^ i, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h ^ j, 0xc2b2ae35); h ^= h >>> 16; h = Math.imul(h, 0x27d4eb2d); return (h ^ (h >>> 15)) >>> 0; };

export class World {
  constructor(seed) { this.seed = seed >>> 0; this.cells = TIERS.map(() => new Map()); }
  // What the hash puts in a cell, before asking whether something bigger already stands there.
  raw(k, i, j) {
    const h = mix(this.seed, k, i, j); if ((h & 1023) / 1024 > FILL) return null;
    const r = rng(h), c = TIERS[k].size * CELL, size = TIERS[k].size * (0.84 + r() * 0.36), pad = size / c, x = (i + pad + r() * (1 - 2 * pad)) * c, z = (j + pad + r() * (1 - 2 * pad)) * c;
    if (Math.hypot(x, z) < size * 1.25 + (k ? 0.22 : 0.07)) return null;       // room to be born in
    return { k, i, j, x, z, size, kind: Math.floor(r() * 5), turn: r() * 6.2832, ph: r() * 6.2832, eaten: false };
  }
  at(k, i, j) {
    const m = this.cells[k], key = i * 67108864 + j; let it = m.get(key); if (it !== undefined) return it;
    it = this.raw(k, i, j); if (it) for (let q = k + 1; q < TIERS.length && it; q++) this.around(q, it.x, it.z, TIERS[q].size * 1.3 + it.size, (b) => { if (it && Math.hypot(b.x - it.x, b.z - it.z) < b.size * 1.04 + it.size) it = null; });
    m.set(key, it); return it;
  }
  around(k, x, z, R, fn) { const c = TIERS[k].size * CELL; for (let i = Math.floor((x - R) / c); i <= Math.floor((x + R) / c); i++) for (let j = Math.floor((z - R) / c); j <= Math.floor((z + R) / c); j++) { const it = this.at(k, i, j); if (it) fn(it); } }
  // Forget cells of size classes too small to matter any more; keep the rest so eaten things stay eaten.
  prune(P) { TIERS.forEach((t, k) => { if (t.size < P * 0.02 && this.cells[k].size) this.cells[k].clear(); }); }
}

export const sizeText = (P) => { const d = P * 2; return d < 1 ? `${(d * 100).toFixed(d < 0.1 ? 1 : 0)}cm` : d < 10 ? `${d.toFixed(1)}m` : `${Math.round(d)}m`; };
export const topTier = (P) => TIERS.findLastIndex((t) => t.size <= P * BITE);

export class Game {
  constructor(seed) { this.world = new World(seed); this.x = 0; this.z = 0; this.P = START; this.t = 0; this.vx = 0; this.vz = 0; this.combo = 0; this.comboT = 0; this.bestCombo = 0; this.eaten = {}; this.total = 0; this.dash = 0; this.dashCd = 0; this.moon = null; this.won = false; this.tier = topTier(this.P); }
  tryDash() { if (this.dashCd > 0 || this.won) return false; this.dash = 0.32; this.dashCd = 2.6; return true; }
  // mx, mz: stick, length 0..1. Returns what happened: [{type: "eat", item} | {type: "tier", k} | {type: "bump"} | {type: "moon"} | {type: "win"}]
  step(dt, mx, mz) {
    const ev = []; if (this.won) return ev; this.t += dt; this.dash = Math.max(0, this.dash - dt); this.dashCd = Math.max(0, this.dashCd - dt);
    const l = Math.hypot(mx, mz), v = this.P * SPEED * (this.dash ? 2.7 : 1), n = l > 1 ? 1 / l : 1, a = 1 - Math.exp(-dt * 9);
    let dx = mx * n, dz = mz * n; if (this.dash && l < 0.2) { const w = Math.hypot(this.vx, this.vz) || 1; dx = this.vx / w; dz = this.vz / w; }
    this.vx += (dx * v - this.vx) * a; this.vz += (dz * v - this.vz) * a; this.x += this.vx * dt; this.z += this.vz * dt;
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
    const bites = []; let bump = false;
    for (let k = 0; k < TIERS.length; k++) {
      const s = TIERS[k].size; if (s < this.P * 0.045) continue; if (s > this.P * 90) break;
      this.world.around(k, this.x, this.z, this.P + s * 1.25, (it) => {
        if (it.eaten) return; const ex = this.x - it.x, ez = this.z - it.z, d = Math.hypot(ex, ez);
        if (it.size <= this.P * BITE) { if (d < this.P * 0.95 + it.size * 0.45) bites.push(it); }
        else { const near = it.size * 0.86 + this.P * 0.85; if (d < near) { const q = d || 1e-6; this.x = it.x + (ex / q) * near; this.z = it.z + (ez / q) * near; bump = true; } }
      });
    }
    for (const it of bites) { it.eaten = true; this.feed(it.size); const name = TIERS[it.k].things[it.kind]; this.eaten[name] = (this.eaten[name] || 0) + 1; this.total++; ev.push({ type: "eat", item: it, name }); }
    if (bump) ev.push({ type: "bump" });
    const k = topTier(this.P); if (k > this.tier) { this.tier = k; this.world.prune(this.P); ev.push({ type: "tier", k }); }
    if (!this.moon && this.P > 150) { const a = Math.atan2(this.vz, this.vx); this.moon = { x: this.x + Math.cos(a) * 1900, z: this.z + Math.sin(a) * 1900, size: MOON }; ev.push({ type: "moon" }); }
    if (this.moon) {
      const m = this.moon, ex = m.x - this.x, ez = m.z - this.z, d = Math.hypot(ex, ez) || 1, run = this.P * SPEED * (this.P >= MOON_AT ? 0.5 : 0);   // it flees once it can be swallowed, but slower than the pot
      if (d < 2400) { m.x += (ex / d) * run * dt; m.z += (ez / d) * run * dt; }
      if (d < this.P + m.size * 0.6) { if (this.P >= MOON_AT) { this.won = true; this.eaten["달"] = 1; this.total++; ev.push({ type: "win" }); } else { const near = this.P * 0.9 + m.size * 0.9; if (d < near) { this.x = m.x - (ex / d) * near; this.z = m.z - (ez / d) * near; } } }
    }
    return ev;
  }
  feed(size) { this.combo++; this.comboT = 1.3; this.bestCombo = Math.max(this.bestCombo, this.combo); const boost = 1 + Math.min(1, this.combo / 40), s = Math.min(size, this.P); this.P = Math.cbrt(this.P ** 3 + GAIN * boost * s ** 3); }
}
