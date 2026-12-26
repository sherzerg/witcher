/* ==========================================================================
   js/cloud.js — Облачная синхронизация прогресса через Supabase (офлайн-безопасно)
   Хранит в таблице public.user_progress только (user_id, discovered_ids, updated_at).
   При входе делает безопасное объединение (union) локального и облачного списков.
   ========================================================================== */

(function () {
  'use strict';

  var TABLE_NAME = 'user_progress';
  var PUSH_DEBOUNCE_MS = 600;
  var SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/dist/umd/supabase.min.js';
  var QR_SDK_URL = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';

  var client = null;
  var sdkPromise = null;
  var qrSdkPromise = null;
  var currentUser = null;
  var syncStatus = 'unconfigured'; // unconfigured | offline-sdk | signed-out | loading | syncing | synced | error
  var syncMessage = '';
  var lastSyncedAt = null;
  var lastRemoteCount = null;
  var pushTimer = null;
  var pendingIds = null;
  var callbacks = {
    getLocalIds: function () { return new Set(); },
    onRemoteMerge: function () {},
    onStateChange: function () {}
  };

  function readConfig() {
    var cfg = window.SUPABASE_CONFIG || {};
    var url = String(cfg.url || '').trim().replace(/\/+$/, '');
    var key = String(cfg.publishableKey || cfg.anonKey || '').trim();
    return { url: url, key: key };
  }

  function isConfigured() {
    var cfg = readConfig();
    return Boolean(cfg.url && cfg.key && /^https:\/\/.+\.supabase\.co$/i.test(cfg.url));
  }

  function notify() {
    callbacks.onStateChange(getState());
  }

  function setStatus(status, message) {
    syncStatus = status;
    syncMessage = message || '';
    notify();
  }

  function getState() {
    return {
      configured: isConfigured(),
      sdkLoaded: Boolean(window.supabase && typeof window.supabase.createClient === 'function'),
      user: currentUser,
      email: currentUser ? (currentUser.email || '') : '',
      status: syncStatus,
      message: syncMessage,
      lastSyncedAt: lastSyncedAt,
      lastRemoteCount: lastRemoteCount
    };
  }

  function formatError(err) {
    if (!err) return 'Неизвестная ошибка';
    var msg = String(err.message || err.error_description || err);
    if (/invalid login|token has expired|invalid.*otp/i.test(msg)) {
      return 'Неверный или просроченный код. Запросите новый.';
    }
    if (/rate limit|too many requests/i.test(msg)) {
      return 'Слишком много попыток. Подождите минуту.';
    }
    if (/network|fetch/i.test(msg)) {
      return 'Нет связи с сервером. Прогресс сохранён локально.';
    }
    if (/permission denied|row-level security/i.test(msg)) {
      return 'Нет доступа к таблице user_progress. Проверьте SQL и RLS.';
    }
    if (/relation .* does not exist/i.test(msg)) {
      return 'Таблица user_progress не найдена. Выполните SQL в Supabase.';
    }
    return msg;
  }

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

  function arraysEqualAsSets(a, b) {
    if (a.length !== b.length) return false;
    var setA = new Set(a);
    for (var i = 0; i < b.length; i += 1) {
      if (!setA.has(b[i])) return false;
    }
    return true;
  }

  async function pullAndMerge() {
    if (!client || !currentUser) return false;

    setStatus('syncing', 'Синхронизация...');
    try {
      var res = await client
        .from(TABLE_NAME)
        .select('discovered_ids, updated_at')
        .eq('user_id', currentUser.id)
        .maybeSingle();

      if (res.error) {
        setStatus('error', formatError(res.error));
        return false;
      }

      var localArr = normalizeIds(Array.from(callbacks.getLocalIds()));
      var remoteArr = res.data ? normalizeIds(res.data.discovered_ids) : [];
      var mergedSet = new Set(localArr);
      var addedFromRemote = 0;

      remoteArr.forEach(function (id) {
        if (!mergedSet.has(id)) {
          mergedSet.add(id);
          addedFromRemote += 1;
        }
      });

      var mergedArr = Array.from(mergedSet);
      if (addedFromRemote > 0) {
        callbacks.onRemoteMerge(mergedArr);
      }

      var needPush = !res.data || !arraysEqualAsSets(mergedArr, remoteArr);
      if (needPush) {
        var nowIso = new Date().toISOString();
        var upsertRes = await client
          .from(TABLE_NAME)
          .upsert({
            user_id: currentUser.id,
            discovered_ids: mergedArr,
            updated_at: nowIso
          }, { onConflict: 'user_id' });

        if (upsertRes.error) {
          setStatus('error', formatError(upsertRes.error));
          return false;
        }
        lastSyncedAt = nowIso;
      } else {
        lastSyncedAt = (res.data && res.data.updated_at) || new Date().toISOString();
      }

      lastRemoteCount = mergedArr.length;
      setStatus('synced', addedFromRemote > 0 ? 'Загружено из облака: +' + addedFromRemote : 'Синхронизировано');
      return true;
    } catch (err) {
      setStatus('error', formatError(err));
      return false;
    }
  }

  async function pushNow(idsArray) {
    if (!client || !currentUser) return false;

    var cleanIds = normalizeIds(idsArray);
    setStatus('syncing', 'Сохранение...');
    try {
      var nowIso = new Date().toISOString();
      var res = await client
        .from(TABLE_NAME)
        .upsert({
          user_id: currentUser.id,
          discovered_ids: cleanIds,
          updated_at: nowIso
        }, { onConflict: 'user_id' });

      if (res.error) {
        setStatus('error', formatError(res.error));
        return false;
      }

      lastSyncedAt = nowIso;
      lastRemoteCount = cleanIds.length;
      setStatus('synced', 'Синхронизировано');
      return true;
    } catch (err) {
      setStatus('error', formatError(err));
      return false;
    }
  }

  function schedulePush(idsSet) {
    if (!client || !currentUser) return;
    pendingIds = Array.from(idsSet);
    if (pushTimer) {
      clearTimeout(pushTimer);
    }
    pushTimer = setTimeout(function () {
      var batch = pendingIds;
      pendingIds = null;
      pushTimer = null;
      if (batch) {
        pushNow(batch);
      }
    }, PUSH_DEBOUNCE_MS);
  }

  async function sendOtp(email) {
    var ready = await ensureClient();
    if (!ready || !client) {
      return { ok: false, error: 'Не удалось подключиться к Supabase.' };
    }
    var cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || cleanEmail.indexOf('@') === -1) {
      return { ok: false, error: 'Введите корректный email.' };
    }

    try {
      var redirectTo = window.location.origin + window.location.pathname;
      var res = await client.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: redirectTo
        }
      });
      if (res.error) {
        return { ok: false, error: formatError(res.error) };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: formatError(err) };
    }
  }

  async function verifyOtp(email, token) {
    var ready = await ensureClient();
    if (!ready || !client) {
      return { ok: false, error: 'Не удалось подключиться к Supabase.' };
    }
    var cleanEmail = String(email || '').trim().toLowerCase();
    var cleanToken = String(token || '').replace(/\s+/g, '');
    if (!cleanEmail || !/^\d{6,8}$/.test(cleanToken)) {
      return { ok: false, error: 'Введите цифровой код из письма.' };
    }

    try {
      var res = await client.auth.verifyOtp({
        email: cleanEmail,
        token: cleanToken,
        type: 'email'
      });
      if (res.error) {
        return { ok: false, error: formatError(res.error) };
      }
      if (res.data && res.data.user) {
        currentUser = res.data.user;
        await pullAndMerge();
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: formatError(err) };
    }
  }

  async function signOut() {
    if (pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
      pendingIds = null;
    }
    if (!client) {
      currentUser = null;
      setStatus(isConfigured() ? 'signed-out' : 'unconfigured', '');
      return;
    }
    try {
      await client.auth.signOut();
    } catch (err) {
      // Локально всё равно выходим
    }
    currentUser = null;
    lastSyncedAt = null;
    lastRemoteCount = null;
    setStatus('signed-out', '');
  }

  function hasStoredSession() {
    try {
      for (var i = 0; i < localStorage.length; i += 1) {
        var key = localStorage.key(i);
        if (key && /^sb-.*-auth-token$/.test(key)) {
          return true;
        }
      }
    } catch (err) {
      return false;
    }
    return false;
  }

  function hasAuthUrlParams() {
    var search = window.location.search || '';
    var hash = window.location.hash || '';
    return /access_token=|code=|token_hash=|type=magiclink|type=email/.test(search + hash);
  }

  function loadSdk() {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      return Promise.resolve(true);
    }
    if (sdkPromise) {
      return sdkPromise;
    }
    sdkPromise = new Promise(function (resolve) {
      var script = document.createElement('script');
      script.src = SDK_URL;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.onload = function () {
        resolve(Boolean(window.supabase && typeof window.supabase.createClient === 'function'));
      };
      script.onerror = function () {
        sdkPromise = null;
        resolve(false);
      };
      document.head.appendChild(script);
    });
    return sdkPromise;
  }

  async function ensureClient() {
    if (client) {
      return true;
    }
    if (!isConfigured()) {
      setStatus('unconfigured', '');
      return false;
    }
    var loaded = await loadSdk();
    if (!loaded) {
      setStatus('offline-sdk', 'Не удалось загрузить библиотеку Supabase.');
      return false;
    }
    var cfg = readConfig();
    client = window.supabase.createClient(cfg.url, cfg.key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });

    client.auth.onAuthStateChange(function (event, session) {
      var nextUser = session && session.user ? session.user : null;
      var prevId = currentUser ? currentUser.id : null;
      var nextId = nextUser ? nextUser.id : null;
      currentUser = nextUser;

      if (event === 'SIGNED_OUT' || !nextUser) {
        lastSyncedAt = null;
        lastRemoteCount = null;
        setStatus('signed-out', '');
      } else if (nextId && nextId !== prevId) {
        setTimeout(function () {
          pullAndMerge();
        }, 0);
      } else {
        notify();
      }
    });

    try {
      var res = await client.auth.getSession();
      var session = res && res.data && res.data.session;
      if (session && session.user) {
        currentUser = session.user;
        pullAndMerge();
      } else {
        setStatus('signed-out', '');
      }
    } catch (err) {
      setStatus('signed-out', '');
    }

    return true;
  }

  function init(options) {
    callbacks = Object.assign(callbacks, options || {});

    if (!isConfigured()) {
      setStatus('unconfigured', '');
      return;
    }

    setStatus('signed-out', '');

    // Грузим SDK в фоне только если пользователь уже входил или вернулся по ссылке из письма.
    // Для остальных посетителей карта открывается мгновенно без запросов к jsDelivr.
    if (hasStoredSession() || hasAuthUrlParams()) {
      setTimeout(function () {
        ensureClient();
      }, 0);
    }
  }

  function loadQrSdk() {
    if (typeof window.qrcode === 'function') {
      return Promise.resolve(true);
    }
    if (qrSdkPromise) {
      return qrSdkPromise;
    }
    qrSdkPromise = new Promise(function (resolve) {
      var script = document.createElement('script');
      script.src = QR_SDK_URL;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.onload = function () {
        resolve(typeof window.qrcode === 'function');
      };
      script.onerror = function () {
        qrSdkPromise = null;
        resolve(false);
      };
      document.head.appendChild(script);
    });
    return qrSdkPromise;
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

  async function renderQrInto(container, text) {
    if (!container) return { ok: false, error: 'Контейнер не найден.' };
    var loaded = await loadQrSdk();
    if (!loaded || typeof window.qrcode !== 'function') {
      return { ok: false, error: 'Не удалось загрузить генератор QR. Скопируйте ссылку вручную.' };
    }
    try {
      var qr = window.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      var svgMarkup = qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
      container.innerHTML = svgMarkup;
      return { ok: true };
    } catch (err) {
      return { ok: false, error: 'Слишком длинная ссылка для QR-кода. Используйте копирование.' };
    }
  }

  window.CloudSync = {
    init: init,
    ensureClient: ensureClient,
    getState: getState,
    isConfigured: isConfigured,
    sendOtp: sendOtp,
    verifyOtp: verifyOtp,
    signOut: signOut,
    pullAndMerge: pullAndMerge,
    schedulePush: schedulePush,
    buildShareUrl: buildShareUrl,
    parseShareHash: parseShareHash,
    clearShareHash: clearShareHash,
    renderQrInto: renderQrInto
  };
})();
