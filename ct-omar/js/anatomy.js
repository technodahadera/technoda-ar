/** Procedural educational axial head-CT dataset (16 slices). Fictional case. */

export const SLICE_COUNT = 16;

export const WINDOWS = {
  brain: { id: "brain", center: 40, width: 80, label: "חלון מוח / רקמה רכה" },
  bone: { id: "bone", center: 420, width: 1800, label: "חלון עצם" },
};

export const SLICE_META = [
  { title: "בסיס הגולגולת", detail: "חור העורף, עצמות הבסיס ותאי המסטואיד" },
  { title: "ארובות העיניים התחתונות", detail: "סינוסים מקסילריים ותחילת הגומה האחורית" },
  { title: "ארובות העיניים", detail: "גלגלי העיניים, תאי האתמואיד והמוח הקטן" },
  { title: "גג הארובות", detail: "אונות רקתיות, גזע המוח והחדר הרביעי" },
  { title: "הגומה האחורית", detail: "המוח הקטן, הגשר ועצמות הסלע" },
  { title: "המוח האמצעי", detail: "אונות רקתיות, המוח האמצעי והמוח הקטן" },
  { title: "תחילת גרעיני הבסיס", detail: "החדר השלישי ואונות הרקה והמצח" },
  { title: "גרעיני הבסיס", detail: "תלמוס, גרעיני בסיס וקרני החדרים הצדיים" },
  { title: "חדרי המוח הצדיים", detail: "גוף החדרים, מגל המוח — אזור הממצא" },
  { title: "מרכז ההמיספרות", detail: "חדרים צדיים וחומר לבן — אזור הממצא" },
  { title: "גובה עליון של החדרים", detail: "המיספרות ומגל המוח — אזור הממצא" },
  { title: "קמור המוח", detail: "קליפת המוח הגבוהה — קצה אזור הממצא" },
  { title: "המיספרות עליונות", detail: "חריצי הקליפה ומגל המוח" },
  { title: "סמוך לקודקוד", detail: "חתך גבוה של שתי ההמיספרות" },
  { title: "קודקוד", detail: "חתך קטן ליד קודקוד הראש" },
  { title: "קודקוד עליון", detail: "קצה עליון של חלל הגולגולת" },
];

const FINDING_SLICES = new Set([8, 9, 10, 11]); // 0-based → slices 9–12

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function noise(x, y) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0);
  const b = hash2(x0 + 1, y0);
  const c = hash2(x0, y0 + 1);
  const d = hash2(x0 + 1, y0 + 1);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
}

function fbm(x, y) {
  return noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;
}

function ellipseR(x, y, cx, cy, rx, ry) {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  return Math.hypot(dx, dy);
}

function headShape(slice) {
  const t = slice / (SLICE_COUNT - 1);
  const rx = lerp(0.62, 0.50, smoothstep(0.72, 1, t)) * lerp(0.92, 1, smoothstep(0, 0.18, t));
  const ry = lerp(0.78, 0.62, smoothstep(0.7, 1, t));
  const cy = lerp(0.06, 0.0, t);
  return { rx, ry, cy, t };
}

function inHead(x, y, shape, scale = 1) {
  return ellipseR(x, y, 0, shape.cy, shape.rx * scale, shape.ry * scale);
}

/** Patient-right hematoma lives on image-left (radiological convention). */
export function findingGeometry(slice) {
  if (!FINDING_SLICES.has(slice)) return null;
  const local = slice - 8; // 0..3 → slices 9–12
  const shape = headShape(slice);
  const innerBone = lerp(0.845, 0.80, smoothstep(0.75, 1, shape.t));
  // Peak boldly on slices 10–11 so the lens jumps out while scrolling.
  const thickness = [0.118, 0.178, 0.168, 0.108][local];
  const rMid = innerBone - thickness * 0.52;
  return {
    cx: -shape.rx * rMid,
    cy: shape.cy + 0.02,
    rx: shape.rx * thickness * 1.15,
    ry: shape.ry * 0.34,
    slice,
    thickness,
    innerBone,
    peak: local === 1 || local === 2,
  };
}

function findingMidlineShift(slice) {
  if (!FINDING_SLICES.has(slice)) return 0;
  return [0.016, 0.034, 0.030, 0.014][slice - 8];
}

export function isFindingSlice(slice) {
  return FINDING_SLICES.has(slice);
}

function sampleHU(x, y, slice) {
  const shape = headShape(slice);
  const t = shape.t;
  const rHead = inHead(x, y, shape, 1);
  if (rHead > 1.02) return -1000;

  const scalp = 0.965;
  const outerBone = 0.93;
  const innerBone = lerp(0.845, 0.80, smoothstep(0.75, 1, t));

  // Scalp / soft tissue outside bone
  if (rHead > outerBone) {
    const n = fbm(x * 8, y * 8);
    return 35 + n * 18;
  }

  // Skull vault / base
  if (rHead > innerBone) {
    let hu = 980 + fbm(x * 18, y * 18) * 220;
    // Mastoid / skull-base air cells
    if (slice <= 3) {
      const leftMastoid = ellipseR(x, y, -shape.rx * 0.72, shape.cy + 0.18, 0.11, 0.13);
      const rightMastoid = ellipseR(x, y, shape.rx * 0.72, shape.cy + 0.18, 0.11, 0.13);
      if ((leftMastoid < 1 || rightMastoid < 1) && hash2(x * 40, y * 40) > 0.55) hu = -700;
    }
    // Foramen magnum opening at skull base
    if (slice === 0) {
      const fm = ellipseR(x, y, 0, shape.cy + 0.28, 0.13, 0.11);
      if (fm < 1) return 18 + fbm(x * 10, y * 10) * 8;
    }
    return hu;
  }

  // Inside cranial cavity / face
  const n = fbm(x * 6.5 + slice, y * 6.5);

  // Orbits and globes (slices 2–4)
  if (slice >= 1 && slice <= 3) {
    const eyeY = shape.cy - 0.34;
    const eyeRx = slice === 1 ? 0.11 : 0.13;
    const leftEye = ellipseR(x, y, -0.20, eyeY, eyeRx, 0.12);
    const rightEye = ellipseR(x, y, 0.20, eyeY, eyeRx, 0.12);
    const leftOrbit = ellipseR(x, y, -0.20, eyeY, 0.16, 0.15);
    const rightOrbit = ellipseR(x, y, 0.20, eyeY, 0.16, 0.15);
    if (leftOrbit < 1 || rightOrbit < 1) {
      if (leftEye < 0.72 || rightEye < 0.72) return 28 + n * 6; // globe
      if (leftEye < 1 || rightEye < 1) return 12;
      return -40; // orbital fat
    }
    // Nasal cavity / ethmoid / maxillary
    if (slice <= 2 && Math.abs(x) < 0.10 && y < shape.cy - 0.18 && y > shape.cy - 0.48) {
      return hash2(x * 30, y * 30) > 0.4 ? -820 : 120;
    }
    if (slice === 1) {
      const leftMax = ellipseR(x, y, -0.22, shape.cy - 0.08, 0.12, 0.10);
      const rightMax = ellipseR(x, y, 0.22, shape.cy - 0.08, 0.12, 0.10);
      if (leftMax < 1 || rightMax < 1) return -860;
    }
  }

  // Sphenoid sinus
  if (slice >= 2 && slice <= 4) {
    const sph = ellipseR(x, y, 0, shape.cy - 0.08, 0.09, 0.07);
    if (sph < 1) return -800;
  }

  // Brain envelope
  const brainScale = lerp(0.80, 0.76, t);
  const rBrain = inHead(x, y, shape, brainScale);
  if (rBrain > 1) {
    // Subarachnoid / bone-brain gap CSF
    return 8 + n * 4;
  }

  // Skull-base bone ridges inside cavity on low slices
  if (slice <= 2) {
    const petrousL = ellipseR(x, y, -0.28, shape.cy + 0.10, 0.16, 0.08);
    const petrousR = ellipseR(x, y, 0.28, shape.cy + 0.10, 0.16, 0.08);
    if ((petrousL < 1 || petrousR < 1) && y > shape.cy) return 1100;
  }

  let hu = 36 + n * 5; // gray-matter baseline

  // White matter slightly darker
  if (rBrain < 0.72) hu = 28 + n * 4;

  // Cortical ribbon slightly brighter + sulci
  if (rBrain > 0.86) {
    const ang = Math.atan2(y - shape.cy, x);
    const gyri = Math.sin(ang * 11 + slice * 0.7) * Math.sin(rBrain * 28);
    hu = 40 + gyri * 6;
    const effaced = FINDING_SLICES.has(slice) && x < -0.04;
    if (gyri < -0.55 && !effaced) hu = 14; // sulcus CSF
  }

  // Falx cerebri — shifts slightly away from the hematoma on slices 9–12
  const midline = findingMidlineShift(slice);
  if (slice >= 6 && Math.abs(x - midline) < 0.012 + (1 - rBrain) * 0.01 && y < shape.cy + 0.35) {
    hu = 62;
  }

  // Cerebellum
  if (slice <= 5) {
    const cereb = ellipseR(x, y, 0, shape.cy + 0.28, lerp(0.28, 0.16, slice / 5), lerp(0.20, 0.12, slice / 5));
    if (cereb < 1) {
      const folia = Math.sin((x * 28) + Math.sin(y * 18) * 2) * 4;
      hu = 38 + folia + n * 3;
    }
  }

  // Brainstem / pons / midbrain
  if (slice >= 3 && slice <= 6) {
    const stem = ellipseR(x, y, 0, shape.cy + 0.10, 0.09, 0.11);
    if (stem < 1) hu = 34 + n * 3;
  }

  // Fourth ventricle
  if (slice >= 3 && slice <= 5) {
    const v4 = ellipseR(x, y, 0, shape.cy + 0.20, 0.035, 0.045);
    if (v4 < 1) hu = 8;
  }

  // Third ventricle
  if (slice >= 6 && slice <= 8) {
    if (Math.abs(x) < 0.018 && Math.abs(y - shape.cy + 0.02) < 0.10) hu = 9;
  }

  // Lateral ventricles — ipsilateral ventricle compresses on finding slices
  if (slice >= 7 && slice <= 11) {
    const shift = findingMidlineShift(slice);
    const spread = slice <= 8 ? 0.10 : 0.08;
    const vRx = slice === 11 ? 0.05 : 0.07;
    const vRy = slice >= 10 ? 0.10 : 0.14;
    const leftScale = FINDING_SLICES.has(slice) ? 0.62 : 1;
    const lv = ellipseR(x, y, -spread + shift, shape.cy - 0.02, vRx * leftScale, vRy * leftScale);
    const rv = ellipseR(x, y, spread + shift, shape.cy - 0.02, vRx, vRy);
    if (lv < 1 || rv < 1) hu = 8;
    // frontal horns a bit more anterior on mid slices
    if (slice >= 7 && slice <= 9) {
      const fhL = ellipseR(x, y, -0.07 + shift, shape.cy - 0.16, 0.045 * leftScale, 0.07);
      const fhR = ellipseR(x, y, 0.07 + shift, shape.cy - 0.16, 0.045, 0.07);
      if (fhL < 1 || fhR < 1) hu = 8;
    }
  }

  // Basal ganglia / thalami slightly denser
  if (slice >= 6 && slice <= 8) {
    const bgL = ellipseR(x, y, -0.13, shape.cy + 0.02, 0.08, 0.10);
    const bgR = ellipseR(x, y, 0.13, shape.cy + 0.02, 0.08, 0.10);
    const thalL = ellipseR(x, y, -0.07, shape.cy + 0.04, 0.05, 0.07);
    const thalR = ellipseR(x, y, 0.07, shape.cy + 0.04, 0.05, 0.07);
    if (bgL < 1 || bgR < 1 || thalL < 1 || thalR < 1) hu = 40 + n * 2;
  }

  // Temporal lobes on mid-low slices
  if (slice >= 3 && slice <= 7) {
    const tL = ellipseR(x, y, -0.34, shape.cy + 0.06, 0.14, 0.16);
    const tR = ellipseR(x, y, 0.34, shape.cy + 0.06, 0.14, 0.16);
    if (tL < 1 || tR < 1) hu = Math.min(hu, 35 + n * 4);
  }

  // High vertex: smaller brain, more sulci
  if (slice >= 13) {
    const ang = Math.atan2(y - shape.cy, x);
    if (Math.sin(ang * 9 + slice) < -0.35 && rBrain > 0.7) hu = 16;
  }

  // Educational hematoma: bright biconvex/crescent lens along the inner table, patient right
  const finding = findingGeometry(slice);
  if (finding) {
    const yMid = shape.cy + 0.02;
    const ySpan = finding.peak ? 0.36 : 0.30;
    const sector = x < -0.08 && Math.abs(y - yMid) < ySpan;
    if (sector) {
      const taper = 1 - Math.min(1, Math.abs(y - yMid) / ySpan);
      const lens = Math.pow(Math.max(0, taper), 0.72);
      const localThickness = finding.thickness * (0.28 + 0.72 * lens);
      const innerLimit = finding.innerBone - localThickness;
      const edemaLimit = innerLimit - (finding.peak ? 0.055 : 0.040);

      if (rHead <= finding.innerBone + 0.006 && rHead >= innerLimit && lens > 0.08) {
        const depth = (rHead - innerLimit) / Math.max(0.001, localThickness);
        // Acute blood: bright white / light gray on brain window
        hu = 78 + lens * 22 + depth * 10;
      } else if (rHead < innerLimit && rHead >= edemaLimit && lens > 0.12) {
        // Subtle dark edema rim just medial to the clot
        const fade = (innerLimit - rHead) / Math.max(0.001, innerLimit - edemaLimit);
        hu = lerp(hu, 16 + fade * 6, 0.78 * lens);
      }
    }
  }

  return hu;
}

function windowToGray(hu, win) {
  const low = win.center - win.width / 2;
  const high = win.center + win.width / 2;
  if (hu <= low) return 0;
  if (hu >= high) return 255;
  return Math.round(((hu - low) / win.width) * 255);
}

const sliceCache = new Map();

function rasterizeSlice(slice, windowId, size) {
  const key = `${slice}|${windowId}|${size}`;
  const hit = sliceCache.get(key);
  if (hit) return hit;
  const img = new ImageData(size, size);
  const data = img.data;
  const win = WINDOWS[windowId] || WINDOWS.brain;
  const cx = size / 2;
  const cy = size / 2;
  const scale = size * 0.46;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px - cx) / scale;
      const y = (py - cy) / scale;
      let hu = sampleHU(x, y, slice);
      hu += (hash2(px * 0.37, py * 0.41 + slice) - 0.5) * (windowId === "bone" ? 28 : 7);
      const g = windowToGray(hu, win);
      const i = (py * size + px) * 4;
      data[i] = g;
      data[i + 1] = g;
      data[i + 2] = g;
      data[i + 3] = 255;
    }
  }
  sliceCache.set(key, img);
  return img;
}

export function renderSlice(canvas, slice, windowId = "brain", opts = {}) {
  const size = opts.size || canvas.width || 512;
  if (canvas.width !== size) canvas.width = size;
  if (canvas.height !== size) canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.putImageData(rasterizeSlice(slice, windowId, size), 0, 0);

  // Radiological laterality markers
  ctx.save();
  ctx.font = `700 ${Math.round(size * 0.045)}px Rubik, Arial, sans-serif`;
  ctx.fillStyle = "#7dffe8";
  ctx.textAlign = "center";
  ctx.fillText("ימין", size * 0.08, size * 0.08);
  ctx.fillText("שמאל", size * 0.92, size * 0.08);
  ctx.restore();

  if (opts.hintPulse != null && isFindingSlice(slice)) {
    drawHintRing(ctx, slice, size, opts.hintPulse);
  }
  if (opts.pin) {
    drawPin(ctx, opts.pin.x * size, opts.pin.y * size, size, opts.pin.ok);
  }
  return canvas;
}

function drawHintRing(ctx, slice, size, pulse) {
  const finding = findingGeometry(slice);
  if (!finding) return;
  const scale = size * 0.46;
  const x = size / 2 + finding.cx * scale;
  const y = size / 2 + finding.cy * scale;
  const rx = Math.max(18, finding.rx * scale * 1.55);
  const ry = Math.max(28, finding.ry * scale * 1.35);
  const glow = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(pulse));
  ctx.save();
  ctx.strokeStyle = `rgba(255, 214, 90, ${glow})`;
  ctx.lineWidth = Math.max(2.5, size * 0.008);
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPin(ctx, x, y, size, ok) {
  ctx.save();
  ctx.strokeStyle = ok ? "#3dffb0" : "#ffb020";
  ctx.fillStyle = ok ? "rgba(61,255,176,.25)" : "rgba(255,176,32,.22)";
  ctx.lineWidth = Math.max(2, size * 0.008);
  ctx.beginPath();
  ctx.arc(x, y, size * 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - size * 0.06);
  ctx.lineTo(x, y + size * 0.06);
  ctx.moveTo(x - size * 0.06, y);
  ctx.lineTo(x + size * 0.06, y);
  ctx.stroke();
  ctx.restore();
}

export function canvasToNormalized(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) / rect.width,
    y: (clientY - rect.top) / rect.height,
  };
}

export function hitTestFinding(slice, nx, ny, canvasSize = 512) {
  const finding = findingGeometry(slice);
  if (!finding) return { sliceOk: false, hit: false };
  const scale = canvasSize * 0.46;
  const cx = canvasSize / 2;
  const cy = canvasSize / 2;
  const x = (nx * canvasSize - cx) / scale;
  const y = (ny * canvasSize - cy) / scale;
  const d = ellipseR(x, y, finding.cx, finding.cy, finding.rx * 2.15, finding.ry * 1.85);
  return { sliceOk: true, hit: d < 1 && x < -0.06, finding };
}

export function renderScout(canvas, slice) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#071018";
  ctx.fillRect(0, 0, w, h);

  // Side-view head silhouette (facing image right / anterior to the right in RTL scout is ok as educational)
  ctx.save();
  ctx.translate(w * 0.50, h * 0.52);
  ctx.scale(w * 0.38, h * 0.42);

  ctx.fillStyle = "#1b2a33";
  ctx.beginPath();
  ctx.ellipse(0.02, -0.05, 0.62, 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  // Face profile hint
  ctx.fillStyle = "#243844";
  ctx.beginPath();
  ctx.moveTo(0.42, -0.18);
  ctx.quadraticCurveTo(0.72, -0.05, 0.58, 0.12);
  ctx.quadraticCurveTo(0.50, 0.22, 0.34, 0.18);
  ctx.closePath();
  ctx.fill();

  // Neck
  ctx.fillStyle = "#1b2a33";
  ctx.fillRect(-0.18, 0.62, 0.32, 0.28);

  // Brain cavity
  ctx.fillStyle = "#2d4654";
  ctx.beginPath();
  ctx.ellipse(0.0, -0.08, 0.46, 0.58, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Slice stack ticks + live cut line (slice 1 at bottom of head, 16 at vertex)
  const top = h * 0.12;
  const bot = h * 0.78;
  const y = bot - ((slice + 0.5) / SLICE_COUNT) * (bot - top);

  ctx.strokeStyle = "rgba(125,255,232,.18)";
  ctx.lineWidth = 1;
  for (let i = 0; i < SLICE_COUNT; i++) {
    const yy = bot - ((i + 0.5) / SLICE_COUNT) * (bot - top);
    ctx.beginPath();
    ctx.moveTo(w * 0.16, yy);
    ctx.lineTo(w * 0.84, yy);
    ctx.stroke();
  }

  ctx.strokeStyle = "#ff3b4a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.10, y);
  ctx.lineTo(w * 0.90, y);
  ctx.stroke();

  ctx.fillStyle = "#ff8a94";
  ctx.font = `700 ${Math.max(12, Math.round(w * 0.065))}px Rubik, Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("קודקוד", w * 0.50, top - 8);
  ctx.fillText("בסיס", w * 0.50, Math.min(h - 10, bot + 22));

  ctx.fillStyle = "#ffd0d4";
  ctx.textAlign = "left";
  ctx.fillText(`פרוסה ${slice + 1}`, 10, Math.max(18, y - 8));
}

export function renderMiniSlice(canvas, slice, windowId = "brain") {
  renderSlice(canvas, slice, windowId, { size: canvas.width || 96 });
}
