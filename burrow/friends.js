// Twelve small friends. Each stands on (0,0), about 80 wide and 85 tall, facing you.
const INK = "#3b2430", TAU = Math.PI * 2;
export const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
// o: { t, dig 0..1 swing, joy, grown 0..4, shut }
export function friend(g, f, o = {}) {
  const { t = 0, dig = 0, joy = 0, grown = 0, shut = false } = o, c = f.c, id = f.id, lt = shade(c, 0.55), dk = shade(c, -0.22); g.save(); g.lineJoin = g.lineCap = "round"; g.strokeStyle = INK; g.lineWidth = 3.6;
  const E = (x, y, a, b, col, w = 3.6, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); if (col) { g.fillStyle = col; g.fill(); } if (w) { g.lineWidth = w; g.stroke(); } }, P = (col, w, ...p) => { g.beginPath(); p.forEach((q, i) => (i ? (q.length > 2 ? g.quadraticCurveTo(...q) : g.lineTo(...q)) : g.moveTo(...q))); if (col) { g.closePath(); g.fillStyle = col; g.fill(); } if (w) { g.lineWidth = w; g.stroke(); } }, two = (fn) => { for (const s of [-1, 1]) { g.save(); g.scale(s, 1); fn(s); g.restore(); } };
  const bob = Math.sin(t * 3.1 + f.from) * 1.2, wag = Math.sin(t * 5 + f.from) * 0.12; g.translate(0, -Math.abs(Math.sin(joy * 7)) * 16 * Math.min(1, joy)); g.scale(1 + bob * 0.006, 1 - bob * 0.008);
  if (grown >= 3) P("#e0425e", 3.6, [-20, -44], [-46, -20, -37 + wag * 20, -3], [0, 3, 37 + wag * 20, -3], [46, -20, 20, -44]);
  // behind the body
  if (id === "hedgehog") { g.beginPath(); for (let i = 0; i <= 22; i++) { const a = Math.PI * (0.9 + (i / 22) * 1.2), r = i % 2 ? 46 : 36; g.lineTo(Math.cos(a) * r, -34 + Math.sin(a) * r); } g.closePath(); g.fillStyle = "#8a5f46"; g.fill(); g.stroke(); }
  if (id === "armadillo") { E(0, -40, 43, 41, "#a9805e"); for (const k of [0.8, 0.45]) two(() => P(null, 3, [k * 43, -58 - (1 - k) * 18], [k * 30, -66, k * 26, -52])); P(null, 3, [0, -80], [0, -62]); two(() => E(21, -66, 7, 10, c, 3.6, 0.4)); }
  if (id === "bat") two(() => P("#6f58a8", 3.6, [24, -40], [48, -66 + wag * 60, 58, -40 + wag * 40], [50, -42, 48, -30], [40, -34, 36, -20], [28, -26, 22, -22]));
  if (id === "dino") { for (const [x, y, r] of [[-26, -58, 8], [0, -72, 10], [26, -58, 8]]) P("#ffb84d", 3.6, [x - r, y + 7], [x * 1.22, y - r * 1.2], [x + r, y + 7]); P(c, 3.6, [24, -20], [50, -16, 52, -34 + wag * 40], [56, -2, 22, -4]); }
  if (id === "newt") P(c, 3.6, [22, -16], [54, -10, 48, -40 + wag * 40], [64, 0, 18, -3]); if (id === "bul") { P(null, 7, [28, -14], [46, -10, 46, -26 + wag * 40]); E(46, -28 + wag * 40, 6, 7, "#ffd84f", 3); }
  if (id === "rabbit") two((s) => { g.save(); g.translate(13, -60); g.rotate(0.12 + wag * s * 0.8); E(0, -17, 8.5, 21, c); E(0, -15, 4, 14, "#f9b4c0", 0); g.restore(); }); if (id === "ant") two((s) => { P(null, 3.6, [9, -62], [13, -80, 24, -80 + wag * 20 * s]); E(24, -80 + wag * 20 * s, 4.5, 4.5, c, 3); }); if (id === "bat") two(() => { P(c, 3.6, [8, -62], [20, -86], [31, -54]); P("#f3b6cf", 0, [15, -64], [20, -76], [26, -58]); });
  if (id === "bul") two(() => E(31, -50, 11, 13, c)); if (id === "star") { g.fillStyle = "rgba(255,240,150,.4)"; g.beginPath(); g.arc(0, -36, 48 + bob * 2, 0, TAU); g.fill(); }
  // feet and body
  if (id !== "worm") two((s) => E(13, -4 + (joy ? 0 : Math.max(0, wag * s) * 6), 10, 6, id === "mole" ? "#f5b3ae" : id === "rabbit" ? "#ffe3e6" : dk)); 
  if (id === "star") { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 29 : 42; g[i ? "lineTo" : "moveTo"](Math.cos(a) * r, -36 + Math.sin(a) * r); } g.closePath(); g.lineWidth = 15; g.strokeStyle = INK; g.stroke(); g.lineWidth = 8.5; g.strokeStyle = c; g.stroke(); g.fillStyle = c; g.fill(); g.strokeStyle = INK; }
  else if (id === "stone") P(c, 3.6, [-34, -4], [-42, -30, -30, -54], [-16, -70, 6, -68], [32, -64, 38, -34], [42, -10, 32, -3], [0, 3, -34, -4]);
  else if (id === "worm") { for (let i = 0; i < 3; i++) E([4, -3, 0][i] + wag * 12 * i, -10 - i * 14, 25 - i, 12, i % 2 ? "#f7bcbf" : c); E(wag * 30, -50, 26, 24, c); }
  else E(0, -34, 35, 32, c);
  g.translate(id === "worm" ? wag * 30 : 0, id === "worm" ? -14 : 0);
  if (id === "armadillo") { g.save(); g.beginPath(); g.ellipse(0, -34, 33, 30, 0, 0, TAU); g.clip(); E(0, -10, 24, 18, lt, 0); g.restore(); }
  if (["mole", "bul", "dino", "newt", "hedgehog", "bat"].includes(id)) { g.save(); g.beginPath(); g.ellipse(0, -34, 33, 30, 0, 0, TAU); g.clip(); E(0, -8, 22, 17, id === "hedgehog" ? "#fff3e0" : lt, 0); g.restore(); }
  if (id === "stone") { P(null, 3.6, [2, -66], [2, -74]); P("#6cc56a", 3, [2, -73], [-13, -86, -15, -76], [-10, -69, 2, -73]); P("#6cc56a", 3, [2, -73], [15, -90, 19, -79], [13, -70, 2, -73]); }
  if (id === "newt" && grown < 2) { const w = Math.sin(t * 9) * 3; P("#ff5a2a", 3.4, [-12, -62], [-16, -78, w, -96], [16, -78, 12, -62]); P("#ffe27a", 0, [-6, -63], [-7, -73, w * 0.6, -82], [8, -72, 6, -63]); }
  // face
  const y = -40, blink = shut || Math.sin(t * 1.3 + f.from * 2) > 0.985; two((s) => { if (joy > 0 && !shut) { P(null, 4, [8, y + 2], [14, y - 9, 20, y + 2]); } else if (blink) P(null, 4, [8, y], [14, y + 6, 20, y]); else { E(14, y, 6.6, 8.4, "#2a1a26", 0); g.fillStyle = "#fff"; g.beginPath(); g.arc(14 - 2.2 * s + 0, y - 3.2, 2.7, 0, TAU); g.arc(14 + 2 * s, y + 3.4, 1.3, 0, TAU); g.fill(); } E(24, y + 11, 6, 4, "rgba(255,110,130,.5)", 0); });
  if (id === "mole") E(0, y + 9, 8.5, 6.5, "#ff93a6", 3); else if (id === "bul") { const w = wag * 30; g.lineWidth = 16; g.strokeStyle = INK; g.beginPath(); g.moveTo(0, y + 7); g.quadraticCurveTo(0, y + 24, 11 + w, y + 22); g.stroke(); g.lineWidth = 9; g.strokeStyle = c; g.stroke(); g.strokeStyle = INK; } else if (["hedgehog", "rabbit", "armadillo", "bat"].includes(id)) E(0, y + 6, 4, 3, id === "rabbit" ? "#ff93a6" : INK, 0);
  if (id !== "bul") { if (joy > 0) P("#c43a55", 3, [-6, y + 14], [0, y + 27, 6, y + 14]); else P(null, 3.2, [-6, y + 13], [-3, y + 18, 0, y + 14], [3, y + 18, 6, y + 13]); if (id === "rabbit" && !joy) { g.fillStyle = "#fff"; g.beginPath(); g.rect(-3.4, y + 16, 6.8, 6); g.fill(); g.lineWidth = 2.4; g.stroke(); } if (id === "bat" || id === "dino") P("#fff", 2, [4, y + 15], [6.4, y + 21], [8.6, y + 14]); }
  // things that come with growing up
  if (grown >= 1) { P("#e8455f", 3.2, [-23, -19], [0, -8, 23, -19], [0, -14, -23, -19]); P("#e8455f", 3.2, [-3, -13], [-10, -1], [4, -5]); }
  if (grown >= 4) { P("#ffd23a", 3.4, [-19, -63], [-24, -86], [-10, -75], [0, -92], [10, -75], [24, -86], [19, -63], [0, -58, -19, -63]); E(0, -71, 3.6, 3.6, "#e8455f", 0); }
  else if (grown >= 2) { P("#ffd23a", 3.6, [-26, -58], [-24, -84, 0, -84], [24, -84, 26, -58]); g.beginPath(); g.roundRect(-31, -61, 62, 7, 3.5); g.fillStyle = "#ffd23a"; g.fill(); g.stroke(); E(0, -70, 6, 6, "#fffbe0", 3); }
  // paws and shovel
  const arm = id === "mole" ? "#f5b3ae" : id === "hedgehog" ? "#f0d3ae" : c; if (id !== "worm") E(-30, -20 - (joy ? 18 : 0), 7.5, 7, arm); g.save(); g.translate(31, -22); g.rotate(joy ? -2.4 : -0.5 + dig * 1.35); g.lineWidth = 8; P(null, 8, [0, -16], [0, 14]); g.strokeStyle = "#d99a55"; P(null, 3.4, [0, -16], [0, 14]); g.strokeStyle = INK; P("#cfd8e6", 3.2, [-8, 12], [8, 12], [9, 24, 0, 31], [-9, 24, -8, 12]); g.restore(); E(31, -21, 7.5, 7, arm); g.restore();
}
