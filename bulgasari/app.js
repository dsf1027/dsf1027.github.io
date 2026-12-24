import * as T from "./vendor/three.module.min.js";
import { TIERS, NAMES, Game, World, START, BITE, MOON_AT, sizeText } from "./world.js";
import { make, beast, moon } from "./models.js";
import { Sound } from "./sound.js";

const $ = (id) => document.getElementById(id), cv = $("cv"), sound = new Sound(), KEY = "bulgasari.best", lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const from = Number(new URLSearchParams(location.search).get("p")) || 0, calm = matchMedia("(prefers-reduced-motion: reduce)"), clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;   // ?p= starts bigger, for looking around; no record is kept then
let gl; try { gl = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" }); } catch { $("fail").hidden = false; $("title").hidden = true; throw new Error("no WebGL"); }
gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;

// Everything is drawn in units of the hero, so a bean-sized hero and a mountain-sized one use the same numbers.
const scene = new T.Scene(), cam = new T.PerspectiveCamera(42, 1, 0.4, 900), sun = new T.DirectionalLight("#fff", 2.2), amb = new T.HemisphereLight("#fff", "#998", 1.5); scene.fog = new T.Fog("#fff", 40, 230); scene.add(sun, sun.target, amb);
sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
// size, sky, ground, second ground colour, light, brightness: a day passes while you grow
const DAY = [[0.04, "#bfe6dc", "#eebd45", "#e2aa2c", "#fff6e0", 1], [0.4, "#a8def0", "#e6c17c", "#dab068", "#fff6e0", 1], [2, "#7fcbee", "#9fcb6a", "#8bbb58", "#fff4d8", 1], [12, "#8cc8ee", "#7fbb68", "#a7c46c", "#ffeec8", 1], [40, "#f7b27a", "#8fae62", "#a9ae62", "#ffc890", 0.95], [90, "#c96f7c", "#6b8560", "#7f8a62", "#ff9f7c", 0.8], [170, "#27305f", "#3d5562", "#48626a", "#b9c8ff", 0.72], [400, "#141a3c", "#2c3f55", "#36495c", "#b9c8ff", 0.7]].map(([p, ...r]) => [Math.log(p), ...r.slice(0, 4).map((c) => new T.Color(c)), r[4]]);
const sky = new T.Color(), g1 = { value: new T.Color() }, g2 = { value: new T.Color() }, layerA = { value: new T.Vector3() }, layerB = { value: new T.Vector3() }, blend = { value: 0 };
function daylight(P) { const l = clamp(Math.log(P), DAY[0][0], DAY.at(-1)[0]); let i = 0; while (i < DAY.length - 2 && l > DAY[i + 1][0]) i++; const a = DAY[i], b = DAY[i + 1], k = (l - a[0]) / (b[0] - a[0]); sky.lerpColors(a[1], b[1], k); scene.background = scene.fog.color = sky; g1.value.lerpColors(a[2], b[2], k); g2.value.lerpColors(a[3], b[3], k); sun.color.lerpColors(a[4], b[4], k); const v = lerp(a[5], b[5], k); sun.intensity = 2.3 * v; amb.intensity = 1.7 * v; }

// Ground: patchy noise at the two powers of two nearest the hero's size, cross-faded, so growing feels like zooming out for ever.
const ground = new T.Mesh(new T.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), new T.MeshLambertMaterial()); ground.receiveShadow = true; scene.add(ground);
ground.material.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, { g1, g2, layerA, layerB, blend }); s.vertexShader = "varying vec2 vG;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvG = position.xz;");
  s.fragmentShader = `varying vec2 vG; uniform vec3 g1, g2, layerA, layerB; uniform float blend;
float h2(vec2 p){ p = mod(p, 256.0); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
float patchy(vec3 l){ vec2 p = l.xy + vG * l.z; return smoothstep(0.50, 0.56, ns(p)) * 0.75 + smoothstep(0.80, 0.82, ns(p * 4.0 + 7.0)) * 0.6; }\n` + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\nfloat far = 1.0 - smoothstep(25.0, 90.0, length(vG)); diffuseColor.rgb = mix(g1, g2, mix(0.4, mix(patchy(layerA), patchy(layerB), blend), far));");
};
function floorPattern(x, z, P) { const e = Math.log2(P * 5), n = Math.floor(e); [layerA, layerB].forEach((l, i) => { const L = 2 ** (n + i), m = (v) => (((v / L) % 256) + 256) % 256; l.value.set(m(x), m(z), P / L); }); blend.value = e - n; }

// Things: one instanced mesh per kind. Anything standing between the camera and the hero is drawn as a screen of dots.
const mat = new T.MeshLambertMaterial({ vertexColors: true }), CAP = 420, look = { value: new T.Vector3() };
mat.onBeforeCompile = (s) => { s.uniforms.look = look; s.vertexShader = "varying vec3 vE;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvE = mvPosition.xyz;"); s.fragmentShader = "varying vec3 vE; uniform vec3 look;\n" + s.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n if (vE.z > look.z + 1.0) { vec2 q = vE.xy * (look.z / vE.z) - look.xy; float r = length(q); vec2 c = mod(floor(gl_FragCoord.xy), 4.0); float d = mod(c.x * 5.0 + c.y * 3.0 + c.x * c.y * 2.0, 8.0) / 8.0; if (d > smoothstep(2.6, 4.6, r) * 1.02 + 0.16) discard; }"); };
const things = new T.Group(); scene.add(things); const kinds = NAMES.map((n) => { const m = new T.InstancedMesh(make(n), mat, CAP); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, new T.Color()); things.add(m); return m; });
const hero = beast(); scene.add(hero.root); const moonMesh = new T.Mesh(moon(), new T.MeshLambertMaterial({ vertexColors: true, emissive: "#7a6a30" })); moonMesh.visible = false; scene.add(moonMesh);
const flies = Array.from({ length: 36 }, () => { const m = new T.Mesh(kinds[0].geometry, new T.MeshLambertMaterial({ vertexColors: true })); m.visible = false; scene.add(m); return { m, t: 1 }; }); let flyI = 0;
const CR = 90, crumbs = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial(), CR), bits = Array.from({ length: CR }, () => ({ t: 1, p: new T.Vector3(), v: new T.Vector3(), s: 0 })); let bitI = 0; crumbs.frustumCulled = false; scene.add(crumbs); for (let i = 0; i < CR; i++) crumbs.setColorAt(i, new T.Color("#fff"));
const m4 = new T.Matrix4(), q4 = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), v1 = new T.Vector3(), v2 = new T.Vector3(), c1 = new T.Color(), CAN = new T.Color("#ffffff"), CANT = new T.Color("#a9b0cc"), hue = NAMES.map((n, i) => { const a = kinds[i].geometry.attributes.color; return new T.Color(a.getX(0), a.getY(0), a.getZ(0)); });

let game, zoom, angle, gape, squash, shake, walk, anchor = { x: 0, z: 0 }, listT = 0, mode = "title", hold = 0, best = 0, shownP; try { best = Number(localStorage.getItem(KEY)) || 0; } catch {}
function fresh() { game = new Game(from ? 7 : (Math.random() * 2 ** 32) >>> 0); if (from) { game.P = from; game.tier = TIERS.findLastIndex((t) => t.size <= from * BITE); } zoom = game.P; angle = 0; gape = squash = shake = walk = 0; listT = 0; moonMesh.visible = false; hero.root.visible = true; for (const f of flies) { f.t = 1; f.m.visible = false; } }

// Collect what can be seen. Placed relative to an anchor so single-precision numbers stay exact.
function list() {
  anchor = { x: game.x, z: game.z }; for (const m of kinds) m.count = 0; const aspect = cam.aspect, P = game.P;
  TIERS.forEach((t, k) => { const s = t.size; if (s < zoom * 0.045 || s > zoom * 160) return; const R = Math.min(s * 36, zoom * 210), hot = [CAN, CANT];
    game.world.around(k, game.x, game.z - R * 0.25, R, (it) => { const dx = it.x - game.x, dz = it.z - game.z, ahead = 12 * zoom - dz; if (it.eaten || ahead < -s * 2 || Math.abs(dx) > (ahead + 8 * zoom) * 0.46 * aspect + s * 3 + 4 * zoom) return; const d = Math.hypot(dx, dz), f = clamp((R - d) / (R * 0.12), 0, 1); if (f <= 0) return; const m = kinds[k * 5 + it.kind]; if (m.count >= CAP) return;
      const e = it.size * f; m4.compose(v1.set(dx, 0, dz), q4.setFromAxisAngle(UP, it.turn), v2.set(e, e, e)); m.setMatrixAt(m.count, m4); m.setColorAt(m.count++, hot[it.size <= P * BITE ? 0 : 1]); }); });
  for (const m of kinds) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
}
const mouth = () => v2.set(Math.sin(angle) * 0.35, 1.15, Math.cos(angle) * 0.35).multiplyScalar(game.P / zoom);
function swallow(it) {
  const i = it.k * 5 + it.kind, f = flies[flyI++ % flies.length]; f.t = 0; f.s = it.size; f.x = it.x; f.z = it.z; f.turn = it.turn; f.m.geometry = kinds[i].geometry; f.m.visible = true; const r = it.size / game.P; gape = 1; if (r > 0.3) { squash = Math.max(squash, r); if (!calm.matches) shake = Math.max(shake, r * 0.22); }
  for (let n = 0; n < (r > 0.3 ? 7 : 2); n++) { const b = bits[bitI++ % CR]; b.t = 0; b.s = 0.06 + r * 0.12 * Math.random(); b.p.set((Math.random() - 0.5) * 1.2, 1.1, (Math.random() - 0.5) * 1.2); b.v.set((Math.random() - 0.5) * 7, 4 + Math.random() * 4, (Math.random() - 0.5) * 7); crumbs.setColorAt((bitI - 1) % CR, hue[i]); crumbs.instanceColor.needsUpdate = true; }
}

// ---- controls: drag anywhere, or keys ----
const keys = new Set(); let stick = null; const KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
addEventListener("keydown", (e) => { if (KEYS[e.code]) { keys.add(e.code); if (mode === "play") e.preventDefault(); } if (e.code === "Space" && mode === "play") { e.preventDefault(); if (!e.repeat) dash(); } }); addEventListener("keyup", (e) => { keys.delete(e.code); if (e.code === "Space" && mode === "play") e.preventDefault(); }); addEventListener("blur", () => { keys.clear(); drop(); });
const drop = () => { stick = null; $("stick").hidden = true; };
cv.addEventListener("pointerdown", (e) => { sound.on(); if (mode !== "play" || stick) return; stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; try { cv.setPointerCapture(e.pointerId); } catch {} const s = $("stick"); s.hidden = false; s.style.left = e.clientX + "px"; s.style.top = e.clientY + "px"; s.firstChild.style.transform = ""; });
cv.addEventListener("pointermove", (e) => { if (!stick || stick.id !== e.pointerId) return; let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const l = Math.hypot(dx, dy); if (l > 56) { stick.x += dx * (1 - 56 / l); stick.y += dy * (1 - 56 / l); dx *= 56 / l; dy *= 56 / l; const s = $("stick").style; s.left = stick.x + "px"; s.top = stick.y + "px"; } stick.dx = dx / 56; stick.dy = dy / 56; $("stick").firstChild.style.transform = `translate(${dx}px,${dy}px)`; });
for (const n of ["pointerup", "pointercancel"]) cv.addEventListener(n, (e) => { if (stick?.id === e.pointerId) drop(); });
const dash = () => { sound.on(); if (mode === "play" && game.tryDash()) { sound.dash(); gape = 1; } }; $("dash").addEventListener("pointerdown", (e) => { e.preventDefault(); dash(); }); $("dash").onclick = (e) => { if (e.detail === 0) dash(); };
function steer() { if (stick) { const l = Math.hypot(stick.dx, stick.dy); return l < 0.12 ? [0, 0] : [stick.dx, stick.dy]; } let x = 0, z = 0; for (const k of keys) { x += KEYS[k][0]; z += KEYS[k][1]; } const l = Math.hypot(x, z) || 1; return [x / l, z / l]; }

// ---- words ----
let newsT; const news = (t, ms = 2600) => { clearTimeout(newsT); $("news").textContent = t; $("news").classList.add("on"); newsT = setTimeout(() => $("news").classList.remove("on"), ms); };
const put = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
function hud() {
  const P = game.P, k = game.tier, a = k < 0 ? START * 0.7 : TIERS[k].size / BITE, b = k < 9 ? TIERS[k + 1].size / BITE : MOON_AT; put("size", sizeText(P)); $("bar").firstChild.style.width = clamp((Math.log(P / a) / Math.log(b / a)) * 100, 0, 100) + "%";
  put("next", k < 9 ? `${sizeText(b)}가 되면 ${TIERS[k + 1].things[0]}` : P < MOON_AT ? `${sizeText(b)}가 되면 달` : "달을 삼키세요"); put("clock", clock(game.t)); put("combo", game.combo > 4 ? `${game.combo} 연속` : ""); $("dash").style.setProperty("--c", game.dashCd / 2.6);
  const m = game.moon; $("arrow").hidden = !m; if (m) { const an = Math.atan2(m.z - game.z, m.x - game.x), r = Math.min(innerWidth, innerHeight) * 0.36; $("arrow").style.transform = `translate(${Math.cos(an) * r}px,${Math.sin(an) * r}px)`; $("arrow").style.setProperty("--a", an + "rad"); }
}
function finish() {
  mode = "end"; drop(); $("hud").hidden = true; $("end").hidden = false; $("time").textContent = clock(game.t); const old = best; if (!from && (!best || game.t < best)) { best = game.t; try { localStorage.setItem(KEY, String(best)); } catch {} }
  $("rank").textContent = `${game.total.toLocaleString("ko-KR")}개를 먹었습니다. 가장 길게는 ${game.bestCombo}번 연속.${from ? "" : !old ? " 첫 기록입니다." : game.t < old ? ` 새 기록입니다. 이전 기록은 ${clock(old)}.` : ` 최고 기록은 ${clock(old)}.`}`;
  $("menu").replaceChildren(...Object.entries(game.eaten).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([n, c]) => { const li = document.createElement("li"); li.textContent = `${n} ${c}`; return li; })); $("again").focus({ preventScroll: true });
}
function start() { sound.on(); fresh(); mode = "play"; $("title").hidden = $("end").hidden = true; $("hud").hidden = false; $("last").textContent = ""; news("콩부터 드세요"); cv.focus?.(); document.activeElement?.blur(); }
$("go").onclick = $("again").onclick = start; $("mute").onclick = () => { sound.mute(!sound.muted); $("mute").setAttribute("aria-pressed", !!sound.muted); };

// ---- frame ----
let prev = 0, slow = 0, quality = Math.min(devicePixelRatio || 1, 2), winT = 0;
function size() { const w = innerWidth, h = innerHeight; if (!w || !h) return; gl.setPixelRatio(quality); gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 54 : 42; cam.updateProjectionMatrix(); } addEventListener("resize", size);
function frame(ms) {
  requestAnimationFrame(frame); const raw = (ms - prev) / 1000 || 0, dt = Math.min(0.05, raw); prev = ms; if (document.hidden) return;
  if (raw > 0.034 && raw < 0.5) { if (++slow > 70) { slow = 0; if (quality > 0.8) { quality = Math.max(0.75, quality * 0.75); size(); } else if (gl.shadowMap.enabled && raw > 0.05) { gl.shadowMap.enabled = false; mat.needsUpdate = ground.material.needsUpdate = true; } } } else slow = Math.max(0, slow - 1);
  let [mx, mz] = mode === "play" ? steer() : [0, 0];
  if (hold > 0) hold -= dt; else if (mode !== "end" && !game.won) for (let n = Math.ceil(raw / 0.02 > 3 ? 3 : dt / 0.0167), i = 0; i < n; i++) for (const e of game.step(dt / n, mx, mz)) {
    if (e.type === "eat") { swallow(e.item); if (mode === "play") { sound.bite(game.combo, e.item.k, Math.min(1, e.item.size / game.P)); if (e.item.size > game.P * 0.25) put("last", `${e.name}, ${sizeText(e.item.size)}`); } }
    if (e.type === "tier" && mode === "play") { sound.up(); news(`이제 ${TIERS[e.k].things[0]}도 먹습니다`); listT = 0; squash = 0.8; }
    if (e.type === "bump" && mode === "play") sound.bump(); if (e.type === "moon" && mode === "play") news("하늘에서 달이 내려왔습니다", 3500);
    if (e.type === "win") { sound.win(); winT = 0.001; gape = 1; news("꿀꺽", 2000); }
  }
  if (mode === "title") angle = 0.35 + Math.sin(ms / 1900) * 0.3; if (mode === "play") sound.music(Math.max(0, game.tier));
  if (winT) { winT += dt; if (winT > 2.4) { winT = 0; finish(); } }
  zoom = Math.exp(lerp(Math.log(zoom), Math.log(game.P), 1 - Math.exp(-dt * 1.8))); const P = zoom, sp = Math.hypot(game.vx, game.vz) / game.P;
  if (sp > 0.3) { const a = Math.atan2(game.vx, game.vz); let d = a - angle; d = Math.atan2(Math.sin(d), Math.cos(d)); angle += d * (1 - Math.exp(-dt * 12)); }
  gape = Math.max(0, gape - dt * 3.4); squash = Math.max(0, squash - dt * 3); shake = Math.max(0, shake - dt * 1.1); walk += dt * Math.min(sp, 12) * 2.1;
  const k = game.P / P, hop = Math.abs(Math.sin(walk)) * Math.min(1, sp / 4) * 0.16, w = Math.sin(squash * 9) * squash * 0.18, full = winT ? 1 + Math.sin(Math.min(1, winT) * Math.PI) * 0.35 : 1; hero.root.scale.setScalar(k * full); hero.root.rotation.y = angle; hero.trunk.position.y = hop; hero.trunk.scale.set(1 + w, 1 - w, 1 + w); hero.trunk.rotation.set(Math.min(sp, 14) * 0.012, 0, Math.sin(walk) * 0.07 * Math.min(1, sp / 4)); hero.hinge.rotation.x = -Math.max(gape * 0.75, mode === "title" ? 0.12 + Math.sin(ms / 400) * 0.1 : 0); hero.feet.forEach((f, i) => { f.position.z = f.userData.z + Math.sin(walk + i * Math.PI) * 0.24 * Math.min(1, sp / 3); f.position.y = 0.4 + Math.max(0, Math.cos(walk + i * Math.PI)) * 0.12 * Math.min(1, sp / 3); });
  if ((listT -= dt) <= 0 || Math.hypot(game.x - anchor.x, game.z - anchor.z) > game.P * 1.2) { listT = 0.12; list(); } else if (gape > 0.9) { listT = 0; } things.position.set((anchor.x - game.x) / P, 0, (anchor.z - game.z) / P); things.scale.setScalar(1 / P);
  for (const f of flies) { if (f.t >= 1) continue; f.t += dt / 0.2; if (f.t >= 1) { f.m.visible = false; continue; } const u = f.t * f.t, to = mouth(), s = (f.s / P) * (1 - u * 0.75); f.m.position.set(lerp((f.x - game.x) / P, to.x, u), lerp(0, to.y, u) + Math.sin(f.t * Math.PI) * 0.7, lerp((f.z - game.z) / P, to.z, u)); f.m.scale.setScalar(s); f.m.rotation.set(f.t * 2, f.turn, 0); }
  bits.forEach((b, i) => { if (b.t < 1) { b.t += dt / 0.7; b.v.y -= dt * 18; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.04) { b.p.y = 0.04; b.v.set(0, 0, 0); } } const s = b.t < 1 ? b.s * (1 - b.t) : 0; m4.compose(b.p, q4.setFromAxisAngle(UP, i), v1.set(s, s, s)); crumbs.setMatrixAt(i, m4); }); crumbs.instanceMatrix.needsUpdate = true;
  if (game.moon) { moonMesh.visible = true; const u = game.won ? clamp(winT / 0.8, 0, 1) || 1 : 0, s = (game.moon.size / P) * 0.9 * (1 - u); moonMesh.position.set(((game.moon.x - game.x) / P) * (1 - u), u * 1.2 + Math.sin(u * Math.PI) * 1.5, ((game.moon.z - game.z) / P) * (1 - u)); moonMesh.scale.setScalar(Math.max(1e-4, s)); moonMesh.rotation.y = ms / 4000; }
  daylight(P); floorPattern(game.x, game.z, P); const back = mode === "title" ? (cam.aspect < 1 ? 7.5 : 9.4) : cam.aspect < 1 ? 13 : 11.6, j = shake; cam.position.set(Math.sin(ms * 0.061) * j, back * (mode === "title" ? 0.4 : 0.76) + Math.sin(ms * 0.083) * j, back); cam.lookAt(0, mode === "title" ? (cam.aspect < 1 ? 1.0 : 0.62) : 0.6, mode === "title" ? 0 : -1.5); sun.position.set(-22, 46, 20); cam.updateMatrixWorld(); look.value.set(0, 0.8, 0).applyMatrix4(cam.matrixWorldInverse);
  if (mode === "play") hud(); gl.render(scene, cam);
}
document.addEventListener("visibilitychange", () => { if (document.hidden) sound.c?.suspend(); else sound.c?.resume(); });
$("best").textContent = best ? `최고 기록 ${clock(best)}` : ""; fresh(); size(); requestAnimationFrame(frame); globalThis.beastDebug = () => ({ P: game.P, x: game.x, z: game.z, mode, total: game.total, calls: gl.info.render.calls, tris: gl.info.render.triangles, game });
if ("serviceWorker" in navigator && !window.claude?.use && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
