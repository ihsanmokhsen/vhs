/* ── TONE PRESETS ── */
const TONES = [
  {
    id: 'fuji-velvia',
    label: 'VELVIA',
    sub: 'Fujifilm',
    swatch: 'linear-gradient(90deg,#e84b3c,#f5a623,#4a90d9)',
    filter: 'saturate(1.5) contrast(1.15) hue-rotate(-8deg)',
    color: 'rgba(255,80,60,0.18)',   // warm red push
  },
  {
    id: 'fuji-provia',
    label: 'PROVIA',
    sub: 'Fujifilm',
    swatch: 'linear-gradient(90deg,#5b9bd5,#a8d8ea,#fde8c8)',
    filter: 'saturate(1.2) contrast(1.05) hue-rotate(8deg)',
    color: 'rgba(160,200,240,0.18)',
  },
  {
    id: 'fuji-400h',
    label: 'PRO400H',
    sub: 'Fujifilm',
    swatch: 'linear-gradient(90deg,#c8dce8,#e8e0d0,#d0c8c0)',
    filter: 'saturate(0.85) contrast(0.95) brightness(1.05)',
    color: 'rgba(200,210,220,0.2)',
  },
  {
    id: 'fuji-natura',
    label: 'NATURA',
    sub: 'Fujifilm',
    swatch: 'linear-gradient(90deg,#b8a090,#d8c8a8,#98b090)',
    filter: 'saturate(0.75) contrast(0.9) brightness(1.08) hue-rotate(15deg)',
    color: 'rgba(180,170,140,0.2)',
  },
  {
    id: 'sony-cine',
    label: 'CINE',
    sub: 'Sony',
    swatch: 'linear-gradient(90deg,#1a2a3a,#2a3a5a,#4a6a8a)',
    filter: 'saturate(0.9) contrast(1.25) brightness(0.92)',
    color: 'rgba(20,40,80,0.25)',
  },
  {
    id: 'sony-neutral',
    label: 'NEUTRAL',
    sub: 'Sony',
    swatch: 'linear-gradient(90deg,#888,#aaa,#ccc)',
    filter: 'saturate(0.6) contrast(1.0)',
    color: 'rgba(128,128,128,0.12)',
  },
  {
    id: 'raw-vhs',
    label: 'RAW VHS',
    sub: '—',
    swatch: 'linear-gradient(90deg,#2a2a1a,#4a5a30,#6a7a40)',
    filter: 'saturate(1.0) contrast(1.1) hue-rotate(5deg)',
    color: 'rgba(80,100,40,0.15)',
  },
  {
    id: 'kodak-gold',
    label: 'GOLD',
    sub: 'Kodak',
    swatch: 'linear-gradient(90deg,#f2c14e,#d9822b,#7b4f2c)',
    filter: 'saturate(1.3) contrast(1.12) brightness(1.02) sepia(0.12)',
    color: 'rgba(230,165,70,0.16)',
  },
  {
    id: 'retro-2000s',
    label: 'RETRO 2000s',
    sub: 'VHS Camcorder',
    swatch: 'linear-gradient(90deg,#b6a477,#d0c49a,#7c8b78)',
    filter: 'blur(0.35px) brightness(1.08) contrast(0.92) saturate(0.62) sepia(0.12)',
    color: 'rgba(192,178,132,0.2)',
  },
];

let currentTone = TONES[0];
let isRecording = false;
let mediaRecorder = null;
let recordedChunks = [];
let recInterval = null;
let recSeconds = 0;
let stream = null;
let cameraStarted = false;
let recordingMimeType = '';
let recordingCanvas = null;
let recordingFrameRequest = null;
let fisheyeSourceCanvas = null;
let fisheyeSourceCtx = null;
const EFFECT_DEFAULTS = {
  grain: 18,
  scanlines: 18,
  vignette: 70,
  tone: 55,
  fisheye: 35
};

/* ── BUILD TONE BUTTONS ── */
const toneGrid = document.getElementById('tone-grid');
TONES.forEach(t => {
  const btn = document.createElement('button');
  btn.className = 'tone-btn' + (t.id === currentTone.id ? ' active' : '');
  btn.id = 'tone-' + t.id;
  btn.innerHTML = `<div class="tone-swatch"></div>${t.label}<br><span class="tone-sub">${t.sub}</span>`;
  btn.querySelector('.tone-swatch').style.background = t.swatch;
  btn.addEventListener('click', () => selectTone(t));
  toneGrid.appendChild(btn);
});

function selectTone(t) {
  currentTone = t;
  document.querySelectorAll('.tone-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('tone-' + t.id).classList.add('active');
  applyTone();
}

function applyTone() {
  const v = document.getElementById('video-el');
  v.style.filter = currentTone.filter;
  const tl = document.getElementById('tone-layer');
  tl.style.background = currentTone.color;
  tl.style.opacity = EFFECT_DEFAULTS.tone / 100;

  document.getElementById('viewfinder').classList.toggle(
    'retro-2000s-active',
    currentTone.id === 'retro-2000s'
  );
}

/* ── GRAIN ── */
const grainCanvas = document.getElementById('grain-canvas');
const grainCtx = grainCanvas.getContext('2d');

function resizeGrain() {
  const vf = document.getElementById('viewfinder');
  grainCanvas.width  = vf.offsetWidth;
  grainCanvas.height = vf.offsetHeight;
}

function drawGrain() {
  const w = grainCanvas.width, h = grainCanvas.height;
  if (!w || !h) return;
  const img = grainCtx.createImageData(w, h);
  const d = img.data;
  const intensity = EFFECT_DEFAULTS.grain / 100;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.random() < 0.5 ? 255 : 0;
    d[i] = d[i+1] = d[i+2] = v;
    d[i+3] = Math.random() * 255 * intensity * 1.2 | 0;
  }
  grainCtx.putImageData(img, 0, 0);
}

setInterval(drawGrain, 50); // ~20fps grain flicker

/* ── CLOCK HUD ── */
function updateClock() {
  const now = new Date();
  const h = now.getHours(), m = now.getMinutes();
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = ((h % 12) || 12).toString().padStart(2,'0');
  const mm  = m.toString().padStart(2,'0');
  document.getElementById('hud-ampm').textContent = `${ampm} ${h12}:${mm}`;

  const months = ['Jan.','Feb.','Mar.','Apr.','May','Jun.','Jul.','Aug.','Sep.','Oct.','Nov.','Dec.'];
  const day = now.getDate().toString().padStart(2,'0');
  document.getElementById('hud-date').textContent = `${months[now.getMonth()]} ${day} ${now.getFullYear()}`;
}
setInterval(updateClock, 1000);
updateClock();

/* ── COUNTER TIMER ── */
function updateCounter(sec) {
  const h = Math.floor(sec/3600).toString().padStart(2,'0');
  const m = Math.floor((sec%3600)/60).toString().padStart(2,'0');
  const s = (sec%60).toString().padStart(2,'0');
  document.getElementById('hud-time').textContent = `${h}:${m}:${s}`;
}

/* ── CAMERA ── */
document.getElementById('no-cam').addEventListener('click', startCamera);

async function startCamera() {
  if (cameraStarted) return;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: true });
    const v = document.getElementById('video-el');
    v.srcObject = stream;
    document.getElementById('no-cam').style.display = 'none';
    cameraStarted = true;
    applyTone();
  } catch(e) {
    document.getElementById('no-cam-inner').querySelector('p').textContent = 'CAMERA DENIED';
  }
}

/* ── RECORDING ── */
function toggleRec() {
  if (!cameraStarted) { startCamera().then(toggleRec); return; }
  if (isRecording) stopRec(); else startRec();
}

function startRec() {
  if (!stream) return;
  recordedChunks = [];

  if (!HTMLCanvasElement.prototype.captureStream || typeof MediaRecorder === 'undefined') {
    document.getElementById('rec-status').textContent = 'CANVAS RECORDING TIDAK DIDUKUNG BROWSER INI';
    return;
  }

  const recordingTypes = [
    'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
    'video/mp4;codecs="avc1.4D401E,mp4a.40.2"',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm'
  ];
  recordingMimeType = recordingTypes.find(type => MediaRecorder.isTypeSupported(type));

  if (!recordingMimeType) {
    document.getElementById('rec-status').textContent = 'FORMAT VIDEO TIDAK DIDUKUNG BROWSER INI';
    return;
  }

  const vf = document.getElementById('viewfinder');
  recordingCanvas = document.createElement('canvas');
  recordingCanvas.width = vf.offsetWidth;
  recordingCanvas.height = vf.offsetHeight;

  const composedStream = recordingCanvas.captureStream(30);
  stream.getAudioTracks().forEach(track => composedStream.addTrack(track));
  mediaRecorder = new MediaRecorder(composedStream, { mimeType: recordingMimeType });
  mediaRecorder.ondataavailable = e => { if (e.data.size > 0) recordedChunks.push(e.data); };
  mediaRecorder.start(200);

  isRecording = true;
  recSeconds = 0;
  recInterval = setInterval(() => { recSeconds++; updateCounter(recSeconds); }, 1000);

  document.getElementById('hud-play').style.display = 'none';
  document.getElementById('hud-rec').style.display = 'flex';
  document.getElementById('btn-rec').textContent = '⏹ STOP';
  document.getElementById('btn-rec').classList.add('recording');
  document.getElementById('rec-status').textContent = 'RECORDING…';
  document.getElementById('btn-dl-video').textContent = `SAVE RECORDING (.${getFileExtension(recordingMimeType).toUpperCase()})`;
  drawRecordingFrame();
}

function stopRec() {
  mediaRecorder.stop();
  cancelAnimationFrame(recordingFrameRequest);
  recordingFrameRequest = null;
  clearInterval(recInterval);
  isRecording = false;

  document.getElementById('hud-rec').style.display = 'none';
  document.getElementById('hud-play').style.display = 'block';
  document.getElementById('btn-rec').textContent = '⏺ REC';
  document.getElementById('btn-rec').classList.remove('recording');
  document.getElementById('btn-dl-video').style.display = 'block';
  document.getElementById('rec-status').textContent = `RECORDING SAVED · ${recSeconds}s`;
}

function drawRecordingFrame() {
  if (!recordingCanvas || !isRecording) return;
  renderFrame(recordingCanvas);
  recordingFrameRequest = requestAnimationFrame(drawRecordingFrame);
}

function downloadVideo() {
  if (!recordedChunks.length || !recordingMimeType) return;
  const extension = getFileExtension(recordingMimeType);
  const blob = new Blob(recordedChunks, { type: recordingMimeType });
  saveBlob(blob, `vhs-${Date.now()}.${extension}`, 'video');
}

function getFileExtension(mimeType) {
  return mimeType.startsWith('video/webm') ? 'webm' : 'mp4';
}

async function saveBlob(blob, filename, kind) {
  const file = typeof File === 'function'
    ? new File([blob], filename, { type: blob.type })
    : null;

  // Mobile browsers handle downloads most reliably through the native share sheet.
  let canShareFile = false;
  try {
    canShareFile = Boolean(
      file && navigator.share &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    );
  } catch (error) {
    canShareFile = false;
  }

  if (canShareFile) {
    try {
      await navigator.share({
        files: [file],
        title: kind === 'video' ? 'VHS Recording' : 'VHS Snapshot',
        text: kind === 'video'
          ? 'Pilih Save Video untuk menyimpan ke Galeri/Photos.'
          : 'Pilih Save Image untuk menyimpan ke Galeri/Photos.'
      });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.target = '_blank';
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  document.getElementById('rec-status').textContent = kind === 'video'
    ? 'TEKAN SHARE · PILIH SAVE VIDEO UNTUK GALERI'
    : 'TEKAN SHARE · PILIH SAVE IMAGE UNTUK GALERI';
}

/* ── SNAPSHOT ── */
function takeSnapshot() {
  const vf = document.getElementById('viewfinder');
  const v  = document.getElementById('video-el');
  if (!cameraStarted) return;

  // flash
  const fl = document.getElementById('flash');
  fl.classList.add('snap');
  setTimeout(() => fl.classList.remove('snap'), 120);

  // draw to canvas with all effects and HUD text
  const c = document.createElement('canvas');
  c.width = vf.offsetWidth; c.height = vf.offsetHeight;
  renderFrame(c);

  c.toBlob(blob => {
    if (blob) saveBlob(blob, `vhs-snap-${Date.now()}.png`, 'image');
  }, 'image/png');
}

function renderFrame(canvas) {
  const v = document.getElementById('video-el');
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;

  // video
  drawVideoWithFisheye(ctx, v, width, height);

  // tone overlay
  const toneOpacity = EFFECT_DEFAULTS.tone / 100 * 0.55;
  ctx.globalAlpha = toneOpacity;
  ctx.fillStyle = currentTone.color;
  ctx.fillRect(0,0,width,height);
  ctx.globalAlpha = 1;

  // grain overlay
  const grainOpacity = EFFECT_DEFAULTS.grain / 100 * 0.18;
  ctx.globalAlpha = grainOpacity;
  ctx.drawImage(grainCanvas, 0, 0, width, height);
  ctx.globalAlpha = 1;

  // scanlines
  const scanOpacity = EFFECT_DEFAULTS.scanlines / 100 * 0.18;
  ctx.globalAlpha = scanOpacity;
  for (let y = 0; y < height; y += 4) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, y+2, width, 2);
  }
  ctx.globalAlpha = 1;

  // Extra 2000s camcorder artifacts are rendered into snapshots and recordings too.
  if (currentTone.id === 'retro-2000s') {
    ctx.globalAlpha = 0.72;
    for (let y = 1; y < height; y += 3) {
      ctx.fillStyle = y % 6 === 1 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(0, y, width, 1);
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(255,242,202,0.09)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(174,194,188,0.035)';
    ctx.fillRect(0, 0, width, height);
  }

  // vignette
  const vigOpacity = EFFECT_DEFAULTS.vignette / 100;
  const grad = ctx.createRadialGradient(width/2,height/2, width*0.27, width/2,height/2, width*0.7);
  grad.addColorStop(0,'transparent');
  grad.addColorStop(1,`rgba(0,0,0,${vigOpacity * 0.75})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0,0,width,height);

  // HUD text
  ctx.fillStyle = '#fff';
  ctx.shadowColor = 'rgba(255,0,0,0.5)';
  ctx.shadowOffsetX = 2; ctx.shadowOffsetY = 2;
  const fs = Math.max(24, width * 0.05);
  ctx.font = `bold ${fs}px 'VCR OSD Mono', monospace`;
  ctx.letterSpacing = '2px';

  // Export title: the HTML heading is outside the viewfinder,
  // so it must be drawn explicitly into the recorded canvas.
  ctx.textAlign = 'center';
  ctx.globalAlpha = 0.75;
  ctx.fillText('VHS · RECORDER', width / 2, height * 0.045);
  ctx.globalAlpha = 1;

  const margin = width * 0.04;
  const topY   = height * 0.09;
  ctx.textAlign = 'left';
  ctx.fillText(isRecording ? 'REC ●' : 'PLAY ▶', margin, topY);

  ctx.textAlign = 'right';
  ctx.fillText(document.getElementById('hud-time').textContent, width - margin, topY);

  ctx.textAlign = 'right';
  const botY = height * 0.88;
  ctx.fillText(document.getElementById('hud-ampm').textContent, width - margin, botY);
  ctx.fillText(document.getElementById('hud-date').textContent, width - margin, botY + fs*1.4);

  ctx.shadowColor = 'transparent'; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
  ctx.textAlign = 'left';
  const smallFs = Math.max(18, width * 0.03);
  ctx.font = `${smallFs}px 'VCR OSD Mono', monospace`;
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText('SP · VHS · HI-FI', margin, height * 0.95);
}

function drawVideoWithFisheye(ctx, video, width, height) {
  const strength = EFFECT_DEFAULTS.fisheye / 100;

  if (strength === 0) {
    ctx.filter = currentTone.filter;
    ctx.drawImage(video, 0, 0, width, height);
    ctx.filter = 'none';
    return;
  }

  if (!fisheyeSourceCanvas || fisheyeSourceCanvas.width !== width || fisheyeSourceCanvas.height !== height) {
    fisheyeSourceCanvas = document.createElement('canvas');
    fisheyeSourceCanvas.width = width;
    fisheyeSourceCanvas.height = height;
    fisheyeSourceCtx = fisheyeSourceCanvas.getContext('2d', { willReadFrequently: true });
  }

  fisheyeSourceCtx.filter = currentTone.filter;
  fisheyeSourceCtx.drawImage(video, 0, 0, width, height);
  fisheyeSourceCtx.filter = 'none';

  const source = fisheyeSourceCtx.getImageData(0, 0, width, height);
  const output = ctx.createImageData(width, height);
  const sourceData = source.data;
  const outputData = output.data;
  const distortion = strength * 0.72;

  for (let y = 0; y < height; y += 1) {
    const ny = (y / (height - 1)) * 2 - 1;
    for (let x = 0; x < width; x += 1) {
      const nx = (x / (width - 1)) * 2 - 1;
      const radiusSquared = nx * nx + ny * ny;
      const sourceX = nx * (1 + distortion * radiusSquared);
      const sourceY = ny * (1 + distortion * radiusSquared);
      const outputIndex = (y * width + x) * 4;

      if (Math.abs(sourceX) > 1 || Math.abs(sourceY) > 1) {
        outputData[outputIndex + 3] = 255;
        continue;
      }

      const pixelX = Math.max(0, Math.min(width - 1, Math.round((sourceX + 1) * 0.5 * (width - 1))));
      const pixelY = Math.max(0, Math.min(height - 1, Math.round((sourceY + 1) * 0.5 * (height - 1))));
      const sourceIndex = (pixelY * width + pixelX) * 4;
      outputData[outputIndex] = sourceData[sourceIndex];
      outputData[outputIndex + 1] = sourceData[sourceIndex + 1];
      outputData[outputIndex + 2] = sourceData[sourceIndex + 2];
      outputData[outputIndex + 3] = 255;
    }
  }

  ctx.putImageData(output, 0, 0);
}

/* ── EVENT LISTENERS ── */
const viewfinder = document.getElementById('viewfinder');

function triggerClickGlitch() {
  viewfinder.classList.remove('glitch-active');
  // Force a reflow so consecutive clicks restart the burst animation.
  void viewfinder.offsetWidth;
  viewfinder.classList.add('glitch-active');
}

viewfinder.addEventListener('click', triggerClickGlitch);
viewfinder.addEventListener('animationend', event => {
  if (event.animationName === 'click-glitch') {
    viewfinder.classList.remove('glitch-active');
  }
});
document.getElementById('btn-rec').addEventListener('click', toggleRec);
document.getElementById('btn-snap').addEventListener('click', takeSnapshot);
document.getElementById('btn-save-snapshot').addEventListener('click', takeSnapshot);
document.getElementById('btn-dl-video').addEventListener('click', downloadVideo);

/* ── INIT ── */
applyTone();
resizeGrain();
window.addEventListener('resize', resizeGrain);
