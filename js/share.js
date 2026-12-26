/* ==========================================================================
   js/share.js — Перенос прогресса между устройствами по короткой ссылке и QR-коду
   Работает полностью локально (без серверов и регистрации):
   кодирует открытые id в компактный #sync=... и рисует QR через js/vendor/qrcode.min.js.
   ========================================================================== */

(function () {
  'use strict';

  function normalizeIds(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = new Set();
    var result = [];
    for (var i = 0; i < arr.length; i += 1) {
      var item = arr[i];
      if (typeof item === 'string' && item && !seen.has(item)) {
        seen.add(item);
        result.push(item);
      }
    }
    return result;
  }

  function bytesToBase64Url(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function base64UrlToBytes(str) {
    var padded = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    while (padded.length % 4 !== 0) {
      padded += '=';
    }
    var bin = atob(padded);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  function buildShareUrl(places, discoveredIds) {
    var list = Array.isArray(places) ? places : [];
    var ids = discoveredIds instanceof Set ? discoveredIds : new Set(discoveredIds || []);
    var base = window.location.origin + window.location.pathname;
    if (list.length === 0 || ids.size === 0) {
      return base;
    }

    var sortedIds = list.map(function (p) { return p.id; }).sort();
    var matchedIndices = [];
    for (var i = 0; i < sortedIds.length; i += 1) {
      if (ids.has(sortedIds[i])) {
        matchedIndices.push(i);
      }
    }
    if (matchedIndices.length === 0) {
      return base;
    }

    // Короткий формат (список индексов) для небольшого числа мест
    var sparseToken = 's1.' + matchedIndices.map(function (idx) { return idx.toString(36); }).join(',');

    // Компактная битовая маска для большого числа мест (<= ~255 символов на 1506 точек)
    var byteLen = Math.ceil(sortedIds.length / 8);
    var bytes = new Uint8Array(byteLen);
    var lastNonZero = 0;
    for (var j = 0; j < matchedIndices.length; j += 1) {
      var idx = matchedIndices[j];
      var bIdx = Math.floor(idx / 8);
      bytes[bIdx] |= (1 << (idx % 8));
      if (bIdx > lastNonZero) {
        lastNonZero = bIdx;
      }
    }
    var trimmed = bytes.slice(0, lastNonZero + 1);
    var bitToken = 'b1.' + bytesToBase64Url(trimmed);

    var token = sparseToken.length <= bitToken.length ? sparseToken : bitToken;
    return base + '#sync=' + token;
  }

  function parseShareHash(places) {
    var hash = window.location.hash || '';
    var match = hash.match(/[#&]sync=([a-z0-9._,-]+)/i);
    if (!match) {
      return null;
    }
    var token = match[1];
    var list = Array.isArray(places) ? places : [];
    if (list.length === 0) {
      return null;
    }
    var sortedIds = list.map(function (p) { return p.id; }).sort();
    var decoded = [];

    try {
      if (token.indexOf('s1.') === 0) {
        var rawParts = token.slice(3).split(',');
        for (var i = 0; i < rawParts.length; i += 1) {
          var part = rawParts[i];
          if (!part) continue;
          var idx = parseInt(part, 36);
          if (Number.isInteger(idx) && idx >= 0 && idx < sortedIds.length) {
            decoded.push(sortedIds[idx]);
          }
        }
      } else if (token.indexOf('b1.') === 0) {
        var bytes = base64UrlToBytes(token.slice(3));
        for (var b = 0; b < bytes.length; b += 1) {
          var val = bytes[b];
          if (val === 0) continue;
          for (var bit = 0; bit < 8; bit += 1) {
            if (val & (1 << bit)) {
              var pIdx = b * 8 + bit;
              if (pIdx < sortedIds.length) {
                decoded.push(sortedIds[pIdx]);
              }
            }
          }
        }
      } else {
        return null;
      }
    } catch (err) {
      return null;
    }

    return normalizeIds(decoded);
  }

  function clearShareHash() {
    try {
      var hash = window.location.hash || '';
      if (!/[#&]sync=/i.test(hash)) return;
      var cleanUrl = window.location.pathname + window.location.search;
      window.history.replaceState(null, '', cleanUrl);
    } catch (err) {
      // Игнорируем ограничения истории браузера
    }
  }

  function renderQrInto(container, text) {
    if (!container) return { ok: false, error: 'Контейнер не найден.' };
    if (typeof window.qrcode !== 'function') {
      return { ok: false, error: 'Генератор QR не загружен. Скопируйте ссылку вручную.' };
    }
    try {
      var qr = window.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      container.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: 'Слишком длинная ссылка для QR-кода. Используйте копирование.' };
    }
  }

  window.ProgressShare = {
    buildShareUrl: buildShareUrl,
    parseShareHash: parseShareHash,
    clearShareHash: clearShareHash,
    renderQrInto: renderQrInto
  };
})();
