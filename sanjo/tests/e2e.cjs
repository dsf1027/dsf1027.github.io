// Run under a UTF-8 locale, or Chromium replaces Korean file names.
// Drives the real page: draw, erase, props, undo, names, codes, album, exports. Usage: node tests/e2e.cjs [url]
const { chromium } = require("playwright"), fs = require("fs"), assert = require("assert");
const url = process.argv[2] || "http://localhost:8099/", shots = process.env.SHOTS;
let failed = 0;
async function scene(b, name, size, fn) {
  const c = await b.newContext({ viewport: size, acceptDownloads: true, hasTouch: size.width < 600, permissions: ["clipboard-read", "clipboard-write"] }), p = await c.newPage(), errs = [];
  p.setDefaultTimeout(8000); p.on("pageerror", (e) => errs.push(e.stack));
  try { await p.goto(url); await p.waitForTimeout(700); await fn(p, c); assert.deepEqual(errs, []); console.log("ok   " + name); }
  catch (e) { failed++; console.log("FAIL " + name + "\n" + e.stack.split("\n").slice(0, 6).join("\n"), errs); }
  if (shots) await p.screenshot({ path: `${shots}/${name}.png` }); await c.close();
}
const state = (p) => p.evaluate(async () => (await import("./score.js")).decode(localStorage.getItem("sanjo.now")));
const drag = async (p, pts) => { const b = await p.locator("#cv").boundingBox(), at = ([x, y]) => [b.x + x * b.width, b.y + y * b.height]; await p.mouse.move(...at(pts[0])); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...at(q), { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(80); };
const D = { width: 1280, height: 800 }, M = { width: 390, height: 844 };
(async () => {
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  await Promise.all([
    scene(b, "draw-erase-undo", D, async (p) => {
      const s0 = await state(p); await p.click('[data-tool="mid"]'); await drag(p, [[0.1, 0.65], [0.3, 0.2], [0.5, 0.65], [0.9, 0.3]]);
      const s1 = await state(p); assert.notDeepEqual(s1.ridges.mid, s0.ridges.mid); assert.deepEqual(s1.ridges.far, s0.ridges.far);
      assert.ok(s1.ridges.mid[28] > 50 && s1.ridges.mid[48] < 12, "ridge follows the pointer");
      await p.click('[data-tool="erase"]'); await drag(p, [[0.3, 0.2], [0.5, 0.2]]); assert.equal((await state(p)).ridges.mid[38], null);
      await p.click("#undo"); assert.deepEqual((await state(p)).ridges.mid, s1.ridges.mid); await p.keyboard.press("Control+z"); assert.deepEqual((await state(p)).ridges.mid, s0.ridges.mid);
      await p.click("#redo"); assert.deepEqual((await state(p)).ridges.mid, s1.ridges.mid); await p.click('[data-tool="mid"]'); await drag(p, [[0.5, 0.5], [0.501, 0.5]]); assert.deepEqual(await state(p), s1);
    }),
    scene(b, "props", D, async (p) => {
      const n0 = (await state(p)).props.length, box = await p.locator("#cv").boundingBox(), tap = (x, y) => p.mouse.click(box.x + x * box.width, box.y + y * box.height);
      await p.click('[data-tool="fall"]'); await tap(0.3, 0.45); await p.click('[data-tool="geese"]'); await tap(0.5, 0.1); assert.equal((await state(p)).props.length, n0 + 2);
      await p.click('[data-tool="erase"]'); await tap(0.5, 0.1); assert.equal((await state(p)).props.length, n0 + 1);
      await p.click('[data-tool="pavilion"]'); for (let i = 0; i < 14; i++) await tap(0.05 + i * 0.06, 0.6); assert.ok((await state(p)).props.length <= 12); assert.match(await p.textContent("#say"), /12개/);
    }),
    scene(b, "name-phone", M, async (p) => {
      await p.click("#go"); assert.match(await p.textContent("#say"), /먼저 적어/);
      await p.fill("#name", "김수한무"); await p.click("#go"); const s = await state(p); assert.equal(s.name, "김수한무"); assert.equal(await p.getAttribute("#play", "aria-label"), "멈춤");
      for (const [k, v] of [["jd", "jajinmori"], ["mode", "gyemyeon"], ["season", "winter"]]) await p.selectOption("#" + k, v); await p.waitForTimeout(3500);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.click("#play"); assert.equal(await p.getAttribute("#play", "aria-label"), "연주");
      await p.reload(); await p.waitForTimeout(500); const t = await state(p); assert.equal(t.name, "김수한무"); assert.equal(t.season, "winter");
      const small = await p.evaluate(() => [...document.querySelectorAll("#tray button,#tray select,nav button")].filter((e) => e.offsetParent && (e.offsetHeight < 44 || e.offsetWidth < 40)).map((e) => e.id || e.dataset.tool)); assert.deepEqual(small, []);
    }),
    scene(b, "phone-landscape", { width: 844, height: 390 }, async (p) => {
      const box = await p.locator("#cv").boundingBox(); assert.ok(box.height > 210, "painting height " + box.height); await p.fill("#name", "가을"); await p.click("#go"); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(600); assert.ok((await p.locator("#cv").boundingBox()).height > 400);
      await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(1500); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollHeight <= innerHeight));
    }),
    scene(b, "album-code-png-wav", D, async (p) => {
      await p.click("#fresh"); const s = await state(p); await p.click("#albumBtn"); await p.click("#keep"); assert.equal(await p.locator("#albList li").count(), 1); await p.click("#album .close");
      await p.click("#outBtn"); const code = await p.inputValue("#code"); assert.match(code, /#s1/); await p.click("#copy"); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), code);
      await p.fill("#code", "엉터리"); await p.click("#load"); assert.match(await p.textContent("#outSay"), /코드가 아닙니다/);
      let [d] = await Promise.all([p.waitForEvent("download"), p.click('[data-out="png"]')]); assert.match(d.suggestedFilename(), /\.png$/); assert.ok(fs.statSync(await d.path()).size > 2e5);
      [d] = await Promise.all([p.waitForEvent("download", { timeout: 40000 }), p.click('[data-out="wav"]')]); assert.equal(fs.readFileSync(await d.path()).toString("latin1", 0, 4), "RIFF"); await p.click("#out .close");
      await p.click("#fresh"); assert.notDeepEqual((await state(p)).ridges, s.ridges); await p.click("#albumBtn"); await p.click("#albList .open"); assert.deepEqual((await state(p)).ridges, s.ridges);
      await p.click("#fresh"); await p.goto("about:blank"); await p.goto(code); await p.waitForTimeout(500); assert.deepEqual((await state(p)).ridges, s.ridges);
    }),
  ]);
  // Alone, so that the frame rate and the recording are not starved by the other pages.
  await scene(b, "loop-and-video", D, async (p) => {
    await p.selectOption("#jd", "hwimori"); await p.click("#play"); await p.waitForTimeout(300);
    const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > 3000 ? r(n / 3) : requestAnimationFrame(f); }; f(); })); console.log("     fps (software rendering) " + fps.toFixed(0));
    await p.click("#outBtn"); await p.click('[data-out="video"]'); await p.waitForTimeout(1500); await p.click('[data-out="video"]'); await p.waitForTimeout(300); assert.match(await p.textContent("#outSay"), /그만두었/);
    const [d] = await Promise.all([p.waitForEvent("download", { timeout: 40000 }), p.click('[data-out="video"]')]); const f = await d.path(); assert.ok(fs.statSync(f).size > 1e5); if (shots) fs.copyFileSync(f, `${shots}/video.${d.suggestedFilename().split(".").pop()}`);
  });
  await b.close(); process.exit(failed ? 1 : 0);
})();
