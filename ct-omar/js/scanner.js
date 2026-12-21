import { renderMiniSlice, SLICE_COUNT } from "./anatomy.js";

const SCAN_MS = 11000;

export class CtScanner {
  constructor({ video, overlay, simCanvas, miniCanvas, audio, onTelemetry, onComplete, onModeChange }) {
    this.video = video;
    this.overlay = overlay;
    this.simCanvas = simCanvas;
    this.miniCanvas = miniCanvas;
    this.audio = audio;
    this.onTelemetry = onTelemetry;
    this.onComplete = onComplete;
    this.onModeChange = onModeChange;
    this.mode = "idle"; // idle | ar | sim
    this.stream = null;
    this.scanning = false;
    this.raf = 0;
    this.angle = 0;
    this.slice = 0;
    this.bed = 0;
    this.startedAt = 0;
    this.lastSlice = 0;
    this.resize = this.resize.bind(this);
    this.loop = this.loop.bind(this);
  }

  async startAR() {
    this.stopTracks();
    if (!navigator.mediaDevices?.getUserMedia) {
      await this.startSim("המצלמה אינה זמינה במכשיר זה. עוברים לסימולטור.");
      return false;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      this.video.srcObject = this.stream;
      this.video.setAttribute("playsinline", "true");
      this.video.muted = true;
      await this.video.play();
      this.mode = "ar";
      this.onModeChange?.(this.mode);
      this.resize();
      this.startLoop();
      return true;
    } catch (err) {
      console.warn("camera", err);
      await this.startSim("לא אושרה גישה למצלמה. עוברים לסימולטור CT ללא מצלמה.");
      return false;
    }
  }

  async startSim(reason) {
    this.stopTracks();
    this.mode = "sim";
    this.onModeChange?.(this.mode, reason);
    this.resize();
    this.startLoop();
    return true;
  }

  startLoop() {
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.loop);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const canvas of [this.overlay, this.simCanvas]) {
      if (!canvas) continue;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(2, Math.round(rect.width * dpr));
      const h = Math.max(2, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }
  }

  async beginScan() {
    if (this.scanning) return;
    await this.audio.unlock();
    this.audio.startHum();
    this.scanning = true;
    this.startedAt = performance.now();
    this.slice = 0;
    this.lastSlice = 0;
    this.bed = 0;
    this.audio.beep(true);
  }

  stopScanVisuals() {
    this.scanning = false;
    this.audio.stopHum();
  }

  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    const dt = 0.016;
    this.angle = (this.angle + (this.scanning ? 220 : 28) * dt) % 360;

    if (this.scanning) {
      const t = Math.min(1, (now - this.startedAt) / SCAN_MS);
      this.bed = Math.min(1, t * 1.35);
      const nextSlice = Math.min(SLICE_COUNT, Math.floor(t * SLICE_COUNT) + (t > 0 ? 1 : 0));
      if (nextSlice !== this.lastSlice && nextSlice > 0) {
        this.slice = nextSlice;
        this.lastSlice = nextSlice;
        this.audio.beep(false);
        if (this.miniCanvas) renderMiniSlice(this.miniCanvas, nextSlice - 1, "brain");
      }
      this.onTelemetry?.({
        angle: this.angle,
        rpm: this.scanning ? 120 : 18,
        slice: this.slice,
        total: SLICE_COUNT,
        scanning: true,
        progress: t,
      });
      if (t >= 1) {
        this.stopScanVisuals();
        this.onComplete?.();
      }
    } else {
      this.onTelemetry?.({
        angle: this.angle,
        rpm: 18,
        slice: this.slice,
        total: SLICE_COUNT,
        scanning: false,
        progress: 0,
      });
    }

    if (this.mode === "ar") this.drawAR();
    if (this.mode === "sim") this.drawSim();
  }

  drawAR() {
    const canvas = this.overlay;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.46;
    const r = Math.min(w, h) * 0.28;

    // Alignment ring
    ctx.save();
    ctx.strokeStyle = this.scanning ? "rgba(61,255,210,.95)" : "rgba(125,255,232,.9)";
    ctx.lineWidth = Math.max(3, w * 0.006);
    ctx.setLineDash(this.scanning ? [] : [14, 10]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(255,255,255,.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // Crosshair
    ctx.strokeStyle = "rgba(125,255,232,.7)";
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.15, cy);
    ctx.lineTo(cx - r * 0.82, cy);
    ctx.moveTo(cx + r * 0.82, cy);
    ctx.lineTo(cx + r * 1.15, cy);
    ctx.moveTo(cx, cy - r * 1.15);
    ctx.lineTo(cx, cy - r * 0.82);
    ctx.moveTo(cx, cy + r * 0.82);
    ctx.lineTo(cx, cy + r * 1.15);
    ctx.stroke();
    ctx.restore();

    this.drawGantry(ctx, cx, cy, r * 1.05, true);
  }

  drawSim() {
    const canvas = this.simCanvas;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#0b1822");
    g.addColorStop(1, "#071018");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Floor grid
    ctx.strokeStyle = "rgba(80,140,160,.12)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const y = h * 0.62 + i * (h * 0.03);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const cx = w * 0.52;
    const cy = h * 0.40;
    const r = Math.min(w, h) * 0.26;

    // Gantry housing
    ctx.fillStyle = "#c5d0d6";
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.55, r * 1.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8ea0aa";
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.38, r * 1.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bore
    ctx.fillStyle = "#0a1218";
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
    ctx.fill();

    this.drawGantry(ctx, cx, cy, r, false);

    // Patient table
    const bedY = h * 0.62;
    const bedX = lerp(w * 0.08, cx - r * 0.15, this.scanning ? this.bed : 0.18);
    ctx.fillStyle = "#d9e2e8";
    roundRect(ctx, bedX, bedY, w * 0.46, h * 0.045, 8);
    ctx.fill();
    ctx.fillStyle = "#9aafb8";
    ctx.fillRect(bedX + w * 0.08, bedY + h * 0.045, w * 0.08, h * 0.10);

    // Phantom head
    const hx = bedX + w * 0.30;
    const hy = bedY - h * 0.01;
    ctx.fillStyle = "#e7c2a4";
    ctx.beginPath();
    ctx.ellipse(hx, hy, w * 0.045, h * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2a211c";
    ctx.beginPath();
    ctx.ellipse(hx - w * 0.012, hy - h * 0.01, w * 0.006, h * 0.008, 0, 0, Math.PI * 2);
    ctx.fill();

    // Monitor
    ctx.fillStyle = "#11181e";
    roundRect(ctx, w * 0.70, h * 0.08, w * 0.22, h * 0.18, 10);
    ctx.fill();
    ctx.fillStyle = "#123a66";
    ctx.fillRect(w * 0.72, h * 0.10, w * 0.18, h * 0.14);
    ctx.fillStyle = "#d7ecff";
    ctx.font = `${Math.round(h * 0.028)}px Rubik, Arial`;
    ctx.textAlign = "center";
    ctx.fillText(this.slice ? `פרוסה ${this.slice}/16` : "CT מוכן", w * 0.81, h * 0.18);
  }

  drawGantry(ctx, cx, cy, r, overlay) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((this.angle * Math.PI) / 180);

    // Rotating ring
    ctx.strokeStyle = overlay ? "rgba(90, 230, 255, .85)" : "#4fd2ff";
    ctx.lineWidth = r * 0.10;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.stroke();

    // X-ray tube housing
    ctx.fillStyle = overlay ? "rgba(255, 210, 90, .92)" : "#f0c14d";
    ctx.beginPath();
    ctx.arc(0, -r * 0.92, r * 0.10, 0, Math.PI * 2);
    ctx.fill();

    // Detector arc
    ctx.strokeStyle = overlay ? "rgba(120, 255, 190, .9)" : "#7dffbe";
    ctx.lineWidth = r * 0.07;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();

    ctx.restore();

    // Fan beam in world space, rotating with angle
    const rad = (this.angle * Math.PI) / 180;
    const tx = cx + Math.sin(rad) * r * 0.92;
    const ty = cy - Math.cos(rad) * r * 0.92;
    ctx.save();
    ctx.globalAlpha = this.scanning ? 0.55 : 0.22;
    const beam = ctx.createRadialGradient(tx, ty, 4, cx, cy, r);
    beam.addColorStop(0, "rgba(255, 230, 120, .95)");
    beam.addColorStop(1, "rgba(80, 220, 255, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.arc(cx, cy, r * 0.70, rad + Math.PI * 0.72, rad + Math.PI * 1.28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  stopTracks() {
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.video) this.video.srcObject = null;
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.stopScanVisuals();
    this.stopTracks();
    this.mode = "idle";
  }
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
