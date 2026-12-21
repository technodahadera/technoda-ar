/** Subtle synthesized CT scanner hum + slice beeps. */

export class ScannerAudio {
  constructor() {
    this.ctx = null;
    this.hum = null;
    this.gain = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    return this.ctx;
  }

  async unlock() {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      try { await ctx.resume(); } catch { /* ignore */ }
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.gain) this.gain.gain.value = muted ? 0 : 0.045;
  }

  startHum() {
    const ctx = this.ensure();
    if (!ctx || this.hum) return;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = 78;
    osc2.type = "sine";
    osc2.frequency.value = 156;
    gain.gain.value = this.muted ? 0 : 0.045;
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc2.start();
    this.hum = { osc, osc2 };
    this.gain = gain;
  }

  stopHum() {
    if (!this.hum) return;
    try { this.hum.osc.stop(); this.hum.osc2.stop(); } catch { /* ignore */ }
    this.hum = null;
    this.gain = null;
  }

  beep(high = false) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = high ? 980 : 720;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.13);
  }
}
