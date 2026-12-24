// Small synthesised sounds; silent until the first tap calls on().
const BASE = { broom: 330, shoe: 240, kettle: 660, umbrella: 420, fan: 520, remote: 780 };
export class Sound {
  on() { if (!this.c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.8; this.out.connect(c.destination); this.n = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (this.c.state !== "running") this.c.resume(); }
  mute(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.8; }
  tone(f, t, len, v, type = "triangle", to = f) { const c = this.c; if (!c) return; const o = c.createOscillator(), g = c.createGain(), a = c.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(to, a + len); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + 0.008); g.gain.exponentialRampToValueAtTime(0.0006, a + len); o.connect(g).connect(this.out); o.start(a); o.stop(a + len + 0.02); }
  hiss(t, len, v, f) { const c = this.c; if (!c) return; const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), a = c.currentTime + t; s.buffer = this.n; b.type = "bandpass"; b.frequency.value = f; g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(0.0006, a + len); s.connect(b).connect(g).connect(this.out); s.start(a, Math.random() * 0.5); s.stop(a + len); }
  tap(k) { const f = BASE[k] || 400; this.tone(f * (0.95 + Math.random() * 0.12), 0, 0.12, 0.16, "triangle", f * 0.7); if (k === "kettle") this.tone(f * 2.76, 0, 0.4, 0.05, "sine"); }
  wipe() { this.hiss(0, 0.07, 0.16, 2600 + Math.random() * 900); }
  voice(k, text) { const f = (BASE[k] || 400) * 0.9; [...text].slice(0, 14).forEach((c, i) => c !== " " && this.tone(f * (0.85 + ((c.codePointAt(0) * 7) % 13) / 26), i * 0.062, 0.055, 0.07, "square")); }
  good() { [523, 659, 784].forEach((f, i) => this.tone(f, i * 0.08, 0.22, 0.13)); }
  bad() { this.tone(220, 0, 0.25, 0.14, "triangle", 150); }
  thump() { this.tone(130, 0, 0.22, 0.4, "sine", 55); this.hiss(0, 0.12, 0.25, 500); }
  rise() { for (let i = 0; i < 26; i++) this.tone(180 * 2 ** (i / 9), i * 0.125, 0.16, 0.05 + i * 0.003, "triangle"); this.hiss(3.3, 0.9, 0.6, 1200); [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 3.5 + i * 0.1, 0.9, 0.13)); }
}
