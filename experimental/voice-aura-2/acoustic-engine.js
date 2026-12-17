/**
 * Voice Aura 2.0 — Isolated Local Acoustic Analysis & Synthetic Test-Tone Engine
 *
 * Adapted and extended from production voice-aura.html for continuous 60fps
 * real-time sensory mirroring. Processes all audio strictly locally in memory;
 * never stores or transmits recordings.
 */

const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

// Haptic Body's 12-note pitch-class palette (matching production voice-aura.html):
// C, C♯, D, D♯, E, F, F♯, G, G♯, A, A♯, B
export const NOTE_HUES = [350, 15, 32, 48, 75, 140, 170, 195, 220, 250, 278, 312];

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function freqToNoteName(f) {
  if (!f || f <= 0) return '—';
  const midi = Math.round(69 + 12 * Math.log2(f / 440));
  const idx = ((midi % 12) + 12) % 12;
  const oct = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[idx]}${oct}`;
}

export function freqToSemis(f) {
  return f > 0 ? 12 * Math.log2(f / 110) : 0;
}

function hslToRgb(hDeg, s, l) {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h * 6) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 1 / 6) { r = c; g = x; }
  else if (h < 2 / 6) { r = x; g = c; }
  else if (h < 3 / 6) { g = c; b = x; }
  else if (h < 4 / 6) { g = x; b = c; }
  else if (h < 5 / 6) { r = x; b = c; }
  else { r = c; b = x; }
  return [r + m, g + m, b + m];
}

function lerpHueDeg(h0, h1, t) {
  let diff = ((h1 - h0 + 540) % 360) - 180;
  return (h0 + diff * t + 360) % 360;
}

/**
 * Maps any frequency (Hz) continuously to Haptic Body's 12-note color system,
 * smoothly interpolating between adjacent semitones so pitch glides melt
 * seamlessly and adjusting luminance gently by octave.
 */
export function freqToNoteRgb(freqHz, saturation = 0.84, baseLight = 0.58) {
  if (!freqHz || freqHz <= 0) return [0.76, 0.72, 0.80]; // soft neutral pearl-lavender
  const midiFloat = 69 + 12 * Math.log2(freqHz / 440);
  const pc = ((midiFloat % 12) + 12) % 12;
  const i0 = Math.floor(pc) % 12;
  const i1 = (i0 + 1) % 12;
  const frac = pc - Math.floor(pc);
  const hue = lerpHueDeg(NOTE_HUES[i0], NOTE_HUES[i1], frac);

  // Subtle octave depth shift matching voice-aura.html (deeper octaves slightly richer, higher lighter)
  const octave = Math.floor(midiFloat / 12) - 1;
  const octShift = clamp((octave - 3.5) * 0.032, -0.09, 0.10);
  const light = clamp(baseLight + octShift, 0.42, 0.74);
  return hslToRgb(hue, saturation, light);
}

export function freqToNoteHueDeg(freqHz) {
  if (!freqHz || freqHz <= 0) return 280;
  const midiFloat = 69 + 12 * Math.log2(freqHz / 440);
  const pc = ((midiFloat % 12) + 12) % 12;
  const i0 = Math.floor(pc) % 12;
  const i1 = (i0 + 1) % 12;
  return lerpHueDeg(NOTE_HUES[i0], NOTE_HUES[i1], pc - Math.floor(pc));
}

/**
 * Synthetic test tone presets routed through the EXACT same Web Audio AnalyserNode
 * pipeline as the live microphone, enabling truthful validation of each visual axis.
 */
export const TEST_PRESETS = [
  {
    id: 'vowel-oo',
    label: 'Vowel /u/ "oo" (A3)',
    group: 'Same Note · Different Vowels (A3 · 220 Hz)',
    description: 'Foreground holds A3 violet-indigo; low overtones keep the background quiet and serene.',
    f0: 220,
    gain: 0.24,
    harmonics: [1.0, 0.58, 0.16, 0.08, 0.03, 0.015, 0.01, 0.008, 0.005, 0.004, 0.003, 0.002],
    breathGain: 0.0,
    vibratoRate: 0,
    vibratoDepthHz: 0,
  },
  {
    id: 'vowel-ah',
    label: 'Vowel /a/ "ah" (A3)',
    group: 'Same Note · Different Vowels (A3 · 220 Hz)',
    description: 'Same A3 foreground hue; strong mid overtones (E5, C♯6) bloom as warm golden-coral gradients behind it.',
    f0: 220,
    gain: 0.24,
    harmonics: [0.62, 0.46, 0.94, 0.96, 0.88, 0.62, 0.26, 0.12, 0.07, 0.04, 0.025, 0.015],
    breathGain: 0.0,
    vibratoRate: 0,
    vibratoDepthHz: 0,
  },
  {
    id: 'vowel-ee',
    label: 'Vowel /i/ "ee" (A3)',
    group: 'Same Note · Different Vowels (A3 · 220 Hz)',
    description: 'Same A3 foreground hue; bright upper overtones (G6–C♯7) emerge as luminous airy gradients in the background.',
    f0: 220,
    gain: 0.24,
    harmonics: [0.92, 0.30, 0.09, 0.07, 0.09, 0.18, 0.36, 0.58, 0.80, 0.95, 0.88, 0.66],
    breathGain: 0.0,
    vibratoRate: 0,
    vibratoDepthHz: 0,
  },
  {
    id: 'pitch-c',
    label: 'C3 · 131 Hz (Rose)',
    group: 'Different Notes · Foreground Hue Shift',
    description: 'Low C3 settles warm rose-crimson into the foreground, with G4/E5 overtones softly behind.',
    f0: 130.81,
    gain: 0.22,
    harmonics: [1.0, 0.52, 0.38, 0.24, 0.16, 0.08, 0.04, 0.025, 0.015, 0.01, 0.006, 0.004],
    breathGain: 0.0,
    vibratoRate: 0,
    vibratoDepthHz: 0,
  },
  {
    id: 'pitch-f',
    label: 'F3 · 175 Hz (Emerald)',
    group: 'Different Notes · Foreground Hue Shift',
    description: 'Mid F3 brings botanical emerald-green into the foreground, with C5/A5 overtones glowing behind.',
    f0: 174.61,
    gain: 0.22,
    harmonics: [1.0, 0.52, 0.38, 0.24, 0.16, 0.08, 0.04, 0.025, 0.015, 0.01, 0.006, 0.004],
    breathGain: 0.0,
    vibratoRate: 0,
    vibratoDepthHz: 0,
  },
  {
    id: 'pitch-g',
    label: 'G4 · 392 Hz (Sky Cyan)',
    group: 'Different Notes · Foreground Hue Shift',
    description: 'Higher G4 brings luminous sky-cyan into the foreground with tighter folds and D6/B6 overtones behind.',
    f0: 392.0,
    gain: 0.22,
    harmonics: [1.0, 0.52, 0.38, 0.24, 0.16, 0.08, 0.04, 0.025, 0.015, 0.01, 0.006, 0.004],
    breathGain: 0.0,
    vibratoRate: 0,
    vibratoDepthHz: 0,
  },
  {
    id: 'amp-soft',
    label: 'Soft Voice (D3)',
    group: 'Amplitude & Texture',
    description: 'Gentle low RMS on D3 (amber-gold); intimate foreground glow and quiet resting aperture.',
    f0: 146.83,
    gain: 0.055,
    harmonics: [1.0, 0.42, 0.22, 0.12, 0.06, 0.03, 0.015, 0.01, 0.005, 0.004, 0.003, 0.002],
    breathGain: 0.0,
    vibratoRate: 0,
    vibratoDepthHz: 0,
  },
  {
    id: 'amp-full',
    label: 'Full Voice (D3)',
    group: 'Amplitude & Texture',
    description: 'Full RMS on D3 (amber-gold); radiant foreground bloom, open lip, and deeper background overtones.',
    f0: 146.83,
    gain: 0.42,
    harmonics: [1.0, 0.48, 0.34, 0.22, 0.14, 0.08, 0.04, 0.02, 0.01, 0.006, 0.004, 0.003],
    breathGain: 0.0,
    vibratoRate: 0,
    vibratoDepthHz: 0,
  },
  {
    id: 'texture-breathy',
    label: 'Breathy / Airy (A3)',
    group: 'Amplitude & Texture',
    description: 'High spectral flatness (breath noise + A3 tone); frosted nacre grain and softly misted foreground/background.',
    f0: 220,
    gain: 0.18,
    harmonics: [1.0, 0.35, 0.15, 0.08, 0.04, 0.02, 0.01, 0.005, 0.003, 0.002, 0.001, 0.001],
    breathGain: 0.24,
    vibratoRate: 0,
    vibratoDepthHz: 0,
  },
  {
    id: 'stability-vibrato',
    label: 'Vibrato / Waver (A3)',
    group: 'Pitch Stability',
    description: 'Modulated pitch (±1.2 semitones at 5.2 Hz); orbital convergence crossing & rippling note hue.',
    f0: 220,
    gain: 0.24,
    harmonics: [0.85, 0.65, 0.55, 0.42, 0.28, 0.16, 0.09, 0.05, 0.03, 0.02, 0.01, 0.008],
    breathGain: 0.0,
    vibratoRate: 5.2,
    vibratoDepthHz: 15.5,
  },
];

export class AcousticEngine {
  constructor() {
    this.ctx = null;
    this.stream = null;
    this.micSource = null;
    this.inputBus = null;
    this.analyser = null;
    this.analyserHi = null;

    this.timeBuf = null;
    this.freqBuf = null;
    this.hiBuf = null;

    this.mode = 'idle'; // 'idle' | 'calibrating' | 'mic' | 'test'
    this.noiseFloor = 0.003;
    this.gate = 0.008;

    this.activePresetId = null;
    this.audibleMonitor = false;
    this.monitorGain = null;
    this.synthNodes = null;

    this.pitchHistory = [];
    this.lastRawF0 = 0;

    this.sensitivity = 1.0;
    this.responsiveness = 0.55;

    this.state = this._createRestingState();

    this.raw = {
      rms: 0,
      rmsDb: -90,
      f0: 0,
      note: '—',
      noteHueDeg: 280,
      voicingConfidence: 0,
      voiced: false,
      centroidHz: 0,
      flatness: 0,
      pitchStdSemis: 0,
      pitchStability: 1,
      harmonics: new Float32Array(12),
      harmonicNotes: Array(12).fill('—'),
      harmonicHues: new Float32Array(12).fill(280),
      formants: [0.33, 0.33, 0.33],
      noiseFloor: this.noiseFloor,
      gate: this.gate,
    };
  }

  _createRestingState() {
    // Neutral mother-of-pearl silver-lavender at rest so no arbitrary rainbow clutters silence
    const restPearl = [0.78, 0.74, 0.84];
    const harmColors = new Float32Array(10 * 3);
    for (let i = 0; i < 10; i++) {
      harmColors[i * 3 + 0] = restPearl[0];
      harmColors[i * 3 + 1] = restPearl[1];
      harmColors[i * 3 + 2] = restPearl[2];
    }

    return {
      amp: 0,
      voicedPresence: 0,
      pitchedPresence: 0,   // 0..1 smooth presence of a clear pitched note
      f0Norm: 0.38,
      f0Hz: 220,
      centroidNorm: 0.42,
      flatness: 0.08,
      instability: 0,
      pitchVelocity: 0,
      // Resting harmonics: gentle fundamental presence only, upper overtones dormant
      harmonics: new Float32Array([0.18, 0.10, 0.03, 0.02, 0.015, 0.01, 0.008, 0.006, 0.005, 0.004, 0.003, 0.002]),
      formants: new Float32Array([0.42, 0.34, 0.24]),
      // Live note-mapped colors (smooth RGB triplets for zero popping)
      fundColor: new Float32Array(restPearl),
      harmColors, // 10 x vec3 (for H1..H10)
      acousticPhase: 0,
      ripplePhase: 0,
    };
  }

  async _ensureAudioContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();

      this.inputBus = this.ctx.createGain();
      this.inputBus.gain.value = 1.0;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.25;

      this.analyserHi = this.ctx.createAnalyser();
      this.analyserHi.fftSize = 8192;
      this.analyserHi.smoothingTimeConstant = 0.2;

      this.inputBus.connect(this.analyser);
      this.inputBus.connect(this.analyserHi);

      this.monitorGain = this.ctx.createGain();
      this.monitorGain.gain.value = 0;
      this.monitorGain.connect(this.ctx.destination);

      this.timeBuf = new Float32Array(this.analyser.fftSize);
      this.freqBuf = new Float32Array(this.analyser.frequencyBinCount);
      this.hiBuf = new Float32Array(this.analyserHi.frequencyBinCount);
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  setAudibleMonitor(enabled) {
    this.audibleMonitor = !!enabled;
    if (this.monitorGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.monitorGain.gain.cancelScheduledValues(now);
      this.monitorGain.gain.setTargetAtTime(
        this.audibleMonitor && this.mode === 'test' ? 0.35 : 0.0,
        now,
        0.04
      );
    }
  }

  async startMicrophone(onStatus) {
    this.stopTestTone();
    this.stopMicrophone();

    await this._ensureAudioContext();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('This browser does not support live microphone access.');
    }

    onStatus?.('Connecting to microphone…');
    const timeout = new Promise((_, rej) =>
      setTimeout(() => rej(new Error('Microphone permission request timed out.')), 12000)
    );

    try {
      this.stream = await Promise.race([
        navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        }),
        timeout,
      ]);
    } catch (firstErr) {
      if (firstErr && (firstErr.name === 'NotAllowedError' || firstErr.message?.includes('timed out'))) {
        throw firstErr;
      }
      this.stream = await Promise.race([
        navigator.mediaDevices.getUserMedia({ audio: true }),
        timeout,
      ]);
    }

    this.micSource = this.ctx.createMediaStreamSource(this.stream);
    this.micSource.connect(this.inputBus);
    this.mode = 'calibrating';
    this.pitchHistory = [];

    onStatus?.('Listening to room quiet…');
    const quietReadings = [];
    await new Promise((resolve) => {
      const iv = setInterval(() => {
        if (!this.stream || this.mode !== 'calibrating') {
          clearInterval(iv);
          resolve();
          return;
        }
        this.analyser.getFloatTimeDomainData(this.timeBuf);
        let energy = 0;
        for (let i = 0; i < this.timeBuf.length; i++) energy += this.timeBuf[i] * this.timeBuf[i];
        quietReadings.push(Math.sqrt(energy / this.timeBuf.length));
        if (quietReadings.length >= 10) {
          clearInterval(iv);
          resolve();
        }
      }, 45);
    });

    if (this.mode !== 'calibrating') return;

    quietReadings.sort((a, b) => a - b);
    const medianFloor = quietReadings[Math.floor(quietReadings.length / 2)] || 0.002;
    this.noiseFloor = clamp(medianFloor, 0.001, 0.03);
    this.gate = Math.max(0.0045, this.noiseFloor * 2.6);
    this.raw.noiseFloor = this.noiseFloor;
    this.raw.gate = this.gate;
    this.mode = 'mic';
    onStatus?.('Listening live (local audio only)');
  }

  stopMicrophone() {
    if (this.micSource) {
      try { this.micSource.disconnect(); } catch (_) {}
      this.micSource = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.mode === 'mic' || this.mode === 'calibrating') {
      this.mode = 'idle';
    }
    this.pitchHistory = [];
  }

  async startTestTone(presetId) {
    const preset = TEST_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;

    this.stopMicrophone();
    this.stopTestTone();
    await this._ensureAudioContext();

    const now = this.ctx.currentTime;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(Math.max(0.001, preset.gain), now + 0.14);

    const hWeights = preset.harmonics;
    const sumSq = hWeights.reduce((acc, w) => acc + w * w, 0) || 1;
    const normFactor = 1 / Math.sqrt(sumSq);

    const real = new Float32Array(hWeights.length + 1);
    const imag = new Float32Array(hWeights.length + 1);
    for (let i = 0; i < hWeights.length; i++) {
      const amp = hWeights[i] * normFactor;
      const phase = i * 0.35;
      real[i + 1] = amp * Math.cos(phase);
      imag[i + 1] = amp * Math.sin(phase);
    }

    const osc = this.ctx.createOscillator();
    const wave = this.ctx.createPeriodicWave(real, imag, { disableNormalization: true });
    osc.setPeriodicWave(wave);
    osc.frequency.setValueAtTime(preset.f0, now);

    const nodes = [osc, master];

    if (preset.vibratoRate > 0 && preset.vibratoDepthHz > 0) {
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(preset.vibratoRate, now);
      lfoGain.gain.setValueAtTime(preset.vibratoDepthHz, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now);
      nodes.push(lfo, lfoGain);
    }

    osc.connect(master);

    if (preset.breathGain > 0) {
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const noiseBuf = this.ctx.createBuffer(1, len, sr);
      const data = noiseBuf.getChannelData(0);
      let seed = 0x51a9c3;
      for (let i = 0; i < len; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        data[i] = (seed / 0xffffffff) * 2 - 1;
      }
      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(1900, now);
      bandpass.Q.setValueAtTime(0.55, now);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(preset.breathGain, now);

      noiseSrc.connect(bandpass);
      bandpass.connect(nGain);
      nGain.connect(master);
      noiseSrc.start(now);
      nodes.push(noiseSrc, bandpass, nGain);
    }

    master.connect(this.inputBus);
    master.connect(this.monitorGain);

    this.monitorGain.gain.cancelScheduledValues(now);
    this.monitorGain.gain.setTargetAtTime(this.audibleMonitor ? 0.35 : 0.0, now, 0.05);

    osc.start(now);

    this.synthNodes = { nodes, master };
    this.activePresetId = preset.id;
    this.noiseFloor = 0.0015;
    this.gate = 0.005;
    this.raw.noiseFloor = this.noiseFloor;
    this.raw.gate = this.gate;
    this.mode = 'test';
    this.pitchHistory = [];
  }

  stopTestTone() {
    if (this.synthNodes) {
      const { nodes, master } = this.synthNodes;
      try {
        const now = this.ctx?.currentTime || 0;
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(0.0001, now, 0.03);
      } catch (_) {}
      setTimeout(() => {
        for (const n of nodes) {
          try { if (typeof n.stop === 'function') n.stop(); } catch (_) {}
          try { n.disconnect(); } catch (_) {}
        }
      }, 120);
      this.synthNodes = null;
    }
    this.activePresetId = null;
    if (this.mode === 'test') {
      this.mode = 'idle';
    }
    this.pitchHistory = [];
  }

  _detectPitch(buf, sr) {
    let energy = 0;
    let mean = 0;
    for (let i = 0; i < buf.length; i++) mean += buf[i];
    mean /= buf.length;

    for (let i = 0; i < buf.length; i++) {
      const x = buf[i] - mean;
      energy += x * x;
    }
    const meanEnergy = energy / buf.length;
    const rms = Math.sqrt(meanEnergy);
    if (rms < 0.003) return { rms, f0: 0, confidence: 0 };

    const minLag = Math.floor(sr / 900);
    const maxLag = Math.min(Math.floor(sr / 65), buf.length - 2);
    const corr = new Float32Array(maxLag + 1);
    let maxC = 0;

    for (let lag = minLag; lag <= maxLag; lag++) {
      let c = 0;
      const n = buf.length - lag;
      for (let i = 0; i < n; i++) {
        c += (buf[i] - mean) * (buf[i + lag] - mean);
      }
      c /= n;
      corr[lag] = c;
      if (c > maxC) maxC = c;
    }

    const confidence = clamp(maxC / (meanEnergy + 1e-12), 0, 1);
    if (confidence < 0.42) return { rms, f0: 0, confidence };

    for (let lag = minLag + 1; lag < maxLag; lag++) {
      if (corr[lag] > 0.87 * maxC && corr[lag] >= corr[lag - 1] && corr[lag] >= corr[lag + 1]) {
        const y0 = corr[lag - 1];
        const y1 = corr[lag];
        const y2 = corr[lag + 1];
        const denom = (y0 - 2 * y1 + y2);
        const shift = Math.abs(denom) > 1e-12 ? clamp(0.5 * (y0 - y2) / denom, -0.5, 0.5) : 0;
        return { rms, f0: sr / (lag + shift), confidence };
      }
    }

    return { rms, f0: 0, confidence };
  }

  _measureSpectral(sr) {
    this.analyser.getFloatFrequencyData(this.freqBuf);
    const binHz = sr / this.analyser.fftSize;
    const lo = Math.max(1, Math.floor(80 / binHz));
    const hi = Math.min(this.freqBuf.length - 1, Math.floor(7500 / binHz));

    let sum = 0;
    let wsum = 0;
    let logSum = 0;
    let n = 0;
    let f1E = 0, f2E = 0, f3E = 0;

    for (let i = lo; i <= hi; i++) {
      const db = this.freqBuf[i];
      const mag = Number.isFinite(db) ? Math.pow(10, db / 20) + 1e-9 : 1e-9;
      const f = i * binHz;
      sum += mag;
      wsum += mag * f;
      logSum += Math.log(mag);
      n++;

      const p = mag * mag;
      if (f >= 220 && f < 900) f1E += p;
      else if (f >= 900 && f < 2600) f2E += p;
      else if (f >= 2600 && f < 4800) f3E += p;
    }

    const centroidHz = sum > 1e-9 ? wsum / sum : 0;
    const flatness = n > 0 && sum > 1e-9 ? clamp(Math.exp(logSum / n) / (sum / n), 0, 1) : 0;

    const fTot = f1E + f2E + f3E + 1e-12;
    const c1 = Math.sqrt(f1E / fTot);
    const c2 = Math.sqrt(f2E / fTot);
    const c3 = Math.sqrt(f3E / fTot);
    const cSum = c1 + c2 + c3 || 1;

    return {
      centroidHz,
      flatness,
      formants: [c1 / cSum, c2 / cSum, c3 / cSum],
    };
  }

  _measureHarmonics(f0, sr) {
    this.analyserHi.getFloatFrequencyData(this.hiBuf);
    const binHz = sr / this.analyserHi.fftSize;
    const rawMags = new Float32Array(12);
    let energySum = 0;

    for (let h = 1; h <= 12; h++) {
      const f = h * f0;
      if (f > Math.min(7200, sr * 0.45)) {
        rawMags[h - 1] = 0;
        continue;
      }
      const center = Math.round(f / binHz);
      const halfWidth = Math.max(2, Math.round(center * 0.025));
      let peakDb = -160;
      for (let i = center - halfWidth; i <= center + halfWidth; i++) {
        if (i > 0 && i < this.hiBuf.length && this.hiBuf[i] > peakDb) {
          peakDb = this.hiBuf[i];
        }
      }
      const mag = Math.pow(10, peakDb / 20);
      rawMags[h - 1] = mag;
      energySum += mag * mag;
    }

    const rmsHarm = Math.sqrt(energySum) || 1;
    const out = new Float32Array(12);
    for (let i = 0; i < 12; i++) {
      // Preserve true relative contrast between strong vs quiet overtones (noise floor gate at 0.015)
      const rel = rawMags[i] / rmsHarm;
      out[i] = rel < 0.018 ? 0 : clamp(Math.pow(rel, 0.62), 0, 1);
    }
    return out;
  }

  update(dt, reducedMotion = false) {
    const safeDt = clamp(dt, 0.001, 0.1);
    const active = this.mode === 'mic' || this.mode === 'test';
    const nowMs = performance.now();

    const resp = reducedMotion ? Math.min(this.responsiveness, 0.25) : this.responsiveness;
    const attackRate = 2.5 + resp * 13.0;
    const releaseRate = 0.75 + resp * 2.2;
    const colorRate = 1.8 + resp * 7.5; // silky soft gradient settling for note hues
    const alphaAttack = 1 - Math.exp(-attackRate * safeDt);
    const alphaRelease = 1 - Math.exp(-releaseRate * safeDt);
    const alphaColor = 1 - Math.exp(-colorRate * safeDt);

    if (!active || !this.analyser) {
      this._decayToRest(safeDt, alphaRelease, alphaColor);
      return this.state;
    }

    const sr = this.ctx.sampleRate;
    this.analyser.getFloatTimeDomainData(this.timeBuf);
    const pitch = this._detectPitch(this.timeBuf, sr);
    const spec = this._measureSpectral(sr);

    const effectiveGate = this.gate / clamp(this.sensitivity, 0.4, 2.2);
    const audible = pitch.rms >= effectiveGate;

    let targetAmp = 0;
    if (audible) {
      const ratio = (pitch.rms * this.sensitivity) / Math.max(0.0025, this.gate * 0.75);
      const dbAbove = 20 * Math.log10(Math.max(1, ratio));
      targetAmp = clamp(dbAbove / 32, 0, 1);
    }

    let pitchStdSemis = 0;
    let pitchVelocity = 0;
    let targetInstability = 0;

    if (audible && pitch.f0 > 0) {
      const semis = freqToSemis(pitch.f0);
      if (this.lastRawF0 > 0) {
        pitchVelocity = clamp(semis - freqToSemis(this.lastRawF0), -3, 3);
      }
      this.lastRawF0 = pitch.f0;
      this.pitchHistory.push({ t: nowMs, semis });
    } else if (!audible) {
      this.lastRawF0 = 0;
    }

    while (this.pitchHistory.length && nowMs - this.pitchHistory[0].t > 650) {
      this.pitchHistory.shift();
    }

    if (this.pitchHistory.length >= 4) {
      let meanS = 0;
      for (const p of this.pitchHistory) meanS += p.semis;
      meanS /= this.pitchHistory.length;
      let varS = 0;
      for (const p of this.pitchHistory) {
        const d = p.semis - meanS;
        varS += d * d;
      }
      pitchStdSemis = Math.sqrt(varS / this.pitchHistory.length);
      targetInstability = clamp((pitchStdSemis - 0.06) / 1.05, 0, 1);
    }

    const harm = audible && pitch.f0 > 0 ? this._measureHarmonics(pitch.f0, sr) : null;

    // Store raw diagnostics
    this.raw.rms = pitch.rms;
    this.raw.rmsDb = pitch.rms > 1e-6 ? 20 * Math.log10(pitch.rms) : -90;
    this.raw.f0 = audible ? pitch.f0 : 0;
    this.raw.note = audible && pitch.f0 > 0 ? freqToNoteName(pitch.f0) : '—';
    this.raw.noteHueDeg = audible && pitch.f0 > 0 ? freqToNoteHueDeg(pitch.f0) : 280;
    this.raw.voicingConfidence = pitch.confidence;
    this.raw.voiced = audible;
    this.raw.centroidHz = audible ? spec.centroidHz : 0;
    this.raw.flatness = audible ? spec.flatness : 0;
    this.raw.pitchStdSemis = pitchStdSemis;
    this.raw.pitchStability = 1 - targetInstability;
    this.raw.formants = spec.formants;

    if (harm && pitch.f0 > 0) {
      this.raw.harmonics.set(harm);
      for (let i = 0; i < 12; i++) {
        const hf = pitch.f0 * (i + 1);
        this.raw.harmonicNotes[i] = freqToNoteName(hf);
        this.raw.harmonicHues[i] = freqToNoteHueDeg(hf);
      }
    } else if (!audible) {
      this.raw.harmonics.fill(0);
      this.raw.harmonicNotes.fill('—');
    }

    // Smooth visual state
    const s = this.state;
    const ampAlpha = targetAmp > s.amp ? alphaAttack : alphaRelease;
    s.amp += (targetAmp - s.amp) * ampAlpha;

    const targetPresence = audible ? 1 : 0;
    s.voicedPresence += (targetPresence - s.voicedPresence) * (audible ? alphaAttack : alphaRelease);

    const hasPitch = audible && pitch.f0 > 0;
    s.pitchedPresence += ((hasPitch ? 1 : 0) - s.pitchedPresence) * (hasPitch ? alphaAttack : alphaRelease);

    if (audible) {
      if (pitch.f0 > 0) {
        const targetF0Norm = clamp(Math.log2(pitch.f0 / 75) / Math.log2(680 / 75), 0, 1);
        s.f0Norm += (targetF0Norm - s.f0Norm) * alphaAttack;
        s.f0Hz += (pitch.f0 - s.f0Hz) * alphaAttack;

        // Smoothly settle fundamental note RGB into foreground
        const fRgb = freqToNoteRgb(pitch.f0, 0.86, 0.60);
        s.fundColor[0] += (fRgb[0] - s.fundColor[0]) * alphaColor;
        s.fundColor[1] += (fRgb[1] - s.fundColor[1]) * alphaColor;
        s.fundColor[2] += (fRgb[2] - s.fundColor[2]) * alphaColor;

        // Compute each harmonic's true musical note color (f0 * (h + 1)) for soft background gradients
        for (let h = 0; h < 10; h++) {
          const hFreq = pitch.f0 * (h + 1);
          // Foreground H1-H2 rich & clear; background overtones H3..H10 soft & luminous
          const hRgb = freqToNoteRgb(hFreq, h < 2 ? 0.85 : 0.78, h < 2 ? 0.60 : 0.62);
          s.harmColors[h * 3 + 0] += (hRgb[0] - s.harmColors[h * 3 + 0]) * alphaColor;
          s.harmColors[h * 3 + 1] += (hRgb[1] - s.harmColors[h * 3 + 1]) * alphaColor;
          s.harmColors[h * 3 + 2] += (hRgb[2] - s.harmColors[h * 3 + 2]) * alphaColor;
        }
      }

      const targetCent = clamp(
        Math.log2(Math.max(180, spec.centroidHz) / 260) / Math.log2(3600 / 260),
        0,
        1
      );
      s.centroidNorm += (targetCent - s.centroidNorm) * alphaAttack;

      const targetFlat = clamp((spec.flatness - 0.015) / 0.28, 0, 1);
      s.flatness += (targetFlat - s.flatness) * alphaAttack;

      s.instability += (targetInstability - s.instability) * alphaAttack;
      s.pitchVelocity += (pitchVelocity - s.pitchVelocity) * alphaAttack;

      for (let i = 0; i < 3; i++) {
        s.formants[i] += (spec.formants[i] - s.formants[i]) * alphaAttack;
      }

      if (harm) {
        for (let i = 0; i < 12; i++) {
          s.harmonics[i] += (harm[i] - s.harmonics[i]) * alphaAttack;
        }
      } else {
        // Unpitched breathy sigh: neutral misty presence without arbitrary note colors
        for (let i = 0; i < 12; i++) {
          const breathVal = i < 2 ? 0.16 : 0.08 * spec.formants[Math.min(2, Math.floor(i / 4))];
          s.harmonics[i] += (breathVal - s.harmonics[i]) * alphaAttack;
        }
      }

      const motionScale = reducedMotion ? 0.25 : 1.0;
      s.acousticPhase += safeDt * motionScale * s.amp * (0.45 + 1.35 * s.f0Norm);
      s.ripplePhase += safeDt * motionScale * s.amp * (0.35 + 2.8 * s.instability);
    } else {
      this._decayToRest(safeDt, alphaRelease, alphaColor * 0.55);
    }

    return s;
  }

  _decayToRest(dt, alphaRelease, alphaColor) {
    const rest = this._createRestingState();
    const s = this.state;
    const slowRelease = alphaRelease * 0.65;

    s.amp += (0 - s.amp) * alphaRelease;
    s.voicedPresence += (0 - s.voicedPresence) * alphaRelease;
    s.pitchedPresence += (0 - s.pitchedPresence) * alphaRelease;
    s.f0Norm += (rest.f0Norm - s.f0Norm) * slowRelease;
    s.centroidNorm += (rest.centroidNorm - s.centroidNorm) * slowRelease;
    s.flatness += (rest.flatness - s.flatness) * alphaRelease;
    s.instability += (0 - s.instability) * alphaRelease;
    s.pitchVelocity += (0 - s.pitchVelocity) * alphaRelease;

    for (let i = 0; i < 12; i++) {
      s.harmonics[i] += (rest.harmonics[i] - s.harmonics[i]) * slowRelease;
    }
    for (let i = 0; i < 3; i++) {
      s.formants[i] += (rest.formants[i] - s.formants[i]) * slowRelease;
      s.fundColor[i] += (rest.fundColor[i] - s.fundColor[i]) * alphaColor;
    }
    for (let i = 0; i < 30; i++) {
      s.harmColors[i] += (rest.harmColors[i] - s.harmColors[i]) * alphaColor;
    }

    if (this.mode === 'idle') {
      this.raw.rms = 0;
      this.raw.rmsDb = -90;
      this.raw.f0 = 0;
      this.raw.note = '—';
      this.raw.voiced = false;
      this.raw.voicingConfidence = 0;
      this.raw.centroidHz = 0;
      this.raw.flatness = 0;
      this.raw.pitchStdSemis = 0;
      this.raw.pitchStability = 1;
      this.raw.harmonics.fill(0);
      this.raw.harmonicNotes.fill('—');
    }
  }

  dispose() {
    this.stopTestTone();
    this.stopMicrophone();
    if (this.ctx) {
      try { this.ctx.close(); } catch (_) {}
      this.ctx = null;
    }
  }
}
