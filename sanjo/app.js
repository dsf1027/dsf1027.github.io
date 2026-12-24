import * as S from "./score.js";
import { Synth, renderSong, wav, TAIL } from "./synth.js";
import { Painter, yOf, vOf } from "./paint.js";

const $ = (id) => document.getElementById(id), cv = $("cv"), painter = new Painter(cv);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } } };
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let tool = "mid", undo = [], redo = [], events = [], synth = null, playing = null, recording = null, sayTimer;
let song = S.decode(location.hash.slice(1)) || S.decode(store.get("sanjo.now") || "") || S.randomSong(20261224, { name: "산조" });

const HINT = {
  far: "먼 산을 그으면 대금이 능선을 따라 붑니다.", mid: "가파르면 가락이 빨라지고 평평하면 떱니다.", near: "앞산을 그으면 거문고가 낮게 받칩니다.",
  fall: "산을 누르면 폭포가 가야금 줄을 훑습니다.", pavilion: "산을 누르면 정자가 서고 풍경이 울립니다.", geese: "하늘을 누르면 기러기가 날고 소금이 웁니다.", erase: "문지른 능선은 여백이 되고 소리도 쉽니다.",
};
const say = (t, hold = 0) => { clearTimeout(sayTimer); $("say").textContent = t; if (hold) sayTimer = setTimeout(() => ($("say").textContent = HINT[tool]), hold); };

// ---- song state ----
const snap = () => JSON.stringify(song);
function commit(next, changed, reveal = !calm.matches) {
  undo.push(snap()); if (undo.length > 80) undo.shift(); redo = [];
  song = next; refresh(changed, reveal);
}
function refresh(changed, reveal = !calm.matches) {
  events = S.compose(song); painter.setSong(song, changed, reveal); painter.stepSec = S.JANGDAN[song.jd].step; painter.total = S.totalSteps(song.jd);
  document.documentElement.classList.toggle("night", song.night);
  for (const k of ["jd", "mode", "season"]) $(k).value = song[k];
  $("night").setAttribute("aria-pressed", song.night); $("undo").disabled = !undo.length; $("redo").disabled = !redo.length;
  store.set("sanjo.now", S.encode(song));
}
function travel(from, to) { if (!from.length || recording) return; const jd = song.jd, sea = song.season; to.push(snap()); song = JSON.parse(from.pop()); refresh(); if (song.jd !== jd || song.season !== sea) restart(); }

// ---- playing ----
function audio() {
  if (!synth) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; synth = new Synth(new C({ latencyHint: "interactive" })); setTimeout(() => synth.warm(), 30); }
  if (synth.ctx.state !== "running") synth.ctx.resume();
  return synth;
}
const now = () => synth.ctx.currentTime;
function start({ once = false } = {}) {
  if (!audio()) return say("이 브라우저는 소리를 낼 수 없습니다.", 5000);
  stop(); painter.clearFx();
  const t0 = now() + 0.15;
  playing = { t0, step: S.JANGDAN[song.jd].step, T: S.duration(song), cursor: -1, pass: 0, bus: synth.bus(), once, visuals: [] };
  playing.amb = synth.startAmbience(song.season, playing.bus, t0);
  playing.timer = setInterval(pump, 40); pump();
  $("playIcon").setAttribute("d", "M6 5h4v14H6zM14 5h4v14h-4z"); $("play").setAttribute("aria-label", "멈춤");
}
function stop() {
  if (!playing) return;
  clearInterval(playing.timer); playing.bus.stop(); try { playing.amb.stop(now() + 0.3); } catch {} playing = null; painter.cy = null;
  $("playIcon").setAttribute("d", "M7 4v16l13-8z"); $("play").setAttribute("aria-label", "연주");
}
const restart = () => { if (playing) start(); };
// Schedule everything due in the next quarter second. `cursor` is the last scheduled position in this pass, in steps.
function pump() {
  const p = playing; if (!p) return;
  for (;;) {
    const end = p.t0 + (p.pass + 1) * p.T, base = p.t0 + p.pass * p.T, limit = Math.min(now() + 0.25, end), to = (limit - base) / p.step;
    for (const e of events) if (e.s > p.cursor && e.s <= to) {
      const at = Math.max(base + e.s * p.step + (e.inst === "janggu" ? 0 : Math.random() * 0.009), now());
      synth.play(e, at, p.step, p.bus); p.visuals.push([at, e]);
    }
    p.cursor = Math.max(p.cursor, to);
    if (limit < end || p.once) break;
    p.pass++; p.cursor = -1; p.visuals.push([end, null]);
  }
}
let playheadLag = 0;
function head(ms) {
  if (!playing) return null;
  playheadLag = synth.ctx.outputLatency || 0;
  const t = now() - playheadLag, p = playing;
  p.visuals = p.visuals.filter(([at, e]) => { if (at > t) return true; if (e) { if (!calm.matches || e.inst === "gayageum") painter.note(e, ms); } else painter.newPass(ms); return false; });
  const pos = (t - p.t0) / p.T; return p.once ? S.clamp(pos, 0, 1) : Math.max(0, pos) % 1;
}
function loop(ms) { painter.frame(ms, head(ms), calm.matches && !playing); requestAnimationFrame(loop); }

// ---- drawing ----
let stroke = null;
const spot = (e) => { const b = cv.getBoundingClientRect(); return { u: S.clamp((e.clientX - b.left) / b.width, 0, 1), y: S.clamp((e.clientY - b.top) / b.height, 0, 1), x: e.clientX - b.left, py: e.clientY - b.top }; };
function nearest(q) {
  let best = null, d = 0.2;
  for (const l of S.LAYERS) { const v = S.heightAt(song.ridges[l], q.u); if (v == null) continue; const k = Math.abs(yOf(l, v) - q.y); if (k < d) { d = k; best = l; } }
  return best;
}
const propAt = (q) => song.props.findIndex((p) => { const at = painter.spots.get(p) || { x: p.x * painter.W, y: p.y * painter.H }; return Math.hypot(at.x - q.x, (at.y - q.py) * (p.type === "fall" ? 0.5 : 1)) < 36; });
cv.addEventListener("pointerdown", (e) => {
  if (recording || stroke || e.button) return;
  try { cv.setPointerCapture(e.pointerId); } catch {}
  audio(); const q = spot(e);
  if (S.PROPS[tool]) {
    if (song.props.length >= S.MAX_PROPS) return say(`소품은 ${S.MAX_PROPS}개까지입니다. 여백으로 하나 지워 주세요.`, 5000);
    const p = { type: tool, x: S.clamp(q.u, 0.03, 0.97), y: q.y };
    if (tool === "geese") p.y = Math.min(p.y, 0.4); else if (S.LAYERS.every((l) => S.heightAt(song.ridges[l], p.x) == null)) return say("여기에는 산이 없습니다. 먼저 능선을 그어 주세요.", 4000);
    commit({ ...song, props: [...song.props, p] }, tool === "geese" ? [] : S.LAYERS, false);
    if (!playing) S.compose({ ...song, ridges: { far: [], mid: [], near: [] }, props: [p] }).filter((x) => !["janggu", "jing"].includes(x.inst)).forEach((x, _, a) => synth?.play(x, now() + 0.03 + (x.s - a[0].s) * 0.2, 0.2));
    return;
  }
  const erase = tool === "erase", layer = erase ? nearest(q) : tool;
  if (erase) { const i = propAt(q); if (i >= 0) { commit({ ...song, props: song.props.filter((_, k) => k !== i) }, S.LAYERS, false); return; } if (!layer) return; }
  stroke = { id: e.pointerId, layer, erase, pts: [q], last: null }; painter.live = { layer, erase, pts: [{ x: q.x, y: q.py }] };
});
cv.addEventListener("pointermove", (e) => {
  if (!stroke || e.pointerId !== stroke.id) return;
  for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
    const q = spot(c), l = stroke.pts.at(-1); if (Math.hypot(q.x - l.x, q.py - l.py) < 2) continue;
    stroke.pts.push(q); painter.live.pts.push({ x: q.x, y: q.py });
  }
  if (stroke.erase || !synth) return;
  const d = S.degreeOf(stroke.layer, vOf(stroke.layer, stroke.pts.at(-1).y));   // hear the ridge while drawing it
  if (d !== stroke.last && performance.now() - (stroke.at || 0) > 55) {
    stroke.last = d; stroke.at = performance.now(); const midi = S.midiOf(stroke.layer, d, song.mode), u = stroke.pts.at(-1).u;
    synth.play(stroke.layer === "far" ? { inst: "sogeum", midi, len: 1.6, vel: 0.7, u } : { inst: stroke.layer === "mid" ? "gayageum" : "geomungo", midi, vel: 0.6, len: 1, u }, now() + 0.005, 0.2);
  }
});
function finish(e) {
  if (!stroke || e.pointerId !== stroke.id) return;
  const s = stroke; stroke = null; painter.live = null;
  const us = s.pts.map((p) => p.u), wide = Math.max(...us) - Math.min(...us);
  if (e.type === "pointercancel" || wide < 0.015) { if (e.type === "pointerup" && !s.erase) say("옆으로 길게 그어야 산이 됩니다.", 3500); return; }
  commit({ ...song, ridges: { ...song.ridges, [s.layer]: S.drawInto(song.ridges[s.layer], s.pts.map((p) => ({ u: p.u, v: vOf(s.layer, p.y) })), s.erase) } }, ["paper", ...S.LAYERS], !calm.matches);
}
cv.addEventListener("pointerup", finish); cv.addEventListener("pointercancel", finish);

// ---- controls ----
function pick(t) { tool = t; for (const b of $("tools").children) { const on = b.dataset.tool === t; b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1; } say(HINT[t]); }
$("tools").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) pick(b.dataset.tool); });
$("tools").addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const k = [...$("tools").children], i = (k.findIndex((b) => b.dataset.tool === tool) + d + k.length) % k.length; pick(k[i].dataset.tool); k[i].focus(); });
const fill = (id, map) => { for (const [k, v] of Object.entries(map)) $(id).add(new Option(v.name || v, k)); };
fill("jd", S.JANGDAN); fill("mode", S.MODES); fill("season", S.SEASONS);
$("jd").onchange = (e) => { commit({ ...song, jd: e.target.value }, []); restart(); };
$("mode").onchange = (e) => commit({ ...song, mode: e.target.value }, []);
$("season").onchange = (e) => { commit({ ...song, season: e.target.value }, undefined); restart(); };
$("night").onclick = () => commit({ ...song, night: !song.night }, undefined);
$("undo").onclick = () => travel(undo, redo); $("redo").onclick = () => travel(redo, undo);
$("play").onclick = () => (playing ? stop() : start());
const keep = () => ({ jd: song.jd, mode: song.mode, season: song.season, night: song.night });
$("fresh").onclick = () => { commit(S.randomSong((Math.random() * 2 ** 32) >>> 0, { ...keep(), name: "산조" })); restart(); };
$("nameForm").onsubmit = (e) => {
  e.preventDefault(); const next = S.nameSong($("name").value, keep());
  if (!next) { $("name").focus(); return say("이름이나 낱말을 먼저 적어 주세요.", 3500); }
  commit(next); $("name").blur(); start(); say("ㅏㅗ는 높은 봉, ㅓㅜ는 낮은 봉, 받침은 골짜기.", 9000);
};
addEventListener("keydown", (e) => {
  if (e.target.matches("input,textarea,select") || document.querySelector("dialog[open]")) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? travel(redo, undo) : travel(undo, redo); }
  else if (e.key === " " && !e.target.matches("button")) { e.preventDefault(); $("play").click(); }
});

// ---- export ----
const inArtifact = !!window.claude?.use;
async function save(blob, filename) {
  if (inArtifact) { const d = await window.claude.use("downloads"); if (!d) throw new Error("이 화면에서는 파일을 저장할 수 없습니다."); await d.save({ filename, data: blob }); return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const file = (ext) => `산조-${(song.name || "산조").replace(/[^\p{L}\p{N}]/gu, "")}.${ext}`;
const link = () => (inArtifact || !location.protocol.startsWith("http") ? "" : location.href.split("#")[0] + "#") + S.encode(song);
const toBlob = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));
const busy = (on) => document.querySelectorAll("[data-out],#load").forEach((b) => (b.disabled = on && b.dataset.out !== "video"));
const videoType = () => ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.4D0028,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm", "video/mp4"].find((t) => window.MediaRecorder?.isTypeSupported(t));

function record() {
  if (!cv.captureStream || !videoType()) throw new Error("이 브라우저는 영상 녹화를 지원하지 않습니다.");
  audio(); start({ once: true });
  const dest = synth.ctx.createMediaStreamDestination(); synth.output.connect(dest);
  const type = videoType(), rec = new MediaRecorder(new MediaStream([...cv.captureStream(30).getTracks(), ...dest.stream.getTracks()]), { mimeType: type, videoBitsPerSecond: 9e6 }), chunks = [];
  const total = playing.T + TAIL, t0 = playing.t0;
  return new Promise((done, fail) => {
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onerror = () => { recording?.end(true); fail(new Error("녹화가 중단되었습니다. 다시 시도해 주세요.")); };
    rec.onstop = () => { synth.output.disconnect(dest); done(recording?.cancelled ? null : { blob: new Blob(chunks, { type: type.split(";")[0] }), ext: type.includes("mp4") ? "mp4" : "webm" }); recording = null; };
    const tick = setInterval(() => { const left = Math.ceil(total - (now() - t0)); $("outSay").textContent = `녹화 중입니다. ${Math.max(0, left)}초 남았습니다. 이 화면을 켜 두세요.`; if (left <= 0) recording.end(false); }, 250);
    recording = { cancelled: false, end(cancel) { clearInterval(tick); if (this.cancelled = cancel) stop(); if (rec.state !== "inactive") rec.stop(); stop(); } };
    rec.start(500);
  });
}
$("out").addEventListener("click", async (e) => {
  const kind = e.target.closest("[data-out]")?.dataset.out; if (!kind) return;
  if (recording) return recording.end(true);
  const status = (t) => ($("outSay").textContent = t), label = document.querySelector('[data-out="video"] b');
  busy(true);
  try {
    if (kind === "png") { painter.frame(performance.now() + 5000, playing ? head(performance.now()) : null, true); await save(await toBlob(cv, "image/png"), file("png")); status("그림을 저장했습니다."); }
    if (kind === "wav") { status("소리를 만드는 중입니다."); await new Promise((r) => setTimeout(r, 30)); const b = wav(await renderSong(song, events)); await save(b, file("wav")); status("소리를 저장했습니다."); }
    if (kind === "video") { label.textContent = "그만두기"; const v = await record(); if (v) { await save(v.blob, file(v.ext)); status("영상을 저장했습니다."); } else status("녹화를 그만두었습니다."); }
  } catch (err) { status(/declin|cancel|abort/i.test(`${err?.name} ${err?.code} ${err?.message}`) ? "저장을 취소했습니다." : err?.message || "저장하지 못했습니다."); }
  label.textContent = "영상"; busy(false);
});
$("outBtn").onclick = () => { $("code").value = link(); $("outSay").textContent = ""; $("out").showModal(); };
$("copy").onclick = async () => { try { await navigator.clipboard.writeText($("code").value); $("outSay").textContent = "복사했습니다. 받은 사람이 코드를 열면 같은 그림과 가락이 나옵니다."; } catch { $("code").select(); $("outSay").textContent = "코드를 골라 두었습니다. 길게 눌러 복사해 주세요."; } };
$("load").onclick = () => { const next = S.decode($("code").value); if (!next) return ($("outSay").textContent = "작품 코드가 아닙니다. s1로 시작하는 코드를 끝까지 붙여 넣어 주세요."); $("out").close(); commit(next); restart(); };
$("out").addEventListener("close", () => recording?.end(true));
document.querySelectorAll(".close").forEach((b) => (b.onclick = () => b.closest("dialog").close()));

// ---- album (this device only) ----
const album = () => { try { return JSON.parse(store.get("sanjo.album") || "[]").filter((a) => S.decode(a.code)); } catch { return []; } };
function showAlbum() {
  const list = album(); $("albEmpty").hidden = !!list.length;
  $("albList").replaceChildren(...list.map((a, i) => {
    const li = document.createElement("li"), open = document.createElement("button"), img = document.createElement("img"), cap = document.createElement("span"), del = document.createElement("button"), s = S.decode(a.code);
    open.className = "open"; open.type = del.type = "button"; if (/^data:image\/jpeg/.test(a.img)) img.src = a.img; img.alt = `${s.name}, ${S.SEASONS[s.season]} 산수 열기`; open.append(img); cap.textContent = `${s.name}, ${S.JANGDAN[s.jd].name}`;
    open.onclick = () => { $("album").close(); commit(s); restart(); };
    del.className = "del"; del.textContent = "빼기"; del.setAttribute("aria-label", `${s.name} 화첩에서 빼기`); del.onclick = () => { const l = album(); l.splice(i, 1); store.set("sanjo.album", JSON.stringify(l)); showAlbum(); };
    li.append(open, cap, del); return li;
  }));
}
$("albumBtn").onclick = () => { showAlbum(); $("album").showModal(); };
$("keep").onclick = () => {
  const c = document.createElement("canvas"), k = Math.max(480 / cv.width, 320 / cv.height); c.width = 480; c.height = 320;
  painter.frame(performance.now() + 5000, null, true); c.getContext("2d").drawImage(cv, (480 - cv.width * k) / 2, (320 - cv.height * k) / 2, cv.width * k, cv.height * k);
  if (!store.set("sanjo.album", JSON.stringify([{ code: S.encode(song), img: c.toDataURL("image/jpeg", 0.8) }, ...album()].slice(0, 40)))) { $("albEmpty").hidden = false; $("albEmpty").textContent = "저장 공간이 없어 담지 못했습니다."; return; }
  showAlbum();
};

// ---- boot ----
let fitTimer;
function fit() { const b = $("stage").getBoundingClientRect(); if (b.width < 40 || b.height < 40) return; if (painter.resize(b.width, b.height, devicePixelRatio || 1)) refresh(undefined, false); }
new ResizeObserver(() => { clearTimeout(fitTimer); fitTimer = setTimeout(() => { if (!recording) fit(); }, painter.W ? 160 : 0); }).observe($("stage"));
addEventListener("hashchange", () => { const s = S.decode(location.hash.slice(1)); if (s) { commit(s); restart(); } });
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (recording) recording.end(true); else stop(); } });
pick("mid"); say("능선을 그으면 산이 되고, 산이 가락이 됩니다."); fit(); requestAnimationFrame(loop);
document.fonts?.ready.then(() => painter.W && refresh([], false));
if ("serviceWorker" in navigator && !inArtifact && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
