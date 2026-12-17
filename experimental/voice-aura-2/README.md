# Voice Aura 2.0 · Experimental Prototype (Saved Milestone 1)

Isolated experimental build for Haptic Body. Production files (`index.html`, `voice-aura.html`, `portrait.js`, `voice-range-ladder.html`) are untouched.

## Files
- `index.html` — Uncluttered Inner Bloom mirror UI, primary controls (`Start Microphone`, `Freeze Moment`, `Save PNG`, `Auto-hold after singing`, `Zoom`, `Reduced motion`), and collapsed drawers.
- `acoustic-engine.js` — Local-only Web Audio dual-analyser engine (`2048` + `8192` FFT) measuring fundamental pitch (`f0`, `65–900 Hz`, parabolic peak interpolation), calibrated RMS amplitude, `H1–H12` harmonic distribution + `F1/F2/F3` formant ratios, spectral centroid, spectral flatness, and rolling pitch stability, plus Haptic Body's 12-note smooth chromatic color mapping and synthetic test tones.
- `bloom-renderer.js` — Zero-dependency 3D WebGL renderer featuring:
  - Quiet empty translucent mother-of-pearl shell in silence with subtle respiratory breathing & floating poise.
  - Logarithmic ~2-turn spiral shell back replacing the spherical pole point.
  - Fundamental note (`f0`) settling as a soft gradient hue in the foreground (core, forward `H1–H2` filaments, and subtle front rim tint).
  - Active overtones (`H3–H10`) blooming as recessed background soft gradient expressions and deep filaments in each overtone's own musical note color.
- `app.js` — Orbit/zoom controls, peak-phrase memory, Freeze Moment / Auto-hold modes, high-res transparent-background local PNG export, and live diagnostic readouts.

## Acoustic-to-Visual Mapping (Milestone 1)
| Measurement | Visual Target |
|---|---|
| Fundamental Note (`f0`) | Foreground soft gradient hue (12-note chromatic scale) + outer shell fold frequency & filament helical twist |
| Overtones (`H3–H12`) & Formants | Recessed background soft gradient clouds & deep filaments (each in its own note color) + subtle shell asymmetry |
| RMS Amplitude | Fills empty resting shell from center outward, expanding foreground bloom & aperture |
| Spectral Centroid | Mother-of-pearl thin-film iridescence phase & pearl highlight temperature |
| Spectral Flatness | Membrane micro-grain / frosted translucency & filament feathering vs. sleek sheen |
| Pitch Stability | Central convergence focus knot vs. orbital crossing & traveling wave interference |

## Run Locally
From the repository root:
```bash
python3 -m http.server 8080 --bind 127.0.0.1
```
Open `http://127.0.0.1:8080/experimental/voice-aura-2/`.
