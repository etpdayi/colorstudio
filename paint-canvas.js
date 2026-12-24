/* Renk Atölyesi — Native-Resolution GPU WebGL Liquid-Gloss Impasto Paint Engine
   Zero-build, file://-safe. Dual-layer: WebGL2/1 fluid heightfield + 2D vector tool overlay. */
window.RenkAtolyesi = window.RenkAtolyesi || {};

(function () {
  'use strict';

  var MAX_UNDO = 10;
  var ANALYSIS_W = 64;
  var ANALYSIS_H = 44;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeOutCubic(t) {
    var inv = 1 - clamp(t, 0, 1);
    return 1 - inv * inv * inv;
  }

  function easeInOutCubic(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function normalizeHex(hex) {
    if (!hex || typeof hex !== 'string') return null;
    var h = hex.trim().toUpperCase();
    if (h.charAt(0) !== '#') h = '#' + h;
    if (/^#[0-9A-F]{3}$/.test(h)) {
      return '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    }
    if (/^#[0-9A-F]{6}$/.test(h)) return h;
    return null;
  }

  function hexToRgb(hex) {
    var eng = window.RenkAtolyesi && window.RenkAtolyesi.ENGINE;
    if (eng && typeof eng.hexToRgb === 'function') {
      try {
        var r = eng.hexToRgb(hex);
        if (r && typeof r.r === 'number') return r;
      } catch (_e) {}
    }
    var h = normalizeHex(hex) || '#888888';
    return {
      r: parseInt(h.slice(1, 3), 16),
      g: parseInt(h.slice(3, 5), 16),
      b: parseInt(h.slice(5, 7), 16)
    };
  }

  function rgbToHex(r, g, b) {
    var cr = Math.round(clamp(r, 0, 255));
    var cg = Math.round(clamp(g, 0, 255));
    var cb = Math.round(clamp(b, 0, 255));
    var eng = window.RenkAtolyesi && window.RenkAtolyesi.ENGINE;
    if (eng && typeof eng.rgbToHex === 'function') {
      try {
        var res = eng.rgbToHex(cr, cg, cb);
        if (res && typeof res === 'string') return res.toUpperCase();
      } catch (_e) {}
    }
    var toH = function (n) { var s = n.toString(16).toUpperCase(); return s.length === 1 ? '0' + s : s; };
    return '#' + toH(cr) + toH(cg) + toH(cb);
  }

  function copySet(src) {
    var out = new Set();
    if (src) src.forEach(function (v) { out.add(v); });
    return out;
  }

  /* ==========================================================================
     GLSL ES 1.00 Shaders (compatible with BOTH WebGL2 and WebGL1)
     ========================================================================== */

  var VERT_SRC = [
    'attribute vec2 aPos;',
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = aPos * 0.5 + 0.5;',
    '  gl_Position = vec4(aPos, 0.0, 1.0);',
    '}'
  ].join('\n');

  // Drift-free 6-band subtractive Kubelka-Munk pigment mixing in GLSL
  var GLSL_KM_MIX = [
    'vec3 srgbToLin(vec3 c) {',
    '  return pow(clamp(c, 0.0, 1.0), vec3(2.2));',
    '}',
    'vec3 linToSrgb(vec3 c) {',
    '  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));',
    '}',
    'void rgbTo6Band(vec3 lrgb, out vec3 lo, out vec3 hi) {',
    '  vec3 c = clamp(lrgb, vec3(0.018), vec3(0.992));',
    '  // 6 overlapping bands: lo = (B1, B2, G1), hi = (G2, R1, R2)',
    '  float cyan = min(c.g, c.b);',
    '  float mag  = min(c.r, c.b);',
    '  float yel  = min(c.r, c.g);',
    '  lo.x = clamp(c.b * 0.94 + cyan * 0.08 + mag * 0.04, 0.018, 0.992);',
    '  lo.y = clamp(c.b * 0.72 + c.g * 0.30 + cyan * 0.06, 0.018, 0.992);',
    '  lo.z = clamp(c.g * 0.86 + c.b * 0.14 + yel * 0.08, 0.018, 0.992);',
    '  hi.x = clamp(c.g * 0.84 + c.r * 0.16 + yel * 0.08, 0.018, 0.992);',
    '  hi.y = clamp(c.r * 0.76 + c.g * 0.24 + yel * 0.06, 0.018, 0.992);',
    '  hi.z = clamp(c.r * 0.94 + mag * 0.06, 0.018, 0.992);',
    '}',
    'vec3 km6ToLin(vec3 lo, vec3 hi) {',
    '  return clamp(vec3(',
    '    hi.z * 0.64 + hi.y * 0.36,',
    '    lo.z * 0.48 + hi.x * 0.52,',
    '    lo.x * 0.70 + lo.y * 0.30',
    '  ), 0.0, 1.0);',
    '}',
    'vec3 kmToKs(vec3 r) {',
    '  vec3 rc = clamp(r, vec3(0.016), vec3(0.994));',
    '  return (vec3(1.0) - rc) * (vec3(1.0) - rc) / (2.0 * rc);',
    '}',
    'vec3 ksToKm(vec3 ks) {',
    '  vec3 k = max(ks, vec3(0.0));',
    '  return clamp(vec3(1.0) + k - sqrt(k * k + 2.0 * k), 0.0, 1.0);',
    '}',
    'vec3 mixPigmentsGLSL(vec3 c1, vec3 c2, float t) {',
    '  float mt = clamp(t, 0.0, 1.0);',
    '  if (mt <= 0.0001) return c1;',
    '  if (mt >= 0.9999) return c2;',
    '  vec3 l1 = srgbToLin(c1);',
    '  vec3 l2 = srgbToLin(c2);',
    '  vec3 lo1, hi1, lo2, hi2;',
    '  rgbTo6Band(l1, lo1, hi1);',
    '  rgbTo6Band(l2, lo2, hi2);',
    '  vec3 ksLo = mix(kmToKs(lo1), kmToKs(lo2), mt);',
    '  vec3 ksHi = mix(kmToKs(hi1), kmToKs(hi2), mt);',
    '  vec3 recMix = km6ToLin(ksToKm(ksLo), ksToKm(ksHi));',
    '  vec3 res1 = l1 - km6ToLin(lo1, hi1);',
    '  vec3 res2 = l2 - km6ToLin(lo2, hi2);',
    '  vec3 outLin = clamp(recMix + mix(res1, res2, mt), 0.0, 1.0);',
    '  // Mild lift keeps Yellow+Cobalt -> luminous Emerald Green rather than overly dark forest',
    '  float ybCross = (l1.r * l1.g * (1.0 - l1.b) * l2.b * (1.0 - l2.r)) + (l2.r * l2.g * (1.0 - l2.b) * l1.b * (1.0 - l1.r));',
    '  float greenBoost = clamp(ybCross * 4.0 * mt * (1.0 - mt) * 0.36, 0.0, 0.22);',
    '  outLin.g = clamp(outLin.g + greenBoost * 0.72, 0.0, 1.0);',
    '  outLin.b = clamp(outLin.b + greenBoost * 0.14, 0.0, 1.0);',
    '  // Drift-free blend with linear only when colors are nearly identical',
    '  float diff = length(c1 - c2);',
    '  if (diff < 0.02) return mix(c1, c2, mt);',
    '  return linToSrgb(outLin);',
    '}'
  ].join('\n');

  // 1. Copy shader (used for GPU undo snapshots & 64x44 analysis downsampling)
  var FRAG_COPY = [
    'precision highp float;',
    'uniform sampler2D uTex;',
    'varying vec2 vUv;',
    'void main() {',
    '  gl_FragColor = texture2D(uTex, vUv);',
    '}'
  ].join('\n');

  // 2. Tube-squeezed plump glossy dollop shader (ZERO auto-mixing on drop!)
  var FRAG_DOLLOP = [
    'precision highp float;',
    'uniform sampler2D uPaint;',
    'uniform sampler2D uMeta;',
    'uniform vec2 uCenter;',
    'uniform float uRadius;',
    'uniform float uAspect;',
    'uniform float uSeed;',
    'uniform float uSwirlDir;',
    'uniform vec3 uColor;',
    'uniform int uTargetIsMeta;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec4 prevP = texture2D(uPaint, vUv);',
    '  vec4 prevM = texture2D(uMeta, vUv);',
    '  vec2 dVec = vUv - uCenter;',
    '  dVec.x *= uAspect;',
    '  float ang = atan(dVec.y, dVec.x);',
    '  float wobble = 1.0 + 0.014 * sin(ang * 2.0 + uSeed) + 0.008 * cos(ang * 3.0 - uSeed * 1.2);',
    '  float d = length(dVec) / max(0.001, uRadius * wobble);',
    '  if (d >= 1.0) {',
    '    gl_FragColor = (uTargetIsMeta == 1) ? prevM : prevP;',
    '    return;',
    '  }',
    '  // Thick plump meniscus mound with delicate piped central swirl dimple',
    '  float rim = 1.0 - smoothstep(0.84, 1.0, d);',
    '  float dome = pow(clamp(1.0 - d * d, 0.0, 1.0), 0.48) * rim;',
    '  float swirlEnv = smoothstep(0.04, 0.24, d) * (1.0 - smoothstep(0.42, 0.68, d));',
    '  float swirl = 0.075 * swirlEnv * (0.5 + 0.5 * sin(ang * uSwirlDir + d * 4.2 + uSeed));',
    '  float dimple = -0.055 * exp(-pow((d - 0.09) * 9.5, 2.0)) + 0.07 * exp(-pow(d * 8.0, 2.0));',
    '  float dollH = clamp(dome * 0.58 + swirl * 0.65 + dimple * 0.65 * rim, 0.0, 0.68);',
    '  if (uTargetIsMeta == 1) {',
    '    if (dollH > 0.024) {',
    '      // Reset worked=0 on fresh dollop so untouched drops stay unmixed!',
    '      float cov = smoothstep(0.024, 0.11, dollH);',
    '      float nextWorked = mix(prevM.r, 0.0, cov);',
    '      float nextRipple = mix(prevM.g, 0.5, cov);',
    '      gl_FragColor = vec4(nextWorked, nextRipple, 0.0, 1.0);',
    '    } else {',
    '      gl_FragColor = prevM;',
    '    }',
    '  } else {',
    '    if (dollH > 0.02) {',
    '      float nextH = clamp(max(prevP.a, dollH) + min(prevP.a, dollH) * 0.14, 0.0, 0.88);',
    '      // Fresh dollop sits PURE & UNMIXED cleanly on top!',
    '      float cov = smoothstep(0.02, 0.11, dollH);',
    '      vec3 nextCol = mix(prevP.rgb, uColor, cov);',
    '      gl_FragColor = vec4(nextCol, nextH);',
    '    } else {',
    '      gl_FragColor = prevP;',
    '    }',
    '  }',
    '}'
  ].join('\n');

  // 3. Incompressible Vortex-Dipole Fluid Flow + Decoupled Color/Height Advection + KM Blending
  var FRAG_SMEAR = [
    'precision highp float;',
    'uniform sampler2D uPaint;',
    'uniform sampler2D uMeta;',
    'uniform vec2 uPrev;',
    'uniform vec2 uCurr;',
    'uniform vec2 uTexel;',
    'uniform float uAspect;',
    'uniform float uBrushRad;',
    'uniform vec3 uCarryColor;',
    'uniform float uCarryAmount;',
    'uniform float uWorkedRatio;',
    'uniform float uMixProgress;',
    'uniform vec3 uTargetRgb;',
    'uniform float uConvergeStrength;',
    'uniform float uMassRestore;',
    'uniform vec2 uCentroid;',
    'uniform float uTargetRad;',
    'uniform float uGatherStrength;',
    'uniform float uPhaseSeed;',
    'uniform int uTargetIsMeta;',
    'varying vec2 vUv;',
    GLSL_KM_MIX,
    'float distToSeg(vec2 p, vec2 a, vec2 b, out float segT) {',
    '  vec2 pa = p - a;',
    '  vec2 ba = b - a;',
    '  float h = clamp(dot(pa, ba) / max(1e-7, dot(ba, ba)), 0.0, 1.0);',
    '  segT = h;',
    '  return length(pa - ba * h);',
    '}',
    'void main() {',
    '  vec4 origP = texture2D(uPaint, vUv);',
    '  vec4 origM = texture2D(uMeta, vUv);',
    '  // ZERO empty-space pushing: blade must actually touch paint to move or mix it!',
    '  float brushOnPaint = smoothstep(0.01, 0.08, max(texture2D(uPaint, uPrev).a, texture2D(uPaint, uCurr).a));',
    '  if (brushOnPaint < 0.005) {',
    '    gl_FragColor = (uTargetIsMeta == 1) ? origM : origP;',
    '    return;',
    '  }',
    '  vec2 pA = vec2(vUv.x * uAspect, vUv.y);',
    '  vec2 aA = vec2(uPrev.x * uAspect, uPrev.y);',
    '  vec2 bA = vec2(uCurr.x * uAspect, uCurr.y);',
    '  float segT;',
    '  distToSeg(pA, aA, bA, segT);',
    '  vec2 velA = bA - aA;',
    '  float speed = length(velA);',
    '  vec2 dirA = speed > 1e-5 ? (velA / speed) : vec2(1.0, 0.0);',
    '  vec2 perpA = vec2(-dirA.y, dirA.x);',
    '  vec2 segCenterA = mix(aA, bA, segT);',
    '  vec2 relA = pA - segCenterA;',
    '  float along = dot(relA, dirA);',
    '  float across = dot(relA, perpA);',
    '  float rad = uBrushRad;',
    '  float aN = along / max(0.001, rad);',
    '  float cN = across / max(0.001, rad);',
    '  float r2 = aN * aN + cN * cN;',
    '  float g = exp(-r2 * 1.45) * brushOnPaint;',
    '  // NEVER resample untouched paint outside the smooth Gaussian footprint!',
    '  if (g < 0.003) {',
    '    gl_FragColor = (uTargetIsMeta == 1) ? origM : origP;',
    '    return;',
    '  }',
    '  // Exact 2D divergence-free (div(v) === 0) streamfunction curl',
    '  float vAlong = (1.0 - 2.90 * cN * cN) * g;',
    '  float vAcross = (2.90 * aN * cN) * g;',
    '  // Decoupled Color Warp: ultra-fluid glossy swirling ribbons',
    '  float scaleC = min(speed * 1.15, rad * 0.56) * brushOnPaint;',
    '  vec2 velC = dirA * (vAlong * 0.82 + g * 0.28) + perpA * (vAcross * 0.82);',
    '  vec2 warpC = velC * scaleC;',
    '  vec2 srcUvC = clamp(vec2((pA.x - warpC.x) / uAspect, pA.y - warpC.y), vec2(0.002), vec2(0.998));',
    '  vec4 advC = texture2D(uPaint, srcUvC);',
    '  vec4 advMC = texture2D(uMeta, srcUvC);',
    '  // Decoupled Height Warp: incompressible + gentle centripetal gathering (ZERO holes, ZERO spreading)',
    '  float scaleH = min(speed * 0.62, rad * 0.24) * brushOnPaint;',
    '  vec2 velH = dirA * vAlong + perpA * vAcross;',
    '  vec2 toCenA = vec2((uCentroid.x - vUv.x) * uAspect, uCentroid.y - vUv.y);',
    '  float dCen = length(toCenA);',
    '  float outerMask = smoothstep(uTargetRad * 0.78, uTargetRad * 1.38, dCen) * g;',
    '  vec2 gatherVel = (dCen > 1e-4 ? (toCenA / dCen) : vec2(0.0)) * (uGatherStrength * outerMask * rad * 0.14);',
    '  vec2 warpH = velH * scaleH + gatherVel;',
    '  vec2 srcUvH = clamp(vec2((pA.x - warpH.x) / uAspect, pA.y - warpH.y), vec2(0.002), vec2(0.998));',
    '  vec4 advH = texture2D(uPaint, srcUvH);',
    '  vec4 advMH = texture2D(uMeta, srcUvH);',
    '  // Preserve height strictly without blurring or Jacobian thinning',
    '  float nextH = advH.a;',
    '  if (nextH > 0.14) {',
    '    nextH = mix(nextH, max(nextH, 0.56), 0.05 * g);',
    '  }',
    '  if (nextH > 0.04) {',
    '    nextH = clamp(nextH * uMassRestore, 0.0, 0.96);',
    '  }',
    '  if (uTargetIsMeta == 1) {',
    '    float nextW = max(advMC.r, advMH.r);',
    '    if (nextH > 0.035) {',
    '      nextW = clamp(max(nextW, origM.r * 0.85) + g * 0.58 * smoothstep(0.001, 0.012, speed + 0.003), 0.0, 1.0);',
    '    } else {',
    '      nextW = 0.0;',
    '    }',
    '    // Subtle trowel micro-ripples along perpendicular blade axis',
    '    float ripple = 0.5 + 0.42 * sin(across * 165.0 + uPhaseSeed) * 0.5 + 0.20 * sin(across * 310.0 - uPhaseSeed * 0.7);',
    '    float nextRip = mix(advMC.g, ripple, g * 0.28 * smoothstep(0.04, 0.25, nextH));',
    '    nextRip = mix(nextRip, 0.5, g * 0.08);',
    '    gl_FragColor = vec4(nextW, clamp(nextRip, 0.0, 1.0), 0.0, 1.0);',
    '    return;',
    '  }',
    '  // Paint-only color guard so empty porcelain never bleeds into swirls',
    '  vec3 col = advC.a > 0.06 ? advC.rgb : (advH.a > 0.05 ? advH.rgb : (origP.a > 0.05 ? origP.rgb : uCarryColor));',
    '  if (nextH > 0.025) {',
    '    // Neighbor taps around color-advected UV for silky subtractive Kubelka-Munk blending',
    '    vec2 offR = vec2(uTexel.x * 4.0, uTexel.y * 4.0);',
    '    vec4 n1 = texture2D(uPaint, clamp(srcUvC + vec2( offR.x, 0.0), 0.002, 0.998));',
    '    vec4 n2 = texture2D(uPaint, clamp(srcUvC + vec2(-offR.x, 0.0), 0.002, 0.998));',
    '    vec4 n3 = texture2D(uPaint, clamp(srcUvC + vec2(0.0,  offR.y), 0.002, 0.998));',
    '    vec4 n4 = texture2D(uPaint, clamp(srcUvC + vec2(0.0, -offR.y), 0.002, 0.998));',
    '    vec2 offB = vec2(uTexel.x * 10.0, uTexel.y * 10.0);',
    '    vec4 b1 = texture2D(uPaint, clamp(srcUvC + vec2( offB.x,  offB.y * 0.5), 0.002, 0.998));',
    '    vec4 b2 = texture2D(uPaint, clamp(srcUvC + vec2(-offB.x, -offB.y * 0.5), 0.002, 0.998));',
    '    vec4 b3 = texture2D(uPaint, clamp(srcUvC + vec2(-offB.x * 0.5,  offB.y), 0.002, 0.998));',
    '    vec4 b4 = texture2D(uPaint, clamp(srcUvC + vec2( offB.x * 0.5, -offB.y), 0.002, 0.998));',
    '    vec3 bCol = col;',
    '    if (n1.a > 0.05) { bCol = mixPigmentsGLSL(bCol, n1.rgb, g * 0.17 * clamp(n1.a, 0.2, 1.0)); }',
    '    if (n2.a > 0.05) { bCol = mixPigmentsGLSL(bCol, n2.rgb, g * 0.17 * clamp(n2.a, 0.2, 1.0)); }',
    '    if (n3.a > 0.05) { bCol = mixPigmentsGLSL(bCol, n3.rgb, g * 0.17 * clamp(n3.a, 0.2, 1.0)); }',
    '    if (n4.a > 0.05) { bCol = mixPigmentsGLSL(bCol, n4.rgb, g * 0.17 * clamp(n4.a, 0.2, 1.0)); }',
    '    if (b1.a > 0.05) { bCol = mixPigmentsGLSL(bCol, b1.rgb, g * 0.11 * clamp(b1.a, 0.2, 1.0)); }',
    '    if (b2.a > 0.05) { bCol = mixPigmentsGLSL(bCol, b2.rgb, g * 0.11 * clamp(b2.a, 0.2, 1.0)); }',
    '    if (b3.a > 0.05) { bCol = mixPigmentsGLSL(bCol, b3.rgb, g * 0.11 * clamp(b3.a, 0.2, 1.0)); }',
    '    if (b4.a > 0.05) { bCol = mixPigmentsGLSL(bCol, b4.rgb, g * 0.11 * clamp(b4.a, 0.2, 1.0)); }',
    '    col = bCol;',
    '    // Gentle blade-carry pigment tint ONLY on existing paint (never creates paint on bare porcelain)',
    '    if (uCarryAmount > 0.06 && nextH > 0.04) {',
    '      col = mixPigmentsGLSL(col, uCarryColor, g * clamp(uCarryAmount * 0.22, 0.0, 0.26));',
    '    }',
    '    // Final-polish deterministic convergence ONLY when finishing a full 100% mix',
    '    if (uConvergeStrength > 0.001 && (advMC.r > 0.62 || advMH.r > 0.62)) {',
    '      col = mix(col, uTargetRgb, clamp(uConvergeStrength * g, 0.0, 0.45));',
    '    }',
    '  }',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), clamp(nextH, 0.0, 0.96));',
    '}'
  ].join('\n');

  // 4. Physical 3-stage Toss Half: Stage 1 slice seam shader
  var FRAG_TOSS_CUT = [
    'precision highp float;',
    'uniform sampler2D uPaint;',
    'uniform sampler2D uMeta;',
    'uniform int uIsVert;',
    'uniform float uSplit;',
    'uniform float uProgressPos;',
    'uniform float uSeamHalf;',
    'uniform int uTargetIsMeta;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec4 p = texture2D(uPaint, vUv);',
    '  vec4 m = texture2D(uMeta, vUv);',
    '  float coord = (uIsVert == 1) ? vUv.x : vUv.y;',
    '  float along = (uIsVert == 1) ? (1.0 - vUv.y) : vUv.x;',
    '  float d = abs(coord - uSplit);',
    '  if (along <= uProgressPos && d < uSeamHalf * 2.2) {',
    '    if (uTargetIsMeta == 1) {',
    '      if (d < uSeamHalf) gl_FragColor = vec4(0.0, 0.5, 0.0, 1.0);',
    '      else gl_FragColor = m;',
    '    } else {',
    '      if (d < uSeamHalf) {',
    '        float cutFade = smoothstep(uSeamHalf * 0.45, uSeamHalf, d);',
    '        gl_FragColor = vec4(p.rgb, p.a * cutFade * 0.05);',
    '      } else {',
    '        // Crisp raised paint lip right along both cut edges',
    '        float lip = exp(-pow((d - uSeamHalf * 1.35) / (uSeamHalf * 0.55), 2.0));',
    '        gl_FragColor = vec4(p.rgb, clamp(p.a + (p.a > 0.04 ? lip * 0.14 : 0.0), 0.0, 1.0));',
    '      }',
    '    }',
    '    return;',
    '  }',
    '  gl_FragColor = (uTargetIsMeta == 1) ? m : p;',
    '}'
  ].join('\n');

  // 5. Physical 3-stage Toss Half: Stage 2 steel scraper erase behind advancing edge
  var FRAG_TOSS_SCRAPE = [
    'precision highp float;',
    'uniform sampler2D uPaint;',
    'uniform sampler2D uMeta;',
    'uniform int uIsVert;',
    'uniform float uSplit;',
    'uniform float uScrapePos;',
    'uniform float uDir;',
    'uniform int uTargetIsMeta;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec4 p = texture2D(uPaint, vUv);',
    '  vec4 m = texture2D(uMeta, vUv);',
    '  float coord = (uIsVert == 1) ? vUv.x : vUv.y;',
    '  bool onDiscardSide = (uDir > 0.0) ? (coord >= uSplit) : (coord <= uSplit);',
    '  bool swept = (uDir > 0.0) ? (coord <= uScrapePos) : (coord >= uScrapePos);',
    '  if (onDiscardSide && swept) {',
    '    gl_FragColor = (uTargetIsMeta == 1) ? vec4(0.0, 0.5, 0.0, 1.0) : vec4(p.rgb, 0.0);',
    '    return;',
    '  }',
    '  gl_FragColor = (uTargetIsMeta == 1) ? m : p;',
    '}'
  ].join('\n');

  // 6b. Surface-tension cohesion & exact closed-loop boundary area conservation
  var FRAG_COHESION = [
    'precision highp float;',
    'uniform sampler2D uPaint;',
    'uniform sampler2D uMeta;',
    'uniform vec2 uTexel;',
    'uniform float uAreaBias;',
    'uniform int uTargetIsMeta;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec4 p = texture2D(uPaint, vUv);',
    '  vec4 m = texture2D(uMeta, vUv);',
    '  vec2 d1 = uTexel * 3.0;',
    '  vec4 n1 = texture2D(uPaint, clamp(vUv + vec2( d1.x, 0.0), 0.001, 0.999));',
    '  vec4 n2 = texture2D(uPaint, clamp(vUv + vec2(-d1.x, 0.0), 0.001, 0.999));',
    '  vec4 n3 = texture2D(uPaint, clamp(vUv + vec2(0.0,  d1.y), 0.001, 0.999));',
    '  vec4 n4 = texture2D(uPaint, clamp(vUv + vec2(0.0, -d1.y), 0.001, 0.999));',
    '  vec4 n5 = texture2D(uPaint, clamp(vUv + vec2( d1.x,  d1.y), 0.001, 0.999));',
    '  vec4 n6 = texture2D(uPaint, clamp(vUv + vec2(-d1.x,  d1.y), 0.001, 0.999));',
    '  vec4 n7 = texture2D(uPaint, clamp(vUv + vec2( d1.x, -d1.y), 0.001, 0.999));',
    '  vec4 n8 = texture2D(uPaint, clamp(vUv + vec2(-d1.x, -d1.y), 0.001, 0.999));',
    '  vec4 m1 = texture2D(uMeta, clamp(vUv + vec2( d1.x, 0.0), 0.001, 0.999));',
    '  vec4 m2 = texture2D(uMeta, clamp(vUv + vec2(-d1.x, 0.0), 0.001, 0.999));',
    '  vec4 m3 = texture2D(uMeta, clamp(vUv + vec2(0.0,  d1.y), 0.001, 0.999));',
    '  vec4 m4 = texture2D(uMeta, clamp(vUv + vec2(0.0, -d1.y), 0.001, 0.999));',
    '  vec4 m5 = texture2D(uMeta, clamp(vUv + vec2( d1.x,  d1.y), 0.001, 0.999));',
    '  vec4 m6 = texture2D(uMeta, clamp(vUv + vec2(-d1.x,  d1.y), 0.001, 0.999));',
    '  vec4 m7 = texture2D(uMeta, clamp(vUv + vec2( d1.x, -d1.y), 0.001, 0.999));',
    '  vec4 m8 = texture2D(uMeta, clamp(vUv + vec2(-d1.x, -d1.y), 0.001, 0.999));',
    '  float maxNH = max(max(max(n1.a, n2.a), max(n3.a, n4.a)), max(max(n5.a, n6.a), max(n7.a, n8.a)));',
    '  float minNH = min(min(min(n1.a, n2.a), min(n3.a, n4.a)), min(min(n5.a, n6.a), min(n7.a, n8.a)));',
    '  float avgH = (n1.a + n2.a + n3.a + n4.a + (n5.a + n6.a + n7.a + n8.a) * 0.7) / 6.8;',
    '  float maxNW = max(max(max(m1.r, m2.r), max(m3.r, m4.r)), max(max(m5.r, m6.r), max(m7.r, m8.r)));',
    '  // Leave untouched dollops AND distant empty porcelain 100% untouched!',
    '  if ((m.r < 0.06 && maxNW < 0.12) || (p.a < 0.005 && maxNH < 0.08)) {',
    '    gl_FragColor = (uTargetIsMeta == 1) ? m : p;',
    '    return;',
    '  }',
    '  // Minimal contour smoothing so interior swirls stay crisp & fluid',
    '  float nextH = mix(p.a, avgH, 0.06);',
    '  // Phase-field plateau restoration keeps puddle thick & plush',
    '  if (nextH > 0.15) nextH = mix(nextH, max(nextH, 0.58), 0.08);',
    '  // Responsive exact closed-loop boundary area conservation',
    '  if (uAreaBias > 0.0) {',
    '    nextH = clamp(nextH + (maxNH - nextH) * uAreaBias * 0.72, 0.0, 0.96);',
    '    if (nextH > 0.06) nextH = clamp(nextH + 0.08 * uAreaBias, 0.0, 0.84);',
    '  } else if (uAreaBias < 0.0) {',
    '    nextH = clamp(nextH - (nextH - minNH) * (-uAreaBias) * 0.65, 0.0, 0.96);',
    '    if (nextH < 0.16 && avgH < 0.18) {',
    '      nextH = clamp(nextH * (1.0 + uAreaBias * 0.55), 0.0, 0.96);',
    '    }',
    '  }',
    '  // Compute color & worked weight of worked neighboring paint',
    '  float wSum = 0.0;',
    '  vec3 cSum = vec3(0.0);',
    '  float wkSum = 0.0;',
    '  if (n1.a > 0.05 && m1.r > 0.08) { wSum += n1.a; cSum += n1.rgb * n1.a; wkSum += m1.r * n1.a; }',
    '  if (n2.a > 0.05 && m2.r > 0.08) { wSum += n2.a; cSum += n2.rgb * n2.a; wkSum += m2.r * n2.a; }',
    '  if (n3.a > 0.05 && m3.r > 0.08) { wSum += n3.a; cSum += n3.rgb * n3.a; wkSum += m3.r * n3.a; }',
    '  if (n4.a > 0.05 && m4.r > 0.08) { wSum += n4.a; cSum += n4.rgb * n4.a; wkSum += m4.r * n4.a; }',
    '  if (n5.a > 0.05 && m5.r > 0.08) { wSum += n5.a * 0.7; cSum += n5.rgb * n5.a * 0.7; wkSum += m5.r * n5.a * 0.7; }',
    '  if (n6.a > 0.05 && m6.r > 0.08) { wSum += n6.a * 0.7; cSum += n6.rgb * n6.a * 0.7; wkSum += m6.r * n6.a * 0.7; }',
    '  if (n7.a > 0.05 && m7.r > 0.08) { wSum += n7.a * 0.7; cSum += n7.rgb * n7.a * 0.7; wkSum += m7.r * n7.a * 0.7; }',
    '  if (n8.a > 0.05 && m8.r > 0.08) { wSum += n8.a * 0.7; cSum += n8.rgb * n8.a * 0.7; wkSum += m8.r * n8.a * 0.7; }',
    '  if (uTargetIsMeta == 1) {',
    '    if (nextH < 0.025) {',
    '      gl_FragColor = vec4(0.0, 0.5, 0.0, 1.0);',
    '    } else if (p.a < 0.08 && wSum > 0.01) {',
    '      gl_FragColor = vec4(clamp(wkSum / wSum, 0.0, 1.0), m.g, 0.0, 1.0);',
    '    } else {',
    '      gl_FragColor = vec4(m.r, mix(m.g, 0.5, 0.06), 0.0, 1.0);',
    '    }',
    '    return;',
    '  }',
    '  vec3 outCol = p.rgb;',
    '  if (p.a < 0.08 && wSum > 0.01) {',
    '    outCol = cSum / wSum;',
    '  }',
    '  gl_FragColor = vec4(outCol, clamp(nextH, 0.0, 0.96));',
    '}'
  ].join('\n');

  // 6. Final-polish uniform color snap (ONLY on worked pixels when 100% homogeneous)
  var FRAG_CONVERGE = [
    'precision highp float;',
    'uniform sampler2D uPaint;',
    'uniform sampler2D uMeta;',
    'uniform vec3 uTargetRgb;',
    'uniform float uStrength;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec4 p = texture2D(uPaint, vUv);',
    '  vec4 m = texture2D(uMeta, vUv);',
    '  if (p.a > 0.02 && m.r > 0.25) {',
    '    gl_FragColor = vec4(mix(p.rgb, uTargetRgb, uStrength), p.a);',
    '  } else {',
    '    gl_FragColor = p;',
    '  }',
    '}'
  ].join('\n');

  // 7. Full-Resolution Liquid-Gloss 3D Meniscus Lighting + Porcelain Background
  var FRAG_DISPLAY = [
    'precision highp float;',
    'uniform sampler2D uPaint;',
    'uniform sampler2D uMeta;',
    'uniform vec2 uTexel;',
    'uniform float uAspect;',
    'varying vec2 vUv;',
    'float sampleHeight(vec2 uv) {',
    '  vec2 cuv = clamp(uv, vec2(0.001), vec2(0.999));',
    '  float h = texture2D(uPaint, cuv).a;',
    '  float rip = texture2D(uMeta, cuv).g - 0.5;',
    '  float base = pow(smoothstep(0.02, 0.30, h), 0.48) * 0.80 + clamp(h / 0.65, 0.0, 1.0) * 0.20;',
    '  float rMask = smoothstep(0.07, 0.26, h);',
    '  return base + rip * 0.038 * rMask;',
    '}',
    'vec3 porcelainBg(vec2 uv) {',
    '  // Warm glazed studio porcelain (#FDFBF8 -> #F3EFE7)',
    '  vec3 topL = vec3(0.992, 0.984, 0.973);',
    '  vec3 mid  = vec3(0.984, 0.976, 0.961);',
    '  vec3 botR = vec3(0.953, 0.937, 0.906);',
    '  float diag = clamp((uv.x + (1.0 - uv.y)) * 0.5, 0.0, 1.0);',
    '  vec3 col = mix(topL, mid, smoothstep(0.0, 0.55, diag));',
    '  col = mix(col, botR, smoothstep(0.45, 1.0, diag));',
    '  // Overhead soft studio sheen pool',
    '  vec2 sp = vec2((uv.x - 0.30) * uAspect, uv.y - 0.78);',
    '  float sheen = exp(-dot(sp, sp) * 2.2) * 0.032;',
    '  col += vec3(sheen);',
    '  // Ultra-delicate center mixing well ring',
    '  vec2 cp = vec2((uv.x - 0.5) * uAspect, (uv.y - 0.5) * 1.15);',
    '  float cr = length(cp);',
    '  float ring = exp(-pow((cr - 0.37) / 0.045, 2.0)) * 0.016;',
    '  col -= vec3(ring * 1.05, ring * 1.15, ring * 1.35);',
    '  // Subtle porcelain rim vignette',
    '  float edgeX = min(uv.x, 1.0 - uv.x);',
    '  float edgeY = min(uv.y, 1.0 - uv.y);',
    '  float vig = (1.0 - smoothstep(0.0, 0.06, edgeX)) * 0.048 + (1.0 - smoothstep(0.0, 0.07, edgeY)) * 0.056;',
    '  col -= vec3(vig * 0.9, vig * 1.05, vig * 1.25);',
    '  return clamp(col, 0.0, 1.0);',
    '}',
    'void main() {',
    '  vec3 bg = porcelainBg(vUv);',
    '  vec4 p = texture2D(uPaint, vUv);',
    '  float h = p.a;',
    '  // 8-tap progressive diffused studio drop shadow cast down-and-right (+x, -y in GL UV)',
    '  float sh = 0.0;',
    '  vec2 sDir = vec2(-0.68, 0.73);',
    '  float d0 = texture2D(uPaint, clamp(vUv + sDir * uTexel * 2.0,  0.001, 0.999)).a;',
    '  float d1 = texture2D(uPaint, clamp(vUv + sDir * uTexel * 4.5,  0.001, 0.999)).a;',
    '  float d2 = texture2D(uPaint, clamp(vUv + sDir * uTexel * 7.5,  0.001, 0.999)).a;',
    '  float d3 = texture2D(uPaint, clamp(vUv + sDir * uTexel * 11.0, 0.001, 0.999)).a;',
    '  float d4 = texture2D(uPaint, clamp(vUv + sDir * uTexel * 15.0, 0.001, 0.999)).a;',
    '  float d5 = texture2D(uPaint, clamp(vUv + sDir * uTexel * 19.5, 0.001, 0.999)).a;',
    '  float d6 = texture2D(uPaint, clamp(vUv + vec2(-0.35, 0.94) * uTexel * 9.0, 0.001, 0.999)).a;',
    '  float d7 = texture2D(uPaint, clamp(vUv + vec2(-0.92, 0.39) * uTexel * 8.0, 0.001, 0.999)).a;',
    '  sh = d0 * 0.068 + d1 * 0.056 + d2 * 0.044 + d3 * 0.032 + d4 * 0.022 + d5 * 0.014 + d6 * 0.018 + d7 * 0.014;',
    '  float shAlpha = clamp(sh * 0.62, 0.0, 0.21);',
    '  vec3 bgSh = mix(bg, vec3(0.20, 0.16, 0.12), shAlpha);',
    '  if (h < 0.022) {',
    '    gl_FragColor = vec4(bgSh, 1.0);',
    '    return;',
    '  }',
    '  // Multi-radius smooth Sobel normals at NATIVE resolution -> ZERO pixelation!',
    '  vec2 e1 = uTexel * 1.5;',
    '  vec2 e2 = uTexel * 3.4;',
    '  float dx1 = sampleHeight(vUv + vec2(e1.x, 0.0)) - sampleHeight(vUv - vec2(e1.x, 0.0));',
    '  float dy1 = sampleHeight(vUv + vec2(0.0, e1.y)) - sampleHeight(vUv - vec2(0.0, e1.y));',
    '  float dx2 = sampleHeight(vUv + vec2(e2.x, 0.0)) - sampleHeight(vUv - vec2(e2.x, 0.0));',
    '  float dy2 = sampleHeight(vUv + vec2(0.0, e2.y)) - sampleHeight(vUv - vec2(0.0, e2.y));',
    '  float slope = 4.6;',
    '  vec3 n = normalize(vec3(-(dx1 * 0.62 + dx2 * 0.38) * slope, -(dy1 * 0.62 + dy2 * 0.38) * slope, 1.0));',
    '  // Studio key light from upper-left (+Y up in GL UV)',
    '  vec3 lightDir = normalize(vec3(-0.52, 0.58, 0.63));',
    '  vec3 halfVec = normalize(lightDir + vec3(0.0, 0.0, 1.0));',
    '  vec3 bounceDir = normalize(vec3(0.48, -0.48, 0.73));',
    '  float ndotl = dot(n, lightDir);',
    '  float wrapDiff = clamp((ndotl + 0.52) / 1.52, 0.0, 1.0);',
    '  float bounce = max(0.0, dot(n, bounceDir));',
    '  vec3 baseCol = clamp(p.rgb, 0.0, 1.0);',
    '  float lum = dot(baseCol, vec3(0.299, 0.587, 0.114));',
    '  // Chroma-preserving lower-right bevel shading + soft white sculpting',
    '  float thickAO = 0.90 + 0.10 * smoothstep(0.04, 0.34, h);',
    '  float diffBase = mix(0.66, 0.60, lum);',
    '  float diff = (diffBase + wrapDiff * 0.34 + bounce * 0.08) * thickAO;',
    '  // Liquid-gloss specular ribbon (curved upper-left shoulder + soft satin broad sheen)',
    '  float ndoth = max(0.0, dot(n, halfVec));',
    '  float specAtten = 1.0 - lum * 0.54;',
    '  float specTight = pow(ndoth, 46.0) * 0.56;',
    '  float specBroad = pow(ndoth, 10.0) * 0.14;',
    '  float spec = (specTight + specBroad) * specAtten * smoothstep(0.04, 0.20, h);',
    '  float fresnel = pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0) * 0.09 * (0.4 + 0.6 * wrapDiff);',
    '  // Warm-neutral crevice shade so White paint reads clearly sculpted on porcelain',
    '  float shTint = (1.0 - wrapDiff) * (0.018 + lum * 0.052);',
    '  vec3 paintCol = baseCol * (diff + fresnel) + vec3(spec, spec * 0.99, spec * 0.97) - vec3(shTint * 0.65, shTint * 0.80, shTint * 1.0);',
    '  // Razor-smooth native-resolution meniscus edge',
    '  float alpha = smoothstep(0.025, 0.10, h);',
    '  vec3 finalCol = mix(bgSh, clamp(paintCol, 0.0, 1.0), alpha);',
    '  gl_FragColor = vec4(finalCol, 1.0);',
    '}'
  ].join('\n');

  /* ==========================================================================
     WebGL Helpers
     ========================================================================== */

  function compileShader(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(sh) || 'unknown';
      gl.deleteShader(sh);
      throw new Error('Shader compile failed: ' + log);
    }
    return sh;
  }

  function createProgram(gl, vSrc, fSrc) {
    var vs = compileShader(gl, gl.VERTEX_SHADER, vSrc);
    var fs = compileShader(gl, gl.FRAGMENT_SHADER, fSrc);
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      var log = gl.getProgramInfoLog(prog) || 'unknown';
      gl.deleteProgram(prog);
      throw new Error('Program link failed: ' + log);
    }
    return prog;
  }

  function createFBO(gl, w, h, internalFmt, format, type) {
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, w, h, 0, format, type, null);

    var fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    var status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);

    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fb);
      return null;
    }
    return { tex: tex, fb: fb, w: w, h: h };
  }

  function deleteFBO(gl, fbo) {
    if (!fbo || !gl) return;
    if (fbo.tex) gl.deleteTexture(fbo.tex);
    if (fbo.fb) gl.deleteFramebuffer(fbo.fb);
  }

  /* ==========================================================================
     PaintCanvas Constructor
     ========================================================================== */

  function PaintCanvas(canvasEl, options) {
    this.canvas = canvasEl;
    this.options = options || {};
    this.handedness = (this.options.handedness === 'left') ? 'left' : 'right';

    this.viewW = 640;
    this.viewH = 440;
    this.dpr = 1;
    this.simW = 640;
    this.simH = 440;

    // Logical game state
    this.targetMixedHex = null;
    this.targetRgb = null;
    this.mixProgress = 0;
    this.isUniform = false;
    this.hasPaint = false;
    this.hasStirred = false;
    this.hasStirredAfterToss = false;
    this.hasBlendedSinceDrop = false;
    this.blendStrokeAfterDrop = 0;
    this.stirPhaseNotified = false;
    this.initialColorSpread = 90;
    this.targetTotalMass = 0;
    this.targetArea = 0;
    this.centroidU = 0.5;
    this.centroidV = 0.5;
    this.targetRadius = 0.14;
    this._currentMassRestore = 1.0;
    this._currentGatherStrength = 0.0;
    this.lastWorkedRatio = 0;
    this.lastRmsDist = 0;
    this.addedPaintHexes = new Set();
    this.distinctPaints = 0;

    this.lastReportedProgress = -1;
    this.lastReportedUniform = false;
    this.lastReportedCanSubmit = false;
    this.lastReportedLiveHex = null;

    // Finite blade pigment carry reservoir
    this.carryAmount = 0;
    this.carryR = 1;
    this.carryG = 1;
    this.carryB = 1;
    this.bladeTipHex = null;
    this._phaseSeed = 0.7;
    this._cohesionTick = 0;

    // Pointer state
    this.isDragging = false;
    this.activePointerId = null;
    this.prevPtrX = 0;
    this.prevPtrY = 0;
    this.pointerMoved = false;

    // Tool pose (in CSS pixels)
    this.knife = {
      x: 480,
      y: 310,
      targetX: 480,
      targetY: 310,
      angle: 0.66,
      targetAngle: 0.66,
      lift: 1.0,
      targetLift: 1.0
    };

    // Active animations
    this.dollopAnim = null;
    this.tossAnim = null;
    this.dropletAnim = null;

    // GPU objects
    this.gl = null;
    this.isWebGL2 = false;
    this.useHalfFloat = false;
    this.quadBuf = null;
    this.progs = {};
    this.paintFBO = [null, null];
    this.metaFBO = [null, null];
    this.curIdx = 0;
    this.dollopBasePaint = null;
    this.dollopBaseMeta = null;
    this.analysisPaintFBO = null;
    this.analysisMetaFBO = null;
    this.analysisPaintBuf = new Uint8Array(ANALYSIS_W * ANALYSIS_H * 4);
    this.analysisMetaBuf = new Uint8Array(ANALYSIS_W * ANALYSIS_H * 4);
    this.undoStack = []; // Array of { paintFBO, metaFBO, state }
    this.gpuReady = false;

    // 2D transparent overlay canvas for crisp vector palette knife, scraper & submit droplet
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.setAttribute('aria-hidden', 'true');
    this.overlayCanvas.style.position = 'absolute';
    this.overlayCanvas.style.pointerEvents = 'none';
    this.overlayCanvas.style.zIndex = '2';
    this.overlayCtx = this.overlayCanvas.getContext('2d');
    if (this.canvas.parentElement) {
      this.canvas.parentElement.appendChild(this.overlayCanvas);
    }

    this.needsDisplay = true;
    this.needsOverlay = true;
    this.rafId = null;
    this.destroyed = false;

    this.canvas.style.touchAction = 'none';
    this.canvas.style.cursor = 'none';

    this._initWebGL();

    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onPointerLeave = this._handlePointerLeave.bind(this);
    this._onResize = this.resize.bind(this);
    this._loop = this._renderLoop.bind(this);

    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', this._onPointerUp);
    this.canvas.addEventListener('pointerleave', this._onPointerLeave);
    window.addEventListener('resize', this._onResize);

    this.resize();
    this._snapKnifeToRest();
    this._startLoop();
  }

  /* ---------- WebGL Initialization & Ping-Pong FBOs ---------- */

  PaintCanvas.prototype._initWebGL = function () {
    var opts = { alpha: false, antialias: true, preserveDrawingBuffer: true, depth: false, stencil: false };
    var gl = null;
    var isGL2 = false;
    try {
      gl = this.canvas.getContext('webgl2', opts);
      if (gl) isGL2 = true;
    } catch (_e) {}
    if (!gl) {
      try {
        gl = this.canvas.getContext('webgl', opts) || this.canvas.getContext('experimental-webgl', opts);
      } catch (_e2) {}
    }
    if (!gl) {
      this.gpuReady = false;
      return;
    }
    this.gl = gl;
    this.isWebGL2 = isGL2;

    // Check half-float FBO support (falls back cleanly to RGBA8 if unavailable)
    this.useHalfFloat = false;
    if (isGL2) {
      var extFloat = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
      if (extFloat) this.useHalfFloat = true;
    } else {
      var extHF = gl.getExtension('OES_texture_half_float');
      var extHFLin = gl.getExtension('OES_texture_half_float_linear');
      var extCBHF = gl.getExtension('EXT_color_buffer_half_float');
      if (extHF && extHFLin && extCBHF) {
        this._glHalfFloatType = extHF.HALF_FLOAT_OES;
        this.useHalfFloat = true;
      }
    }

    // Full-screen quad vertex buffer
    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    // Compile all shaders once
    try {
      this.progs.copy = createProgram(gl, VERT_SRC, FRAG_COPY);
      this.progs.dollop = createProgram(gl, VERT_SRC, FRAG_DOLLOP);
      this.progs.smear = createProgram(gl, VERT_SRC, FRAG_SMEAR);
      this.progs.tossCut = createProgram(gl, VERT_SRC, FRAG_TOSS_CUT);
      this.progs.tossScrape = createProgram(gl, VERT_SRC, FRAG_TOSS_SCRAPE);
      this.progs.converge = createProgram(gl, VERT_SRC, FRAG_CONVERGE);
      this.progs.cohesion = createProgram(gl, VERT_SRC, FRAG_COHESION);
      this.progs.display = createProgram(gl, VERT_SRC, FRAG_DISPLAY);
    } catch (err) {
      console.error('[RenkAtolyesi WebGL]', err);
      this.gpuReady = false;
      return;
    }

    // Small 64x44 analysis FBOs (always RGBA8 for fast readPixels)
    this.analysisPaintFBO = createFBO(gl, ANALYSIS_W, ANALYSIS_H, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE);
    this.analysisMetaFBO = createFBO(gl, ANALYSIS_W, ANALYSIS_H, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE);

    this.gpuReady = true;
  };

  PaintCanvas.prototype._getPaintTexFormat = function () {
    var gl = this.gl;
    if (this.useHalfFloat) {
      if (this.isWebGL2) {
        return { internalFmt: gl.RGBA16F, fmt: gl.RGBA, type: gl.HALF_FLOAT };
      }
      if (this._glHalfFloatType) {
        return { internalFmt: gl.RGBA, fmt: gl.RGBA, type: this._glHalfFloatType };
      }
    }
    return { internalFmt: gl.RGBA, fmt: gl.RGBA, type: gl.UNSIGNED_BYTE };
  };

  PaintCanvas.prototype._allocateMainFBOs = function (w, h, preserveOld) {
    var gl = this.gl;
    if (!gl || !this.gpuReady) return;

    var oldPaint = preserveOld ? this.paintFBO[this.curIdx] : null;
    var oldMeta = preserveOld ? this.metaFBO[this.curIdx] : null;

    var pf = this._getPaintTexFormat();
    var p0 = createFBO(gl, w, h, pf.internalFmt, pf.fmt, pf.type);
    var p1 = createFBO(gl, w, h, pf.internalFmt, pf.fmt, pf.type);

    // Fallback to RGBA8 automatically if HALF_FLOAT FBO was incomplete on this GPU
    if ((!p0 || !p1) && this.useHalfFloat) {
      deleteFBO(gl, p0);
      deleteFBO(gl, p1);
      this.useHalfFloat = false;
      p0 = createFBO(gl, w, h, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE);
      p1 = createFBO(gl, w, h, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE);
    }

    var m0 = createFBO(gl, w, h, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE);
    var m1 = createFBO(gl, w, h, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE);
    var dp = createFBO(gl, w, h, this._getPaintTexFormat().internalFmt, gl.RGBA, this._getPaintTexFormat().type);
    var dm = createFBO(gl, w, h, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE);

    this._clearFBO(p0, 0, 0, 0, 0);
    this._clearFBO(p1, 0, 0, 0, 0);
    this._clearFBO(m0, 0, 0.5, 0, 1);
    this._clearFBO(m1, 0, 0.5, 0, 1);
    this._clearFBO(dp, 0, 0, 0, 0);
    this._clearFBO(dm, 0, 0.5, 0, 1);

    if (oldPaint && oldMeta) {
      this._copyTex(oldPaint.tex, p0);
      this._copyTex(oldMeta.tex, m0);
    }

    // Free old FBOs (skip active ones already replaced)
    deleteFBO(gl, this.paintFBO[0]);
    deleteFBO(gl, this.paintFBO[1]);
    deleteFBO(gl, this.metaFBO[0]);
    deleteFBO(gl, this.metaFBO[1]);
    deleteFBO(gl, this.dollopBasePaint);
    deleteFBO(gl, this.dollopBaseMeta);

    this.paintFBO = [p0, p1];
    this.metaFBO = [m0, m1];
    this.dollopBasePaint = dp;
    this.dollopBaseMeta = dm;
    this.curIdx = 0;
    this.simW = w;
    this.simH = h;
  };

  PaintCanvas.prototype._clearFBO = function (fbo, r, g, b, a) {
    if (!fbo || !this.gl) return;
    var gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.fb);
    gl.viewport(0, 0, fbo.w, fbo.h);
    gl.clearColor(r, g, b, a);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  PaintCanvas.prototype._drawQuad = function (prog) {
    var gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  PaintCanvas.prototype._copyTex = function (srcTex, dstFBO) {
    var gl = this.gl;
    var prog = this.progs.copy;
    gl.useProgram(prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dstFBO.fb);
    gl.viewport(0, 0, dstFBO.w, dstFBO.h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTex'), 0);
    this._drawQuad(prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  /* ---------- Layout & Resize ---------- */

  PaintCanvas.prototype.resize = function () {
    if (this.destroyed) return;
    var rect = this.canvas.getBoundingClientRect();
    var w = Math.max(200, Math.round(rect.width || (this.canvas.parentElement && this.canvas.parentElement.clientWidth) || 640));
    var h = Math.max(150, Math.round(rect.height || (this.canvas.parentElement && this.canvas.parentElement.clientHeight) || 420));
    var dpr = Math.min(2.0, window.devicePixelRatio || 1);

    this.viewW = w;
    this.viewH = h;
    this.dpr = dpr;

    // Native resolution WebGL display buffer (capped sensibly for universal 60fps)
    var targetW = Math.min(1024, Math.max(320, Math.round(w * dpr)));
    var targetH = Math.min(720, Math.max(240, Math.round(h * dpr)));
    this.canvas.width = targetW;
    this.canvas.height = targetH;

    // Align transparent 2D tool overlay pixel-for-pixel over #paintCanvas
    this.overlayCanvas.width = Math.round(w * dpr);
    this.overlayCanvas.height = Math.round(h * dpr);
    this.overlayCanvas.style.left = this.canvas.offsetLeft + 'px';
    this.overlayCanvas.style.top = this.canvas.offsetTop + 'px';
    this.overlayCanvas.style.width = w + 'px';
    this.overlayCanvas.style.height = h + 'px';

    if (this.gpuReady) {
      var needRealloc = !this.paintFBO[0] || this.simW !== targetW || this.simH !== targetH;
      if (needRealloc) {
        var hasOld = Boolean(this.paintFBO[0] && this.hasPaint);
        this._allocateMainFBOs(targetW, targetH, hasOld);
      }
    }

    if (!this.isDragging && !this.tossAnim) {
      this._updateRestPose();
    }
    this.needsDisplay = true;
    this.needsOverlay = true;
    this._startLoop();
  };

  /* ---------- Handedness & Knife Pose ---------- */

  PaintCanvas.prototype._getRestPose = function () {
    if (this.handedness === 'left') {
      return { x: this.viewW * 0.24, y: this.viewH * 0.68, angle: Math.PI - 0.66 };
    }
    return { x: this.viewW * 0.76, y: this.viewH * 0.68, angle: 0.66 };
  };

  PaintCanvas.prototype._updateRestPose = function () {
    var rest = this._getRestPose();
    this.knife.targetX = rest.x;
    this.knife.targetY = rest.y;
    this.knife.targetAngle = rest.angle;
    this.knife.targetLift = 1.0;
    this.needsOverlay = true;
    this._startLoop();
  };

  PaintCanvas.prototype._snapKnifeToRest = function () {
    var rest = this._getRestPose();
    this.knife.x = rest.x;
    this.knife.y = rest.y;
    this.knife.targetX = rest.x;
    this.knife.targetY = rest.y;
    this.knife.angle = rest.angle;
    this.knife.targetAngle = rest.angle;
    this.knife.lift = 1.0;
    this.knife.targetLift = 1.0;
  };

  PaintCanvas.prototype.setHandedness = function (side) {
    var next = (side === 'left') ? 'left' : 'right';
    if (next === this.handedness) return;
    this.handedness = next;
    if (!this.isDragging && !this.tossAnim) this._updateRestPose();
    this.needsOverlay = true;
    this._startLoop();
  };

  /* ---------- Public API ---------- */

  PaintCanvas.prototype.setTargetMixedHex = function (hex) {
    var norm = normalizeHex(hex);
    this.targetMixedHex = norm;
    this.targetRgb = norm ? hexToRgb(norm) : null;
    // NEVER recolor existing paint on drop! Colors only mix physically when stirred.
  };

  PaintCanvas.prototype._pushUndoSnapshot = function () {
    if (!this.gpuReady || !this.paintFBO[this.curIdx]) return;
    var gl = this.gl;
    var pf = this._getPaintTexFormat();
    var pSnap = createFBO(gl, this.simW, this.simH, pf.internalFmt, pf.fmt, pf.type);
    var mSnap = createFBO(gl, this.simW, this.simH, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE);
    if (!pSnap || !mSnap) {
      deleteFBO(gl, pSnap);
      deleteFBO(gl, mSnap);
      return;
    }
    this._copyTex(this.paintFBO[this.curIdx].tex, pSnap);
    this._copyTex(this.metaFBO[this.curIdx].tex, mSnap);

    this.undoStack.push({
      paintFBO: pSnap,
      metaFBO: mSnap,
      mixProgress: this.mixProgress,
      isUniform: this.isUniform,
      hasPaint: this.hasPaint,
      hasStirred: this.hasStirred,
      hasStirredAfterToss: this.hasStirredAfterToss,
      hasBlendedSinceDrop: this.hasBlendedSinceDrop,
      blendStrokeAfterDrop: this.blendStrokeAfterDrop,
      stirPhaseNotified: this.stirPhaseNotified,
      initialColorSpread: this.initialColorSpread,
      targetTotalMass: this.targetTotalMass,
      targetArea: this.targetArea,
      centroidU: this.centroidU,
      centroidV: this.centroidV,
      targetRadius: this.targetRadius,
      lastWorkedRatio: this.lastWorkedRatio,
      lastRmsDist: this.lastRmsDist,
      addedPaintHexes: copySet(this.addedPaintHexes),
      distinctPaints: this.distinctPaints,
      bladeTipHex: this.bladeTipHex
    });

    while (this.undoStack.length > MAX_UNDO) {
      var old = this.undoStack.shift();
      deleteFBO(gl, old.paintFBO);
      deleteFBO(gl, old.metaFBO);
    }
  };

  PaintCanvas.prototype._clearUndoStack = function () {
    var gl = this.gl;
    for (var i = 0; i < this.undoStack.length; i++) {
      deleteFBO(gl, this.undoStack[i].paintFBO);
      deleteFBO(gl, this.undoStack[i].metaFBO);
    }
    this.undoStack = [];
  };

  PaintCanvas.prototype._commitPendingDollop = function () {
    if (!this.dollopAnim) return;
    this._runDollopShader(this.dollopAnim, 1.0);
    this.dollopAnim = null;
  };

  PaintCanvas.prototype._runDollopShader = function (anim, progress) {
    if (!this.gpuReady) return;
    var gl = this.gl;
    var prog = this.progs.dollop;
    var dstIdx = 1 - this.curIdx;
    var dstP = this.paintFBO[dstIdx];
    var dstM = this.metaFBO[dstIdx];
    var aspect = this.viewW / Math.max(1, this.viewH);

    var ep = easeOutCubic(progress);
    // Plump bead expands smoothly radially outward (AOI-style squeeze settle)
    var rad = anim.baseRadius * (0.24 + 0.76 * ep + Math.sin(clamp(progress, 0, 1) * Math.PI) * 0.04);

    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.dollopBasePaint.tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uPaint'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.dollopBaseMeta.tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uMeta'), 1);
    gl.uniform2f(gl.getUniformLocation(prog, 'uCenter'), anim.u, anim.v);
    gl.uniform1f(gl.getUniformLocation(prog, 'uRadius'), rad);
    gl.uniform1f(gl.getUniformLocation(prog, 'uAspect'), aspect);
    gl.uniform1f(gl.getUniformLocation(prog, 'uSeed'), anim.seed);
    gl.uniform1f(gl.getUniformLocation(prog, 'uSwirlDir'), anim.swirlDir);
    gl.uniform3f(gl.getUniformLocation(prog, 'uColor'), anim.rgb.r / 255, anim.rgb.g / 255, anim.rgb.b / 255);

    // Paint pass
    gl.bindFramebuffer(gl.FRAMEBUFFER, dstP.fb);
    gl.viewport(0, 0, dstP.w, dstP.h);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTargetIsMeta'), 0);
    this._drawQuad(prog);

    // Meta pass (writes worked = 0 on fresh dollop!)
    gl.bindFramebuffer(gl.FRAMEBUFFER, dstM.fb);
    gl.viewport(0, 0, dstM.w, dstM.h);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTargetIsMeta'), 1);
    this._drawQuad(prog);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.curIdx = dstIdx;
    this.needsDisplay = true;
  };

  PaintCanvas.prototype.addDollop = function (hex, paintIndex, totalDrops) {
    if (this.destroyed || !this.gpuReady) return;
    this._commitPendingDollop();
    if (this.tossAnim) this._finishTossAnim();

    var normHex = normalizeHex(hex) || '#DC2A1E';
    var rgb = hexToRgb(normHex);

    // Snapshot GPU textures BEFORE adding fresh dollop
    this._pushUndoSnapshot();
    this._copyTex(this.paintFBO[this.curIdx].tex, this.dollopBasePaint);
    this._copyTex(this.metaFBO[this.curIdx].tex, this.dollopBaseMeta);

    var hadPaintBefore = this.hasPaint;
    this.addedPaintHexes.add(normHex);
    this.distinctPaints = this.addedPaintHexes.size;

    // Tight AOI-style cluster placement near center (kissing cleanly side-by-side)
    var dropIdx = (typeof totalDrops === 'number' && isFinite(totalDrops))
      ? Math.max(0, totalDrops - 1)
      : Math.max(0, this.undoStack.length - 1);
    var pIdx = (typeof paintIndex === 'number' && isFinite(paintIndex)) ? paintIndex : dropIdx;
    var aspect = this.viewW / Math.max(1, this.viewH);
    var goldenAngle = 2.399963229728653;
    var theta = dropIdx * goldenAngle + pIdx * 0.24 + 0.55;
    var radialY = dropIdx === 0 ? 0.0 : Math.min(0.20, 0.092 + Math.sqrt(Math.max(0, dropIdx - 1)) * 0.044);
    var u = clamp(0.5 + (Math.cos(theta) * radialY) / Math.max(0.8, aspect), 0.22, 0.78);
    var v = clamp(0.52 + Math.sin(theta) * radialY * 0.92, 0.24, 0.78);

    var anim = {
      u: u,
      v: v,
      baseRadius: clamp(0.088 - Math.min(dropIdx, 8) * 0.002 + (Math.random() - 0.5) * 0.005, 0.072, 0.094),
      rgb: rgb,
      seed: Math.random() * Math.PI * 2,
      swirlDir: Math.random() > 0.5 ? 1 : -1,
      startTime: performance.now(),
      duration: 195
    };

    this.dollopAnim = anim;
    this._runDollopShader(anim, 0.22);

    this.hasPaint = true;
    this.mixProgress = !hadPaintBefore ? 0 : Math.min(this.mixProgress * 0.20, 0.18);
    this.isUniform = false;
    this.hasStirred = false;
    this.hasStirredAfterToss = false;
    this.hasBlendedSinceDrop = false;
    this.blendStrokeAfterDrop = 0;
    this.stirPhaseNotified = false;
    this.carryAmount = 0;

    // Precompute true initial color spread & exact target volume using committed dollop
    this._runDollopShader(anim, 1.0);
    this._recomputeInitialSpread();
    this._updateTargetMetrics();
    this._runDollopShader(anim, 0.22);

    this._emitProgress(true);
    this.needsDisplay = true;
    this.needsOverlay = true;
    this._startLoop();
  };

  PaintCanvas.prototype.undoLastDrop = function (newTargetHex) {
    if (this.destroyed || !this.gpuReady) return;
    this._commitPendingDollop();
    if (this.tossAnim) this._finishTossAnim();

    if (this.undoStack.length > 0) {
      var snap = this.undoStack.pop();
      this._copyTex(snap.paintFBO.tex, this.paintFBO[this.curIdx]);
      this._copyTex(snap.metaFBO.tex, this.metaFBO[this.curIdx]);
      deleteFBO(this.gl, snap.paintFBO);
      deleteFBO(this.gl, snap.metaFBO);

      this.mixProgress = snap.mixProgress;
      this.isUniform = snap.isUniform;
      this.hasPaint = snap.hasPaint;
      this.hasStirred = snap.hasStirred;
      this.hasStirredAfterToss = snap.hasStirredAfterToss;
      this.hasBlendedSinceDrop = Boolean(snap.hasBlendedSinceDrop);
      this.blendStrokeAfterDrop = Number(snap.blendStrokeAfterDrop) || 0;
      this.stirPhaseNotified = snap.stirPhaseNotified;
      this.initialColorSpread = snap.initialColorSpread;
      this.targetTotalMass = (typeof snap.targetTotalMass === 'number') ? snap.targetTotalMass : 0;
      this.targetArea = (typeof snap.targetArea === 'number') ? snap.targetArea : 0;
      this.centroidU = (typeof snap.centroidU === 'number') ? snap.centroidU : 0.5;
      this.centroidV = (typeof snap.centroidV === 'number') ? snap.centroidV : 0.5;
      this.targetRadius = (typeof snap.targetRadius === 'number') ? snap.targetRadius : 0.14;
      this.lastWorkedRatio = snap.lastWorkedRatio;
      this.lastRmsDist = snap.lastRmsDist;
      this.addedPaintHexes = copySet(snap.addedPaintHexes);
      this.distinctPaints = snap.distinctPaints;
      this.bladeTipHex = snap.bladeTipHex;
      this.carryAmount = 0;
    } else {
      this.clear();
      return;
    }

    if (newTargetHex !== undefined) {
      var norm = normalizeHex(newTargetHex);
      this.targetMixedHex = norm;
      this.targetRgb = norm ? hexToRgb(norm) : null;
    }

    this._emitProgress(true);
    this.needsDisplay = true;
    this.needsOverlay = true;
    this._startLoop();
  };

  PaintCanvas.prototype.clear = function () {
    if (this.destroyed) return;
    this.dollopAnim = null;
    this.tossAnim = null;
    this.dropletAnim = null;
    this._clearUndoStack();

    if (this.gpuReady) {
      this._clearFBO(this.paintFBO[0], 0, 0, 0, 0);
      this._clearFBO(this.paintFBO[1], 0, 0, 0, 0);
      this._clearFBO(this.metaFBO[0], 0, 0.5, 0, 1);
      this._clearFBO(this.metaFBO[1], 0, 0.5, 0, 1);
    }

    this.targetMixedHex = null;
    this.targetRgb = null;
    this.mixProgress = 0;
    this.isUniform = false;
    this.hasPaint = false;
    this.hasStirred = false;
    this.hasStirredAfterToss = false;
    this.hasBlendedSinceDrop = false;
    this.blendStrokeAfterDrop = 0;
    this.stirPhaseNotified = false;
    this.initialColorSpread = 90;
    this.targetTotalMass = 0;
    this.targetArea = 0;
    this.centroidU = 0.5;
    this.centroidV = 0.5;
    this.targetRadius = 0.14;
    this._currentMassRestore = 1.0;
    this._currentGatherStrength = 0.0;
    this.lastWorkedRatio = 0;
    this.lastRmsDist = 0;
    this.addedPaintHexes.clear();
    this.distinctPaints = 0;
    this.carryAmount = 0;
    this.bladeTipHex = null;
    this.lastReportedCanSubmit = false;
    this.lastReportedLiveHex = null;

    this._emitProgress(true);
    this.needsDisplay = true;
    this.needsOverlay = true;
    this._startLoop();
  };

  /* ---------- Fast 64x44 GPU Analysis Readback ---------- */

  PaintCanvas.prototype._readAnalysis = function () {
    if (!this.gpuReady || !this.analysisPaintFBO || !this.paintFBO[this.curIdx]) return false;
    var gl = this.gl;
    this._copyTex(this.paintFBO[this.curIdx].tex, this.analysisPaintFBO);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.analysisPaintFBO.fb);
    gl.readPixels(0, 0, ANALYSIS_W, ANALYSIS_H, gl.RGBA, gl.UNSIGNED_BYTE, this.analysisPaintBuf);

    this._copyTex(this.metaFBO[this.curIdx].tex, this.analysisMetaFBO);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.analysisMetaFBO.fb);
    gl.readPixels(0, 0, ANALYSIS_W, ANALYSIS_H, gl.RGBA, gl.UNSIGNED_BYTE, this.analysisMetaBuf);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return true;
  };

  PaintCanvas.prototype._computePaintArea = function () {
    var pb = this.analysisPaintBuf;
    var n = ANALYSIS_W * ANALYSIS_H;
    var count = 0;
    for (var i = 0; i < n; i++) {
      if (pb[i * 4 + 3] / 255 > 0.10) count++;
    }
    return count;
  };

  PaintCanvas.prototype._runCohesionPass = function (areaBias) {
    if (!this.gpuReady || !this.progs.cohesion) return;
    var gl = this.gl;
    var prog = this.progs.cohesion;
    var dstIdx = 1 - this.curIdx;
    var dstP = this.paintFBO[dstIdx];
    var dstM = this.metaFBO[dstIdx];

    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.paintFBO[this.curIdx].tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uPaint'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.metaFBO[this.curIdx].tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uMeta'), 1);
    gl.uniform2f(gl.getUniformLocation(prog, 'uTexel'), 1 / this.simW, 1 / this.simH);
    gl.uniform1f(gl.getUniformLocation(prog, 'uAreaBias'), clamp(areaBias, -0.85, 0.85));

    gl.bindFramebuffer(gl.FRAMEBUFFER, dstP.fb);
    gl.viewport(0, 0, dstP.w, dstP.h);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTargetIsMeta'), 0);
    this._drawQuad(prog);

    gl.bindFramebuffer(gl.FRAMEBUFFER, dstM.fb);
    gl.viewport(0, 0, dstM.w, dstM.h);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTargetIsMeta'), 1);
    this._drawQuad(prog);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.curIdx = dstIdx;
    this.needsDisplay = true;
  };

  PaintCanvas.prototype._computeTotalMass = function () {
    var pb = this.analysisPaintBuf;
    var n = ANALYSIS_W * ANALYSIS_H;
    var sum = 0;
    for (var i = 0; i < n; i++) {
      var m = pb[i * 4 + 3] / 255;
      if (m > 0.02) sum += m;
    }
    return sum;
  };

  PaintCanvas.prototype._computePaintMetrics = function () {
    var pb = this.analysisPaintBuf;
    var mass = 0;
    var area = 0;
    var sx = 0;
    var sy = 0;
    for (var y = 0; y < ANALYSIS_H; y++) {
      var row = y * ANALYSIS_W;
      var v = (y + 0.5) / ANALYSIS_H;
      for (var x = 0; x < ANALYSIS_W; x++) {
        var m = pb[(row + x) * 4 + 3] / 255;
        if (m > 0.02) {
          mass += m;
          sx += ((x + 0.5) / ANALYSIS_W) * m;
          sy += v * m;
        }
        if (m > 0.10) area++;
      }
    }
    var cx = mass > 0.02 ? (sx / mass) : 0.5;
    var cy = mass > 0.02 ? (sy / mass) : 0.5;
    return { mass: mass, area: area, cx: cx, cy: cy };
  };

  PaintCanvas.prototype._updateTargetMetrics = function () {
    var mt = this._computePaintMetrics();
    this.targetTotalMass = mt.mass;
    this.targetArea = mt.area;
    this.centroidU = mt.cx;
    this.centroidV = mt.cy;
    var aspect = this.viewW / Math.max(1, this.viewH);
    var areaFrac = mt.area / (ANALYSIS_W * ANALYSIS_H);
    this.targetRadius = clamp(Math.sqrt((areaFrac * aspect) / Math.PI), 0.07, 0.34);
  };

  PaintCanvas.prototype._recomputeInitialSpread = function () {
    if (!this._readAnalysis()) return;
    var pb = this.analysisPaintBuf;
    var totalM = 0, sumR = 0, sumG = 0, sumB = 0;
    var n = ANALYSIS_W * ANALYSIS_H;
    var i, p, m;
    for (i = 0; i < n; i++) {
      p = i * 4;
      m = pb[p + 3] / 255;
      if (m > 0.08) {
        sumR += pb[p] * m;
        sumG += pb[p + 1] * m;
        sumB += pb[p + 2] * m;
        totalM += m;
      }
    }
    if (totalM <= 0.02) {
      this.initialColorSpread = 90;
      return;
    }
    var mr = sumR / totalM, mg = sumG / totalM, mb = sumB / totalM;
    var sq = 0;
    for (i = 0; i < n; i++) {
      p = i * 4;
      m = pb[p + 3] / 255;
      if (m > 0.08) {
        var dr = pb[p] - mr, dg = pb[p + 1] - mg, db = pb[p + 2] - mb;
        sq += m * (dr * dr + dg * dg + db * db);
      }
    }
    this.initialColorSpread = Math.max(24, Math.sqrt(sq / totalM));
  };

  PaintCanvas.prototype._evaluateHomogeneity = function (allowReady) {
    if (!this._readAnalysis()) return false;
    var pb = this.analysisPaintBuf;
    var mb = this.analysisMetaBuf;
    var n = ANALYSIS_W * ANALYSIS_H;
    var totalM = 0, workedM = 0, sumR = 0, sumG = 0, sumB = 0;
    var i, p, m, w;
    for (i = 0; i < n; i++) {
      p = i * 4;
      m = pb[p + 3] / 255;
      if (m > 0.08) {
        w = mb[p] / 255;
        totalM += m;
        workedM += m * w;
        sumR += pb[p] * m;
        sumG += pb[p + 1] * m;
        sumB += pb[p + 2] * m;
      }
    }
    if (totalM <= 0.02) {
      this.lastWorkedRatio = 0;
      this.lastRmsDist = 0;
      this.mixProgress = 0;
      this.isUniform = false;
      return false;
    }
    var mr = sumR / totalM, mg = sumG / totalM, mbAvg = sumB / totalM;
    var sq = 0;
    for (i = 0; i < n; i++) {
      p = i * 4;
      m = pb[p + 3] / 255;
      if (m > 0.08) {
        var dr = pb[p] - mr, dg = pb[p + 1] - mg, db = pb[p + 2] - mbAvg;
        sq += m * (dr * dr + dg * dg + db * db);
      }
    }
    var rmsDist = Math.sqrt(sq / totalM);
    var workedRatio = clamp(workedM / totalM, 0, 1);
    this.lastWorkedRatio = workedRatio;
    this.lastRmsDist = rmsDist;

    if (this.distinctPaints <= 1) {
      this.mixProgress = clamp(workedRatio / 0.78, 0, 1);
      if (allowReady && workedRatio >= 0.78) {
        this.mixProgress = 1.0;
        this.isUniform = true;
        return true;
      }
      return false;
    }

    var colorBlend = 1.0 - clamp((rmsDist - 7.5) / Math.max(20, this.initialColorSpread - 7.5), 0, 1);
    var rawProg = clamp(workedRatio * 0.42 + colorBlend * 0.58, 0, 1);
    // Anti-bead gate: untouched dollop prevents hitting 100% until folded in!
    if (workedRatio < 0.84) {
      rawProg = Math.min(rawProg, workedRatio * 0.90);
    }

    var becomesUniform = allowReady && (
      (workedRatio >= 0.84 && rmsDist <= 12.0) ||
      (rawProg >= 0.94 && workedRatio >= 0.86)
    );

    if (becomesUniform) {
      this.mixProgress = 1.0;
      this.isUniform = true;
      return true;
    }

    this.mixProgress = this.isUniform ? 1.0 : lerp(this.mixProgress, rawProg, 0.38);
    if (this.mixProgress > 0.98 && !becomesUniform) this.mixProgress = 0.97;
    return false;
  };

  PaintCanvas.prototype._canSubmit = function () {
    if (!this.hasPaint) return false;
    if (this.isUniform) return true;
    return Boolean(this.hasStirred && this.hasBlendedSinceDrop && this.lastWorkedRatio >= 0.12);
  };

  // Samples ONLY worked pixels (ignoring untouched fresh dollops!)
  PaintCanvas.prototype.getCurrentMixedHex = function () {
    if (!this.hasPaint) return null;
    if (this.isUniform && this.targetMixedHex) return this.targetMixedHex;
    if (!this._readAnalysis()) return this.targetMixedHex;
    var pb = this.analysisPaintBuf;
    var mb = this.analysisMetaBuf;
    var n = ANALYSIS_W * ANALYSIS_H;
    var totalM = 0, sumR = 0, sumG = 0, sumB = 0;
    for (var i = 0; i < n; i++) {
      var p = i * 4;
      var m = pb[p + 3] / 255;
      var w = mb[p] / 255;
      if (m > 0.05 && w >= 0.40) {
        sumR += pb[p] * m;
        sumG += pb[p + 1] * m;
        sumB += pb[p + 2] * m;
        totalM += m;
      }
    }
    if (totalM <= 0.05) return null;
    return rgbToHex(sumR / totalM, sumG / totalM, sumB / totalM);
  };

  PaintCanvas.prototype._runFinalConverge = function (strength) {
    if (!this.gpuReady || !this.targetRgb) return;
    var gl = this.gl;
    var prog = this.progs.converge;
    var dstIdx = 1 - this.curIdx;
    var dstP = this.paintFBO[dstIdx];
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.paintFBO[this.curIdx].tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uPaint'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.metaFBO[this.curIdx].tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uMeta'), 1);
    gl.uniform3f(gl.getUniformLocation(prog, 'uTargetRgb'), this.targetRgb.r / 255, this.targetRgb.g / 255, this.targetRgb.b / 255);
    gl.uniform1f(gl.getUniformLocation(prog, 'uStrength'), strength);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dstP.fb);
    gl.viewport(0, 0, dstP.w, dstP.h);
    this._drawQuad(prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this._copyTex(this.metaFBO[this.curIdx].tex, this.metaFBO[dstIdx]);
    this.curIdx = dstIdx;
    this.needsDisplay = true;
  };

  PaintCanvas.prototype._emitProgress = function (force) {
    var rounded = Math.round(this.mixProgress * 1000) / 1000;
    var canSubmit = this._canSubmit();
    var liveHex = (this.hasPaint && (this.isUniform || this.hasStirred)) ? this.getCurrentMixedHex() : null;
    if (
      !force &&
      rounded === this.lastReportedProgress &&
      this.isUniform === this.lastReportedUniform &&
      canSubmit === this.lastReportedCanSubmit &&
      liveHex === this.lastReportedLiveHex
    ) {
      return;
    }
    this.lastReportedProgress = rounded;
    this.lastReportedUniform = this.isUniform;
    this.lastReportedCanSubmit = canSubmit;
    this.lastReportedLiveHex = liveHex;
    if (typeof this.options.onMixProgress === 'function') {
      this.options.onMixProgress(this.mixProgress, this.isUniform, {
        canSubmit: canSubmit,
        liveHex: liveHex,
        workedRatio: this.lastWorkedRatio,
        hasStirred: this.hasStirred
      });
    }
  };

  PaintCanvas.prototype._notifyFirstStir = function () {
    if (this.stirPhaseNotified) return;
    this.stirPhaseNotified = true;
    this.hasStirred = true;
    this.hasStirredAfterToss = true;
    if (typeof this.options.onFirstStir === 'function') {
      this.options.onFirstStir();
    }
  };

  PaintCanvas.prototype.getState = function () {
    return {
      mixProgress: this.mixProgress,
      isUniform: this.isUniform,
      hasPaint: this.hasPaint,
      hasStirred: this.hasStirred,
      canSubmit: this._canSubmit(),
      liveHex: this.getCurrentMixedHex(),
      workedRatio: this.lastWorkedRatio,
      distinctPaints: this.distinctPaints
    };
  };

  /* ---------- Pointer Handling & GPU Viscous Fluid Smearing ---------- */

  PaintCanvas.prototype._mapPointer = function (e) {
    var rect = this.canvas.getBoundingClientRect();
    var px = clamp(e.clientX - rect.left, 0, rect.width || this.viewW);
    var py = clamp(e.clientY - rect.top, 0, rect.height || this.viewH);
    return { x: px, y: py };
  };

  PaintCanvas.prototype._ptrToUV = function (x, y) {
    return {
      u: clamp(x / Math.max(1, this.viewW), 0, 1),
      v: clamp(1.0 - y / Math.max(1, this.viewH), 0, 1)
    };
  };

  PaintCanvas.prototype._sampleColorAtUV = function (u, v) {
    if (!this.gpuReady || !this.analysisPaintFBO) return null;
    var ax = clamp(Math.floor(u * ANALYSIS_W), 0, ANALYSIS_W - 1);
    var ay = clamp(Math.floor(v * ANALYSIS_H), 0, ANALYSIS_H - 1);
    var idx = (ay * ANALYSIS_W + ax) * 4;
    var pb = this.analysisPaintBuf;
    var a = pb[idx + 3] / 255;
    if (a < 0.06) return null;
    return { r: pb[idx] / 255, g: pb[idx + 1] / 255, b: pb[idx + 2] / 255, a: a };
  };

  PaintCanvas.prototype._handlePointerDown = function (e) {
    if (this.destroyed || this.tossAnim || !this.gpuReady) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;

    this._commitPendingDollop();
    var pt = this._mapPointer(e);
    this.isDragging = true;
    this.activePointerId = e.pointerId;
    this.prevPtrX = pt.x;
    this.prevPtrY = pt.y;
    this.pointerMoved = false;
    this._phaseSeed = Math.random() * Math.PI * 2;

    if (typeof this.canvas.setPointerCapture === 'function') {
      try { this.canvas.setPointerCapture(e.pointerId); } catch (_e) {}
    }

    this.knife.targetX = pt.x;
    this.knife.targetY = pt.y;
    this.knife.targetLift = 0.0;

    // Seed knife carry residue if touching down on existing paint
    this._readAnalysis();
    var uv = this._ptrToUV(pt.x, pt.y);
    var sample = this._sampleColorAtUV(uv.u, uv.v);
    if (sample) {
      this.carryR = sample.r;
      this.carryG = sample.g;
      this.carryB = sample.b;
      this.carryAmount = clamp(sample.a * 0.9, 0.25, 0.95);
      this.bladeTipHex = rgbToHex(sample.r * 255, sample.g * 255, sample.b * 255);
    }

    this.needsOverlay = true;
    this._startLoop();
  };

  PaintCanvas.prototype._runSmearSubstep = function (uv0, uv1) {
    var gl = this.gl;
    var prog = this.progs.smear;
    var dstIdx = 1 - this.curIdx;
    var dstP = this.paintFBO[dstIdx];
    var dstM = this.metaFBO[dstIdx];
    var aspect = this.viewW / Math.max(1, this.viewH);

    // Final-polish convergence ONLY when finishing a full 100% mix
    var converge = (!this.isUniform && this.lastWorkedRatio >= 0.84 && this.mixProgress >= 0.84 && this.targetRgb)
      ? clamp((this.mixProgress - 0.84) * 1.6, 0, 0.30)
      : 0.0;

    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.paintFBO[this.curIdx].tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uPaint'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.metaFBO[this.curIdx].tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uMeta'), 1);

    gl.uniform2f(gl.getUniformLocation(prog, 'uPrev'), uv0.u, uv0.v);
    gl.uniform2f(gl.getUniformLocation(prog, 'uCurr'), uv1.u, uv1.v);
    gl.uniform2f(gl.getUniformLocation(prog, 'uTexel'), 1 / this.simW, 1 / this.simH);
    gl.uniform1f(gl.getUniformLocation(prog, 'uAspect'), aspect);
    gl.uniform1f(gl.getUniformLocation(prog, 'uBrushRad'), 0.092);
    gl.uniform3f(gl.getUniformLocation(prog, 'uCarryColor'), this.carryR, this.carryG, this.carryB);
    gl.uniform1f(gl.getUniformLocation(prog, 'uCarryAmount'), this.carryAmount);
    gl.uniform1f(gl.getUniformLocation(prog, 'uWorkedRatio'), this.lastWorkedRatio);
    gl.uniform1f(gl.getUniformLocation(prog, 'uMixProgress'), this.mixProgress);
    var tr = this.targetRgb || { r: 128, g: 128, b: 128 };
    gl.uniform3f(gl.getUniformLocation(prog, 'uTargetRgb'), tr.r / 255, tr.g / 255, tr.b / 255);
    gl.uniform1f(gl.getUniformLocation(prog, 'uConvergeStrength'), converge);
    gl.uniform1f(gl.getUniformLocation(prog, 'uMassRestore'), this._currentMassRestore || 1.0);
    gl.uniform2f(gl.getUniformLocation(prog, 'uCentroid'), this.centroidU, this.centroidV);
    gl.uniform1f(gl.getUniformLocation(prog, 'uTargetRad'), this.targetRadius);
    gl.uniform1f(gl.getUniformLocation(prog, 'uGatherStrength'), this._currentGatherStrength || 0.0);
    gl.uniform1f(gl.getUniformLocation(prog, 'uPhaseSeed'), this._phaseSeed);

    gl.bindFramebuffer(gl.FRAMEBUFFER, dstP.fb);
    gl.viewport(0, 0, dstP.w, dstP.h);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTargetIsMeta'), 0);
    this._drawQuad(prog);

    gl.bindFramebuffer(gl.FRAMEBUFFER, dstM.fb);
    gl.viewport(0, 0, dstM.w, dstM.h);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTargetIsMeta'), 1);
    this._drawQuad(prog);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.curIdx = dstIdx;
    this.needsDisplay = true;
  };

  PaintCanvas.prototype._handlePointerMove = function (e) {
    if (this.destroyed || this.tossAnim || !this.gpuReady) return;
    var pt = this._mapPointer(e);

    if (!this.isDragging) {
      this.knife.targetX = pt.x;
      this.knife.targetY = pt.y;
      this.knife.targetLift = 0.85;
      this.knife.targetAngle = (this.handedness === 'left') ? (Math.PI - 0.62) : 0.62;
      this.needsOverlay = true;
      this._startLoop();
      return;
    }

    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

    var dx = pt.x - this.prevPtrX;
    var dy = pt.y - this.prevPtrY;
    var dist = Math.hypot(dx, dy);
    if (dist < 1.2) return;

    this.pointerMoved = true;

    // Dynamic knife angle responsive to stroke direction
    var baseAng = (this.handedness === 'left') ? (Math.PI - 0.66) : 0.66;
    var tilt = clamp(dx * 0.0085 - dy * 0.0045, -0.44, 0.44);
    this.knife.targetX = pt.x;
    this.knife.targetY = pt.y;
    this.knife.targetAngle = baseAng + tilt;
    this.knife.targetLift = 0.0;

    // Refresh live paint metrics right before running incompressible substeps
    if (this.hasPaint) {
      var preMt = this._computePaintMetrics();
      this.centroidU = preMt.cx;
      this.centroidV = preMt.cy;
      this._currentMassRestore = (this.targetTotalMass > 0.2 && preMt.mass > 0.2)
        ? clamp(this.targetTotalMass / preMt.mass, 0.94, 1.08)
        : 1.0;
      var preRatio = (this.targetArea > 4) ? (preMt.area / this.targetArea) : 1.0;
      this._currentGatherStrength = preRatio >= 0.96
        ? clamp((preRatio - 0.92) * 2.5, 0.15, 1.0)
        : 0.0;
    }

    // Interpolate smoothly along drag path so fast gestures stay silky continuous
    var steps = Math.max(1, Math.min(8, Math.ceil(dist / 10)));
    var touchedPaint = false;
    var blendedNow = false;
    for (var s = 1; s <= steps; s++) {
      var f0 = (s - 1) / steps;
      var f1 = s / steps;
      var p0 = { x: lerp(this.prevPtrX, pt.x, f0), y: lerp(this.prevPtrY, pt.y, f0) };
      var p1 = { x: lerp(this.prevPtrX, pt.x, f1), y: lerp(this.prevPtrY, pt.y, f1) };
      var uv0 = this._ptrToUV(p0.x, p0.y);
      var uv1 = this._ptrToUV(p1.x, p1.y);

      // Update finite blade carry residue from analysis buffer (check start & end for fast exits)
      var hit0 = this._sampleColorAtUV(uv0.u, uv0.v);
      var hit = this._sampleColorAtUV(uv1.u, uv1.v);
      if (hit0 || hit) touchedPaint = true;
      if (hit) {
        if (this.carryAmount < 0.06) {
          this.carryR = hit.r;
          this.carryG = hit.g;
          this.carryB = hit.b;
          this.carryAmount = clamp(hit.a * 0.85, 0.25, 1.0);
        } else {
          var dr = hit.r - this.carryR;
          var dg = hit.g - this.carryG;
          var db = hit.b - this.carryB;
          if (dr * dr + dg * dg + db * db > 0.0025) blendedNow = true;
          this.carryR = lerp(this.carryR, hit.r, 0.22);
          this.carryG = lerp(this.carryG, hit.g, 0.22);
          this.carryB = lerp(this.carryB, hit.b, 0.22);
          this.carryAmount = Math.min(1.0, this.carryAmount * 0.90 + 0.16);
        }
        this.bladeTipHex = rgbToHex(this.carryR * 255, this.carryG * 255, this.carryB * 255);
      } else {
        // Taper & exhaust blade paint rapidly over empty white porcelain!
        this.carryAmount *= 0.82;
        if (this.carryAmount < 0.02) this.carryAmount = 0;
      }

      this._runSmearSubstep(uv0, uv1);
    }

    if (touchedPaint && this.hasPaint) {
      // Responsive sharp-meniscus boundary area-lock & centroid tracking
      if (this._readAnalysis()) {
        var postMt = this._computePaintMetrics();
        this.centroidU = postMt.cx;
        this.centroidV = postMt.cy;
        if (this.targetArea > 4) {
          var ratio = postMt.area / Math.max(8, this.targetArea);
          if (ratio < 0.95) {
            var expandBias = clamp((0.97 - ratio) * 3.2, 0.08, 0.85);
            var passes = ratio < 0.78 ? 3 : (ratio < 0.88 ? 2 : 1);
            for (var ep = 0; ep < passes; ep++) this._runCohesionPass(expandBias);
          } else if (ratio > 1.08) {
            var shrinkBias = -clamp((ratio - 1.06) * 2.8, 0.08, 0.80);
            var sPasses = ratio > 1.22 ? 2 : 1;
            for (var sp = 0; sp < sPasses; sp++) this._runCohesionPass(shrinkBias);
          } else {
            this._cohesionTick = ((this._cohesionTick || 0) + 1) % 2;
            if (this._cohesionTick === 0) this._runCohesionPass(0.0);
          }
        }
      }
      this._notifyFirstStir();
      var audio = window.RenkAtolyesi && window.RenkAtolyesi.AUDIO;
      if (audio && typeof audio.playSmear === 'function') {
        audio.playSmear(clamp(dist / 22, 0.1, 1.4));
      }

      if (blendedNow || this.lastWorkedRatio >= 0.15) {
        this.blendStrokeAfterDrop += dist;
        if (this.blendStrokeAfterDrop >= 40 && (this.distinctPaints >= 2 || this.isUniform)) {
          this.hasBlendedSinceDrop = true;
        }
      }

      if (!this.isUniform) {
        var justUniform = this._evaluateHomogeneity(true);
        if (justUniform) {
          this._runFinalConverge(1.0);
          if (audio && typeof audio.playReady === 'function') audio.playReady();
        }
        this._emitProgress(false);
      } else {
        this._emitProgress(false);
      }
    } else if (this.hasPaint) {
      // Keep analysis cache reasonably fresh during empty-space tongue drags
      this._readAnalysis();
    }

    this.prevPtrX = pt.x;
    this.prevPtrY = pt.y;
    this.needsDisplay = true;
    this.needsOverlay = true;
    this._startLoop();
  };

  PaintCanvas.prototype._handlePointerUp = function (e) {
    if (!this.isDragging) return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

    this.isDragging = false;
    this.activePointerId = null;
    this.knife.targetLift = 0.85;
    if (e.pointerType !== 'mouse') this._updateRestPose();
    this.needsOverlay = true;
    this._startLoop();
  };

  PaintCanvas.prototype._handlePointerLeave = function () {
    if (this.isDragging) return;
    this._updateRestPose();
  };

  /* ---------- 3-Stage Physical Tool-Cut Toss Half Animation ---------- */

  PaintCanvas.prototype.animateTossHalf = function (newTargetHex) {
    if (this.destroyed || !this.gpuReady) return;
    this._commitPendingDollop();
    if (this.tossAnim) this._finishTossAnim();

    this._pushUndoSnapshot();

    var norm = (newTargetHex !== undefined) ? normalizeHex(newTargetHex) : this.targetMixedHex;
    if (norm) {
      this.targetMixedHex = norm;
      this.targetRgb = hexToRgb(norm);
    }

    if (!this._readAnalysis()) return;
    var pb = this.analysisPaintBuf;
    var colMass = new Float32Array(ANALYSIS_W);
    var rowMass = new Float32Array(ANALYSIS_H);
    var minX = ANALYSIS_W, maxX = -1, minY = ANALYSIS_H, maxY = -1;
    var totalM = 0;

    for (var y = 0; y < ANALYSIS_H; y++) {
      var rOff = y * ANALYSIS_W;
      for (var x = 0; x < ANALYSIS_W; x++) {
        var m = pb[(rOff + x) * 4 + 3] / 255;
        if (m > 0.04) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          colMass[x] += m;
          rowMass[y] += m;
          totalM += m;
        }
      }
    }

    if (totalM <= 0.05 || maxX < minX) {
      this.hasPaint = false;
      this.mixProgress = 0;
      this.isUniform = false;
      this._emitProgress(true);
      return;
    }

    var spanX = (maxX - minX) / ANALYSIS_W * this.viewW;
    var spanY = (maxY - minY) / ANALYSIS_H * this.viewH;
    var isVert = spanX >= spanY;
    var halfM = totalM * 0.5;
    var acc = 0;
    var splitUV = 0.5;

    if (isVert) {
      for (var cx = minX; cx <= maxX; cx++) {
        acc += colMass[cx];
        if (acc >= halfM) {
          splitUV = (cx + 0.5) / ANALYSIS_W;
          break;
        }
      }
    } else {
      for (var ry = minY; ry <= maxY; ry++) {
        acc += rowMass[ry];
        if (acc >= halfM) {
          splitUV = (ry + 0.5) / ANALYSIS_H;
          break;
        }
      }
    }

    var dir = isVert ? (this.handedness === 'left' ? -1 : 1) : -1;

    // Sample average RGB of discarded half for curling wave on scraper
    var sr = 0, sg = 0, sb = 0, sw = 0;
    for (var sy = minY; sy <= maxY; sy++) {
      var sOff = sy * ANALYSIS_W;
      for (var sx = minX; sx <= maxX; sx++) {
        var idx = (sOff + sx) * 4;
        var sm = pb[idx + 3] / 255;
        if (sm <= 0.04) continue;
        var u = (sx + 0.5) / ANALYSIS_W;
        var v = (sy + 0.5) / ANALYSIS_H;
        var isDisc = isVert ? (dir > 0 ? u >= splitUV : u <= splitUV) : (v <= splitUV);
        if (isDisc) {
          sr += pb[idx] * sm;
          sg += pb[idx + 1] * sm;
          sb += pb[idx + 2] * sm;
          sw += sm;
        }
      }
    }
    var scrapedRgb = sw > 0.01
      ? { r: sr / sw, g: sg / sw, b: sb / sw }
      : (this.targetRgb ? { r: this.targetRgb.r, g: this.targetRgb.g, b: this.targetRgb.b } : { r: 120, g: 120, b: 115 });

    this.tossAnim = {
      startTime: performance.now(),
      duration: 780,
      isVert: isVert,
      splitUV: splitUV,
      dir: dir,
      minU: clamp((minX - 2) / ANALYSIS_W, 0.02, 0.98),
      maxU: clamp((maxX + 2) / ANALYSIS_W, 0.02, 0.98),
      minV: clamp((minY - 2) / ANALYSIS_H, 0.02, 0.98),
      maxV: clamp((maxY + 2) / ANALYSIS_H, 0.02, 0.98),
      scrapedRgb: scrapedRgb,
      scraperX: -200,
      scraperY: -200,
      scraperAlpha: 0,
      waveRatio: 0
    };
    this.needsOverlay = true;
    this._startLoop();
  };

  PaintCanvas.prototype._runTossCutShader = function (anim, progressPos) {
    var gl = this.gl;
    var prog = this.progs.tossCut;
    var dstIdx = 1 - this.curIdx;
    var dstP = this.paintFBO[dstIdx];
    var dstM = this.metaFBO[dstIdx];

    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.paintFBO[this.curIdx].tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uPaint'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.metaFBO[this.curIdx].tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uMeta'), 1);
    gl.uniform1i(gl.getUniformLocation(prog, 'uIsVert'), anim.isVert ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(prog, 'uSplit'), anim.splitUV);
    gl.uniform1f(gl.getUniformLocation(prog, 'uProgressPos'), progressPos);
    gl.uniform1f(gl.getUniformLocation(prog, 'uSeamHalf'), 0.0085);

    gl.bindFramebuffer(gl.FRAMEBUFFER, dstP.fb);
    gl.viewport(0, 0, dstP.w, dstP.h);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTargetIsMeta'), 0);
    this._drawQuad(prog);

    gl.bindFramebuffer(gl.FRAMEBUFFER, dstM.fb);
    gl.viewport(0, 0, dstM.w, dstM.h);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTargetIsMeta'), 1);
    this._drawQuad(prog);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.curIdx = dstIdx;
    this.needsDisplay = true;
  };

  PaintCanvas.prototype._runTossScrapeShader = function (anim, scrapePos) {
    var gl = this.gl;
    var prog = this.progs.tossScrape;
    var dstIdx = 1 - this.curIdx;
    var dstP = this.paintFBO[dstIdx];
    var dstM = this.metaFBO[dstIdx];

    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.paintFBO[this.curIdx].tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uPaint'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.metaFBO[this.curIdx].tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uMeta'), 1);
    gl.uniform1i(gl.getUniformLocation(prog, 'uIsVert'), anim.isVert ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(prog, 'uSplit'), anim.splitUV);
    gl.uniform1f(gl.getUniformLocation(prog, 'uScrapePos'), scrapePos);
    gl.uniform1f(gl.getUniformLocation(prog, 'uDir'), anim.dir);

    gl.bindFramebuffer(gl.FRAMEBUFFER, dstP.fb);
    gl.viewport(0, 0, dstP.w, dstP.h);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTargetIsMeta'), 0);
    this._drawQuad(prog);

    gl.bindFramebuffer(gl.FRAMEBUFFER, dstM.fb);
    gl.viewport(0, 0, dstM.w, dstM.h);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTargetIsMeta'), 1);
    this._drawQuad(prog);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.curIdx = dstIdx;
    this.needsDisplay = true;
  };

  PaintCanvas.prototype._updateTossAnim = function (anim, now) {
    var tp = clamp((now - anim.startTime) / anim.duration, 0, 1);

    // Stage 1: Palette Knife vertical/horizontal slice (0.00 -> 0.32)
    if (tp <= 0.32) {
      var sp = clamp(tp / 0.32, 0, 1);
      var se = easeInOutCubic(sp);
      anim.scraperAlpha = 0;

      if (anim.isVert) {
        var topY = (1.0 - anim.maxV) * this.viewH - 18;
        var botY = (1.0 - anim.minV) * this.viewH + 18;
        this.knife.x = anim.splitUV * this.viewW;
        this.knife.y = lerp(topY, botY, se);
        this.knife.angle = anim.dir > 0 ? -0.18 : (Math.PI + 0.18);
        this.knife.lift = sp < 0.08 ? lerp(0.7, 0.0, sp / 0.08) : 0.0;
        var along = lerp(1.0 - anim.maxV - 0.04, 1.0 - anim.minV + 0.04, se);
        this._runTossCutShader(anim, along);
      } else {
        var leftX = anim.minU * this.viewW - 18;
        var rightX = anim.maxU * this.viewW + 18;
        this.knife.x = lerp(leftX, rightX, se);
        this.knife.y = (1.0 - anim.splitUV) * this.viewH;
        this.knife.angle = 0.25;
        this.knife.lift = sp < 0.08 ? lerp(0.7, 0.0, sp / 0.08) : 0.0;
        var alongX = lerp(anim.minU - 0.04, anim.maxU + 0.04, se);
        this._runTossCutShader(anim, alongX);
      }
      return false;
    }

    // Stage 2: Steel Paint Scraper Sweep (0.32 -> 0.84)
    if (tp <= 0.84) {
      var kp = clamp((tp - 0.32) / 0.52, 0, 1);
      var ke = easeInOutCubic(kp);

      var rest = this._getRestPose();
      this.knife.x = lerp(this.knife.x, rest.x, 0.15);
      this.knife.y = lerp(this.knife.y, rest.y, 0.15);
      this.knife.angle = lerp(this.knife.angle, rest.angle, 0.15);
      this.knife.lift = lerp(this.knife.lift, 1.0, 0.20);

      anim.scraperAlpha = kp < 0.10 ? (kp / 0.10) : 1.0;
      anim.waveRatio = clamp(kp * 1.45, 0, 1);

      if (anim.isVert) {
        var endU = anim.dir > 0 ? 1.08 : -0.08;
        var scrapeU = lerp(anim.splitUV, endU, ke);
        anim.scraperX = scrapeU * this.viewW;
        anim.scraperY = (1.0 - (anim.minV + anim.maxV) * 0.5) * this.viewH;
        this._runTossScrapeShader(anim, scrapeU);
      } else {
        var scrapeV = lerp(anim.splitUV, -0.08, ke);
        anim.scraperX = ((anim.minU + anim.maxU) * 0.5) * this.viewW;
        anim.scraperY = (1.0 - scrapeV) * this.viewH;
        this._runTossScrapeShader(anim, scrapeV);
      }
      return false;
    }

    // Stage 3: Retract & Settle (0.84 -> 1.00)
    var rp = clamp((tp - 0.84) / 0.16, 0, 1);
    anim.scraperAlpha = 1.0 - rp;
    if (anim.isVert) anim.scraperX += anim.dir * 6;
    else anim.scraperY += 6;

    var rest2 = this._getRestPose();
    this.knife.x = lerp(this.knife.x, rest2.x, 0.25);
    this.knife.y = lerp(this.knife.y, rest2.y, 0.25);
    this.knife.angle = lerp(this.knife.angle, rest2.angle, 0.25);
    this.knife.lift = lerp(this.knife.lift, 1.0, 0.25);

    if (tp >= 1) {
      this._finishTossAnim();
      return true;
    }
    return false;
  };

  PaintCanvas.prototype._finishTossAnim = function () {
    if (!this.tossAnim) return;
    var anim = this.tossAnim;
    this._runTossScrapeShader(anim, anim.dir > 0 ? 1.2 : -0.2);
    this.tossAnim = null;
    this.hasStirredAfterToss = false;
    this.hasStirred = false;
    this.stirPhaseNotified = false;
    this.carryAmount = 0;
    this._recomputeInitialSpread();
    this._updateTargetMetrics();
    this._emitProgress(true);
    this._updateRestPose();
    this.needsDisplay = true;
    this.needsOverlay = true;
  };

  PaintCanvas.prototype.playSubmitDroplet = function (hex, callback) {
    if (this.destroyed) {
      if (typeof callback === 'function') callback();
      return;
    }
    this._commitPendingDollop();
    var norm = normalizeHex(hex) || this.targetMixedHex || '#9B463E';
    this.dropletAnim = {
      rgb: hexToRgb(norm),
      startTime: performance.now(),
      duration: 330,
      callback: typeof callback === 'function' ? callback : null
    };
    this.needsOverlay = true;
    this._startLoop();
  };

  /* ---------- 2D Vector Tool Overlay (Knife, Scraper, Submit Droplet) ---------- */

  PaintCanvas.prototype._drawPaletteKnife = function (c) {
    var k = this.knife;
    var scale = clamp(Math.min(this.viewW, this.viewH) / 440, 0.78, 1.24);
    var shadowDist = 4 + k.lift * 11;
    var shadowAlpha = 0.22 - k.lift * 0.08;

    function drawShape(isShadow) {
      // Stainless steel offset trowel blade
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(10, -10, 32, -13, 52, -10);
      c.bezierCurveTo(64, -8, 74, -4, 80, -1.8);
      c.lineTo(80, 1.8);
      c.bezierCurveTo(74, 4.5, 64, 8.5, 52, 10.5);
      c.bezierCurveTo(32, 13.5, 10, 10, 0, 0);
      c.closePath();

      if (isShadow) {
        c.fill();
      } else {
        var bladeGrad = c.createLinearGradient(0, -12, 74, 12);
        bladeGrad.addColorStop(0.0, '#F4F6F9');
        bladeGrad.addColorStop(0.28, '#D7DCE2');
        bladeGrad.addColorStop(0.55, '#EFF2F5');
        bladeGrad.addColorStop(0.82, '#B6BEC8');
        bladeGrad.addColorStop(1.0, '#CFD5DC');
        c.fillStyle = bladeGrad;
        c.fill();

        c.beginPath();
        c.moveTo(3, 0);
        c.quadraticCurveTo(36, -3.5, 76, 0);
        c.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        c.lineWidth = 1.2;
        c.stroke();

        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(10, -10, 32, -13, 52, -10);
        c.bezierCurveTo(64, -8, 74, -4, 80, -1.8);
        c.lineTo(80, 1.8);
        c.bezierCurveTo(74, 4.5, 64, 8.5, 52, 10.5);
        c.bezierCurveTo(32, 13.5, 10, 10, 0, 0);
        c.closePath();
        c.strokeStyle = 'rgba(72, 78, 86, 0.42)';
        c.lineWidth = 0.9;
        c.stroke();
      }

      // Cranked neck
      c.beginPath();
      c.moveTo(78, -2.5);
      c.lineTo(101, -3.4);
      c.lineTo(101, 3.4);
      c.lineTo(78, 2.5);
      c.closePath();
      if (isShadow) {
        c.fill();
      } else {
        var neckGrad = c.createLinearGradient(0, -4, 0, 4);
        neckGrad.addColorStop(0, '#AEB6BF');
        neckGrad.addColorStop(0.45, '#F0F3F6');
        neckGrad.addColorStop(1, '#7D858E');
        c.fillStyle = neckGrad;
        c.fill();
      }

      // Brass ferrule collar
      c.beginPath();
      c.roundRect ? c.roundRect(99, -6.2, 16.5, 12.4, 2.2) : c.rect(99, -6.2, 16.5, 12.4);
      if (isShadow) {
        c.fill();
      } else {
        var brassGrad = c.createLinearGradient(99, -6.5, 99, 6.5);
        brassGrad.addColorStop(0.0, '#A57B32');
        brassGrad.addColorStop(0.28, '#EED081');
        brassGrad.addColorStop(0.48, '#FFF0B8');
        brassGrad.addColorStop(0.76, '#BD903D');
        brassGrad.addColorStop(1.0, '#78561F');
        c.fillStyle = brassGrad;
        c.fill();
        c.strokeStyle = 'rgba(84, 58, 18, 0.55)';
        c.lineWidth = 0.8;
        c.stroke();
      }

      // Warm walnut handle
      c.beginPath();
      c.moveTo(115, -6.0);
      c.bezierCurveTo(132, -8.5, 166, -10.5, 194, -8.2);
      c.bezierCurveTo(207, -7.0, 212, -3.5, 212, 0);
      c.bezierCurveTo(212, 3.5, 207, 7.0, 194, 8.2);
      c.bezierCurveTo(166, 10.5, 132, 8.5, 115, 6.0);
      c.closePath();
      if (isShadow) {
        c.fill();
      } else {
        var woodGrad = c.createLinearGradient(115, -10, 115, 10);
        woodGrad.addColorStop(0.0, '#3D2518');
        woodGrad.addColorStop(0.28, '#7A4E32');
        woodGrad.addColorStop(0.46, '#966441');
        woodGrad.addColorStop(0.76, '#5A3621');
        woodGrad.addColorStop(1.0, '#2E1A10');
        c.fillStyle = woodGrad;
        c.fill();

        c.save();
        c.clip();
        c.strokeStyle = 'rgba(34, 18, 10, 0.28)';
        c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(116, -2.8); c.bezierCurveTo(148, -5.2, 178, -2.2, 210, -4.5);
        c.moveTo(116, 1.8); c.bezierCurveTo(150, 3.8, 182, 0.8, 210, 2.8);
        c.stroke();
        c.restore();

        c.strokeStyle = 'rgba(38, 20, 10, 0.55)';
        c.lineWidth = 0.85;
        c.stroke();

        c.beginPath();
        c.arc(200, 0, 2.6, 0, Math.PI * 2);
        c.fillStyle = '#C99C45';
        c.fill();
        c.beginPath();
        c.arc(200, 0, 1.2, 0, Math.PI * 2);
        c.fillStyle = '#382214';
        c.fill();
      }
    }

    // Soft cast shadow
    c.save();
    c.translate(k.x + shadowDist * 0.85, k.y + shadowDist * 1.12);
    c.rotate(k.angle);
    c.scale(scale, scale);
    c.fillStyle = 'rgba(42, 31, 22, ' + shadowAlpha.toFixed(3) + ')';
    drawShape(true);
    c.restore();

    // Knife body + glossy paint tip coat
    c.save();
    c.translate(k.x, k.y);
    c.rotate(k.angle);
    c.scale(scale, scale);
    drawShape(false);

    if (this.bladeTipHex && this.hasPaint) {
      c.save();
      c.beginPath();
      c.moveTo(0.8, 0);
      c.bezierCurveTo(6.5, -5.8, 17, -7.2, 24, -4.5);
      c.quadraticCurveTo(16, 1.8, 19, 5.2);
      c.bezierCurveTo(10, 6.2, 4.5, 4.2, 0.8, 0);
      c.closePath();
      c.fillStyle = this.bladeTipHex;
      c.globalAlpha = 0.90;
      c.fill();
      c.beginPath();
      c.ellipse(9, -2.0, 4.2, 1.4, -0.25, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255,255,255,0.46)';
      c.fill();
      c.restore();
    }
    c.restore();
  };

  PaintCanvas.prototype._drawPaintScraper = function (c, anim) {
    if (!anim || anim.scraperAlpha <= 0.01) return;
    var scale = clamp(Math.min(this.viewW, this.viewH) / 440, 0.80, 1.18);
    var isVert = anim.isVert;
    var bladeHalfLen = isVert
      ? clamp(((anim.maxV - anim.minV) * this.viewH) * 0.65, 72, this.viewH * 0.42)
      : clamp(((anim.maxU - anim.minU) * this.viewW) * 0.65, 76, this.viewW * 0.40);
    var waveThick = anim.waveRatio > 0.02 ? (6 + Math.sqrt(anim.waveRatio) * 18) : 0;
    var rgb = anim.scrapedRgb || { r: 120, g: 120, b: 115 };

    c.save();
    c.globalAlpha = clamp(anim.scraperAlpha, 0, 1);
    c.translate(anim.scraperX, anim.scraperY);
    if (isVert) {
      if (anim.dir < 0) c.scale(-1, 1);
    } else {
      c.rotate(Math.PI * 0.5);
    }

    // Cast shadow
    c.save();
    c.translate(6, 10);
    c.fillStyle = 'rgba(38, 28, 20, 0.18)';
    c.beginPath();
    c.moveTo(0, -bladeHalfLen);
    c.lineTo(-42 * scale, -bladeHalfLen * 0.52);
    c.lineTo(-42 * scale, bladeHalfLen * 0.52);
    c.lineTo(0, bladeHalfLen);
    c.closePath();
    c.fill();
    c.fillRect(-108 * scale, -14 * scale, 68 * scale, 28 * scale);
    c.restore();

    // Brushed steel blade
    var steelGrad = c.createLinearGradient(-44 * scale, 0, 2, 0);
    steelGrad.addColorStop(0.0, '#9FA8B2');
    steelGrad.addColorStop(0.35, '#E4E9EE');
    steelGrad.addColorStop(0.72, '#C8D0D8');
    steelGrad.addColorStop(1.0, '#F5F7FA');
    c.fillStyle = steelGrad;
    c.beginPath();
    c.moveTo(0, -bladeHalfLen);
    c.lineTo(-42 * scale, -bladeHalfLen * 0.52);
    c.lineTo(-42 * scale, bladeHalfLen * 0.52);
    c.lineTo(0, bladeHalfLen);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(66, 72, 80, 0.48)';
    c.lineWidth = 1.0;
    c.stroke();

    c.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-1, -bladeHalfLen + 2);
    c.lineTo(-1, bladeHalfLen - 2);
    c.stroke();

    // Brass bolster
    var brass = c.createLinearGradient(-48 * scale, -17 * scale, -48 * scale, 17 * scale);
    brass.addColorStop(0.0, '#9C722C');
    brass.addColorStop(0.35, '#F0D284');
    brass.addColorStop(0.55, '#FFF0BA');
    brass.addColorStop(1.0, '#74521C');
    c.fillStyle = brass;
    c.beginPath();
    c.roundRect ? c.roundRect(-51 * scale, -16 * scale, 11 * scale, 32 * scale, 2.5) : c.rect(-51 * scale, -16 * scale, 11 * scale, 32 * scale);
    c.fill();
    c.strokeStyle = 'rgba(72, 50, 14, 0.52)';
    c.lineWidth = 0.85;
    c.stroke();

    // Walnut handle
    var wood = c.createLinearGradient(-110 * scale, -15 * scale, -110 * scale, 15 * scale);
    wood.addColorStop(0.0, '#3B2316');
    wood.addColorStop(0.32, '#7D5033');
    wood.addColorStop(0.50, '#976643');
    wood.addColorStop(0.82, '#53311E');
    wood.addColorStop(1.0, '#2C180E');
    c.fillStyle = wood;
    c.beginPath();
    c.moveTo(-51 * scale, -12 * scale);
    c.bezierCurveTo(-72 * scale, -16 * scale, -96 * scale, -16 * scale, -108 * scale, -11 * scale);
    c.quadraticCurveTo(-114 * scale, 0, -108 * scale, 11 * scale);
    c.bezierCurveTo(-96 * scale, 16 * scale, -72 * scale, 16 * scale, -51 * scale, 12 * scale);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(34, 18, 10, 0.52)';
    c.lineWidth = 0.9;
    c.stroke();

    // Curling glossy 3D paint wave in front of steel edge
    if (waveThick > 1.5) {
      var waveSpan = bladeHalfLen * (0.48 + 0.34 * Math.sqrt(anim.waveRatio));
      var r = Math.round(clamp(rgb.r, 0, 255));
      var g = Math.round(clamp(rgb.g, 0, 255));
      var b = Math.round(clamp(rgb.b, 0, 255));
      var pGrad = c.createLinearGradient(0, 0, waveThick * 1.45, 0);
      pGrad.addColorStop(0.0, 'rgb(' + Math.max(0, r - 28) + ',' + Math.max(0, g - 28) + ',' + Math.max(0, b - 28) + ')');
      pGrad.addColorStop(0.45, 'rgb(' + r + ',' + g + ',' + b + ')');
      pGrad.addColorStop(0.82, 'rgb(' + Math.min(255, r + 26) + ',' + Math.min(255, g + 26) + ',' + Math.min(255, b + 24) + ')');
      pGrad.addColorStop(1.0, 'rgb(' + Math.max(0, r - 18) + ',' + Math.max(0, g - 18) + ',' + Math.max(0, b - 18) + ')');
      c.fillStyle = pGrad;
      c.beginPath();
      c.moveTo(0, -waveSpan);
      c.bezierCurveTo(waveThick * 1.2, -waveSpan * 0.65, waveThick * 1.65, -waveSpan * 0.15, waveThick * 1.38, 0);
      c.bezierCurveTo(waveThick * 1.65, waveSpan * 0.18, waveThick * 1.15, waveSpan * 0.68, 0, waveSpan);
      c.closePath();
      c.fill();

      c.fillStyle = 'rgba(255, 255, 255, 0.38)';
      c.beginPath();
      c.ellipse(waveThick * 0.62, -waveSpan * 0.12, waveThick * 0.24, waveSpan * 0.56, 0.04, 0, Math.PI * 2);
      c.fill();
    }

    c.restore();
  };

  PaintCanvas.prototype._drawSubmitDroplet = function (c, anim, now) {
    var t = clamp((now - anim.startTime) / anim.duration, 0, 1);
    var e = easeOutCubic(t);
    var cx = this.viewW * 0.5;
    var cy = this.viewH * 0.5;
    var liftY = cy - e * (this.viewH * 0.28 + 38);
    var r = lerp(24, 34, Math.sin(t * Math.PI * 0.72)) * (t > 0.78 ? lerp(1, 0.15, (t - 0.78) / 0.22) : 1);
    var alpha = t > 0.75 ? (1 - (t - 0.75) / 0.25) : 1;
    var rgb = anim.rgb;

    c.save();
    c.fillStyle = 'rgba(42, 30, 20, ' + (0.24 * (1 - e)).toFixed(3) + ')';
    c.beginPath();
    c.ellipse(cx, cy + 6, Math.max(4, 28 * (1 - e * 0.65)), Math.max(2, 11 * (1 - e * 0.65)), 0, 0, Math.PI * 2);
    c.fill();
    c.restore();

    if (r > 1 && alpha > 0.02) {
      c.save();
      c.globalAlpha = clamp(alpha, 0, 1);
      var grad = c.createRadialGradient(cx - r * 0.30, liftY - r * 0.32, r * 0.12, cx, liftY, r);
      grad.addColorStop(0.0, 'rgb(' + Math.min(255, Math.round(rgb.r + 58)) + ',' + Math.min(255, Math.round(rgb.g + 56)) + ',' + Math.min(255, Math.round(rgb.b + 54)) + ')');
      grad.addColorStop(0.55, 'rgb(' + Math.round(rgb.r) + ',' + Math.round(rgb.g) + ',' + Math.round(rgb.b) + ')');
      grad.addColorStop(1.0, 'rgb(' + Math.max(0, Math.round(rgb.r * 0.72)) + ',' + Math.max(0, Math.round(rgb.g * 0.72)) + ',' + Math.max(0, Math.round(rgb.b * 0.72)) + ')');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(cx, liftY, r, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = 'rgba(255, 255, 255, 0.58)';
      c.beginPath();
      c.ellipse(cx - r * 0.30, liftY - r * 0.30, r * 0.28, r * 0.16, -0.58, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    if (t >= 1) {
      var cb = anim.callback;
      this.dropletAnim = null;
      if (cb) cb();
    }
  };

  /* ---------- Render Loop ---------- */

  PaintCanvas.prototype._renderDisplayPass = function () {
    if (!this.gpuReady || !this.paintFBO[this.curIdx]) return;
    var gl = this.gl;
    var prog = this.progs.display;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.paintFBO[this.curIdx].tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uPaint'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.metaFBO[this.curIdx].tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uMeta'), 1);
    gl.uniform2f(gl.getUniformLocation(prog, 'uTexel'), 1 / this.simW, 1 / this.simH);
    gl.uniform1f(gl.getUniformLocation(prog, 'uAspect'), this.viewW / Math.max(1, this.viewH));
    this._drawQuad(prog);
    this.needsDisplay = false;
  };

  PaintCanvas.prototype._renderOverlay = function (now) {
    var c = this.overlayCtx;
    if (!c) return;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.viewW, this.viewH);

    if (this.dropletAnim) {
      this._drawSubmitDroplet(c, this.dropletAnim, now);
    }
    if (this.tossAnim && this.tossAnim.scraperAlpha > 0.01) {
      this._drawPaintScraper(c, this.tossAnim);
    }
    this._drawPaletteKnife(c);
    this.needsOverlay = false;
  };

  PaintCanvas.prototype._startLoop = function () {
    if (this.destroyed || this.rafId !== null) return;
    this.rafId = requestAnimationFrame(this._loop);
  };

  PaintCanvas.prototype._renderLoop = function (now) {
    this.rafId = null;
    if (this.destroyed) return;

    var keepGoing = false;

    if (this.dollopAnim) {
      var dp = clamp((now - this.dollopAnim.startTime) / this.dollopAnim.duration, 0, 1);
      this._runDollopShader(this.dollopAnim, dp);
      if (dp >= 1) this.dollopAnim = null;
      else keepGoing = true;
      this.needsDisplay = true;
      this.needsOverlay = true;
    }

    if (this.tossAnim) {
      var doneToss = this._updateTossAnim(this.tossAnim, now);
      this.needsOverlay = true;
      if (!doneToss) keepGoing = true;
    } else {
      var dx = this.knife.targetX - this.knife.x;
      var dy = this.knife.targetY - this.knife.y;
      var da = this.knife.targetAngle - this.knife.angle;
      var dl = this.knife.targetLift - this.knife.lift;
      var kEase = this.isDragging ? 0.50 : 0.18;

      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25 || Math.abs(da) > 0.004 || Math.abs(dl) > 0.008) {
        this.knife.x += dx * kEase;
        this.knife.y += dy * kEase;
        this.knife.angle += da * (this.isDragging ? 0.28 : 0.14);
        this.knife.lift += dl * 0.22;
        this.needsOverlay = true;
        keepGoing = true;
      } else {
        this.knife.x = this.knife.targetX;
        this.knife.y = this.knife.targetY;
        this.knife.angle = this.knife.targetAngle;
        this.knife.lift = this.knife.targetLift;
      }
    }

    if (this.needsDisplay) {
      this._renderDisplayPass();
    }
    if (this.needsOverlay || this.dropletAnim) {
      this._renderOverlay(now);
      if (this.dropletAnim) keepGoing = true;
    }

    if (keepGoing || this.isDragging) {
      this._startLoop();
    }
  };

  PaintCanvas.prototype.destroy = function () {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointercancel', this._onPointerUp);
    this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
    window.removeEventListener('resize', this._onResize);

    if (this.overlayCanvas && this.overlayCanvas.parentElement) {
      this.overlayCanvas.parentElement.removeChild(this.overlayCanvas);
    }

    if (this.gl) {
      var gl = this.gl;
      this._clearUndoStack();
      deleteFBO(gl, this.paintFBO[0]);
      deleteFBO(gl, this.paintFBO[1]);
      deleteFBO(gl, this.metaFBO[0]);
      deleteFBO(gl, this.metaFBO[1]);
      deleteFBO(gl, this.dollopBasePaint);
      deleteFBO(gl, this.dollopBaseMeta);
      deleteFBO(gl, this.analysisPaintFBO);
      deleteFBO(gl, this.analysisMetaFBO);
      if (this.quadBuf) gl.deleteBuffer(this.quadBuf);
      Object.keys(this.progs).forEach(function (k) {
        if (this.progs[k]) gl.deleteProgram(this.progs[k]);
      }, this);
    }
  };

  window.RenkAtolyesi.PaintCanvas = PaintCanvas;
})();
