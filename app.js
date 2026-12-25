window.RenkAtolyesi = window.RenkAtolyesi || {};

(function (ns) {
  'use strict';

  var DATA = ns.DATA || {};
  var ENGINE = ns.ENGINE || {};
  var STORAGE = ns.STORAGE || {};
  var AUDIO = ns.AUDIO || {};

  var MAX_DROPS = 10;

  // Built-in bilingual dictionary (merged with DATA.I18N if present)
  var BUILTIN_I18N = {
    tr: {
      brandTitle: 'ColorStudio',
      modeMatch: 'Eşleştir',
      modeFree: 'Serbest Karışım',
      daily: 'Günlük',
      swatchBook: 'Kartela',
      settings: 'Ayarlar',
      targetColor: 'HEDEF RENK',
      yourColor: 'CANLI KARIŞIMIN',
      ownColor: 'Kendi Rengin',
      best: 'En İyi',
      avg: 'Ort',
      seasonStandard: 'Standart Palet',
      seasonSpring: 'İlkbahar',
      seasonSummer: 'Yaz',
      seasonAutumn: 'Sonbahar',
      seasonWinter: 'Kış',
      tagStandard: 'Standart',
      tagShuffle: 'Karışık Palet',
      tagCustom: 'Özel Renk',
      tagDaily: 'Günlük',
      tagFree: 'Serbest',
      pickColor: 'Renk Seç',
      shuffle: 'Karıştır',
      dropMeter: 'DAMLA ÖLÇER',
      homogeneity: 'KARIŞIM HOMOJENLİĞİ',
      statusStart: 'Karıştırmaya başla',
      statusMixing: 'Karıştırılıyor...',
      statusPartial: 'Kısmi Karışım ·',
      statusReady: 'Hazır!',
      activeRecipe: 'AKTİF REÇETE',
      recipeEmpty: 'Henüz boya eklenmedi',
      slabHintEmpty: 'Boya ekle ve spatula ile karıştır',
      slabHintStir: 'Spatula ile sürükleyerek homojenleştir',
      slabHintAddMore: 'En az 2 farklı boya ekle',
      undo: 'Geri Al',
      clear: 'Temizle',
      tossHalf: 'Yarısını At',
      done: 'Tamamla!',
      saveToBook: 'Kartelaya Kaydet',
      savedToast: 'Kartelaya kaydedildi',
      copiedToast: 'Kopyalandı:',
      maxDropsToast: 'Maksimum 10 damla ekleyebilirsin',
      tossHalfUsedToast: 'Yarısı atıldı — ince ayar için yeni boya ekleyebilirsin',
      tossHalfStep: 'Yarısını At',
      gamutFull: 'Bu 9 boya ile %100 ulaşılabilir',
      gamutPartial: 'Çok canlı — bu paletle en fazla ~%{max}',
      resultTitle: 'EŞLEŞME SONUCU',
      resultTarget: 'HEDEF',
      resultMixed: 'SENİN KARIŞIMIN',
      resultTargetLabel: 'Hedef',
      resultMixedLabel: 'Karışımın',
      resultRecipe: 'KULLANILAN REÇETE',
      newBest: 'Yeni Rekor!',
      retry: 'Tekrar Dene',
      nextColor: 'Sonraki Renk',
      dailyTitle: 'Günlük Meydan Okumalar',
      countdownPrefix: 'Yeni renklere kalan:',
      yesterdayTitle: 'Dünün Çözümleri',
      dailyEasy: 'Kolay',
      dailyMedium: 'Orta',
      dailyHard: 'Zor',
      dailyEasyDesc: 'Standart palet · Doğrudan karışım',
      dailyMediumDesc: 'Karışık palet · 1× Yarısını At',
      dailyHardDesc: 'Karışık palet · 2× Yarısını At',
      unplayed: 'Oynanmadı',
      pickTitle: 'Renk Seç',
      pickSub: 'İstediğin herhangi bir HEX rengini karıştırmayı dene.',
      pickHexLabel: 'HEX Kodu',
      cancel: 'İptal',
      matchThisColor: 'Bu Rengi Eşleştir',
      invalidHex: 'Geçerli bir #RRGGBB kodu girin',
      drawerTitle: 'Kartela',
      drawerSub: 'Kaydedilmiş renkler ve reçeteler',
      searchPlaceholder: 'İsim veya #HEX ara...',
      viewDollop: 'Damla',
      viewFlat: 'Düz',
      sortNewest: 'En Yeni',
      sortHex: 'HEX',
      sortHue: 'Ton',
      filterAll: 'Tümü',
      filterFavorites: 'Favoriler',
      newPalette: '+ Palet',
      paletteNamePlaceholder: 'Palet adı...',
      add: 'Ekle',
      selectMode: 'Seç',
      cancelSelect: 'Bitti',
      selectedCount: '{n} seçili',
      assign: 'Ata',
      del: 'Sil',
      noSwatches: 'Henüz kaydedilmiş renk yok. İlk karışımını tamamlayarak başla!',
      matchShortcut: 'Eşleştir',
      prefsTab: 'Tercihler',
      guideTab: 'Nasıl Oynanır',
      langLabel: 'Dil',
      themeLabel: 'Tema',
      themeLight: 'Aydınlık',
      themeDark: 'Gece',
      themeAuto: 'Sistem',
      soundLabel: 'Ses',
      soundOn: 'Açık',
      soundOff: 'Kapalı',
      handLabel: 'Spatula Eli',
      handRight: 'Sağ El',
      handLeft: 'Sol El',
      resetAll: 'Tüm Kayıtları Sil',
      resetConfirm: 'Tüm kaydedilmiş renkler, en iyi skorlar ve günlük ilerleme silinsin mi?',
      resetDone: 'Tüm kayıtlar sıfırlandı',
      guide1Title: 'Pigment Ekle',
      guide1Desc: '9 gözlü porselen paletten boyalara dokunarak (veya 1–9 tuşlarıyla) tablaya en fazla 10 damla ekle.',
      guide2Title: 'Spatula ile Karıştır',
      guide2Desc: 'Tablada sürükleyerek boyaları homojen hale getir. Sarı ve kobalt gerçek pigment fiziğiyle yeşile dönüşür.',
      guide3Title: 'İnce Ayar: Yarısını At',
      guide3Desc: 'Karışım homojen olduğunda "Yarısını At" ile miktarları yarıya bölüp 10 damla limitini aşmadan hassas oranlar yakala.',
      guide4Title: 'Kısayollar',
      guide4Desc: '1–9: Boya ekle · Z: Geri Al · Enter: Tamamla / Sonraki · Esc: Pencereyi kapat.',
      noPaletteOpt: 'Palet seç...',
      paletteCreated: 'Palet oluşturuldu',
      assignedToast: 'Palete atandı',
      deletedToast: 'Silindi'
    },
    en: {
      brandTitle: 'ColorStudio',
      modeMatch: 'Match',
      modeFree: 'Free Mix',
      daily: 'Daily',
      swatchBook: 'Swatches',
      settings: 'Settings',
      targetColor: 'TARGET COLOR',
      yourColor: 'LIVE MIX',
      ownColor: 'Your Color',
      best: 'Best',
      avg: 'Avg',
      seasonStandard: 'Standard Palette',
      seasonSpring: 'Spring',
      seasonSummer: 'Summer',
      seasonAutumn: 'Autumn',
      seasonWinter: 'Winter',
      tagStandard: 'Standard',
      tagShuffle: 'Shuffled',
      tagCustom: 'Custom',
      tagDaily: 'Daily',
      tagFree: 'Free Mix',
      pickColor: 'Pick Color',
      shuffle: 'Shuffle',
      dropMeter: 'DROP METER',
      homogeneity: 'BLEND READINESS',
      statusStart: 'Start mixing',
      statusMixing: 'Mixing...',
      statusPartial: 'Partial Mix ·',
      statusReady: 'Ready!',
      activeRecipe: 'ACTIVE RECIPE',
      recipeEmpty: 'No paint added yet',
      slabHintEmpty: 'Add paint and blend with the knife',
      slabHintStir: 'Drag across paint until uniform',
      slabHintAddMore: 'Add at least 2 distinct pigments',
      undo: 'Undo',
      clear: 'Clear',
      tossHalf: 'Toss half',
      done: 'Done!',
      saveToBook: 'Save Swatch',
      savedToast: 'Saved to swatches',
      copiedToast: 'Copied:',
      maxDropsToast: 'Maximum of 10 drops allowed',
      tossHalfUsedToast: 'Halved — add new paint to keep refining',
      tossHalfStep: 'Toss half',
      gamutFull: '100% reachable with these 9 paints',
      gamutPartial: 'Very vivid — max ~{max}% with this palette',
      resultTitle: 'MATCH RESULT',
      resultTarget: 'TARGET',
      resultMixed: 'YOUR MIX',
      resultTargetLabel: 'Target',
      resultMixedLabel: 'Your Mix',
      resultRecipe: 'RECIPE USED',
      newBest: 'New Best!',
      retry: 'Try Again',
      nextColor: 'Next Color',
      dailyTitle: 'Daily Challenges',
      countdownPrefix: 'Next colors in:',
      yesterdayTitle: "Yesterday's Answers",
      dailyEasy: 'Easy',
      dailyMedium: 'Medium',
      dailyHard: 'Hard',
      dailyEasyDesc: 'Standard palette · Direct mix',
      dailyMediumDesc: 'Shuffled palette · 1× Toss half',
      dailyHardDesc: 'Shuffled palette · 2× Toss half',
      unplayed: 'Unplayed',
      pickTitle: 'Pick a Color',
      pickSub: 'Try mixing any custom HEX color.',
      pickHexLabel: 'HEX Code',
      cancel: 'Cancel',
      matchThisColor: 'Match This Color',
      invalidHex: 'Enter a valid #RRGGBB code',
      drawerTitle: 'Swatch Book',
      drawerSub: 'Saved colors and exact recipes',
      searchPlaceholder: 'Search name or #HEX...',
      viewDollop: 'Dollop',
      viewFlat: 'Flat',
      sortNewest: 'Newest',
      sortHex: 'HEX',
      sortHue: 'Hue',
      filterAll: 'All',
      filterFavorites: 'Favorites',
      newPalette: '+ Palette',
      paletteNamePlaceholder: 'Palette name...',
      add: 'Add',
      selectMode: 'Select',
      cancelSelect: 'Done',
      selectedCount: '{n} selected',
      assign: 'Assign',
      del: 'Delete',
      noSwatches: 'No saved swatches yet. Finish your first mix to start!',
      matchShortcut: 'Match',
      prefsTab: 'Preferences',
      guideTab: 'How to Play',
      langLabel: 'Language',
      themeLabel: 'Theme',
      themeLight: 'Light',
      themeDark: 'Night',
      themeAuto: 'System',
      soundLabel: 'Sound',
      soundOn: 'On',
      soundOff: 'Off',
      handLabel: 'Knife Hand',
      handRight: 'Right',
      handLeft: 'Left',
      resetAll: 'Reset All Data',
      resetConfirm: 'Delete all saved swatches, best scores, and daily progress?',
      resetDone: 'All data cleared',
      guide1Title: 'Add Pigments',
      guide1Desc: 'Tap wells in the 9-well ceramic tray (or keys 1–9) to add up to 10 drops onto the slab.',
      guide2Title: 'Blend with Knife',
      guide2Desc: 'Drag across the slab until homogeneous. Yellow and cobalt physically mix into vibrant green.',
      guide3Title: 'Refine: Toss Half',
      guide3Desc: 'Once uniform, use "Toss half" to halve all amounts and hit exact ratios within the 10-drop cap.',
      guide4Title: 'Shortcuts',
      guide4Desc: '1–9: Add paint · Z: Undo · Enter: Done / Next · Esc: Close modal.',
      noPaletteOpt: 'Select palette...',
      paletteCreated: 'Palette created',
      assignedToast: 'Assigned to palette',
      deletedToast: 'Deleted'
    }
  };

  function getSettings() {
    if (STORAGE && typeof STORAGE.getSettings === 'function') {
      return STORAGE.getSettings();
    }
    return { lang: 'en', theme: 'light', sound: true, handedness: 'right' };
  }

  var state = {
    settings: getSettings(),
    mode: 'match',            // 'match' | 'free'
    season: 'standard',       // 'standard' | 'spring' | 'summer' | 'autumn' | 'winter'
    shuffle: false,
    customHex: null,
    dailyIndex: null,         // null | 0 | 1 | 2
    dailyDateKey: null,
    round: null,
    paints: [],
    amounts: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    tossCount: 0,
    tossUsedSinceChange: false,
    history: [],              // undo snapshots
    mixProgress: 0,
    isUniform: false,
    canSubmit: false,
    hasStirred: false,
    hasPlayedReadyChime: false,
    currentMixedHex: null,
    liveMixedHex: null,
    submitting: false,
    // Swatch drawer state
    drawerView: 'dollop',
    drawerSearch: '',
    drawerSort: 'newest',
    drawerFilter: 'all',
    drawerPaletteId: null,
    selectMode: false,
    selectedIds: Object.create(null),
    // Result state
    resultScore: 0,
    resultAnimFrame: null,
    countdownTimer: null
  };

  var paintCanvas = null;
  var els = {};
  var mediaDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function round4(n) {
    return Math.round((Number(n) || 0) * 10000) / 10000;
  }

  function formatAmount(n) {
    var r = round4(n);
    if (Math.abs(r - Math.round(r)) < 1e-4) return String(Math.round(r));
    return String(Number(r.toFixed(3)));
  }

  function normalizeHex(hex) {
    if (!hex || typeof hex !== 'string') return null;
    var h = hex.trim().toUpperCase();
    if (h[0] !== '#') h = '#' + h;
    if (/^#[0-9A-F]{3}$/.test(h)) {
      return '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    }
    if (/^#[0-9A-F]{6}$/.test(h)) return h;
    return null;
  }

  function t(key, vars) {
    var lang = state.settings.lang === 'tr' ? 'tr' : 'en';
    var str = (BUILTIN_I18N[lang] && BUILTIN_I18N[lang][key])
      || (DATA.I18N && DATA.I18N[lang] && DATA.I18N[lang][key])
      || key;
    if (vars && typeof vars === 'object') {
      Object.keys(vars).forEach(function (k) {
        str = str.replace('{' + k + '}', String(vars[k]));
      });
    }
    return str;
  }

  function pigmentName(paint) {
    if (!paint) return '';
    return state.settings.lang === 'en' ? (paint.nameEn || paint.nameTr || paint.id) : (paint.nameTr || paint.nameEn || paint.id);
  }

  function colorName(hex) {
    if (!hex || !ENGINE.findClosestColorName) return hex || '—';
    var info = ENGINE.findClosestColorName(hex);
    if (!info) return hex;
    return state.settings.lang === 'en' ? (info.en || info.tr || hex) : (info.tr || info.en || hex);
  }

  function subSeasonLabel(hexOrObj) {
    if (!hexOrObj) return '—';
    var obj = typeof hexOrObj === 'string'
      ? (ENGINE.classifySubSeason ? ENGINE.classifySubSeason(hexOrObj) : null)
      : hexOrObj;
    if (!obj) return '—';
    return state.settings.lang === 'en' ? (obj.en || obj.id) : (obj.tr || obj.id);
  }

  function findSubSeasonById(id) {
    if (!id || !Array.isArray(DATA.SUB_SEASONS)) return null;
    for (var i = 0; i < DATA.SUB_SEASONS.length; i++) {
      if (DATA.SUB_SEASONS[i].id === id) return DATA.SUB_SEASONS[i];
    }
    return null;
  }

  function getTotalDrops() {
    var sum = 0;
    for (var i = 0; i < state.amounts.length; i++) {
      sum += state.amounts[i] || 0;
    }
    return round4(sum);
  }

  function getDistinctCount() {
    var c = 0;
    for (var i = 0; i < state.amounts.length; i++) {
      if ((state.amounts[i] || 0) > 1e-6) c++;
    }
    return c;
  }

  function showToast(msg) {
    if (!els.toastRegion || !msg) return;
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    els.toastRegion.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2200);
  }

  function copyText(text) {
    if (!text) return;
    var done = function () { showToast(t('copiedToast') + ' ' + text); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, cb) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      if (cb) cb();
    } catch (e) { /* ignore */ }
  }

  function applyTheme() {
    var pref = state.settings.theme || 'light';
    var resolved = pref;
    if (pref === 'auto') {
      resolved = (mediaDark && mediaDark.matches) ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', resolved);
  }

  function getTodayKey() {
    if (ENGINE.getTodayDateKey) return ENGINE.getTodayDateKey();
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function getYesterdayKey() {
    var today = getTodayKey();
    if (ENGINE.getYesterdayDateKey) return ENGINE.getYesterdayDateKey(today);
    var d = new Date();
    d.setDate(d.getDate() - 1);
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function formatCountdown() {
    var now = new Date();
    var next = new Date(now);
    next.setHours(24, 0, 0, 0);
    var diff = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
    var h = String(Math.floor(diff / 3600)).padStart(2, '0');
    var m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
    var s = String(diff % 60).padStart(2, '0');
    return h + ':' + m + ':' + s;
  }

  function getBasePalette(season) {
    if (season && season !== 'standard' && DATA.SEASON_PALETTES && Array.isArray(DATA.SEASON_PALETTES[season])) {
      return DATA.SEASON_PALETTES[season].slice(0, 9);
    }
    return Array.isArray(DATA.STANDARD_PAINTS) ? DATA.STANDARD_PAINTS.slice(0, 9) : [];
  }

  function resetSlabState() {
    state.amounts = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    state.tossCount = 0;
    state.tossUsedSinceChange = false;
    state.history = [];
    state.mixProgress = 0;
    state.isUniform = false;
    state.canSubmit = false;
    state.hasStirred = false;
    state.hasPlayedReadyChime = false;
    state.currentMixedHex = null;
    state.liveMixedHex = null;
    if (paintCanvas) {
      paintCanvas.clear();
    }
    renderTray();
    renderTelemetry();
    renderSpecimen();
    updateActionButtons();
  }

  function startNewRound(opts) {
    opts = opts || {};
    state.customHex = opts.customHex ? normalizeHex(opts.customHex) : null;
    state.dailyIndex = (typeof opts.dailyIndex === 'number') ? opts.dailyIndex : null;
    state.dailyDateKey = state.dailyIndex !== null ? (opts.dateKey || getTodayKey()) : null;

    if (state.mode === 'free' && !opts.forceMatch) {
      state.paints = getBasePalette(state.season);
      state.round = null;
      resetSlabState();
      return;
    }

    if (state.dailyIndex !== null && ENGINE.getDailyChallenges) {
      var list = ENGINE.getDailyChallenges(state.dailyDateKey);
      state.round = list[state.dailyIndex] || list[0];
    } else if (state.customHex && ENGINE.generateTargetRound) {
      state.round = ENGINE.generateTargetRound({
        mode: 'custom',
        customHex: state.customHex
      });
    } else if (ENGINE.generateTargetRound) {
      state.round = ENGINE.generateTargetRound({
        mode: state.shuffle ? 'shuffle' : (state.season === 'standard' ? 'standard' : 'season'),
        season: state.season,
        shuffle: state.shuffle
      });
    }

    if (state.round && Array.isArray(state.round.paints) && state.round.paints.length === 9) {
      state.paints = state.round.paints;
    } else {
      state.paints = getBasePalette(state.season);
    }

    resetSlabState();
  }

  function setMode(mode) {
    if (mode !== 'match' && mode !== 'free') return;
    if (state.mode === mode) return;
    state.mode = mode;
    els.modeMatchBtn.classList.toggle('is-active', mode === 'match');
    els.modeFreeBtn.classList.toggle('is-active', mode === 'free');
    els.filterStrip.hidden = false;
    els.pickColorBtn.hidden = (mode === 'free');
    els.shuffleToggleBtn.hidden = (mode === 'free');

    if (mode === 'free') {
      state.dailyIndex = null;
      state.customHex = null;
      state.paints = getBasePalette(state.season);
      resetSlabState();
    } else {
      startNewRound({ season: state.season });
    }
  }

  function updateMixedColor() {
    var total = getTotalDrops();
    if (total <= 1e-6 || !ENGINE.mixPigments) {
      state.currentMixedHex = null;
      if (paintCanvas) paintCanvas.setTargetMixedHex(null);
      return;
    }
    var hex = ENGINE.mixPigments(state.paints, state.amounts);
    state.currentMixedHex = hex ? hex.toUpperCase() : null;
    if (paintCanvas) {
      paintCanvas.setTargetMixedHex(state.currentMixedHex);
    }
  }

  function handleAddDrop(idx) {
    if (state.submitting) return;
    if (idx < 0 || idx >= state.paints.length) return;
    var total = getTotalDrops();
    if (round4(total) + 1 > MAX_DROPS + 1e-6) {
      showToast(t('maxDropsToast'));
      els.pigmentTray.classList.remove('is-shake');
      void els.pigmentTray.offsetWidth;
      els.pigmentTray.classList.add('is-shake');
      return;
    }

    state.history.push({
      amounts: state.amounts.slice(),
      tossCount: state.tossCount,
      tossUsedSinceChange: state.tossUsedSinceChange,
      mixProgress: state.mixProgress,
      isUniform: state.isUniform,
      canSubmit: state.canSubmit,
      hasStirred: state.hasStirred,
      liveMixedHex: state.liveMixedHex
    });

    state.amounts[idx] = round4((state.amounts[idx] || 0) + 1);
    state.tossUsedSinceChange = false;
    state.hasPlayedReadyChime = false;
    state.canSubmit = false;
    state.hasStirred = false;

    var newTotal = getTotalDrops();
    // Call addDollop FIRST so existing paint NEVER recolors to the new full-recipe color!
    if (paintCanvas) {
      paintCanvas.addDollop(state.paints[idx].hex, idx, newTotal);
      var cs = paintCanvas.getState ? paintCanvas.getState() : null;
      if (cs) {
        state.mixProgress = Number(cs.mixProgress) || 0;
        state.isUniform = Boolean(cs.isUniform);
        state.canSubmit = Boolean(cs.canSubmit);
        state.hasStirred = Boolean(cs.hasStirred);
        if (cs.liveHex) state.liveMixedHex = cs.liveHex;
      } else {
        state.mixProgress = 0;
        state.isUniform = false;
        state.canSubmit = false;
        state.hasStirred = false;
      }
    }

    updateMixedColor();

    if (AUDIO.playDrop) {
      AUDIO.playDrop(0.86 + idx * 0.045);
    }

    renderTray();
    renderTelemetry();
    renderSpecimen();
    updateActionButtons();
  }

  function handleUndo() {
    if (state.submitting || !state.history.length) return;
    var snap = state.history.pop();
    state.amounts = snap.amounts.slice();
    state.tossCount = snap.tossCount;
    state.tossUsedSinceChange = snap.tossUsedSinceChange;
    state.mixProgress = snap.mixProgress;
    state.isUniform = snap.isUniform;
    state.canSubmit = Boolean(snap.canSubmit);
    state.hasStirred = Boolean(snap.hasStirred);
    state.liveMixedHex = snap.liveMixedHex || null;
    state.hasPlayedReadyChime = state.isUniform;

    updateMixedColor();
    if (paintCanvas) {
      paintCanvas.undoLastDrop(state.currentMixedHex);
      var cs = paintCanvas.getState ? paintCanvas.getState() : null;
      if (cs) {
        state.mixProgress = Number(cs.mixProgress) || 0;
        state.isUniform = Boolean(cs.isUniform);
        state.canSubmit = Boolean(cs.canSubmit);
        state.hasStirred = Boolean(cs.hasStirred);
        state.liveMixedHex = cs.liveHex || null;
      }
    }

    if (AUDIO.playUndo) AUDIO.playUndo();

    renderTray();
    renderTelemetry();
    renderSpecimen();
    updateActionButtons();
  }

  function handleClear() {
    if (state.submitting || getTotalDrops() <= 1e-6) return;
    if (AUDIO.playClear) AUDIO.playClear();
    resetSlabState();
  }

  function handleTossHalf() {
    if (state.submitting) return;
    if (getTotalDrops() <= 1e-6 || !(state.isUniform || state.canSubmit) || state.tossUsedSinceChange) return;

    state.history.push({
      amounts: state.amounts.slice(),
      tossCount: state.tossCount,
      tossUsedSinceChange: state.tossUsedSinceChange,
      mixProgress: state.mixProgress,
      isUniform: state.isUniform,
      canSubmit: state.canSubmit,
      hasStirred: state.hasStirred,
      liveMixedHex: state.liveMixedHex
    });

    for (var i = 0; i < state.amounts.length; i++) {
      state.amounts[i] = Math.round((state.amounts[i] || 0) * 5000) / 10000;
      if (state.amounts[i] < 0.0005) state.amounts[i] = 0;
    }
    state.tossCount += 1;
    state.tossUsedSinceChange = true;

    updateMixedColor();
    if (paintCanvas && paintCanvas.animateTossHalf) {
      paintCanvas.animateTossHalf(state.currentMixedHex);
    }
    if (AUDIO.playTossHalf) AUDIO.playTossHalf();
    showToast(t('tossHalfUsedToast'));

    renderTray();
    renderTelemetry();
    renderSpecimen();
    updateActionButtons();
  }

  function buildActiveRecipeSnapshot() {
    var list = [];
    for (var i = 0; i < state.paints.length; i++) {
      var amt = round4(state.amounts[i] || 0);
      if (amt > 1e-4) {
        list.push({
          paintId: state.paints[i].id,
          nameTr: state.paints[i].nameTr,
          nameEn: state.paints[i].nameEn,
          hex: state.paints[i].hex,
          amount: amt
        });
      }
    }
    return list;
  }

  function handleDone() {
    if (state.submitting || state.mode !== 'match' || !state.round) return;
    if (getDistinctCount() < 2 || !(state.isUniform || state.canSubmit)) return;

    var mixedHex = state.isUniform
      ? state.currentMixedHex
      : ((paintCanvas && paintCanvas.getCurrentMixedHex ? paintCanvas.getCurrentMixedHex() : null) || state.liveMixedHex || state.currentMixedHex);
    if (!mixedHex) return;

    state.submitting = true;
    updateActionButtons();

    var targetHex = state.round.targetHex.toUpperCase();
    var score = ENGINE.computeMatchScore ? ENGINE.computeMatchScore(targetHex, mixedHex) : 0;

    var finalize = function () {
      state.submitting = false;
      updateActionButtons();

      var res = STORAGE.recordTargetScore(targetHex, score);
      if (state.dailyIndex !== null && state.dailyDateKey) {
        STORAGE.recordDailyScore(state.dailyDateKey, state.dailyIndex, score);
        updateHeaderDailyDots();
      }

      var closestMixed = ENGINE.findClosestColorName ? ENGINE.findClosestColorName(mixedHex) : null;
      var subSeason = ENGINE.classifySubSeason ? ENGINE.classifySubSeason(mixedHex) : null;
      STORAGE.saveSwatch({
        hex: mixedHex,
        targetHex: targetHex,
        score: score,
        nameTr: closestMixed ? closestMixed.tr : mixedHex,
        nameEn: closestMixed ? closestMixed.en : mixedHex,
        subSeasonId: subSeason ? subSeason.id : '',
        recipe: buildActiveRecipeSnapshot(),
        mode: state.dailyIndex !== null ? 'daily' : (state.customHex ? 'custom' : 'match')
      });
      updateSwatchCountBadge();

      if (AUDIO.playResult) AUDIO.playResult(score);
      showResultModal(targetHex, mixedHex, score, res);
    };

    if (paintCanvas && paintCanvas.playSubmitDroplet) {
      paintCanvas.playSubmitDroplet(mixedHex, finalize);
    } else {
      finalize();
    }
  }

  function handleSaveFreeSwatch() {
    if (state.mode !== 'free' || getTotalDrops() <= 1e-6 || !(state.isUniform || state.hasStirred)) return;
    var hex = state.isUniform
      ? state.currentMixedHex
      : ((paintCanvas && paintCanvas.getCurrentMixedHex ? paintCanvas.getCurrentMixedHex() : null) || state.liveMixedHex || state.currentMixedHex);
    if (!hex) return;
    var closest = ENGINE.findClosestColorName ? ENGINE.findClosestColorName(hex) : null;
    var subSeason = ENGINE.classifySubSeason ? ENGINE.classifySubSeason(hex) : null;
    STORAGE.saveSwatch({
      hex: hex,
      targetHex: null,
      score: null,
      nameTr: closest ? closest.tr : hex,
      nameEn: closest ? closest.en : hex,
      subSeasonId: subSeason ? subSeason.id : '',
      recipe: buildActiveRecipeSnapshot(),
      mode: 'free'
    });
    updateSwatchCountBadge();
    if (AUDIO.playReady) AUDIO.playReady();
    showToast(t('savedToast') + ' (' + hex + ')');
  }

  /* ========================================================================
     Rendering Functions
     ======================================================================== */

  function renderI18nText() {
    document.documentElement.lang = state.settings.lang === 'tr' ? 'tr' : 'en';
    document.title = state.settings.lang === 'tr'
      ? 'ColorStudio — Boya Karıştırma Stüdyosu'
      : 'ColorStudio — Paint Mixing Studio';
    els.brandTitle.textContent = t('brandTitle');
    els.modeMatchBtn.textContent = t('modeMatch');
    els.modeFreeBtn.textContent = t('modeFree');
    els.dailyBtnLabel.textContent = t('daily');
    els.swatchBookBtnLabel.textContent = t('swatchBook');
    els.openSettingsBtn.setAttribute('aria-label', t('settings'));
    els.openSettingsBtn.setAttribute('title', t('settings'));

    els.bestStampLabel.textContent = t('best');
    els.pickColorBtnLabel.textContent = t('pickColor');
    els.shuffleBtnLabel.textContent = t('shuffle');
    els.dropMeterLabel.textContent = t('dropMeter');
    els.homogeneityLabel.textContent = t('homogeneity');
    els.activeRecipeLabel.textContent = t('activeRecipe');

    els.undoBtnLabel.textContent = t('undo');
    els.clearBtnLabel.textContent = t('clear');
    els.tossHalfBtnLabel.textContent = t('tossHalf');
    els.doneBtnLabel.textContent = t('done');
    els.saveFreeSwatchBtn.textContent = t('saveToBook');

    // Season select options
    var opts = els.seasonSelect.options;
    if (opts.length >= 5) {
      opts[0].textContent = t('seasonStandard');
      opts[1].textContent = t('seasonSpring');
      opts[2].textContent = t('seasonSummer');
      opts[3].textContent = t('seasonAutumn');
      opts[4].textContent = t('seasonWinter');
    }

    // Result modal static text
    els.resultTitle.textContent = t('resultTitle');
    els.resultTargetBadge.textContent = t('resultTarget');
    els.resultMixedBadge.textContent = t('resultMixed');
    els.resTargetLabel.textContent = t('resultTargetLabel');
    els.resMixedLabel.textContent = t('resultMixedLabel');
    els.resRecipeLabel.textContent = t('resultRecipe');
    els.resultSavedPill.textContent = t('savedToast');
    els.resultNewBestPill.textContent = t('newBest');
    els.retryBtn.textContent = t('retry');
    els.nextColorBtn.textContent = t('nextColor');
    els.resYesterdayBtn.textContent = t('yesterdayTitle');

    // Daily modal
    els.dailyModalTitle.textContent = t('dailyTitle');
    els.yesterdayToggleLabel.textContent = t('yesterdayTitle');

    // Pick modal
    els.pickModalTitle.textContent = t('pickTitle');
    els.pickModalSub.textContent = t('pickSub');
    els.pickHexLabel.textContent = t('pickHexLabel');
    els.pickCancelBtn.textContent = t('cancel');
    els.applyPickedColorBtn.textContent = t('matchThisColor');

    // Drawer
    els.drawerTitle.textContent = t('drawerTitle');
    els.drawerSub.textContent = t('drawerSub');
    els.swatchSearchInput.placeholder = t('searchPlaceholder');
    els.viewDollopBtn.textContent = t('viewDollop');
    els.viewFlatBtn.textContent = t('viewFlat');
    els.newPaletteBtn.textContent = t('newPalette');
    els.newPaletteNameInput.placeholder = t('paletteNamePlaceholder');
    els.createPaletteSubmitBtn.textContent = t('add');
    els.toggleSelectModeBtn.textContent = state.selectMode ? t('cancelSelect') : t('selectMode');
    els.bulkAssignBtn.textContent = t('assign');
    els.bulkDeleteBtn.textContent = t('del');

    var sOpts = els.swatchSortSelect.options;
    if (sOpts.length >= 3) {
      sOpts[0].textContent = t('sortNewest');
      sOpts[1].textContent = t('sortHex');
      sOpts[2].textContent = t('sortHue');
    }

    // Populate filter select with 12 sub-seasons
    populateSwatchFilterOptions();

    // Settings modal
    els.settingsModalTitle.textContent = t('settings');
    els.tabPrefsBtn.textContent = t('prefsTab');
    els.tabGuideBtn.textContent = t('guideTab');
    els.langSettingLabel.textContent = t('langLabel');
    els.themeSettingLabel.textContent = t('themeLabel');
    els.themeLightBtn.textContent = t('themeLight');
    els.themeDarkBtn.textContent = t('themeDark');
    els.themeAutoBtn.textContent = t('themeAuto');
    els.soundSettingLabel.textContent = t('soundLabel');
    els.soundOnBtn.textContent = t('soundOn');
    els.soundOffBtn.textContent = t('soundOff');
    els.handSettingLabel.textContent = t('handLabel');
    els.handRightBtn.textContent = t('handRight');
    els.handLeftBtn.textContent = t('handLeft');
    els.resetAllBtn.textContent = t('resetAll');
    els.guide1Title.textContent = t('guide1Title');
    els.guide1Desc.textContent = t('guide1Desc');
    els.guide2Title.textContent = t('guide2Title');
    els.guide2Desc.textContent = t('guide2Desc');
    els.guide3Title.textContent = t('guide3Title');
    els.guide3Desc.textContent = t('guide3Desc');
    els.guide4Title.textContent = t('guide4Title');
    els.guide4Desc.textContent = t('guide4Desc');
  }

  function populateSwatchFilterOptions() {
    var prev = els.swatchFilterSelect.value || 'all';
    els.swatchFilterSelect.innerHTML = '';
    var addOpt = function (val, label) {
      var o = document.createElement('option');
      o.value = val;
      o.textContent = label;
      els.swatchFilterSelect.appendChild(o);
    };
    addOpt('all', t('filterAll'));
    addOpt('favorites', t('filterFavorites'));
    if (Array.isArray(DATA.SUB_SEASONS)) {
      DATA.SUB_SEASONS.forEach(function (ss) {
        addOpt('ss:' + ss.id, state.settings.lang === 'en' ? ss.en : ss.tr);
      });
    }
    els.swatchFilterSelect.value = prev;
    if (!els.swatchFilterSelect.value) els.swatchFilterSelect.value = 'all';
  }

  function renderSpecimen() {
    if (state.mode === 'free') {
      var liveHex = state.isUniform
        ? (state.currentMixedHex || state.liveMixedHex)
        : (state.liveMixedHex || null);
      els.specimenKicker.textContent = t('yourColor');
      els.specimenTag.textContent = t('tagFree');
      els.specimenBestStamp.hidden = true;
      els.matchMetaRow.hidden = true;
      els.freeReadouts.hidden = false;
      els.gamutBanner.hidden = true;

      if (liveHex) {
        els.specimenWindow.style.backgroundColor = liveHex;
        els.specimenName.textContent = colorName(liveHex);
        els.specimenHexText.textContent = liveHex;
        var rgb = ENGINE.hexToRgb ? ENGINE.hexToRgb(liveHex) : { r: 0, g: 0, b: 0 };
        var hsb = ENGINE.rgbToHsb ? ENGINE.rgbToHsb(rgb.r, rgb.g, rgb.b) : { h: 0, s: 0, b: 0 };
        els.freeRgbVal.textContent = rgb.r + ', ' + rgb.g + ', ' + rgb.b;
        els.freeHsbVal.textContent = Math.round(hsb.h) + '°, ' + Math.round(hsb.s) + '%, ' + Math.round(hsb.b) + '%';
        els.freeSeasonChip.textContent = subSeasonLabel(liveHex);
      } else {
        els.specimenWindow.style.backgroundColor = '#E7E0D4';
        els.specimenName.textContent = t('ownColor');
        els.specimenHexText.textContent = '#------';
        els.freeRgbVal.textContent = '—';
        els.freeHsbVal.textContent = '—';
        els.freeSeasonChip.textContent = '—';
      }
      return;
    }

    // Match Mode
    var round = state.round;
    els.specimenKicker.textContent = t('targetColor');
    els.matchMetaRow.hidden = false;
    els.freeReadouts.hidden = true;

    if (!round) return;
    var targetHex = round.targetHex.toUpperCase();
    els.specimenWindow.style.backgroundColor = targetHex;
    els.specimenName.textContent = colorName(targetHex);
    els.specimenHexText.textContent = targetHex;

    // Mode tag
    if (state.dailyIndex !== null) {
      els.specimenTag.textContent = t('tagDaily') + ' ' + (state.dailyIndex + 1) + '/3';
    } else if (state.customHex) {
      els.specimenTag.textContent = t('tagCustom');
    } else if (state.shuffle) {
      els.specimenTag.textContent = t('tagShuffle');
    } else if (state.season !== 'standard') {
      var seasonKey = 'season' + state.season.charAt(0).toUpperCase() + state.season.slice(1);
      els.specimenTag.textContent = t(seasonKey);
    } else {
      els.specimenTag.textContent = t('tagStandard');
    }

    // Difficulty stars
    var diff = Math.max(1, Math.min(3, Number(round.difficulty) || (state.dailyIndex !== null ? state.dailyIndex + 1 : 1)));
    var stars = '';
    for (var i = 0; i < 3; i++) stars += i < diff ? '★' : '☆';
    els.difficultyBadge.textContent = stars;

    // Best & overall average
    var best = STORAGE.getBestScore ? STORAGE.getBestScore(targetHex) : null;
    if (best !== null) {
      els.specimenBestStamp.hidden = false;
      els.bestStampValue.textContent = '%' + best;
    } else {
      els.specimenBestStamp.hidden = true;
    }

    var avg = STORAGE.getOverallAverage ? STORAGE.getOverallAverage() : 0;
    els.avgBadge.textContent = t('avg') + ': ' + (avg > 0 ? '%' + avg : '—');
    els.targetSeasonChip.textContent = subSeasonLabel(targetHex);

    // Gamut reachability banner in Pick-a-Color mode
    if (state.customHex) {
      els.gamutBanner.hidden = false;
      var maxA = typeof round.maxAchievable === 'number' ? round.maxAchievable : 100;
      if (round.canReach100 || maxA >= 99) {
        els.gamutBanner.className = 'gamut-banner is-ok';
        els.gamutBanner.textContent = t('gamutFull');
      } else {
        els.gamutBanner.className = 'gamut-banner is-warn';
        els.gamutBanner.textContent = t('gamutPartial', { max: Math.round(maxA) });
      }
    } else {
      els.gamutBanner.hidden = true;
    }
  }

  function renderTray() {
    var total = getTotalDrops();
    var capped = round4(total) + 1 > MAX_DROPS + 1e-6;
    els.pigmentTray.classList.toggle('is-capped', capped);
    els.pigmentTray.innerHTML = '';

    for (var i = 0; i < state.paints.length; i++) {
      (function (idx) {
        var paint = state.paints[idx];
        var amt = round4(state.amounts[idx] || 0);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pigment-well';
        btn.setAttribute('aria-label', pigmentName(paint) + ' (' + (idx + 1) + ')');

        var basin = document.createElement('span');
        basin.className = 'well-basin';

        var mound = document.createElement('span');
        mound.className = 'paint-mound';
        mound.style.setProperty('--pigment-hex', paint.hex);
        basin.appendChild(mound);

        var keyBadge = document.createElement('span');
        keyBadge.className = 'well-key';
        keyBadge.textContent = String(idx + 1);
        basin.appendChild(keyBadge);

        if (amt > 1e-4) {
          var badge = document.createElement('span');
          badge.className = 'well-count';
          badge.textContent = '×' + formatAmount(amt);
          basin.appendChild(badge);
        }

        var name = document.createElement('span');
        name.className = 'well-name';
        name.textContent = pigmentName(paint);

        btn.appendChild(basin);
        btn.appendChild(name);
        btn.addEventListener('click', function () { handleAddDrop(idx); });
        els.pigmentTray.appendChild(btn);
      })(i);
    }
  }

  function renderTelemetry() {
    var total = getTotalDrops();
    els.dropCountText.textContent = formatAmount(total) + ' / ' + MAX_DROPS;
    els.pipMeter.setAttribute('aria-valuenow', String(total));

    // Build flat color sequence for 10 brass pips
    var pipColors = [];
    for (var i = 0; i < state.paints.length; i++) {
      var amt = round4(state.amounts[i] || 0);
      var whole = Math.floor(amt);
      for (var w = 0; w < whole; w++) {
        pipColors.push({ hex: state.paints[i].hex, partial: false });
      }
      if (amt - whole > 1e-3) {
        pipColors.push({ hex: state.paints[i].hex, partial: true });
      }
    }

    els.pipMeter.innerHTML = '';
    for (var p = 0; p < MAX_DROPS; p++) {
      var pip = document.createElement('span');
      pip.className = 'pip';
      if (p < pipColors.length) {
        pip.classList.add('is-filled');
        if (pipColors[p].partial) pip.classList.add('is-partial');
        pip.style.backgroundColor = pipColors[p].hex;
      }
      els.pipMeter.appendChild(pip);
    }

    // Homogeneity gauge
    var pct = Math.round(Math.max(0, Math.min(1, state.mixProgress)) * 100);
    els.blendFill.style.width = pct + '%';
    els.blendFill.classList.toggle('is-ready', state.isUniform && total > 0);
    els.blendProgressBar.setAttribute('aria-valuenow', String(pct));

    if (total <= 1e-6 || (pct === 0 && !state.canSubmit)) {
      els.homogeneityText.textContent = t('statusStart');
      els.homogeneityText.classList.remove('is-ready');
    } else if (state.isUniform) {
      els.homogeneityText.textContent = t('statusReady') + ' (100%)';
      els.homogeneityText.classList.add('is-ready');
    } else if (state.canSubmit) {
      els.homogeneityText.textContent = t('statusPartial') + ' %' + pct;
      els.homogeneityText.classList.add('is-ready');
    } else {
      els.homogeneityText.textContent = t('statusMixing') + ' ' + pct + '%';
      els.homogeneityText.classList.remove('is-ready');
    }

    // Slab hint overlay
    var distinct = getDistinctCount();
    if (total <= 1e-6) {
      els.slabHint.classList.remove('is-hidden');
      els.slabHintText.textContent = t('slabHintEmpty');
    } else if (state.mode === 'match' && distinct < 2) {
      els.slabHint.classList.remove('is-hidden');
      els.slabHintText.textContent = t('slabHintAddMore');
    } else if (!state.isUniform && !state.canSubmit) {
      els.slabHint.classList.remove('is-hidden');
      els.slabHintText.textContent = t('slabHintStir');
    } else {
      els.slabHint.classList.add('is-hidden');
    }

    // Active recipe chips
    var recipe = buildActiveRecipeSnapshot();
    els.activeRecipeChips.innerHTML = '';
    if (!recipe.length) {
      var empty = document.createElement('span');
      empty.className = 'recipe-empty';
      empty.textContent = t('recipeEmpty');
      els.activeRecipeChips.appendChild(empty);
    } else {
      recipe.forEach(function (item) {
        els.activeRecipeChips.appendChild(createRecipeChip(item.hex, state.settings.lang === 'en' ? item.nameEn : item.nameTr, item.amount));
      });
      if (state.tossCount > 0) {
        var step = document.createElement('span');
        step.className = 'recipe-step-badge';
        step.textContent = '½ ×' + state.tossCount;
        els.activeRecipeChips.appendChild(step);
      }
    }
  }

  function createRecipeChip(hex, label, amount) {
    var chip = document.createElement('span');
    chip.className = 'recipe-chip';
    var dot = document.createElement('span');
    dot.className = 'recipe-dot';
    dot.style.backgroundColor = hex;
    var name = document.createElement('span');
    name.textContent = label;
    var amt = document.createElement('span');
    amt.className = 'recipe-amt';
    amt.textContent = '×' + formatAmount(amount);
    chip.appendChild(dot);
    chip.appendChild(name);
    chip.appendChild(amt);
    return chip;
  }

  function updateActionButtons() {
    var total = getTotalDrops();
    var hasPaint = total > 1e-6;
    var distinct = getDistinctCount();

    els.undoBtn.disabled = state.submitting || state.history.length === 0;
    els.clearBtn.disabled = state.submitting || !hasPaint;
    els.tossHalfBtn.disabled = state.submitting || !hasPaint || !(state.isUniform || state.canSubmit) || state.tossUsedSinceChange;

    if (state.mode === 'match') {
      els.doneBtn.disabled = state.submitting || distinct < 2 || !(state.isUniform || state.canSubmit);
      els.saveFreeSwatchBtn.disabled = true;
    } else {
      els.doneBtn.disabled = true;
      els.saveFreeSwatchBtn.disabled = !hasPaint || !(state.isUniform || state.hasStirred);
    }
  }

  function updateHeaderDailyDots() {
    var dailyState = STORAGE.getDailyState ? STORAGE.getDailyState(getTodayKey()) : { scores: [null, null, null] };
    var dots = els.headerDailyDots.querySelectorAll('.daily-dot');
    for (var i = 0; i < dots.length; i++) {
      var done = dailyState.scores && typeof dailyState.scores[i] === 'number';
      dots[i].classList.toggle('is-done', Boolean(done));
    }
  }

  function updateSwatchCountBadge() {
    var list = STORAGE.getSwatches ? STORAGE.getSwatches() : [];
    els.swatchCountBadge.textContent = String(list.length);
  }

  /* ========================================================================
     Modals: Result, Daily, Pick a Color, Settings
     ======================================================================== */

  function openModal(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
  }

  function closeModal(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
  }

  function closeTopModal() {
    var order = ['settingsModal', 'pickModal', 'dailyModal', 'swatchDrawer', 'resultModal'];
    for (var i = 0; i < order.length; i++) {
      var el = document.getElementById(order[i]);
      if (el && !el.hidden) {
        el.hidden = true;
        return true;
      }
    }
    return false;
  }

  function showResultModal(targetHex, mixedHex, score, stats) {
    state.resultScore = score;
    els.resultTargetHalf.style.backgroundColor = targetHex;
    els.resultMixedHalf.style.backgroundColor = mixedHex;
    els.resTargetName.textContent = colorName(targetHex);
    els.resTargetHex.textContent = targetHex;
    els.resMixedName.textContent = colorName(mixedHex);
    els.resMixedHex.textContent = mixedHex;

    els.resultBestPill.textContent = t('best') + ': %' + stats.best;
    els.resultAvgPill.textContent = t('avg') + ': %' + stats.average;
    els.resultNewBestPill.hidden = !stats.isNewBest;

    // Recipe chips
    els.resRecipeChips.innerHTML = '';
    buildActiveRecipeSnapshot().forEach(function (item) {
      els.resRecipeChips.appendChild(createRecipeChip(item.hex, state.settings.lang === 'en' ? item.nameEn : item.nameTr, item.amount));
    });
    if (state.tossCount > 0) {
      var badge = document.createElement('span');
      badge.className = 'recipe-step-badge';
      badge.textContent = t('tossHalfStep') + ' ×' + state.tossCount;
      els.resRecipeChips.appendChild(badge);
    }

    // Daily panel
    if (state.dailyIndex !== null && state.dailyDateKey) {
      els.resultDailyPanel.hidden = false;
      var dState = STORAGE.getDailyState(state.dailyDateKey);
      els.resultDailyStars.innerHTML = '';
      for (var i = 0; i < 3; i++) {
        var pill = document.createElement('div');
        var sc = dState.scores[i];
        pill.className = 'daily-star-pill' + (sc !== null ? ' is-complete' : '');
        var stars = i === 0 ? '★' : (i === 1 ? '★★' : '★★★');
        pill.textContent = stars + ' ' + (sc !== null ? '%' + sc : '—');
        els.resultDailyStars.appendChild(pill);
      }
      els.resultCountdownText.textContent = t('countdownPrefix') + ' ' + formatCountdown();
    } else {
      els.resultDailyPanel.hidden = true;
    }

    // Animate 0 -> score
    if (state.resultAnimFrame) cancelAnimationFrame(state.resultAnimFrame);
    var start = performance.now();
    var duration = 680;
    function tick(now) {
      var p = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      els.resultScoreNum.textContent = '%' + Math.round(eased * score);
      if (p < 1) {
        state.resultAnimFrame = requestAnimationFrame(tick);
      } else {
        els.resultScoreNum.textContent = '%' + score;
      }
    }
    state.resultAnimFrame = requestAnimationFrame(tick);

    renderSpecimen();
    openModal('resultModal');
  }

  function renderDailyModal() {
    var today = getTodayKey();
    var dState = STORAGE.getDailyState(today);
    var challenges = ENGINE.getDailyChallenges ? ENGINE.getDailyChallenges(today) : [];
    var labels = [t('dailyEasy'), t('dailyMedium'), t('dailyHard')];
    var descs = [t('dailyEasyDesc'), t('dailyMediumDesc'), t('dailyHardDesc')];
    var starStrs = ['★', '★★', '★★★'];

    els.dailyCountdownLabel.textContent = t('countdownPrefix') + ' ' + formatCountdown();
    els.dailyTiers.innerHTML = '';

    for (var i = 0; i < 3; i++) {
      (function (idx) {
        var ch = challenges[idx];
        var sc = dState.scores[idx];
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'daily-tier-card';

        var sw = document.createElement('span');
        sw.className = 'tier-swatch';
        sw.style.backgroundColor = ch ? ch.targetHex : '#C85A32';

        var info = document.createElement('span');
        info.className = 'tier-info';
        var st = document.createElement('div');
        st.className = 'tier-stars';
        st.textContent = starStrs[idx];
        var ti = document.createElement('div');
        ti.className = 'tier-title';
        ti.textContent = labels[idx] + ' — ' + (ch ? colorName(ch.targetHex) : '—');
        var su = document.createElement('div');
        su.className = 'tier-sub';
        su.textContent = descs[idx];
        info.appendChild(st);
        info.appendChild(ti);
        info.appendChild(su);

        var scoreEl = document.createElement('span');
        scoreEl.className = 'tier-score' + (sc !== null ? ' is-done' : '');
        scoreEl.textContent = sc !== null ? '%' + sc : t('unplayed');

        btn.appendChild(sw);
        btn.appendChild(info);
        btn.appendChild(scoreEl);
        btn.addEventListener('click', function () {
          state.mode = 'match';
          els.modeMatchBtn.classList.add('is-active');
          els.modeFreeBtn.classList.remove('is-active');
          els.pickColorBtn.hidden = false;
          els.shuffleToggleBtn.hidden = false;
          closeModal('dailyModal');
          startNewRound({ dailyIndex: idx, dateKey: today });
        });
        els.dailyTiers.appendChild(btn);
      })(i);
    }

    renderYesterdayAnswers();
  }

  function renderYesterdayAnswers() {
    var yKey = getYesterdayKey();
    var challenges = ENGINE.getDailyChallenges ? ENGINE.getDailyChallenges(yKey) : [];
    var labels = [t('dailyEasy'), t('dailyMedium'), t('dailyHard')];
    els.yesterdayList.innerHTML = '';

    challenges.forEach(function (ch, idx) {
      var card = document.createElement('div');
      card.className = 'yesterday-item';

      var head = document.createElement('div');
      head.className = 'yesterday-head';
      var chip = document.createElement('span');
      chip.className = 'yesterday-chip';
      chip.style.backgroundColor = ch.targetHex;
      var meta = document.createElement('div');
      meta.className = 'yesterday-meta';
      var strong = document.createElement('strong');
      strong.textContent = labels[idx] + ': ' + colorName(ch.targetHex);
      var span = document.createElement('span');
      span.textContent = ch.targetHex + ' · ' + yKey;
      meta.appendChild(strong);
      meta.appendChild(span);
      head.appendChild(chip);
      head.appendChild(meta);
      card.appendChild(head);

      var chips = document.createElement('div');
      chips.className = 'recipe-chips';
      var steps = Array.isArray(ch.recipeSteps) ? ch.recipeSteps : [];
      if (steps.length) {
        steps.forEach(function (step) {
          if (step.type === 'tossHalf') {
            var b = document.createElement('span');
            b.className = 'recipe-step-badge';
            b.textContent = '→ ' + t('tossHalfStep');
            chips.appendChild(b);
          } else if (step.type === 'add' && ch.paints && ch.paints[step.paintIndex]) {
            var p = ch.paints[step.paintIndex];
            chips.appendChild(createRecipeChip(p.hex, pigmentName(p), step.amount || 1));
          }
        });
      } else if (Array.isArray(ch.solutionAmounts) && Array.isArray(ch.paints)) {
        ch.solutionAmounts.forEach(function (amt, pIdx) {
          if (amt > 1e-4 && ch.paints[pIdx]) {
            chips.appendChild(createRecipeChip(ch.paints[pIdx].hex, pigmentName(ch.paints[pIdx]), amt));
          }
        });
      }
      card.appendChild(chips);
      els.yesterdayList.appendChild(card);
    });
  }

  function updatePickModalPreview(hex) {
    var clean = normalizeHex(hex);
    if (!clean) {
      els.pickClosestName.textContent = t('invalidHex');
      els.applyPickedColorBtn.disabled = true;
      return;
    }
    els.applyPickedColorBtn.disabled = false;
    els.pickPreviewSwatch.style.backgroundColor = clean;
    els.pickNativeColor.value = clean;
    els.pickClosestName.textContent = colorName(clean) + ' · ' + subSeasonLabel(clean);

    var solved = ENGINE.solveCustomColor ? ENGINE.solveCustomColor(clean) : null;
    if (solved) {
      var maxA = Math.round(solved.maxAchievable || 0);
      if (solved.canReach100 || maxA >= 99) {
        els.pickGamutBox.className = 'pick-gamut-box is-ok';
        els.pickGamutBox.textContent = t('gamutFull');
      } else {
        els.pickGamutBox.className = 'pick-gamut-box is-warn';
        els.pickGamutBox.textContent = t('gamutPartial', { max: maxA });
      }
      els.pickPaletteStrip.innerHTML = '';
      if (Array.isArray(solved.paints)) {
        solved.paints.forEach(function (p) {
          var dot = document.createElement('span');
          dot.className = 'pick-mini-well';
          dot.style.backgroundColor = p.hex;
          dot.title = pigmentName(p) + ' (' + p.hex + ')';
          els.pickPaletteStrip.appendChild(dot);
        });
      }
    }
  }

  /* ========================================================================
     Swatch Book Drawer (Kartela)
     ======================================================================== */

  function renderCustomPalettes() {
    var palettes = STORAGE.getPalettes ? STORAGE.getPalettes() : [];
    els.customPalettesRow.hidden = palettes.length === 0;
    els.customPalettesRow.innerHTML = '';

    els.bulkPaletteSelect.innerHTML = '';
    var emptyOpt = document.createElement('option');
    emptyOpt.value = '';
    emptyOpt.textContent = t('noPaletteOpt');
    els.bulkPaletteSelect.appendChild(emptyOpt);

    palettes.forEach(function (pal) {
      var pill = document.createElement('span');
      pill.className = 'palette-pill' + (state.drawerPaletteId === pal.id ? ' is-active' : '');

      var labelBtn = document.createElement('button');
      labelBtn.type = 'button';
      labelBtn.textContent = pal.name;
      labelBtn.addEventListener('click', function () {
        state.drawerPaletteId = (state.drawerPaletteId === pal.id) ? null : pal.id;
        renderSwatchDrawer();
      });

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'palette-pill-del';
      delBtn.textContent = '×';
      delBtn.setAttribute('aria-label', t('del'));
      delBtn.addEventListener('click', function () {
        if (state.drawerPaletteId === pal.id) state.drawerPaletteId = null;
        STORAGE.deletePalette(pal.id);
        renderSwatchDrawer();
      });

      pill.appendChild(labelBtn);
      pill.appendChild(delBtn);
      els.customPalettesRow.appendChild(pill);

      var opt = document.createElement('option');
      opt.value = pal.id;
      opt.textContent = pal.name;
      els.bulkPaletteSelect.appendChild(opt);
    });
  }

  function renderSwatchDrawer() {
    renderCustomPalettes();
    els.viewDollopBtn.classList.toggle('is-active', state.drawerView === 'dollop');
    els.viewFlatBtn.classList.toggle('is-active', state.drawerView === 'flat');
    els.toggleSelectModeBtn.textContent = state.selectMode ? t('cancelSelect') : t('selectMode');
    els.toggleSelectModeBtn.classList.toggle('is-active', state.selectMode);

    var selectedArr = Object.keys(state.selectedIds).filter(function (id) { return state.selectedIds[id]; });
    els.bulkBar.hidden = !state.selectMode;
    els.bulkCountLabel.textContent = t('selectedCount', { n: selectedArr.length });

    var list = STORAGE.getSwatches ? STORAGE.getSwatches() : [];
    var query = state.drawerSearch.trim().toLowerCase();
    var filter = state.drawerFilter;

    list = list.filter(function (sw) {
      if (state.drawerPaletteId) {
        if (!Array.isArray(sw.paletteIds) || sw.paletteIds.indexOf(state.drawerPaletteId) === -1) return false;
      }
      if (filter === 'favorites' && !sw.favorite) return false;
      if (filter.indexOf('ss:') === 0) {
        var ssId = filter.slice(3);
        var actual = sw.subSeasonId || (ENGINE.classifySubSeason ? ENGINE.classifySubSeason(sw.hex).id : '');
        if (actual !== ssId) return false;
      }
      if (query) {
        var hay = (sw.hex + ' ' + (sw.nameTr || '') + ' ' + (sw.nameEn || '')).toLowerCase();
        if (hay.indexOf(query) === -1) return false;
      }
      return true;
    });

    if (state.drawerSort === 'hex') {
      list.sort(function (a, b) { return String(a.hex).localeCompare(String(b.hex)); });
    } else if (state.drawerSort === 'hue') {
      list.sort(function (a, b) {
        var ha = ENGINE.hexToRgb && ENGINE.rgbToHsb ? ENGINE.rgbToHsb(ENGINE.hexToRgb(a.hex).r, ENGINE.hexToRgb(a.hex).g, ENGINE.hexToRgb(a.hex).b).h : 0;
        var hb = ENGINE.hexToRgb && ENGINE.rgbToHsb ? ENGINE.rgbToHsb(ENGINE.hexToRgb(b.hex).r, ENGINE.hexToRgb(b.hex).g, ENGINE.hexToRgb(b.hex).b).h : 0;
        return ha - hb;
      });
    } else {
      list.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    }

    els.swatchList.innerHTML = '';
    if (!list.length) {
      var empty = document.createElement('div');
      empty.className = 'swatch-empty';
      empty.textContent = t('noSwatches');
      els.swatchList.appendChild(empty);
      return;
    }

    list.forEach(function (sw) {
      var card = document.createElement('div');
      card.className = 'swatch-card' + (state.selectedIds[sw.id] ? ' is-selected' : '');

      if (state.selectMode) {
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = 'swatch-select-check';
        cb.checked = Boolean(state.selectedIds[sw.id]);
        cb.addEventListener('change', function () {
          state.selectedIds[sw.id] = cb.checked;
          renderSwatchDrawer();
        });
        card.appendChild(cb);
      }

      var visual = document.createElement('div');
      visual.className = 'swatch-visual ' + (state.drawerView === 'dollop' ? 'is-dollop' : 'is-flat');
      var shape = document.createElement('div');
      shape.className = 'swatch-shape';
      shape.style.backgroundColor = sw.hex;
      visual.appendChild(shape);
      card.appendChild(visual);

      var content = document.createElement('div');
      content.className = 'swatch-content';

      var top = document.createElement('div');
      top.className = 'swatch-top';
      var title = document.createElement('div');
      title.className = 'swatch-title';
      title.textContent = (state.settings.lang === 'en' ? (sw.nameEn || sw.nameTr) : (sw.nameTr || sw.nameEn)) || sw.hex;
      if (typeof sw.score === 'number') {
        title.textContent += ' · %' + sw.score;
      }

      var actions = document.createElement('div');
      actions.className = 'swatch-actions';

      var favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = 'icon-mini-btn' + (sw.favorite ? ' is-fav' : '');
      favBtn.textContent = sw.favorite ? '★' : '☆';
      favBtn.addEventListener('click', function () {
        STORAGE.toggleFavorite(sw.id);
        renderSwatchDrawer();
      });

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-mini-btn';
      delBtn.textContent = '×';
      delBtn.addEventListener('click', function () {
        STORAGE.deleteSwatches([sw.id]);
        updateSwatchCountBadge();
        renderSwatchDrawer();
      });

      actions.appendChild(favBtn);
      actions.appendChild(delBtn);
      top.appendChild(title);
      top.appendChild(actions);
      content.appendChild(top);

      // Copyable HEX / RGB / HSB
      var rgb = ENGINE.hexToRgb ? ENGINE.hexToRgb(sw.hex) : { r: 0, g: 0, b: 0 };
      var hsb = ENGINE.rgbToHsb ? ENGINE.rgbToHsb(rgb.r, rgb.g, rgb.b) : { h: 0, s: 0, b: 0 };
      var codes = document.createElement('div');
      codes.className = 'swatch-codes';

      var hexBtn = document.createElement('button');
      hexBtn.type = 'button';
      hexBtn.className = 'code-chip';
      hexBtn.textContent = sw.hex;
      hexBtn.addEventListener('click', function () { copyText(sw.hex); });

      var rgbBtn = document.createElement('button');
      rgbBtn.type = 'button';
      rgbBtn.className = 'code-chip';
      var rgbStr = 'rgb(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ')';
      rgbBtn.textContent = rgb.r + ',' + rgb.g + ',' + rgb.b;
      rgbBtn.addEventListener('click', function () { copyText(rgbStr); });

      var hsbBtn = document.createElement('button');
      hsbBtn.type = 'button';
      hsbBtn.className = 'code-chip';
      var hsbStr = Math.round(hsb.h) + '° ' + Math.round(hsb.s) + '% ' + Math.round(hsb.b) + '%';
      hsbBtn.textContent = hsbStr;
      hsbBtn.addEventListener('click', function () { copyText(hsbStr); });

      codes.appendChild(hexBtn);
      codes.appendChild(rgbBtn);
      codes.appendChild(hsbBtn);
      content.appendChild(codes);

      // Exact recipe pills
      if (Array.isArray(sw.recipe) && sw.recipe.length) {
        var rRow = document.createElement('div');
        rRow.className = 'recipe-chips';
        sw.recipe.forEach(function (r) {
          rRow.appendChild(createRecipeChip(r.hex, state.settings.lang === 'en' ? (r.nameEn || r.nameTr) : (r.nameTr || r.nameEn), r.amount));
        });
        content.appendChild(rRow);
      }

      var bottom = document.createElement('div');
      bottom.className = 'swatch-bottom';
      var ssObj = findSubSeasonById(sw.subSeasonId) || (ENGINE.classifySubSeason ? ENGINE.classifySubSeason(sw.hex) : null);
      var ssChip = document.createElement('span');
      ssChip.className = 'meta-chip meta-subseason';
      ssChip.textContent = subSeasonLabel(ssObj);

      var matchBtn = document.createElement('button');
      matchBtn.type = 'button';
      matchBtn.className = 'swatch-match-btn';
      matchBtn.textContent = t('matchShortcut');
      matchBtn.addEventListener('click', function () {
        state.mode = 'match';
        els.modeMatchBtn.classList.add('is-active');
        els.modeFreeBtn.classList.remove('is-active');
        els.pickColorBtn.hidden = false;
        els.shuffleToggleBtn.hidden = false;
        closeModal('swatchDrawer');
        startNewRound({ customHex: sw.hex });
      });

      bottom.appendChild(ssChip);
      bottom.appendChild(matchBtn);
      content.appendChild(bottom);

      card.appendChild(content);
      els.swatchList.appendChild(card);
    });
  }

  function syncSettingsUI() {
    document.querySelectorAll('#langSegmented .seg-btn').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-lang') === state.settings.lang);
    });
    document.querySelectorAll('#themeSegmented .seg-btn').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-theme-choice') === state.settings.theme);
    });
    document.querySelectorAll('#soundSegmented .seg-btn').forEach(function (b) {
      b.classList.toggle('is-active', (b.getAttribute('data-sound') === 'true') === Boolean(state.settings.sound));
    });
    document.querySelectorAll('#handSegmented .seg-btn').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-hand') === state.settings.handedness);
    });
  }

  /* ========================================================================
     Initialization & Events
     ======================================================================== */

  function cacheElements() {
    var ids = [
      'brandTitle', 'modeMatchBtn', 'modeFreeBtn', 'openDailyBtn', 'dailyBtnLabel',
      'headerDailyDots', 'openSwatchBookBtn', 'swatchBookBtnLabel', 'swatchCountBadge',
      'openSettingsBtn', 'specimenWindow', 'specimenTag', 'specimenBestStamp',
      'bestStampLabel', 'bestStampValue', 'specimenKicker', 'specimenName',
      'specimenHexBtn', 'specimenHexText', 'matchMetaRow', 'difficultyBadge',
      'avgBadge', 'targetSeasonChip', 'freeReadouts', 'freeRgbCopyBtn', 'freeRgbVal',
      'freeHsbCopyBtn', 'freeHsbVal', 'freeSeasonChip', 'saveFreeSwatchBtn',
      'gamutBanner', 'filterStrip', 'seasonSelect', 'pickColorBtn', 'pickColorBtnLabel',
      'shuffleToggleBtn', 'shuffleBtnLabel', 'dropMeterLabel', 'dropCountText',
      'pipMeter', 'homogeneityLabel', 'homogeneityText', 'blendProgressBar',
      'blendFill', 'activeRecipeLabel', 'activeRecipeChips', 'slabFrame',
      'paintCanvas', 'slabHint', 'slabHintText', 'pigmentTray', 'undoBtn',
      'undoBtnLabel', 'clearBtn', 'clearBtnLabel', 'tossHalfBtn', 'tossHalfBtnLabel',
      'doneBtn', 'doneBtnLabel', 'resultModal', 'resultTargetHalf', 'resultTargetBadge',
      'resultMixedHalf', 'resultMixedBadge', 'resultTitle', 'resultScoreNum',
      'resultBestPill', 'resultAvgPill', 'resultSavedPill', 'resultNewBestPill', 'resTargetLabel',
      'resTargetName', 'resTargetHex', 'resMixedLabel', 'resMixedName', 'resMixedHex',
      'resRecipeLabel', 'resRecipeChips', 'resultDailyPanel', 'resultDailyStars',
      'resultCountdownText', 'resYesterdayBtn', 'retryBtn', 'nextColorBtn',
      'dailyModal', 'dailyModalTitle', 'dailyCountdownLabel', 'dailyTiers',
      'toggleYesterdayBtn', 'yesterdayToggleLabel', 'yesterdayList', 'pickModal',
      'pickModalTitle', 'pickModalSub', 'pickPreviewSwatch', 'pickHexLabel',
      'pickHexInput', 'pickNativeColor', 'pickClosestName', 'pickGamutBox',
      'pickPaletteStrip', 'pickCancelBtn', 'applyPickedColorBtn', 'swatchDrawer',
      'drawerTitle', 'drawerSub', 'swatchSearchInput', 'viewDollopBtn', 'viewFlatBtn',
      'swatchSortSelect', 'swatchFilterSelect', 'newPaletteBtn', 'toggleSelectModeBtn',
      'newPaletteForm', 'newPaletteNameInput', 'createPaletteSubmitBtn',
      'customPalettesRow', 'bulkBar', 'bulkCountLabel', 'bulkPaletteSelect',
      'bulkAssignBtn', 'bulkDeleteBtn', 'swatchList', 'settingsModal',
      'settingsModalTitle', 'tabPrefsBtn', 'tabGuideBtn', 'tabPrefsPanel',
      'tabGuidePanel', 'langSettingLabel', 'themeSettingLabel', 'themeLightBtn',
      'themeDarkBtn', 'themeAutoBtn', 'soundSettingLabel', 'soundOnBtn', 'soundOffBtn',
      'handSettingLabel', 'handRightBtn', 'handLeftBtn', 'resetAllBtn', 'guide1Title',
      'guide1Desc', 'guide2Title', 'guide2Desc', 'guide3Title', 'guide3Desc',
      'guide4Title', 'guide4Desc', 'toastRegion'
    ];
    ids.forEach(function (id) { els[id] = document.getElementById(id); });
  }

  function bindEvents() {
    els.modeMatchBtn.addEventListener('click', function () { setMode('match'); });
    els.modeFreeBtn.addEventListener('click', function () { setMode('free'); });

    els.specimenHexBtn.addEventListener('click', function () {
      var text = els.specimenHexText.textContent;
      if (text && text[0] === '#' && text.indexOf('-') === -1) copyText(text);
    });
    els.freeRgbCopyBtn.addEventListener('click', function () {
      if (state.currentMixedHex) copyText('rgb(' + els.freeRgbVal.textContent + ')');
    });
    els.freeHsbCopyBtn.addEventListener('click', function () {
      if (state.currentMixedHex) copyText(els.freeHsbVal.textContent);
    });
    els.saveFreeSwatchBtn.addEventListener('click', handleSaveFreeSwatch);

    els.seasonSelect.addEventListener('change', function () {
      state.season = els.seasonSelect.value || 'standard';
      state.customHex = null;
      state.dailyIndex = null;
      if (state.mode === 'free') {
        state.paints = getBasePalette(state.season);
        resetSlabState();
      } else {
        startNewRound({ season: state.season });
      }
    });

    els.shuffleToggleBtn.addEventListener('click', function () {
      state.shuffle = !state.shuffle;
      els.shuffleToggleBtn.classList.toggle('is-active', state.shuffle);
      els.shuffleToggleBtn.setAttribute('aria-pressed', String(state.shuffle));
      if (state.mode === 'match') {
        startNewRound({ season: state.season });
      }
    });

    els.undoBtn.addEventListener('click', handleUndo);
    els.clearBtn.addEventListener('click', handleClear);
    els.tossHalfBtn.addEventListener('click', handleTossHalf);
    els.doneBtn.addEventListener('click', handleDone);

    // Result actions
    els.resTargetHex.addEventListener('click', function () { copyText(els.resTargetHex.textContent); });
    els.resMixedHex.addEventListener('click', function () { copyText(els.resMixedHex.textContent); });
    els.retryBtn.addEventListener('click', function () {
      closeModal('resultModal');
      resetSlabState();
    });
    els.nextColorBtn.addEventListener('click', function () {
      closeModal('resultModal');
      if (state.dailyIndex !== null) {
        var nextIdx = (state.dailyIndex + 1) % 3;
        startNewRound({ dailyIndex: nextIdx, dateKey: state.dailyDateKey || getTodayKey() });
      } else {
        startNewRound({ season: state.season });
      }
    });
    els.resYesterdayBtn.addEventListener('click', function () {
      closeModal('resultModal');
      renderDailyModal();
      els.yesterdayList.hidden = false;
      els.toggleYesterdayBtn.setAttribute('aria-expanded', 'true');
      openModal('dailyModal');
    });

    // Daily modal
    els.openDailyBtn.addEventListener('click', function () {
      renderDailyModal();
      openModal('dailyModal');
    });
    els.toggleYesterdayBtn.addEventListener('click', function () {
      var expanded = els.toggleYesterdayBtn.getAttribute('aria-expanded') === 'true';
      els.toggleYesterdayBtn.setAttribute('aria-expanded', String(!expanded));
      els.yesterdayList.hidden = expanded;
    });

    // Pick a Color modal
    els.pickColorBtn.addEventListener('click', function () {
      var startHex = state.customHex || '#C85A32';
      els.pickHexInput.value = startHex;
      els.pickNativeColor.value = startHex;
      updatePickModalPreview(startHex);
      openModal('pickModal');
    });
    els.pickHexInput.addEventListener('input', function () {
      updatePickModalPreview(els.pickHexInput.value);
    });
    els.pickNativeColor.addEventListener('input', function () {
      var v = els.pickNativeColor.value.toUpperCase();
      els.pickHexInput.value = v;
      updatePickModalPreview(v);
    });
    els.applyPickedColorBtn.addEventListener('click', function () {
      var hex = normalizeHex(els.pickHexInput.value);
      if (!hex) return;
      closeModal('pickModal');
      startNewRound({ customHex: hex });
    });

    // Swatch Book drawer
    els.openSwatchBookBtn.addEventListener('click', function () {
      renderSwatchDrawer();
      openModal('swatchDrawer');
    });
    els.swatchSearchInput.addEventListener('input', function () {
      state.drawerSearch = els.swatchSearchInput.value || '';
      renderSwatchDrawer();
    });
    els.viewDollopBtn.addEventListener('click', function () {
      state.drawerView = 'dollop';
      renderSwatchDrawer();
    });
    els.viewFlatBtn.addEventListener('click', function () {
      state.drawerView = 'flat';
      renderSwatchDrawer();
    });
    els.swatchSortSelect.addEventListener('change', function () {
      state.drawerSort = els.swatchSortSelect.value;
      renderSwatchDrawer();
    });
    els.swatchFilterSelect.addEventListener('change', function () {
      state.drawerFilter = els.swatchFilterSelect.value;
      renderSwatchDrawer();
    });
    els.newPaletteBtn.addEventListener('click', function () {
      els.newPaletteForm.hidden = !els.newPaletteForm.hidden;
      if (!els.newPaletteForm.hidden) els.newPaletteNameInput.focus();
    });
    els.createPaletteSubmitBtn.addEventListener('click', function () {
      var name = els.newPaletteNameInput.value.trim();
      if (!name) return;
      STORAGE.createPalette(name);
      els.newPaletteNameInput.value = '';
      els.newPaletteForm.hidden = true;
      showToast(t('paletteCreated'));
      renderSwatchDrawer();
    });
    els.toggleSelectModeBtn.addEventListener('click', function () {
      state.selectMode = !state.selectMode;
      if (!state.selectMode) state.selectedIds = Object.create(null);
      renderSwatchDrawer();
    });
    els.bulkAssignBtn.addEventListener('click', function () {
      var pid = els.bulkPaletteSelect.value;
      var ids = Object.keys(state.selectedIds).filter(function (k) { return state.selectedIds[k]; });
      if (!pid || !ids.length) return;
      STORAGE.assignSwatchesToPalette(ids, pid);
      showToast(t('assignedToast'));
      renderSwatchDrawer();
    });
    els.bulkDeleteBtn.addEventListener('click', function () {
      var ids = Object.keys(state.selectedIds).filter(function (k) { return state.selectedIds[k]; });
      if (!ids.length) return;
      STORAGE.deleteSwatches(ids);
      state.selectedIds = Object.create(null);
      updateSwatchCountBadge();
      showToast(t('deletedToast'));
      renderSwatchDrawer();
    });

    // Settings & Guide
    els.openSettingsBtn.addEventListener('click', function () {
      syncSettingsUI();
      openModal('settingsModal');
    });
    document.querySelectorAll('.settings-tabs .tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tab = btn.getAttribute('data-tab');
        els.tabPrefsBtn.classList.toggle('is-active', tab === 'prefs');
        els.tabGuideBtn.classList.toggle('is-active', tab === 'guide');
        els.tabPrefsPanel.hidden = (tab !== 'prefs');
        els.tabGuidePanel.hidden = (tab !== 'guide');
      });
    });
    document.querySelectorAll('#langSegmented .seg-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.settings = STORAGE.updateSettings({ lang: btn.getAttribute('data-lang') });
        renderI18nText();
        renderSpecimen();
        renderTray();
        renderTelemetry();
        syncSettingsUI();
      });
    });
    document.querySelectorAll('#themeSegmented .seg-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.settings = STORAGE.updateSettings({ theme: btn.getAttribute('data-theme-choice') });
        applyTheme();
        syncSettingsUI();
      });
    });
    document.querySelectorAll('#soundSegmented .seg-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var enabled = btn.getAttribute('data-sound') === 'true';
        state.settings = STORAGE.updateSettings({ sound: enabled });
        if (AUDIO.setEnabled) AUDIO.setEnabled(enabled);
        syncSettingsUI();
      });
    });
    document.querySelectorAll('#handSegmented .seg-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var hand = btn.getAttribute('data-hand');
        state.settings = STORAGE.updateSettings({ handedness: hand });
        if (paintCanvas && paintCanvas.setHandedness) paintCanvas.setHandedness(hand);
        syncSettingsUI();
      });
    });
    els.resetAllBtn.addEventListener('click', function () {
      if (!window.confirm(t('resetConfirm'))) return;
      STORAGE.resetAll();
      state.settings = STORAGE.getSettings();
      applyTheme();
      if (AUDIO.setEnabled) AUDIO.setEnabled(state.settings.sound);
      updateSwatchCountBadge();
      updateHeaderDailyDots();
      renderI18nText();
      syncSettingsUI();
      startNewRound({ season: 'standard' });
      showToast(t('resetDone'));
    });

    // Close modals via [data-close] or backdrop click
    document.querySelectorAll('[data-close]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.getAttribute('data-close'));
      });
    });
    ['resultModal', 'dailyModal', 'pickModal', 'swatchDrawer', 'settingsModal'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('click', function (e) {
          if (e.target === el) closeModal(id);
        });
      }
    });

    // System theme change
    if (mediaDark && mediaDark.addEventListener) {
      mediaDark.addEventListener('change', function () {
        if (state.settings.theme === 'auto') applyTheme();
      });
    }

    // Resize canvas cleanly
    window.addEventListener('resize', function () {
      if (paintCanvas && paintCanvas.resize) paintCanvas.resize();
    });

    // Keyboard shortcuts (guarded against typing in inputs)
    window.addEventListener('keydown', function (e) {
      var tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
      var isEditable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable);

      if (e.key === 'Escape') {
        if (closeTopModal()) e.preventDefault();
        return;
      }
      if (isEditable || e.ctrlKey || e.metaKey || e.altKey) return;

      // Result modal Enter -> Next color
      if (!els.resultModal.hidden && e.key === 'Enter') {
        e.preventDefault();
        els.nextColorBtn.click();
        return;
      }

      // If any modal is open, skip gameplay shortcuts
      if (!els.resultModal.hidden || !els.dailyModal.hidden || !els.pickModal.hidden || !els.swatchDrawer.hidden || !els.settingsModal.hidden) {
        return;
      }

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        handleAddDrop(Number(e.key) - 1);
      } else if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        handleUndo();
      } else if (e.key === 'Enter') {
        if (state.mode === 'match' && !els.doneBtn.disabled) {
          e.preventDefault();
          handleDone();
        } else if (state.mode === 'free' && !els.saveFreeSwatchBtn.disabled) {
          e.preventDefault();
          handleSaveFreeSwatch();
        }
      }
    });
  }

  function initPaintCanvas() {
    if (!ns.PaintCanvas || !els.paintCanvas) return;
    paintCanvas = new ns.PaintCanvas(els.paintCanvas, {
      handedness: state.settings.handedness || 'right',
      onFirstStir: function () {
        if (AUDIO.playSmear) AUDIO.playSmear(0.5);
      },
      onMixProgress: function (progress, isUniform, info) {
        state.mixProgress = Math.max(0, Math.min(1, Number(progress) || 0));
        state.isUniform = Boolean(isUniform);
        if (info) {
          state.canSubmit = Boolean(info.canSubmit);
          state.hasStirred = Boolean(info.hasStirred);
          if (info.liveHex) state.liveMixedHex = info.liveHex;
        } else {
          state.canSubmit = Boolean(isUniform);
        }
        if (state.isUniform && !state.hasPlayedReadyChime && getTotalDrops() > 1e-6) {
          state.hasPlayedReadyChime = true;
          if (AUDIO.playReady) AUDIO.playReady();
        }
        if (state.mode === 'free') {
          renderSpecimen();
        }
        renderTelemetry();
        updateActionButtons();
      }
    });
  }

  function maybeRunSelfTests() {
    if (!window.location || !window.location.search || window.location.search.indexOf('selftest=1') === -1) {
      return;
    }
    try {
      var result = ENGINE && typeof ENGINE.runSelfTests === 'function'
        ? ENGINE.runSelfTests()
        : { passed: false, results: [{ name: 'engine_missing', ok: false, detail: 'ENGINE.runSelfTests not found' }] };
      var pre = document.getElementById('selftest-output');
      if (!pre) {
        pre = document.createElement('pre');
        pre.id = 'selftest-output';
        pre.style.display = 'none';
        document.body.appendChild(pre);
      }
      pre.textContent = JSON.stringify(result);
    } catch (err) {
      var errPre = document.createElement('pre');
      errPre.id = 'selftest-output';
      errPre.style.display = 'none';
      errPre.textContent = JSON.stringify({ passed: false, error: String(err) });
      document.body.appendChild(errPre);
    }
  }

  function startCountdownLoop() {
    if (state.countdownTimer) clearInterval(state.countdownTimer);
    state.countdownTimer = setInterval(function () {
      var str = formatCountdown();
      if (!els.dailyModal.hidden) {
        els.dailyCountdownLabel.textContent = t('countdownPrefix') + ' ' + str;
      }
      if (!els.resultModal.hidden && !els.resultDailyPanel.hidden) {
        els.resultCountdownText.textContent = t('countdownPrefix') + ' ' + str;
      }
    }, 1000);
  }

  function init() {
    // Re-read module refs in case scripts loaded lazily
    DATA = ns.DATA || {};
    ENGINE = ns.ENGINE || {};
    STORAGE = ns.STORAGE || {};
    AUDIO = ns.AUDIO || {};

    state.settings = getSettings();
    applyTheme();
    if (AUDIO.setEnabled) AUDIO.setEnabled(state.settings.sound);

    cacheElements();
    renderI18nText();
    syncSettingsUI();
    initPaintCanvas();
    bindEvents();
    updateSwatchCountBadge();
    updateHeaderDailyDots();
    startNewRound({ season: 'standard' });
    startCountdownLoop();
    maybeRunSelfTests();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.RenkAtolyesi);
