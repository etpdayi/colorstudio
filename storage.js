window.RenkAtolyesi = window.RenkAtolyesi || {};

(function (ns) {
  'use strict';

  var STORAGE_KEY = 'renk_atolyesi_v1';
  var memoryFallback = null;

  function defaultData() {
    return {
      settings: {
        lang: 'tr',
        theme: 'light',
        sound: true,
        handedness: 'right'
      },
      swatches: [],
      palettes: [],
      bestByTarget: {},
      daily: {},
      stats: {}
    };
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function normalizeHex(hex) {
    if (!hex || typeof hex !== 'string') return '';
    var h = hex.trim().toUpperCase();
    if (h[0] !== '#') h = '#' + h;
    if (/^#[0-9A-F]{3}$/.test(h)) {
      return '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    }
    if (/^#[0-9A-F]{6}$/.test(h)) return h;
    return h;
  }

  function makeId(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function hasLocalStorage() {
    try {
      var testKey = '__renk_atolyesi_test__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return true;
    } catch (e) {
      return false;
    }
  }

  var storageAvailable = hasLocalStorage();

  function sanitize(raw) {
    var base = defaultData();
    if (!raw || typeof raw !== 'object') return base;

    if (raw.settings && typeof raw.settings === 'object') {
      base.settings = {
        lang: raw.settings.lang === 'en' ? 'en' : 'tr',
        theme: (raw.settings.theme === 'dark' || raw.settings.theme === 'auto') ? raw.settings.theme : 'light',
        sound: typeof raw.settings.sound === 'boolean' ? raw.settings.sound : true,
        handedness: raw.settings.handedness === 'left' ? 'left' : 'right'
      };
    }

    base.swatches = Array.isArray(raw.swatches) ? raw.swatches.filter(function (s) {
      return s && typeof s === 'object' && typeof s.hex === 'string';
    }) : [];

    base.palettes = Array.isArray(raw.palettes) ? raw.palettes.filter(function (p) {
      return p && typeof p === 'object' && typeof p.id === 'string' && typeof p.name === 'string';
    }) : [];

    base.bestByTarget = (raw.bestByTarget && typeof raw.bestByTarget === 'object' && !Array.isArray(raw.bestByTarget))
      ? raw.bestByTarget : {};

    base.daily = (raw.daily && typeof raw.daily === 'object' && !Array.isArray(raw.daily))
      ? raw.daily : {};

    base.stats = (raw.stats && typeof raw.stats === 'object' && !Array.isArray(raw.stats))
      ? raw.stats : {};

    return base;
  }

  function readStore() {
    if (storageAvailable) {
      try {
        var raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaultData();
        return sanitize(JSON.parse(raw));
      } catch (e) {
        storageAvailable = false;
      }
    }
    return memoryFallback ? sanitize(memoryFallback) : defaultData();
  }

  function writeStore(data) {
    var clean = sanitize(data);
    memoryFallback = clone(clean);
    if (storageAvailable) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      } catch (e) {
        storageAvailable = false;
      }
    }
    return clean;
  }

  function computeAverageFromBestMap(bestByTarget) {
    var keys = Object.keys(bestByTarget || {});
    if (!keys.length) return 0;
    var sum = 0;
    var count = 0;
    for (var i = 0; i < keys.length; i++) {
      var val = Number(bestByTarget[keys[i]]);
      if (isFinite(val)) {
        sum += val;
        count++;
      }
    }
    return count > 0 ? Math.round(sum / count) : 0;
  }

  var STORAGE = {
    getSettings: function () {
      return clone(readStore().settings);
    },

    updateSettings: function (partial) {
      var data = readStore();
      if (partial && typeof partial === 'object') {
        if (partial.lang === 'tr' || partial.lang === 'en') {
          data.settings.lang = partial.lang;
        }
        if (partial.theme === 'light' || partial.theme === 'dark' || partial.theme === 'auto') {
          data.settings.theme = partial.theme;
        }
        if (typeof partial.sound === 'boolean') {
          data.settings.sound = partial.sound;
        }
        if (partial.handedness === 'left' || partial.handedness === 'right') {
          data.settings.handedness = partial.handedness;
        }
      }
      writeStore(data);
      return clone(data.settings);
    },

    getSwatches: function () {
      return clone(readStore().swatches);
    },

    saveSwatch: function (entry) {
      if (!entry || typeof entry !== 'object') return null;
      var data = readStore();
      var hex = normalizeHex(entry.hex);
      var targetHex = entry.targetHex ? normalizeHex(entry.targetHex) : null;
      var now = new Date().toISOString();

      var swatch = {
        id: entry.id || makeId('sw'),
        hex: hex,
        targetHex: targetHex,
        score: typeof entry.score === 'number' && isFinite(entry.score) ? Math.round(entry.score) : null,
        nameTr: entry.nameTr || '',
        nameEn: entry.nameEn || '',
        subSeasonId: entry.subSeasonId || '',
        recipe: Array.isArray(entry.recipe) ? clone(entry.recipe) : [],
        mode: entry.mode || 'match',
        favorite: Boolean(entry.favorite),
        paletteIds: Array.isArray(entry.paletteIds) ? entry.paletteIds.slice() : [],
        createdAt: entry.createdAt || now
      };

      data.swatches.unshift(swatch);
      if (data.swatches.length > 400) {
        // Keep favorites first if trimming old auto-saves
        var favorites = [];
        var regular = [];
        for (var i = 0; i < data.swatches.length; i++) {
          if (data.swatches[i].favorite) favorites.push(data.swatches[i]);
          else regular.push(data.swatches[i]);
        }
        var keepRegular = Math.max(0, 400 - favorites.length);
        data.swatches = favorites.concat(regular.slice(0, keepRegular));
        data.swatches.sort(function (a, b) {
          return String(b.createdAt).localeCompare(String(a.createdAt));
        });
      }

      writeStore(data);
      return clone(swatch);
    },

    deleteSwatches: function (ids) {
      if (!Array.isArray(ids) || !ids.length) return this.getSwatches();
      var idSet = Object.create(null);
      for (var i = 0; i < ids.length; i++) idSet[String(ids[i])] = true;
      var data = readStore();
      data.swatches = data.swatches.filter(function (s) {
        return !idSet[String(s.id)];
      });
      writeStore(data);
      return clone(data.swatches);
    },

    toggleFavorite: function (id) {
      var data = readStore();
      var updated = null;
      for (var i = 0; i < data.swatches.length; i++) {
        if (String(data.swatches[i].id) === String(id)) {
          data.swatches[i].favorite = !data.swatches[i].favorite;
          updated = clone(data.swatches[i]);
          break;
        }
      }
      if (updated) writeStore(data);
      return updated;
    },

    assignSwatchesToPalette: function (ids, paletteId) {
      if (!Array.isArray(ids) || !ids.length || !paletteId) return this.getSwatches();
      var idSet = Object.create(null);
      for (var i = 0; i < ids.length; i++) idSet[String(ids[i])] = true;
      var data = readStore();
      for (var j = 0; j < data.swatches.length; j++) {
        var sw = data.swatches[j];
        if (idSet[String(sw.id)]) {
          if (!Array.isArray(sw.paletteIds)) sw.paletteIds = [];
          if (sw.paletteIds.indexOf(paletteId) === -1) {
            sw.paletteIds.push(paletteId);
          }
        }
      }
      writeStore(data);
      return clone(data.swatches);
    },

    getPalettes: function () {
      return clone(readStore().palettes);
    },

    createPalette: function (name) {
      var cleanName = String(name || '').trim().slice(0, 48);
      if (!cleanName) return null;
      var data = readStore();
      var palette = {
        id: makeId('pal'),
        name: cleanName,
        createdAt: new Date().toISOString()
      };
      data.palettes.push(palette);
      writeStore(data);
      return clone(palette);
    },

    deletePalette: function (id) {
      if (!id) return this.getPalettes();
      var data = readStore();
      data.palettes = data.palettes.filter(function (p) {
        return String(p.id) !== String(id);
      });
      for (var i = 0; i < data.swatches.length; i++) {
        if (Array.isArray(data.swatches[i].paletteIds)) {
          data.swatches[i].paletteIds = data.swatches[i].paletteIds.filter(function (pid) {
            return String(pid) !== String(id);
          });
        }
      }
      writeStore(data);
      return clone(data.palettes);
    },

    getBestScore: function (targetHex) {
      var key = normalizeHex(targetHex);
      if (!key) return null;
      var data = readStore();
      return typeof data.bestByTarget[key] === 'number' ? data.bestByTarget[key] : null;
    },

    recordTargetScore: function (targetHex, score) {
      var key = normalizeHex(targetHex);
      var numeric = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
      var data = readStore();
      var prev = typeof data.bestByTarget[key] === 'number' ? data.bestByTarget[key] : null;
      var isNewBest = prev === null || numeric > prev;
      if (key && isNewBest) {
        data.bestByTarget[key] = numeric;
      }
      data.stats.totalPlayed = (Number(data.stats.totalPlayed) || 0) + 1;
      data.stats.lastPlayedAt = new Date().toISOString();
      if (numeric === 100) {
        data.stats.perfectCount = (Number(data.stats.perfectCount) || 0) + 1;
      }
      writeStore(data);
      var avg = computeAverageFromBestMap(data.bestByTarget);
      return {
        best: key ? data.bestByTarget[key] : numeric,
        isNewBest: isNewBest,
        average: avg,
        playedCount: Object.keys(data.bestByTarget).length
      };
    },

    getOverallAverage: function () {
      var data = readStore();
      return computeAverageFromBestMap(data.bestByTarget);
    },

    getDailyState: function (dateKey) {
      var data = readStore();
      var entry = data.daily[dateKey];
      var scores = [null, null, null];
      if (entry && Array.isArray(entry.scores)) {
        for (var i = 0; i < 3; i++) {
          scores[i] = (typeof entry.scores[i] === 'number' && isFinite(entry.scores[i])) ? entry.scores[i] : null;
        }
      }
      return {
        dateKey: dateKey,
        scores: scores,
        completedCount: scores.filter(function (s) { return s !== null; }).length
      };
    },

    recordDailyScore: function (dateKey, idx, score) {
      if (!dateKey || idx < 0 || idx > 2) return this.getDailyState(dateKey);
      var numeric = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
      var data = readStore();
      if (!data.daily[dateKey] || !Array.isArray(data.daily[dateKey].scores)) {
        data.daily[dateKey] = { scores: [null, null, null] };
      }
      var prev = data.daily[dateKey].scores[idx];
      if (prev === null || typeof prev !== 'number' || numeric > prev) {
        data.daily[dateKey].scores[idx] = numeric;
      }
      writeStore(data);
      return this.getDailyState(dateKey);
    },

    resetAll: function () {
      var clean = defaultData();
      writeStore(clean);
      return clone(clean);
    }
  };

  ns.STORAGE = STORAGE;
})(window.RenkAtolyesi);
