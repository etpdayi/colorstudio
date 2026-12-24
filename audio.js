/* Renk Atölyesi — Procedural Web Audio Synthesizer (zero-build, file:// safe) */
window.RenkAtolyesi = window.RenkAtolyesi || {};

(function () {
  'use strict';

  var AudioCtx = window.AudioContext || window.webkitAudioContext || null;
  var ctx = null;
  var masterGain = null;
  var compressor = null;
  var noiseBuffer = null;
  var enabled = true;
  var unlocked = false;

  // Throttle & debounce timestamps (ms)
  var lastSmearAt = 0;
  var lastReadyAt = 0;
  var lastDropAt = 0;
  var lastTossAt = 0;

  function ensureContext() {
    if (!AudioCtx) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = 0.85;

        if (typeof ctx.createDynamicsCompressor === 'function') {
          compressor = ctx.createDynamicsCompressor();
          compressor.threshold.value = -16;
          compressor.knee.value = 18;
          compressor.ratio.value = 4;
          compressor.attack.value = 0.005;
          compressor.release.value = 0.14;
          masterGain.connect(compressor);
          compressor.connect(ctx.destination);
        } else {
          masterGain.connect(ctx.destination);
        }

        // Pre-build a 1.2s soft pink-ish noise buffer for tactile brush/scrape textures
        var sampleRate = ctx.sampleRate || 44100;
        var length = Math.floor(sampleRate * 1.2);
        noiseBuffer = ctx.createBuffer(1, length, sampleRate);
        var data = noiseBuffer.getChannelData(0);
        var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (var i = 0; i < length; i++) {
          var white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          var pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.065;
          b6 = white * 0.115926;
          data[i] = Math.max(-1, Math.min(1, pink));
        }
      } catch (_err) {
        ctx = null;
        return null;
      }
    }
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try {
        var p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      } catch (_err2) {}
    }
    return ctx;
  }

  function unlock() {
    if (unlocked) {
      if (ctx && ctx.state === 'suspended') {
        try {
          var res = ctx.resume();
          if (res && typeof res.catch === 'function') res.catch(function () {});
        } catch (_e) {}
      }
      return;
    }
    var c = ensureContext();
    if (!c) return;
    try {
      // Tiny silent buffer kick for strict browsers
      var buf = c.createBuffer(1, 1, c.sampleRate || 44100);
      var src = c.createBufferSource();
      src.buffer = buf;
      src.connect(c.destination);
      src.start(0);
      unlocked = true;
    } catch (_e2) {}
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    var onGesture = function () {
      unlock();
      if (unlocked && ctx && ctx.state === 'running') {
        window.removeEventListener('pointerdown', onGesture, true);
        window.removeEventListener('mousedown', onGesture, true);
        window.removeEventListener('touchstart', onGesture, true);
        window.removeEventListener('keydown', onGesture, true);
      }
    };
    window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    window.addEventListener('mousedown', onGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true, passive: true });
  }

  function canPlay() {
    if (!enabled) return null;
    var c = ensureContext();
    if (!c || !masterGain) return null;
    return c;
  }

  function playTone(c, opts) {
    var now = opts.time !== undefined ? opts.time : c.currentTime;
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freqStart, now);
    if (opts.freqEnd !== undefined && opts.freqEnd !== opts.freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + (opts.freqDur || opts.duration));
    }
    var peak = opts.gain || 0.1;
    var attack = opts.attack || 0.008;
    var dur = opts.duration || 0.2;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    if (opts.filterFreq) {
      var flt = c.createBiquadFilter();
      flt.type = opts.filterType || 'lowpass';
      flt.frequency.setValueAtTime(opts.filterFreq, now);
      if (opts.q) flt.Q.value = opts.q;
      osc.connect(flt);
      flt.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function playNoiseBurst(c, opts) {
    if (!noiseBuffer) return;
    var now = opts.time !== undefined ? opts.time : c.currentTime;
    var dur = opts.duration || 0.12;
    var src = c.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    var flt = c.createBiquadFilter();
    flt.type = opts.filterType || 'bandpass';
    flt.frequency.setValueAtTime(opts.freqStart || 900, now);
    if (opts.freqEnd !== undefined && opts.freqEnd !== opts.freqStart) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(60, opts.freqEnd), now + dur);
    }
    flt.Q.value = opts.q !== undefined ? opts.q : 1.4;

    var gain = c.createGain();
    var peak = opts.gain || 0.08;
    var attack = Math.min(dur * 0.45, opts.attack || 0.015);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(flt);
    flt.connect(gain);
    gain.connect(masterGain);

    var maxOffset = Math.max(0.05, noiseBuffer.duration - dur - 0.05);
    var offset = Math.random() * maxOffset;
    src.start(now, offset, dur + 0.04);
  }

  function setEnabled(bool) {
    enabled = Boolean(bool);
    if (enabled) unlock();
  }

  function isEnabled() {
    return enabled;
  }

  // Soft creamy paint plop/squish
  function playDrop(pitchFactor) {
    var c = canPlay();
    if (!c) return;
    var nowMs = performance.now ? performance.now() : Date.now();
    if (nowMs - lastDropAt < 28) return;
    lastDropAt = nowMs;

    var pf = (typeof pitchFactor === 'number' && isFinite(pitchFactor) && pitchFactor > 0)
      ? Math.max(0.65, Math.min(1.65, pitchFactor))
      : 1.0;
    var jitter = 0.96 + Math.random() * 0.08;
    var now = c.currentTime;

    // Creamy low plop body (gentle downward pitch then tiny rounded settle)
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = 'sine';
    var f0 = 195 * pf * jitter;
    osc.frequency.setValueAtTime(f0 * 0.85, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.38, now + 0.032);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.48, now + 0.135);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.20, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.155);

    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.18);

    // Subtle soft secondary bubble lip
    playTone(c, {
      time: now + 0.025,
      type: 'triangle',
      freqStart: 270 * pf * jitter,
      freqEnd: 410 * pf * jitter,
      duration: 0.065,
      attack: 0.006,
      gain: 0.045,
      filterFreq: 1200
    });

    // Very soft damp squish transient
    playNoiseBurst(c, {
      time: now,
      filterType: 'lowpass',
      freqStart: 1350 * pf,
      freqEnd: 420 * pf,
      q: 1.1,
      duration: 0.075,
      attack: 0.008,
      gain: 0.075
    });
  }

  // Tactile filtered noise brushstroke / palette-knife scrape
  function playSmear(velocity) {
    var c = canPlay();
    if (!c || !noiseBuffer) return;

    var v = (typeof velocity === 'number' && isFinite(velocity)) ? Math.max(0, velocity) : 0.4;
    if (v < 0.04) return;

    var nowMs = performance.now ? performance.now() : Date.now();
    var minGap = v > 0.8 ? 58 : 78;
    if (nowMs - lastSmearAt < minGap) return;
    lastSmearAt = nowMs;

    var norm = Math.min(1, v / 1.35);
    var now = c.currentTime;
    var dur = 0.085 + (1 - norm) * 0.045;

    // Thick creamy oil friction (warm low-mid body)
    playNoiseBurst(c, {
      time: now,
      filterType: 'bandpass',
      freqStart: 480 + norm * 420 + (Math.random() - 0.5) * 90,
      freqEnd: 390 + norm * 520,
      q: 1.15,
      duration: dur,
      attack: 0.018,
      gain: 0.028 + norm * 0.048
    });

    // Delicate glazed porcelain blade whisper (only on brisk strokes)
    if (norm > 0.25) {
      playNoiseBurst(c, {
        time: now + 0.004,
        filterType: 'bandpass',
        freqStart: 1650 + norm * 750,
        freqEnd: 1300 + norm * 500,
        q: 2.2,
        duration: dur * 0.85,
        attack: 0.014,
        gain: 0.009 + norm * 0.016
      });
    }
  }

  // Crisp soft reverse tap
  function playUndo() {
    var c = canPlay();
    if (!c) return;
    var now = c.currentTime;

    playTone(c, {
      time: now,
      type: 'triangle',
      freqStart: 360,
      freqEnd: 540,
      duration: 0.085,
      attack: 0.006,
      gain: 0.075,
      filterFreq: 1800
    });
    playTone(c, {
      time: now + 0.032,
      type: 'sine',
      freqStart: 460,
      freqEnd: 290,
      duration: 0.09,
      attack: 0.005,
      gain: 0.06
    });
    playNoiseBurst(c, {
      time: now,
      filterType: 'highpass',
      freqStart: 1800,
      freqEnd: 900,
      q: 0.8,
      duration: 0.045,
      attack: 0.018,
      gain: 0.028
    });
  }

  // Soft ceramic wipe / sweep
  function playClear() {
    var c = canPlay();
    if (!c) return;
    var now = c.currentTime;

    playNoiseBurst(c, {
      time: now,
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 1550,
      q: 0.95,
      duration: 0.25,
      attack: 0.045,
      gain: 0.085
    });
    playNoiseBurst(c, {
      time: now + 0.06,
      filterType: 'lowpass',
      freqStart: 1100,
      freqEnd: 360,
      q: 0.7,
      duration: 0.24,
      attack: 0.03,
      gain: 0.055
    });
    // Subtle porcelain ceramic settle tap
    playTone(c, {
      time: now + 0.14,
      type: 'sine',
      freqStart: 620,
      freqEnd: 580,
      duration: 0.11,
      attack: 0.008,
      gain: 0.03
    });
  }

  // 2-beat physical tool-cut Toss Half: crisp wet knife slice + metallic porcelain scraper sweep
  function playTossHalf() {
    var c = canPlay();
    if (!c) return;
    var nowMs = performance.now ? performance.now() : Date.now();
    if (nowMs - lastTossAt < 180) return;
    lastTossAt = nowMs;

    var now = c.currentTime;

    // Beat 1 (t = 0.06s): crisp wet palette-knife slice through paint
    playNoiseBurst(c, {
      time: now + 0.06,
      filterType: 'bandpass',
      freqStart: 680,
      freqEnd: 2150,
      q: 1.75,
      duration: 0.14,
      attack: 0.015,
      gain: 0.105
    });
    playTone(c, {
      time: now + 0.06,
      type: 'sine',
      freqStart: 1320,
      freqEnd: 980,
      duration: 0.12,
      attack: 0.006,
      gain: 0.025
    });

    // Beat 2 (t = 0.28s): smooth metallic porcelain scraper sweep (~360ms)
    playNoiseBurst(c, {
      time: now + 0.28,
      filterType: 'bandpass',
      freqStart: 880,
      freqEnd: 1850,
      q: 1.25,
      duration: 0.36,
      attack: 0.035,
      gain: 0.092
    });
    playNoiseBurst(c, {
      time: now + 0.30,
      filterType: 'highpass',
      freqStart: 2400,
      freqEnd: 1500,
      q: 0.9,
      duration: 0.32,
      attack: 0.03,
      gain: 0.026
    });
    playTone(c, {
      time: now + 0.29,
      type: 'triangle',
      freqStart: 420,
      freqEnd: 310,
      duration: 0.30,
      attack: 0.025,
      gain: 0.018,
      filterFreq: 900
    });
  }

  // Warm gentle brass/ceramic chime when blend reaches 100% homogeneous
  function playReady() {
    var c = canPlay();
    if (!c) return;
    var nowMs = performance.now ? performance.now() : Date.now();
    if (nowMs - lastReadyAt < 450) return;
    lastReadyAt = nowMs;

    var now = c.currentTime;
    // Warm F5 + C6 soft studio chime with gentle brass overtone
    playTone(c, {
      time: now,
      type: 'sine',
      freqStart: 698.46, // F5
      duration: 0.65,
      attack: 0.01,
      gain: 0.085
    });
    playTone(c, {
      time: now,
      type: 'triangle',
      freqStart: 1396.91, // F6 subtle ceramic bell shimmer
      duration: 0.36,
      attack: 0.008,
      gain: 0.018
    });
    playTone(c, {
      time: now + 0.085,
      type: 'sine',
      freqStart: 1046.50, // C6
      duration: 0.78,
      attack: 0.012,
      gain: 0.075
    });
    playTone(c, {
      time: now + 0.085,
      type: 'sine',
      freqStart: 2093.0, // C7 faint glass glint
      duration: 0.42,
      attack: 0.01,
      gain: 0.012
    });
  }

  // Celebratory chord progression tuned to match score
  function playResult(score) {
    var c = canPlay();
    if (!c) return;
    var s = (typeof score === 'number' && isFinite(score)) ? score : 0;
    var now = c.currentTime;

    function chimeNote(freq, offset, dur, gain, withOvertone) {
      playTone(c, {
        time: now + offset,
        type: 'sine',
        freqStart: freq,
        duration: dur,
        attack: 0.014,
        gain: gain
      });
      playTone(c, {
        time: now + offset,
        type: 'triangle',
        freqStart: freq,
        duration: dur * 0.65,
        attack: 0.012,
        gain: gain * 0.25,
        filterFreq: freq * 3
      });
      if (withOvertone) {
        playTone(c, {
          time: now + offset,
          type: 'sine',
          freqStart: freq * 2,
          duration: dur * 0.52,
          attack: 0.01,
          gain: gain * 0.16
        });
      }
    }

    if (s >= 100) {
      // Perfect 100%: luminous harmonic shimmer progression
      chimeNote(523.25, 0.00, 0.90, 0.075, true);  // C5
      chimeNote(659.25, 0.07, 0.95, 0.072, true);  // E5
      chimeNote(783.99, 0.14, 1.00, 0.072, true);  // G5
      chimeNote(987.77, 0.21, 1.10, 0.068, true);  // B5
      chimeNote(1046.50, 0.30, 1.30, 0.078, true); // C6
      chimeNote(1318.51, 0.39, 1.35, 0.062, true); // E6
      chimeNote(1567.98, 0.48, 1.45, 0.052, true); // G6
      // Soft ethereal shimmer tail
      playTone(c, {
        time: now + 0.52,
        type: 'sine',
        freqStart: 2093.0,
        duration: 1.25,
        attack: 0.08,
        gain: 0.022
      });
      playTone(c, {
        time: now + 0.55,
        type: 'sine',
        freqStart: 2099.5, // gentle chorus beat
        duration: 1.20,
        attack: 0.10,
        gain: 0.016
      });
    } else if (s >= 90) {
      // Rich warm celebratory two-chord studio cadence
      chimeNote(349.23, 0.00, 0.55, 0.065, false); // F4
      chimeNote(440.00, 0.06, 0.58, 0.062, false); // A4
      chimeNote(523.25, 0.12, 0.62, 0.065, true);  // C5
      chimeNote(659.25, 0.18, 0.68, 0.060, true);  // E5
      // Warm resolve to Cmaj9
      chimeNote(523.25, 0.34, 1.05, 0.075, true);  // C5
      chimeNote(659.25, 0.40, 1.10, 0.068, true);  // E5
      chimeNote(783.99, 0.46, 1.15, 0.068, true);  // G5
      chimeNote(1174.66, 0.54, 1.18, 0.050, true); // D6
    } else if (s >= 60) {
      // Pleasant warm ascending major triad
      chimeNote(440.00, 0.00, 0.55, 0.068, false); // A4
      chimeNote(554.37, 0.09, 0.62, 0.065, false); // C#5
      chimeNote(659.25, 0.18, 0.78, 0.072, true);  // E5
      chimeNote(880.00, 0.28, 0.90, 0.052, false); // A5
    } else {
      // Soft encouraging two-note studio cadence
      chimeNote(392.00, 0.00, 0.45, 0.060, false); // G4
      chimeNote(493.88, 0.12, 0.60, 0.058, false); // B4
    }
  }

  window.RenkAtolyesi.AUDIO = {
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    playDrop: playDrop,
    playSmear: playSmear,
    playUndo: playUndo,
    playClear: playClear,
    playTossHalf: playTossHalf,
    playReady: playReady,
    playResult: playResult
  };
})();
