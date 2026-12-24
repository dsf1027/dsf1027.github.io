// Ink-landscape renderer (Canvas 2D). Static layers are painted once; the frame loop only composites and animates.
import { N, TOP, heightAt, rng, clamp } from "./score.js";

export const BANDS = { far: [0.1, 0.54], mid: [0.13, 0.7], near: [0.42, 0.9] };   // painting height range of each ridge
const WATER = 0.865;
export const yOf = (layer, v) => { const [a, b] = BANDS[layer]; return b - (v / TOP) * (b - a); };
export const vOf = (layer, y) => { const [a, b] = BANDS[layer]; return clamp(((b - y) / (b - a)) * TOP, 0, TOP); };

const THEMES = {
  day: { paper: [243, 241, 235], fiber: [150, 140, 120], ink: { far: [86, 100, 118], mid: [44, 50, 60], near: [22, 25, 30] }, line: 1, wash: 1, seal: "#c8321f", sealText: "#f6f1e8", star: [205, 62, 38], bird: "#fbfaf6" },
  // Gold and silver pigment on indigo paper, after Goryeo illuminated sutras.
  night: { paper: [22, 32, 62], fiber: [70, 88, 130], ink: { far: [176, 190, 214], mid: [222, 180, 98], near: [240, 203, 122] }, line: 1, wash: 0.36, seal: "#c8321f", sealText: "#f8e6c0", star: [247, 226, 170], bird: "#f7edd2" },
};
const BLOOM = { spring: ["#e88fa2", "#f4b9c4", "#d9617c"], summer: ["#4f8f6b", "#79ae7f", "#2f6f58"], autumn: ["#cf4a22", "#e08a2a", "#a8301c"], winter: ["#ffffff", "#dfe8f2", "#c2d1e2"] };
const TINT = { spring: [120, 158, 132], summer: [62, 122, 108], autumn: [178, 112, 62], winter: [150, 172, 196] };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function noise1(seed) {
  const r = rng(seed), t = Float32Array.from({ length: 1024 }, () => r() * 2 - 1);
  const at = (x) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return t[i & 1023] * (1 - s) + t[(i + 1) & 1023] * s; };
  return (x, oct = 4) => { let v = 0, a = 0.5; for (let o = 0; o < oct; o++, x *= 2.07, a *= 0.5) v += at(x + o * 57.3) * a; return v; };
}

export class Painter {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext("2d"); this.layers = {}; this.blooms = []; this.rings = []; this.parts = []; this.kick = 0; this.live = null; this.gusts = []; this.spots = new Map(); }
  resize(w, h, dpr) {
    dpr = Math.min(dpr, 2, Math.sqrt(3.6e6 / (w * h)));
    if (this.W === w && this.H === h && this.dpr === dpr) return false;
    Object.assign(this, { W: w, H: h, dpr }); this.cv.width = Math.round((w * dpr) / 2) * 2; this.cv.height = Math.round((h * dpr) / 2) * 2;   // H.264 needs even sizes
    this.U = Math.min(w, h * 1.5) / 900 + 0.28;                               // brush unit, so phones keep readable strokes
    this.tmp = this.sheet(); this.mists = null; return true;
  }
  sheet() { const c = document.createElement("canvas"); c.width = this.cv.width; c.height = this.cv.height; const g = c.getContext("2d"); g.scale(this.dpr, this.dpr); g.lineCap = g.lineJoin = "round"; return { c, g }; }
  setSong(song, changed = ["paper", "far", "mid", "near"], reveal = true) {
    this.song = song; this.th = THEMES[song.night ? "night" : "day"];
    if (!this.W) return;                                                       // not laid out yet; the first resize paints everything
    const now = performance.now();
    for (const k of changed) {
      const s = this.sheet(); k === "paper" ? this.paintPaper(s.g) : this.paintRidge(s.g, k);
      this.layers[k] = { ...s, prev: reveal ? this.layers[k] : null, t0: now + (reveal ? { far: 0, mid: 160, near: 320 }[k] || 0 : -9999) };
      if (this.layers[k].prev) this.layers[k].prev = { c: this.layers[k].prev.c };
    }
    this.mists ||= this.makeMist(); if (changed.includes("paper")) this.mists = this.makeMist();
  }

  paintPaper(g) {
    const { W, H, th, song, U } = this, r = rng(song.seed ^ 91);
    g.fillStyle = rgba(th.paper, 1); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, R = (0.15 + r() * 0.3) * W, k = g.createRadialGradient(x, y, 0, x, y, R); k.addColorStop(0, rgba(r() < 0.5 ? th.fiber : th.paper, 0.045)); k.addColorStop(1, rgba(th.fiber, 0)); g.fillStyle = k; g.fillRect(0, 0, W, H); }
    for (let i = 0, n = (W * H) / 620; i < n; i++) {                           // mulberry fibres
      const x = r() * W, y = r() * H, a = r() * 6.28, l = 3 + r() * 13;
      g.strokeStyle = rgba(th.fiber, 0.05 + r() * 0.13); g.lineWidth = 0.4 + r() * 0.5; g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l * 0.6 + r() * 3, y + Math.sin(a) * l * 0.6, x + Math.cos(a + 0.6) * l, y + Math.sin(a + 0.6) * l); g.stroke();
    }
    // The sun or moon goes where the sky is most open, and is left unpainted inside a halo of wash.
    let best = 0.8, room = -1;
    for (let u = 0.13; u < 0.88; u += 0.03) { let top = 1; for (let d = -0.09; d <= 0.09; d += 0.03) for (const l of ["far", "mid", "near"]) { const v = heightAt(song.ridges[l], u + d); if (v != null) top = Math.min(top, yOf(l, v)); } const score = top - Math.abs(Math.abs(u - 0.5) - 0.27) * 0.25; if (score > room) { room = score; best = u; } }
    const R = Math.min(W * 0.055, H * 0.065) + 5, sx = best * W, sy = Math.max(R * 1.9, H * 0.165); this.star = { x: sx, y: sy, R };
    const halo = g.createRadialGradient(sx, sy, R * 0.9, sx, sy, R * 6);
    halo.addColorStop(0, song.night ? rgba(th.star, 0.2) : rgba(th.ink.far, 0.15)); halo.addColorStop(1, rgba(th.ink.far, 0)); g.fillStyle = halo; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(sx + R, sy); g.arc(sx, sy, R, 0, Math.PI * 2, true); g.closePath(); g.fill();
    g.fillStyle = rgba(th.star, song.night ? 0.94 : song.season === "winter" ? 0.55 : 0.82); g.beginPath();
    const nz = noise1(song.seed + 5); for (let a = 0; a <= 6.3; a += 0.08) { const q = R * (1 + nz(a * 2) * 0.03); g.lineTo(sx + Math.cos(a) * q, sy + Math.sin(a) * q); } g.fill();
    if (song.night) for (let i = 0; i < 90; i++) { g.fillStyle = rgba(th.star, 0.15 + r() * 0.6); g.beginPath(); g.arc(r() * W, r() ** 1.6 * H * 0.6, 0.5 + r() * 0.9, 0, 7); g.fill(); }
    // Water: long, dry horizontal strokes, leaving most of the paper bare.
    for (let i = 0; i < 34; i++) { const y = H * (WATER + 0.012 + r() ** 1.3 * 0.12), x = r() * W, l = W * (0.05 + r() * 0.2); this.brush(g, [[x - l / 2, y], [x, y + r() * 2 - 1], [x + l / 2, y]], (0.7 + r() * 1.3) * U, rgba(th.ink.far, 0.1 + r() * 0.24), r); }
  }

  // A tapering stroke with dry-brush breaks.
  brush(g, pts, w, color, r, dry = 0) {
    g.strokeStyle = color;
    const n = pts.length - 1;
    if (n === 2 && !dry) { g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); g.quadraticCurveTo(...pts[1], ...pts[2]); g.stroke(); return; }
    for (let i = 0; i < n; i++) {
      if (dry && r() < dry) continue;
      const t = (i + 0.5) / n; g.lineWidth = Math.max(0.35, w * (0.35 + 0.65 * Math.sin(Math.PI * clamp(t * 0.92 + 0.08, 0, 1))) * (0.8 + r() * 0.4));
      g.beginPath(); g.moveTo(...pts[i]); g.lineTo(...pts[i + 1]); g.stroke();
    }
  }

  profile(layer) {                                                             // ridge samples -> detailed skyline per pixel column
    const { W, H, song } = this, ridge = song.ridges[layer], nz = noise1(song.seed + { far: 11, mid: 23, near: 37 }[layer]);
    const step = 2, n = Math.ceil(W / step) + 1, y = new Float32Array(n), a = new Float32Array(n), amp = { far: 0.034, mid: 0.058, near: 0.062 }[layer] * H, freq = 7 / Math.min(W, H * 1.4);
    let i0 = 0;
    const runs = []; while (i0 < N) { if (ridge[i0] == null) { i0++; continue; } let j = i0; while (j + 1 < N && ridge[j + 1] != null) j++; runs.push([i0, j]); i0 = j + 1; }
    for (const [p, q] of runs) {
      const x0 = (p / (N - 1)) * W, x1 = (q / (N - 1)) * W, pad = W * 0.05, L = p === 0 ? -1e4 : x0, R = q === N - 1 ? 1e5 : x1;
      for (let i = 0; i < n; i++) {
        const x = i * step; if (x < L - pad || x > R + pad) continue;
        const wx = x + (nz(x * freq * 1.7 + 300, 4)) * W * { far: 0.018, mid: 0.03, near: 0.034 }[layer] * Math.min(1, W / H);
        const f = clamp((clamp(wx, x0, x1) / W) * (N - 1), p, q), k = Math.floor(f), t = f - k, at = (m) => ridge[clamp(m, p, q)];
        const [A, B, C, D] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
        const v = B + 0.5 * t * (C - A + t * (2 * A - 5 * B + 4 * C - D + t * (3 * (B - C) + D - A)));
        const e = clamp(Math.min(x - (L - pad), R + pad - x) / (pad * 2), 0, 1), s = e * e * (3 - 2 * e);
        const jag = nz(x * freq, 5) - Math.abs(nz(x * freq * 2.3 + 90, 3)) * 0.6;
        y[i] = yOf(layer, v) * H + jag * amp * (0.35 + 0.65 * (v / TOP)) + (1 - s) * H * 0.1; a[i] = s;
      }
    }
    return { y, a, step, n, at: (x) => y[clamp(Math.round(x / step), 0, n - 1)], on: (x) => a[clamp(Math.round(x / step), 0, n - 1)] };
  }

  paintRidge(g, layer) {
    const { W, H, th, song, U } = this, p = this.profile(layer), r = rng(song.seed ^ { far: 3, mid: 5, near: 9 }[layer]), nz = noise1(song.seed + 70);
    const ink = th.ink[layer], depth = { far: 0.26, mid: 0.4, near: 0.42 }[layer] * H, k = { far: 0.62, mid: 0.9, near: 1.15 }[layer], paper = th.paper, floor = layer === "near" ? WATER * H + 4 : H * { far: 0.7, mid: 0.84 }[layer];
    (this.prof ||= {})[layer] = p;
    const body = (off, wob, ph) => { g.beginPath(); g.moveTo(-9, H + 9); for (let i = 0; i < p.n; i++) { const x = i * p.step; g.lineTo(x, p.a[i] ? p.y[i] + off + nz(x * 0.02 + ph, 3) * wob : H + 9); } g.lineTo(W + 9, H + 9); g.closePath(); };
    body(0, 0, 0); g.fillStyle = rgba(paper, 1); g.fill();                      // hides what lies behind
    g.save(); body(0, 0, 0); g.clip();
    for (let i = 0; i < 7; i++) {                                              // layered washes, each with its own ragged edge
      const gr = g.createLinearGradient(0, H * BANDS[layer][0], 0, floor), a = [0.2, 0.15, 0.13, 0.12, 0.1, 0.1, 0.08][i] * th.wash * (layer === "far" ? 1.25 : 1);
      gr.addColorStop(0, rgba(i % 3 === 2 && !song.night ? TINT[song.season] : ink, a)); gr.addColorStop(0.45, rgba(ink, a * 0.55)); gr.addColorStop(1, rgba(ink, 0));
      body(i * depth * 0.055, depth * 0.17, i * 31); g.fillStyle = gr; g.fill();
    }
    // Spurs run down from the skyline; hemp-fibre strokes shade one side of each, which gives the mountain volume.
    const peaks = [], win = Math.round((W * 0.028) / p.step);
    for (let i = 2; i < p.n - 2; i++) { if (p.a[i] < 0.4) continue; let top = true; for (let d = -win; d <= win && top; d++) if (p.a[i + d] && p.y[i + d] < p.y[i]) top = false; if (top) { peaks.push(i * p.step); i += win; } }
    const spurs = peaks.flatMap((x) => [[x, -1, 1, 0.55], [x, 1, 1, 0.55], [x + 3, r() < 0.5 ? -1 : 1, 1.25, 0.12], [x - 5 * U, -1, 0.8, 0.3], [x + 7 * U, 1, 0.7, 0.3]]);
    for (let i = 0, m = Math.round((W / (H * 1.1)) * { far: 7, mid: 16, near: 12 }[layer]) + 5; i < m; i++) { const x = r() * W; if (p.on(x) > 0.5) spurs.push([x, p.at(x + 12) > p.at(x - 12) ? 1 : -1, 0.6, 0.35]); }
    for (const [x0, dir, big, open] of spurs) {
      let x = x0, y = p.at(x0) + 1, dx = dir * (open + r() * 0.35); const pts = [[x, y]], len = depth * (0.35 + r() * 0.6) * big, seg = 5 * U;
      // A fold belongs to one mountain: it may not cross the valley floor beside it.
      let edge = x0, low = p.at(x0); for (let q = x0; q > 0 && q < W && p.at(q) > low - 7 * U; q += dir * 3) if (p.at(q) >= low) { low = p.at(q); edge = q; }
      const lean = clamp(W / H, 0.45, 1);
      for (let d = 0; d < len; d += seg) { dx = clamp(dx + (r() - 0.5) * 0.5 + dir * 0.05 * open, -1.3, 1.3); x += dx * seg * 0.75 * lean; if ((x - edge) * dir > 4 * U) break; y += seg * (0.72 + r() * 0.45); pts.push([x, y]); }
      if (layer !== "far") this.brush(g, pts, 1.9 * k * U, rgba(ink, (song.night ? 0.42 : 0.4) * big + 0.08), r, 0.16);
      const count = pts.length * { far: 3, mid: 8, near: 9 }[layer];
      for (let i = 0; i < count; i++) {
        const t = r() ** 1.25, [bx, by] = pts[Math.floor(t * (pts.length - 1))], o = r() ** 1.5 * W * 0.034 * (0.5 + t), sx = bx + dir * o, sy = by + (r() - 0.35) * 12 * U, l = (6 + r() * 17) * U * k;
        const a = (0.3 * (1 - t * 0.75) * (1 - (o / (W * 0.06)) * 0.8) + 0.03) * (layer === "far" ? 0.6 : 1) * (song.night ? 0.8 : 1);
        this.brush(g, [[sx, sy], [sx + dir * l * 0.22, sy + l * 0.5], [sx + dir * l * (0.3 + r() * 0.3), sy + l]], (0.5 + r() * 1.25) * k * U, rgba(ink, a), r);
      }
      if (layer !== "far" && !song.night) for (let i = 0; i < 4 * big; i++) { // wet, dark folds
        const [bx, by] = pts[Math.floor(r() * pts.length * 0.5)], R = (9 + r() * 22) * U, m = g.createRadialGradient(bx + dir * R * 0.7, by, 0, bx + dir * R * 0.7, by, R); m.addColorStop(0, rgba(ink, 0.15)); m.addColorStop(1, rgba(ink, 0)); g.fillStyle = m; g.fillRect(bx - R * 2, by - R, R * 4, R * 2);
      }
    }
    if (song.season === "winter") { for (let i = 0; i < 5; i++) { body(0, 0, 0); g.strokeStyle = song.night ? "rgba(230,238,250,.10)" : "rgba(255,255,255,.34)"; g.lineWidth = (4 + i * 6) * U * k; g.stroke(); } }
    g.restore();
    // Skyline: a wet-to-dry contour, broken where the brush runs out.
    let run = [];
    const flush = () => { if (run.length > 3) { this.brush(g, run, 2.7 * k * U, rgba(ink, layer === "far" ? 0.44 : 0.82), r, layer === "far" ? 0.12 : 0.07); if (layer !== "far") this.brush(g, run.map(([x, y]) => [x + 1, y + 2.4 * U]), 4.5 * k * U, rgba(ink, 0.17), r, 0.3); } run = []; };
    for (let i = 0; i < p.n; i += 2) { if (p.a[i] < 0.25) { flush(); continue; } run.push([i * p.step, p.y[i]]); if (run.length > 26 + r() * 40) { const e = run.at(-1); flush(); run = [e]; } } flush();
    if (layer !== "far") {                                                     // moss dots gather in hollows
      for (let i = 0, m = (W / 9) * k; i < m; i++) { const x = nz(i * 0.37, 2) * W * 0.9 + W * 0.5; if (p.on(x) < 0.5) continue; const c = 2 + r() * 5; for (let j = 0; j < c; j++) { g.fillStyle = rgba(ink, 0.3 + r() * 0.45); g.beginPath(); g.ellipse(x + (r() - 0.5) * 20 * U, p.at(x) + r() ** 2 * 26 * U + 1, (1.1 + r() * 2.1) * U * k, (0.6 + r() * 0.7) * U * k, 0, 0, 7); g.fill(); } }
      this.woods(g, layer, p, rng(song.seed ^ (layer === "near" ? 1201 : 1207)));
    }
    // Mist: dissolve the foot of the mountain and its outer ends.
    g.globalCompositeOperation = "destination-out";
    const foot = g.createLinearGradient(0, floor - depth * { far: 0.75, mid: 0.72, near: 0.3 }[layer], 0, floor); foot.addColorStop(0, "rgba(0,0,0,0)"); foot.addColorStop(0.72, "rgba(0,0,0,.8)"); foot.addColorStop(1, "#000"); g.fillStyle = foot; g.fillRect(0, 0, W, floor + 1); g.fillStyle = "#000"; g.fillRect(0, floor, W, H);
    for (let i = 0; i < 9; i++) { const x = r() * W, y = floor - depth * (0.2 + r() * 0.42), R = W * (0.05 + r() * 0.1); g.save(); g.translate(x, y); g.scale(1, 0.24); const m = g.createRadialGradient(0, 0, 0, 0, 0, R); m.addColorStop(0, `rgba(0,0,0,${layer === "near" ? 0.35 : 0.6})`); m.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = m; g.fillRect(-R, -R, R * 2, R * 2); g.restore(); }
    for (let i = 0; i < p.n; i++) if (p.a[i] < 0.9) { g.fillStyle = `rgba(0,0,0,${1 - p.a[i] / 0.9})`; g.fillRect(i * p.step - 0.5, 0, p.step + 0.5, H); }
    g.globalCompositeOperation = "source-over";
    for (const q of song.props) if (q.type !== "geese" && this.host(q) === layer) (q.type === "fall" ? this.waterfall : this.pavilion).call(this, g, q, p, r);
  }
  // Which mountain a placed object stands on: the frontmost one under that point.
  host(q) { const v = (l) => { const h = heightAt(this.song.ridges[l], q.x); return h != null && q.y > yOf(l, h) - 0.05; }; return v("near") ? "near" : v("mid") ? "mid" : heightAt(this.song.ridges.mid, q.x) != null ? "mid" : v("far") || heightAt(this.song.ridges.far, q.x) != null ? "far" : "near"; }

  woods(g, layer, p, r) {
    const { W, U, song, th } = this, groups = layer === "near" ? 4 + W / 420 : 4 + W / 230, s0 = layer === "near" ? 1.25 : 0.62;
    for (let i = 0; i < groups; i++) {
      const cx = r() * W, count = 1 + r() * (layer === "near" ? 3 : 5);
      if (p.on(cx) < 0.7 || Math.abs(p.at(cx + 10) - p.at(cx - 10)) > 26) continue;
      for (let j = 0; j < count; j++) {
        const x = cx + (r() - 0.5) * 80 * s0 * U, y = p.at(x) + (3 + r() * 9) * s0 * U, s = s0 * U * (0.7 + r() * 0.6);
        if (p.on(x) < 0.7) continue;
        const kind = r(), one = rng((r() * 1e9) | 0);
        if (kind < 0.6) this.pine(g, x, y, s, th.ink.near, one); else this.broadleaf(g, x, y, s, th.ink.near, one);
      }
    }
  }
  pine(g, x, y, s, ink, r) {
    const h = (26 + r() * 20) * s, lean = (r() - 0.5) * 0.7, pts = []; let px = x;
    for (let i = 0; i <= 7; i++) { const t = i / 7; px = x + lean * h * t + Math.sin(t * 5 + lean * 9) * 2.4 * s; pts.push([px, y - h * t]); }
    for (let i = 0; i < 7; i++) { g.strokeStyle = rgba(ink, 0.88); g.lineWidth = (2.9 - i * 0.28) * s; g.beginPath(); g.moveTo(...pts[i]); g.lineTo(...pts[i + 1]); g.stroke(); }
    for (let i = 2; i <= 7; i++) {
      const [bx, by] = pts[i], side = i % 2 ? 1 : -1, reach = (14 - i * 1.3) * s, pads = i === 7 ? 1 : 2;
      for (let q = 0; q < pads; q++) {
        const cx = bx + (i === 7 ? 0 : side * (q ? -0.55 : 1) * reach * 0.8), cy = by - 1.5 * s;
        g.strokeStyle = rgba(ink, 0.7); g.lineWidth = 0.9 * s; g.beginPath(); g.moveTo(bx, by); g.lineTo(cx, cy); g.stroke();
        g.fillStyle = this.song.night ? rgba(this.th.paper, 0.75) : rgba(ink, 0.3); g.beginPath(); g.ellipse(cx, cy, 7 * s, 2.8 * s, 0, 0, 7); g.fill(); g.strokeStyle = rgba(ink, this.song.night ? 0.62 : 0.7);
        g.lineWidth = 0.55 * s; g.beginPath(); for (let n = 0; n < (this.song.night ? 10 : 15); n++) { const a = -Math.PI * r(), ox = cx + (r() - 0.5) * 11 * s, l = (3 + r() * 3) * s; g.moveTo(ox, cy + s); g.lineTo(ox + Math.cos(a) * l, cy + s + Math.sin(a) * l * 0.8); } g.stroke();
        if (this.song.season === "winter") { g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.ellipse(cx, cy - 2.4 * s, 5.5 * s, 1.2 * s, 0, 0, 7); g.fill(); }
      }
    }
  }
  broadleaf(g, x, y, s, ink, r) {
    const tips = [], grow = (x, y, a, l, w, d) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; g.strokeStyle = rgba(ink, 0.8); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + X) / 2 + (r() - 0.5) * l * 0.4, (y + Y) / 2, X, Y); g.stroke(); if (d) for (let i = 0; i < 2 + (r() < 0.4); i++) grow(X, Y, a + (r() - 0.5) * 1.7, l * (0.55 + r() * 0.25), w * 0.6, d - 1); else tips.push([X, Y]); };
    grow(x, y, -1.57 + (r() - 0.5) * 0.5, (10 + r() * 5) * s, 2 * s, 3);
    const col = BLOOM[this.song.season], few = this.song.season === "winter";
    for (const [tx, ty] of tips) for (let i = 0; i < (few ? 1 : 6); i++) { g.globalAlpha = few ? 0.9 : 0.4 + r() * 0.5; g.fillStyle = col[Math.floor(r() * 3)]; g.beginPath(); g.ellipse(tx + (r() - 0.5) * 9 * s, ty + (r() - 0.5) * 7 * s, (1.1 + r() * 1.2) * s, (0.9 + r()) * s, 0, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  waterfall(g, q, p, r) {
    const { H, W, U, th } = this, x = q.x * W, y0 = Math.max(p.at(x) + 10 * U, q.y * H - H * 0.06), h = H * 0.17, w = 7 * U, ink = th.ink.near, sway = (t) => Math.sin(t * 6 + q.x * 20) * 1.3 * U; this.spots.set(q, { x, y: y0 + h / 2 });
    g.beginPath(); for (let t = 0; t <= 1; t += 0.1) g.lineTo(x - w * (0.22 + t ** 0.7 * 0.8) + sway(t), y0 + h * t); for (let t = 1; t >= 0; t -= 0.1) g.lineTo(x + w * (0.22 + t ** 0.7 * 0.8) + sway(t), y0 + h * t); g.closePath(); g.fillStyle = this.song.night ? "#d9e2f2" : "#fffefb"; g.fill();
    for (const s of [-1, 1]) for (let n = 0; n < 3; n++) { const pts = []; for (let t = 0; t <= 1.001; t += 0.09) pts.push([x + s * (w * (0.26 + t ** 0.7 * 0.8) + n * 2.2 * U + r() * 1.5) + sway(t), y0 + h * t]); this.brush(g, pts, (4.2 - n) * U, rgba(ink, 0.6 - n * 0.15), r, 0.1); }
    for (let i = 0; i < 7; i++) { const o = (r() - 0.5) * w * 1.5, a = r() * 0.4; this.brush(g, [[x + o + sway(a), y0 + h * a], [x + o + sway(a + 0.2), y0 + h * (a + 0.2)], [x + o + sway(a + 0.4), y0 + h * (a + 0.45)]], 0.7 * U, rgba(th.ink.far, 0.45), r); }
    for (let i = 0; i < 9; i++) { const m = g.createRadialGradient(0, 0, 0, 0, 0, 13 * U); m.addColorStop(0, rgba(th.paper, 0.5)); m.addColorStop(1, rgba(th.paper, 0)); g.save(); g.translate(x + (r() - 0.5) * 38 * U, y0 + h + (r() - 0.5) * 9 * U); g.fillStyle = m; g.fillRect(-20 * U, -20 * U, 40 * U, 40 * U); g.restore(); }
  }
  pavilion(g, q, p) {
    const { H, W, U, th } = this, x = q.x * W, y = Math.max(p.at(x) + 5 * U, Math.min(q.y * H, H * 0.84)), s = 1.25 * U, ink = th.ink.near; this.spots.set(q, { x, y: y - 14 * s }); const red = this.song.night ? "#e2b45c" : "#a63a24";
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = rgba(th.paper, 0.9); g.fillRect(-15, -17, 30, 17);
    g.strokeStyle = red; g.lineWidth = 1.9; g.beginPath(); for (const c of [-13, -5, 5, 13]) { g.moveTo(c, -17); g.lineTo(c, 0); } g.stroke();
    g.lineWidth = 0.9; g.beginPath(); g.moveTo(-14, -5); g.lineTo(14, -5); for (let c = -11; c < 13; c += 3) { g.moveTo(c, -5); g.lineTo(c, -1); } g.stroke();
    g.fillStyle = rgba(ink, 0.92); g.beginPath(); g.moveTo(-24, -17); g.quadraticCurveTo(-12, -20, -8, -29); g.lineTo(8, -29); g.quadraticCurveTo(12, -20, 24, -17); g.quadraticCurveTo(0, -14, -24, -17); g.fill();
    g.strokeStyle = rgba(th.paper, 0.45); g.lineWidth = 0.6; g.beginPath(); for (let c = -6; c <= 6; c += 3) { g.moveTo(c, -28); g.lineTo(c * 2.1, -17); } g.stroke();
    g.strokeStyle = rgba(ink, 1); g.lineWidth = 2; g.beginPath(); g.moveTo(-9, -29.5); g.lineTo(9, -29.5); g.stroke(); g.fillRect(-18, 0, 36, 2.4); g.restore();
  }
  makeMist() {
    return [0, 1].map((n) => { const c = document.createElement("canvas"); c.width = 1024; c.height = 256; const g = c.getContext("2d"), r = rng(this.song.seed + n);
      for (let i = 0; i < 22; i++) { const x = r() * 1024, y = 80 + r() * 100, R = 60 + r() * 130; for (const o of [-1024, 0, 1024]) { g.save(); g.translate(x + o, y); g.scale(1, 0.3); const m = g.createRadialGradient(0, 0, 0, 0, 0, R); m.addColorStop(0, rgba(this.th.paper, 0.34)); m.addColorStop(1, rgba(this.th.paper, 0)); g.fillStyle = m; g.fillRect(-R, -R, R * 2, R * 2); g.restore(); } } return c; });
  }

  // ---- things that happen while it plays ----
  ridgeY(layer, u) { const x = u * this.W, p = this.prof?.[layer]; return p && p.on(x) > 0.1 ? p.at(x) : null; }
  note(e, now) {
    const { W, H } = this, x = e.u * W;
    if (e.inst === "gayageum") {
      const y = e.run ? e.y * H + (11 - e.degree) * 9 * this.U : this.ridgeY("mid", e.u); if (y == null) return;
      this.kick = Math.min(1.4, this.kick + 0.5 + e.vel * 0.4); this.kickAt = now; this.kickY = y;
      if (!e.run) this.blooms.push({ x, y, t: now, s: (3.1 + e.vel * 3.4 + Math.min(4, e.len) * 0.5) * this.U, a: Math.random() * 6, big: e.orn === "shake", c: Math.floor(Math.random() * 3) });
      for (let i = 0; i < (e.run ? 2 : 4); i++) this.parts.push({ x, y, vx: (Math.random() - 0.35) * 26, vy: -8 - Math.random() * 26, t: now, life: 2.2 + Math.random() * 1.6, s: (1.4 + Math.random() * 1.7) * this.U, a: Math.random() * 6, c: Math.floor(Math.random() * 3), drop: e.run });
    }
    if (e.inst === "geomungo") this.rings.push({ x, y: H * (WATER + 0.05 + (e.degree % 3) * 0.018), t: now, life: 2.6, r: W * 0.09 * e.vel });
    if (e.inst === "daegeum") this.gusts.push({ e, t: now, life: this.stepSec * e.len });
    if (e.inst === "jing") this.pulse = now;
  }
  newPass(now) { this.oldBlooms = this.blooms.length ? { list: this.blooms, t: now } : null; this.blooms = []; }
  clearFx() { this.blooms = []; this.oldBlooms = null; this.parts = []; this.rings = []; this.gusts = []; this.kick = 0; }

  flower(g, b, k) {
    const col = this.song.night ? ["#f0c568", "#ffe2a0", "#d99a3c"] : BLOOM[this.song.season], s = b.s * k, n = this.song.season === "autumn" ? 5 : this.song.season === "summer" ? 3 : 5;
    g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = col[b.c];
    if (this.song.season === "winter" && !this.song.night) { g.strokeStyle = "rgba(70,95,130,.7)"; g.lineWidth = 0.7; }
    for (let i = 0; i < n; i++) { g.rotate(6.2832 / n); g.beginPath(); g.ellipse(0, -s * 0.72, s * (n === 3 ? 0.36 : this.song.season === "autumn" ? 0.27 : 0.5), s * 0.68, 0, 0, 7); g.fill(); if (this.song.season === "winter" && !this.song.night) g.stroke(); }
    g.fillStyle = this.song.night ? "#fff4d6" : "#f5d271"; g.beginPath(); g.arc(0, 0, s * 0.24, 0, 7); g.fill(); g.restore();
  }
  crane(g, x, y, t, s) {
    const flap = Math.sin(t * 5.2) * 0.75, glide = 0.5 + 0.5 * Math.sin(t * 0.6), f = flap * (0.35 + 0.65 * glide), white = this.th.bird, ink = this.song.night ? "#8a6a2c" : "#1b1d22";
    g.save(); g.translate(x, y + Math.sin(t * 1.3) * 3 * s); g.rotate(-0.05); g.scale(s, s); g.lineJoin = g.lineCap = "round"; g.strokeStyle = ink;
    const wing = (k, back) => { g.save(); g.globalAlpha = back ? 0.8 : 1; g.beginPath(); g.moveTo(5, 0); g.quadraticCurveTo(3, -14 * k, -9, -29 * k); g.quadraticCurveTo(-15, -20 * k, -13, -11 * k); g.quadraticCurveTo(-12, -4 * k, -8, 1); g.closePath(); g.fillStyle = white; g.fill(); g.lineWidth = 0.8; g.stroke(); g.fillStyle = ink; g.beginPath(); g.moveTo(-9, -29 * k); g.quadraticCurveTo(-17, -20 * k, -14, -9 * k); g.lineTo(-10, -12 * k); g.quadraticCurveTo(-10, -20 * k, -9, -29 * k); g.fill(); g.restore(); };
    g.lineWidth = 1; g.beginPath(); g.moveTo(-11, 1); g.lineTo(-31, 3.5); g.moveTo(-11, 2); g.lineTo(-30, 5); g.stroke();
    wing(f * 0.9 + 0.1, true);
    g.fillStyle = white; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-14, 1); g.quadraticCurveTo(-4, -5, 8, -1.5); g.quadraticCurveTo(18, -3, 26, -6); g.lineTo(26, -4.2); g.quadraticCurveTo(17, 0, 8, 2.5); g.quadraticCurveTo(-3, 6, -14, 1); g.fill(); g.stroke();
    g.lineWidth = 1.8; g.beginPath(); g.moveTo(13, -1); g.quadraticCurveTo(19, -2.2, 24, -4.6); g.stroke(); g.lineWidth = 0.9; g.beginPath(); g.moveTo(26, -5.2); g.lineTo(33, -6.4); g.stroke(); g.fillStyle = "#cf2f1d"; g.beginPath(); g.arc(26, -6, 1.5, 0, 7); g.fill();
    wing(f + 0.12, false); g.restore();
  }
  boat(g, x, y, s, t) {
    const ink = this.song.night ? "#e8c377" : "#22262d";
    g.save(); g.translate(x, y + Math.sin(t * 1.1) * 1.2); g.rotate(Math.sin(t * 0.9) * 0.02); g.scale(s, s); g.fillStyle = g.strokeStyle = ink; g.lineCap = "round";
    g.beginPath(); g.moveTo(-27, -5); g.quadraticCurveTo(-3, 3, 29, -7); g.quadraticCurveTo(20, 5, 2, 5.4); g.quadraticCurveTo(-20, 5, -27, -5); g.fill();
    g.lineWidth = 1; g.beginPath(); g.moveTo(-9, -15); g.lineTo(-29, 9); g.stroke();
    g.fillStyle = this.song.night ? "#16203e" : "#f6f3ea"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-12, 0); g.quadraticCurveTo(-12, -14, -6, -16); g.quadraticCurveTo(0, -13, 1, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.arc(-5.5, -18, 2.4, 0, 7); g.fill(); g.beginPath(); g.ellipse(-5.5, -19.4, 6.4, 1.1, 0, 0, 7); g.fill(); g.fillRect(-7.6, -24, 4.2, 4.6);
    g.globalAlpha = 0.25; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 3; i++) { g.moveTo(-22 + i * 5, 9 + i * 3); g.lineTo(20 - i * 6, 9 + i * 3); } g.stroke(); g.restore();
  }
  geese(g, q, t) {
    const x = q.x * this.W + Math.sin(t * 0.25) * 6, y = q.y * this.H, s = this.U; g.strokeStyle = rgba(this.th.ink.near, 0.8); g.lineWidth = 1.5 * s;
    for (let i = 0; i < 7; i++) { const k = i - 3, X = x + (3 - Math.abs(k)) * 15 * s - 20 * s, Y = y + k * 8 * s, f = Math.sin(t * 5 + i * 0.9) * 3 * s; g.beginPath(); g.moveTo(X - 8 * s, Y - 2 * s - f); g.quadraticCurveTo(X - 3 * s, Y - 3 * s, X, Y); g.quadraticCurveTo(X + 3 * s, Y - 3 * s, X + 8 * s, Y - 2 * s - f); g.stroke(); }
  }
  seal(g) {
    const chars = [...(this.song.name || "산조")].slice(0, 4), cs = clamp(this.W * 0.02, 15, 23), two = chars.length > 2, w = cs * (two ? 2 : 1) + 9, rows = two ? 2 : chars.length, h = cs * rows + 9;
    const x = this.star.x < this.W / 2 ? this.W - w - this.W * 0.03 - 4 : this.W * 0.03 + 4, y = this.H * 0.055 + 2;
    g.save(); g.translate(x, y); g.fillStyle = this.th.seal; g.beginPath(); g.moveTo(1, 2); g.lineTo(w * 0.4, 0); g.lineTo(w - 1, 1); g.lineTo(w, h * 0.6); g.lineTo(w - 2, h); g.lineTo(w * 0.3, h - 1); g.lineTo(0, h - 2); g.closePath(); g.fill();
    g.fillStyle = this.th.sealText; g.font = `900 ${cs * 0.94}px "Hahmlet","Nanum Myeongjo",serif`; g.textAlign = "center"; g.textBaseline = "middle";
    chars.forEach((c, i) => { const col = two ? (i < 2 ? 1 : 0) : 0, row = two ? i % 2 : i; g.fillText(c, 4.5 + cs * (col + 0.5), 5.5 + cs * (row + 0.5)); }); g.restore();
  }

  layer(g, k, now) {
    const L = this.layers[k], full = [0, 0, this.W, this.H], t = clamp((now - L.t0) / 1300, 0, 1);
    if (t >= 1 || !L.prev) { L.prev = null; g.drawImage(L.c, ...full); return; }
    // Fresh ink soaks in from left to right over the old painting.
    const e = this.W * (t * 1.3 - 0.3), soft = this.W * 0.3, q = this.tmp.g;
    const part = (img, a, b) => { q.globalCompositeOperation = "copy"; q.drawImage(img, ...full); q.globalCompositeOperation = "destination-in"; const m = q.createLinearGradient(e, 0, e + soft, 0); m.addColorStop(0, `rgba(0,0,0,${a})`); m.addColorStop(1, `rgba(0,0,0,${b})`); q.fillStyle = m; q.fillRect(...full); g.drawImage(this.tmp.c, ...full); };
    if (k === "paper") { g.drawImage(L.prev.c, ...full); part(L.c, 1, 0); } else { part(L.prev.c, 0, 1); part(L.c, 1, 0); }
  }
  // u: playhead 0..1 or null when stopped.
  frame(now, u, still = false) {
    const { g, W, H, U, song, th } = this, t = now / 1000, dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now;
    if (!song || !this.layers.near) return;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.lineCap = g.lineJoin = "round";
    const mist = (n, y, h, sp) => { const w = Math.max(W, H * 1.6), o = still ? 0 : (t * sp) % w; g.drawImage(this.mists[n], o - w, y, w, h); g.drawImage(this.mists[n], o, y, w, h); if (o + w < W) g.drawImage(this.mists[n], o + w, y, w, h); };
    this.layer(g, "paper", now); this.layer(g, "far", now);
    this.gusts = this.gusts.filter((q) => (now - q.t) / 1000 < q.life + 1.4);
    for (const q of this.gusts) {                                              // the flute is a ribbon of wind over the far ridge
      const p = (now - q.t) / 1000, head = clamp(p / q.life, 0, 1), fade = clamp((q.life + 1.4 - p) / 1.4, 0, 1), a = q.e.u, b = a + (q.e.len / this.total) * head;
      for (let n = 0; n < 3; n++) { g.beginPath(); let on = false; for (let x = a * W; x <= b * W; x += 5) { const y = this.ridgeY("far", x / W); if (y == null) continue; const yy = y - (13 + n * 6) * U - Math.sin(x * 0.03 / U + t * 2.4 + n) * (3 + n * 2) * U; on ? g.lineTo(x, yy) : g.moveTo(x, yy); on = true; } g.strokeStyle = rgba(song.night ? [205, 218, 242] : [58, 96, 128], (0.55 - n * 0.15) * fade); g.lineWidth = (2 - n * 0.5) * U; g.stroke(); }
    }
    mist(0, H * 0.4, H * 0.32, 7); for (const q of song.props) if (q.type === "geese") this.geese(g, q, still ? 0 : t);
    this.layer(g, "mid", now);
    if (this.oldBlooms) { const k = 1 - (now - this.oldBlooms.t) / 1800; if (k <= 0) this.oldBlooms = null; else { g.globalAlpha = k; for (const b of this.oldBlooms.list) this.flower(g, { ...b, y: b.y + (1 - k) * 26 }, 1); g.globalAlpha = 1; } }
    for (const b of this.blooms) { const k = clamp((now - b.t) / 420, 0, 1), pop = 1 - (1 - k) ** 3, sway = b.big && now - b.t < 1500 ? Math.sin((now - b.t) / 34) * 0.16 * (1 - (now - b.t) / 1500) : 0; this.flower(g, { ...b, a: b.a + sway }, pop); }
    mist(1, H * 0.6, H * 0.24, 11); this.layer(g, "near", now);
    this.rings = this.rings.filter((r) => now - r.t < r.life * 1000);
    for (const r of this.rings) { const k = (now - r.t) / 1000 / r.life; for (let i = 0; i < 3; i++) { const q = k * 1.25 - i * 0.13; if (q <= 0 || q > 1) continue; g.strokeStyle = rgba(th.ink.near, (1 - q) * 0.5); g.lineWidth = 1.5 * U * (1 - q) + 0.3; g.beginPath(); g.ellipse(r.x, r.y, r.r * q, r.r * q * 0.16, 0, 0, 7); g.stroke(); } }
    const idle = 0.2 + 0.06 * Math.sin(t * 0.05); this.boatU = u ?? this.boatU ?? idle;
    this.boat(g, (0.08 + 0.84 * (song.ridges.near[Math.round(0.2 * N)] == null || u != null ? this.boatU : 0.12)) * W, H * 0.925, 0.95 * U, still ? 0 : t);
    this.weather(g, dt, t, still);
    this.parts = this.parts.filter((p) => now - p.t < p.life * 1000);
    for (const p of this.parts) { p.vy += (p.drop ? 90 : 16) * dt; p.x += (p.vx + Math.sin(t * 2 + p.a) * 9) * dt; p.y += p.vy * dt; g.globalAlpha = clamp((p.life - (now - p.t) / 1000) / 1.2, 0, 1) * 0.9; g.fillStyle = p.drop ? "#8fb2c9" : song.night ? "#f2cd7a" : BLOOM[song.season][p.c]; g.beginPath(); g.ellipse(p.x, p.y, p.s, p.s * 0.55, p.a + t * 2, 0, 7); g.fill(); } g.globalAlpha = 1;
    if (u != null) {                                                           // the playhead is a silk string that shakes when plucked
      const x = u * W, y0 = this.kickY ?? H / 2, amp = this.kick * 7 * U, ph = Math.sin((now - (this.kickAt || 0)) / 1000 * 88); this.kick *= Math.exp(-dt * 4.2);
      for (const m of [1, -0.55]) { g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + amp * ph * m * 1.6, y0, x, H); g.strokeStyle = song.night ? `rgba(255,232,176,${m > 0 ? 0.75 : 0.3})` : `rgba(168,44,28,${m > 0 ? 0.6 : 0.22})`; g.lineWidth = m > 0 ? 1.2 : 1; g.stroke(); }
      let y = 0, c = 0; for (let d = -0.03; d <= 0.05; d += 0.01) { const q = this.ridgeY("mid", clamp(u + d, 0, 1)) ?? this.ridgeY("far", clamp(u + d, 0, 1)); if (q != null) { y += q; c++; } }
      const want = (c ? y / c : H * 0.4) - 46 * U; this.cy = this.cy == null ? want : this.cy + (want - this.cy) * Math.min(1, dt * 2.6); this.crane(g, x, Math.max(26 * U, this.cy), t, 0.98 * U);
    } else if (!still) { const c = (t * 0.018 + 0.15) % 1.3 - 0.15; this.crane(g, c * W, H * (0.15 + 0.03 * Math.sin(t * 0.3)), t, 0.8 * U); }
    this.seal(g);
    if (this.live) { const L = this.live.pts; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], d = Math.hypot(b.x - a.x, b.y - a.y); g.strokeStyle = this.live.erase ? rgba(th.paper, 0.85) : rgba(th.ink[this.live.layer], this.live.layer === "far" ? 0.6 : 0.9); g.lineWidth = this.live.erase ? 26 : clamp(11 - d * 0.35, 3, 10) * U; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } }
  }
  weather(g, dt, t, still) {
    const { W, H, U, song } = this, want = still ? 0 : { spring: 16, summer: 90, autumn: 14, winter: 85 }[song.season];
    if (this.wKind !== song.season) { this.w = []; this.wKind = song.season; }
    while (this.w.length < want) this.w.push({ x: Math.random() * 1.1, y: Math.random(), z: 0.4 + Math.random() * 0.8, a: Math.random() * 6, c: Math.floor(Math.random() * 3) });
    if (song.season === "summer") { g.strokeStyle = song.night ? "rgba(200,215,245,.3)" : "rgba(60,84,104,.26)"; g.lineWidth = 0.9; g.beginPath(); for (const p of this.w) { p.y += dt * 1.15 * p.z; p.x -= dt * 0.09; if (p.y > 1) { p.y = -0.03; p.x = Math.random() * 1.1; } g.moveTo(p.x * W, p.y * H); g.lineTo(p.x * W - 3 * p.z, p.y * H + 17 * p.z); } g.stroke(); return; }
    for (const p of this.w) {
      p.y += dt * (song.season === "winter" ? 0.055 : 0.045) * p.z; p.x += dt * (Math.sin(t * 0.8 + p.a) * 0.018 - 0.008); if (p.y > 1.02) { p.y = -0.02; p.x = Math.random() * 1.1; }
      if (song.season === "winter") { g.fillStyle = song.night ? "rgba(240,245,255,.8)" : "rgba(255,255,255,.95)"; g.beginPath(); g.arc(p.x * W, p.y * H, 1.9 * p.z * U + 0.4, 0, 7); g.fill(); if (!song.night) { g.strokeStyle = "rgba(110,130,160,.35)"; g.lineWidth = 0.5; g.stroke(); } }
      else { g.globalAlpha = 0.8; g.fillStyle = BLOOM[song.season][p.c]; g.beginPath(); g.ellipse(p.x * W, p.y * H, 3 * p.z * U, 1.6 * p.z * U, p.a + t * p.z, 0, 7); g.fill(); g.globalAlpha = 1; }
    }
  }
}
