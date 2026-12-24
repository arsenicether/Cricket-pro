import { useEffect, useRef } from "react";


/* All markup for the tracker lives in one string and gets mounted into a
   single container div. Every id/class is prefixed with "bt" so nothing
   here can collide with ids/classes used elsewhere in the app. */
const MARKUP = `
<style>
.bt-app{
  --bt-bg:#0B0F14; --bt-panel:#121820; --bt-panel2:#0F1620; --bt-border:#232B35;
  --bt-text:#EAF1F7; --bt-dim:#7C8A99; --bt-cyan:#00E5FF; --bt-amber:#FFB020;
  --bt-lime:#7CFF6B; --bt-danger:#FF5C5C;
  --bt-font-ui:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
  --bt-font-mono:"SF Mono","Roboto Mono",Consolas,monospace;
  position:relative; width:100%; max-width:560px; margin:0 auto;
  height:min(82vh,700px); border-radius:16px; overflow:hidden; background:#000;
  font-family:var(--bt-font-ui); color:var(--bt-text);
}
.bt-app, .bt-app *{ box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
.bt-app #bt-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000;}
.bt-app #bt-overlay{position:absolute;inset:0;width:100%;height:100%;touch-action:none;}
.bt-app #bt-idleScreen{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:28px;text-align:center;background:radial-gradient(circle at 50% 30%,#101923,var(--bt-bg));}
.bt-app #bt-idleScreen h1{font-size:20px;letter-spacing:.02em;margin:0;}
.bt-app .bt-eyebrow{font-family:var(--bt-font-mono);font-size:11px;letter-spacing:.18em;color:var(--bt-cyan);text-transform:uppercase;}
.bt-app #bt-idleScreen p{color:var(--bt-dim);font-size:13.5px;line-height:1.5;max-width:320px;margin:0;}
.bt-app #bt-camError{color:var(--bt-danger);font-size:12.5px;max-width:300px;display:none;}
.bt-app .bt-btn{font-family:var(--bt-font-ui);font-weight:600;font-size:13.5px;border-radius:10px;border:1px solid var(--bt-border);background:var(--bt-panel);color:var(--bt-text);padding:11px 16px;cursor:pointer;}
.bt-app .bt-btn:active{transform:scale(.97);}
.bt-app .bt-primary{background:var(--bt-cyan);color:#00232A;border-color:var(--bt-cyan);}
.bt-app .bt-warn{background:var(--bt-amber);color:#2A1B00;border-color:var(--bt-amber);}
.bt-app .bt-ghost{background:transparent;}
.bt-app .bt-small{padding:7px 11px;font-size:12px;border-radius:8px;}
.bt-app #bt-hud{position:absolute;top:0;left:0;right:0;display:flex;justify-content:space-between;align-items:flex-start;padding:10px 10px 0;pointer-events:none;}
.bt-app .bt-chip{pointer-events:auto;background:rgba(10,14,18,.72);backdrop-filter:blur(6px);border:1px solid var(--bt-border);border-radius:10px;padding:7px 11px;font-family:var(--bt-font-mono);font-size:11.5px;color:var(--bt-text);}
.bt-app .bt-chip .bt-label{color:var(--bt-dim);font-size:9px;letter-spacing:.12em;text-transform:uppercase;display:block;margin-bottom:2px;}
.bt-app .bt-chip .bt-val{font-size:14px;font-weight:700;}
.bt-app .bt-chip .bt-val.bt-cyan{color:var(--bt-cyan);}
.bt-app #bt-topRight{display:flex;gap:8px;pointer-events:auto;}
.bt-app .bt-iconBtn{width:32px;height:32px;border-radius:50%;background:rgba(10,14,18,.72);border:1px solid var(--bt-border);color:var(--bt-text);font-size:14px;display:flex;align-items:center;justify-content:center;cursor:pointer;}
.bt-app #bt-hintBar{position:absolute;left:0;right:0;top:58px;display:flex;justify-content:center;pointer-events:none;}
.bt-app #bt-hintBar .bt-txt{background:rgba(10,14,18,.72);border:1px solid var(--bt-border);border-radius:20px;padding:7px 14px;font-size:12px;color:var(--bt-text);max-width:88%;text-align:center;}
.bt-app #bt-bottomBar{position:absolute;left:0;right:0;bottom:0;padding:0 12px 14px;display:flex;flex-direction:column;gap:9px;align-items:center;}
.bt-app #bt-controls{display:flex;gap:9px;justify-content:center;flex-wrap:wrap;}
.bt-app #bt-ballDots{display:flex;gap:6px;}
.bt-app .bt-dot{width:8px;height:8px;border-radius:50%;background:var(--bt-border);border:1px solid var(--bt-dim);}
.bt-app .bt-dot.bt-done{background:var(--bt-cyan);border-color:var(--bt-cyan);}
.bt-app #bt-debugPip{position:absolute;left:10px;bottom:150px;width:110px;border:1px solid var(--bt-border);border-radius:8px;overflow:hidden;display:none;box-shadow:0 4px 16px rgba(0,0,0,.5);}
.bt-app #bt-debugPip canvas{width:100%;display:block;}
.bt-app #bt-calibConfirm{position:absolute;left:0;right:0;bottom:96px;display:none;justify-content:center;}
.bt-app #bt-panel{position:absolute;inset:0;background:rgba(6,9,12,.88);backdrop-filter:blur(4px);display:none;align-items:flex-end;z-index:20;}
.bt-app #bt-panel.bt-show{display:flex;}
.bt-app #bt-panelCard{width:100%;max-height:88%;overflow-y:auto;background:var(--bt-panel);border-top:1px solid var(--bt-border);border-radius:16px 16px 0 0;padding:16px 16px 20px;}
.bt-app #bt-panelCard h2{margin:0 0 12px;font-size:15px;}
.bt-app #bt-panelCard h3{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--bt-dim);margin:16px 0 8px;}
.bt-app #bt-panelCard label{font-size:12.5px;color:var(--bt-dim);display:block;margin-bottom:6px;}
.bt-app #bt-panelCard input[type=number]{width:100%;background:var(--bt-panel2);border:1px solid var(--bt-border);color:var(--bt-text);border-radius:8px;padding:8px 10px;font-family:var(--bt-font-mono);font-size:13px;margin-bottom:10px;}
.bt-app #bt-panelCard input[type=range]{width:100%;}
.bt-app .bt-colorSwatches{display:flex;gap:8px;margin-bottom:10px;}
.bt-app .bt-swatch{flex:1;padding:9px 6px;border-radius:8px;border:1px solid var(--bt-border);text-align:center;font-size:11.5px;cursor:pointer;background:var(--bt-panel2);}
.bt-app .bt-swatch b{display:block;width:16px;height:16px;border-radius:50%;margin:0 auto 6px;}
.bt-app .bt-closeRow{display:flex;justify-content:flex-end;margin-bottom:2px;}
.bt-app #bt-summaryScreen{position:absolute;inset:0;background:var(--bt-bg);z-index:15;display:none;flex-direction:column;padding:14px 14px 16px;}
.bt-app #bt-summaryScreen.bt-show{display:flex;}
.bt-app #bt-summaryScreen h2{margin:0 0 4px;font-size:17px;}
.bt-app #bt-summaryScreen .bt-sub{color:var(--bt-dim);font-size:12px;margin-bottom:10px;}
.bt-app #bt-mapWrap{background:#0E2B14;border:1px solid #1D4A26;border-radius:12px;padding:8px;margin-bottom:12px;}
.bt-app #bt-pitchMap{width:100%;display:block;}
.bt-app #bt-ballList{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:8px;}
.bt-app .bt-ballRow{display:flex;align-items:center;gap:10px;background:var(--bt-panel);border:1px solid var(--bt-border);border-radius:10px;padding:9px 11px;}
.bt-app .bt-ballRow .bt-num{width:24px;height:24px;border-radius:50%;background:var(--bt-panel2);border:1px solid var(--bt-border);display:flex;align-items:center;justify-content:center;font-family:var(--bt-font-mono);font-size:11px;flex-shrink:0;}
.bt-app .bt-ballRow .bt-meta{flex:1;}
.bt-app .bt-ballRow .bt-len{font-size:12.5px;font-weight:600;}
.bt-app .bt-ballRow .bt-metaSub{font-size:10.5px;color:var(--bt-dim);}
.bt-app .bt-ballRow .bt-spd{font-family:var(--bt-font-mono);font-size:15px;font-weight:700;color:var(--bt-cyan);text-align:right;}
.bt-app .bt-ballRow .bt-spd span{display:block;font-size:9px;color:var(--bt-dim);font-weight:400;}
.bt-app #bt-summaryActions{display:flex;gap:10px;margin-top:10px;}
.bt-app #bt-summaryActions .bt-btn{flex:1;}
</style>

<div id="bt-stage">
  <video id="bt-video" playsinline muted></video>
  <canvas id="bt-overlay"></canvas>

  <div id="bt-idleScreen">
    <span class="bt-eyebrow">CricketPro</span>
    <h1>Ball Tracking Camera</h1>
    <p>Tracks the ball live, draws its flight path, estimates speed, and marks where every ball in the over pitches. Works best side-on to the pitch, ball contrasting against the background, good light.</p>
    <button class="bt-btn bt-primary" id="bt-startCamBtn">Start Camera</button>
    <div id="bt-camError"></div>
  </div>

  <div id="bt-hud" style="display:none;">
    <div class="bt-chip"><span class="bt-label">Over</span><span class="bt-val" id="bt-ballCountVal">Ball 1/6</span></div>
    <div id="bt-topRight">
      <div class="bt-chip"><span class="bt-label">Speed</span><span class="bt-val bt-cyan" id="bt-speedVal">– km/h</span></div>
      <div class="bt-iconBtn" id="bt-settingsBtn">⚙</div>
    </div>
  </div>

  <div id="bt-hintBar"><div class="bt-txt" id="bt-hintTxt"></div></div>
  <div id="bt-debugPip"><canvas id="bt-pipCanvas" width="200" height="112"></canvas></div>
  <div id="bt-calibConfirm"><button class="bt-btn bt-primary" id="bt-confirmCalibBtn">Confirm distance points</button></div>

  <div id="bt-bottomBar">
    <div id="bt-ballDots"></div>
    <div id="bt-controls"></div>
  </div>
</div>

<div id="bt-panel">
  <div id="bt-panelCard">
    <div class="bt-closeRow"><button class="bt-btn bt-small bt-ghost" id="bt-closePanelBtn">Close ✕</button></div>
    <h2>Setup &amp; Calibration</h2>
    <h3>Ball colour</h3>
    <div class="bt-colorSwatches">
      <div class="bt-swatch" data-preset="red"><b style="background:#B3251A;"></b>Red ball</div>
      <div class="bt-swatch" data-preset="white"><b style="background:#F2F2F2;border:1px solid #999;"></b>White ball</div>
      <div class="bt-swatch" data-preset="pink"><b style="background:#FF6FA0;"></b>Pink ball</div>
    </div>
    <button class="bt-btn bt-small" id="bt-tapCalibColorBtn" style="width:100%;margin-bottom:6px;">Tap the ball on screen instead ›</button>
    <div style="font-size:11px;color:var(--bt-dim);margin-bottom:6px;">Tapping the actual ball under your lighting usually detects far better than a preset.</div>
    <h3>Detection sensitivity</h3>
    <input type="range" id="bt-sensSlider" min="8" max="45" defaultValue="22">
    <div style="font-size:10.5px;color:var(--bt-dim);margin-bottom:4px;">Lower = stricter match. Higher = looser.</div>
    <label style="margin-top:8px;"><input type="checkbox" id="bt-debugToggle" /> Show detection mask (debug)</label>
    <label style="margin-top:8px;"><input type="checkbox" id="bt-aiToggle" /> Use AI ball detection (beta)</label>
    <h3>Distance calibration</h3>
    <label htmlFor="bt-pitchLenInput">Reference distance (metres)</label>
    <input type="number" id="bt-pitchLenInput" defaultValue="20.12" step="0.01" />
    <button class="bt-btn bt-small" id="bt-startCalibDistBtn" style="width:100%;">Set two points on screen ›</button>
    <div style="font-size:11px;color:var(--bt-dim);margin-top:6px;">Default is a full pitch (stumps-to-stumps). Speed &amp; length readings need this set once per camera position.</div>
    <h3>Camera</h3>
    <button class="bt-btn bt-small" id="bt-switchCamBtn" style="width:100%;">Switch camera</button>
  </div>
</div>

<div id="bt-summaryScreen">
  <h2>Over Summary</h2>
  <div class="bt-sub" id="bt-summarySub">6 balls tracked</div>
  <div id="bt-mapWrap"><canvas id="bt-pitchMap" width="600" height="220"></canvas></div>
  <div id="bt-ballList"></div>
  <div id="bt-summaryActions">
    <button class="bt-btn bt-ghost" id="bt-exportBtn">Export JSON</button>
    <button class="bt-btn bt-primary" id="bt-newOverBtn">New Over</button>
  </div>
</div>
`;

function BallTracker() {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    root.innerHTML = MARKUP;

    /* ---- everything below is scoped to this component's own DOM only ---- */
    const $ = (id) => root.querySelector("#" + id);

    const S = {
      appState: "idle",
      video: $("bt-video"),
      overlay: $("bt-overlay"),
      octx: null,
      stream: null,
      facingMode: "environment",
      dpr: Math.max(1, window.devicePixelRatio || 1),
      displayW: 0, displayH: 0,
      crop: { sx: 0, sy: 0, sw: 0, sh: 0 },
      aw: 200, ah: 112,
      actx: null, acanvas: null,
      target: null,
      tol: 22,
      debug: false,
      
      scalePxPerM: null,
      calibPts: [],
      calibLine: null,
      pitchLenM: 20.12,
      trajectory: [],
      speedSamples: [],
      currentSpeed: 0, peakSpeed: 0,
      bounce: null, bounceMarked: false,
      lastDetectAt: 0, lastAnalysisAt: 0,
      over: { balls: [] }, ballIndex: 0, maxBalls: 6,
      awaitingAutoEnd: false,
    };

    const PRESETS = {
      red: { h: 6, sMin: 0.45, vMin: 0.25 },
      white: { h: 0, sMin: 0.0, vMin: 0.75, achromatic: true },
      pink: { h: 335, sMin: 0.30, vMin: 0.45 },
    };

    const idleScreen = $("bt-idleScreen"), hud = $("bt-hud"), hintBar = $("bt-hintBar"), hintTxt = $("bt-hintTxt");
    const controls = $("bt-controls"), ballDots = $("bt-ballDots");
    const panel = $("bt-panel"), summaryScreen = $("bt-summaryScreen");
    const debugPip = $("bt-debugPip"), pipCanvas = $("bt-pipCanvas");
    const calibConfirm = $("bt-calibConfirm");
    const ballCountVal = $("bt-ballCountVal"), speedVal = $("bt-speedVal");
    const camError = $("bt-camError");

    S.acanvas = document.createElement("canvas");
    S.acanvas.width = S.aw; S.acanvas.height = S.ah;
    S.actx = S.acanvas.getContext("2d", { willReadFrequently: true });
    S.octx = S.overlay.getContext("2d");
    pipCanvas.width = S.aw; pipCanvas.height = S.ah;
    const pctx = pipCanvas.getContext("2d");

    function resizeCanvases() {
      const rect = root.getBoundingClientRect();
      S.displayW = rect.width; S.displayH = rect.height;
      S.overlay.width = S.displayW * S.dpr; S.overlay.height = S.displayH * S.dpr;
      S.overlay.style.width = S.displayW + "px"; S.overlay.style.height = S.displayH + "px";
      S.octx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      computeCrop();
    }
    function onResize() { resizeCanvases(); }
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);

    function computeCrop() {
      const vw = S.video.videoWidth, vh = S.video.videoHeight;
      if (!vw || !vh || !S.displayW) return;
      const scale = Math.max(S.displayW / vw, S.displayH / vh);
      const renderedW = vw * scale, renderedH = vh * scale;
      const offX = (renderedW - S.displayW) / 2 / scale;
      const offY = (renderedH - S.displayH) / 2 / scale;
      S.crop = { sx: offX, sy: offY, sw: S.displayW / scale, sh: S.displayH / scale };
    }

    async function startCamera() {
      try {
        if (S.stream) S.stream.getTracks().forEach((t) => t.stop());
        S.stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: S.facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        S.video.srcObject = S.stream;
        S.video.muted = true;
        await S.video.play();
        await new Promise((res) => {
          if (S.video.readyState >= 2) return res();
          S.video.onloadedmetadata = () => res();
        });
        resizeCanvases();
        idleScreen.style.display = "none";
        hud.style.display = "flex";
        S.appState = "live";
        setHint("Set your reference distance, then calibrate the ball colour.");
        renderControls();
        requestAnimationFrame(loop);
      } catch (err) {
        camError.style.display = "block";
        camError.textContent =
          "Could not access the camera (" + err.message + "). This page must be opened over HTTPS or localhost.";
      }
    }
    function switchCamera() {
      S.facingMode = S.facingMode === "environment" ? "user" : "environment";
      startCamera();
    }

    function rgbToHsv(r, g, b) {
      r /= 255; g /= 255; b /= 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      let h = 0;
      if (d !== 0) {
        if (max === r) h = 60 * (((g - b) / d) % 6);
        else if (max === g) h = 60 * ((b - r) / d + 2);
        else h = 60 * ((r - g) / d + 4);
      }
      if (h < 0) h += 360;
      const s = max === 0 ? 0 : d / max;
      const v = max;
      return { h, s, v };
    }
    function hueDiff(a, b) { const d = Math.abs(a - b); return Math.min(d, 360 - d); }

    function displayToAnalysis(dx, dy) { return { x: (dx / S.displayW) * S.aw, y: (dy / S.displayH) * S.ah }; }
    function analysisToDisplay(ax, ay) { return { x: (ax / S.aw) * S.displayW, y: (ay / S.ah) * S.displayH }; }
    function videoToDisplay(vx, vy) {
      return {
        x: ((vx - S.crop.sx) / S.crop.sw) * S.displayW,
        y: ((vy - S.crop.sy) / S.crop.sh) * S.displayH,
      };
    }

    function sampleColorAt(displayX, displayY) {
      S.actx.drawImage(S.video, S.crop.sx, S.crop.sy, S.crop.sw, S.crop.sh, 0, 0, S.aw, S.ah);
      const { x, y } = displayToAnalysis(displayX, displayY);
      const cx = Math.round(x), cy = Math.round(y);
      const box = 4;
      const data = S.actx.getImageData(Math.max(0, cx - box), Math.max(0, cy - box), box * 2, box * 2).data;
      let rs = 0, gs = 0, bs = 0, n = 0;
      for (let i = 0; i < data.length; i += 4) { rs += data[i]; gs += data[i + 1]; bs += data[i + 2]; n++; }
      if (n === 0) return;
      const hsv = rgbToHsv(rs / n, gs / n, bs / n);
      S.target = { h: hsv.h, sMin: Math.max(0, hsv.s - 0.22), vMin: Math.max(0, hsv.v - 0.30), achromatic: hsv.s < 0.15 };
      setHint("Ball colour set. Tap \"I'm ready\" to start tracking your first delivery.");
      S.appState = "ready";
      renderControls();
    }

    function beginDistanceCalib() {
      S.appState = "calibDist";
      S.calibPts = [];
      panel.classList.remove("bt-show");
      setHint("Tap the far end of the pitch, then the near end (batting crease).");
      calibConfirm.style.display = "none";
      renderControls();
    }
    function handleCalibTap(dx, dy) {
      S.calibPts.push({ x: dx, y: dy });
      if (S.calibPts.length === 2) calibConfirm.style.display = "flex";
    }
    function confirmDistanceCalib() {
      const [a, b] = S.calibPts;
      const pxDist = Math.hypot(b.x - a.x, b.y - a.y);
      S.pitchLenM = parseFloat($("bt-pitchLenInput").value) || 20.12;
      S.scalePxPerM = pxDist / S.pitchLenM;
      S.calibLine = { a, b };
      calibConfirm.style.display = "none";
      S.appState = "live";
      setHint("Distance set. Now calibrate the ball colour (⚙ menu).");
      renderControls();
    }

    function armForNextBall() {
      S.trajectory = []; S.speedSamples = []; S.currentSpeed = 0; S.peakSpeed = 0;
      S.bounce = null; S.bounceMarked = false; S.awaitingAutoEnd = false;
      S.appState = "tracking";
      setHint("Tracking… bowl the ball. Path draws live; bounce is marked automatically.");
      speedVal.textContent = "– km/h";
      renderControls();
    }
    function finalizeBall() {
      if (S.trajectory.length >= 2) {
        const lenInfo = classifyLength(S.bounce);
        S.over.balls.push({
          number: S.ballIndex + 1,
          trajectory: S.trajectory.slice(),
          peakSpeedKmh: Math.round(S.peakSpeed * 10) / 10,
          bounce: S.bounce ? { x: S.bounce.x, y: S.bounce.y } : null,
          length: lenInfo,
        });
        S.ballIndex++;
      }
      S.trajectory = []; S.bounce = null; S.bounceMarked = false;
      updateBallDots();
      if (S.ballIndex >= S.maxBalls) {
        showSummary();
      } else {
        S.appState = "ready";
        setHint("Ball saved. Tap \"I'm ready\" for the next delivery.");
        renderControls();
      }
    }
    function classifyLength(bounce) {
      if (!bounce || !S.calibLine || !S.scalePxPerM) return null;
      const { a, b } = S.calibLine;
      const vx = b.x - a.x, vy = b.y - a.y;
      const len2 = vx * vx + vy * vy || 1;
      const t = ((bounce.x - a.x) * vx + (bounce.y - a.y) * vy) / len2;
      const distFromNearM = (1 - t) * S.pitchLenM;
      let label;
      if (distFromNearM < 1.5) label = "Yorker / Full toss";
      else if (distFromNearM < 4) label = "Full";
      else if (distFromNearM < 7) label = "Good length";
      else if (distFromNearM < 9) label = "Short of a good length";
      else label = "Short / Bouncer";
      return { label, approxM: Math.round(distFromNearM * 10) / 10 };
    }

    let rafId = null;
    function loop(ts) {
      rafId = requestAnimationFrame(loop);
      if (!S.video.videoWidth) return;
      if (S.appState === "tracking") {
        if (S.useAI && S.aiModel) {
          if (!S.aiBusy) runAIDetection(ts);
        } else if (ts - S.lastAnalysisAt > 45) {
          S.lastAnalysisAt = ts;
          analyzeFrame(ts);
        }
      }
      draw();
    }

    function analyzeFrame(ts) {
      if (!S.target) return;
      S.actx.drawImage(S.video, S.crop.sx, S.crop.sy, S.crop.sw, S.crop.sh, 0, 0, S.aw, S.ah);
      const img = S.actx.getImageData(0, 0, S.aw, S.ah);
      const data = img.data;
      const step = 2;
      let sumX = 0, sumY = 0, count = 0;
      let debugData = S.debug ? new Uint8ClampedArray(data.length) : null;

      for (let y = 0; y < S.ah; y += step) {
        for (let x = 0; x < S.aw; x += step) {
          const i = (y * S.aw + x) * 4;
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const hsv = rgbToHsv(r, g, b);
          let match;
          if (S.target.achromatic) {
            match = hsv.v >= S.target.vMin && hsv.s < 0.25;
          } else {
            match = hueDiff(hsv.h, S.target.h) <= S.tol && hsv.s >= S.target.sMin && hsv.v >= S.target.vMin;
          }
          if (match) { sumX += x; sumY += y; count++; }
          if (debugData) {
            const i2 = i;
            debugData[i2] = match ? 255 : r * 0.25;
            debugData[i2 + 1] = match ? 0 : g * 0.25;
            debugData[i2 + 2] = match ? 255 : b * 0.25;
            debugData[i2 + 3] = 255;
          }
        }
      }
      if (S.debug) {
        const dimg = new ImageData(debugData, S.aw, S.ah);
        pctx.putImageData(dimg, 0, 0);
      }

      const totalCells = (S.aw / step) * (S.ah / step);
      const minCells = 2, maxCells = totalCells * 0.10;
      let validMatch = count >= minCells && count <= maxCells;
      let ax, ay, d;
      if (validMatch) {
        ax = sumX / count; ay = sumY / count;
        d = analysisToDisplay(ax, ay);
        if (S.trajectory.length > 0) {
          const last = S.trajectory[S.trajectory.length - 1];
          const jumpPx = Math.hypot(d.x - last.x, d.y - last.y);
          const maxJumpPx = Math.max(S.displayW, S.displayH) * 0.35;
          if (jumpPx > maxJumpPx) validMatch = false;
        }
      }
      if (validMatch) {
        S.trajectory.push({ x: d.x, y: d.y, t: ts });
        if (S.trajectory.length > 60) S.trajectory.shift();
        S.lastDetectAt = ts;
        S.awaitingAutoEnd = false;
        updateSpeed();
        checkBounce();
      } else if (S.trajectory.length >= 3 && ts - S.lastDetectAt > 900 && !S.awaitingAutoEnd) {
        S.awaitingAutoEnd = true;
        setTimeout(() => { if (S.appState === "tracking") finalizeBall(); }, 250);
      }
    }

    async function runAIDetection(ts) {
      S.aiBusy = true;
      try {
        const preds = await S.aiModel.detect(S.video);
        const balls = preds.filter((p) => p.class === "sports ball");
        if (balls.length > 0) {
          const best = balls.reduce((a, b) => (b.score > a.score ? b : a));
          const [vx, vy, vw, vh] = best.bbox;
          const d = videoToDisplay(vx + vw / 2, vy + vh / 2);
          const now = performance.now();
          S.trajectory.push({ x: d.x, y: d.y, t: now });
          if (S.trajectory.length > 60) S.trajectory.shift();
          S.lastDetectAt = now;
          S.awaitingAutoEnd = false;
          updateSpeed();
          checkBounce();
        } else if (S.trajectory.length >= 3 && ts - S.lastDetectAt > 900 && !S.awaitingAutoEnd) {
          S.awaitingAutoEnd = true;
          setTimeout(() => { if (S.appState === "tracking") finalizeBall(); }, 250);
        }
      } catch (e) { /* skip this frame on error */ }
      S.aiBusy = false;
    }

    function updateSpeed() {
      const n = S.trajectory.length;
      if (n < 2 || !S.scalePxPerM) return;
      const a = S.trajectory[n - 2], b = S.trajectory[n - 1];
      const dt = (b.t - a.t) / 1000;
      if (dt <= 0) return;
      const pxDist = Math.hypot(b.x - a.x, b.y - a.y);
      const kmh = (pxDist / S.scalePxPerM / dt) * 3.6;
      if (kmh > 3 && kmh < 250) {
        S.speedSamples.push(kmh);
        if (S.speedSamples.length > 6) S.speedSamples.shift();
        S.currentSpeed = S.speedSamples.reduce((a2, b2) => a2 + b2, 0) / S.speedSamples.length;
        S.peakSpeed = Math.max(S.peakSpeed, S.currentSpeed);
        speedVal.textContent = Math.round(S.currentSpeed) + " km/h";
      }
    }
    function checkBounce() {
      if (S.bounceMarked) return;
      const n = S.trajectory.length;
      if (n < 6) return;
      const p = S.trajectory.slice(-6).map((pt) => pt.y);
      const wasDown = p[1] > p[0] && p[2] > p[1] && p[3] > p[2];
      const nowUp = p[5] < p[4] && p[4] < p[3];
      if (wasDown && nowUp) {
        const peakPt = S.trajectory[n - 3];
        S.bounce = { x: peakPt.x, y: peakPt.y, t: peakPt.t };
        S.bounceMarked = true;
      }
    }
    function manualBounceTap(dx, dy) {
      S.bounce = { x: dx, y: dy, t: performance.now() };
      S.bounceMarked = true;
    }

    function draw() {
      const ctx = S.octx;
      ctx.clearRect(0, 0, S.displayW, S.displayH);
      ctx.strokeStyle = "rgba(0,229,255,0.35)"; ctx.lineWidth = 2;
      const m = 16, L = 24;
      [[m, m, 1, 1], [S.displayW - m, m, -1, 1], [m, S.displayH - m, 1, -1], [S.displayW - m, S.displayH - m, -1, -1]].forEach(([x, y, dx, dy]) => {
        ctx.beginPath(); ctx.moveTo(x, y + L * dy); ctx.lineTo(x, y); ctx.lineTo(x + L * dx, y); ctx.stroke();
      });

      if (S.appState === "calibDist") {
        S.calibPts.forEach((p, i) => {
          ctx.fillStyle = "#FFB020"; ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill();
          ctx.font = "11px -apple-system, sans-serif"; ctx.fillStyle = "#EAF1F7";
          ctx.fillText(i === 0 ? "FAR" : "NEAR", p.x + 10, p.y - 10);
        });
        if (S.calibPts.length === 2) {
          ctx.strokeStyle = "#FFB020"; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
          ctx.beginPath(); ctx.moveTo(S.calibPts[0].x, S.calibPts[0].y); ctx.lineTo(S.calibPts[1].x, S.calibPts[1].y); ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      if (S.trajectory.length > 1) {
        ctx.strokeStyle = "#00E5FF"; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.shadowColor = "rgba(0,229,255,0.6)"; ctx.shadowBlur = 8;
        ctx.beginPath();
        S.trajectory.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke(); ctx.shadowBlur = 0;
        const last = S.trajectory[S.trajectory.length - 1];
        ctx.fillStyle = "#00E5FF"; ctx.beginPath(); ctx.arc(last.x, last.y, 6, 0, Math.PI * 2); ctx.fill();
      }
      if (S.bounce) {
        ctx.strokeStyle = "#FFB020"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(S.bounce.x, S.bounce.y, 12, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(S.bounce.x - 16, S.bounce.y); ctx.lineTo(S.bounce.x + 16, S.bounce.y); ctx.stroke();
      }
    }

    function setHint(msg) { hintTxt.textContent = msg; hintBar.style.display = msg ? "flex" : "none"; }

    function renderControls() {
      controls.innerHTML = "";
      const add = (label, cls, fn) => {
        const b = document.createElement("button");
        b.className = "bt-btn " + cls;
        b.textContent = label;
        b.onclick = fn;
        controls.appendChild(b);
        return b;
      };
      if (S.appState === "live") {
        add("Calibrate distance", "", beginDistanceCalib);
        add("Calibrate ball colour", "", () => openPanel());
      } else if (S.appState === "calibDist") {
        add("Cancel", "bt-ghost", () => { S.appState = "live"; calibConfirm.style.display = "none"; setHint(""); renderControls(); });
      } else if (S.appState === "ready") {
        add("I'm ready — start delivery", "bt-primary", armForNextBall);
        add("Settings", "bt-ghost", openPanel);
      } else if (S.appState === "tracking") {
        add("Save ball", "bt-primary", finalizeBall);
        add("Mark bounce here", "bt-warn", () => setHint("Tap the ball's pitch point on the screen."));
      } else if (S.appState === "summary") {
        controls.innerHTML = "";
      }
      updateBallDots();
    }
    function updateBallDots() {
      ballDots.innerHTML = "";
      for (let i = 0; i < S.maxBalls; i++) {
        const d = document.createElement("div");
        d.className = "bt-dot" + (i < S.ballIndex ? " bt-done" : "");
        ballDots.appendChild(d);
      }
      ballCountVal.textContent = "Ball " + Math.min(S.ballIndex + 1, S.maxBalls) + "/" + S.maxBalls;
    }

    function openPanel() { panel.classList.add("bt-show"); }
    $("bt-closePanelBtn").onclick = () => panel.classList.remove("bt-show");
    $("bt-settingsBtn").onclick = openPanel;
    $("bt-sensSlider").oninput = (e) => { S.tol = parseInt(e.target.value, 10); };
    $("bt-debugToggle").onchange = (e) => { S.debug = e.target.checked; debugPip.style.display = S.debug ? "block" : "none"; };
    $("bt-aiToggle").onchange = async (e) => {
      S.useAI = e.target.checked;
      if (S.useAI && !S.aiModel) {
        setHint("Loading AI model… takes a few seconds the first time.");
        S.aiModel = await cocoSsd.load();
        setHint("AI model ready. Tap \"I'm ready\" to start the next delivery.");
      }
    };
    $("bt-startCalibDistBtn").onclick = beginDistanceCalib;
    $("bt-switchCamBtn").onclick = () => { panel.classList.remove("bt-show"); switchCamera(); };
    $("bt-tapCalibColorBtn").onclick = () => {
      panel.classList.remove("bt-show");
      S.appState = "calibColor";
      setHint("Tap directly on the ball.");
      renderControls();
    };
    root.querySelectorAll(".bt-swatch").forEach((sw) => {
      sw.onclick = () => {
        const p = PRESETS[sw.dataset.preset];
        S.target = { h: p.h, sMin: p.sMin, vMin: p.vMin, achromatic: !!p.achromatic };
        panel.classList.remove("bt-show");
        S.appState = "ready";
        setHint("Ball colour set from preset. Fine-tune anytime by tapping the ball instead.");
        renderControls();
      };
    });

    function showSummary() {
      S.appState = "summary";
      summaryScreen.classList.add("bt-show");
      $("bt-summarySub").textContent = S.over.balls.length + " ball(s) tracked this over";
      const list = $("bt-ballList"); list.innerHTML = "";
      const palette = ["#00E5FF", "#FFB020", "#7CFF6B", "#FF5C5C", "#B39CFF", "#FF9ECF"];
      S.over.balls.forEach((b, i) => {
        const row = document.createElement("div");
        row.className = "bt-ballRow";
        row.innerHTML =
          '<div class="bt-num" style="border-color:' + palette[i % 6] + ";color:" + palette[i % 6] + '">' + b.number + "</div>" +
          '<div class="bt-meta"><div class="bt-len">' + (b.length ? b.length.label : "Length n/a") + "</div>" +
          '<div class="bt-metaSub">' + (b.length ? b.length.approxM + "m from stumps · " : "") + b.trajectory.length + " tracked points</div></div>" +
          '<div class="bt-spd">' + (b.peakSpeedKmh || "–") + "<span>km/h peak</span></div>";
        list.appendChild(row);
      });
      drawPitchMap(palette);
    }
    function projectOnLine(p, a, b) {
      const vx = b.x - a.x, vy = b.y - a.y;
      const len2 = vx * vx + vy * vy || 1;
      const t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2;
      const px = a.x + t * vx, py = a.y + t * vy;
      const side = 0.5 + Math.max(-0.4, Math.min(0.4, (p.x - px) / (S.displayW * 0.3 || 1)));
      return { along: Math.max(0, Math.min(1, t)), side };
    }
    function drawPitchMap(palette) {
      const c = $("bt-pitchMap"), ctx = c.getContext("2d");
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.strokeStyle = "#3A6B42"; ctx.lineWidth = 2;
      ctx.strokeRect(30, 10, c.width - 60, c.height - 20);
      ctx.beginPath(); ctx.moveTo(30, c.height / 2); ctx.lineTo(c.width - 30, c.height / 2);
      ctx.setLineDash([4, 6]); ctx.strokeStyle = "#2C4F32"; ctx.stroke(); ctx.setLineDash([]);
      if (!S.calibLine) {
        ctx.fillStyle = "#6FA579"; ctx.font = "12px sans-serif";
        ctx.fillText("Calibrate distance to see the pitch map", 40, c.height / 2);
        return;
      }
      const { a, b } = S.calibLine;
      S.over.balls.forEach((ball, i) => {
        const col = palette[i % 6];
        ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
        ctx.beginPath();
        ball.trajectory.forEach((p, idx) => {
          const t = projectOnLine(p, a, b);
          const mx = 30 + t.along * (c.width - 60);
          const my = 20 + t.side * (c.height - 40);
          idx === 0 ? ctx.moveTo(mx, my) : ctx.lineTo(mx, my);
        });
        ctx.stroke(); ctx.globalAlpha = 1;
        if (ball.bounce) {
          const t = projectOnLine(ball.bounce, a, b);
          const mx = 30 + t.along * (c.width - 60);
          const my = 20 + t.side * (c.height - 40);
          ctx.fillStyle = col; ctx.beginPath(); ctx.arc(mx, my, 6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#0B0F14"; ctx.font = "9px monospace"; ctx.textAlign = "center";
          ctx.fillText(String(ball.number), mx, my + 3);
          ctx.textAlign = "left";
        }
      });
    }

    $("bt-exportBtn").onclick = () => {
      const blob = new Blob([JSON.stringify(S.over, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "over-" + Date.now() + ".json"; a.click();
      URL.revokeObjectURL(url);
    };
    $("bt-newOverBtn").onclick = () => {
      S.over = { balls: [] }; S.ballIndex = 0;
      summaryScreen.classList.remove("bt-show");
      S.appState = "ready";
      setHint("New over. Tap \"I'm ready\" to start the first delivery.");
      renderControls();
    };

    function onPointerDown(e) {
      const rect = S.overlay.getBoundingClientRect();
      const dx = e.clientX - rect.left, dy = e.clientY - rect.top;
      if (S.appState === "calibDist" && S.calibPts.length < 2) { handleCalibTap(dx, dy); return; }
      if (S.appState === "calibColor") { sampleColorAt(dx, dy); return; }
      if (S.appState === "tracking") { manualBounceTap(dx, dy); return; }
    }
    S.overlay.addEventListener("pointerdown", onPointerDown);
    $("bt-confirmCalibBtn").onclick = confirmDistanceCalib;
    $("bt-startCamBtn").onclick = startCamera;

    resizeCanvases();

    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      if (rafId) cancelAnimationFrame(rafId);
      if (S.stream) { try { S.stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* ignore */ } }
      root.innerHTML = "";
    };
  }, []);

  return <div className="bt-app" ref={rootRef}></div>;
}

export default BallTracker;
