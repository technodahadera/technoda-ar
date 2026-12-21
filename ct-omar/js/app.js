import {
  SLICE_COUNT,
  SLICE_META,
  WINDOWS,
  renderSlice,
  renderScout,
  canvasToNormalized,
  hitTestFinding,
  isFindingSlice,
} from "./anatomy.js";
import { ScannerAudio } from "./audio.js";
import { CtScanner } from "./scanner.js";

const DISCLAIMER = "המקרה של עומר הוא מקרה לימודי בדוי לצורכי הוראה בלבד.";

const state = {
  stage: 1,
  team: "",
  q1: false,
  q2: false,
  scanned: false,
  slice: 0,
  windowId: "brain",
  pinMode: false,
  pin: null,
  found: false,
  hintLevel: 0,
  hintPulse: 0,
  answers: { d1: false, d2: false, d3: false, d4: false },
  match: { arm: null, head: null, knee: null },
};

const audio = new ScannerAudio();
let scanner = null;
let sliceCanvas, scoutCanvas;
let hintTimer = 0;

const app = document.getElementById("app");
const progress = document.getElementById("progress");

function teamLabel() {
  return state.team.trim() || "צוות המיון";
}

function setProgress() {
  [...progress.children].forEach((el, i) => {
    el.className = i + 1 < state.stage ? "done" : i + 1 === state.stage ? "now" : "";
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function render() {
  setProgress();
  if (scanner && state.stage !== 2) {
    scanner.destroy();
    scanner = null;
  }
  if (state.stage !== 3) stopHintPulse();
  if (state.stage === 1) renderStage1();
  else if (state.stage === 2) renderStage2();
  else if (state.stage === 3) renderStage3();
  else if (state.stage === 4) renderStage4();
  else renderReport();
  window.scrollTo(0, 0);
}

function renderStage1() {
  app.innerHTML = `
    <section class="panel">
      <span class="kicker">שלב 1 · תיק המקרה והכנה לסריקה</span>
      <h1>עומר בחדר המיון</h1>
      <p class="lead">עומר הגיע למיון אחרי נפילה מאופניים. אתם צוות ההדמיה של חוג רפואה בכירים, ועליכם להחליט איך לבדוק אותו — ואז להפעיל את מכשיר ה־CT של הטכנודע.</p>
      <img class="hero-photo" src="assets/ct-room.jpg" alt="מכשיר ה־CT של טכנודע עם כיסוי הגנטרי פתוח">
      <div class="field">
        <label for="teamNames">שמות חברי הצוות</label>
        <input id="teamNames" maxlength="80" placeholder="אפשר להמשיך גם בלי למלא" value="${escapeHtml(state.team)}">
      </div>
      <div class="injury-grid">
        <article class="injury">
          <span class="tag">נבדק ברנטגן</span>
          <b>כאב חד בזרוע</b>
          <p class="muted">צילום רנטגן כבר בוצע לזרוע. כעת ממתינים לפענוח.</p>
        </article>
        <article class="injury now">
          <span class="tag">צריך CT עכשיו</span>
          <b>סחרחורת אחרי מכה בראש</b>
          <p class="muted">עומר סחרחר אחרי שחבט בראשו. יש לברר אם יש דימום בתוך הגולגולת.</p>
        </article>
        <article class="injury">
          <span class="tag">בהמשך MRI</span>
          <b>ברך נפוחה ו״נעולה״</b>
          <p class="muted">הברך אינה מתיישרת עד הסוף. החשד הוא לפגיעה ברקמה רכה.</p>
        </article>
      </div>
      <p class="disclaimer">${DISCLAIMER}</p>
    </section>

    <section class="panel q-card" id="q1"></section>
    <section class="panel q-card" id="q2" hidden></section>
    <section class="panel" id="toScan" hidden>
      <h2>הצוות מוכן לסריקה</h2>
      <p>עניתם על שאלות ההכנה. עכשיו נפעיל את ה־CT: במציאות רבודה מול המכשיר האמיתי, או בסימולטור אם אין מצלמה.</p>
      <div class="actions">
        <button class="btn" id="goScan" type="button">לשלב 2 · הפעלת ה־CT</button>
      </div>
    </section>
  `;

  document.getElementById("teamNames").addEventListener("input", (e) => {
    state.team = e.target.value;
  });

  mountQuestion(document.getElementById("q1"), {
    title: "שאלה 1 · למה רנטגן אחד לא מספיק לראש?",
    prompt: "מדוע צילום רנטגן דו־ממדי יחיד אינו מספיק כדי לבדוק את ראשו של עומר?",
    options: [
      "כי צילום רנטגן מיועד רק לשיניים, ולא לעצמות הגולגולת.",
      "כי בצילום שטוח שכבות רבות חופפות זו לזו, אין מידע על עומק, ורקמת המוח הרכה כלואה בתוך הגולגולת.",
      "כי רנטגן תמיד מסוכן יותר מ־CT, ולכן אסור לצלם ראש.",
      "כי חייבים להתחיל תמיד ב־MRI, גם כשיש סחרחורת אחרי חבלה.",
    ],
    correct: 1,
    ok: "נכון. ברנטגן רגיל כל השכבות נדחסות לתמונה אחת. אי אפשר לדעת באיזה עומק נמצא ממצא, והמוח הרך מוסתר מאחורי עצם הגולגולת.",
    bad: "עדיין לא. חשבו על פעילות 3 בשיעור: מה קורה כששכבות חופפות, ומה חסר כשאין עומק?",
    onSolved: () => {
      state.q1 = true;
      document.getElementById("q2").hidden = false;
    },
  });

  mountQuestion(document.getElementById("q2"), {
    title: "שאלה 2 · איך CT פותר את הבעיה?",
    prompt: "כיצד סורק CT מתגבר על מגבלת הצילום השטוח?",
    options: [
      "הוא מצלם את הראש במצלמה רגילה מכל הכיוונים, בלי קרני רנטגן.",
      "שפופרת הרנטגן והגלאים מסתובבים 360° סביב המטופל, והמחשב משחזר פרוסות דקות של חתך.",
      "הוא משתמש במגנט חזק בלבד, ולכן אין בו קרינה מייננת.",
      "הוא רק מגדיל את תמונת הרנטגן פי עשרה.",
    ],
    correct: 1,
    ok: "נכון. ב־CT המקור והגלאים סובבים סביב המטופל. המחשב משחזר פרוסות — חתכים דקים — וכך רואים עומק, צד וגובה.",
    bad: "עדיין לא. היזכרו במה שקורה בתוך טבעת ה־CT: סיבוב מלא, ואז שחזור ממוחשב של פרוסות.",
    onSolved: () => {
      state.q2 = true;
      document.getElementById("toScan").hidden = false;
    },
  });

  if (state.q1) document.getElementById("q2").hidden = false;
  if (state.q2) document.getElementById("toScan").hidden = false;
  document.getElementById("goScan")?.addEventListener("click", () => {
    state.team = document.getElementById("teamNames").value;
    state.stage = 2;
    render();
  });
}

function mountQuestion(root, q) {
  root.innerHTML = `
    <h2>${q.title}</h2>
    <p>${q.prompt}</p>
    <div class="opts"></div>
    <p class="feedback" aria-live="polite"></p>
  `;
  const box = root.querySelector(".opts");
  const fb = root.querySelector(".feedback");
  q.options.forEach((text, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "opt";
    btn.textContent = text;
    btn.addEventListener("click", () => {
      if (i === q.correct) {
        [...box.children].forEach((el, j) => {
          el.disabled = true;
          if (j === q.correct) el.classList.add("good");
        });
        fb.className = "feedback ok";
        fb.textContent = q.ok;
        q.onSolved?.();
      } else {
        btn.classList.add("bad");
        btn.disabled = true;
        fb.className = "feedback bad";
        fb.textContent = q.bad;
      }
    });
    box.append(btn);
  });
}

function renderStage2() {
  app.innerHTML = `
    <section class="panel">
      <span class="kicker">שלב 2 · הפעלת ה־CT במציאות רבודה</span>
      <h1>החזירו את המכשיר לחיים</h1>
      <p class="lead">מכשיר ה־CT של הטכנודע כבר אינו זז. כוונו אליו את הטאבלט, יישרו את טבעת הסריקה מול פתח הגנטרי, והפעילו סריקה מדומה של ראשו של עומר.</p>
      <div class="actions">
        <button class="btn" id="startAR" type="button">מצב מציאות רבודה – כוונו אל ה־CT</button>
        <button class="btn secondary" id="startSim" type="button">סימולטור CT ללא מצלמה</button>
      </div>
      <p class="muted" id="modeNote">אם המצלמה תידחה או לא תהיה זמינה, נעבור אוטומטית לסימולטור.</p>
    </section>
    <section class="panel" id="scanPanel" hidden>
      <div class="scan-shell" id="scanShell">
        <video id="cam" playsinline muted autoplay></video>
        <canvas class="layer" id="arOverlay"></canvas>
        <canvas class="layer" id="simCanvas" hidden></canvas>
        <div class="scan-hud">
          <div class="hud-top">
            <div class="chip" id="teleAngle">זווית 0°</div>
            <div class="chip" id="teleRpm">סיבוב 18 סל״ד</div>
            <div class="chip" id="teleSlice">פרוסה 0 מתוך 16</div>
          </div>
          <div class="align-hint" id="alignHint">יישרו את טבעת הסריקה מול פתח ה־CT</div>
          <div class="hud-bottom">
            <div class="mini-wrap">
              <canvas id="miniSlice" width="96" height="96"></canvas>
              <div class="muted" id="miniLabel">תצוגה חיה</div>
            </div>
            <div class="chip" id="scanState">ממתין להפעלה</div>
          </div>
        </div>
      </div>
      <div class="scan-controls">
        <button class="btn warn" id="runScan" type="button">הפעל סריקת CT</button>
        <button class="btn secondary" id="moveBed" type="button">הסע את המיטה פנימה</button>
        <button class="btn ghost" id="muteBtn" type="button">השתקת קול הסורק</button>
        <button class="btn secondary" id="toViewer" type="button" hidden>לשלב 3 · תחנת הרדיולוג</button>
      </div>
    </section>
  `;

  const video = document.getElementById("cam");
  const overlay = document.getElementById("arOverlay");
  const simCanvas = document.getElementById("simCanvas");
  const miniCanvas = document.getElementById("miniSlice");
  const scanPanel = document.getElementById("scanPanel");

  const showMode = (mode, reason) => {
    scanPanel.hidden = false;
    const ar = mode === "ar";
    video.hidden = !ar;
    overlay.hidden = !ar;
    simCanvas.hidden = ar;
    document.getElementById("alignHint").textContent = ar
      ? "יישרו את טבעת הסריקה מול פתח ה־CT"
      : "סימולטור CT · המיטה תיסע אל תוך הטבעת בזמן הסריקה";
    if (reason) document.getElementById("modeNote").textContent = reason;
    scanner?.resize();
  };

  scanner = new CtScanner({
    video, overlay, simCanvas, miniCanvas, audio,
    onModeChange: showMode,
    onTelemetry: (t) => {
      document.getElementById("teleAngle").textContent = `זווית ${Math.round(t.angle)}°`;
      document.getElementById("teleRpm").textContent = `סיבוב ${Math.round(t.rpm)} סל״ד`;
      document.getElementById("teleSlice").textContent = t.slice
        ? `פרוסה ${t.slice} מתוך ${t.total}`
        : "פרוסה 0 מתוך 16";
      document.getElementById("scanState").textContent = t.scanning ? "סורק עכשיו" : (state.scanned ? "הסריקה הושלמה" : "ממתין להפעלה");
      if (t.slice) document.getElementById("miniLabel").textContent = SLICE_META[t.slice - 1].title;
    },
    onComplete: () => {
      state.scanned = true;
      document.getElementById("runScan").disabled = true;
      document.getElementById("moveBed").disabled = true;
      document.getElementById("toViewer").hidden = false;
      document.getElementById("scanState").textContent = "16 מתוך 16 · הסריקה הושלמה";
      audio.beep(true);
    },
  });

  document.getElementById("startAR").addEventListener("click", async () => {
    await audio.unlock();
    await scanner.startAR();
  });
  document.getElementById("startSim").addEventListener("click", async () => {
    await audio.unlock();
    await scanner.startSim();
  });
  const run = async () => {
    if (scanner.mode === "idle") await scanner.startSim("הסימולטור הופעל כדי שאפשר יהיה לסרוק מיד.");
    document.getElementById("runScan").disabled = true;
    document.getElementById("moveBed").disabled = true;
    await scanner.beginScan();
  };
  document.getElementById("runScan").addEventListener("click", run);
  document.getElementById("moveBed").addEventListener("click", run);
  document.getElementById("muteBtn").addEventListener("click", async () => {
    await audio.unlock();
    audio.setMuted(!audio.muted);
    document.getElementById("muteBtn").textContent = audio.muted ? "הפעלת קול הסורק" : "השתקת קול הסורק";
  });
  document.getElementById("toViewer").addEventListener("click", () => {
    state.stage = 3;
    render();
  });

  window.addEventListener("resize", onResize);
}

function onResize() {
  scanner?.resize();
}

function renderStage3() {
  window.removeEventListener("resize", onResize);
  const meta = SLICE_META[state.slice];
  app.innerHTML = `
    <section class="panel">
      <div class="stage3-head">
        <div>
          <span class="kicker">שלב 3 · תחנת העבודה של הרדיולוג</span>
          <h1>16 פרוסות CT של ראש עומר</h1>
        </div>
        <button class="btn ghost hint-btn" id="hintBtnTop" type="button">צריכים רמז?</button>
      </div>
      <p class="lead">גללו בין הפרוסות מבסיס הגולגולת ועד הקודקוד. בתצוגה רדיולוגית מקובלת, צד ימין של עומר מופיע בצד שמאל של המסך. חפשו אזור חריג, ואז סמנו אותו.</p>
      <div class="viewer-layout">
        <div>
          <div class="ct-stage">
            <canvas id="sliceCanvas" width="512" height="512" aria-label="פרוסת CT של ראש עומר"></canvas>
          </div>
          <div class="slice-bar">
            <button class="step-btn" id="prevSlice" type="button" aria-label="פרוסה קודמת">−</button>
            <input id="sliceRange" type="range" min="1" max="16" value="${state.slice + 1}" aria-label="בחירת פרוסה">
            <button class="step-btn" id="nextSlice" type="button" aria-label="פרוסה הבאה">+</button>
          </div>
          <div class="meta-row">
            <span class="chip" id="sliceChip">פרוסה ${state.slice + 1} מתוך 16</span>
            <span class="chip" id="sliceTitle">${meta.title}</span>
            <span class="chip">${WINDOWS[state.windowId].label}</span>
          </div>
          <p class="muted" id="sliceDetail">${meta.detail}</p>
          <div class="actions">
            <button class="btn ${state.windowId === "brain" ? "" : "secondary"}" id="winBrain" type="button">חלון מוח / רקמה רכה</button>
            <button class="btn ${state.windowId === "bone" ? "" : "secondary"}" id="winBone" type="button">חלון עצם</button>
            <button class="btn warn" id="pinBtn" type="button">${state.pinMode ? "מצב סימון פעיל — געו בממצא" : "סמנו את הממצא"}</button>
            <button class="btn ghost hint-btn" id="hintBtn" type="button">צריכים רמז?</button>
          </div>
          <div class="pin-banner" id="pinBanner">${pinMessage()}</div>
          <div class="hint-banner" id="hintBanner" ${state.hintLevel ? "" : "hidden"}>${hintMessage()}</div>
          <div class="legend">
            <span>עצם — לבן בוהק</span>
            <span>אוויר — שחור</span>
            <span>מוח — אפור</span>
            <span>נוזל מוחי־שדרתי — כהה</span>
          </div>
        </div>
        <aside class="panel scout-card">
          <h2>מבט צד – מיקום הפרוסה</h2>
          <canvas id="scoutCanvas" width="280" height="360" aria-label="תרשים צד של ראש עומר עם קו הפרוסה"></canvas>
          <p class="muted">הקו האדום עולה ויורד לאורך ראשו של עומר כשאתם גוללים בין הפרוסות.</p>
          <p class="disclaimer">${DISCLAIMER}</p>
        </aside>
      </div>
      <div class="actions">
        <button class="btn" id="toDiag" type="button" ${state.found ? "" : "disabled"}>לשלב 4 · אבחון וסיכום</button>
      </div>
    </section>
  `;

  sliceCanvas = document.getElementById("sliceCanvas");
  scoutCanvas = document.getElementById("scoutCanvas");
  drawViewer();

  const setSlice = (n) => {
    state.slice = Math.max(0, Math.min(SLICE_COUNT - 1, n));
    document.getElementById("sliceRange").value = String(state.slice + 1);
    document.getElementById("sliceChip").textContent = `פרוסה ${state.slice + 1} מתוך 16`;
    document.getElementById("sliceTitle").textContent = SLICE_META[state.slice].title;
    document.getElementById("sliceDetail").textContent = SLICE_META[state.slice].detail;
    drawViewer();
  };

  document.getElementById("sliceRange").addEventListener("input", (e) => setSlice(Number(e.target.value) - 1));
  document.getElementById("prevSlice").addEventListener("click", () => setSlice(state.slice - 1));
  document.getElementById("nextSlice").addEventListener("click", () => setSlice(state.slice + 1));
  document.getElementById("winBrain").addEventListener("click", () => { state.windowId = "brain"; renderStage3(); });
  document.getElementById("winBone").addEventListener("click", () => { state.windowId = "bone"; renderStage3(); });
  document.getElementById("pinBtn").addEventListener("click", () => {
    state.pinMode = true;
    document.getElementById("pinBtn").textContent = "מצב סימון פעיל — געו בממצא";
    document.getElementById("pinBanner").textContent = "געו בפרוסה, באזור שנראה לכם חריג. אם הפרוסה תקינה, המשיכו לגלול.";
  });
  document.getElementById("hintBtn").addEventListener("click", onHint);
  document.getElementById("hintBtnTop").addEventListener("click", onHint);
  if (state.hintLevel >= 2) startHintPulse();
  sliceCanvas.addEventListener("pointerdown", onPin);
  document.getElementById("toDiag").addEventListener("click", () => {
    if (!state.found) return;
    state.stage = 4;
    render();
  });
}

function pinMessage() {
  if (state.found) {
    return "מצוין! סימנתם את הממצא. בפרוסות 9–12, בצד ימין של עומר, נראה אזור בהיר בצורת סהר צמוד לדופן הפנימית של הגולגולת — ממצא לימודי של דימום סמוך לקרום המוח.";
  }
  if (state.pinMode) return "מצב סימון פעיל: געו ישירות על הפרוסה.";
  return "לחצו «סמנו את הממצא», ואז געו באזור החשוד על אחת הפרוסות.";
}

function hintMessage() {
  if (state.hintLevel >= 2) {
    return "הרמז השני: הטבעת המקווקוות מסמנת את האזור החשוד בצד ימין של עומר (צד שמאל של המסך), סביב פרוסות 9–12. עברו לחלון מוח אם עדיין לא עשיתם זאת, ואז סמנו את האזור הבהיר.";
  }
  if (state.hintLevel === 1) {
    return "רמז ראשון: עברו ל«חלון מוח / רקמה רכה», גללו לפרוסות 9–12, והשוו בין צד שמאל לצד ימין של התמונה. חפשו אזור בהיר ולא־סימטרי צמוד לדופן הפנימית של הגולגולת.";
  }
  return "";
}

function onHint() {
  if (state.hintLevel < 2) state.hintLevel += 1;
  if (state.hintLevel >= 2) {
    if (state.windowId !== "brain") state.windowId = "brain";
    if (state.slice < 8 || state.slice > 11) state.slice = 9;
    startHintPulse();
    renderStage3();
    return;
  }
  const banner = document.getElementById("hintBanner");
  banner.hidden = false;
  banner.textContent = hintMessage();
}

function startHintPulse() {
  stopHintPulse();
  hintTimer = window.setInterval(() => {
    if (state.stage !== 3 || state.hintLevel < 2 || !sliceCanvas) {
      stopHintPulse();
      return;
    }
    state.hintPulse += 0.35;
    drawViewer();
  }, 80);
}

function stopHintPulse() {
  if (hintTimer) {
    clearInterval(hintTimer);
    hintTimer = 0;
  }
}

function drawViewer() {
  renderSlice(sliceCanvas, state.slice, state.windowId, {
    size: 512,
    pin: state.pin && state.pin.slice === state.slice ? state.pin : null,
    hintPulse: state.hintLevel >= 2 ? state.hintPulse : null,
  });
  renderScout(scoutCanvas, state.slice);
}

function onPin(ev) {
  if (!state.pinMode && !state.found) {
    document.getElementById("pinBanner").textContent = "כדי לסמן, לחצו קודם על «סמנו את הממצא».";
    return;
  }
  const { x, y } = canvasToNormalized(sliceCanvas, ev.clientX, ev.clientY);
  const result = hitTestFinding(state.slice, x, y);
  state.pin = { x, y, slice: state.slice, ok: result.hit };
  const banner = document.getElementById("pinBanner");
  if (!result.sliceOk) {
    banner.textContent = "הפרוסה הזו תקינה — המשיכו לגלול בין הפרוסות וחפשו שינוי באזור הרקתי־קודקודי.";
  } else if (!result.hit) {
    banner.textContent = "אתם בפרוסה הנכונה, אבל הסימון רחוק מהאזור הבהיר הצמוד לדופן הפנימית של הגולגולת. נסו שוב ליד הסהר הלבן.";
  } else {
    state.found = true;
    state.pin.ok = true;
    banner.textContent = pinMessage();
    document.getElementById("toDiag").disabled = false;
    audio.beep(true);
  }
  drawViewer();
}

function renderStage4() {
  app.innerHTML = `
    <section class="panel">
      <span class="kicker">שלב 4 · אבחון וחיבור לכל השיעור</span>
      <h1>מה צוות המיון מבין עכשיו?</h1>
      <p class="lead">השתמשו במה שראיתם בפרוסות, וחברו את המקרה של עומר לרנטגן, ל־CT ול־MRI.</p>
    </section>
    <section class="panel" id="d1"></section>
    <section class="panel" id="d2">
      <h2>שאלה 2 · התאמת בדיקה לכל פציעה</h2>
      <p>שבצו לכל פציעה של עומר את שיטת ההדמיה המתאימה ביותר בשלב זה.</p>
      <div class="match-grid" id="matchGrid"></div>
      <p class="feedback" id="matchFb" aria-live="polite"></p>
    </section>
    <section class="panel" id="d3"></section>
    <section class="panel" id="d4"></section>
    <section class="panel" id="toReport" hidden>
      <h2>האבחון הושלם</h2>
      <p>אפשר להפיק את דו״ח צוות המיון.</p>
      <div class="actions">
        <button class="btn" id="openReport" type="button">לדו״ח צוות המיון – סיכום אבחון</button>
      </div>
    </section>
  `;

  mountQuestion(document.getElementById("d1"), {
    title: "שאלה 1 · מה הוסיפו 16 הפרוסות?",
    prompt: "מה הראתה הגלילה בין פרוסות 1–16, שלא ניתן לראות בתמונה שטוחה אחת?",
    options: [
      "רק את צבע העור של עומר ואת צורת הקסדה.",
      "את העומק המדויק, את גובה הממצא לפי מספר הפרוסה, ואת הצד שבו הוא נמצא.",
      "את לחץ הדם ואת חום הגוף של עומר.",
      "את מצב הרצועות בברך, בלי צורך ב־MRI.",
    ],
    correct: 1,
    ok: "נכון. כל פרוסה היא חתך בגובה אחר. כך יודעים באיזו פרוסה הממצא, באיזה צד, ובאיזה עומק ביחס לגולגולת.",
    bad: "עדיין לא. חשבו מה השתנה כשעברתם מפרוסה לפרוסה: גובה, צד ועומק.",
    onSolved: () => { state.answers.d1 = true; maybeReport(); },
  });

  mountMatch();

  mountQuestion(document.getElementById("d3"), {
    title: "שאלה 3 · הצדקה רפואית וקרינה",
    prompt: "CT משתמש בקרינה מייננת, במינון גבוה מצילום רנטגן יחיד. מדוע הבדיקה מוצדקת כאן לראש של עומר, ומדוע לא עושים CT ״רק ליתר ביטחון״ בלי תסמינים?",
    options: [
      "כי CT תמיד עדיף, ולכן כדאי לסרוק כל ילד אחרי כל נפילה, גם בלי תסמינים.",
      "כי יש חבלת ראש עם סחרחורת וחשד לדימום שהרנטגן לא יראה היטב; התועלת עולה על הסיכון. בלי תסמינים אין הצדקה לקרינה מיותרת.",
      "כי CT אינו פולט קרינה כלל, ולכן אין צורך בהצדקה רפואית.",
      "כי אחרי כל חבלה חייבים CT, MRI ורנטגן יחד, בלי קשר לתסמינים.",
    ],
    correct: 1,
    ok: "נכון. הצדקה רפואית פירושה שהמידע הדחוף על הראש שווה את הקרינה. בלי תסמינים או סימני אזהרה לא מסכנים את המטופל רק ״ליתר ביטחון״.",
    bad: "עדיין לא. חברו בין התסמין של עומר לבין מה ש־CT יכול להראות, וזכרו שקרינה דורשת סיבה רפואית.",
    onSolved: () => { state.answers.d3 = true; maybeReport(); },
  });

  mountQuestion(document.getElementById("d4"), {
    title: "שאלה 4 · מה ההמלצה המיידית?",
    prompt: "לפי הסריקה והממצא שסימנתם, מהי ההמלצה המיידית של צוות המיון לעומר?",
    options: [
      "לשחרר את עומר הביתה עם משכך כאבים, כי הסחרחורת תחלוף לבד.",
      "להשאיר את עומר בהשגחה, לערב בדחיפות גורם נוירוכירורגי, ולא לשחרר אותו לפני המשך בירור.",
      "לבצע מיד MRI של הברך, ולדחות את בירור הראש למחר.",
      "לחזור רק על צילום הרנטגן של הזרוע, כי זה הממצא היחיד שחשוב.",
    ],
    correct: 1,
    ok: "נכון. סחרחורת אחרי חבלת ראש יחד עם ממצא דימומי בפרוסות מחייבים השגחה והמשך דחוף — לא שחרור הביתה.",
    bad: "עדיין לא. הממצא בראש דחוף יותר מהזרוע ומהברך כרגע.",
    onSolved: () => { state.answers.d4 = true; maybeReport(); },
  });

  document.getElementById("openReport")?.addEventListener("click", () => {
    state.stage = 5;
    render();
  });
  maybeReport();
}

function mountMatch() {
  const rows = [
    { key: "arm", title: "זרוע כואבת", correct: "xray", why: "רנטגן מהיר ומתאים לעצם, במנת קרינה נמוכה יחסית." },
    { key: "head", title: "פגיעת ראש וסחרחורת", correct: "ct", why: "CT מהיר במיון, ומראה דימום ומוח בתוך הגולגולת." },
    { key: "knee", title: "ברך נפוחה ו״נעולה״", correct: "mri", why: "MRI מיטיב להראות רצועות ורקמות רכות, בלי קרינה מייננת." },
  ];
  const labels = { xray: "רנטגן", ct: "CT", mri: "MRI" };
  const grid = document.getElementById("matchGrid");
  rows.forEach((row) => {
    const wrap = document.createElement("article");
    wrap.className = "match-row";
    wrap.innerHTML = `<h3>${row.title}</h3><div class="match-btns"></div><p class="muted why"></p>`;
    const btns = wrap.querySelector(".match-btns");
    ["xray", "ct", "mri"].forEach((mod) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn secondary";
      b.textContent = labels[mod];
      b.addEventListener("click", () => {
        if (mod === row.correct) {
          state.match[row.key] = mod;
          [...btns.children].forEach((el) => { el.disabled = true; });
          b.classList.remove("secondary");
          wrap.querySelector(".why").textContent = row.why;
          checkMatch();
        } else {
          b.disabled = true;
          document.getElementById("matchFb").className = "feedback bad";
          document.getElementById("matchFb").textContent = "השיבוץ הזה פחות מתאים. חשבו על מהירות, עצם מול רקמה רכה, וקרינה.";
        }
      });
      btns.append(b);
    });
    grid.append(wrap);
  });
}

function checkMatch() {
  if (state.match.arm && state.match.head && state.match.knee) {
    state.answers.d2 = true;
    const fb = document.getElementById("matchFb");
    fb.className = "feedback ok";
    fb.textContent = "כל ההתאמות נכונות: זרוע → רנטגן, ראש → CT, ברך → MRI.";
    maybeReport();
  }
}

function maybeReport() {
  const ready = state.answers.d1 && state.answers.d2 && state.answers.d3 && state.answers.d4;
  const box = document.getElementById("toReport");
  if (box) box.hidden = !ready;
}

function renderReport() {
  app.innerHTML = `
    <section class="panel report">
      <span class="kicker">דו״ח צוות המיון – סיכום אבחון</span>
      <h1>${escapeHtml(teamLabel())}</h1>
      <p class="lead">סיכום תחנת CT · שיעור 14 · חוג רפואה בכירים</p>
      <div class="report-grid">
        <div class="report-item"><b>מטופל לימודי</b><br>עומר, אחרי נפילה מאופניים</div>
        <div class="report-item"><b>סריקה</b><br>${state.scanned ? "הושלמה · 16 פרוסות" : "לא הושלמה"}</div>
        <div class="report-item"><b>ממצא שסומן</b><br>${state.found ? "פרוסות 9–12 · צד ימין של עומר" : "טרם סומן"}</div>
        <div class="report-item"><b>המלצה</b><br>השגחה ובירור נוירוכירורגי דחוף</div>
      </div>
      <h2>עיקרי שיעור 14</h2>
      <ul class="takeaways">
        <li>רנטגן נותן תמונה שטוחה: מצוין לעצם, מוגבל כשצריך עומק ורקמה רכה בתוך הגולגולת.</li>
        <li>CT מסובב מקור וגלאים ומשחזר פרוסות. חלון מוח וחלון עצם מדגישים רקמות שונות.</li>
        <li>MRI מתאים לרקמות רכות כמו רצועות הברך, בלי קרינה מייננת, אך אינו בדיקת הבחירה המהירה בדימום ראש דחוף.</li>
        <li>קרינה מחייבת הצדקה רפואית: בודקים כשיש תסמינים ושאלה קלינית, לא ״רק ליתר ביטחון״.</li>
      </ul>
      <p class="disclaimer">${DISCLAIMER}</p>
      <div class="actions">
        <button class="btn" id="resetBtn" type="button">התחל סריקה חדשה לצוות הבא</button>
      </div>
    </section>
  `;
  document.getElementById("resetBtn").addEventListener("click", resetAll);
}

function resetAll() {
  state.stage = 1;
  state.team = "";
  state.q1 = false;
  state.q2 = false;
  state.scanned = false;
  state.slice = 0;
  state.windowId = "brain";
  state.pinMode = false;
  state.pin = null;
  state.found = false;
  state.hintLevel = 0;
  state.hintPulse = 0;
  stopHintPulse();
  state.answers = { d1: false, d2: false, d3: false, d4: false };
  state.match = { arm: null, head: null, knee: null };
  render();
}

document.getElementById("printBtn").addEventListener("click", () => {
  document.getElementById("printOverlay").hidden = false;
});
document.getElementById("closePrint").addEventListener("click", () => {
  document.getElementById("printOverlay").hidden = true;
});
document.getElementById("doPrint").addEventListener("click", () => window.print());
document.getElementById("printOverlay").addEventListener("click", (e) => {
  if (e.target.id === "printOverlay") e.currentTarget.hidden = true;
});

render();
