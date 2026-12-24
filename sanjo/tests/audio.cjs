// Renders every rhythm offline in Chromium and measures the sound: level, clipping, tuning, per-instrument balance.
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); let bad = 0;
  await p.goto(process.argv[2] || "http://localhost:8099/");
  const r = await p.evaluate(async () => {
    const S = await import("./score.js"), Y = await import("./synth.js"), out = { songs: [], tune: [], inst: {} };
    const level = (d) => { let pk = 0, sq = 0, nan = 0; for (const x of d) { if (x !== x) nan++; pk = Math.max(pk, Math.abs(x)); sq += x * x; } return { peak: +pk.toFixed(3), rms: +(10 * Math.log10(sq / d.length + 1e-12)).toFixed(1), nan }; };
    for (const jd of Object.keys(S.JANGDAN)) for (const season of ["spring", "winter"]) { const s = S.randomSong(5, { jd, season, mode: "gyemyeon" }); const a = await Y.renderSong(s, S.compose(s), 44100); out.songs.push([jd, season, +a.duration.toFixed(1), level(a.getChannelData(0))]); }
    const s = S.randomSong(5), ev = S.compose(s);
    for (const i of ["gayageum", "geomungo", "daegeum", "janggu", "jing", "chime", "sogeum", "none"]) { const a = await Y.renderSong(s, ev.filter((e) => e.inst === i), 44100); out.inst[i] = level(a.getChannelData(0)); }
    for (let m = 38; m < 76; m += 3) { const f = 440 * 2 ** ((m - 69) / 12), sr = 48000, d = Y.pluck(sr, f, 1.2, { tone: 0.42, decay: 4, pick: 0.17, seed: m }), o = 9600, n = 24000;
      const ac = (l) => { let v = 0; for (let i = 0; i < n; i++) v += d[o + i] * d[o + i + l]; return v; }; const c = Math.round(sr / f); let best = c, bv = -1e9; for (let l = c - 6; l <= c + 6; l++) { const v = ac(l); if (v > bv) { bv = v; best = l; } }
      const [x, y, z] = [ac(best - 1), bv, ac(best + 1)], lag = best + (x - z) / (2 * (x - 2 * y + z)); out.tune.push([m, +(1200 * Math.log2(sr / lag / f)).toFixed(1)]); }
    return out;
  });
  console.log(JSON.stringify(r, null, 0).replace(/\],\[/g, "],\n["));
  for (const [jd, , , l] of r.songs) if (l.nan || l.peak > 0.99 || l.rms < -32) { bad++; console.log("BAD level", jd, l); }
  for (const [m, c] of r.tune) if (Math.abs(c) > 6) { bad++; console.log("BAD tuning", m, c); }
  await b.close(); process.exit(bad ? 1 : 0);
})();
