// Every instrument is computed here; there are no recorded samples.
import { JANGDAN, duration, rng } from "./score.js";

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// Karplus-Strong plucked string with a fractional delay. `tone` 0..1 is the brightness of the pluck.
export function pluck(sr, freq, secs, { tone, decay, pick, seed }) {
  const r = rng(seed), n = Math.floor(sr * secs), out = new Float32Array(n);
  const period = sr / freq - 0.5, L = Math.floor(period), frac = period - L, line = new Float32Array(L);
  let lp = 0;
  for (let i = 0; i < L; i++) { lp += (r() * 2 - 1 - lp) * tone; line[i] = lp; }
  const at = Math.max(1, Math.floor(L * pick)), exc = line.slice();        // comb from the plucking point
  for (let i = 0; i < L; i++) line[i] = exc[i] - 0.85 * exc[(i + at) % L];
  const loss = 0.001 ** (1 / (freq * decay)), c = (1 - frac) / (1 + frac);
  let p = 0, prev = 0, apX = 0, apY = 0, peak = 0;
  for (let i = 0; i < n; i++) {
    const x = line[p], avg = (x + prev) * 0.5 * loss; prev = x;
    const y = c * (avg - apY) + apX; apX = avg; apY = y;
    line[p] = y; p = (p + 1) % L;
    out[i] = x; peak = Math.max(peak, Math.abs(x));
  }
  const fade = Math.floor(sr * 0.05);
  for (let i = 0; i < n; i++) out[i] = (out[i] / (peak || 1)) * Math.min(1, i / (sr * 0.0012), (n - i) / fade);
  return out;
}

// One-pole filtered noise + a decaying sine that glides down: enough for both heads of a janggu.
function drum(sr, secs, { f0, f1, glide, ring, body, noise, nDecay, lo, hi, seed }) {
  const r = rng(seed), n = Math.floor(sr * secs), out = new Float32Array(n);
  let ph = 0, a = 0, b = 0;
  const ka = 1 - Math.exp((-2 * Math.PI * hi) / sr), kb = 1 - Math.exp((-2 * Math.PI * lo) / sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr, w = r() * 2 - 1;
    ph += (2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t / glide))) / sr;
    a += (w - a) * ka; b += (a - b) * kb;
    out[i] = (Math.sin(ph) + 0.35 * Math.sin(ph * 1.59) * Math.exp(-t / (ring * 0.4))) * body * Math.exp(-t / ring) + (a - b) * noise * Math.exp(-t / nDecay);
    out[i] *= Math.min(1, t / 0.0008, (secs - t) / 0.02);
  }
  return out;
}
function mix(sr, secs, parts) {
  const out = new Float32Array(Math.floor(sr * secs));
  for (const [buf, at, g] of parts) { const o = Math.floor(at * sr); for (let i = 0; i < buf.length && i + o < out.length; i++) out[i + o] += buf[i] * g; }
  return out;
}
function metal(sr, secs, partials, swell = 0) {
  const n = Math.floor(sr * secs), out = new Float32Array(n);
  for (const [f, g, d] of partials) for (let i = 0; i < n; i++) {
    const t = i / sr;
    out[i] += Math.sin(2 * Math.PI * f * (t + swell * (1 - Math.exp(-t * 1.6)) / 200)) * g * Math.exp(-t / d) * Math.min(1, t / (swell ? 0.03 : 0.002), (secs - t) / 0.1);
  }
  return out;
}

function ambience(sr, season) {
  const secs = 12, n = sr * secs, out = new Float32Array(n), r = rng(season.length * 991);
  let a = 0, b = 0;
  const noise = (cut, low, gain) => {
    const ka = 1 - Math.exp((-2 * Math.PI * cut) / sr), kb = 1 - Math.exp((-2 * Math.PI * low) / sr);
    for (let i = 0; i < n; i++) { a += (r() * 2 - 1 - a) * ka; b += (a - b) * kb; out[i] += (a - b) * gain(i / n); }
  };
  const w = (u, k, p) => 0.5 + 0.5 * Math.sin(2 * Math.PI * (k * u + p));     // whole cycles, so the loop is seamless
  if (season === "winter") noise(620, 180, (u) => 0.5 * (0.25 + w(u, 2, 0.1) * w(u, 3, 0.4)));
  if (season === "summer") {
    noise(5200, 700, (u) => 0.09 + 0.03 * w(u, 1, 0));
    for (let k = 0; k < 260; k++) { const at = Math.floor(r() * (n - 3000)), f = 900 + r() * 1800, g = 0.05 * r(); for (let i = 0; i < 1400; i++) out[at + i] += Math.sin((2 * Math.PI * f * i) / sr) * g * Math.exp(-i / 220); }
  }
  if (season === "autumn") {
    noise(500, 150, (u) => 0.12 * w(u, 1, 0.3));
    for (const [f, rate, g, p] of [[4300, 22, 0.018, 0], [3650, 17, 0.013, 0.4]])
      for (let i = 0; i < n; i++) { const t = i / sr; out[i] += Math.sin(2 * Math.PI * f * t) * g * Math.max(0, Math.sin(2 * Math.PI * rate * t)) * (w(t / secs, 6, p) > 0.45 ? 1 : 0) * w(t / secs, 6, p); }
  }
  if (season === "spring") {
    noise(700, 200, (u) => 0.08 * w(u, 1, 0));
    for (let k = 0; k < 9; k++) {
      let at = r() * (secs - 1.4); const f = 2300 + r() * 1500, m = 2 + Math.floor(r() * 4), up = r() < 0.5 ? 1 : -1;
      for (let j = 0; j < m; j++, at += 0.13 + r() * 0.06) for (let i = 0, L = sr * 0.09; i < L; i++) out[Math.floor(at * sr) + i] += Math.sin(2 * Math.PI * (f * (i / sr) + up * 2600 * (i / sr) ** 2)) * 0.045 * Math.sin((Math.PI * i) / L);
    }
  }
  const x = Math.floor(sr * 0.2);
  for (let i = 0; i < x; i++) { out[i] *= i / x; out[n - 1 - i] *= i / x; }
  return out;
}

export class Synth {
  constructor(ctx, out = ctx.destination) {
    this.ctx = ctx; this.cache = new Map();
    const sr = ctx.sampleRate, comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.2;
    this.master = ctx.createGain(); this.master.gain.value = 0.85;
    this.master.connect(comp).connect(out); this.output = comp;
    const ir = ctx.createBuffer(2, sr * 2.8, sr);                             // hall: decaying, darkening noise
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c), r = rng(77 + c); let lp = 0;
      for (let i = 0; i < d.length; i++) { const t = i / d.length; lp += (r() * 2 - 1 - lp) * (0.55 * (1 - t) ** 2 + 0.05); d[i] = lp * (1 - t) ** 3.2 * Math.min(1, i / 500); }
    }
    this.verb = ctx.createConvolver(); this.verb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.9; this.verb.connect(wet).connect(this.master);
    this.voices = this.bus();
  }
  // A bus groups one performance so it can be silenced at once.
  bus() {
    const dry = this.ctx.createGain(), send = this.ctx.createGain();
    dry.connect(this.master); send.connect(this.verb);
    return { dry, send, stop: (at = this.ctx.currentTime) => { for (const g of [dry, send]) { g.gain.setValueAtTime(1, at); g.gain.linearRampToValueAtTime(0, at + 0.12); } setTimeout(() => { dry.disconnect(); send.disconnect(); }, 400); } };
  }
  buffer(key, make) {
    if (!this.cache.has(key)) {
      const data = make(this.ctx.sampleRate), b = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate);
      b.copyToChannel(data, 0); this.cache.set(key, b);
    }
    return this.cache.get(key);
  }
  warm() { for (let m = 38; m < 76; m++) if ([0, 2, 3, 5, 7, 9, 10].includes((m - 38) % 12)) { if (m >= 50) this.string("gayageum", m); if (m < 56) this.string("geomungo", m); } }
  string(inst, midi) {
    return this.buffer(inst + midi, (sr) => inst === "gayageum"
      ? pluck(sr, hz(midi), 3.2, { tone: 0.42, decay: 4.6 - (midi - 50) * 0.07, pick: 0.17, seed: midi })
      : mix(sr, 2.6, [[pluck(sr, hz(midi), 2.6, { tone: 0.2, decay: 3.4, pick: 0.09, seed: midi }), 0, 1],
        [drum(sr, 0.09, { f0: 190, f1: 150, glide: 0.02, ring: 0.02, body: 0.3, noise: 0.9, nDecay: 0.012, lo: 500, hi: 2600, seed: midi }), 0, 0.5]]));
  }
  janggu(hit) {
    return this.buffer("j" + hit, (sr) => {
      const kung = () => drum(sr, 0.7, { f0: 128, f1: 74, glide: 0.035, ring: 0.17, body: 0.95, noise: 0.5, nDecay: 0.02, lo: 60, hi: 500, seed: 5 });
      const deok = () => drum(sr, 0.22, { f0: 420, f1: 335, glide: 0.02, ring: 0.035, body: 0.35, noise: 1.5, nDecay: 0.022, lo: 700, hi: 4200, seed: 9 });
      if (hit === "kung") return kung();
      if (hit === "deok") return deok();
      if (hit === "deong") return mix(sr, 0.7, [[kung(), 0, 0.95], [deok(), 0.004, 0.8]]);
      if (hit === "gideok") return mix(sr, 0.4, [[deok(), 0, 0.35], [deok(), 0.065, 0.95]]);
      return mix(sr, 0.5, [0, 0.085, 0.155, 0.212, 0.262].map((t, k) => [deok(), t, 0.5 - k * 0.075]));
    });
  }
  shot(bus, buffer, t, { gain, wet, pan = 0, rate }) {
    const c = this.ctx, src = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), w = c.createGain();
    src.buffer = buffer; g.gain.value = gain; p.pan.value = pan; w.gain.value = wet;
    src.connect(g).connect(p); p.connect(bus.dry); p.connect(w).connect(bus.send);
    if (rate) src.playbackRate.setValueCurveAtTime(rate.curve, t, rate.secs);
    src.start(t);
    return src;
  }
  // Pitch gestures of the left hand, as a playback-rate curve.
  bend(orn, len) {
    if (!orn) return null;
    const secs = Math.max(0.3, Math.min(len, 2.4)), n = 96, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * secs, swell = Math.max(0, Math.min(1, (t - 0.14) / 0.3)) * Math.max(0, 1 - Math.max(0, t - secs + 0.35) / 0.35);
      let cents = 0;
      if (orn === "shake") cents = 46 * swell * Math.sin(2 * Math.PI * 4.7 * (t - 0.14));
      if (orn === "break") cents = 110 * (t < 0.1 ? 1 : Math.exp(-(t - 0.1) / 0.045));
      if (orn === "scoop") cents = -160 * Math.exp(-t / 0.05);
      curve[i] = 2 ** (cents / 1200);
    }
    return { curve, secs };
  }
  daegeum(bus, e, t, step) {
    const c = this.ctx, osc = c.createOscillator(), g = c.createGain(), len = e.len * step, end = t + len;
    if (!this.wave) this.wave = c.createPeriodicWave(new Float32Array(8), new Float32Array([0, 1, 0.42, 0.3, 0.1, 0.07, 0.03, 0.015]));
    osc.setPeriodicWave(this.wave);
    const small = e.inst === "sogeum";
    e.points.forEach((p, i) => {
      const at = t + p.s * step, f = hz(p.midi);
      if (i) osc.frequency.setTargetAtTime(f, at, 0.055); else { osc.frequency.setValueAtTime(f * 0.955, t); osc.frequency.setTargetAtTime(f, t, 0.05); }
    });
    const lfo = c.createOscillator(), depth = c.createGain(); lfo.frequency.value = 4.9;
    depth.gain.setValueAtTime(0, t); depth.gain.setTargetAtTime(small ? 4 : 9, t + Math.min(0.5, len * 0.4), 0.4);
    lfo.connect(depth).connect(osc.frequency);
    const noise = c.createBufferSource(), band = c.createBiquadFilter(), ng = c.createGain();
    noise.buffer = this.buffer("breath", (sr) => { const r = rng(3), a = new Float32Array(sr * 2); for (let i = 0; i < a.length; i++) a[i] = r() * 2 - 1; return a; });
    noise.loop = true; band.type = "bandpass"; band.Q.value = 2.2; band.frequency.value = hz(e.points[0].midi) * 2.1; ng.gain.value = 0.16;
    noise.connect(band).connect(ng).connect(g);
    // The buzzing membrane: driven overtones, only when blown hard.
    const drive = c.createWaveShaper(), hp = c.createBiquadFilter(), bg = c.createGain();
    if (!this.curve) this.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 7));
    drive.curve = this.curve; hp.type = "highpass"; hp.frequency.value = 2400;
    bg.gain.setValueAtTime(0.02, t); bg.gain.linearRampToValueAtTime(small ? 0.02 : 0.13, t + len * 0.6); bg.gain.linearRampToValueAtTime(0.02, end);
    osc.connect(g); osc.connect(drive).connect(hp).connect(bg).connect(g);
    const v = e.vel * (small ? 0.06 : 0.13), at = Math.min(0.16, len * 0.3), rel = Math.min(0.3, len * 0.3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.75, t + at); g.gain.linearRampToValueAtTime(v, Math.max(t + at, t + len * 0.6)); g.gain.setValueAtTime(v, end - rel); g.gain.linearRampToValueAtTime(0, end);
    const pan = c.createStereoPanner(), w = c.createGain(); pan.pan.value = small ? 0.3 : -0.28; w.gain.value = 0.55;
    g.connect(pan); pan.connect(bus.dry); pan.connect(w).connect(bus.send);
    for (const n of [osc, lfo, noise]) { n.start(t); n.stop(end + 0.02); }
  }
  play(e, t, step, bus = this.voices) {
    const pan = ((e.u ?? 0.5) - 0.5) * 0.5;
    switch (e.inst) {
      case "gayageum": return this.shot(bus, this.string("gayageum", e.midi), t, { gain: 0.5 * e.vel, wet: 0.32, pan, rate: this.bend(e.orn, e.len * step) });
      case "geomungo": return this.shot(bus, this.string("geomungo", e.midi), t, { gain: 0.6 * e.vel, wet: 0.2, pan: 0.22 });
      case "janggu": return this.shot(bus, this.janggu(e.hit), t, { gain: 0.36 * e.vel, wet: 0.14, pan: -0.08 });
      case "jing": return this.shot(bus, this.buffer("jing", (sr) => metal(sr, 6, [[98, 0.5, 2.6], [147.5, 0.3, 2], [196.8, 0.28, 1.7], [271, 0.16, 1.1], [352, 0.1, 0.8], [447, 0.06, 0.5]], 1.4)), t, { gain: 0.3 * e.vel, wet: 0.4 });
      case "chime": return [0, 0.31, 0.52].forEach((d, k) => this.shot(bus, this.buffer("chime" + k, (sr) => metal(sr, 3, [[1870 * (1 + k * 0.12), 0.5, 0.9], [4410 * (1 + k * 0.12), 0.22, 0.4], [7630, 0.08, 0.15]])), t + d, { gain: 0.13 * e.vel * (1 - k * 0.25), wet: 0.6, pan }));
      case "daegeum": return this.daegeum(bus, e, t, step);
      case "sogeum": return this.daegeum(bus, { ...e, points: [{ s: 0, midi: e.midi }] }, t, step);
    }
  }
  startAmbience(season, bus, t, stopAt) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = this.buffer("amb" + season, (sr) => ambience(sr, season)); s.loop = true;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 1.5);
    if (stopAt) { g.gain.setValueAtTime(0.5, stopAt - 2.5); g.gain.linearRampToValueAtTime(0, stopAt); }
    s.connect(g).connect(bus.dry); s.start(t); if (stopAt) s.stop(stopAt);
    return s;
  }
}

export const TAIL = 3;
export async function renderSong(song, events, sr = 44100) {
  const T = duration(song), Off = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  const ctx = new Off(2, Math.ceil((T + TAIL) * sr), sr), syn = new Synth(ctx), step = JANGDAN[song.jd].step;
  syn.startAmbience(song.season, syn.voices, 0, T + TAIL);
  for (const e of events) syn.play(e, 0.05 + e.s * step, step);
  return ctx.startRendering();
}
export function wav(buf) {
  const n = buf.length, ch = buf.numberOfChannels, v = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, "RIFF"); v.setUint32(4, 36 + n * ch * 2, true); s(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, n * ch * 2, true);
  const d = Array.from({ length: ch }, (_, c) => buf.getChannelData(c));
  for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < ch; c++, o += 2) v.setInt16(o, Math.max(-1, Math.min(1, d[c][i])) * 32767, true);
  return new Blob([v.buffer], { type: "audio/wav" });
}
