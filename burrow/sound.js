// Synthesised: a low rumble that follows effort, plus short cues. Silent until on() is called from a tap.
export class Sound {
  on() { if (!this.c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.7; this.out.connect(c.destination); this.n = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const o = c.createOscillator(), f = c.createBiquadFilter(); this.hum = c.createGain(); this.osc = o; o.type = "triangle"; o.frequency.value = 58; f.type = "lowpass"; f.frequency.value = 300; this.hum.gain.value = 0.02; o.connect(f).connect(this.hum).connect(this.out); o.start(); } if (this.c.state !== "running") this.c.resume(); }
  mute(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.7; }
  effort(k) { if (!this.c) return; this.osc.frequency.setTargetAtTime(56 + k * 40, this.c.currentTime, 0.08); this.hum.gain.setTargetAtTime(0.018 + k * 0.035, this.c.currentTime, 0.08); }
  tone(f, d, len, v, type = "triangle", to = f) { const c = this.c; if (!c) return; const a = c.currentTime + d, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(to, a + len); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + 0.006); g.gain.exponentialRampToValueAtTime(0.0005, a + len); o.connect(g).connect(this.out); o.start(a); o.stop(a + len + 0.02); }
  hiss(d, len, v, f) { const c = this.c; if (!c) return; const a = c.currentTime + d, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.n; b.type = "bandpass"; b.frequency.value = f; g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(0.0005, a + len); s.connect(b).connect(g).connect(this.out); s.start(a, Math.random() * 0.5); s.stop(a + len); }
  tap() { this.hiss(0, 0.06, 0.25, 700 + Math.random() * 500); this.tone(150, 0, 0.07, 0.12, "square", 90); }
  crack() { const t = performance.now(); if (t - (this.last || 0) < 120) return; this.last = t; this.hiss(0, 0.18, 0.28, 420); this.tone(95, 0, 0.16, 0.25, "sine", 45); }
  buy() { this.tone(520, 0, 0.09, 0.12); this.tone(780, 0.06, 0.1, 0.1); }
  merge(l) { const f = 330 * 2 ** (((l * 2) % 18) / 12); [1, 1.25, 1.5, 2].forEach((k, i) => this.tone(f * k, i * 0.045, 0.2, 0.12)); }
  fanfare() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, i * 0.09, 0.5, 0.14)); }
}
