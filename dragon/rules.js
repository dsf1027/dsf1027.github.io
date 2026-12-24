// The year of raising a dragon: 24 weeks, three things a week. No DOM; pass a random function for repeatable runs.
import { EVENTS, ENDS, NESTS } from "./story.js";
export const WEEKS = 24, KEYS = ["fire", "water", "sky", "book", "cook", "song"];
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
export const fresh = (album = {}, bless = null) => ({ v: 1, phase: "egg", name: "", nest: null, week: 0, s: Object.fromEntries(KEYS.map((k) => [k, 0])), e: 80, m: 70, heart: 0, prank: 0, pets: 0, seen: [], medals: [], owed: null, end: null, album, bless });
export function hatch(s, nest, name) { s.nest = nest; s.name = name; s.phase = "raise"; s.s[nest] += 6; if (s.bless) s.s[s.bless] += 5; }
export const stage = (w) => Math.min(3, Math.floor(w / 8));
export const season = (w) => Math.min(3, Math.floor(w / 6));
const COST = { fire: [15, 3], water: [14, 1], sky: [15, 1], book: [11, 7], cook: [12, 2], song: [12, 1] };
export const hint = (k) => (k === "nap" ? "기운 회복" : k === "play" ? "기분, 정" : "");
// nth: how many times this week it has been done already.
export function work(s, k, nth, r = Math.random) {
  if (k === "nap") { const e = s.e; s.e = clamp(s.e + 42); s.m = clamp(s.m + 3); return { k, got: { e: Math.round(s.e - e) } }; }
  if (k === "play") { const m = s.m; s.m = clamp(s.m + 24 - nth * 7); s.e = clamp(s.e - 7); const h = 4 - nth; s.heart += h; return { k, got: { m: Math.round(s.m - m), heart: h } }; }
  const [e, m] = COST[k]; if (s.e < e) { s.e = clamp(s.e + 16); s.m = clamp(s.m - 8); return { k, tired: true, got: {} }; }
  s.e -= e; s.m = clamp(s.m - m - nth * 2); const great = r() < 0.06 + s.m / 500, v = Math.max(1, Math.round((3.6 + r() * 1.8) * (0.65 + s.m / 160) * (great ? 1.7 : 1) * (s.nest === k ? 1.15 : 1) * (1 - nth * 0.12))); s.s[k] += v; return { k, great, got: { [k]: v } };
}
export function pet(s) { if (s.pets >= 5) return false; s.pets++; s.m = clamp(s.m + 2); if (s.pets === 5) s.heart++; return true; }
// Ends the week and says what comes next: a feast, an event index, or nothing.
export function endWeek(s, r = Math.random) {
  s.week++; s.pets = 0; s.e = clamp(s.e + 8); s.m = clamp(s.m - 2); if (s.week % 8 === 0) return (s.owed = { feast: s.week / 8 - 1 });
  const can = EVENTS.map((_, i) => i).filter((i) => !s.seen.includes(i) && s.week >= EVENTS[i].from && s.week <= EVENTS[i].to); if (!can.length || r() > 0.72) return (s.owed = null); return (s.owed = { event: can[Math.floor(r() * can.length)] });
}
export function choose(s, i, a) { const fx = EVENTS[i].a[a][2]; for (const [k, v] of Object.entries(fx)) { if (k === "e" || k === "m") s[k] = clamp(s[k] + v); else if (k === "heart" || k === "prank") s[k] += v; else s.s[k] += v; } s.seen.push(i); s.owed = null; return fx; }
export const BAR = [50, 112, 180];
// aim 0..1: how well the show went. Rivals get a little luck.
export function feast(s, n, k, aim, r = Math.random) { const mine = Math.round(s.s[k] + aim * 16 + s.m / 12), them = [0, 1].map((i) => Math.round(BAR[n] * (0.74 + i * 0.16 + r() * 0.24))), place = 1 + them.filter((x) => x > mine).length; s.medals.push(place); s.m = clamp(s.m + [18, 9, 4][place - 1]); s.heart += place === 1 ? 4 : 3; s.s[k] += [6, 4, 2][place - 1]; s.owed = null; if (s.week >= WEEKS) { s.phase = "end"; s.end = ending(s); } return { mine, them, place }; }
export const PAIRS = { "fire+sky": "firework", "cook+fire": "grill", "sky+water": "rainbow", "book+sky": "star", "song+water": "whale" };
export function ending(s) {
  const o = KEYS.map((k) => [k, s.s[k]]).sort((a, b) => b[1] - a[1]), sum = o.reduce((a, x) => a + x[1], 0), pair = PAIRS[[o[0][0], o[1][0]].sort().join("+")];
  if (sum < 130) return "sleepy"; if (o[5][1] >= 54) return "gold"; if (s.prank >= 27) return "prank"; if (s.heart >= 126) return "guard"; if (pair && o[1][1] >= o[0][1] * 0.72) return pair; return o[0][0];
}
export function remember(s) { const e = s.album[s.end] || { n: 0 }; const first = !e.n; s.album[s.end] = { n: e.n + 1, name: s.name }; return first; }
export const best = (s) => KEYS.reduce((a, k) => (s.s[k] > s.s[a] ? k : a));
export function load(text) {
  try { const o = JSON.parse(text); if (!o || o.v !== 1) throw 0; const album = {}; for (const [k, v] of Object.entries(o.album || {})) if (ENDS[k] && v && v.n > 0) album[k] = { n: Math.floor(v.n), name: String(v.name || "").slice(0, 8) }; const s = fresh(album, KEYS.includes(o.bless) ? o.bless : null); if (o.phase === "egg") return s;
    const num = (v) => Number.isFinite(v) && v >= 0; if (!["raise", "end"].includes(o.phase) || !NESTS.some((n) => n[0] === o.nest) || typeof o.name !== "string" || !o.name || !KEYS.every((k) => num(o.s?.[k])) || !["week", "e", "m", "heart", "prank", "pets"].every((k) => num(o[k])) || !Array.isArray(o.seen) || !Array.isArray(o.medals)) return s;
    if (o.phase === "end" && !ENDS[o.end]) return s; if (o.phase === "raise" && o.week >= WEEKS && !o.owed) return s; for (const k of ["phase", "nest", "week", "e", "m", "heart", "prank", "pets", "seen", "medals", "end"]) s[k] = o[k]; s.name = o.name.slice(0, 8); for (const k of KEYS) s.s[k] = o.s[k]; if (o.owed && (EVENTS[o.owed.event] || [0, 1, 2].includes(o.owed.feast))) s.owed = o.owed; return s; } catch { return fresh(); }
}
