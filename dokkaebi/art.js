// Everything on screen, drawn with canvas paths. Bodies live in their own space: feet at y = 0, up is negative, about 220 tall.
import { TEMPERS } from "./data.js";
const INK = "#3a2018", clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
const pen = (g, fill, w = 5, stroke = INK) => { if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); } };
const box = (g, x, y, w, h, r, fill, lw) => { g.beginPath(); g.roundRect(x, y, w, h, r); pen(g, fill, lw); };
const oval = (g, x, y, a, b, fill, lw, rot = 0) => { g.beginPath(); g.ellipse(x, y, a, b, rot, 0, TAU); pen(g, fill, lw); };
const line = (g, pts, w, c = INK) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };

// face: centre and scale. arms / legs: shoulder and hip points. top: where a hat sits, with its width.
export const BODIES = {
  broom: { h: 236, w: 150, face: [0, -66, 1], arms: [[-34, -88], [34, -88]], legs: [-24, 24], top: [0, -126, 0.82], belt: [-34, -34, 45], draw(g) {
    box(g, -8, -236, 16, 116, 7, "#b98a4e"); line(g, [[-2, -226], [-2, -150]], 3, "#d9b27a");
    g.beginPath(); g.moveTo(-21, -124); g.lineTo(21, -124); g.quadraticCurveTo(40, -70, 66, -6); g.quadraticCurveTo(34, 5, 0, 1); g.quadraticCurveTo(-34, 5, -66, -6); g.quadraticCurveTo(-40, -70, -21, -124); pen(g, "#e2b653");
    for (let i = -5; i <= 5; i++) line(g, [[i * 3.4, -100], [i * 7.2, -52], [i * 11, -6 + Math.abs(i)]], 2, "#b98427");
    for (const [y, w, c] of [[-122, 23, "#d9432f"], [-110, 27, "#2f7fb8"], [-98, 31, "#d9432f"]]) box(g, -w, y, w * 2, 10, 4, c, 3.5);
  } },
  shoe: { h: 104, w: 214, face: [44, -44, 0.95], arms: [[-6, -44], [92, -44]], legs: [-52, 50], top: [66, -76, 0.9], belt: [-22, -22, 98], draw(g) {
    g.beginPath(); g.moveTo(-98, -92); g.quadraticCurveTo(-108, -30, -92, -6); g.quadraticCurveTo(0, 6, 86, -4); g.quadraticCurveTo(116, -14, 106, -52); g.quadraticCurveTo(100, -76, 112, -96); g.quadraticCurveTo(78, -98, 56, -78); g.quadraticCurveTo(20, -52, -20, -62); g.quadraticCurveTo(-62, -72, -76, -96); g.quadraticCurveTo(-86, -104, -98, -92); pen(g, "#fbfaf4");
    g.beginPath(); g.moveTo(-76, -94); g.quadraticCurveTo(-62, -66, -20, -58); g.quadraticCurveTo(24, -50, 56, -76); g.quadraticCurveTo(10, -92, -30, -88); g.closePath(); pen(g, "#8a7a78", 4); line(g, [[-92, -14], [0, -6], [90, -14]], 3, "#c9c2b4"); line(g, [[94, -84], [98, -62]], 4, "#d9432f");
  } },
  kettle: { h: 176, w: 210, face: [0, -72, 1.08], arms: [[-66, -78], [64, -70]], legs: [-30, 30], top: [0, -138, 1.05], belt: [-30, -30, 60], draw(g) {
    g.beginPath(); g.moveTo(-58, -124); g.bezierCurveTo(-70, -196, 70, -196, 58, -124); g.strokeStyle = INK; g.lineWidth = 16; g.stroke(); g.strokeStyle = "#8f6a34"; g.lineWidth = 7; g.stroke();
    g.beginPath(); g.moveTo(58, -58); g.quadraticCurveTo(88, -62, 92, -112); g.lineTo(114, -118); g.quadraticCurveTo(112, -44, 58, -28); pen(g, "#e8c65a");
    g.beginPath(); g.moveTo(-52, -122); g.bezierCurveTo(-98, -98, -84, -2, -46, 0); g.lineTo(46, 0); g.bezierCurveTo(84, -2, 98, -98, 52, -122); g.closePath(); pen(g, "#f0d268"); oval(g, 0, -122, 54, 11, "#e0ba46"); oval(g, 0, -133, 10, 8, "#d9432f", 4);
    line(g, [[-58, -88], [-64, -56], [-56, -26]], 6, "#fbeeb0"); g.beginPath(); g.ellipse(50, -26, 13, 9, -0.6, 0, TAU); pen(g, "#cfa638", 0); line(g, [[-28, -18], [-14, -12], [-20, -6]], 3, "#b98f28");
  } },
  umbrella: { h: 226, w: 214, face: [0, -158, 1.02], arms: [[-46, -118], [46, -118]], legs: [-13, 13], top: [0, -214, 0.95], belt: [-64, -64, 10], draw(g) {
    line(g, [[0, -120], [0, -14]], 13); line(g, [[0, -120], [0, -14]], 5, "#c9a06a"); g.beginPath(); g.arc(-15, -16, 15, 0, Math.PI); g.strokeStyle = INK; g.lineWidth = 16; g.stroke(); g.strokeStyle = "#a8642c"; g.lineWidth = 8; g.stroke();
    g.beginPath(); g.moveTo(-104, -112); g.bezierCurveTo(-98, -238, 98, -238, 104, -112); for (let i = 3; i >= -2; i--) { const x = i * 34.7 - 34.7 + 0; g.quadraticCurveTo(x + 17, -132, x, -112); } g.closePath(); pen(g, "#3f8f86");
    g.beginPath(); g.moveTo(-35, -113); g.quadraticCurveTo(-40, -180, 0, -207); g.quadraticCurveTo(40, -180, 35, -113); g.quadraticCurveTo(0, -136, -35, -113); pen(g, "#57aaa0", 4); line(g, [[0, -206], [0, -224]], 8); box(g, 60, -146, 17, 15, 2, "#e8c65a", 3);
  } },
  fan: { h: 224, w: 150, face: [0, -150, 1.08], arms: [[-22, -66], [22, -66]], legs: [-30, 30], top: [0, -218, 1], belt: [-42, -42, 14], draw(g, t = 0) {
    box(g, -10, -90, 20, 78, 4, "#e9e4d6"); box(g, -48, -20, 96, 20, 9, "#5fa8c9"); for (const [x, c] of [[-26, "#fff"], [-8, "#fff"], [10, "#fff"], [28, "#d9432f"]]) oval(g, x, -10, 5, 4, c, 2.5);
    oval(g, 0, -150, 72, 72, "#eef6f7"); for (let i = 0; i < 4; i++) { g.save(); g.translate(0, -150); g.rotate(t * 2.2 + (i * TAU) / 4); g.beginPath(); g.ellipse(31, 9, 30, 18, 0.25, 0, TAU); pen(g, "#8cc7de", 0); g.restore(); }
    g.beginPath(); for (let i = 0; i < 18; i++) { const a = (i * TAU) / 18; g.moveTo(Math.cos(a) * 40, -150 + Math.sin(a) * 40); g.lineTo(Math.cos(a + 0.1) * 70, -150 + Math.sin(a + 0.1) * 70); } g.strokeStyle = "#7d95a0"; g.lineWidth = 2; g.stroke(); oval(g, 0, -150, 72, 72, null, 6); oval(g, 0, -150, 44, 40, "#f6f1e2", 4);
  } },
  remote: { h: 208, w: 100, face: [0, -152, 0.98], arms: [[-40, -106], [40, -106]], legs: [-20, 20], top: [0, -204, 0.9], belt: [-28, -28, 42], draw(g) {
    box(g, -42, -206, 84, 206, 16, "#4a4652"); box(g, -34, -192, 68, 76, 10, "#6b6676", 3); oval(g, 26, -200, 4, 3, "#ff6a4d", 0);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) box(g, -30 + c * 22, -106 + r * 18, 16, 12, 4, r === 0 ? ["#d9432f", "#e8c65a", "#3f8f86"][c] : "#e9e4d6", 2); box(g, -26, -30, 52, 14, 7, "#8d8798", 2.5);
  } },
};

function limb(g, pts, w, color) { g.beginPath(); g.moveTo(...pts[0]); g.quadraticCurveTo(...pts[1], ...pts[2]); g.strokeStyle = INK; g.lineWidth = w + 7; g.stroke(); g.strokeStyle = color; g.lineWidth = w; g.stroke(); }
const SKIN = { broom: "#c98f3a", shoe: "#e9dfcf", kettle: "#dcb244", umbrella: "#2f7a72", fan: "#5fa8c9", remote: "#6b6676" };

// look: { t, eyes 0..1, limbs, mood: "calm" | "glad" | "low" | "effort", gaze [-1..1], temper (final form), walk }
export function drawBody(g, kind, look) {
  const b = BODIES[kind], { t = 0, eyes = 1, limbs = false, mood = "calm", gaze = 0, temper = null, walk = 0 } = look, c = SKIN[kind], strong = temper === "him", lift = limbs ? 30 : 0;
  g.save(); g.lineCap = g.lineJoin = "round";
  if (limbs) for (const s of [0, 1]) { const x = b.legs[s], st = Math.sin(walk + s * Math.PI) * 13 * (walk ? 1 : 0), up = Math.max(0, Math.cos(walk + s * Math.PI)) * 8 * (walk ? 1 : 0); limb(g, [[x, -lift - 8], [x + st * 0.5, -lift * 0.5], [x + st, -5 - up]], 9, c); oval(g, x + st + 5, -5 - up, 13, 7, c, 4); }
  g.translate(0, -lift);
  const arm = (s) => {
    const d = s ? 1 : -1, [x, y] = b.arms[s], sway = Math.sin(t * 2.2 + s) * 5, joy = mood === "glad" ? -52 : mood === "effort" ? -30 : 8, hx = x + d * (strong ? 40 : 30), hy = y + 24 + joy + sway;
    limb(g, [[x, y], [x + d * 30, y + 14 + joy * 0.3], [hx, hy]], strong ? 15 : 9, c); return [hx, hy, d];
  };
  const hands = limbs ? [arm(0)] : []; b.draw(g, t); if (limbs) hands.push(arm(1));
  const [bx, , bw] = [0, 0, b.belt[2]], by = b.belt[0], [fx, fy, fs] = b.face, [tx, ty, ts] = b.top;
  if (strong) { box(g, bx - bw - 4, by - 9, bw * 2 + 8, 17, 6, "#d9432f", 4); limb(g, [[bx + bw * 0.5, by + 4], [bx + bw * 0.5 + 14, by + 18], [bx + bw * 0.5 + 6, by + 32]], 7, "#d9432f"); }
  if (temper === "jeong") { g.beginPath(); g.moveTo(bx - bw * 0.7, by - 20); g.lineTo(bx + bw * 0.7, by - 20); g.lineTo(bx + bw * 0.86, by + 24); g.quadraticCurveTo(bx, by + 34, bx - bw * 0.86, by + 24); g.closePath(); pen(g, "#fff4ea", 4); oval(g, bx, by + 2, 6, 6, "#e98aa0", 0); }
  for (const [hx, hy] of hands) oval(g, hx, hy, strong ? 17 : 10, strong ? 16 : 10, c, 4);
  if (hands.length && temper) { const [hx, hy] = hands[1]; g.save(); g.translate(hx, hy); g.rotate(0.35 + Math.sin(t * 2) * 0.08);
    if (temper === "him") { g.beginPath(); g.moveTo(-6, 14); g.lineTo(-14, -52); g.quadraticCurveTo(0, -70, 14, -52); g.lineTo(6, 14); g.closePath(); pen(g, "#a8642c", 4.5); for (const [x, y] of [[-6, -44], [6, -36], [-4, -26], [4, -52]]) oval(g, x, y, 3, 3, "#e8c65a", 2); }
    if (temper === "jeong") { box(g, -4, -34, 8, 46, 4, "#c98f4e", 4); oval(g, 0, -44, 13, 17, "#dba866", 4); }
    if (temper === "meot") { g.beginPath(); g.moveTo(0, 6); g.arc(0, 6, 50, -Math.PI * 0.82, -Math.PI * 0.18); g.closePath(); pen(g, "#fff8ea", 4); for (let i = 1; i < 6; i++) { const a = -Math.PI * (0.82 - i * 0.107); line(g, [[0, 6], [Math.cos(a) * 48, 6 + Math.sin(a) * 48]], 2, "#b98a5a"); } oval(g, 0, -28, 8, 8, "#8a4fb0", 0); }
    if (temper === "kkoe") { oval(g, 2, -12, 11, 10, "#fff", 4); line(g, [[2, -20], [2, -4]], 3, "#2f7fb8"); }
    g.restore(); }
  // face
  if (eyes > 0) { g.save(); g.translate(fx, fy); g.scale(fs, fs); const blink = Math.sin(t * 1.7) > 0.985 || Math.sin(t * 0.63 + 1) > 0.996, open = blink ? 0.08 : eyes, wink = temper === "kkoe";
    for (const s of [-1, 1]) { const shut = open < 0.2 || (wink && s > 0); if (shut) { g.beginPath(); g.arc(s * 17, -7, 9, 0.15 * Math.PI, 0.85 * Math.PI); pen(g, null, 5); } else { oval(g, s * 17, -8, 12.5, 14 * open, "#fff", 4); oval(g, s * 17 + gaze * 5, -7 + (mood === "low" ? 4 : 0), 6, 7 * Math.min(1, open + 0.15), INK, 0); oval(g, s * 17 + gaze * 5 + 2, -10 + (mood === "low" ? 4 : 0), 2, 2, "#fff", 0); } if (mood === "low" || mood === "effort") line(g, mood === "low" ? [[s * 8, -29], [s * 26, -23]] : [[s * 8, -22], [s * 26, -29]], 4.5); if (temper === "jeong" || mood === "glad") oval(g, s * 29, 8, 7, 4.5, "rgba(233,110,120,.6)", 0); }
    g.beginPath(); if (mood === "low") g.arc(0, 24, 8, Math.PI * 1.15, Math.PI * 1.85); else if (mood === "effort") { g.moveTo(-9, 15); g.lineTo(9, 15); } else if (mood === "glad") { g.arc(0, 9, 11, 0, Math.PI); g.closePath(); } else g.arc(0, 8, 8, 0.15 * Math.PI, 0.85 * Math.PI); pen(g, mood === "glad" ? "#b8323a" : null, 4.5);
    if (temper === "kkoe") { g.beginPath(); g.ellipse(6, 20, 5, 8, -0.2, 0, TAU); pen(g, "#ee7a86", 3.5); }
    if (temper === "meot") { g.beginPath(); g.moveTo(0, 6); g.quadraticCurveTo(-12, 14, -24, 3); g.moveTo(0, 6); g.quadraticCurveTo(12, 14, 24, 3); pen(g, null, 5); } g.restore(); }
  // hats
  if (temper) { g.save(); g.translate(tx, ty); g.scale(ts, ts);
    if (temper === "him") { box(g, -40, 4, 80, 13, 5, "#fff", 4); g.beginPath(); g.moveTo(38, 8); g.lineTo(60, -6); g.lineTo(58, 16); g.closePath(); pen(g, "#fff", 4); }
    if (temper === "kkoe") { g.beginPath(); g.moveTo(-32, 8); g.lineTo(-28, -28); g.lineTo(-10, -28); g.lineTo(-6, -44); g.lineTo(24, -44); g.lineTo(32, 8); g.closePath(); pen(g, "#2b2f3d"); line(g, [[-29, -4], [29, -4]], 4, "#5d83a8"); }
    if (temper === "jeong") { g.beginPath(); g.moveTo(-40, 14); g.quadraticCurveTo(-34, -30, 0, -30); g.quadraticCurveTo(34, -30, 40, 14); g.quadraticCurveTo(0, -4, -40, 14); pen(g, "#fff4ea"); for (const x of [-20, 0, 20]) oval(g, x, -10, 3.5, 3.5, "#e98aa0", 0); }
    if (temper === "meot") { oval(g, 0, 6, 62, 12, "rgba(38,32,40,.93)", 4); g.beginPath(); g.moveTo(-25, 4); g.lineTo(-20, -42); g.quadraticCurveTo(0, -48, 20, -42); g.lineTo(25, 4); g.quadraticCurveTo(0, 12, -25, 4); pen(g, "#2b2630"); line(g, [[-23, -4], [23, -4]], 4, "#8a4fb0"); } g.restore(); }
  g.restore();
}
export const tall = (kind, limbs) => BODIES[kind].h + (limbs ? 30 : 0);

export function flame(g, x, y, s, t, c = "#5fc4e8") {
  g.save(); g.translate(x, y); g.scale(s, s); const w = Math.sin(t * 7) * 3; const m = g.createRadialGradient(0, -8, 2, 0, -8, 42); m.addColorStop(0, c + "88"); m.addColorStop(1, c + "00"); g.fillStyle = m; g.fillRect(-44, -52, 88, 88);
  for (const [k, col] of [[1, c], [0.55, "#fff"]]) { g.beginPath(); g.moveTo(0, 8 * k); g.bezierCurveTo(-15 * k, 7 * k, -12 * k, -12 * k, w * k, -30 * k); g.bezierCurveTo(5 * k, -16 * k, 15 * k, 6 * k, 0, 8 * k); g.fillStyle = col; g.fill(); } g.restore();
}

const mixc = (a, b, k) => { const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k))})`; };
export function room(g, W, H, t, hour, up) {
  const floor = H * 0.66, u = clamp(Math.min(W / 760, H / 560), 0.5, 1.5), night = clamp(Math.abs(hour - 12.5) - 5, 0, 2) / 2, dusk = clamp(1 - Math.abs(hour - 18.2) / 1.3, 0, 1);
  g.fillStyle = "#a6d2c1"; g.fillRect(0, 0, W, floor); g.fillStyle = "#97c6b4"; for (let y = 24 * u, r = 0; y < floor; y += 46 * u, r++) for (let x = (r % 2) * 38 * u; x < W; x += 76 * u) { g.beginPath(); for (let i = 0; i < 4; i++) g.ellipse(x + [6, -6, 0, 0][i] * u, y + [0, 0, 6, -6][i] * u, 4 * u, 4 * u, 0, 0, TAU); g.fill(); }
  // paper door, open to the yard and the real time of day
  const dw = 250 * u, dh = Math.min(floor * 0.78, 300 * u), dx = W * 0.5 - dw / 2, dy = floor - dh; g.fillStyle = "#6e3f22"; g.fillRect(dx - 12 * u, dy - 12 * u, dw + 24 * u, dh + 12 * u);
  g.save(); g.beginPath(); g.rect(dx, dy, dw, dh); g.clip(); const sky = g.createLinearGradient(0, dy, 0, floor); sky.addColorStop(0, mixc(dusk > 0.05 ? mixh("#7cc4e6", "#d97a5c", dusk) : "#7cc4e6", "#16224a", night)); sky.addColorStop(1, mixc(dusk > 0.05 ? mixh("#d8eef2", "#f6c16a", dusk) : "#d8eef2", "#34457c", night)); g.fillStyle = sky; g.fillRect(dx, dy, dw, dh);
  g.fillStyle = night > 0.5 ? "#fbeeb8" : "#fff3c0"; g.beginPath(); g.arc(dx + dw * 0.68, dy + dh * 0.27, 20 * u, 0, TAU); g.fill(); if (night > 0.4) for (let i = 0; i < 16; i++) g.fillRect(dx + ((i * 73) % 100) / 100 * dw, dy + ((i * 37) % 60) / 100 * dh, 2, 2);
  g.fillStyle = mixc("#5f9d6c", "#1c2c4a", night); g.beginPath(); g.moveTo(dx, floor); g.lineTo(dx, dy + dh * 0.66); g.quadraticCurveTo(dx + dw * 0.25, dy + dh * 0.4, dx + dw * 0.5, dy + dh * 0.64); g.quadraticCurveTo(dx + dw * 0.78, dy + dh * 0.48, dx + dw, dy + dh * 0.68); g.lineTo(dx + dw, floor); g.fill();
  g.fillStyle = mixc("#c89a62", "#3c3a5c", night); g.fillRect(dx, dy + dh * 0.84, dw, dh); for (const [x, s] of [[0.2, 1], [0.32, 0.8], [0.82, 1.1]]) { const X = dx + dw * x, Y = dy + dh * 0.88; g.fillStyle = mixc("#5d3424", "#241d33", night); g.beginPath(); g.ellipse(X, Y - 15 * s * u, 15 * s * u, 17 * s * u, 0, 0, TAU); g.fill(); g.fillRect(X - 13 * s * u, Y - 36 * s * u, 26 * s * u, 6 * s * u); } g.restore();
  for (const s of [0, 1]) { const x = s ? dx + dw + 2 * u : dx - 92 * u, w = 90 * u; g.fillStyle = "#6e3f22"; g.fillRect(x - 5 * u, dy - 5 * u, w + 10 * u, dh + 5 * u); g.fillStyle = "#fbf4e2"; g.fillRect(x + 2 * u, dy + 3 * u, w - 4 * u, dh - 10 * u); g.fillStyle = "#8a5430"; for (let i = 1; i < 4; i++) g.fillRect(x + (w * i) / 4 - 1.5 * u, dy, 3 * u, dh); for (let i = 1; i < 9; i++) g.fillRect(x, dy + (dh * i) / 9, w, 3 * u); }
  if (W > 620) { // chest with brass fittings and the folded quilts
    const cw = 150 * u, ch = 104 * u, cx = W * 0.5 + 250 * u, cy = floor + 14 * u - ch; if (cx + cw < W + 60) { ["#d9432f", "#f0b429", "#2f7fb8", "#f3f0e6"].forEach((c, i) => { g.beginPath(); g.roundRect(cx + 10 * u, cy - 18 * u * (i + 1), cw - 20 * u, 18 * u, 8 * u); g.fillStyle = c; g.fill(); }); g.fillStyle = "#7c3d20"; g.fillRect(cx, cy, cw, ch); g.fillStyle = "#94502b"; g.fillRect(cx + 6 * u, cy + 6 * u, cw - 12 * u, ch * 0.42); g.fillStyle = "#e8c65a"; for (const [x, y] of [[0.5, 0.42], [0.12, 0.2], [0.88, 0.2]]) { g.beginPath(); g.arc(cx + cw * x, cy + ch * y, 8 * u, 0, TAU); g.fill(); } }
    const lx = W * 0.5 - 300 * u; g.fillStyle = "#6e3f22"; g.fillRect(lx - 4 * u, floor - 90 * u, 8 * u, 104 * u); g.fillRect(lx - 26 * u, floor + 10 * u, 52 * u, 8 * u); g.fillRect(lx - 20 * u, floor - 92 * u, 40 * u, 7 * u); const gl = 1 + up.lamp * 0.12; const m = g.createRadialGradient(lx, floor - 112 * u, 0, lx, floor - 112 * u, 120 * u * gl); m.addColorStop(0, "rgba(255,226,130,.6)"); m.addColorStop(1, "rgba(255,226,130,0)"); g.fillStyle = m; g.fillRect(lx - 200 * u, floor - 300 * u, 400 * u, 380 * u); flame(g, lx, floor - 102 * u, 0.75 * u * gl, t, "#f7a72e"); }
  g.fillStyle = "#edb83a"; g.fillRect(0, floor, W, H - floor); g.fillStyle = "#6e3f22"; g.fillRect(0, floor - 5 * u, W, 9 * u); g.strokeStyle = "#d59d22"; g.lineWidth = 2.5; for (let i = -7; i <= 7; i++) { g.beginPath(); g.moveTo(W / 2 + i * 120 * u, floor + 5 * u); g.lineTo(W / 2 + i * 210 * u, H); g.stroke(); } g.beginPath(); g.moveTo(0, floor + (H - floor) * 0.45); g.lineTo(W, floor + (H - floor) * 0.45); g.stroke();
  if (night > 0) { g.fillStyle = `rgba(30,24,74,${0.26 * night})`; g.fillRect(0, 0, W, H); }
  return { u, seat: [W / 2, floor + (H - floor) * 0.56] };
}
function mixh(a, b, k) { return "#" + [0, 1, 2].map((i) => Math.round(parseInt(a.slice(1 + i * 2, 3 + i * 2), 16) * (1 - k) + parseInt(b.slice(1 + i * 2, 3 + i * 2), 16) * k).toString(16).padStart(2, "0")).join(""); }
export function cushion(g, x, y, u, lvl) { g.save(); g.translate(x, y); g.scale(u, u); const h = 14 + lvl * 1.6; g.lineJoin = "round"; g.beginPath(); g.roundRect(-128, -h, 256, h * 2 + 8, 22); pen(g, "#c23a55", 5); const cs = ["#f0b429", "#2f7fb8", "#fff4ea", "#3f8f5a", "#e98aa0"]; for (let i = 0; i < 10; i++) { g.fillStyle = cs[i % 5]; g.fillRect(-110 + i * 22, -h + 5, 22, 13); } g.restore(); }

export function yard(g, W, H, t) {
  const land = H * 0.5, u = clamp(Math.min(W / 760, H / 560), 0.5, 1.4), s = g.createLinearGradient(0, 0, 0, land); s.addColorStop(0, "#14204a"); s.addColorStop(1, "#3f5590"); g.fillStyle = s; g.fillRect(0, 0, W, land + 2);
  g.fillStyle = "#fff"; for (let i = 0; i < 70; i++) { g.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(t * 0.6 + i)); g.fillRect(((i * 197) % 1000) / 1000 * W, ((i * 89) % 1000) / 1000 * land * 0.8, 2, 2); } g.globalAlpha = 1; g.fillStyle = "#fbeeb8"; g.beginPath(); g.arc(W * 0.8, H * 0.14, 38 * u, 0, TAU); g.fill();
  g.fillStyle = "#253767"; g.beginPath(); g.moveTo(0, land); g.lineTo(0, land * 0.72); g.quadraticCurveTo(W * 0.2, land * 0.45, W * 0.45, land * 0.74); g.quadraticCurveTo(W * 0.75, land * 0.5, W, land * 0.7); g.lineTo(W, land); g.fill();
  const hx = W * 0.3, hw = 150 * u, hy = land + 8 * u; g.fillStyle = "#d8b98a"; g.fillRect(hx - hw * 0.8, hy - 74 * u, hw * 1.6, 74 * u); g.fillStyle = "#6e3f22"; for (const x of [-0.8, -0.27, 0.27, 0.76]) g.fillRect(hx + hw * x, hy - 74 * u, 7 * u, 74 * u); g.fillStyle = "#ffdf8a"; g.fillRect(hx - hw * 0.2, hy - 58 * u, hw * 0.44, 50 * u); g.fillStyle = "#8a5430"; for (let i = 1; i < 4; i++) { g.fillRect(hx - hw * 0.2 + (hw * 0.44 * i) / 4, hy - 58 * u, 2, 50 * u); g.fillRect(hx - hw * 0.2, hy - 58 * u + 12.5 * u * i, hw * 0.44, 2); } g.fillStyle = "#c79a4b"; g.beginPath(); g.moveTo(hx - hw * 1.12, hy - 62 * u); g.quadraticCurveTo(hx - hw * 0.8, hy - 150 * u, hx, hy - 152 * u); g.quadraticCurveTo(hx + hw * 0.8, hy - 150 * u, hx + hw * 1.12, hy - 62 * u); g.quadraticCurveTo(hx, hy - 88 * u, hx - hw * 1.12, hy - 62 * u); g.fill();
  g.fillStyle = "#7a6a86"; g.fillRect(0, land, W, H - land); g.fillStyle = "#867693"; for (let i = 0; i < 40; i++) { const y = land + ((i * 131) % 1000) / 1000 * (H - land); g.beginPath(); g.ellipse(((i * 313) % 1000) / 1000 * W, y, 20 * u, 4 * u, 0, 0, TAU); g.fill(); }
  for (const [x, k] of [[0.86, 1.2], [0.94, 0.9], [0.77, 0.85]]) { const X = W * x, Y = land + 26 * u * k; g.fillStyle = "#3b2432"; g.beginPath(); g.ellipse(X, Y - 26 * k * u, 24 * k * u, 28 * k * u, 0, 0, TAU); g.fill(); g.fillStyle = "#523244"; g.fillRect(X - 21 * k * u, Y - 62 * k * u, 42 * k * u, 10 * k * u); }
  return { land, u };
}
