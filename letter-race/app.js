import { cleanWord } from "./body.js";
import { Runner, DT, GOAL, LIMIT, grow } from "./sim.js";
import { plan, encode, decode, MAX, MAX_LEVEL, MIN_LEVEL } from "./race.js";
import { Field, COLORS, standing } from "./draw.js";
import { Sound } from "./sound.js";

const $ = (id) => document.getElementById(id), cv = $("cv"), field = new Field(cv), sound = new Sound(), inArtifact = !!window.claude?.use;
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const linked = decode(location.hash.slice(1)), saved = decode(store.get("letterRace.now") || "");
let state = linked || saved || { entries: ["김밥", "라면", "떡볶이", "순대"].map((word) => ({ word, level: 10 })), seed: 1, aim: "first", even: false };
let fixedSeed = linked ? linked.seed : null, scene = { kind: "lineup" }, last = null, busy = false, recorder = null;
const josa = (w, a, b) => ((w.codePointAt(w.length - 1) - 0xac00) % 28 ? a : b), pickOne = (a) => a[Math.floor(Math.random() * a.length)];

// ---- work off the main thread, with a plain fallback ----
let worker = null, jobs = new Map(), jobId = 0;
try { worker = new Worker("worker.js", { type: "module" }); worker.onmessage = ({ data }) => { const j = jobs.get(data.id); if (!j) return; if (data.progress != null) return j.progress(data.progress); jobs.delete(data.id); data.error ? j.no(new Error(data.error)) : j.ok(data.done); }; worker.onerror = () => { worker = null; for (const j of jobs.values()) j.local(); jobs.clear(); }; } catch { worker = null; }
function work(op, arg, progress = () => {}) {
  return new Promise((ok, no) => {
    const local = () => setTimeout(() => { try { ok(op === "plan" ? plan(arg, progress) : arg.show.map((l) => ({ level: l, ...grow(arg.word, l) }))); } catch (e) { no(e); } }, 30);
    if (!worker) return local(); const id = ++jobId; jobs.set(id, { ok, no, progress, local }); worker.postMessage({ id, op, arg });
  });
}

// ---- announcer ----
let voiceAt = 0;
function say(t, speak = false) {
  $("say").textContent = t; if (!speak || sound.muted || recorder || !window.speechSynthesis || performance.now() < voiceAt) return;
  try { const v = speechSynthesis.getVoices().find((x) => x.lang?.startsWith("ko")); if (!v) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = "ko-KR"; u.rate = 1.25; u.pitch = 1.1; voiceAt = performance.now() + 1700; speechSynthesis.speak(u); } catch {}
}

// ---- line-up ----
const persist = () => store.set("letterRace.now", encode(state));
function show() {
  field.layout(state.entries.length); persist();
  $("team").replaceChildren(...state.entries.map((e, i) => {
    const li = document.createElement("li"), t = document.createElement("button"), b = document.createElement("b"), s = document.createElement("small"), x = document.createElement("button");
    li.style.setProperty("--c", COLORS[i]); b.textContent = e.word; s.textContent = e.level >= MAX_LEVEL ? `${e.level}세대, 다 컸음` : `${e.level}세대, 훈련`; t.className = "t"; x.className = "x"; t.type = x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", `${e.word} 빼기`); t.disabled = e.level >= MAX_LEVEL; t.onclick = () => train([e]);
    x.onclick = () => { if (busy) return; state.entries = state.entries.filter((o) => o !== e); fixedSeed = null; lineup(); }; t.append(b, s); li.append(t, x); return li;
  }));
  document.querySelector(`[name=aim][value=${state.aim}]`).checked = true; document.querySelector(`[name=even][value="${+state.even}"]`).checked = true; lock();
}
function lock() { for (const b of document.querySelectorAll("#setup button,#setup input")) b.disabled = busy; if (!busy) { $("go").disabled = state.entries.length < 2; $("all").disabled = state.entries.every((e) => e.level >= MAX_LEVEL) || !state.entries.length; [...$("team").children].forEach((li, i) => (li.querySelector(".t").disabled = state.entries[i].level >= MAX_LEVEL)); } }
function lineup(text) { scene = { kind: "lineup", still: state.entries.map((e) => standing(e.word)) }; $("result").hidden = true; $("setup").hidden = false; $("live").hidden = true; sound.crowd(0); show(); if (text) say(text); else if (state.entries.length < 2) say("선수가 둘은 있어야 달립니다."); }
$("add").onsubmit = (e) => {
  e.preventDefault(); if (busy) return; const word = cleanWord($("word").value);
  if (!word) { $("word").focus(); return say("한글 낱말을 적어 주세요. 자음과 모음이 다 있어야 몸이 됩니다."); }
  if (state.entries.some((o) => o.word === word)) return say(`${word}${josa(word, "은", "는")} 이미 나왔습니다.`);
  if (state.entries.length >= MAX) return say(`레인이 ${MAX}개뿐입니다. 한 선수를 빼고 등록해 주세요.`);
  $("word").value = ""; state.entries.push({ word, level: MIN_LEVEL }); fixedSeed = null; lineup(`${word} 선수 등록. 갓 태어나 걸음이 서툽니다. 이름표를 누르면 훈련합니다.`); $("team").lastChild.scrollIntoView({ block: "nearest", inline: "end" });
};
for (const r of document.querySelectorAll("[name=aim],[name=even]")) r.onchange = () => { state.aim = document.querySelector("[name=aim]:checked").value; state.even = document.querySelector("[name=even]:checked").value === "1"; fixedSeed = null; persist(); say(state.even ? "누가 뽑힐지 똑같은 확률로 먼저 정하고, 그렇게 끝나는 경주를 보여 줍니다." : "훈련한 만큼, 그날 컨디션만큼 달립니다. 확률이 같지 않습니다."); };

// ---- training: shows what evolution changed by racing the generations against each other ----
async function train(list) {
  if (busy) return; busy = true; lock(); fixedSeed = null; sound.on();
  try {
    let shown = null;
    for (const [k, e] of list.entries()) {
      if (e.level >= MAX_LEVEL) continue; const from = e.level, to = Math.min(MAX_LEVEL, from + 10), marks = [...new Set([0, Math.round(to / 3), from, to])].sort((a, b) => a - b);
      shown = { e, from, to, gens: await work("grow", { word: e.word, from, to, show: marks }, (p) => say(`${e.word} 훈련 중 ${Math.round(from + (to - from) * p)}세대${list.length > 1 ? ` (${k + 1}/${list.length})` : ""}`)) }; e.level = to;
    }
    if (shown && list.length === 1) { scene = { kind: "train", t: 0, acc: 0, runners: shown.gens.map((g) => Object.assign(new Runner(shown.e.word, g.g), { level: g.level })), color: COLORS[state.entries.indexOf(shown.e)] }; field.layout(shown.gens.length); field.cam = -2; persist(); show(); field.layout(shown.gens.length); say(`${shown.e.word}의 어제와 오늘. 맨 아래가 방금 자란 ${shown.to}세대입니다.`, true); }
    else lineup("모두 열 세대씩 자랐습니다.");
  } catch (err) { lineup("훈련하지 못했습니다. 다시 눌러 주세요."); console.error(err); }
  busy = false; lock();
}
$("all").onclick = () => train(state.entries.filter((e) => e.level < MAX_LEVEL));

// ---- the race ----
async function go(replay = null) {
  if (busy || state.entries.length < 2) return; busy = true; lock(); sound.on(); $("result").hidden = true;
  try {
    if (!replay) { state.seed = fixedSeed ?? crypto.getRandomValues(new Uint32Array(1))[0]; fixedSeed = null; const s = { ...state, entries: state.entries.map((e) => ({ ...e })) }; replay = { s, p: await work("plan", s, (p) => say(`몸 푸는 중 ${Math.round(p * 100)}%`)) }; persist(); }
    last = replay; field.layout(replay.p.lanes.length); field.cam = -2; field.confetti = [];
    scene = { kind: "race", t: -3.2, acc: 0, runners: replay.p.lanes.map((l) => new Runner(l.word, l.genes, l.opt)), lanes: replay.p.lanes, aim: replay.s.aim, open: 0, done: 0, said: 0, lead: -1, back: new Set() };
    $("setup").hidden = true; $("live").hidden = false; $("skip").style.visibility = recorder ? "hidden" : ""; const late = replay.p.lanes.filter((l) => l.opt.delay > 1.2); say(late.length ? `${late.map((l) => l.word).join(", ")} 선수, 늦잠을 잤다고 합니다.` : "선수들, 제자리에.", true);
  } catch (err) { lineup("경주를 준비하지 못했습니다. 다시 눌러 주세요."); console.error(err); }
  busy = false;
}
$("go").onclick = () => go();
$("skip").onclick = () => { const s = scene; if (s.kind !== "race" || s.over) return; if (s.t < 0) s.t = 0; s.fast = true; };
const placeOf = (s, i) => s.lanes[i].place;
function commentary(s) {
  const R = s.runners, order = R.map((_, i) => i).sort((a, b) => (R[a].finish ?? 99) - (R[b].finish ?? 99) || R[b].pos - R[a].pos), name = (i) => s.lanes[i].word, one = order[0];
  const back = R.findIndex((r, i) => r.pos < -0.8 && !s.back.has(i)); if (back >= 0) { s.back.add(back); s.said = s.t; return say(`${name(back)} 선수, 거꾸로 갑니다. 결승선은 반대쪽입니다.`, true); }
  if (s.t - s.said < 2.6) return; s.said = s.t; const w = name(one), n = name(order[1]), z = name(order.at(-1)), gap = R[one].pos - R[order[1]].pos;
  if (one !== s.lead && s.lead >= 0) say(`${w}, ${josa(name(s.lead), name(s.lead) + "을", name(s.lead) + "를")} 제쳤습니다.`, true);
  else if (R[one].pos > GOAL * 0.75) say(`${w} 결승선이 코앞입니다.`, true);
  else say(pickOne(gap < 0.7 ? [`${w}${josa(w, "과", "와")} ${n}, 획 하나 차이입니다.`, `${n}${josa(n, "이", "가")} 바짝 붙었습니다.`] : [`${w}${josa(w, "이", "가")} 앞서 갑니다.`, `${z}${josa(z, "은", "는")} 아직 몸이 덜 풀렸습니다.`, `${w}, 받침 없이도 잘 뜁니다.`.replace("받침 없이도", [...w].some((c) => (c.codePointAt(0) - 0xac00) % 28) ? "받침까지 달고" : "받침 없이도")]), true);
  s.lead = one;
}
function tick(s) {
  s.t += DT; s.runners.forEach((r, i) => { if (s.kind === "race" && r.finish != null && s.t - r.finish > 1.6) return; if (r.t < LIMIT) { r.step(); if (r.hit > 0.02) { const k = r.body.n - 1; field.puff(r.x[k], i, r.hit); if (!s.fast) sound.step(r.hit, i); } } });
}
function finishRace(s) {
  s.over = true; const P = last.p, w = P.lanes[P.order[0]].word, z = P.lanes[P.order.at(-1)].word, hero = s.aim === "first" ? w : z; s.hero = hero;
  field.party(); sound.fanfare(); sound.crowd(0.14); setTimeout(() => sound.crowd(0.02), 3500); $("skip").style.visibility = "hidden";
  say(s.aim === "first" ? `1등은 ${w}!` : `꼴찌는 ${z}!`, true);
  $("winner").textContent = s.aim === "first" ? `1등 ${w}` : `꼴찌 ${z}`;
  $("ranks").replaceChildren(...P.order.map((i, k) => { const l = P.lanes[i], li = document.createElement("li"), a = document.createElement("i"), b = document.createElement("b"), c = document.createElement("span"); a.textContent = `${k + 1}위`; b.textContent = l.word; c.textContent = l.score <= LIMIT ? `${l.score.toFixed(2)}초` : `${Math.max(0, GOAL + LIMIT + 1 - l.score).toFixed(1)}자에서 멈춤`; li.append(a, b, c); return li; }));
  setTimeout(() => { if (scene === s) { if (recorder) recorder.stop(); $("result").hidden = false; $("share").textContent = "링크 복사"; } }, 2600);
}
$("again").onclick = () => go(); $("back").onclick = () => lineup("선수를 바꾸거나 훈련시켜 주세요.");

// ---- frame ----
let prev = 0;
function frame(ms) {
  const dt = Math.min(0.05, (ms - prev) / 1000 || 0), t = ms / 1000; prev = ms; field.begin(); const s = scene;
  if (!field.W) return requestAnimationFrame(frame);
  if (s.kind === "lineup") {
    const n = Math.max(2, state.entries.length); field.cam += (-Math.min(4.6, field.W / field.U * 0.72) - field.cam) * Math.min(1, dt * 5); field.backdrop(t, n, 0.25); field.goal(t, 0);
    s.still?.forEach((r, i) => { const hop = Math.max(0, Math.sin(t * 3.2 + i * 1.3)) * 0.07, b = r.body; field.body({ ...r, y: b.y.map((v) => v * (1 + hop * 0.8) + hop * 0.6) }, i, COLORS[i], t, "glad"); field.tag(i, state.entries[i].word, COLORS[i]); });
  } else {
    if (s.kind === "race" && s.t < 0) { const c = Math.ceil(-s.t); s.t += dt; const d = Math.ceil(-s.t); if (d !== c) { if (s.t >= 0) { s.t = 0; sound.gun(); sound.crowd(0.05); say("출발했습니다!", true); } else sound.beep(false); } }
    else if (!s.over || s.kind === "train") { s.acc += s.fast ? 0 : dt; let n = s.fast ? 260 : Math.floor(s.acc / DT); s.acc -= s.fast ? 0 : n * DT; while (n-- > 0 && !s.over) { tick(s); if (s.kind === "race") { const left = s.runners.filter((r) => r.finish == null).length, all = s.runners.length; s.done = all - left; if (s.t >= LIMIT || (s.aim === "first" ? left < all : left <= 1)) { finishRace(s); } } else if (s.t > 14 || s.runners.every((r) => r.finish != null)) { s.over = true; setTimeout(() => { if (scene === s) lineup("이름표를 누르면 더 훈련합니다."); }, 1500); break; } } if (s.kind === "race" && !s.over && !s.fast) commentary(s); }
    else if (s.over) { s.acc += dt; while (s.acc > DT) { s.acc -= DT; s.t += DT; s.runners.forEach((r) => { if (r.t < LIMIT && (r.finish == null || r.t - r.finish < 1.4)) r.step(); }); } s.open = Math.min(1, (s.open || 0) + dt * 2.2); }
    const R = s.runners, view = field.W / field.U, live = R.map((r) => r.pos), front = Math.max(...live), rear = Math.min(...live.map((v) => Math.max(v, front - view * 0.55))), hero = s.over && s.hero ? R[s.lanes.findIndex((l) => l.word === s.hero)].pos : null;
    const want = Math.max(-view * 0.5, Math.min(GOAL + 2.6 - view * 0.9, s.over && s.kind === "race" ? GOAL + 2.4 - view * 0.88 : s.aim === "last" && s.done ? rear - view * 0.35 : (front + rear) / 2 - view * 0.52)); field.cam += (want - field.cam) * Math.min(1, dt * 3);
    field.backdrop(t, R.length, s.over ? 1 : s.t < 0 ? 0.2 : 0.55); field.goal(t, s.kind === "race" ? s.open : 0, s.hero ? `${s.aim === "first" ? "1등" : "꼴찌"} ${s.hero}`.replace(" ", "") : "");
    R.forEach((r, i) => { const c = s.kind === "train" ? s.color : COLORS[i], mood = s.over && s.kind === "race" ? (placeOf(s, i) === 1 ? "glad" : placeOf(s, i) === R.length ? "sad" : null) : null; field.body(r, i, c, t, mood); field.tag(i, s.kind === "train" ? `${s.runners[i].level}세대` : s.lanes[i].word, c, s.kind === "race" && s.over && s.done ? `${placeOf(s, i)}위` : `${Math.max(-99, r.pos).toFixed(1)}자`); });
    field.bits(dt); if (s.kind === "race" && s.t < 0) field.big(String(Math.max(1, Math.ceil(-s.t))), 1 - (Math.ceil(-s.t) + s.t)); else if (s.kind === "race" && s.t < 0.7) field.big("출발!", s.t);
  }
  requestAnimationFrame(frame);
}

// ---- sharing ----
const link = () => (inArtifact || !location.protocol.startsWith("http") ? "" : location.href.split("#")[0] + "#") + encode(last.s);
$("share").onclick = async () => { try { await navigator.clipboard.writeText(link()); $("share").textContent = "복사했습니다"; } catch { say(link()); } };
const types = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.4D0028,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm", "video/mp4"];
$("video").onclick = async () => {
  const type = types.find((x) => window.MediaRecorder?.isTypeSupported(x)); if (!type || !cv.captureStream) return say("이 브라우저는 영상 녹화를 지원하지 않습니다.");
  sound.on(); window.speechSynthesis?.cancel(); const tracks = [...cv.captureStream(30).getTracks()]; let dest = null; if (sound.c) { dest = sound.c.createMediaStreamDestination(); sound.end.connect(dest); tracks.push(...dest.stream.getTracks()); }
  const rec = new MediaRecorder(new MediaStream(tracks), { mimeType: type, videoBitsPerSecond: 8e6 }), chunks = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = async () => { recorder = null; if (dest) sound.end.disconnect(dest); if (rec.dropped) return; const ext = type.includes("mp4") ? "mp4" : "webm", blob = new Blob(chunks, { type: type.split(";")[0] }), filename = `글자운동회-${last.p.lanes[last.p.order[0]].word}.${ext}`;
    try { if (inArtifact) { const d = await window.claude.use("downloads"); if (!d) throw 0; await d.save({ filename, data: blob }); } else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } say("영상을 저장했습니다."); } catch { say("영상을 저장하지 못했습니다."); } };
  recorder = rec; rec.start(500); say("같은 경주를 다시 달리며 녹화합니다."); go(last);
};
document.addEventListener("visibilitychange", () => { if (document.hidden) { window.speechSynthesis?.cancel(); sound.c?.suspend(); if (recorder) { recorder.dropped = true; recorder.stop(); lineup("화면을 벗어나 녹화를 멈췄습니다."); } } else sound.c?.resume(); });
$("sound").onclick = () => { sound.mute(!sound.muted); if (sound.muted) window.speechSynthesis?.cancel(); $("sound").textContent = sound.muted ? "소리 꺼짐" : "소리 켜짐"; $("sound").setAttribute("aria-pressed", !sound.muted); };
addEventListener("hashchange", () => { const s = decode(location.hash.slice(1)); if (s && !busy) { state = s; fixedSeed = s.seed; lineup("친구가 보낸 경주입니다. 출발을 누르면 똑같이 달립니다."); } });

new ResizeObserver(() => { const b = $("field").getBoundingClientRect(); if (b.width < 40 || b.height < 40 || recorder) return; field.resize(b.width, b.height, devicePixelRatio || 1); field.layout(scene.runners?.length || state.entries.length); }).observe($("field"));
lineup(linked ? "친구가 보낸 경주입니다. 출발을 누르면 똑같이 달립니다." : undefined); requestAnimationFrame(frame);
if ("serviceWorker" in navigator && !inArtifact && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
