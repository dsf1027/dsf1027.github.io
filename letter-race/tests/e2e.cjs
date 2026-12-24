// Drives the real page. Usage: LC_ALL=C.UTF-8 node tests/e2e.cjs [url]   (needs Playwright)
const { chromium } = require("playwright"), fs = require("fs"), assert = require("assert"), url = process.argv[2] || "http://localhost:8098/", shots = process.env.SHOTS;
let failed = 0;
async function scene(b, name, size, fn) {
  const c = await b.newContext({ viewport: size, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] }), p = await c.newPage(), errs = []; p.setDefaultTimeout(9000); p.on("pageerror", (e) => errs.push(e.stack));
  try { await p.goto(url); await p.waitForTimeout(500); await fn(p, c); assert.deepEqual(errs, []); console.log("ok   " + name); } catch (e) { failed++; console.log("FAIL " + name + "\n" + e.stack.split("\n").slice(0, 5).join("\n"), errs); }
  if (shots) await p.screenshot({ path: `${shots}/lr-${name}.png` }); await c.close();
}
const team = (p) => p.locator("#team b").allTextContents(), add = async (p, w) => { await p.fill("#word", w); await p.click("#add button"); };
const race = async (p, btn = "#go") => { await p.click(btn); await p.waitForFunction(() => document.querySelector("#setup").hidden && document.querySelector("#result").hidden, null, { timeout: 25000 }); await p.waitForTimeout(300); await p.click("#skip"); await p.waitForSelector("#result:not([hidden])", { timeout: 20000 }); return { win: await p.textContent("#winner"), ranks: await p.locator("#ranks li").allTextContents() }; };
const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
(async () => {
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  await Promise.all([
    scene(b, "team", { width: 1280, height: 800 }, async (p) => {
      await add(p, "abc ㅋㅋ"); assert.match(await p.textContent("#say"), /한글 낱말/); await add(p, "김밥"); assert.match(await p.textContent("#say"), /이미/);
      for (const w of ["치킨", "피자", "쌀국수", "된장찌개백반"]) await add(p, w); assert.deepEqual(await team(p), ["김밥", "라면", "떡볶이", "순대", "치킨", "피자", "쌀국수", "된장찌개"]); await add(p, "국밥"); assert.match(await p.textContent("#say"), /8개뿐/);
      for (let i = 0; i < 7; i++) await p.locator("#team .x").first().click(); assert.ok(await p.isDisabled("#go")); await add(p, "국밥"); assert.ok(await p.isEnabled("#go")); await p.reload(); assert.deepEqual(await team(p), ["된장찌개", "국밥"]);
    }),
    scene(b, "train", { width: 390, height: 844 }, async (p) => { await p.locator("#team .t").first().click(); await p.waitForFunction(() => /어제와 오늘/.test(document.querySelector("#say").textContent), null, { timeout: 20000 }); assert.match(await p.locator("#team small").first().textContent(), /20세대/); await p.waitForTimeout(4000); assert.ok(await fits(p)); }),
    scene(b, "link-replays", { width: 1280, height: 800 }, async (p, c) => {
      const r = await race(p); await p.click("#share"); const link = await p.evaluate(() => navigator.clipboard.readText()); const q = await c.newPage(); await q.goto("about:blank"); await q.goto(link); assert.match(await q.textContent("#say"), /친구가/); assert.deepEqual(await race(q), r); const again = await race(q, "#again"); assert.equal(again.ranks.length, 4);
    }),
    scene(b, "last-even-landscape", { width: 844, height: 390 }, async (p) => { await p.check("[name=aim][value=last]"); await p.check('[name=even][value="1"]'); assert.ok(await fits(p)); const r = await race(p); assert.match(r.win, /^꼴찌/); assert.ok(r.ranks.at(-1).includes(r.win.replace("꼴찌 ", ""))); await p.click("#back"); assert.ok(await p.isVisible("#go")); }),
  ]);
  await scene(b, "video", { width: 1280, height: 720 }, async (p) => { await p.locator("#team .t").nth(1).click(); await p.waitForFunction(() => /어제와/.test(document.querySelector("#say").textContent)); await p.waitForTimeout(300); const r = await race(p); const [d] = await Promise.all([p.waitForEvent("download", { timeout: 45000 }), p.click("#video")]); assert.match(d.suggestedFilename(), /글자운동회-.+\.(mp4|webm)$/); const f = await d.path(); assert.ok(fs.statSync(f).size > 2e5); await p.waitForSelector("#result:not([hidden])"); assert.equal(await p.textContent("#winner"), r.win); if (shots) fs.copyFileSync(f, shots + "/lr.video"); });
  await b.close(); process.exit(failed ? 1 : 0);
})();
