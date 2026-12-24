import { KINDS, TEMPERS, TALKS, STAGES, UPGRADES, YARD_LINES } from "./data.js";
import * as L from "./logic.js";
import { drawBody, room, yard, cushion, flame, tall, BODIES } from "./art.js";
import { Sound } from "./sound.js";

const $ = (id) => document.getElementById(id), cv = $("cv"), g = cv.getContext("2d"), sound = new Sound(), KEY = "dokkaebi.v1", T = Object.keys(TEMPERS);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
let { s, away, sparks: got, years } = L.load(read(), Date.now()), wiped = false;
const save = () => { if (wiped) return; s.last = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const batchim = (w) => (w.codePointAt(w.length - 1) - 0xac00) % 28 > 0, josa = (w, a, b) => w + (batchim(w) ? a : b), num = (n) => Math.floor(n).toLocaleString("ko-KR");
let W = 0, H = 0, dpr = 1, view = "room", hatching = null, born = null, bout = null, asking = null, sayT, bubT, lastStage = s.obj ? L.stage(s.obj.age) : 0;
let bounce = 0, gaze = 0, gladUntil = 0, floats = [], spots = [], spotKind = null, seat = null, walkers = [];
const say = (t, ms = 5000) => { clearTimeout(sayT); $("say").textContent = t; if (ms) sayT = setTimeout(() => ($("say").textContent = hint()), ms); };
const hint = () => { const o = s.obj; if (view === "yard") return L.kin(s) ? "도깨비를 누르면 말을 겁니다." : "아직 아무도 없습니다."; if (!o) return ""; if (o.dust > 17) return "먼지가 앉았습니다. 물건을 문질러 닦아 주세요."; if (o.food < 25) return s.sparks < L.foodCost(s) ? "배가 고픕니다. 톡톡 두드려 불씨를 모으세요." : "배가 고픕니다. 메밀묵을 주세요."; if (L.stage(o.age) < 1) return "문지르고 두드리다 보면 눈을 뜹니다."; return "톡톡 두드리면 불씨가 나옵니다."; };
const fly = (x, y, text, c = "#ffd36a") => { floats.push({ x: x + (Math.random() - 0.5) * 30, y, text, c, t: 0 }); if (floats.length > 40) floats.shift(); };

// ---- dust: spots sampled from the object's own silhouette, so every one can be reached ----
const probe = document.createElement("canvas"); probe.width = 280; probe.height = 280;
function silhouette(kind) {
  const p = probe.getContext("2d", { willReadFrequently: true }); p.setTransform(1, 0, 0, 1, 0, 0); p.clearRect(0, 0, 280, 280); p.translate(140, 262); drawBody(p, kind, { eyes: 0 }); const d = p.getImageData(0, 0, 280, 280).data, list = [];
  for (let n = 0; n < 4000 && list.length < 160; n++) { const x = Math.floor(Math.random() * 280), y = Math.floor(Math.random() * 280); if (d[(y * 280 + x) * 4 + 3] > 200) list.push([x - 140, y - 262]); } return list;
}
let reach = [];
function syncDust() { const o = s.obj; if (!o) { spots = []; spotKind = null; return; } if (spotKind !== o.kind) { spotKind = o.kind; reach = silhouette(o.kind); spots = []; } const want = Math.floor(o.dust); while (spots.length < want) { const [x, y] = reach[Math.floor(Math.random() * reach.length)]; spots.push({ x, y, r: 12 + Math.random() * 12, a: 0 }); } spots.length = Math.min(spots.length, want); }

// ---- panel ----
const bars = Object.fromEntries(T.map((k) => { const li = el("li", null), n = el("span", TEMPERS[k].name), i = el("i"); i.style.setProperty("--c", TEMPERS[k].color); li.append(n, i); $("tempers").append(li); return [k, { li, i }]; }));
const act = (id, ok, text, v = 0) => { const b = $(id); b.disabled = !ok; b.children[1].textContent = text; b.style.setProperty("--v", v + "%"); };
function panel() {
  const o = s.obj; $("sparks").textContent = num(s.sparks); $("income").textContent = L.income(s) ? `도깨비들이 1분에 ${num(L.income(s) * 60)}` : ""; $("where").textContent = view === "room" ? `마당${L.kin(s) ? " " + L.kin(s) : ""}` : "방"; $("life").hidden = !o || view === "yard"; $("acts").hidden = !o || view === "yard"; if (!o) return;
  $("who").textContent = `${KINDS[o.kind].name}, ${Math.floor(o.age)}년 묵은 ${STAGES[L.stage(o.age)][1]}`; $("age").firstChild.style.width = o.age + "%"; $("age").setAttribute("aria-valuenow", Math.floor(o.age));
  const max = Math.max(12, ...T.map((k) => o.t[k])), top = L.temper(o); for (const k of T) { bars[k].i.style.setProperty("--v", (o.t[k] / max) * 100 + "%"); bars[k].li.className = k === top && o.t[k] > 0 ? "top" : ""; }
  const free = !hatching && !bout && !asking, c = L.foodCost(s), awake = L.stage(o.age) >= 1; act("feed", free && o.food <= 70 && s.sparks >= c, o.food > 70 ? "배부름" : `불씨 ${c}`, o.food); act("talk", free && awake && o.talk <= 0, !awake ? "아직 눈을 못 떴음" : o.talk > 0 ? `${Math.ceil(o.talk)}초 뒤` : "말 걸어 보기", 100 - (o.talk / L.TALK_CD) * 100); act("sumo", free && awake && o.sumo <= 0, !awake ? "아직 눈을 못 떴음" : o.sumo > 0 ? `${Math.ceil(o.sumo)}초 뒤` : "옆집 장독과", 100 - (o.sumo / L.SUMO_CD) * 100);
}
function speak(text, ms = 3200) { clearTimeout(bubT); $("line").textContent = text; $("picks").replaceChildren(); $("bubble").hidden = false; if (s.obj) sound.voice(s.obj.kind, text); bubT = setTimeout(() => { if (!asking) $("bubble").hidden = true; }, ms); }

$("feed").onclick = () => { sound.on(); if (!L.feed(s)) return; gladUntil = performance.now() + 1600; sound.good(); fly(W / 2, H * 0.4, "정", "#ffb45e"); say("메밀묵 한 모를 뚝딱 비웠습니다."); after(); };
$("talk").onclick = () => {
  sound.on(); const i = L.nextTalk(s); if (i == null) return; clearTimeout(bubT); asking = i; const [, q, ...as] = TALKS[i]; $("line").textContent = q; sound.voice(s.obj.kind, q); $("bubble").hidden = false;
  $("picks").replaceChildren(...as.map((a, k) => { const b = el("button", a[0]); b.type = "button"; b.onclick = () => { asking = null; const r = L.answer(s, i, k); if (!r) { $("bubble").hidden = true; return; } gladUntil = performance.now() + 1500; fly(W / 2, H * 0.45, TEMPERS[r[1]].name, TEMPERS[r[1]].color); speak(r[2]); $("talk").focus({ preventScroll: true }); after(); }; return b; })); panel();
};
// ---- ssireum: stop the marker in the red, best of three ----
$("sumo").onclick = () => { sound.on(); if (!s.obj || s.obj.sumo > 0) return; $("bubble").hidden = true; bout = { round: 0, wins: 0, t: 0, wait: 0 }; nextRound(); $("ring").hidden = false; $("push").focus({ preventScroll: true }); panel(); };
function nextRound() { bout.round++; bout.width = 0.3 - bout.round * 0.045; bout.from = 0.12 + Math.random() * (0.76 - bout.width); bout.speed = 0.62 + bout.round * 0.2; bout.t = Math.random(); bout.wait = 0; $("zone").style.cssText = `left:${bout.from * 100}%;width:${bout.width * 100}%`; $("ringT").textContent = `${bout.round}판째. 빨간 데서 미세요.`; }
$("push").onclick = () => { if (!bout || bout.wait) return; const x = bout.x, hit = x >= bout.from && x <= bout.from + bout.width; if (hit) { bout.wins++; sound.thump(); bounce = 1.2; } else sound.bad(); $("ringT").textContent = hit ? "넘겼다!" : "버텼지만 밀렸다."; bout.wait = 0.8; };
function endBout() { const w = bout.wins; bout = null; $("ring").hidden = true; const won = L.sumo(s, w); fly(W / 2, H * 0.42, "힘", TEMPERS.him.color); if (won) { gladUntil = performance.now() + 2200; sound.good(); } speak(won ? "봤어? 장독이 데굴데굴 굴러갔어." : "오늘은 장독이 유난히 무겁네."); say(won ? `${w}판 이겼습니다.` : `${w}판 이겼습니다. 져도 힘은 붙습니다.`); after(); }

function after() { const o = s.obj; if (o) { const st = L.stage(o.age); if (st > lastStage && st < 4) { lastStage = st; sound.good(); speak(["", "……어? 보인다.", "팔이다! 다리다! 이거 다 내 거야?", "몸에서 푸른 불이 나. 거의 다 됐나 봐."][st], 4200); gladUntil = performance.now() + 2500; } if (o.age >= 100 && !hatching && !bout && !asking) begin(); } panel(); save(); }
function begin() { view = "room"; hatching = { t: 0, kind: s.obj.kind, temper: L.temper(s.obj) }; $("bubble").hidden = true; document.querySelectorAll("dialog[open]").forEach((d) => d.close()); sound.rise(); say("백 년이 찼습니다.", 0); }
function reveal() {
  const r = L.hatch(s); hatching = null; if (!r) return; born = r; const k = KINDS[r.kind]; $("bornK").textContent = r.first ? "새 도깨비" : "또 만난 도깨비"; $("bornN").textContent = `${TEMPERS[r.temper].title} ${k.name}`; $("bornD").textContent = `${k.endings[r.temper]} 불씨 ${r.gift}개를 두고 갑니다.`; $("born").hidden = false; $("bornOk").focus({ preventScroll: true }); lastStage = 0; say("", 0); panel(); save();
}
$("bornOk").onclick = () => { $("born").hidden = true; born = null; crowd(); go("yard"); say(L.kin(s) === 1 ? "마당의 도깨비들이 불씨를 모아 줍니다. 방으로 돌아가 새 물건을 데려오세요." : "식구가 늘었습니다.", 8000); };
function go(v) { view = v; $("bubble").hidden = true; if (v === "yard") crowd(); choose(); panel(); if (!$("say").textContent) say(hint(), 0); }
$("where").onclick = () => { if (hatching || born || bout || asking != null) return; go(view === "room" ? "yard" : "room"); say(hint(), 0); };

// ---- choosing an object ----
function thumb(kind, look, size, dark) { const c = document.createElement("canvas"), q = 2; c.width = c.height = size * q; const p = c.getContext("2d"), h = tall(kind, look.limbs) + (look.temper ? 34 : 0), k = Math.min((size * 0.88) / h, (size * 0.94) / (BODIES[kind].w + (look.limbs ? 70 : 0))); p.scale(q, q); p.translate(size / 2, size * 0.5 + (h * k) / 2 - 2); p.scale(k, k); drawBody(p, kind, look); if (dark) { p.setTransform(1, 0, 0, 1, 0, 0); p.globalCompositeOperation = "source-atop"; p.fillStyle = "#b39c7c"; p.fillRect(0, 0, c.width, c.height); } return c; }
function choose() {
  const open = !s.obj && view === "room" && !born && !hatching; $("pick").hidden = !open; if (!open) return; const c = L.adoptCost(s); $("pickT").textContent = c ? `데려오는 데 불씨 ${c}개` : "어떤 물건을 데려올까요?";
  $("kinds").replaceChildren(...Object.entries(KINDS).map(([k, v]) => { const li = el("li"), b = el("button"), have = T.filter((t) => s.done[`${k}-${t}`]).length; b.type = "button"; b.disabled = s.sparks < c; b.append(thumb(k, { eyes: 0 }, 100), el("b", v.name), el("small", have ? `도깨비 ${have}/4` : v.found)); b.onclick = () => { sound.on(); if (!L.adopt(s, k)) return; lastStage = 0; sound.tap(k); choose(); say(`${josa(v.name, "을", "를")} 데려왔습니다. 손으로 문질러 먼지를 닦아 주세요.`, 9000); after(); }; li.append(b); return li; }));
}
let shownCost = null;

// ---- touch: rub to clean, tap to knock ----
let hand = null; const at = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
const local = (x, y) => (seat ? [(x - seat.x) / seat.k, (y - seat.y) / seat.k + (seat.limbs ? 30 : 0)] : null);
function rub(x, y) { const p = local(x, y); if (!p || !s.obj || hatching) return; let n = 0; spots = spots.filter((q) => { if (n < 4 && Math.hypot(q.x - p[0], q.y - p[1]) < q.r + 20 && L.wipe(s)) { n++; return false; } return true; }); if (n) { sound.wipe(); bounce = Math.max(bounce, 0.25); if (Math.random() < 0.3) floats.push({ x, y, text: "반짝", c: "#ffffff", t: 0 }); if (s.obj.dust < 1) { fly(W / 2, H * 0.42, "멋", "#d9b6f2"); say("반들반들해졌습니다."); } after(); } }
cv.addEventListener("pointerdown", (e) => {
  sound.on(); const [x, y] = at(e); if (view === "yard") { const w = walkers.slice().reverse().find((q) => q.box && x > q.box[0] && x < q.box[2] && y > q.box[1] && y < q.box[3]); if (w) { const [k, t] = w.id.split("-"); w.glad = performance.now() + 1500; w.say = YARD_LINES[t][Math.floor(Math.random() * 3)]; w.sayT = performance.now() + 2600; sound.voice(k, w.say); } return; }
  if (hatching || born || !s.obj) return; hand = { id: e.pointerId, x, y, moved: 0 }; try { cv.setPointerCapture(e.pointerId); } catch {}
});
cv.addEventListener("pointermove", (e) => { const [x, y] = at(e); if (seat) gaze = Math.max(-1, Math.min(1, (x - seat.x) / 160)); if (!hand || hand.id !== e.pointerId) return; const d = Math.hypot(x - hand.x, y - hand.y), n = Math.ceil(d / 14); hand.moved += d; if (hand.moved > 8) for (let i = 1; i <= n; i++) rub(hand.x + ((x - hand.x) * i) / n, hand.y + ((y - hand.y) * i) / n); hand.x = x; hand.y = y; });
cv.addEventListener("pointerup", (e) => { if (!hand || hand.id !== e.pointerId) return; const { moved, x, y } = hand; hand = null; if (moved > 8 || !seat || !s.obj || hatching) return; const p = local(x, y), b = BODIES[s.obj.kind]; if (Math.abs(p[0]) > b.w / 2 + 40 || p[1] > 40 || p[1] < -b.h - 40) return; knock(x, y); });
cv.addEventListener("pointercancel", () => (hand = null));
function knock(x, y) { const n = L.tap(s); bounce = 1; sound.tap(s.obj.kind); fly(x, y - 10, "+" + n); $("sparks").textContent = num(s.sparks); }
addEventListener("keydown", (e) => { if (e.key !== " " || e.target.matches("button,input,dialog") || !s.obj || view !== "room" || hatching || bout) return; e.preventDefault(); sound.on(); if (!e.repeat) knock(W / 2, H * 0.5); });

// ---- the yard ----
function crowd() { const ids = Object.keys(s.done); walkers = ids.map((id, i) => walkers.find((w) => w.id === id) || { id, x: ((i * 0.382 + 0.2) % 0.84) + 0.08, z: ((i * 0.618) % 1) * 0.9 + 0.05, dir: i % 2 ? 1 : -1, rest: Math.random() * 3, ph: i }); walkers.sort((a, b) => a.z - b.z); }
function drawYard(t, dt, ms) {
  const { land, u } = yard(g, W, H, t); if (!walkers.length) { g.fillStyle = "#fff6e6"; g.font = '24px "Jua",sans-serif'; g.textAlign = "center"; g.fillText("물건이 백 년을 묵으면 여기서 삽니다.", W / 2, land + (H - land) * 0.5, W - 24); return; }
  for (const w of walkers) {
    const [kind, tm] = w.id.split("-"); w.rest -= dt; const going = w.rest < 0 && !(w.sayT > ms) && !calm.matches; if (w.rest < -4 - w.ph % 3) { w.rest = 1.5 + Math.random() * 3; if (Math.random() < 0.5) w.dir *= -1; } if (going) { w.x += (w.dir * dt * 26 * u) / W; if (w.x < 0.07) w.dir = 1; if (w.x > 0.93) w.dir = -1; }
    const k = u * (0.36 + 0.2 * w.z) * (walkers.length > 14 ? 0.82 : 1), x = w.x * W, y = land + 40 * u + (H - land - 58 * u) * w.z, h = (tall(kind, true) + 40) * k; w.box = [x - 60 * k - 12, y - h, x + 60 * k + 12, y + 8];
    g.fillStyle = "rgba(20,12,40,.3)"; g.beginPath(); g.ellipse(x, y, 62 * k, 11 * k, 0, 0, 7); g.fill(); flame(g, x - w.dir * 80 * k, y - h * 0.7 + Math.sin(t * 2 + w.ph) * 8, 0.62 * u, t + w.ph, TEMPERS[tm].color); g.save(); g.translate(x, y); g.scale(k, k); drawBody(g, kind, { t: t + w.ph, limbs: true, temper: tm, mood: w.glad > ms ? "glad" : "calm", gaze: w.dir * 0.6, walk: going ? t * 8 + 0.01 : 0 }); g.restore();
  }
  for (const w of walkers) if (w.sayT > ms) label(w.say, w.x * W, w.box[1] - 14);
}
function label(text, x, y) { g.font = '18px "Gowun Dodum",sans-serif'; const w = g.measureText(text).width + 26, X = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, x)); g.beginPath(); g.roundRect(X - w / 2, y - 34, w, 34, 14); g.fillStyle = "#fff6e6"; g.fill(); g.strokeStyle = "#3a2018"; g.lineWidth = 3; g.stroke(); g.fillStyle = "#3a2018"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, X, y - 16); }

// ---- the room ----
function drawRoom(t, dt, ms) {
  const d = new Date(), { u, seat: [sx, sy] } = room(g, W, H, t, d.getHours() + d.getMinutes() / 60, s.up), o = s.obj, shown = o || born; bounce = Math.max(0, bounce - dt * 3.2);
  if (hatching || born) { const k = hatching ? Math.min(1, hatching.t / 1.2) : 1; g.fillStyle = `rgba(24,10,40,${0.72 * k})`; g.fillRect(0, 0, W, H); }
  cushion(g, sx, sy + 12 * u, u * 0.95, s.up.cushion); if (!shown) { seat = null; return; }
  const kind = shown.kind, st = o ? L.stage(o.age) : 4, limbs = st >= 2, grown = o ? 0.72 + 0.28 * (o.age / 100) : 1, room4 = (sy - 26) / (tall(kind, limbs) + (born ? 60 : 30)), k = Math.min(u * 1.12, room4) * grown * (kind === "shoe" ? 1.15 : 1);
  seat = { x: sx, y: sy, k, limbs }; const sq = Math.sin(bounce * 9) * bounce * 0.13, breathe = st ? Math.sin(t * 2.4) * 0.012 : 0, hx = hatching ? (Math.random() - 0.5) * 9 * Math.min(1, hatching.t / 3) : 0, fire = Object.keys(TEMPERS).indexOf(born?.temper ?? "x");
  if (born) { const c = TEMPERS[born.temper].color, m = g.createRadialGradient(sx, sy - 120 * k, 10, sx, sy - 120 * k, 330 * u); m.addColorStop(0, c + "cc"); m.addColorStop(1, c + "00"); g.fillStyle = m; g.fillRect(0, 0, W, H); }
  const orbit = (front) => { const n = hatching ? 8 : born ? 6 : st >= 3 ? 3 : 0; for (let i = 0; i < n; i++) { const a = t * (hatching ? 1.5 + hatching.t * 1.6 : 0.9) + (i * Math.PI * 2) / n, z = Math.sin(a); if (z > 0 !== front) continue; const R = (hatching ? 210 - 30 * hatching.t : 135) * u; flame(g, sx + Math.cos(a) * R, sy - 95 * k + z * 34 * u + Math.sin(t * 2 + i) * 9, (hatching ? 1.1 : 0.72) * u, t + i, born ? TEMPERS[born.temper].color : "#5fc4e8"); } }; orbit(false);
  g.save(); g.translate(sx + hx, sy); g.scale(k * (1 + sq), k * (1 - sq + breathe)); if (o && o.food < 15 && !hatching) g.rotate(0.05);
  const mood = born || gladUntil > ms ? "glad" : bout || hatching ? "effort" : o && L.unwell(o) ? "low" : "calm"; drawBody(g, kind, { t: calm.matches ? 0.5 : t, eyes: st >= 1 ? 1 : o ? Math.max(0, (o.age - 3) / 8) : 1, limbs, mood, gaze, temper: born?.temper });
  if (o && !hatching) { g.translate(0, limbs ? -30 : 0); for (const q of spots) { q.a = Math.min(1, q.a + dt * 1.5); const m = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r); m.addColorStop(0, `rgba(112,98,84,${0.72 * q.a})`); m.addColorStop(0.6, `rgba(128,114,98,${0.5 * q.a})`); m.addColorStop(1, "rgba(128,114,98,0)"); g.fillStyle = m; g.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2); } } g.restore(); orbit(true);
  if (hatching) { hatching.t += dt; const f = Math.max(0, (hatching.t - 3) / 0.6); if (f > 0) { g.fillStyle = `rgba(255,252,240,${Math.min(1, f)})`; g.fillRect(0, 0, W, H); } if (hatching.t > 3.7) { reveal(); flash = 1; } }
}
let flash = 0, prev = 0, tickT = 0;
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (ms - prev) / 1000 || 0), t = ms / 1000; prev = ms; if (!W) return;
  if (!hatching && !born) L.advance(s, dt); syncDust(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; view === "yard" ? drawYard(t, dt, ms) : drawRoom(t, dt, ms);
  if (flash > 0) { flash = Math.max(0, flash - dt * 1.4); g.fillStyle = `rgba(255,252,240,${flash})`; g.fillRect(0, 0, W, H); }
  floats = floats.filter((f) => (f.t += dt) < 1.1); g.textAlign = "center"; g.textBaseline = "middle"; g.font = '26px "Jua",sans-serif'; g.lineJoin = "round"; for (const f of floats) { g.globalAlpha = 1 - f.t / 1.1; g.lineWidth = 6; g.strokeStyle = "#3a2018"; g.strokeText(f.text, f.x, f.y - f.t * 60); g.fillStyle = f.c; g.fillText(f.text, f.x, f.y - f.t * 60); } g.globalAlpha = 1;
  if (bout) { if (bout.wait) { bout.wait -= dt; if (bout.wait <= 0) bout.round >= 3 ? endBout() : nextRound(); } else { bout.t += dt * bout.speed; const p = bout.t % 2; bout.x = p < 1 ? p : 2 - p; $("mark").style.left = bout.x * 100 + "%"; } }
  if ((tickT += dt) > 0.25) { tickT = 0; panel(); if (s.obj && L.stage(s.obj.age) > lastStage && !hatching) after(); if (!$("pick").hidden) { const ok = s.sparks >= L.adoptCost(s); if (ok !== shownCost) { shownCost = ok; choose(); } } }
}

// ---- book and shop ----
$("bookBtn").onclick = () => {
  const n = Object.keys(s.done).length; $("bookN").textContent = n === 24 ? "스물넷을 모두 만났습니다." : `스물넷 가운데 ${n}. 많이 한 보살핌이 성격이 됩니다. 씨름은 힘, 메밀묵은 정, 닦기는 멋, 이야기는 대답 나름입니다.`;
  $("cards").replaceChildren(...Object.keys(KINDS).flatMap((k) => T.map((t) => { const c = s.done[`${k}-${t}`], li = el("li", null, c ? "" : "no"); li.append(thumb(k, { limbs: true, temper: t, t: 0.5, mood: "calm" }, 150, !c), el("b", c ? `${TEMPERS[t].title} ${KINDS[k].name}` : "아직 못 만남")); li.append(el("span", c ? KINDS[k].endings[t] + (c > 1 ? ` (${c}번 만남)` : "") : `${KINDS[k].name}, ${TEMPERS[t].name}`)); return li; }))); $("book").showModal();
};
function goods() { $("goods").replaceChildren(...Object.entries(UPGRADES).map(([k, u]) => { const li = el("li"), d = el("div"), b = el("button"), full = s.up[k] >= u.max; d.append(el("b", `${u.name} ${s.up[k]}단계`), el("p", u.what)); b.type = "button"; b.textContent = full ? "다 갖춤" : `불씨 ${num(L.upCost(s, k))}`; b.disabled = full || s.sparks < L.upCost(s, k); b.onclick = () => { if (L.buy(s, k)) { sound.good(); goods(); panel(); save(); } }; li.append(d, b); return li; })); }
$("shopBtn").onclick = () => { armed = false; $("reset").textContent = "처음부터"; goods(); $("shop").showModal(); }; let armed = false;
$("reset").onclick = () => { if (!armed) { armed = true; $("reset").textContent = "정말 모두 지우기"; return; } wiped = true; try { localStorage.removeItem(KEY); } catch {} s = L.fresh(); wiped = false; lastStage = 0; walkers = []; asking = bout = null; $("ring").hidden = $("bubble").hidden = true; $("shop").close(); go("room"); };
for (const b of document.querySelectorAll(".close")) b.onclick = () => b.closest("dialog").close();
$("mute").onclick = () => { sound.mute(!sound.muted); $("mute").setAttribute("aria-pressed", sound.muted); };

// ---- boot ----
new ResizeObserver(() => { const b = $("stage").getBoundingClientRect(); if (b.width < 40 || b.height < 40) return; W = b.width; H = b.height; dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3e6 / (W * H))); cv.width = W * dpr; cv.height = H * dpr; }).observe($("stage"));
setInterval(save, 5000); let hid = 0;
document.addEventListener("visibilitychange", () => { if (document.hidden) { hid = Date.now(); save(); sound.c?.suspend(); } else { sound.c?.resume(); const gone = (Date.now() - hid) / 1000; if (hid && gone > 1 && !hatching && !born) { L.advance(s, gone, true); after(); } } }); addEventListener("pagehide", save);
crowd(); choose(); after(); say(away > 60 && (got > 1 || years > 0.5) ? `다녀오셨군요. ${got > 1 ? `불씨 ${num(got)}개가 모였` : ""}${got > 1 && years >= 1 ? "고 " : got > 1 ? "습니다." : ""}${years >= 1 ? `${Math.floor(years)}년이 더 묵었습니다.` : ""}` : hint(), 7000); requestAnimationFrame(frame);
if ("serviceWorker" in navigator && !window.claude?.use && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
