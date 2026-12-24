window.RenkAtolyesi = window.RenkAtolyesi || {};

(function () {
  'use strict';

  var BANDS = 10;

  // ---------------------------------------------------------------------------
  // 1. Hex / RGB / Linear / HSB / XYZ / CIE Lab Conversions
  // ---------------------------------------------------------------------------

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function normalizeHex(hex) {
    if (typeof hex !== 'string') return '#000000';
    var s = hex.trim().replace(/^#/, '');
    if (s.length === 3) {
      s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    }
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return '#000000';
    return '#' + s.toUpperCase();
  }

  function hexToRgb(hex) {
    var h = normalizeHex(hex);
    return {
      r: parseInt(h.slice(1, 3), 16),
      g: parseInt(h.slice(3, 5), 16),
      b: parseInt(h.slice(5, 7), 16)
    };
  }

  function rgbToHex(r, g, b) {
    var ri = clamp(Math.round(r), 0, 255);
    var gi = clamp(Math.round(g), 0, 255);
    var bi = clamp(Math.round(b), 0, 255);
    var toH = function (n) {
      var s = n.toString(16).toUpperCase();
      return s.length === 1 ? '0' + s : s;
    };
    return '#' + toH(ri) + toH(gi) + toH(bi);
  }

  function srgbToLinear(c) {
    var v = clamp(c, 0, 1);
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }

  function linearToSrgb(c) {
    var v = clamp(c, 0, 1);
    return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  }

  function rgbToHsb(r, g, b) {
    var rn = clamp(r, 0, 255) / 255;
    var gn = clamp(g, 0, 255) / 255;
    var bn = clamp(b, 0, 255) / 255;
    var max = Math.max(rn, gn, bn);
    var min = Math.min(rn, gn, bn);
    var d = max - min;
    var h = 0;
    if (d !== 0) {
      if (max === rn) {
        h = ((gn - bn) / d) % 6;
      } else if (max === gn) {
        h = (bn - rn) / d + 2;
      } else {
        h = (rn - gn) / d + 4;
      }
      h *= 60;
      if (h < 0) h += 360;
    }
    var s = max === 0 ? 0 : (d / max) * 100;
    var br = max * 100;
    return {
      h: Math.round(h * 10) / 10,
      s: Math.round(s * 10) / 10,
      b: Math.round(br * 10) / 10
    };
  }

  function hsbToRgb(h, s, b) {
    var hue = ((h % 360) + 360) % 360;
    var sat = clamp(s, 0, 100) / 100;
    var val = clamp(b, 0, 100) / 100;
    var c = val * sat;
    var x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
    var m = val - c;
    var r1 = 0, g1 = 0, b1 = 0;
    if (hue < 60)      { r1 = c; g1 = x; b1 = 0; }
    else if (hue < 120){ r1 = x; g1 = c; b1 = 0; }
    else if (hue < 180){ r1 = 0; g1 = c; b1 = x; }
    else if (hue < 240){ r1 = 0; g1 = x; b1 = c; }
    else if (hue < 300){ r1 = x; g1 = 0; b1 = c; }
    else               { r1 = c; g1 = 0; b1 = x; }
    return {
      r: Math.round((r1 + m) * 255),
      g: Math.round((g1 + m) * 255),
      b: Math.round((b1 + m) * 255)
    };
  }

  function hsbToHex(h, s, b) {
    var rgb = hsbToRgb(h, s, b);
    return rgbToHex(rgb.r, rgb.g, rgb.b);
  }

  function hexToLab(hex) {
    var rgb = hexToRgb(hex);
    var r = srgbToLinear(rgb.r / 255);
    var g = srgbToLinear(rgb.g / 255);
    var b = srgbToLinear(rgb.b / 255);

    // D65 sRGB -> XYZ
    var x = r * 0.4124564 + g * 0.3575761 + b * 0.1804375;
    var y = r * 0.2126729 + g * 0.7151522 + b * 0.0721750;
    var z = r * 0.0193339 + g * 0.1191920 + b * 0.9503041;

    // Reference white D65
    var xr = x / 0.95047;
    var yr = y / 1.00000;
    var zr = z / 1.08883;

    var f = function (t) {
      return t > 0.008856451679035631 ? Math.cbrt(t) : (t * 7.787037037037037) + 16 / 116;
    };

    var fx = f(xr);
    var fy = f(yr);
    var fz = f(zr);

    return {
      L: 116 * fy - 16,
      a: 500 * (fx - fy),
      b: 200 * (fy - fz)
    };
  }

  // ---------------------------------------------------------------------------
  // 2. CIEDE2000 Perceptual Distance & Match Score
  // ---------------------------------------------------------------------------

  function deltaE2000Lab(lab1, lab2) {
    var L1 = lab1.L, a1 = lab1.a, b1 = lab1.b;
    var L2 = lab2.L, a2 = lab2.a, b2 = lab2.b;
    var deg2rad = Math.PI / 180;
    var rad2deg = 180 / Math.PI;

    var C1 = Math.sqrt(a1 * a1 + b1 * b1);
    var C2 = Math.sqrt(a2 * a2 + b2 * b2);
    var Cbar = 0.5 * (C1 + C2);
    var Cbar7 = Math.pow(Cbar, 7);
    var G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + 6103515625))); // 25^7

    var a1p = (1 + G) * a1;
    var a2p = (1 + G) * a2;
    var C1p = Math.sqrt(a1p * a1p + b1 * b1);
    var C2p = Math.sqrt(a2p * a2p + b2 * b2);

    var h1p = (b1 === 0 && a1p === 0) ? 0 : Math.atan2(b1, a1p) * rad2deg;
    if (h1p < 0) h1p += 360;
    var h2p = (b2 === 0 && a2p === 0) ? 0 : Math.atan2(b2, a2p) * rad2deg;
    if (h2p < 0) h2p += 360;

    var dLp = L2 - L1;
    var dCp = C2p - C1p;

    var dhp = 0;
    if (C1p * C2p !== 0) {
      var diff = h2p - h1p;
      if (Math.abs(diff) <= 180) dhp = diff;
      else if (diff > 180) dhp = diff - 360;
      else dhp = diff + 360;
    }
    var dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(0.5 * dhp * deg2rad);

    var Lbarp = 0.5 * (L1 + L2);
    var Cbarp = 0.5 * (C1p + C2p);

    var hbarp = 0;
    if (C1p * C2p === 0) {
      hbarp = h1p + h2p;
    } else if (Math.abs(h1p - h2p) <= 180) {
      hbarp = 0.5 * (h1p + h2p);
    } else if (h1p + h2p < 360) {
      hbarp = 0.5 * (h1p + h2p + 360);
    } else {
      hbarp = 0.5 * (h1p + h2p - 360);
    }

    var T = 1
      - 0.17 * Math.cos((hbarp - 30) * deg2rad)
      + 0.24 * Math.cos(2 * hbarp * deg2rad)
      + 0.32 * Math.cos((3 * hbarp + 6) * deg2rad)
      - 0.20 * Math.cos((4 * hbarp - 63) * deg2rad);

    var dTheta = 30 * Math.exp(-Math.pow((hbarp - 275) / 25, 2));
    var Cbarp7 = Math.pow(Cbarp, 7);
    var RC = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + 6103515625));
    var L50sq = Math.pow(Lbarp - 50, 2);
    var SL = 1 + (0.015 * L50sq) / Math.sqrt(20 + L50sq);
    var SC = 1 + 0.045 * Cbarp;
    var SH = 1 + 0.015 * Cbarp * T;
    var RT = -Math.sin(2 * dTheta * deg2rad) * RC;

    var termL = dLp / SL;
    var termC = dCp / SC;
    var termH = dHp / SH;

    return Math.sqrt(termL * termL + termC * termC + termH * termH + RT * termC * termH);
  }

  function deltaE2000(hex1, hex2) {
    return deltaE2000Lab(hexToLab(hex1), hexToLab(hex2));
  }

  function computeMatchScore(targetHex, mixedHex) {
    if (!targetHex || !mixedHex) return 0;
    var t = normalizeHex(targetHex);
    var m = normalizeHex(mixedHex);
    if (t === m) return 100;
    var de = deltaE2000(t, m);
    return Math.max(0, Math.min(99, Math.round(100 * Math.exp(-de / 58))));
  }

  // ---------------------------------------------------------------------------
  // 3. Smits 10-Band Spectral Upsampling + Kubelka-Munk Subtractive Mixing
  // ---------------------------------------------------------------------------
  // Wavelength centers (nm): 415, 445, 475, 505, 535, 565, 595, 625, 655, 685
  // Tuned Smits 10-band reflectance basis curves for vibrant physical pigment mixing
  // (vivid yellow+cobalt->green, clean red+white->rose, warm red+yellow->orange).

  var BASIS_WHITE   = [1.000, 1.000, 1.000, 1.000, 1.000, 1.000, 1.000, 1.000, 1.000, 1.000];
  var BASIS_CYAN    = [0.940, 0.990, 1.000, 0.990, 0.840, 0.280, 0.030, 0.012, 0.010, 0.010];
  var BASIS_MAGENTA = [0.960, 0.880, 0.420, 0.045, 0.012, 0.018, 0.340, 0.940, 1.000, 1.000];
  var BASIS_YELLOW  = [0.008, 0.010, 0.035, 0.560, 0.960, 1.000, 1.000, 1.000, 1.000, 0.990];
  var BASIS_RED     = [0.032, 0.025, 0.016, 0.014, 0.016, 0.075, 0.500, 0.975, 1.000, 1.000];
  var BASIS_GREEN   = [0.012, 0.035, 0.240, 0.780, 1.000, 0.800, 0.160, 0.018, 0.010, 0.008];
  var BASIS_BLUE    = [0.960, 1.000, 0.950, 0.500, 0.140, 0.018, 0.014, 0.018, 0.022, 0.022];

  // Spectral-to-linear-sRGB integration matrix (3x10), normalized per row
  var SPEC_TO_R_RAW = [0.04, 0.01, 0.00, 0.00, 0.00, 0.07, 0.34, 0.47, 0.27, 0.08];
  var SPEC_TO_G_RAW = [0.00, 0.00, 0.05, 0.26, 0.45, 0.33, 0.09, 0.00, 0.00, 0.00];
  var SPEC_TO_B_RAW = [0.24, 0.46, 0.30, 0.06, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00];

  function normalizeRow(row) {
    var sum = 0;
    for (var i = 0; i < row.length; i++) sum += row[i];
    var out = new Array(row.length);
    for (var j = 0; j < row.length; j++) out[j] = row[j] / sum;
    return out;
  }

  var SPEC_TO_R = normalizeRow(SPEC_TO_R_RAW);
  var SPEC_TO_G = normalizeRow(SPEC_TO_G_RAW);
  var SPEC_TO_B = normalizeRow(SPEC_TO_B_RAW);

  // Chromatic bands allow deep absorption for vivid secondary mixes (green/orange/violet),
  // while dark neutral blacks use a soft reflectance floor (~0.065) so they tint gracefully.
  var R_FLOOR_CHROMATIC = 0.012;
  var R_FLOOR_BLACK = 0.068;
  var R_CEIL = 0.992;

  function linearRgbToSpectrum(r, g, b) {
    var s = new Array(BANDS);
    var i;
    if (r <= g && r <= b) {
      for (i = 0; i < BANDS; i++) s[i] = r * BASIS_WHITE[i];
      if (g <= b) {
        for (i = 0; i < BANDS; i++) {
          s[i] += (g - r) * BASIS_CYAN[i] + (b - g) * BASIS_BLUE[i];
        }
      } else {
        for (i = 0; i < BANDS; i++) {
          s[i] += (b - r) * BASIS_CYAN[i] + (g - b) * BASIS_GREEN[i];
        }
      }
    } else if (g <= r && g <= b) {
      for (i = 0; i < BANDS; i++) s[i] = g * BASIS_WHITE[i];
      if (r <= b) {
        for (i = 0; i < BANDS; i++) {
          s[i] += (r - g) * BASIS_MAGENTA[i] + (b - r) * BASIS_BLUE[i];
        }
      } else {
        for (i = 0; i < BANDS; i++) {
          s[i] += (b - g) * BASIS_MAGENTA[i] + (r - b) * BASIS_RED[i];
        }
      }
    } else {
      for (i = 0; i < BANDS; i++) s[i] = b * BASIS_WHITE[i];
      if (r <= g) {
        for (i = 0; i < BANDS; i++) {
          s[i] += (r - b) * BASIS_YELLOW[i] + (g - r) * BASIS_GREEN[i];
        }
      } else {
        for (i = 0; i < BANDS; i++) {
          s[i] += (g - b) * BASIS_YELLOW[i] + (r - g) * BASIS_RED[i];
        }
      }
    }
    var maxCh = Math.max(r, g, b);
    var minCh = Math.min(r, g, b);
    var chroma = maxCh - minCh;
    var isDarkNeutral = (maxCh < 0.08 && chroma < 0.03);
    var floor = isDarkNeutral ? R_FLOOR_BLACK : R_FLOOR_CHROMATIC;
    for (i = 0; i < BANDS; i++) {
      s[i] = clamp(s[i], floor, R_CEIL);
    }
    return s;
  }

  function spectrumToLinearRgb(s) {
    var r = 0, g = 0, b = 0;
    for (var i = 0; i < BANDS; i++) {
      r += s[i] * SPEC_TO_R[i];
      g += s[i] * SPEC_TO_G[i];
      b += s[i] * SPEC_TO_B[i];
    }
    return [clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1)];
  }

  // Mild tinting strength adjustment so black/white/yellow behave like real gouache/acrylic
  function getTintingStrength(hex) {
    var rgb = hexToRgb(hex);
    var hsb = rgbToHsb(rgb.r, rgb.g, rgb.b);
    // Low-chroma dark paints (black/charcoal) have slightly tempered tinting power
    if (hsb.s < 18 && hsb.b < 32) return 0.62;
    // Whites have gentle opaque coverage
    if (hsb.s < 12 && hsb.b > 88) return 0.85;
    // Pure bright yellows need a slight boost against deep blues/reds
    if (hsb.h >= 40 && hsb.h <= 70 && hsb.s > 60 && hsb.b > 75) return 1.15;
    // Teals/cyans slight balance
    if (hsb.h >= 150 && hsb.h <= 195 && hsb.s > 50) return 1.05;
    return 1.0;
  }

  var ksCache = Object.create(null);

  function getPigmentKS(hex) {
    var h = normalizeHex(hex);
    if (ksCache[h]) return ksCache[h];
    var rgb = hexToRgb(h);
    var lr = srgbToLinear(rgb.r / 255);
    var lg = srgbToLinear(rgb.g / 255);
    var lb = srgbToLinear(rgb.b / 255);
    var spec = linearRgbToSpectrum(lr, lg, lb);
    var ks = new Array(BANDS);
    for (var i = 0; i < BANDS; i++) {
      var R = spec[i];
      ks[i] = ((1 - R) * (1 - R)) / (2 * R);
    }
    ksCache[h] = ks;
    return ks;
  }

  function mixPigments(paints, amounts) {
    if (!paints || !amounts || paints.length === 0) return null;

    var totalRaw = 0;
    var activeCount = 0;
    var lastActiveIdx = -1;
    var len = Math.min(paints.length, amounts.length);

    for (var i = 0; i < len; i++) {
      var amt = amounts[i] || 0;
      if (amt > 0 && paints[i] && paints[i].hex) {
        totalRaw += amt;
        activeCount++;
        lastActiveIdx = i;
      }
    }

    if (totalRaw <= 0 || activeCount === 0) return null;
    if (activeCount === 1) return normalizeHex(paints[lastActiveIdx].hex);

    var ksMix = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    var totalWeight = 0;

    for (var j = 0; j < len; j++) {
      var a = amounts[j] || 0;
      if (a <= 0 || !paints[j] || !paints[j].hex) continue;
      var w = a * getTintingStrength(paints[j].hex);
      var ks = getPigmentKS(paints[j].hex);
      totalWeight += w;
      for (var k = 0; k < BANDS; k++) {
        ksMix[k] += w * ks[k];
      }
    }

    var specOut = new Array(BANDS);
    for (var m = 0; m < BANDS; m++) {
      var km = ksMix[m] / totalWeight;
      var R = 1 + km - Math.sqrt(km * km + 2 * km);
      specOut[m] = clamp(R, 0, 1);
    }

    var lin = spectrumToLinearRgb(specOut);
    // Gentle linear lift so bright pastel mixes (like Spring Green) stay luminous
    var sr = linearToSrgb(lin[0]) * 255;
    var sg = linearToSrgb(lin[1]) * 255;
    var sb = linearToSrgb(lin[2]) * 255;
    return rgbToHex(sr, sg, sb);
  }

  // Fast subtractive / K-M-approximated 2-color blend for 60fps canvas brush mixing
  function mixTwoColorsFast(rgb1, rgb2, t) {
    var r1 = Array.isArray(rgb1) ? rgb1[0] : rgb1.r;
    var g1 = Array.isArray(rgb1) ? rgb1[1] : rgb1.g;
    var b1 = Array.isArray(rgb1) ? rgb1[2] : rgb1.b;
    var r2 = Array.isArray(rgb2) ? rgb2[0] : rgb2.r;
    var g2 = Array.isArray(rgb2) ? rgb2[1] : rgb2.g;
    var b2 = Array.isArray(rgb2) ? rgb2[2] : rgb2.b;
    var f = clamp(t, 0, 1);
    if (f <= 0) return { r: Math.round(r1), g: Math.round(g1), b: Math.round(b1) };
    if (f >= 1) return { r: Math.round(r2), g: Math.round(g2), b: Math.round(b2) };

    // Convert to linear, project into subtle overlapping subtractive channels
    // so Yellow + Blue yields vibrant Green in O(1) math.
    var lr1 = srgbToLinear(r1 / 255), lg1 = srgbToLinear(g1 / 255), lb1 = srgbToLinear(b1 / 255);
    var lr2 = srgbToLinear(r2 / 255), lg2 = srgbToLinear(g2 / 255), lb2 = srgbToLinear(b2 / 255);

    var fl = 0.045;
    // Slight spectral coupling into the green band for natural yellow+blue -> green
    var c1r = clamp(lr1, fl, 0.99);
    var c1g = clamp(lg1 * 0.86 + lb1 * 0.14, fl, 0.99);
    var c1b = clamp(lb1, fl, 0.99);

    var c2r = clamp(lr2, fl, 0.99);
    var c2g = clamp(lg2 * 0.86 + lb2 * 0.14, fl, 0.99);
    var c2b = clamp(lb2, fl, 0.99);

    var ksMix = function (a, b) {
      var ka = ((1 - a) * (1 - a)) / (2 * a);
      var kb = ((1 - b) * (1 - b)) / (2 * b);
      var km = ka * (1 - f) + kb * f;
      return 1 + km - Math.sqrt(km * km + 2 * km);
    };

    var outR = ksMix(c1r, c2r);
    var outG = ksMix(c1g, c2g);
    var outB = ksMix(c1b, c2b);
    // Reverse slight blue->green coupling so pure endpoints stay faithful
    var gUnmix = clamp((outG - outB * 0.14) / 0.86, 0, 1);

    // Blend a touch of true linear interpolation near extreme endpoints for exactness
    var eMix = Math.min(f, 1 - f) * 2; // 0 at ends, 1 at 50/50
    var finR = outR * eMix + (lr1 * (1 - f) + lr2 * f) * (1 - eMix);
    var finG = gUnmix * eMix + (lg1 * (1 - f) + lg2 * f) * (1 - eMix);
    var finB = outB * eMix + (lb1 * (1 - f) + lb2 * f) * (1 - eMix);

    return {
      r: clamp(Math.round(linearToSrgb(finR) * 255), 0, 255),
      g: clamp(Math.round(linearToSrgb(finG) * 255), 0, 255),
      b: clamp(Math.round(linearToSrgb(finB) * 255), 0, 255)
    };
  }

  // ---------------------------------------------------------------------------
  // 4. Naming & Seasonal Classification
  // ---------------------------------------------------------------------------

  var colorNameLabs = null;

  function ensureColorNameLabs() {
    if (colorNameLabs) return colorNameLabs;
    var data = window.RenkAtolyesi.DATA;
    var list = (data && data.COLOR_NAMES) ? data.COLOR_NAMES : [];
    colorNameLabs = list.map(function (c) {
      return { hex: normalizeHex(c.hex), tr: c.tr, en: c.en, lab: hexToLab(c.hex) };
    });
    return colorNameLabs;
  }

  function findClosestColorName(hex) {
    var targetLab = hexToLab(hex);
    var list = ensureColorNameLabs();
    if (list.length === 0) {
      return { hex: normalizeHex(hex), tr: 'Özel Renk', en: 'Custom Color', distance: 0 };
    }
    var best = list[0];
    var bestDist = Infinity;
    for (var i = 0; i < list.length; i++) {
      var dl = targetLab.L - list[i].lab.L;
      var da = targetLab.a - list[i].lab.a;
      var db = targetLab.b - list[i].lab.b;
      var d = Math.sqrt(dl * dl + da * da + db * db);
      if (d < bestDist) {
        bestDist = d;
        best = list[i];
      }
    }
    return {
      hex: best.hex,
      tr: best.tr,
      en: best.en,
      distance: Math.round(bestDist * 100) / 100
    };
  }

  function classifySubSeason(hex) {
    var data = window.RenkAtolyesi.DATA;
    var subs = (data && data.SUB_SEASONS) ? data.SUB_SEASONS : [];
    var find = function (id) {
      for (var i = 0; i < subs.length; i++) {
        if (subs[i].id === id) return subs[i];
      }
      return subs[0] || { id: id, season: id.split('-')[1] || 'spring', tr: id, en: id };
    };

    var lab = hexToLab(hex);
    var rgb = hexToRgb(hex);
    var hsb = rgbToHsb(rgb.r, rgb.g, rgb.b);
    var chroma = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
    // Warmth: positive b (yellow) and positive a (red) feel warm; negative b (blue) feels cool
    var warmth = lab.b * 0.78 + lab.a * 0.22;
    var isWarm = warmth >= 6;
    var isLight = lab.L >= 68;
    var isDeep = lab.L <= 42;
    var isBright = chroma >= 48 || (hsb.s >= 65 && hsb.b >= 58);

    if (isWarm) {
      if (isDeep) return find('deep-autumn');
      if (isLight) {
        return isBright ? find('bright-spring') : find('light-spring');
      }
      if (isBright) {
        return lab.L >= 58 ? find('bright-spring') : find('warm-spring');
      }
      return chroma < 32 ? find('soft-autumn') : find('warm-autumn');
    } else {
      if (isDeep) return find('deep-winter');
      if (isLight) {
        return chroma < 28 ? find('soft-summer') : find('light-summer');
      }
      if (isBright) return find('bright-winter');
      return lab.L < 55 ? find('cool-winter') : (chroma < 26 ? find('soft-summer') : find('cool-summer'));
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Seeded PRNG, Date Utilities & Palette Generators
  // ---------------------------------------------------------------------------

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashDateKey(dateKey) {
    var s = String(dateKey || '');
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function formatDateKey(dateObj) {
    var y = dateObj.getFullYear();
    var m = String(dateObj.getMonth() + 1).padStart(2, '0');
    var d = String(dateObj.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function getTodayDateKey() {
    return formatDateKey(new Date());
  }

  function getYesterdayDateKey(dateKey) {
    var base = dateKey || getTodayDateKey();
    var parts = base.split('-');
    var dt = new Date(
      parseInt(parts[0], 10),
      parseInt(parts[1], 10) - 1,
      parseInt(parts[2], 10)
    );
    dt.setDate(dt.getDate() - 1);
    return formatDateKey(dt);
  }

  var SHUFFLE_NAMES = [
    { tr: 'Pigment 1', en: 'Pigment 1' },
    { tr: 'Pigment 2', en: 'Pigment 2' },
    { tr: 'Pigment 3', en: 'Pigment 3' },
    { tr: 'Pigment 4', en: 'Pigment 4' },
    { tr: 'Pigment 5', en: 'Pigment 5' },
    { tr: 'Pigment 6', en: 'Pigment 6' },
    { tr: 'Pigment 7', en: 'Pigment 7' }
  ];

  function generateShufflePalette(rng) {
    var rand = typeof rng === 'function' ? rng : Math.random;
    var baseOffset = rand() * 360;
    var paints = [];
    for (var i = 0; i < 7; i++) {
      var hue = (baseOffset + i * (360 / 7) + (rand() - 0.5) * 26 + 360) % 360;
      var sat = 62 + rand() * 33;
      var bri = 52 + rand() * 44;
      // Keep yellows luminous
      if (hue >= 42 && hue <= 72) {
        bri = Math.max(bri, 84);
        sat = Math.max(sat, 72);
      }
      var hex = hsbToHex(hue, sat, bri);
      var nm = findClosestColorName(hex);
      paints.push({
        id: 'sh-' + (i + 1),
        nameTr: nm ? nm.tr : SHUFFLE_NAMES[i].tr,
        nameEn: nm ? nm.en : SHUFFLE_NAMES[i].en,
        hex: hex
      });
    }
    paints.push({ id: 'white', nameTr: 'Beyaz', nameEn: 'White', hex: '#F6F3EE' });
    paints.push({ id: 'black', nameTr: 'Siyah', nameEn: 'Black', hex: '#2A2A30' });
    return paints;
  }

  // ---------------------------------------------------------------------------
  // 6. Round, Daily & Custom Solver Generators
  // ---------------------------------------------------------------------------

  function applyRecipeSteps(paints, steps) {
    var amounts = new Array(paints.length).fill(0);
    for (var i = 0; i < steps.length; i++) {
      var st = steps[i];
      if (st.type === 'add') {
        amounts[st.paintIndex] += (st.amount || 1);
      } else if (st.type === 'tossHalf') {
        for (var j = 0; j < amounts.length; j++) amounts[j] *= 0.5;
      }
    }
    return amounts;
  }

  function pickUniqueIndices(rng, maxExclusive, count) {
    var pool = [];
    for (var i = 0; i < maxExclusive; i++) pool.push(i);
    var out = [];
    while (out.length < count && pool.length > 0) {
      var idx = Math.floor(rng() * pool.length);
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }

  function buildRandomRecipe(rng, paints, minDistinct, maxDistinct, minDrops, maxDrops, tossHalfCount) {
    var targetHex = null;
    var bestSteps = null;
    var bestAmounts = null;

    for (var attempt = 0; attempt < 24; attempt++) {
      var distinctCount = minDistinct + Math.floor(rng() * (maxDistinct - minDistinct + 1));
      distinctCount = Math.min(distinctCount, paints.length);

      // Prefer picking at least 1 chromatic pigment (indices 0..6)
      var chromaticCount = Math.min(distinctCount, Math.max(1, distinctCount - (rng() < 0.65 ? 1 : 0)));
      var picked = pickUniqueIndices(rng, Math.min(7, paints.length), chromaticCount);
      if (picked.length < distinctCount) {
        var extra = pickUniqueIndices(rng, 2, distinctCount - picked.length);
        for (var e = 0; e < extra.length; e++) {
          var wbIdx = 7 + extra[e];
          if (wbIdx < paints.length && picked.indexOf(wbIdx) === -1) picked.push(wbIdx);
        }
      }

      var steps = [];
      // Initial phase drops
      var phase1Drops = Math.max(2, Math.min(maxDrops, minDrops + Math.floor(rng() * (maxDrops - minDrops + 1))));
      for (var d = 0; d < picked.length; d++) {
        steps.push({ type: 'add', paintIndex: picked[d], amount: 1 });
      }
      var remaining = phase1Drops - picked.length;
      for (var r = 0; r < remaining; r++) {
        var pIdx = picked[Math.floor(rng() * picked.length)];
        steps.push({ type: 'add', paintIndex: pIdx, amount: 1 });
      }

      // Insert Toss Half stages for richer fractional ratios
      for (var th = 0; th < tossHalfCount; th++) {
        steps.push({ type: 'tossHalf' });
        var refinePicks = 1 + (rng() < 0.45 ? 1 : 0);
        for (var rp = 0; rp < refinePicks; rp++) {
          var rpIdx = picked[Math.floor(rng() * picked.length)];
          steps.push({ type: 'add', paintIndex: rpIdx, amount: 1 });
        }
      }

      var amounts = applyRecipeSteps(paints, steps);
      var mixed = mixPigments(paints, amounts);
      if (!mixed) continue;

      // Avoid overly muddy near-black or near-white targets
      var rgb = hexToRgb(mixed);
      var hsb = rgbToHsb(rgb.r, rgb.g, rgb.b);
      bestSteps = steps;
      bestAmounts = amounts;
      targetHex = mixed;
      if (hsb.b >= 24 && hsb.b <= 94 && hsb.s >= 14) {
        break;
      }
    }

    return {
      targetHex: targetHex,
      recipeSteps: bestSteps,
      solutionAmounts: bestAmounts
    };
  }

  function solveCustomColor(targetHex) {
    var target = normalizeHex(targetHex);
    var rgb = hexToRgb(target);
    var hsb = rgbToHsb(rgb.r, rgb.g, rgb.b);

    // Synthesize a 9-paint palette surrounding targetHex (without handing over the exact target
    // as a 1-tap paint) so the player actually mixes pigments with greedy + Toss Half search.
    var paints = [];
    var specs = [
      { dh: -14, ds:  20, db:  14 },
      { dh:  14, ds:  18, db:  10 },
      { dh: -32, ds:  26, db:   8 },
      { dh:  32, ds:  24, db:   4 },
      { dh:   0, ds:  28, db:  22 },
      { dh: 120, ds:  20, db:   8 },
      { dh: 215, ds:  22, db:   4 }
    ];
    for (var i = 0; i < specs.length; i++) {
      var sp = specs[i];
      var h = (hsb.h + sp.dh + 360) % 360;
      var s = clamp(Math.max(hsb.s, 42) + sp.ds * 0.6, 38, 96);
      var b = clamp(hsb.b + sp.db, 38, 96);
      var pHex = hsbToHex(h, s, b);
      var nm = findClosestColorName(pHex);
      paints.push({
        id: 'cu-' + (i + 1),
        nameTr: nm ? nm.tr : ('Boya ' + (i + 1)),
        nameEn: nm ? nm.en : ('Paint ' + (i + 1)),
        hex: pHex
      });
    }
    paints.push({ id: 'white', nameTr: 'Beyaz', nameEn: 'White', hex: '#F6F3EE' });
    paints.push({ id: 'black', nameTr: 'Siyah', nameEn: 'Black', hex: '#2A2A30' });

    var bestAmounts = new Array(9).fill(0);
    var bestScore = -1;
    var bestSteps = [];

    // Two-pass search: (1) seed with every strong 2-paint pair, then greedy + Toss Half refine
    var candidates = [];
    for (var a = 0; a < 9; a++) {
      var sA = computeMatchScore(target, paints[a].hex);
      candidates.push({ cur: [0,0,0,0,0,0,0,0,0], steps: [{ type: 'add', paintIndex: a, amount: 1 }], score: sA });
      candidates[candidates.length - 1].cur[a] = 1;
    }
    // Keep top 4 single-paint seeds, then run greedy + Toss Half up to 9 steps (~1-4ms)
    candidates.sort(function (x, y) { return y.score - x.score; });
    var seeds = candidates.slice(0, 4);

    for (var si = 0; si < seeds.length; si++) {
      var cur = seeds[si].cur.slice();
      var steps = seeds[si].steps.slice();
      var curScore = seeds[si].score;
      if (curScore > bestScore) {
        bestScore = curScore;
        bestAmounts = cur.slice();
        bestSteps = steps.slice();
      }
      for (var step = 0; step < 9; step++) {
        var improved = false;
        var nextBestIdx = -1;
        var nextBestScore = curScore;
        var nextBestToss = false;

        for (var p = 0; p < 9; p++) {
          cur[p] += 1;
          var mx = mixPigments(paints, cur);
          var sc = mx ? computeMatchScore(target, mx) : 0;
          if (sc > nextBestScore) {
            nextBestScore = sc;
            nextBestIdx = p;
            nextBestToss = false;
            improved = true;
          }
          cur[p] -= 1;
        }

        if (step >= 0) {
          var halved = cur.map(function (v) { return v * 0.5; });
          for (var p2 = 0; p2 < 9; p2++) {
            halved[p2] += 1;
            var mx2 = mixPigments(paints, halved);
            var sc2 = mx2 ? computeMatchScore(target, mx2) : 0;
            if (sc2 > nextBestScore) {
              nextBestScore = sc2;
              nextBestIdx = p2;
              nextBestToss = true;
              improved = true;
            }
            halved[p2] -= 1;
          }
        }

        if (!improved) break;
        if (nextBestToss) {
          for (var j = 0; j < 9; j++) cur[j] *= 0.5;
          steps.push({ type: 'tossHalf' });
        }
        cur[nextBestIdx] += 1;
        steps.push({ type: 'add', paintIndex: nextBestIdx, amount: 1 });
        curScore = nextBestScore;
        if (curScore > bestScore) {
          bestScore = curScore;
          bestAmounts = cur.slice();
          bestSteps = steps.slice();
        }
        if (bestScore === 100) break;
      }
      if (bestScore === 100) break;
    }

    return {
      paints: paints,
      maxAchievable: bestScore,
      canReach100: bestScore === 100,
      bestAmounts: bestAmounts,
      recipeSteps: bestSteps
    };
  }

  function generateTargetRound(options) {
    var opts = options || {};
    var data = window.RenkAtolyesi.DATA || {};
    var standard = data.STANDARD_PAINTS || [];
    var seasons = data.SEASON_PALETTES || {};
    var mode = opts.mode || (opts.customHex ? 'custom' : (opts.dateKey ? 'daily' : 'normal'));
    var dateKey = opts.dateKey || getTodayDateKey();
    var dailyIndex = typeof opts.dailyIndex === 'number' ? opts.dailyIndex : 0;

    // Seeded RNG for daily; fresh RNG for free play unless seed provided
    var seed = mode === 'daily'
      ? (hashDateKey(dateKey + '#' + dailyIndex) ^ 0x9E3779B9) >>> 0
      : (typeof opts.seed === 'number' ? (opts.seed >>> 0) : ((Date.now() ^ Math.floor(Math.random() * 0xFFFFFFFF)) >>> 0));
    var rng = mulberry32(seed);

    if (mode === 'custom' && opts.customHex) {
      var target = normalizeHex(opts.customHex);
      var solved = solveCustomColor(target);
      return {
        id: 'custom-' + target.slice(1),
        targetHex: target,
        paints: solved.paints,
        recipeSteps: solved.recipeSteps,
        solutionAmounts: solved.bestAmounts,
        maxAchievable: solved.maxAchievable,
        canReach100: solved.canReach100,
        mode: 'custom',
        difficulty: 'custom'
      };
    }

    var paints;
    var minD = 2, maxD = 4, minDrops = 3, maxDrops = 7, tossCount = 0;
    var difficulty = 'normal';

    if (mode === 'daily') {
      if (dailyIndex === 0) {
        paints = standard.slice();
        minD = 2; maxD = 3; minDrops = 3; maxDrops = 5; tossCount = 0;
        difficulty = 'easy';
      } else if (dailyIndex === 1) {
        paints = generateShufflePalette(rng);
        minD = 2; maxD = 4; minDrops = 3; maxDrops = 5; tossCount = 1;
        difficulty = 'medium';
      } else {
        paints = generateShufflePalette(rng);
        minD = 3; maxD = 4; minDrops = 4; maxDrops = 6; tossCount = 2;
        difficulty = 'hard';
      }
    } else if (opts.shuffle || mode === 'shuffle') {
      paints = generateShufflePalette(rng);
      tossCount = rng() < 0.35 ? 1 : 0;
      difficulty = tossCount > 0 ? 'medium' : 'normal';
    } else if (opts.season && seasons[opts.season]) {
      paints = seasons[opts.season].slice();
      tossCount = rng() < 0.3 ? 1 : 0;
      difficulty = 'normal';
    } else {
      paints = standard.slice();
      tossCount = rng() < 0.25 ? 1 : 0;
      difficulty = 'normal';
    }

    var built = buildRandomRecipe(rng, paints, minD, maxD, minDrops, maxDrops, tossCount);
    var roundId = mode === 'daily'
      ? ('daily-' + dateKey + '-' + dailyIndex)
      : (mode + '-' + (opts.season || (opts.shuffle ? 'shuffle' : 'std')) + '-' + seed.toString(16));

    return {
      id: roundId,
      targetHex: built.targetHex,
      paints: paints,
      recipeSteps: built.recipeSteps,
      solutionAmounts: built.solutionAmounts,
      maxAchievable: 100,
      canReach100: true,
      mode: mode,
      difficulty: difficulty
    };
  }

  function getDailyChallenges(dateKey) {
    var dk = dateKey || getTodayDateKey();
    return [
      generateTargetRound({ mode: 'daily', dateKey: dk, dailyIndex: 0 }),
      generateTargetRound({ mode: 'daily', dateKey: dk, dailyIndex: 1 }),
      generateTargetRound({ mode: 'daily', dateKey: dk, dailyIndex: 2 })
    ];
  }

  // ---------------------------------------------------------------------------
  // 7. Calibration Self-Tests
  // ---------------------------------------------------------------------------

  function isHueInRange(h, minDeg, maxDeg) {
    var hue = ((h % 360) + 360) % 360;
    if (minDeg <= maxDeg) return hue >= minDeg && hue <= maxDeg;
    return hue >= minDeg || hue <= maxDeg;
  }

  function runSelfTests() {
    var results = [];
    var add = function (name, ok, detail) {
      results.push({ name: name, ok: !!ok, detail: detail });
    };

    var pYellow  = { hex: '#FFDA00' };
    var pRed     = { hex: '#DC2A1E' };
    var pCobalt  = { hex: '#1D4EC6' };
    var pTeal    = { hex: '#16BFA3' };
    var pWhite   = { hex: '#F6F3EE' };
    var pBlack   = { hex: '#2A2A30' };

    // 1. Identity
    var idHex = mixPigments([pYellow], [1]);
    add('identity', idHex === '#FFDA00', 'Yellow x1 -> ' + idHex);

    // 2. Yellow + Cobalt -> Green
    var ycHex = mixPigments([pYellow, pCobalt], [1, 1]);
    var ycRgb = hexToRgb(ycHex);
    var ycHsb = rgbToHsb(ycRgb.r, ycRgb.g, ycRgb.b);
    var ycOk = isHueInRange(ycHsb.h, 80, 160) && ycHsb.s >= 35 && ycHsb.b >= 35;
    add('yellow+cobalt=green', ycOk, ycHex + ' HSB(' + ycHsb.h + ', ' + ycHsb.s + '%, ' + ycHsb.b + '%)');

    // 3. Teal x0.5 + White x1.5 + Yellow x0.5 -> Spring Green
    var sgHex = mixPigments([pTeal, pWhite, pYellow], [0.5, 1.5, 0.5]);
    var sgRgb = hexToRgb(sgHex);
    var sgHsb = rgbToHsb(sgRgb.r, sgRgb.g, sgRgb.b);
    var sgOk = isHueInRange(sgHsb.h, 75, 155) && sgHsb.b >= 65;
    add('spring_green', sgOk, sgHex + ' HSB(' + sgHsb.h + ', ' + sgHsb.s + '%, ' + sgHsb.b + '%)');

    // 4. Red x2 + White x1 + Black x1 -> Rosewood
    var rwHex = mixPigments([pRed, pWhite, pBlack], [2, 1, 1]);
    var rwRgb = hexToRgb(rwHex);
    var rwHsb = rgbToHsb(rwRgb.r, rwRgb.g, rwRgb.b);
    var rwOk = isHueInRange(rwHsb.h, 345, 30) && rwHsb.b >= 40 && rwHsb.b <= 70 && rwHsb.s >= 30 && rwHsb.s <= 75;
    add('rosewood', rwOk, rwHex + ' HSB(' + rwHsb.h + ', ' + rwHsb.s + '%, ' + rwHsb.b + '%)');

    // 5. Red + Yellow -> Orange
    var ryHex = mixPigments([pRed, pYellow], [1, 1]);
    var ryRgb = hexToRgb(ryHex);
    var ryHsb = rgbToHsb(ryRgb.r, ryRgb.g, ryRgb.b);
    var ryOk = isHueInRange(ryHsb.h, 15, 48);
    add('red+yellow=orange', ryOk, ryHex + ' HSB(' + ryHsb.h + ', ' + ryHsb.s + '%, ' + ryHsb.b + '%)');

    // 6. Exact 100 rule
    var sExact = computeMatchScore('#9B463E', '#9B463E');
    var sOff = computeMatchScore('#9B463E', '#9B463D');
    add('exact_100_rule', sExact === 100 && sOff <= 99, 'exact=' + sExact + ', off1=' + sOff);

    // 7. Daily determinism
    var d1 = getDailyChallenges('2026-12-24');
    var d2 = getDailyChallenges('2026-12-24');
    var dailyOk = d1.length === 3 &&
      d1[0].targetHex === d2[0].targetHex &&
      d1[1].targetHex === d2[1].targetHex &&
      d1[2].targetHex === d2[2].targetHex;
    add('daily_determinism', dailyOk, d1.map(function (r) { return r.targetHex; }).join(', '));

    // 8. Custom solver
    var cs = solveCustomColor('#9B463E');
    var csOk = cs && cs.paints.length === 9 && cs.maxAchievable >= 90;
    add('custom_solver', csOk, 'maxAchievable=' + (cs ? cs.maxAchievable : -1) + ', canReach100=' + (cs ? cs.canReach100 : false));

    var allOk = results.every(function (r) { return r.ok; });
    return { passed: allOk, results: results };
  }

  window.RenkAtolyesi.ENGINE = {
    // Conversions
    hexToRgb: hexToRgb,
    rgbToHex: rgbToHex,
    rgbToHsb: rgbToHsb,
    hexToLab: hexToLab,
    // Distance & Score
    deltaE2000: deltaE2000,
    computeMatchScore: computeMatchScore,
    // Mixing
    mixPigments: mixPigments,
    mixTwoColorsFast: mixTwoColorsFast,
    // Naming & Classification
    findClosestColorName: findClosestColorName,
    classifySubSeason: classifySubSeason,
    // RNG & Dates
    mulberry32: mulberry32,
    hashDateKey: hashDateKey,
    getTodayDateKey: getTodayDateKey,
    getYesterdayDateKey: getYesterdayDateKey,
    // Generators
    generateShufflePalette: generateShufflePalette,
    generateTargetRound: generateTargetRound,
    getDailyChallenges: getDailyChallenges,
    solveCustomColor: solveCustomColor,
    // Self-tests
    runSelfTests: runSelfTests
  };
})();
