// Game rules. Pure: every function changes only the state it is given. Time is in seconds, age in years.
import { KINDS, TEMPERS, TALKS, UPGRADES, STAGES } from "./data.js";
export const DUST = 26, FOOD = 100, TALK_CD = 22, SUMO_CD = 40, OFFLINE = 8 * 3600;
const T = Object.keys(TEMPERS);
export const fresh = () => ({ v: 1, sparks: 0, obj: null, done: {}, up: { lamp: 0, cushion: 0, bat: 0 }, last: 0, raised: 0 });
export const kin = (s) => Object.values(s.done).reduce((a, n) => a + n, 0);
export const adoptCost = (s) => (s.raised ? 25 + 20 * Math.min(s.raised, 20) : 0);
export const foodCost = (s) => 8 + 4 * Math.min(s.raised, 20);
export const upCost = (s, k) => Math.round(UPGRADES[k].base * UPGRADES[k].rate ** s.up[k]);
export const income = (s) => 0.25 * kin(s);
export const stage = (age) => STAGES.findLastIndex(([a]) => age >= a);
const slowdown = (s) => 1 + 0.035 * Math.min(s.raised, 24);               // the first grows fastest
const care = (s) => 1 + 0.18 * s.up.cushion;
export const unwell = (o) => o.food < 15 || o.dust >= DUST;

export function adopt(s, kind) {
  const c = adoptCost(s); if (s.obj || !KINDS[kind] || s.sparks < c) return false;
  s.sparks -= c; s.obj = { kind, age: 0, dust: DUST * 0.8, food: 60, t: { him: 0, kkoe: 0, jeong: 0, meot: 0 }, talk: 0, sumo: 0, seen: [], lean: null }; return true;
}
const grow = (s, years, temper, points = 0) => { const o = s.obj; o.age = Math.min(100, o.age + years / slowdown(s)); if (temper) { o.t[temper] += points; o.lean = temper; } };
export function advance(s, dt, away = false) {
  dt = Math.max(0, Math.min(dt, OFFLINE)); s.sparks += income(s) * dt; const o = s.obj; if (!o) return;
  const rate = 0.07 * (1 + 0.45 * s.up.lamp), slow = away ? 0.25 : unwell(o) ? 0.4 : 1;
  // Away from home it never quite reaches a hundred: nobody should miss the moment.
  const cap = away ? Math.max(o.age, 99) : 100; o.age = Math.min(cap, o.age + rate * slow * dt);
  o.dust = Math.min(DUST, o.dust + dt / 1.7); o.food = Math.max(0, o.food - dt * 1.9); o.talk = Math.max(0, o.talk - dt); o.sumo = Math.max(0, o.sumo - dt);
}
export function tap(s) { const n = 1 + s.up.bat; s.sparks += n; return n; }
export function wipe(s) { const o = s.obj; if (!o || o.dust < 1) return false; o.dust -= 1; grow(s, 0.13 * care(s), "meot", 0.06); return true; }
export function feed(s) { const o = s.obj, c = foodCost(s); if (!o || s.sparks < c || o.food > 70) return false; s.sparks -= c; o.food = FOOD; grow(s, 3 * care(s), "jeong", 1); return true; }
export function nextTalk(s, rnd = Math.random) {
  const o = s.obj; if (!o || o.talk > 0 || stage(o.age) < 1) return null;
  const fit = TALKS.map((t, i) => i).filter((i) => !TALKS[i][0] || TALKS[i][0] === o.kind); let left = fit.filter((i) => !o.seen.includes(i)); if (!left.length) { o.seen = []; left = fit; }
  const own = left.filter((i) => TALKS[i][0]); let list = own.length && rnd() < 0.45 ? own : left;
  const top = temper(o), like = list.filter((i) => TALKS[i][2][1] === top || TALKS[i][3][1] === top); if (like.length && rnd() < 0.55) list = like;   // talk drifts toward who it is becoming
  return list[Math.floor(rnd() * list.length)];
}
export function answer(s, i, k) { const o = s.obj, a = TALKS[i]?.[2 + k]; if (!o || !a || o.talk > 0) return null; o.seen.push(i); o.talk = TALK_CD; grow(s, 3.6 * care(s), a[1], 6); return a; }
export function sumo(s, wins) { const o = s.obj; if (!o || o.sumo > 0) return false; o.sumo = SUMO_CD; grow(s, (wins >= 2 ? 4 : 2.2) * care(s), "him", wins >= 2 ? 6 : 3); return wins >= 2; }
export function temper(o) { let best = o.lean || "jeong"; for (const k of T) if (o.t[k] > o.t[best]) best = k; return best; }
export function hatch(s) { const o = s.obj; if (!o || o.age < 100) return null; const t = temper(o), id = `${o.kind}-${t}`, first = !s.done[id]; s.done[id] = (s.done[id] || 0) + 1; s.raised++; s.obj = null; const gift = 30 + 10 * Math.min(s.raised, 20); s.sparks += gift; return { kind: o.kind, temper: t, id, first, gift }; }
export function buy(s, k) { const c = upCost(s, k); if (s.up[k] >= UPGRADES[k].max || s.sparks < c) return false; s.sparks -= c; s.up[k]++; return true; }

// Accept only what this version could have written; anything odd falls back to a safe value.
export function load(text, now) {
  const s = fresh(); let d; try { d = JSON.parse(text); } catch { return { s, away: 0 }; }
  if (!d || typeof d !== "object" || d.v !== 1) return { s, away: 0 };
  const num = (v, lo, hi, or = lo) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or);
  s.sparks = num(d.sparks, 0, 1e12); s.raised = Math.floor(num(d.raised, 0, 1e6)); for (const k in s.up) s.up[k] = Math.floor(num(d.up?.[k], 0, UPGRADES[k].max));
  for (const k in KINDS) for (const t of T) { const n = Math.floor(num(d.done?.[`${k}-${t}`], 0, 1e5)); if (n) s.done[`${k}-${t}`] = n; }
  const o = d.obj; if (o && Object.hasOwn(KINDS, o.kind)) s.obj = { kind: o.kind, age: num(o.age, 0, 100), dust: num(o.dust, 0, DUST), food: num(o.food, 0, FOOD), t: Object.fromEntries(T.map((k) => [k, num(o.t?.[k], 0, 1e6)])), talk: num(o.talk, 0, TALK_CD), sumo: num(o.sumo, 0, SUMO_CD), seen: Array.isArray(o.seen) ? o.seen.filter((i) => Number.isInteger(i) && TALKS[i]).slice(0, 99) : [], lean: T.includes(o.lean) ? o.lean : null };
  const away = num((now - d.last) / 1000, 0, OFFLINE, 0), before = s.sparks, age = s.obj?.age ?? 0; if (away > 1) advance(s, away, true);
  return { s, away, sparks: s.sparks - before, years: (s.obj?.age ?? 0) - age };
}
