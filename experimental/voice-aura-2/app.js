/**
 * Voice Aura 2.0 — Isolated Prototype Controller
 * Wires local Web Audio analysis, 3D WebGL Inner Bloom rendering,
 * orbit/zoom interaction, test tones, and optional diagnostics.
 */

import { AcousticEngine, NOTE_HUES, TEST_PRESETS, clamp } from './acoustic-engine.js';
import { BloomRenderer } from './bloom-renderer.js';

const $ = (id) => document.getElementById(id);

const canvas = $('bloomCanvas');
const stagePill = $('stagePill');
const stageStatus = $('stageStatus');
const micBtn = $('micBtn');
const captureBtn = $('captureBtn');
const savePngBtn = $('savePngBtn');
const releaseBtn = $('releaseBtn');
const resetViewBtn = $('resetViewBtn');
const zoomSlider = $('zoomSlider');
const holdToggle = $('holdToggle');
const reducedMotionToggle = $('reducedMotionToggle');
const sensitivitySlider = $('sensitivitySlider');
const sensitivityOut = $('sensitivityOut');
const responsivenessSlider = $('responsivenessSlider');
const responsivenessOut = $('responsivenessOut');
const audibleToggle = $('audibleToggle');
const stopToneBtn = $('stopToneBtn');
const toneGroupsEl = $('toneGroups');
const toneNoteEl = $('toneNote');
const modeHintEl = $('modeHint');
const errorMsg = $('errorMsg');
const diagDrawer = $('diagDrawer');

// Diagnostic elements
const dF0 = $('dF0');
const dNoteSwatch = $('dNoteSwatch');
const dF0Sub = $('dF0Sub');
const dRms = $('dRms');
const dRmsSub = $('dRmsSub');
const mRms = $('mRms');
const dCent = $('dCent');
const dCentSub = $('dCentSub');
const mCent = $('mCent');
const dFlat = $('dFlat');
const dFlatSub = $('dFlatSub');
const mFlat = $('mFlat');
const dStab = $('dStab');
const dStabSub = $('dStabSub');
const mStab = $('mStab');
const dFormants = $('dFormants');
const harmBarsEl = $('harmBars');
const noteKeyEl = $('noteKey');

const engine = new AcousticEngine();
let renderer;

try {
  renderer = new BloomRenderer(canvas);
} catch (err) {
  errorMsg.textContent = `Could not initialize 3D WebGL mirror: ${err.message}`;
  errorMsg.hidden = false;
  throw err;
}

// Reduced motion honors OS preference by default
const prefersReduced =
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let reducedMotion = prefersReduced;
reducedMotionToggle.checked = reducedMotion;

reducedMotionToggle.addEventListener('change', () => {
  reducedMotion = reducedMotionToggle.checked;
});

function showError(msg) {
  if (!msg) {
    errorMsg.hidden = true;
    errorMsg.textContent = '';
  } else {
    errorMsg.textContent = msg;
    errorMsg.hidden = false;
  }
}

function setPill(state, text) {
  stagePill.dataset.state = state;
  stageStatus.textContent = text;
}

// --- Build H1..H12 diagnostic bars & 12-note color key ---
const harmBarEls = [];
const harmLblEls = [];
for (let i = 0; i < 12; i++) {
  const col = document.createElement('div');
  col.className = 'harm-col';
  const bar = document.createElement('div');
  bar.className = 'harm-bar';
  const lbl = document.createElement('span');
  lbl.className = 'harm-lbl';
  lbl.textContent = `H${i + 1}`;
  col.append(bar, lbl);
  harmBarsEl.appendChild(col);
  harmBarEls.push(bar);
  harmLblEls.push(lbl);
}

const KEY_LABELS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
for (let i = 0; i < 12; i++) {
  const cell = document.createElement('div');
  cell.className = 'note-key-cell';
  const sw = document.createElement('i');
  sw.style.background = `hsl(${NOTE_HUES[i]}, 80%, 60%)`;
  cell.append(sw, document.createTextNode(KEY_LABELS[i]));
  noteKeyEl.appendChild(cell);
}

// --- Build synthetic test-tone buttons grouped by acoustic axis ---
const toneButtons = new Map();
const groups = new Map();
for (const p of TEST_PRESETS) {
  if (!groups.has(p.group)) groups.set(p.group, []);
  groups.get(p.group).push(p);
}

for (const [groupName, presets] of groups.entries()) {
  const wrap = document.createElement('div');
  wrap.className = 'tone-group';
  const title = document.createElement('p');
  title.className = 'tone-group-label';
  title.textContent = groupName;
  const row = document.createElement('div');
  row.className = 'tone-buttons';

  for (const preset of presets) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tone-btn';
    btn.textContent = preset.label;
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', () => handleTestToneClick(preset));
    row.appendChild(btn);
    toneButtons.set(preset.id, btn);
  }

  wrap.append(title, row);
  toneGroupsEl.appendChild(wrap);
}

function syncToneButtons() {
  for (const [id, btn] of toneButtons.entries()) {
    btn.setAttribute('aria-pressed', String(engine.activePresetId === id));
  }
  stopToneBtn.disabled = !engine.activePresetId;
}

function syncMicButton() {
  const active = engine.mode === 'mic' || engine.mode === 'calibrating';
  micBtn.dataset.active = String(active);
  micBtn.textContent = active ? 'Stop Microphone' : 'Start Microphone';
}

async function handleTestToneClick(preset) {
  showError('');
  if (capturedState) releaseCapturedState();
  if (engine.activePresetId === preset.id) {
    engine.stopTestTone();
    toneNoteEl.textContent = '';
    setPill('idle', 'Resting · Silent');
    syncToneButtons();
    syncMicButton();
    return;
  }

  try {
    await engine.startTestTone(preset.id);
    toneNoteEl.textContent = preset.description;
    setPill('test', `Test tone · ${preset.label}`);
    syncToneButtons();
    syncMicButton();
  } catch (err) {
    showError(`Unable to start test tone: ${err.message}`);
  }
}

stopToneBtn.addEventListener('click', () => {
  engine.stopTestTone();
  toneNoteEl.textContent = '';
  if (engine.mode === 'idle') setPill('idle', 'Resting · Silent');
  syncToneButtons();
});

audibleToggle.addEventListener('change', () => {
  engine.setAudibleMonitor(audibleToggle.checked);
});

micBtn.addEventListener('click', async () => {
  showError('');
  if (engine.mode === 'mic' || engine.mode === 'calibrating') {
    engine.stopMicrophone();
    if (!capturedState) setPill('idle', 'Resting · Silent');
    syncMicButton();
    syncCaptureControls();
    return;
  }

  if (capturedState) releaseCapturedState();
  micBtn.disabled = true;
  toneNoteEl.textContent = '';
  syncToneButtons();

  try {
    await engine.startMicrophone((statusText) => {
      setPill('mic', statusText);
    });
    syncMicButton();
    syncToneButtons();
  } catch (err) {
    engine.stopMicrophone();
    setPill('idle', 'Resting · Silent');
    syncMicButton();
    const name = err?.name || '';
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      showError(
        'Microphone permission was denied. Allow microphone access in your browser address bar, then try again.'
      );
    } else if (name === 'NotFoundError') {
      showError('No microphone device was found. Connect or select an input device and try again.');
    } else {
      showError(`Microphone could not start: ${err?.message || name || 'unknown error'}`);
    }
  } finally {
    micBtn.disabled = false;
  }
});

// --- Sensitivity & Responsiveness ---
sensitivitySlider.addEventListener('input', () => {
  const val = Number(sensitivitySlider.value);
  engine.sensitivity = val;
  sensitivityOut.textContent = `${val.toFixed(2)}×`;
});

function describeResponsiveness(v) {
  if (v < 0.35) return 'Contemplative';
  if (v < 0.65) return 'Balanced';
  return 'Immediate';
}

responsivenessSlider.addEventListener('input', () => {
  const val = Number(responsivenessSlider.value);
  engine.responsiveness = val;
  responsivenessOut.textContent = describeResponsiveness(val);
});

// --- 3D Orbit & Zoom Controls ---
let dragPtr = null;
let dragLastX = 0;
let dragLastY = 0;

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  dragPtr = e.pointerId;
  dragLastX = e.clientX;
  dragLastY = e.clientY;
});

canvas.addEventListener('pointermove', (e) => {
  if (dragPtr !== e.pointerId) return;
  const dx = e.clientX - dragLastX;
  const dy = e.clientY - dragLastY;
  dragLastX = e.clientX;
  dragLastY = e.clientY;
  const speed = reducedMotion ? 0.0045 : 0.0085;
  renderer.yaw += dx * speed;
  renderer.tilt = clamp(renderer.tilt + dy * speed, -1.35, 1.35);
});

const endDrag = (e) => {
  if (dragPtr === e.pointerId) dragPtr = null;
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('lostpointercapture', () => { dragPtr = null; });

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? -0.06 : 0.06;
    renderer.zoom = clamp(renderer.zoom + factor, 0.65, 1.95);
    zoomSlider.value = renderer.zoom.toFixed(2);
  },
  { passive: false }
);

canvas.addEventListener('keydown', (e) => {
  if (!e.key.startsWith('Arrow')) return;
  e.preventDefault();
  const step = reducedMotion ? 0.08 : 0.14;
  if (e.key === 'ArrowRight') renderer.yaw += step;
  if (e.key === 'ArrowLeft') renderer.yaw -= step;
  if (e.key === 'ArrowDown') renderer.tilt = clamp(renderer.tilt + step, -1.35, 1.35);
  if (e.key === 'ArrowUp') renderer.tilt = clamp(renderer.tilt - step, -1.35, 1.35);
});

zoomSlider.addEventListener('input', () => {
  renderer.zoom = Number(zoomSlider.value);
});

resetViewBtn.addEventListener('click', () => {
  renderer.resetView();
  zoomSlider.value = renderer.zoom.toFixed(2);
});

window.addEventListener('resize', () => renderer.resize());

// --- Diagnostic panel updater (runs only when expanded to keep UI calm & efficient) ---
function updateDiagnostics() {
  if (!diagDrawer.open) return;

  const r = engine.raw;
  const s = engine.state;

  if (r.voiced && r.f0 > 0) {
    dF0.textContent = `${r.f0.toFixed(1)} Hz · ${r.note}`;
    dF0Sub.textContent = `Periodicity ${(r.voicingConfidence * 100).toFixed(0)}%`;
    dNoteSwatch.style.background = `hsl(${Math.round(r.noteHueDeg)}, 84%, 60%)`;
  } else if (r.voiced) {
    dF0.textContent = 'Unpitched';
    dF0Sub.textContent = 'Breathy / unvoiced sound';
    dNoteSwatch.style.background = 'rgba(180, 170, 196, 0.35)';
  } else {
    dF0.textContent = '—';
    dF0Sub.textContent = engine.mode === 'idle' ? 'Resting' : 'Below silence gate';
    dNoteSwatch.style.background = 'rgba(180, 170, 196, 0.35)';
  }

  dRms.textContent = r.rms > 1e-5 ? `${r.rmsDb.toFixed(1)} dB` : '—';
  dRmsSub.textContent = `Gate ${(20 * Math.log10(Math.max(1e-5, r.gate))).toFixed(0)} dB · Level ${(s.amp * 100).toFixed(0)}%`;
  mRms.style.width = `${Math.round(s.amp * 100)}%`;

  if (r.voiced && r.centroidHz > 0) {
    dCent.textContent = `${Math.round(r.centroidHz)} Hz`;
    dCentSub.textContent =
      s.centroidNorm < 0.35 ? 'Warm / dark' : s.centroidNorm > 0.65 ? 'Bright / cool' : 'Balanced';
  } else {
    dCent.textContent = '—';
    dCentSub.textContent = 'Resting';
  }
  mCent.style.width = `${Math.round(s.centroidNorm * 100)}%`;

  if (r.voiced) {
    dFlat.textContent = `${(r.flatness * 100).toFixed(1)}%`;
    dFlatSub.textContent =
      s.flatness < 0.28 ? 'Clear / tonal' : s.flatness > 0.58 ? 'Breathy / textured' : 'Mixed texture';
  } else {
    dFlat.textContent = '—';
    dFlatSub.textContent = 'Resting';
  }
  mFlat.style.width = `${Math.round(s.flatness * 100)}%`;

  if (r.voiced && r.f0 > 0) {
    const stabPct = Math.round((1 - s.instability) * 100);
    dStab.textContent = `${stabPct}%`;
    dStabSub.textContent = `σ ${r.pitchStdSemis.toFixed(2)} semitones`;
    mStab.style.width = `${stabPct}%`;
  } else {
    dStab.textContent = '—';
    dStabSub.textContent = 'σ 0.00 semitones';
    mStab.style.width = '0%';
  }

  dFormants.textContent = `Formant balance · F1 ${Math.round(s.formants[0] * 100)}% · F2 ${Math.round(
    s.formants[1] * 100
  )}% · F3 ${Math.round(s.formants[2] * 100)}%`;

  for (let i = 0; i < 12; i++) {
    const v = engine.mode === 'idle' ? 0 : s.harmonics[i];
    harmBarEls[i].style.height = `${Math.max(4, Math.round(v * 100))}%`;
    if (r.voiced && r.f0 > 0) {
      const hHue = Math.round(r.harmonicHues[i]);
      harmBarEls[i].style.background = `linear-gradient(180deg, hsl(${hHue}, 84%, 72%), hsl(${hHue}, 74%, 52%))`;
      harmLblEls[i].textContent = r.harmonicNotes[i];
    } else {
      harmBarEls[i].style.background = 'linear-gradient(180deg, rgba(160, 128, 184, 0.7), rgba(112, 74, 128, 0.45))';
      harmLblEls[i].textContent = `H${i + 1}`;
    }
  }
}

// --- Peak Expression Memory, Manual Capture, Hold Mode & PNG Export ---
let capturedState = null;   // frozen 3D acoustic snapshot (manual capture or auto-hold)
let capturedNote = '—';
let capturedManual = false; // true = explicitly captured; false = auto-held until next vocal phrase
let capturedBreathTime = 0; // locks exact shell breath pose when frozen for crisp PNG export
let phrasePeak = null;      // remembers fullest expression of current or just-finished phrase
let phrasePeakNote = '—';
let phraseVoicedMs = 0;
let wasSounding = false;
let holdAfterTone = false;
let breathTime = 0;

function cloneAcousticState(s) {
  return {
    amp: s.amp,
    voicedPresence: s.voicedPresence,
    pitchedPresence: s.pitchedPresence,
    f0Norm: s.f0Norm,
    f0Hz: s.f0Hz,
    centroidNorm: s.centroidNorm,
    flatness: s.flatness,
    instability: s.instability,
    pitchVelocity: s.pitchVelocity,
    harmonics: new Float32Array(s.harmonics),
    formants: new Float32Array(s.formants),
    fundColor: new Float32Array(s.fundColor),
    harmColors: new Float32Array(s.harmColors),
    acousticPhase: s.acousticPhase,
    ripplePhase: s.ripplePhase,
  };
}

function syncCaptureControls() {
  const isFrozen = !!capturedState;
  captureBtn.hidden = isFrozen;
  captureBtn.disabled = !phrasePeak && engine.state.amp < 0.12;
  savePngBtn.hidden = !isFrozen;
  releaseBtn.hidden = !isFrozen;
  releaseBtn.textContent = engine.mode === 'mic' || engine.mode === 'test' ? 'Unfreeze' : 'Clear to Shell';

  if (isFrozen && capturedManual) {
    modeHintEl.innerHTML =
      'Frozen in 3D—drag or zoom to inspect any angle, click <strong>Save PNG</strong>, or click <strong>' +
      releaseBtn.textContent +
      '</strong> to resume.';
  } else if (isFrozen && !capturedManual) {
    modeHintEl.innerHTML =
      'Auto-held at the peak of your last tone—rotate or click <strong>Save PNG</strong>, or simply sing again to resume live.';
  } else if (holdAfterTone) {
    modeHintEl.innerHTML =
      '<strong>Auto-hold is on:</strong> pauses at the peak of each tone so you can rotate or save it, then resumes live when you sing again.';
  } else {
    modeHintEl.innerHTML =
      'In silence, the bloom returns to an empty shell. Click <strong>Freeze Moment</strong> during or right after a tone to lock it in 3D and save a PNG.';
  }
}

function enterCapturedState(snapshot, noteLabel, manual) {
  capturedState = cloneAcousticState(snapshot);
  capturedNote = noteLabel || '—';
  capturedManual = manual;
  capturedBreathTime = breathTime;
  const noteSuffix = capturedNote !== '—' ? ` · ${capturedNote}` : '';
  setPill(
    'captured',
    manual ? `Frozen${noteSuffix} · Rotate or Save PNG` : `Auto-held${noteSuffix} · Sing again or Save PNG`
  );
  syncCaptureControls();
}

function releaseCapturedState() {
  capturedState = null;
  capturedManual = false;
  if (engine.mode === 'mic') {
    setPill('mic', 'Listening live (local audio only)');
  } else if (engine.mode === 'test' && engine.activePresetId) {
    const preset = TEST_PRESETS.find((p) => p.id === engine.activePresetId);
    setPill('test', `Test tone · ${preset ? preset.label : 'Active'}`);
  } else {
    setPill('idle', 'Resting · Silent');
  }
  syncCaptureControls();
}

captureBtn.addEventListener('click', () => {
  // Prefer live state if actively expressing; otherwise recall the peak of the phrase just sung!
  const live = engine.state;
  if (live.amp >= 0.14 && (!phrasePeak || live.amp >= phrasePeak.amp * 0.82)) {
    enterCapturedState(live, engine.raw.note, true);
  } else if (phrasePeak) {
    enterCapturedState(phrasePeak, phrasePeakNote, true);
  }
});

releaseBtn.addEventListener('click', () => {
  releaseCapturedState();
});

holdToggle.addEventListener('change', () => {
  holdAfterTone = holdToggle.checked;
  if (!holdAfterTone && capturedState && !capturedManual) {
    releaseCapturedState();
  } else {
    syncCaptureControls();
  }
});

savePngBtn.addEventListener('click', () => {
  const stateToSave = capturedState || phrasePeak || engine.state;
  const dataUrl = renderer.exportTransparentPng(
    stateToSave,
    capturedState ? capturedBreathTime : breathTime,
    !capturedState && !reducedMotion
  );
  const noteClean = (capturedNote && capturedNote !== '—' ? capturedNote : 'bloom').replace(/♯/g, 's');
  const stamp = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `voice-aura-2-${noteClean}-${stamp}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();

  const orig = savePngBtn.textContent;
  savePngBtn.textContent = 'Saved Transparent PNG';
  setTimeout(() => {
    savePngBtn.textContent = orig;
  }, 1600);
});

// --- Main Render Loop ---
let lastTime = performance.now();
let lastDiagMs = 0;

function frame(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  const acousticState = engine.update(dt, reducedMotion);

  // Track peak expression of the active vocal phrase so user can capture during or right after singing
  const soundingNow = (engine.mode === 'mic' || engine.mode === 'test') && engine.raw.voiced && acousticState.amp > 0.14;

  if (soundingNow) {
    // If auto-held from a previous phrase and user starts singing again, seamlessly resume live!
    if (capturedState && !capturedManual) {
      releaseCapturedState();
    }
    if (!wasSounding) {
      phraseVoicedMs = 0;
      phrasePeak = cloneAcousticState(acousticState);
      phrasePeakNote = engine.raw.note;
    }
    phraseVoicedMs += dt * 1000;
    // Favor the settled, expressive peak of the phrase
    if (!phrasePeak || acousticState.amp >= phrasePeak.amp * 0.94) {
      phrasePeak = cloneAcousticState(acousticState);
      if (engine.raw.note !== '—') phrasePeakNote = engine.raw.note;
    }
    wasSounding = true;
    if (!capturedState && captureBtn.disabled) syncCaptureControls();
  } else if (wasSounding) {
    // Phrase just ended: if Hold expression is enabled and phrase was sustained, freeze at its peak!
    wasSounding = false;
    if (holdAfterTone && !capturedState && phrasePeak && phraseVoicedMs >= 260 && phrasePeak.amp >= 0.16) {
      enterCapturedState(phrasePeak, phrasePeakNote, false);
    }
  }

  if (!reducedMotion && !capturedState) {
    breathTime += clamp(dt, 0.001, 0.1);
  }

  const displayState = capturedState || acousticState;
  const activeBreath = capturedState ? capturedBreathTime : breathTime;
  const allowSway = !reducedMotion && !capturedState;
  renderer.render(displayState, activeBreath, allowSway);

  // Subtle status feedback when live mic is silent vs receiving voice (unless captured/held)
  if (!capturedState && engine.mode === 'mic') {
    if (engine.raw.voiced) {
      const notePart = engine.raw.note !== '—' ? ` · ${engine.raw.note}` : '';
      stageStatus.textContent = `Listening live${notePart}`;
    } else if (acousticState.amp < 0.03) {
      stageStatus.textContent = phrasePeak ? 'Listening · Quiet (peak ready to capture)' : 'Listening · Quiet';
    }
  }

  if (now - lastDiagMs > 75) {
    lastDiagMs = now;
    updateDiagnostics();
  }

  requestAnimationFrame(frame);
}

syncCaptureControls();
requestAnimationFrame(frame);

// Expose clean debug hook on window for inspection without polluting production globals
window.__voiceAura2 = { engine, renderer };
