/**
 * Voice Aura 2.0 — 3D WebGL Inner Bloom Renderer
 *
 * - Rests in silence as a quiet, empty, translucent mother-of-pearl shell.
 * - As sound enters, the space fills deterministically from live acoustic measurements:
 *     * Fundamental note (f0) settles as a soft gradient hue in the FOREGROUND
 *       (convergence bloom, foreground H1–H2 filaments, and subtle front rim wash).
 *     * Active overtones (H3–H10) bloom as soft gradient expressions in the BACKGROUND
 *       (recessed volumetric gradient clouds & deep filaments in each overtone's note color).
 *     * Outer mother-of-pearl membrane preserves organic dimensionality, rainbow
 *       thin-film iridescence, and flatness-driven surface texture.
 */

const BG_VS = `
precision highp float;
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.999, 1.0);
}
`;

const BG_FS = `
precision highp float;
varying vec2 vUv;
uniform float uAmp;
uniform vec3 uFundColor;
void main() {
  vec2 p = (vUv - 0.5) * vec2(1.42, 1.38);
  float d = length(p);
  vec3 centerCol = vec3(0.145, 0.036, 0.125)
                 + (vec3(0.024, 0.010, 0.028) + uFundColor * 0.022) * uAmp;
  vec3 edgeCol   = vec3(0.052, 0.012, 0.064);
  vec3 col = mix(centerCol, edgeCol, smoothstep(0.0, 0.88, d));
  gl_FragColor = vec4(col, 1.0);
}
`;

const MEMBRANE_VS = `
precision highp float;

attribute vec2 aUV; // x = t in [0, 2*PI], y = v in [0, 1]

uniform mat3 uRot;
uniform float uZoom;
uniform float uAspect;

uniform float uAmp;
uniform float uF0Norm;
uniform float uCentroid;
uniform float uFlatness;
uniform float uInstability;
uniform float uAcousticPhase;
uniform float uRipplePhase;
uniform float uBreathTime;
uniform vec3 uFormants;
uniform float uHarm[12];

varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec2 vUV;

vec3 evalMembrane(float t, float v) {
  // Subtle, slow somatic breathing motion of the shell throughout (including silence);
  // purely ambient poise—does not simulate voice or fill the empty interior.
  float breathCycle = sin(uBreathTime * 0.72); // ~8.7s calm respiratory rhythm
  float phase = 1.05 + uF0Norm * 2.10 + uAcousticPhase * 0.52 + uBreathTime * 0.14;
  float twist = 0.48 + 0.14 * uF0Norm + 0.05 * uFormants.y + 0.018 * sin(uBreathTime * 0.45);
  float u = t + twist * v;

  // Fundamental pitch smoothly shifts spatial wave fold density
  float modeLow  = cos(3.0 * u + phase + 1.1 * v);
  float modeMid  = cos(4.0 * u + phase + 1.3 * v);
  float modeHigh = sin(6.0 * u - phase * 0.85 + 2.0 * v);
  float pitchWave = mix(modeLow, modeMid, clamp(uF0Norm * 1.5, 0.0, 1.0))
                  + 0.34 * uF0Norm * modeHigh;

  // Harmonic distribution creates organic asymmetry when sounding
  float hAsym =
      (uHarm[0] - 0.18) * 0.080 * cos(2.0 * u - 0.6 * v + 0.4)
    + (uHarm[2] - 0.03) * 0.105 * sin(3.0 * u + 1.2 * v - 0.8)
    + (uHarm[4] - 0.015) * 0.095 * cos(5.0 * u - 1.5 * v + 1.3)
    + (uHarm[7] - 0.006) * 0.080 * sin(7.0 * u + 2.2 * v - 0.4);

  // Coherent traveling wave interference driven purely by pitch instability
  float ripple = uInstability * (
      0.044 * sin(14.0 * v - uRipplePhase * 3.2 + 2.0 * u)
    + 0.024 * cos(5.0 * u + uRipplePhase * 2.1)
  );

  // Curled organic lip at the open front mouth (v near 0)
  float lip = exp(-v * 17.0);
  float lipWave = (0.19 + 0.08 * uAmp + 0.06 * uFormants.z)
                * sin(3.0 * t + phase + uRipplePhase * 0.6) * lip;

  // Front bowl aperture & organic radial modulation
  float bowlV = clamp(v / 0.58, 0.0, 1.0);
  float angleStart = 0.74 - 0.10 * uAmp - 0.03 * uFormants.y;
  float angle = angleStart + 1.52 * bowlV + lipWave;

  float radialScale = (240.0 + 22.0 * uAmp + 9.0 * (uFormants.x - uFormants.z))
                    * (1.0 - 0.05 * uF0Norm)
                    * (1.0 + 0.018 * breathCycle);
  float radialMod = 1.0
                  + (0.086 + 0.030 * uAmp) * pitchWave
                  + 0.034 * sin(7.0 * u - v * 5.0 + uAcousticPhase * 0.3 + uBreathTime * 0.22)
                  + hAsym * (0.92 * uAmp)
                  + ripple;

  float rCup = radialScale * sin(angle) * radialMod
             + (13.0 + 4.0 * uAmp) * lip * cos(28.0 * v);

  // --- Logarithmic Seashell Spiral on the Back (replaces the spherical pole point) ---
  // Smoothly transitions from the open undulating front mouth (v=0) into a ~2-turn
  // coiled abalone/nautilus mother-of-pearl spire tucked cleanly behind the vessel (v->1).
  float sp = clamp((v - 0.30) / 0.70, 0.0, 1.0);
  float spSmooth = sp * sp * (3.0 - 2.0 * sp);
  float decay = exp(-2.25 * sp);

  // Spiral turn angle (~2.0 full logarithmic whorls around the rear of the shell)
  float theta = 4.0 * 3.14159265 * pow(sp, 1.18);

  // Spine radius rises off-center behind the shoulder, then coils logarithmically inward
  float spineRise = smoothstep(0.12, 0.42, v);
  float spineR = (106.0 + 10.0 * uAmp) * spineRise * decay;

  // Spiral spine center in 3D (remains behind the cavity so front bloom stays completely open)
  float zBowl = (176.0 + 18.0 * uAmp) * cos(angle);
  float zSpire = -112.0 - 62.0 * spSmooth - 24.0 * sp * (1.0 - 0.5 * decay);
  float cz = mix(zBowl, zSpire, smoothstep(0.28, 0.56, v));

  vec3 spine = vec3(
    spineR * cos(theta + 0.55),
    spineR * sin(theta + 0.55) - 10.0 * spineRise * decay,
    cz
  );

  // Taper cross-section smoothly into a rounded coiled shell whorl with fine growth ribs
  float whorlRib = 1.0 + 0.045 * sin(18.0 * sp + 2.0 * t);
  float rSpiral = ((82.0 + 10.0 * uAmp) * decay + 5.5) * whorlRib * (0.92 + 0.08 * radialMod);
  float rTube = mix(rCup, rSpiral, smoothstep(0.30, 0.60, v));

  // Orthonormal frame that turns smoothly from the open front XY mouth into the spiral tube plane
  vec3 eR = vec3(cos(theta + 0.55), sin(theta + 0.55), 0.0);
  vec3 eT = vec3(-sin(theta + 0.55), cos(theta + 0.55), 0.0);
  vec3 eZ = vec3(0.0, 0.0, 1.0);

  float tiltAng = 1.46 * smoothstep(0.20, 0.68, v);
  vec3 axis1 = eR;
  vec3 axis2 = cos(tiltAng) * eT - sin(tiltAng) * eZ;

  // Keep t seamlessly periodic around the cross-section with zero seam
  float phi = u - (theta + 0.55) * (1.0 - smoothstep(0.20, 0.55, v));

  // Preserve the front undulating axial waves near the open mouth, fading gracefully into the spiral
  float frontWaveFade = 1.0 - smoothstep(0.25, 0.58, v);
  float zFrontWave = sin(angle) * (
      (24.0 + 10.0 * uAmp) * sin(4.0 * u + phase + 1.3 * v)
    + (11.0 + 5.0 * uFormants.y) * sin(6.0 * u - 0.8 * v)
    + (22.0 + 5.0 * uAmp) * lip * sin(37.0 * v)
    + 16.0 * uAmp * hAsym
  ) * frontWaveFade;

  return spine + (rTube * cos(phi)) * axis1 + (rTube * sin(phi)) * axis2 + vec3(0.0, 0.0, zFrontWave);
}

void main() {
  float t = aUV.x;
  float v = aUV.y;

  vec3 pos = evalMembrane(t, v);

  float dt = 0.012;
  float dv = 0.008;
  vec3 pu = evalMembrane(t + dt, v) - evalMembrane(t - dt, v);
  vec3 pv = evalMembrane(t, min(1.0, v + dv)) - evalMembrane(t, max(0.0, v - dv));
  vec3 nLocal = normalize(cross(pu, pv));

  vec3 pView = uRot * pos;
  vec3 nView = normalize(uRot * nLocal);

  float persp = uZoom * 1050.0 / max(180.0, 1050.0 - pView.z);
  vec2 ndc = vec2(pView.x * persp / (325.0 * uAspect), -pView.y * persp / 325.0);
  float depthZ = clamp(-pView.z / 700.0, -0.95, 0.95);

  gl_Position = vec4(ndc, depthZ, 1.0);
  vNormalView = nView;
  vViewPos = pView;
  vLocalPos = pos;
  vUV = aUV;
}
`;

const MEMBRANE_FS = `
precision highp float;

uniform float uAmp;
uniform float uPitched;
uniform float uCentroid;
uniform float uFlatness;
uniform float uAcousticPhase;
uniform float uBreathTime;
uniform float uPassSide; // -1.0 = rear wall behind gradients, +1.0 = front translucent lip/wall
uniform vec3 uFundColor;

varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec2 vUV;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float valueNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}

void main() {
  if (uPassSide < 0.0 && vViewPos.z >= 0.0) discard;
  if (uPassSide > 0.0 && vViewPos.z < 0.0) discard;

  vec3 N = normalize(vNormalView);
  if (!gl_FrontFacing) N = -N;

  float f = 1.0 - clamp(abs(N.z), 0.0, 1.0);
  float t = vUV.x;
  float v = vUV.y;

  // Tactile organic micro-grain & connective-tissue striations (Flatness controls frosted texture)
  float grain1 = valueNoise(vLocalPos * 0.052);
  float grain2 = valueNoise(vLocalPos * 0.145);
  float organicGrain = (grain1 * 0.65 + grain2 * 0.35) - 0.5;
  float striation = sin(113.0 * v + 3.0 * t + 1.5 * grain1);

  vec3 pN = normalize(N + vec3(organicGrain, -organicGrain * 0.7, 0.0) * (0.02 + 0.28 * uFlatness));

  // Dual glossy specular highlights softened into velvety matte when breathy
  vec3 L1 = normalize(vec3(0.34, 0.54, 0.77));
  vec3 L2 = normalize(vec3(-0.85, -0.35, 0.39));
  float exp1 = mix(24.0, 6.5, uFlatness);
  float exp2 = mix(34.0, 9.5, uFlatness);
  float shine = pow(abs(dot(pN, L1)), exp1)
              + 0.80 * pow(abs(dot(pN, L2)), exp2);
  shine *= mix(1.0 + 0.14 * uCentroid, 0.55, uFlatness);

  // Curled lip highlight
  float rim = exp(-v * 44.0);

  // Thin-film mother-of-pearl rainbow interference wave shifted by Spectral Centroid
  float centShift = (uCentroid - 0.42) * 2.4;
  float wave = 10.0 * f
             + 4.0 * v
             + 2.0 * sin(3.0 * t + v * 6.0)
             + 0.4 * sin(v * 88.0 + t * 2.0)
             + centShift
             + 0.32 * uAcousticPhase
             + 0.16 * sin(uBreathTime * 0.55);

  // Quiet, understated smoky-pearl shell at rest; awakens into luminous mother-of-pearl with sound
  float wake = smoothstep(0.0, 0.55, uAmp);

  float restLight = (64.0 + 52.0 * f + 24.0 * (-pN.y) + 104.0 * shine + 86.0 * rim + 5.0 * striation) / 255.0;
  float activeLight = (
      112.0
    + 58.0 * f
    + 30.0 * (-pN.y)
    + (122.0 + 18.0 * uAmp) * shine
    + (92.0 + 18.0 * uAmp) * rim
    + 7.0 * striation
    + 34.0 * uFlatness * organicGrain
  ) / 255.0;
  float light = mix(restLight, activeLight, wake);

  // Rainbow iridescence awakens gently from soft smoky lavender-pearl into lush mother-of-pearl
  float iridScale = mix(0.36, mix(1.06, 0.70, uFlatness), wake);
  vec3 pearlColor = vec3(
    light + (28.0 + 46.0 * iridScale * cos(wave)) / 255.0,
    light + (12.0 + 36.0 * iridScale * cos(wave + 1.65)) / 255.0,
    light + (40.0 + 44.0 * iridScale * cos(wave + 3.40)) / 255.0
  );

  // On the front rim & folds, softly catch a translucent wash of the fundamental note's hue
  float noteWash = (uPassSide > 0.0 ? 0.32 : 0.14) * wake * uPitched * (0.35 + 0.65 * (f + rim * 0.6));
  vec3 color = mix(pearlColor, mix(pearlColor, uFundColor * 1.12, 0.68), clamp(noteWash, 0.0, 0.42));

  // Frosted connective-tissue veil when breathy (high flatness)
  color += vec3(0.78, 0.74, 0.84) * (0.14 * uFlatness * (0.5 + organicGrain) * wake);
  color = clamp(color, 0.0, 1.0);

  // Translucent alpha: clear open window straight-on so inner gradients shine cleanly,
  // quiet smoky translucency at rest and luminous pearlescent folds when sounding
  float ridge = 24.0 * pow(sin(v * 14.0), 2.0);
  float baseAlpha = mix(24.0, 52.0, wake);
  float alpha = min(242.0,
      baseAlpha
    + mix(98.0, 132.0, wake) * f * f
    + mix(104.0, 134.0, wake) * shine
    + mix(112.0, 130.0, wake) * rim
    + ridge * (0.4 + 0.6 * wake)
    + 28.0 * uFlatness * (0.55 + organicGrain) * wake
  ) / 255.0;

  if (uPassSide < 0.0) {
    alpha *= mix(0.30, 0.38, wake);
  }

  gl_FragColor = vec4(color, alpha);
}
`;

/**
 * Soft Volumetric Gradient Cloud shader used for TWO distinct depth layers:
 *   - Background Overtone Gradients (uLayer == 0): recessed soft aura blooms in each active overtone's note color
 *   - Foreground Fundamental Gradient (uLayer == 1): soft note hue settling into the foreground & convergence core
 */
const GRADIENT_VS = `
precision highp float;

attribute vec2 aQuad; // [-1, 1]

uniform mat3 uRot;
uniform float uZoom;
uniform float uAspect;
uniform vec3 uCenter;
uniform float uRadius;

varying vec2 vQuad;

void main() {
  vec3 pView = uRot * uCenter;
  float persp = uZoom * 1050.0 / max(180.0, 1050.0 - pView.z);
  vec2 centerNdc = vec2(pView.x * persp / (325.0 * uAspect), -pView.y * persp / 325.0);
  vec2 offsetNdc = vec2(aQuad.x * uRadius * persp / (325.0 * uAspect), aQuad.y * uRadius * persp / 325.0);

  gl_Position = vec4(centerNdc + offsetNdc, 0.0, 1.0);
  vQuad = aQuad;
}
`;

const GRADIENT_FS = `
precision highp float;

uniform vec3 uColor;
uniform vec3 uCoreColor;
uniform float uOpacity;
uniform float uSoftness; // higher = softer wide watercolor gradient, lower = tighter core
uniform float uCoreMix;  // 0 for background overtone gradients, >0 for foreground convergence core

varying vec2 vQuad;

void main() {
  float d = length(vQuad);
  if (d > 1.0) discard;

  // Smooth bell-shaped gradient falloff with zero hard edge
  float outer = pow(max(0.0, 1.0 - d), uSoftness);
  float gauss = exp(-d * d * (uSoftness * 1.35));
  float inner = exp(-d * d * 11.0);

  float shape = mix(outer * 0.55 + gauss * 0.45, outer * 0.42 + gauss * 0.58 + inner * 0.65, uCoreMix);
  vec3 col = mix(uColor, uCoreColor, inner * uCoreMix);
  float alpha = clamp(uOpacity * shape, 0.0, 0.92);

  gl_FragColor = vec4(col, alpha);
}
`;

const FILAMENT_VS = `
precision highp float;

// aData0: (t in [0, 2*PI], v in [-0.5, 0.5], bundleIdx in [0..9] or -1 for veil, ribFlag)
// aData1: (microOffset q, strandPhase)
attribute vec4 aData0;
attribute vec2 aData1;

uniform mat3 uRot;
uniform float uZoom;
uniform float uAspect;

uniform float uAmp;
uniform float uPitched;
uniform float uF0Norm;
uniform float uCentroid;
uniform float uFlatness;
uniform float uInstability;
uniform float uPitchVel;
uniform float uAcousticPhase;
uniform float uRipplePhase;
uniform vec3 uFormants;
uniform float uHarm[12];
uniform vec3 uFundColor;
uniform vec3 uHarmColors[10];
uniform float uLayerPass; // 0.0 = background veil + recessed overtones (H3..H10), 1.0 = foreground fundamental (H1..H2)

varying vec3 vColor;
varying float vAlpha;

void main() {
  float t = aData0.x;
  float v = aData0.y;
  float bIdx = aData0.z;
  float isRib = aData0.w;
  float q = aData1.x;
  float strandSeed = aData1.y;

  // Separate background overtones (pass 0) from foreground fundamental (pass 1)
  bool isForeground = (bIdx >= -0.5 && bIdx < 1.5); // H1 (0) and H2 (1)
  if (uLayerPass < 0.5 && isForeground) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vColor = vec3(0.0);
    vAlpha = 0.0;
    return;
  }
  if (uLayerPass > 0.5 && !isForeground) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vColor = vec3(0.0);
    vAlpha = 0.0;
    return;
  }

  // Empty shell in silence: smooth emergence strictly as sound enters (0 at uAmp == 0)
  float fill = smoothstep(0.01, 0.28, uAmp);
  if (fill <= 0.001) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vColor = vec3(0.0);
    vAlpha = 0.0;
    return;
  }

  vec3 pos;
  vec3 col = uFundColor;
  float alpha = 0.0;
  float phase = 1.05 + uF0Norm * 2.10 + uAcousticPhase * 0.52;

  if (bIdx < -0.5) {
    // --- Background Interior Connective-Tissue Veil (softly tinted by overtones & fundamental) ---
    float vv = (v + 0.5) * 6.2831853;
    float u = t + (0.29 + 0.08 * uF0Norm) * sin(vv + 2.0 * t);
    float r = (156.0 + 28.0 * uAmp)
            + (22.0 + 7.0 * uFormants.x) * cos(5.0 * u + phase)
            + 15.0 * sin(3.0 * u - vv)
            + (30.0 + 9.0 * uFormants.y) * cos(vv + 3.0 * u)
            + (10.0 + 5.0 * uFormants.z) * sin(7.0 * u + vv);
    // Gently recessed toward back of cavity
    float z = (78.0 + 14.0 * uAmp) * sin(vv + 3.0 * u) + 42.0 * cos(2.0 * u) - 24.0;

    r += uFlatness * 14.0 * sin(strandSeed * 19.0 + 4.0 * t);
    pos = vec3(r * cos(u), r * sin(u), z);

    // Blend subtle dominant overtone hue into the delicate interior veil
    vec3 otTint = uHarmColors[2] * uHarm[2] + uHarmColors[4] * uHarm[4] + uHarmColors[6] * uHarm[6] + uFundColor * 0.25;
    float otSum = uHarm[2] + uHarm[4] + uHarm[6] + 0.25;
    col = mix(vec3(0.76, 0.68, 0.84), otTint / otSum, 0.72 * uPitched);
    alpha = (0.018 + 0.014 * pow(cos(6.0 * vv), 8.0)) * fill * (0.35 + 0.75 * uAmp);
  } else {
    int hi = int(bIdx + 0.5);
    float hEnergy = 0.0;
    vec3 hColor = uFundColor;

    if (hi == 0)      { hEnergy = uHarm[0]; hColor = uHarmColors[0]; }
    else if (hi == 1) { hEnergy = uHarm[1]; hColor = uHarmColors[1]; }
    else if (hi == 2) { hEnergy = uHarm[2]; hColor = uHarmColors[2]; }
    else if (hi == 3) { hEnergy = uHarm[3]; hColor = uHarmColors[3]; }
    else if (hi == 4) { hEnergy = uHarm[4]; hColor = uHarmColors[4]; }
    else if (hi == 5) { hEnergy = uHarm[5]; hColor = uHarmColors[5]; }
    else if (hi == 6) { hEnergy = uHarm[6]; hColor = uHarmColors[6]; }
    else if (hi == 7) { hEnergy = uHarm[7]; hColor = uHarmColors[7]; }
    else if (hi == 8) { hEnergy = 0.7 * uHarm[8] + 0.3 * uHarm[10]; hColor = uHarmColors[8]; }
    else              { hEnergy = 0.7 * uHarm[9] + 0.3 * uHarm[11]; hColor = uHarmColors[9]; }

    // Gate silent overtones completely out so ONLY active overtones appear in the background!
    float presence = isForeground
      ? clamp(0.45 + 0.75 * hEnergy, 0.0, 1.0)
      : smoothstep(0.06, 0.42, hEnergy);

    float hNorm = bIdx / 9.0;

    // Space fills outward from the central convergence point as uAmp & hEnergy rise
    float radialBase = isForeground
      ? (24.0 + (78.0 + 28.0 * hEnergy) * (0.35 + 0.75 * uAmp))
      : (30.0 + (62.0 + 68.0 * hEnergy + 18.0 * hNorm * hEnergy) * (0.30 + 0.78 * uAmp));

    float fanSpread = (isForeground ? 34.0 : 28.0) * (1.0 + 0.90 * uFlatness);
    float r = (radialBase + v * fanSpread) * (1.0 - cos(t));

    // Organic angular distribution + pitch helical twist
    float baseAngle = isForeground
      ? (bIdx * 3.14159 + phase * 0.38 + v * 0.65)
      : (bIdx * 0.7854 + 0.16 * sin(bIdx * 2.1) + phase * 0.42);

    float twist = (0.46 + 0.32 * uF0Norm) * sin(t)
                + v * (0.36 + 0.36 * uFlatness)
                + q * (1.0 + 1.5 * uFlatness) * sin(3.0 * t + uRipplePhase)
                + 0.19 * cos(2.0 * t);

    float waveRipple = uInstability * 0.26 * sin(4.0 * t - uRipplePhase * 3.4 + bIdx * 0.9);
    float u = baseAngle + twist + waveRipple;

    // Spatial depth staging:
    //   - Foreground fundamental (H1–H2) arches gently FORWARD (+z toward viewer)
    //   - Background overtones (H3–H10) sweep DEEPER into the rear cavity (-z)
    float depthBias = isForeground ? 34.0 * (1.0 - cos(t)) * 0.5 : -46.0 * (1.0 - cos(t)) * 0.5;
    float zSweep = (isForeground ? 56.0 : 78.0) * sin(t + bIdx * 1.85)
                 + v * (48.0 + 24.0 * uFlatness)
                 + 18.0 * cos(3.0 * t + v)
                 + depthBias;

    // Central point of convergence focus
    float convergeWeight = 0.5 * (1.0 + cos(t));
    vec3 centerWeave = vec3(
      11.0 * sin(t) + 18.0 * uInstability * cos(uRipplePhase * 2.2 + bIdx * 0.6) * convergeWeight,
      (16.0 * uInstability * sin(uRipplePhase * 1.7 + bIdx * 0.8) + 8.0 * uPitchVel) * convergeWeight,
      14.0 * uInstability * sin(uRipplePhase * 2.6 - bIdx * 0.5) * convergeWeight
    );

    pos = vec3(r * cos(u), r * sin(u), zSweep) + centerWeave;

    // Soft gradient coloring:
    //   - Foreground (H1–H2): luminous pearl-white core melting softly into the fundamental note hue!
    //   - Background (H3–H10): soft gradient transitioning from fundamental hue near center
    //     into each overtone's own musical note hue along the background arches!
    vec3 pearlWhite = mix(vec3(1.0, 0.95, 0.96), vec3(0.92, 0.98, 1.0), uCentroid);
    float outerGrad = smoothstep(0.05, 0.85, 0.5 * (1.0 - cos(t))); // 0 at center, 1 at outer petal

    if (isForeground) {
      vec3 noteTone = mix(vec3(0.84, 0.80, 0.88), uFundColor, uPitched);
      col = mix(pearlWhite, noteTone, 0.22 + 0.78 * outerGrad);
      // Gentle breath softening when flat/airy
      col = mix(col, vec3(0.86, 0.84, 0.90), 0.25 * uFlatness);
    } else {
      vec3 otNote = mix(vec3(0.76, 0.72, 0.84), hColor, uPitched);
      vec3 centerBridge = mix(uFundColor, otNote, 0.45);
      col = mix(centerBridge, otNote, outerGrad);
      col = mix(col, vec3(0.80, 0.78, 0.86), 0.30 * uFlatness);
    }

    float envFalloff = 1.06 - abs(v) * 1.42;
    float ribBoost = isRib > 0.5 ? (isForeground ? 2.2 : 1.75) : 1.0;
    float breathSoften = mix(1.0, 0.72, uFlatness);

    float baseEmit = isForeground
      ? (0.048 + 0.095 * uAmp) * presence
      : (0.020 + 0.088 * hEnergy) * presence * (0.45 + 0.65 * uAmp);

    // Soften outer tips slightly so strands dissolve into the gradient auras
    float tipFade = 0.55 + 0.45 * sin(t * 0.5);
    alpha = baseEmit * fill * envFalloff * ribBoost * breathSoften * tipFade;
  }

  vec3 pView = uRot * pos;
  float persp = uZoom * 1050.0 / max(180.0, 1050.0 - pView.z);
  vec2 ndc = vec2(pView.x * persp / (325.0 * uAspect), -pView.y * persp / 325.0);
  float depthZ = clamp(-pView.z / 700.0, -0.95, 0.95);

  gl_Position = vec4(ndc, depthZ, 1.0);
  vColor = col;
  vAlpha = clamp(alpha, 0.0, 0.88);
}
`;

const FILAMENT_FS = `
precision highp float;

varying vec3 vColor;
varying float vAlpha;

void main() {
  if (vAlpha <= 0.001) discard;
  gl_FragColor = vec4(vColor, vAlpha);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`WebGL shader error: ${log}`);
  }
  return shader;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`WebGL program link error: ${log}`);
  }
  return prog;
}

export class BloomRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      depth: true,
      preserveDrawingBuffer: false,
    });

    if (!this.gl) {
      throw new Error('WebGL is not available in this browser.');
    }

    this.yaw = 0.12;
    this.tilt = 0.19;
    this.zoom = 1.0;

    this._initPrograms();
    this._buildQuadGeometry();
    this._buildMembraneGeometry();
    this._buildFilamentGeometry();
    this.resize();
  }

  _initPrograms() {
    const gl = this.gl;

    this.bgProg = createProgram(gl, BG_VS, BG_FS);
    this.bLoc = {
      aPos: gl.getAttribLocation(this.bgProg, 'aPos'),
      uAmp: gl.getUniformLocation(this.bgProg, 'uAmp'),
      uFundColor: gl.getUniformLocation(this.bgProg, 'uFundColor'),
    };

    this.membraneProg = createProgram(gl, MEMBRANE_VS, MEMBRANE_FS);
    this.mLoc = {
      aUV: gl.getAttribLocation(this.membraneProg, 'aUV'),
      uRot: gl.getUniformLocation(this.membraneProg, 'uRot'),
      uZoom: gl.getUniformLocation(this.membraneProg, 'uZoom'),
      uAspect: gl.getUniformLocation(this.membraneProg, 'uAspect'),
      uAmp: gl.getUniformLocation(this.membraneProg, 'uAmp'),
      uPitched: gl.getUniformLocation(this.membraneProg, 'uPitched'),
      uF0Norm: gl.getUniformLocation(this.membraneProg, 'uF0Norm'),
      uCentroid: gl.getUniformLocation(this.membraneProg, 'uCentroid'),
      uFlatness: gl.getUniformLocation(this.membraneProg, 'uFlatness'),
      uInstability: gl.getUniformLocation(this.membraneProg, 'uInstability'),
      uAcousticPhase: gl.getUniformLocation(this.membraneProg, 'uAcousticPhase'),
      uRipplePhase: gl.getUniformLocation(this.membraneProg, 'uRipplePhase'),
      uBreathTime: gl.getUniformLocation(this.membraneProg, 'uBreathTime'),
      uFormants: gl.getUniformLocation(this.membraneProg, 'uFormants'),
      uHarm: gl.getUniformLocation(this.membraneProg, 'uHarm'),
      uPassSide: gl.getUniformLocation(this.membraneProg, 'uPassSide'),
      uFundColor: gl.getUniformLocation(this.membraneProg, 'uFundColor'),
    };

    this.gradProg = createProgram(gl, GRADIENT_VS, GRADIENT_FS);
    this.gLoc = {
      aQuad: gl.getAttribLocation(this.gradProg, 'aQuad'),
      uRot: gl.getUniformLocation(this.gradProg, 'uRot'),
      uZoom: gl.getUniformLocation(this.gradProg, 'uZoom'),
      uAspect: gl.getUniformLocation(this.gradProg, 'uAspect'),
      uCenter: gl.getUniformLocation(this.gradProg, 'uCenter'),
      uRadius: gl.getUniformLocation(this.gradProg, 'uRadius'),
      uColor: gl.getUniformLocation(this.gradProg, 'uColor'),
      uCoreColor: gl.getUniformLocation(this.gradProg, 'uCoreColor'),
      uOpacity: gl.getUniformLocation(this.gradProg, 'uOpacity'),
      uSoftness: gl.getUniformLocation(this.gradProg, 'uSoftness'),
      uCoreMix: gl.getUniformLocation(this.gradProg, 'uCoreMix'),
    };

    this.filamentProg = createProgram(gl, FILAMENT_VS, FILAMENT_FS);
    this.fLoc = {
      aData0: gl.getAttribLocation(this.filamentProg, 'aData0'),
      aData1: gl.getAttribLocation(this.filamentProg, 'aData1'),
      uRot: gl.getUniformLocation(this.filamentProg, 'uRot'),
      uZoom: gl.getUniformLocation(this.filamentProg, 'uZoom'),
      uAspect: gl.getUniformLocation(this.filamentProg, 'uAspect'),
      uAmp: gl.getUniformLocation(this.filamentProg, 'uAmp'),
      uPitched: gl.getUniformLocation(this.filamentProg, 'uPitched'),
      uF0Norm: gl.getUniformLocation(this.filamentProg, 'uF0Norm'),
      uCentroid: gl.getUniformLocation(this.filamentProg, 'uCentroid'),
      uFlatness: gl.getUniformLocation(this.filamentProg, 'uFlatness'),
      uInstability: gl.getUniformLocation(this.filamentProg, 'uInstability'),
      uPitchVel: gl.getUniformLocation(this.filamentProg, 'uPitchVel'),
      uAcousticPhase: gl.getUniformLocation(this.filamentProg, 'uAcousticPhase'),
      uRipplePhase: gl.getUniformLocation(this.filamentProg, 'uRipplePhase'),
      uFormants: gl.getUniformLocation(this.filamentProg, 'uFormants'),
      uHarm: gl.getUniformLocation(this.filamentProg, 'uHarm'),
      uFundColor: gl.getUniformLocation(this.filamentProg, 'uFundColor'),
      uHarmColors: gl.getUniformLocation(this.filamentProg, 'uHarmColors'),
      uLayerPass: gl.getUniformLocation(this.filamentProg, 'uLayerPass'),
    };
  }

  _buildQuadGeometry() {
    const gl = this.gl;
    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
    this.quadVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVBO);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
  }

  _buildMembraneGeometry() {
    const gl = this.gl;
    // Higher meridional resolution (M=140) keeps the rear spiral shell whorls silky smooth
    const N = 168;
    const M = 140;
    const verts = new Float32Array((N + 1) * (M + 1) * 2);
    let ptr = 0;

    for (let j = 0; j <= M; j++) {
      const v = j / M;
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * Math.PI * 2;
        verts[ptr++] = t;
        verts[ptr++] = v;
      }
    }

    const indices = new Uint16Array(N * M * 6);
    let idx = 0;
    const stride = N + 1;
    for (let j = 0; j < M; j++) {
      for (let i = 0; i < N; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices[idx++] = a;
        indices[idx++] = b;
        indices[idx++] = c;
        indices[idx++] = c;
        indices[idx++] = b;
        indices[idx++] = d;
      }
    }

    this.membraneVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.membraneVBO);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

    this.membraneIBO = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.membraneIBO);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    this.membraneIndexCount = indices.length;
  }

  _buildFilamentGeometry() {
    const gl = this.gl;

    // Delicate interior veil + 2 lush foreground fundamental bundles (H1-H2) + 8 recessed overtone bundles (H3-H10)
    const veilCount = 130;
    const veilSegs = 96;
    const bundleCount = 10;
    const strandSegs = 96;

    const strandsForBundle = (b) => (b < 2 ? 96 : 56);

    let totalLines = veilCount * veilSegs;
    for (let b = 0; b < bundleCount; b++) {
      const count = strandsForBundle(b);
      for (let j = 0; j < count; j++) {
        totalLines += (j % 12 === 0 ? 3 : 1) * strandSegs;
      }
    }

    const totalVerts = totalLines * 2;
    const data0 = new Float32Array(totalVerts * 4);
    const data1 = new Float32Array(totalVerts * 2);

    let p0 = 0;
    let p1 = 0;

    const pushVert = (t, v, bIdx, rib, q, seed) => {
      data0[p0++] = t;
      data0[p0++] = v;
      data0[p0++] = bIdx;
      data0[p0++] = rib;
      data1[p1++] = q;
      data1[p1++] = seed;
    };

    // 1. Interior connective-tissue veil (bIdx = -1)
    for (let j = 0; j < veilCount; j++) {
      const v = j / veilCount - 0.5;
      const seed = (j * 0.6180339) % 1;
      for (let s = 0; s < veilSegs; s++) {
        const t0 = (s / veilSegs) * Math.PI * 2;
        const t1 = ((s + 1) / veilSegs) * Math.PI * 2;
        pushVert(t0, v, -1, 0, 0, seed);
        pushVert(t1, v, -1, 0, 0, seed);
      }
    }

    // 2. 10 Harmonic bundles (0..1 foreground fundamental, 2..9 background overtones)
    for (let b = 0; b < bundleCount; b++) {
      const count = strandsForBundle(b);
      for (let j = 0; j < count; j++) {
        const baseV = j / (count - 1) - 0.5;
        const q = Math.sin(j * 347 + b * 17) * 0.072;
        const isRib = j % 12 === 0;
        const offsets = isRib ? [-0.007, 0.0, 0.007] : [0.0];
        const seed = ((j * 13 + b * 7) * 0.314159) % 1;

        for (const dv of offsets) {
          const v = baseV + dv;
          const ribFlag = isRib ? (dv === 0.0 ? 1.0 : 0.65) : 0.0;
          for (let s = 0; s < strandSegs; s++) {
            const t0 = (s / strandSegs) * Math.PI * 2;
            const t1 = ((s + 1) / strandSegs) * Math.PI * 2;
            pushVert(t0, v, b, ribFlag, q, seed);
            pushVert(t1, v, b, ribFlag, q, seed);
          }
        }
      }
    }

    this.filamentVBO0 = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.filamentVBO0);
    gl.bufferData(gl.ARRAY_BUFFER, data0, gl.STATIC_DRAW);

    this.filamentVBO1 = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.filamentVBO1);
    gl.bufferData(gl.ARRAY_BUFFER, data1, gl.STATIC_DRAW);

    this.filamentVertexCount = totalVerts;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width * dpr));
    const h = Math.max(240, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.aspect = this.canvas.width / this.canvas.height;
  }

  _computeRotationMatrix(breathTime = 0, allowSway = true) {
    // Gentle meditative 3D floating poise (paused when reduced-motion or manually frozen)
    const swayYaw = allowSway ? 0.11 * Math.sin(breathTime * 0.34) : 0;
    const swayTilt = allowSway ? 0.065 * Math.sin(breathTime * 0.25 + 1.1) : 0;

    const a = Math.cos(this.yaw + swayYaw);
    const b = Math.sin(this.yaw + swayYaw);
    const d = Math.cos(this.tilt + swayTilt);
    const e = Math.sin(this.tilt + swayTilt);

    return new Float32Array([
       a,       -b * e,   b * d,
       0,        d,       e,
      -b,       -a * e,   a * d,
    ]);
  }

  resetView() {
    this.yaw = 0.12;
    this.tilt = 0.19;
    this.zoom = 1.0;
  }

  _drawGradientCloud(rot, cx, cy, cz, radius, color, coreColor, opacity, softness, coreMix) {
    if (opacity <= 0.002) return;
    const gl = this.gl;
    gl.uniformMatrix3fv(this.gLoc.uRot, false, rot);
    gl.uniform1f(this.gLoc.uZoom, this.zoom);
    gl.uniform1f(this.gLoc.uAspect, this.aspect);
    gl.uniform3f(this.gLoc.uCenter, cx, cy, cz);
    gl.uniform1f(this.gLoc.uRadius, radius);
    gl.uniform3f(this.gLoc.uColor, color[0], color[1], color[2]);
    gl.uniform3f(this.gLoc.uCoreColor, coreColor[0], coreColor[1], coreColor[2]);
    gl.uniform1f(this.gLoc.uOpacity, opacity);
    gl.uniform1f(this.gLoc.uSoftness, softness);
    gl.uniform1f(this.gLoc.uCoreMix, coreMix);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  _bindFilamentUniforms(rot, s) {
    const gl = this.gl;
    gl.useProgram(this.filamentProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.filamentVBO0);
    gl.enableVertexAttribArray(this.fLoc.aData0);
    gl.vertexAttribPointer(this.fLoc.aData0, 4, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.filamentVBO1);
    gl.enableVertexAttribArray(this.fLoc.aData1);
    gl.vertexAttribPointer(this.fLoc.aData1, 2, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix3fv(this.fLoc.uRot, false, rot);
    gl.uniform1f(this.fLoc.uZoom, this.zoom);
    gl.uniform1f(this.fLoc.uAspect, this.aspect);
    gl.uniform1f(this.fLoc.uAmp, s.amp);
    gl.uniform1f(this.fLoc.uPitched, s.pitchedPresence);
    gl.uniform1f(this.fLoc.uF0Norm, s.f0Norm);
    gl.uniform1f(this.fLoc.uCentroid, s.centroidNorm);
    gl.uniform1f(this.fLoc.uFlatness, s.flatness);
    gl.uniform1f(this.fLoc.uInstability, s.instability);
    gl.uniform1f(this.fLoc.uPitchVel, s.pitchVelocity);
    gl.uniform1f(this.fLoc.uAcousticPhase, s.acousticPhase);
    gl.uniform1f(this.fLoc.uRipplePhase, s.ripplePhase);
    gl.uniform3fv(this.fLoc.uFormants, s.formants);
    gl.uniform1fv(this.fLoc.uHarm, s.harmonics);
    gl.uniform3fv(this.fLoc.uFundColor, s.fundColor);
    gl.uniform3fv(this.fLoc.uHarmColors, s.harmColors);
  }

  render(acousticState, breathTime = 0, allowSway = true) {
    this._renderScene(acousticState, breathTime, allowSway, false);
  }

  /**
   * Renders the current 3D shell + bloom into an offscreen RGBA framebuffer with
   * a 100% transparent background (zero backdrop) and optical premultiplied-alpha
   * unpremultiplication so luminous filaments & translucent nacre stay vivid when
   * repurposed in art tools.
   */
  exportTransparentPng(acousticState, breathTime = 0, allowSway = false) {
    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const depthRB = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthRB);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRB);

    gl.viewport(0, 0, w, h);
    this._renderScene(acousticState, breathTime, allowSway, true);

    const pixels = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

    // Restore default framebuffer and free temporary FBO resources
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    gl.deleteFramebuffer(fbo);
    gl.deleteTexture(tex);
    gl.deleteRenderbuffer(depthRB);

    // Flip Y and unpremultiply optical RGBA cleanly onto an offscreen 2D canvas
    const outCanvas = document.createElement('canvas');
    outCanvas.width = w;
    outCanvas.height = h;
    const ctx2d = outCanvas.getContext('2d');
    const img = ctx2d.createImageData(w, h);
    const dst = img.data;

    for (let y = 0; y < h; y++) {
      const srcRow = (h - 1 - y) * w * 4;
      const dstRow = y * w * 4;
      for (let x = 0; x < w; x++) {
        const si = srcRow + x * 4;
        const di = dstRow + x * 4;
        const r = pixels[si];
        const g = pixels[si + 1];
        const b = pixels[si + 2];
        const a = pixels[si + 3];

        // Optical alpha preserves both translucent shell opacity and self-luminous additive glows
        const outA = Math.max(a, r, g, b);
        if (outA === 0) {
          dst[di] = 0;
          dst[di + 1] = 0;
          dst[di + 2] = 0;
          dst[di + 3] = 0;
        } else {
          const inv = 255 / outA;
          dst[di] = Math.min(255, Math.round(r * inv));
          dst[di + 1] = Math.min(255, Math.round(g * inv));
          dst[di + 2] = Math.min(255, Math.round(b * inv));
          dst[di + 3] = outA;
        }
      }
    }

    ctx2d.putImageData(img, 0, 0);
    return outCanvas.toDataURL('image/png');
  }

  _renderScene(acousticState, breathTime = 0, allowSway = true, transparentExport = false) {
    const gl = this.gl;
    const s = acousticState;
    const rot = this._computeRotationMatrix(breathTime, allowSway);

    // Smooth emergence factor: strictly 0 in silence so shell starts completely empty
    const fill = Math.max(0, Math.min(1, (s.amp - 0.01) / 0.27));
    const fillSmooth = fill * fill * (3 - 2 * fill);

    const blendOver = () => {
      if (transparentExport) {
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      } else {
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      }
    };
    const blendAdd = () => {
      if (transparentExport) {
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      } else {
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE);
      }
    };

    if (transparentExport) {
      gl.clearColor(0.0, 0.0, 0.0, 0.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    } else {
      gl.clearColor(0.055, 0.014, 0.068, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // --- PASS 0: Deep plum studio backdrop (live view only; omitted for transparent PNG export) ---
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);

      gl.useProgram(this.bgProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVBO);
      gl.enableVertexAttribArray(this.bLoc.aPos);
      gl.vertexAttribPointer(this.bLoc.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1f(this.bLoc.uAmp, s.amp);
      gl.uniform3fv(this.bLoc.uFundColor, s.fundColor);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    gl.enable(gl.BLEND);
    gl.disable(gl.CULL_FACE);

    // --- PASS 1: Rear hemisphere of translucent mother-of-pearl shell ---
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);

    gl.useProgram(this.membraneProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.membraneVBO);
    gl.enableVertexAttribArray(this.mLoc.aUV);
    gl.vertexAttribPointer(this.mLoc.aUV, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.membraneIBO);

    gl.uniformMatrix3fv(this.mLoc.uRot, false, rot);
    gl.uniform1f(this.mLoc.uZoom, this.zoom);
    gl.uniform1f(this.mLoc.uAspect, this.aspect);
    gl.uniform1f(this.mLoc.uAmp, s.amp);
    gl.uniform1f(this.mLoc.uPitched, s.pitchedPresence);
    gl.uniform1f(this.mLoc.uF0Norm, s.f0Norm);
    gl.uniform1f(this.mLoc.uCentroid, s.centroidNorm);
    gl.uniform1f(this.mLoc.uFlatness, s.flatness);
    gl.uniform1f(this.mLoc.uInstability, s.instability);
    gl.uniform1f(this.mLoc.uAcousticPhase, s.acousticPhase);
    gl.uniform1f(this.mLoc.uRipplePhase, s.ripplePhase);
    gl.uniform1f(this.mLoc.uBreathTime, breathTime);
    gl.uniform3fv(this.mLoc.uFormants, s.formants);
    gl.uniform1fv(this.mLoc.uHarm, s.harmonics);
    gl.uniform3fv(this.mLoc.uFundColor, s.fundColor);

    blendOver();
    gl.uniform1f(this.mLoc.uPassSide, -1.0);
    gl.drawElements(gl.TRIANGLES, this.membraneIndexCount, gl.UNSIGNED_SHORT, 0);

    // --- Only populate the interior space as sound enters (empty shell in silence!) ---
    if (fillSmooth > 0.001) {
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);

      // --- PASS 2: BACKGROUND Overtone Soft-Gradient Expressions (H3..H10) ---
      gl.useProgram(this.gradProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVBO);
      gl.enableVertexAttribArray(this.gLoc.aQuad);
      gl.vertexAttribPointer(this.gLoc.aQuad, 2, gl.FLOAT, false, 0, 0);
      blendAdd();

      const phase = 1.05 + s.f0Norm * 2.1 + s.acousticPhase * 0.45;
      const otScale = transparentExport ? 0.86 : 1.0;
      for (let h = 2; h < 10; h++) {
        const energy = h === 8
          ? 0.7 * s.harmonics[8] + 0.3 * s.harmonics[10]
          : h === 9
            ? 0.7 * s.harmonics[9] + 0.3 * s.harmonics[11]
            : s.harmonics[h];

        const otPresence = Math.max(0, Math.min(1, (energy - 0.07) / 0.45));
        if (otPresence <= 0.004) continue;

        const angle = (h - 2) * 0.84 + 0.25 * Math.sin(h * 1.9) + phase * 0.32;
        const dist = (64 + 48 * energy + (h - 2) * 8) * (0.55 + 0.55 * s.amp) * otScale;
        const cx = Math.cos(angle) * dist;
        const cy = Math.sin(angle) * dist * 0.92;
        const cz = -72 - (h - 2) * 6;

        const otColor = [
          s.harmColors[h * 3 + 0],
          s.harmColors[h * 3 + 1],
          s.harmColors[h * 3 + 2],
        ];
        const radius = (132 + 108 * energy) * (0.68 + 0.45 * s.amp) * (1.0 + 0.25 * s.flatness) * otScale;
        const opacity = 0.36 * otPresence * fillSmooth * (0.48 + 0.65 * s.amp);
        const softness = 1.85 + 0.55 * s.flatness;

        this._drawGradientCloud(rot, cx, cy, cz, radius, otColor, otColor, opacity, softness, 0.0);
      }

      // --- PASS 3: BACKGROUND Recessed Overtone Filaments (H3..H10) + Interior Veil ---
      this._bindFilamentUniforms(rot, s);
      blendAdd();
      gl.uniform1f(this.fLoc.uLayerPass, 0.0);
      gl.drawArrays(gl.LINES, 0, this.filamentVertexCount);

      // --- PASS 4: FOREGROUND Fundamental Note Soft Gradient Hue & Convergence Bloom ---
      gl.useProgram(this.gradProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVBO);
      gl.enableVertexAttribArray(this.gLoc.aQuad);
      gl.vertexAttribPointer(this.gLoc.aQuad, 2, gl.FLOAT, false, 0, 0);

      const coreDriftX = 8.0 * s.instability * Math.cos(s.ripplePhase * 2.0);
      const coreDriftY = 8.0 * s.instability * Math.sin(s.ripplePhase * 1.7);
      const coreDriftZ = 22.0 + 5.0 * s.instability * Math.sin(s.ripplePhase * 2.4);

      const fundCol = [s.fundColor[0], s.fundColor[1], s.fundColor[2]];
      const pearlCore = [
        0.96 - 0.08 * s.centroidNorm,
        0.93 + 0.04 * s.centroidNorm,
        0.96 + 0.04 * s.centroidNorm,
      ];

      // 4a. Soft translucent foreground veil settling the fundamental note hue across the front interior
      blendOver();
      const fgRadius = (135 + 105 * s.amp + 22 * s.flatness) * (transparentExport ? 0.90 : 1.0);
      const fgOpacity = 0.26 * fillSmooth * (0.38 + 0.72 * s.amp) * (0.35 + 0.65 * s.pitchedPresence);
      this._drawGradientCloud(
        rot,
        coreDriftX * 0.4,
        coreDriftY * 0.4,
        coreDriftZ + 14.0,
        fgRadius,
        fundCol,
        fundCol,
        fgOpacity,
        2.2 + 0.4 * s.flatness,
        0.0
      );

      // 4b. Luminous additive central convergence bloom in the fundamental note's hue
      blendAdd();
      const coreRadius = (68 + 94 * s.amp + 24 * s.instability);
      const coreOpacity = 0.48 * fillSmooth * (0.42 + 0.64 * s.amp);
      const coreSoftness = 2.4 - 0.75 * Math.min(1, s.instability * 0.7 + s.flatness * 0.5);
      this._drawGradientCloud(
        rot,
        coreDriftX,
        coreDriftY,
        coreDriftZ,
        coreRadius,
        fundCol,
        pearlCore,
        coreOpacity,
        coreSoftness,
        0.68
      );

      // --- PASS 5: FOREGROUND Fundamental Filaments (H1–H2) ---
      this._bindFilamentUniforms(rot, s);
      blendAdd();
      gl.uniform1f(this.fLoc.uLayerPass, 1.0);
      gl.drawArrays(gl.LINES, 0, this.filamentVertexCount);
    }

    // --- PASS 6: Front hemisphere & curled lip of translucent mother-of-pearl shell ---
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    gl.useProgram(this.membraneProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.membraneVBO);
    gl.enableVertexAttribArray(this.mLoc.aUV);
    gl.vertexAttribPointer(this.mLoc.aUV, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.membraneIBO);

    blendOver();
    gl.uniform1f(this.mLoc.uPassSide, 1.0);
    gl.drawElements(gl.TRIANGLES, this.membraneIndexCount, gl.UNSIGNED_SHORT, 0);
    gl.depthMask(true);
  }
}
