// Rules of the burrow game; no DOM. Money, rock and digging strength are plain numbers.
import { EARTH, LAYERS, FINDS, FRIENDS } from "./data.js";
export const LAST = 130, CENTRE = 100, OFFLINE = 8 * 3600, REBIRTH_AT = 45;
const PB = 1.24, CB = 1.3, LB = 1.2;   // growth per stage of a newcomer's strength and price; price growth per level
const R = EARTH / 2, geo = (n) => (n <= 0 ? 0 : Math.exp((Math.log(R) * n) / CENTRE));
// Stage number to depth: slow inches at first, whole kilometres later, and the far half goes by in thirty stages.
export const depth = (n) => (n <= CENTRE ? geo(n) : n >= LAST ? EARTH : EARTH - geo(CENTRE - ((n - CENTRE) * CENTRE) / (LAST - CENTRE)));
export function layerAt(n) { const d = depth(n) + 0.01, m = Math.min(d, EARTH - d + 0.02); return LAYERS.findLastIndex((l) => l.from <= m); }
export const hp = (n) => 9 * 1.43 ** n;
export const pay = (n) => 6 * 1.255 ** n;
export const fresh = () => ({ v: 1, n: 0, hurt: 0, coins: 0, lv: FRIENDS.map((_, i) => (i ? 0 : 1)), meal: 0, purse: 0, hand: 0, stars: 0, deepest: 0, wins: 0, finds: {}, last: 0, clock: 0 });
export const bonus = (s) => (1 + 0.5 * s.stars) * (1 + 0.05 * Object.keys(s.finds).length);
const base = FRIENDS.map((f) => 2 * PB ** f.from), price = FRIENDS.map((f) => 8 * CB ** f.from);
// Every tenth level doubles a friend's digging.
export const dig1 = (i, l) => base[i] * l * 2 ** Math.floor(l / 10);
export const power = (s) => s.lv.reduce((a, l, i) => a + (l ? dig1(i, l) : 0), 0) * 1.13 ** s.meal * bonus(s);
export const friendCost = (s, i) => Math.ceil(price[i] * LB ** (s.lv[i] - 1));
export function feed(s, i) { const c = friendCost(s, i); if (!s.lv[i] || s.coins < c) return false; s.coins -= c; s.lv[i]++; return true; }
export const GROW = [10, 25, 50, 100]; export const grown = (l) => GROW.filter((x) => l >= x).length;
// Friends met by now but not yet in the family join at level 1.
export const meet = (s) => FRIENDS.map((_, i) => i).filter((i) => !s.lv[i] && s.n >= FRIENDS[i].from && (s.lv[i] = 1));
export const tapPower = (s) => power(s) * 0.1 * 1.1 ** s.hand;
export const reward = (s, n = s.n) => pay(n) * 1.1 ** s.purse;
export const UPS = { meal: { name: "도시락", what: "파는 힘 13%", cost: (k) => 60 * 1.9 ** k }, purse: { name: "자루", what: "버는 돈 10%", cost: (k) => 90 * 1.9 ** k }, hand: { name: "손힘", what: "두드리기 10%", cost: (k) => 40 * 1.55 ** k } };
export const upCost = (s, k) => Math.ceil(UPS[k].cost(s[k]));
export function upgrade(s, k) { const c = upCost(s, k); if (s.coins < c) return false; s.coins -= c; s[k]++; return true; }
// Apply damage. Returns the stages broken through.
export function hit(s, dmg) { const out = []; s.hurt += dmg; while (s.n < LAST && s.hurt >= hp(s.n)) { s.hurt -= hp(s.n); s.coins += reward(s); out.push(s.n); s.n++; s.deepest = Math.max(s.deepest, s.n); } if (s.n >= LAST) s.hurt = 0; return out; }
export const advance = (s, dt) => { s.clock += dt; return hit(s, power(s) * dt); };
export const starsFor = (n) => (n < REBIRTH_AT ? 0 : Math.floor(((n - 35) / 10) ** 1.7));
export function rebirth(s) { const g = starsFor(s.n); if (!g) return 0; const won = s.n >= LAST ? 1 : 0, keep = { stars: s.stars + g, deepest: s.deepest, wins: s.wins + won, finds: s.finds, clock: s.clock }; Object.assign(s, fresh(), keep); return g; }
export function dig(s, r = Math.random) { const can = FINDS.map((f, i) => i).filter((i) => FINDS[i][3] <= s.n), fresh = can.filter((i) => !s.finds[i]); const pool = fresh.length && r() < 0.7 ? fresh : can; return pool[Math.floor(r() * pool.length)]; }
export function take(s, i) { const first = !s.finds[i]; s.finds[i] = (s.finds[i] || 0) + 1; const coins = reward(s) * 4; s.coins += coins; return { first, coins }; }
export function load(text, now) {
  const s = fresh(); let away = 0, got = 0, stages = 0; try { const o = JSON.parse(text); if (o && o.v === 1) { for (const k of Object.keys(s)) if (typeof o[k] === typeof s[k] && (typeof o[k] !== "number" || (Number.isFinite(o[k]) && o[k] >= 0))) s[k] = o[k]; if (!Array.isArray(s.lv) || s.lv.length !== FRIENDS.length || !s.lv.every((x) => Number.isInteger(x) && x >= 0 && x < 5000) || !s.lv[0]) s.lv = fresh().lv; s.n = Math.min(LAST, Math.floor(s.n));
    if (s.last) { away = Math.min(OFFLINE, Math.max(0, (now - s.last) / 1000)); const c = s.coins, n = s.n; meet(s); hit(s, power(s) * away * 0.5); got = s.coins - c; stages = s.n - n; } } } catch {}
  return { s, away, got, stages };
}
export function num(v) { if (v < 10000) return Math.floor(v).toLocaleString("ko-KR"); const u = ["", "만", "억", "조", "경", "해", "자", "양", "구"], k = Math.min(u.length - 1, Math.floor(Math.log10(v) / 4 + 1e-9)), x = v / 10 ** (k * 4); return (x < 100 ? Math.floor(x * 10) / 10 : Math.floor(x)).toLocaleString("ko-KR") + u[k]; }
export const depthText = (m) => (m < 10 ? `${m.toFixed(1)}m` : m < 1000 ? `${Math.floor(m)}m` : m < 100000 ? `${(Math.floor(m / 100) / 10).toFixed(1)}km` : `${Math.floor(m / 1000).toLocaleString("ko-KR")}km`);
