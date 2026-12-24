// The sports field. World unit: one letter (자). Everything is drawn flat, like a painted event poster.
import { build } from "./body.js";
import { GOAL } from "./sim.js";
export const COLORS = ["#e03c2b", "#ffffff", "#1c58b8", "#ffd23a", "#1f8a56", "#f28ab2", "#6b46b0", "#33475f"];
const INK = "#1a2233", clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Field {
  constructor(cv) { this.cv = cv; this.g = cv.getContext("2d"); this.cam = -2; this.confetti = []; this.dust = []; }
  resize(w, h, dpr) { dpr = Math.min(dpr, 2, Math.sqrt(3e6 / (w * h))); this.W = w; this.H = h; this.dpr = dpr; this.cv.width = Math.round((w * dpr) / 2) * 2; this.cv.height = Math.round((h * dpr) / 2) * 2; }
  layout(n) {
    this.sky = Math.round(this.H * (this.H > 420 ? 0.27 : 0.2)); this.lane = (this.H - this.sky - 8) / Math.max(n, 2); this.U = Math.min(this.lane * 0.74, this.W / 6.4, 150);
  }
  X(x) { return (x - this.cam) * this.U; }
  ground(i) { return this.sky + this.lane * (i + 0.86); }

  backdrop(t, n, cheer) {
    const { g, W, H, sky, cam, U } = this, far = -cam * U * 0.25;
    g.fillStyle = "#8fd0ee"; g.fillRect(0, 0, W, sky);
    g.fillStyle = "#fff"; for (let i = 0; i < 6; i++) { const x = ((i * 317 + far * 0.3 + t * 4) % (W + 300) + W + 300) % (W + 300) - 150, y = sky * (0.2 + (i % 3) * 0.13), s = sky * 0.07; g.beginPath(); g.arc(x, y, s, 0, 7); g.arc(x + s * 1.2, y - s * 0.5, s * 1.2, 0, 7); g.arc(x + s * 2.6, y, s, 0, 7); g.rect(x, y, s * 2.6, s); g.fill(); }
    // school building
    const bw = Math.max(420, W * 0.55), bx = W * 0.26 + far * 0.5, bh = sky * 0.5, by = sky * 0.86 - bh; g.fillStyle = "#f0e3c8"; g.fillRect(bx, by, bw, bh); g.fillStyle = "#c9573c"; g.fillRect(bx - 6, by - sky * 0.04, bw + 12, sky * 0.04); g.fillStyle = "#f0e3c8"; g.fillRect(bx + bw * 0.44, by - sky * 0.2, bw * 0.12, sky * 0.22); g.fillStyle = "#c9573c"; g.beginPath(); g.moveTo(bx + bw * 0.43, by - sky * 0.2); g.lineTo(bx + bw * 0.5, by - sky * 0.3); g.lineTo(bx + bw * 0.57, by - sky * 0.2); g.fill();
    g.fillStyle = "#fff"; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(bx + bw * 0.5, by - sky * 0.1, sky * 0.055, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(bx + bw * 0.5, by - sky * 0.135); g.lineTo(bx + bw * 0.5, by - sky * 0.1); g.lineTo(bx + bw * 0.5 + sky * 0.025, by - sky * 0.1); g.stroke();
    g.fillStyle = "#5d93b5"; for (let r = 0; r < 2; r++) for (let c = 0; c < 14; c++) g.fillRect(bx + bw * (0.025 + c * 0.069), by + bh * (0.12 + r * 0.36), bw * 0.045, bh * 0.2);
    // pennants
    for (const [k, y0] of [[0, 0.03], [1, 0.1]]) { const sp = 210, off = ((far * (0.8 + k * 0.3) + k * 90) % sp + sp) % sp - sp; for (let x = off; x < W + sp; x += sp) { const P = (u) => [x + u * sp, sky * y0 + 4 * u * (1 - u) * sky * 0.2]; g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); for (let u = 0; u <= 1.01; u += 0.1) g.lineTo(...P(u)); g.stroke(); for (let i = 0; i < 9; i++) { const [px, py] = P((i + 0.5) / 9), w = Math.sin(t * 3 + i + x * 0.1) * 2; g.fillStyle = ["#e03c2b", "#fff", "#1c58b8", "#ffd23a", "#1f8a56"][(i + k * 2) % 5]; g.beginPath(); g.moveTo(px - 7, py); g.lineTo(px + 7, py + 1); g.lineTo(px + w, py + 17); g.fill(); } } }
    // two stands of children in blue and white caps
    const s = clamp(sky * 0.105, 11, 19), cx = -cam * U * 0.8; for (let row = 1; row >= 0; row--) for (let i = -1; i < W / (s * 2.1) + 2; i++) { const id = i - Math.floor(cx / (s * 2.1)), x = i * s * 2.1 + (((cx % (s * 2.1)) + s * 2.1) % (s * 2.1)) + row * s, hop = Math.abs(Math.sin(t * (4 + cheer * 4) + id * 1.7)) * s * 0.55 * cheer, y = sky - s * 0.55 - row * s * 1.05 - hop, blue = Math.floor(id / 9) % 2 === 0; g.fillStyle = blue ? "#1c58b8" : "#fff"; g.fillRect(x - s * 0.75, y + s * 0.55, s * 1.5, s * 1.6); g.fillStyle = ["#f3c79c", "#e8b487", "#f7d3ad"][((id % 3) + 3) % 3]; g.beginPath(); g.arc(x, y, s * 0.74, 0, 7); g.fill(); g.fillStyle = blue ? "#123f8a" : "#fff"; g.beginPath(); g.arc(x, y - s * 0.1, s * 0.78, Math.PI, 0); g.fill(); g.fillStyle = INK; g.fillRect(x - s * 0.3, y + s * 0.08, 2, 2.6); g.fillRect(x + s * 0.24, y + s * 0.08, 2, 2.6); }
    // sand and chalk
    g.fillStyle = "#dfa35a"; g.fillRect(0, sky, W, H - sky); g.fillStyle = "#d4954a"; for (let i = 1; i < n; i += 2) g.fillRect(0, sky + this.lane * i, W, this.lane);
    g.fillStyle = "rgba(120,72,22,.22)"; for (let c = Math.floor(cam * 2); c < (cam + W / U) * 2 + 1; c++) for (let k = 0; k < 5; k++) { const h = Math.imul(c * 5 + k + 1000, 2654435761) >>> 0; g.fillRect(this.X(c / 2 + (h % 97) / 194), sky + ((h >>> 9) % 1000) / 1000 * (H - sky), 3, 2); }
    g.fillStyle = "rgba(255,255,255,.9)"; for (let i = 0; i <= n; i++) g.fillRect(0, sky + this.lane * i - 2, W, 4);
    g.textAlign = "center"; g.textBaseline = "middle";
    for (let m = 0; m <= GOAL; m += 5) { const x = this.X(m); if (x < -80 || x > W + 80) continue; g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(x - (m ? 2 : 5), sky, m ? 4 : 10, H - sky); if (m && m < GOAL) { g.font = `400 ${clamp(this.lane * 0.3, 15, 30)}px "Black Han Sans",sans-serif`; g.fillText(`${m}자`, x + clamp(this.lane * 0.35, 20, 38), sky + this.lane * 0.24); } }
  }
  goal(t, open, text) {                                                        // finish line, tape and the paper gourd (박)
    const { g, sky, H, W, lane } = this, x = this.X(GOAL); if (x > W + 260 || x < -260) return;
    const q = 9; for (let y = sky; y < H; y += q) for (let k = 0; k < 3; k++) { g.fillStyle = (Math.floor((y - sky) / q) + k) % 2 ? INK : "#fff"; g.fillRect(x + k * q - 13, y, q, q); }
    const R = clamp(sky * 0.17, 20, 40), px = x + R * 2.1, py = sky * 0.4; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(px + R * 1.7, sky + 6); g.lineTo(px + R * 1.7, py - R * 1.6); g.lineTo(px, py - R * 1.6); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(px, py - R * 1.6); g.lineTo(px, py - R); g.stroke();
    const half = (dir) => { g.save(); g.translate(px, py - R); g.rotate(dir * open * 1.15); g.translate(0, R); g.fillStyle = dir < 0 ? "#e03c2b" : "#1c58b8"; g.beginPath(); g.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, dir > 0); g.closePath(); g.fill(); g.stroke(); g.restore(); };
    if (open > 0.05 && text) { const fs = R * 0.72, h = [...text].length * fs * 1.08 + 12; g.fillStyle = "#fff"; g.fillRect(px - fs * 0.75, py - R * 0.7, fs * 1.5, h * open); g.save(); g.beginPath(); g.rect(px - fs, py - R, fs * 2, h * open + R * 0.3); g.clip(); g.fillStyle = "#e03c2b"; g.font = `400 ${fs}px "Black Han Sans",sans-serif`; [...text].forEach((c, i) => g.fillText(c, px, py - R * 0.7 + 8 + fs * (i * 1.08 + 0.5))); g.restore(); }
    half(1); half(-1);
  }
  body(r, i, color, t, mood, ghost = 1) {
    const { g, U } = this, b = r.body, y0 = this.ground(i), PX = (n) => this.X(r.x[n]), PY = (n) => y0 - r.y[n] * U;
    let lo = 1e9, hi = -1e9; for (let n = 0; n < b.n; n++) { lo = Math.min(lo, r.x[n]); hi = Math.max(hi, r.x[n]); }
    if (this.X(hi) < -40 || this.X(lo) > this.W + 40) return;
    g.save(); g.globalAlpha = ghost; g.lineCap = g.lineJoin = "round";
    g.fillStyle = "rgba(90,48,10,.28)"; g.beginPath(); g.ellipse(this.X((lo + hi) / 2), y0 + 3, ((hi - lo) / 2) * U + 5, U * 0.07 + 2, 0, 0, 7); g.fill();
    const w = clamp(U * 0.105, 3.5, 13);
    g.strokeStyle = "#a83a4c"; g.lineWidth = Math.max(1.2, w * 0.26); g.beginPath(); for (const [a, c] of b.muscles) { g.moveTo(PX(a), PY(a) - w / 2); g.lineTo(PX(c), PY(c) - w / 2); } g.stroke();
    const strokes = () => { g.beginPath(); for (const p of b.parts) for (const l of p.lines) { l.forEach((n, k) => (k ? g.lineTo(PX(n), PY(n) - w / 2) : g.moveTo(PX(n), PY(n) - w / 2))); } g.stroke(); };
    g.strokeStyle = INK; g.lineWidth = w + clamp(U * 0.05, 3, 6); strokes(); g.strokeStyle = color; g.lineWidth = w; strokes();
    for (const p of b.parts) if (p.role === "ini") {                            // a face on every initial consonant
      let cx = 0, cy = 0; for (const n of p.nodes) { cx += PX(n); cy += PY(n); } cx /= p.nodes.length; cy /= p.nodes.length;
      const e = clamp(U * 0.098, 3.4, 13), v = clamp((r.x[p.nodes[0]] - r.ox[p.nodes[0]]) * 30, -0.4, 0.45), blink = Math.sin(t * 1.3 + p.s * 2 + i * 1.9) > 0.985;
      for (const s of [-1, 1]) { g.fillStyle = "#fff"; g.strokeStyle = INK; g.lineWidth = Math.max(1.2, e * 0.2); g.beginPath(); g.ellipse(cx + s * e * 1.02, cy - w / 2, e, blink ? e * 0.12 : e * 1.12, 0, 0, 7); g.fill(); g.stroke(); if (!blink) { g.fillStyle = INK; g.beginPath(); g.arc(cx + s * e * 1.02 + v * e, cy - w / 2 + (mood === "sad" ? e * 0.35 : 0), e * 0.48, 0, 7); g.fill(); } }
      if (mood) { g.strokeStyle = INK; g.lineWidth = Math.max(1.4, e * 0.24); g.beginPath(); mood === "sad" ? g.arc(cx, cy + e * 2.1, e * 0.7, Math.PI * 1.15, Math.PI * 1.85) : g.arc(cx, cy + e * 1.0, e * 0.75, 0.15, Math.PI - 0.15); g.stroke(); }
    }
    g.restore();
  }
  tag(i, text, color, sub) {
    const { g } = this, fs = clamp(this.lane * 0.22, 13, 20), y = this.sky + this.lane * i + fs * 0.95; g.font = `400 ${fs}px "Black Han Sans",sans-serif`; g.textAlign = "left"; g.textBaseline = "middle"; const w = g.measureText(text).width, sw = sub ? g.measureText(sub).width + 12 : 0;
    g.fillStyle = INK; g.fillRect(8, y - fs * 0.72, w + 24 + sw, fs * 1.44); g.fillStyle = color; g.fillRect(8, y - fs * 0.72, 7, fs * 1.44); g.fillStyle = "#fff"; g.fillText(text, 21, y + 1); if (sub) { g.fillStyle = "#ffd23a"; g.fillText(sub, 33 + w, y + 1); }
  }
  puff(x, i, v) { if (this.dust.length < 90) this.dust.push({ x, i, t: 0, vx: Math.random() - 0.7, s: 0.05 + v * 0.5 }); }
  party() { for (let k = 0; k < 170; k++) this.confetti.push({ x: this.X(GOAL) + 70, y: this.sky * 0.4, vx: (Math.random() - 0.62) * 620, vy: -Math.random() * 260, a: Math.random() * 6, c: COLORS[k % 7], t: 0 }); }
  bits(dt) {
    const { g, U } = this; this.dust = this.dust.filter((d) => (d.t += dt) < 0.6); for (const d of this.dust) { g.fillStyle = `rgba(250,225,180,${0.7 * (1 - d.t / 0.6)})`; g.beginPath(); g.arc(this.X(d.x + d.vx * d.t * 0.6), this.ground(d.i) - d.t * U * 0.25, U * (Math.min(0.09, d.s) + d.t * 0.12), 0, 7); g.fill(); }
    this.confetti = this.confetti.filter((c) => (c.t += dt) < 6 && c.y < this.H + 20); for (const c of this.confetti) { c.vy = Math.min(150, c.vy + 340 * dt); c.vx *= 1 - 1.2 * dt; c.x += (c.vx + Math.sin(c.t * 5 + c.a) * 40) * dt; c.y += c.vy * dt; g.save(); g.translate(c.x, c.y); g.rotate(c.a + c.t * 4); g.fillStyle = c.c; g.fillRect(-5, -3, 10, 6 * Math.cos(c.t * 7 + c.a)); g.restore(); }
  }
  big(text, k) { const { g, W, H } = this, fs = Math.min(W * 0.2, H * 0.3) * (1.25 - 0.25 * Math.min(1, k * 4)); g.font = `400 ${fs}px "Black Han Sans",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = fs * 0.14; g.strokeStyle = INK; g.strokeText(text, W / 2, H * 0.55); g.fillStyle = "#fff"; g.fillText(text, W / 2, H * 0.55); }
  begin() { this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.g.globalAlpha = 1; }
}
// A still body standing on the start line, for the line-up.
export function standing(word) { const b = build(word), w = Math.max(...b.x); return { body: b, x: b.x.map((v) => v - w), ox: b.x.map((v) => v - w), y: b.y, pos: 0 }; }
