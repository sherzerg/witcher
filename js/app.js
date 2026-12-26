/* ==========================================================================
   js/app.js — Загрузка данных, состояние в localStorage, фильтры, карточка
   ========================================================================== */

(function () {
  'use strict';

  var STORAGE_KEY = 'spb_witcher_discovered';

  var TIERS = [
    { id: 'famous', label: 'Известные', iconKey: 'unknownFamous' },
    { id: 'standard', label: 'Интересные', iconKey: 'unknownStandard' },
    { id: 'unusual', label: 'Неординарные', iconKey: 'unknownUnusual' }
  ];

  var CATEGORIES = [
    { id: 'architecture', label: 'Архитектура' },
    { id: 'viewpoint', label: 'Смотровые' },
    { id: 'history', label: 'История' },
    { id: 'nature', label: 'Природа' },
    { id: 'art', label: 'Арт' }
  ];

  var CATEGORY_LABEL_MAP = {};
  CATEGORIES.forEach(function (cat) {
    CATEGORY_LABEL_MAP[cat.id] = cat.label;
  });

  // Соответствие русских названий районов каноническим id
  // Позволяет без правки кода подменить districts.geojson выгрузкой из Overpass Turbo
  var DISTRICT_NAME_TO_ID = {
    'адмиралтейский': 'admiralteysky',
    'василеостровский': 'vasileostrovsky',
    'выборгский': 'vyborgsky',
    'калининский': 'kalininsky',
    'кировский': 'kirovsky',
    'колпинский': 'kolpinsky',
    'красногвардейский': 'krasnogvardeysky',
    'красносельский': 'krasnoselsky',
    'кронштадтский': 'kronshtadtsky',
    'курортный': 'kurortny',
    'московский': 'moskovsky',
    'невский': 'nevsky',
    'петроградский': 'petrogradsky',
    'петродворцовый': 'petrodvortsovy',
    'приморский': 'primorsky',
    'пушкинский': 'pushkinsky',
    'фрунзенский': 'frunzensky',
    'центральный': 'tsentralny'
  };

  // Единое состояние приложения
  var state = {
    districts: [],
    districtNameById: {},
    places: [],
    metroStations: [],
    railStations: [],
    ports: [],
    discoveredIds: new Set(),
    selectedDistrictId: null,
    lastSelectedDistrictId: null,
    activeTiers: new Set(TIERS.map(function (t) { return t.id; })),
    activeCategories: new Set(CATEGORIES.map(function (c) { return c.id; })),
    hideDiscovered: false,
    showMetro: true,
    showRail: true,
    showPorts: true,
    markerScale: 1.2,
    activePlaceId: null,
    lastRandomPlaceId: null,
    bannerTimer: null,
    trophyBannerTimer: null,
    achievementsResult: null,
    unlockedAchievementIds: new Set(),
    rewardsTab: 'all',
    selectedTitle: null,
    selectedTitleIcon: null,
    activeMapTheme: 'parchment'
  };

  // Ссылки на элементы DOM
  var dom = {};

  function cacheDom() {
    dom.hud = document.getElementById('hud');
    dom.hudToggle = document.getElementById('hud-toggle');
    dom.btnCloseHud = document.getElementById('btn-close-hud');
    dom.map = document.getElementById('map');
    dom.progressText = document.getElementById('progress-text');
    dom.progressBar = document.getElementById('progress-bar');
    dom.progressFill = document.getElementById('progress-fill');
    dom.hudRankSeal = document.getElementById('hud-rank-seal');
    dom.hudRankLabel = document.getElementById('hud-rank-label');
    dom.btnRewards = document.getElementById('btn-rewards');
    dom.districtList = document.getElementById('district-list');
    dom.btnAllCity = document.getElementById('btn-all-city');
    dom.btnQuickCity = document.getElementById('btn-quick-city');
    dom.btnQuickDistrict = document.getElementById('btn-quick-district');
    dom.btnLocate = document.getElementById('btn-locate');
    dom.btnWitcherSense = document.getElementById('btn-witcher-sense');
    dom.btnRandomPlace = document.getElementById('btn-random-place');
    dom.tierFilters = document.getElementById('tier-filters');
    dom.categoryFilters = document.getElementById('category-filters');
    dom.filterHideDiscovered = document.getElementById('filter-hide-discovered');
    dom.filterShowMetro = document.getElementById('filter-show-metro');
    dom.filterShowRail = document.getElementById('filter-show-rail');
    dom.filterShowPorts = document.getElementById('filter-show-ports');
    dom.btnSound = document.getElementById('btn-sound');
    dom.btnCloud = document.getElementById('btn-cloud');
    dom.cloudModal = document.getElementById('cloud-modal');
    dom.cloudModalBackdrop = document.getElementById('cloud-modal-backdrop');
    dom.btnCloseCloud = document.getElementById('btn-close-cloud');
    dom.cloudUnconfigured = document.getElementById('cloud-unconfigured');
    dom.cloudLoginForm = document.getElementById('cloud-login-form');
    dom.cloudEmail = document.getElementById('cloud-email');
    dom.btnCloudSend = document.getElementById('btn-cloud-send');
    dom.cloudOtpForm = document.getElementById('cloud-otp-form');
    dom.cloudOtpEmail = document.getElementById('cloud-otp-email');
    dom.cloudOtpInput = document.getElementById('cloud-otp-input');
    dom.btnCloudVerify = document.getElementById('btn-cloud-verify');
    dom.btnCloudChangeEmail = document.getElementById('btn-cloud-change-email');
    dom.cloudAccount = document.getElementById('cloud-account');
    dom.cloudAccountEmail = document.getElementById('cloud-account-email');
    dom.cloudSyncStatus = document.getElementById('cloud-sync-status');
    dom.cloudRemoteCount = document.getElementById('cloud-remote-count');
    dom.btnCloudSyncNow = document.getElementById('btn-cloud-sync-now');
    dom.btnCloudLogout = document.getElementById('btn-cloud-logout');
    dom.btnCloudShare = document.getElementById('btn-cloud-share');
    dom.cloudSharePanel = document.getElementById('cloud-share-panel');
    dom.cloudShareUrl = document.getElementById('cloud-share-url');
    dom.btnCloudCopy = document.getElementById('btn-cloud-copy');
    dom.cloudQrBox = document.getElementById('cloud-qr-box');
    dom.cloudMessage = document.getElementById('cloud-message');
    dom.banner = document.getElementById('discovery-banner');
    dom.placeCard = document.getElementById('place-card');
    dom.btnCloseCard = document.getElementById('btn-close-card');
    dom.cardTitle = document.getElementById('card-title');
    dom.cardSubtitle = document.getElementById('card-subtitle');
    dom.cardImage = document.getElementById('card-image');
    dom.cardImageFallback = document.getElementById('card-image-fallback');
    dom.cardFallbackIcon = document.getElementById('card-fallback-icon');
    dom.cardQuote = document.getElementById('card-quote');
    dom.cardDescription = document.getElementById('card-description');
    dom.btnToggleVisited = document.getElementById('btn-toggle-visited');
    dom.btnRoute = document.getElementById('btn-route');
    dom.rewardsModal = document.getElementById('rewards-modal');
    dom.rewardsModalBackdrop = document.getElementById('rewards-modal-backdrop');
    dom.btnCloseRewards = document.getElementById('btn-close-rewards');
    dom.rewardsProgressText = document.getElementById('rewards-progress-text');
    dom.rewardsActiveTitle = document.getElementById('rewards-active-title');
    dom.rewardsProgressBar = document.getElementById('rewards-progress-bar');
    dom.rewardsProgressFill = document.getElementById('rewards-progress-fill');
    dom.rewardsTabs = document.getElementById('rewards-tabs');
    dom.rewardsThemes = document.getElementById('rewards-themes');
    dom.rewardsGrid = document.getElementById('rewards-grid');
  }

  // В localStorage хранится строго массив открытых id
  function loadDiscoveredIds() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return new Set();
      }
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return new Set();
      }
      return new Set(parsed.filter(function (id) { return typeof id === 'string'; }));
    } catch (err) {
      return new Set();
    }
  }

  var cloudStep = 'email'; // email | otp
  var cloudPendingEmail = '';

  function setCloudMessage(text, isError) {
    if (!dom.cloudMessage) return;
    if (!text) {
      dom.cloudMessage.hidden = true;
      dom.cloudMessage.textContent = '';
      dom.cloudMessage.classList.remove('is-error');
      return;
    }
    dom.cloudMessage.textContent = text;
    dom.cloudMessage.classList.toggle('is-error', Boolean(isError));
    dom.cloudMessage.hidden = false;
  }

  function renderCloudUI(cloudState) {
    var st = cloudState || (window.CloudSync ? window.CloudSync.getState() : null);
    if (!st) return;

    if (dom.btnCloud) {
      var isSignedIn = Boolean(st.user);
      dom.btnCloud.classList.toggle('is-cloud-synced', isSignedIn && st.status === 'synced');
      if (isSignedIn) {
        dom.btnCloud.textContent = st.status === 'syncing' ? 'СИНХР...' : 'ОБЛАКО ✓';
        dom.btnCloud.title = 'Облако: ' + st.email + (st.message ? ' — ' + st.message : '');
      } else {
        dom.btnCloud.textContent = 'ОБЛАКО';
        dom.btnCloud.title = st.configured
          ? 'Войти для синхронизации прогресса'
          : 'Облачное сохранение не настроено';
      }
    }

    if (!dom.cloudModal) return;

    if (!st.configured) {
      dom.cloudUnconfigured.hidden = false;
      dom.cloudLoginForm.hidden = true;
      dom.cloudOtpForm.hidden = true;
      dom.cloudAccount.hidden = true;
      setCloudMessage('', false);
      return;
    }

    if (st.status === 'offline-sdk') {
      dom.cloudUnconfigured.hidden = true;
      dom.cloudLoginForm.hidden = true;
      dom.cloudOtpForm.hidden = true;
      dom.cloudAccount.hidden = true;
      setCloudMessage(st.message || 'Нет подключения к Supabase.', true);
      return;
    }

    dom.cloudUnconfigured.hidden = true;

    if (st.user) {
      dom.cloudLoginForm.hidden = true;
      dom.cloudOtpForm.hidden = true;
      dom.cloudAccount.hidden = false;
      dom.cloudAccountEmail.textContent = st.email || '—';

      var statusText = 'Ожидание';
      if (st.status === 'syncing') statusText = 'Синхронизация...';
      else if (st.status === 'synced') statusText = st.message || 'Синхронизировано';
      else if (st.status === 'error') statusText = 'Ошибка синхронизации';
      dom.cloudSyncStatus.textContent = statusText;

      dom.cloudRemoteCount.textContent = st.lastRemoteCount !== null
        ? st.lastRemoteCount + ' / ' + state.places.length
        : '—';

      if (st.status === 'error' && st.message) {
        setCloudMessage(st.message, true);
      } else if (st.status === 'synced' && st.message && st.message !== 'Синхронизировано') {
        setCloudMessage(st.message, false);
      } else {
        setCloudMessage('', false);
      }
    } else {
      dom.cloudAccount.hidden = true;
      if (cloudStep === 'otp') {
        dom.cloudLoginForm.hidden = true;
        dom.cloudOtpForm.hidden = false;
        dom.cloudOtpEmail.textContent = cloudPendingEmail;
      } else {
        dom.cloudLoginForm.hidden = false;
        dom.cloudOtpForm.hidden = true;
      }
    }
  }

  function openCloudModal() {
    if (!dom.cloudModal) return;
    closeMobileHud();
    if (window.CloudSync && window.CloudSync.ensureClient) {
      window.CloudSync.ensureClient();
    }
    if (!window.CloudSync || !window.CloudSync.getState().user) {
      setCloudMessage('', false);
    }
    if (dom.cloudSharePanel && !dom.cloudSharePanel.hidden) {
      refreshShareLinkAndQr();
    }
    renderCloudUI();
    dom.cloudModal.hidden = false;
    dom.cloudModal.setAttribute('aria-hidden', 'false');
  }

  function refreshShareLinkAndQr() {
    if (!window.CloudSync || !dom.cloudSharePanel || !dom.cloudShareUrl || !dom.cloudQrBox) return;
    if (state.discoveredIds.size === 0) {
      dom.cloudSharePanel.hidden = true;
      setCloudMessage('Сначала отметьте хотя бы одно место, чтобы создать ссылку и QR-код.', false);
      return;
    }
    var url = window.CloudSync.buildShareUrl(state.places, state.discoveredIds);
    dom.cloudShareUrl.value = url;
    dom.cloudSharePanel.hidden = false;
    dom.cloudQrBox.textContent = 'Генерируем QR...';
    window.CloudSync.renderQrInto(dom.cloudQrBox, url).then(function (res) {
      if (!res.ok) {
        dom.cloudQrBox.textContent = res.error || 'QR недоступен';
      }
    });
  }

  function importShareHashIfPresent() {
    if (!window.CloudSync || !window.CloudSync.parseShareHash) return;
    var incomingIds = window.CloudSync.parseShareHash(state.places);
    if (!incomingIds) return;

    window.CloudSync.clearShareHash();
    var added = 0;
    incomingIds.forEach(function (id) {
      if (!state.discoveredIds.has(id)) {
        state.discoveredIds.add(id);
        added += 1;
      }
    });

    if (added > 0) {
      saveDiscoveredIds();
      if (window.CloudSync.schedulePush) {
        window.CloudSync.schedulePush(state.discoveredIds);
      }
      refreshView({ announceRewards: false });
      showBanner('ИЗ ССЫЛКИ ДОБАВЛЕНО: +' + added, 3000);
    } else {
      showBanner('ВСЕ МЕСТА ИЗ ССЫЛКИ УЖЕ ОТКРЫТЫ', 2600);
    }
  }

  function closeCloudModal() {
    if (!dom.cloudModal) return;
    dom.cloudModal.hidden = true;
    dom.cloudModal.setAttribute('aria-hidden', 'true');
  }

  function saveDiscoveredIds() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(state.discoveredIds)));
    } catch (err) {
      // Игнорируем ограничения приватного режима браузера
    }
  }

  // Нормализация района для совместимости с сырым GeoJSON из Overpass Turbo
  function normalizeDistrictFeature(feature) {
    var props = feature.properties || {};
    var rawName = String(props.name || props['name:ru'] || '').trim();
    var shortName = rawName.replace(/\s+район$/i, '').trim();
    var normalizedId = props.id || DISTRICT_NAME_TO_ID[shortName.toLowerCase()] || shortName.toLowerCase();

    return {
      type: feature.type,
      geometry: feature.geometry,
      properties: Object.assign({}, props, {
        id: normalizedId,
        name: shortName || normalizedId
      })
    };
  }

  // Автоматический пересчёт всех счётчиков из связки places.json + discoveredIds
  function computeStats() {
    var perDistrict = {};
    var total = state.places.length;
    var discovered = 0;

    state.districts.forEach(function (d) {
      perDistrict[d.id] = { discovered: 0, total: 0 };
    });

    state.places.forEach(function (place) {
      if (!perDistrict[place.district]) {
        perDistrict[place.district] = { discovered: 0, total: 0 };
      }
      perDistrict[place.district].total += 1;

      if (state.discoveredIds.has(place.id)) {
        perDistrict[place.district].discovered += 1;
        discovered += 1;
      }
    });

    return {
      total: total,
      discovered: discovered,
      perDistrict: perDistrict
    };
  }

  function getFilteredPlaces() {
    return state.places.filter(function (place) {
      if (state.selectedDistrictId && place.district !== state.selectedDistrictId) {
        return false;
      }
      if (!state.activeTiers.has(place.tier || 'standard')) {
        return false;
      }
      if (!state.activeCategories.has(place.category)) {
        return false;
      }
      if (state.hideDiscovered && state.discoveredIds.has(place.id)) {
        return false;
      }
      return true;
    });
  }

  function renderTierFilters() {
    if (!dom.tierFilters) {
      return;
    }
    dom.tierFilters.innerHTML = '';

    TIERS.forEach(function (tier) {
      var label = document.createElement('label');
      label.className = 'checkbox-row';

      var input = document.createElement('input');
      input.type = 'checkbox';
      input.className = 'sys-checkbox';
      input.value = tier.id;
      input.checked = state.activeTiers.has(tier.id);

      input.addEventListener('change', function () {
        if (input.checked) {
          state.activeTiers.add(tier.id);
        } else {
          state.activeTiers.delete(tier.id);
        }
        updateMapMarkers();
      });

      var iconWrap = document.createElement('span');
      iconWrap.className = 'tier-icon';
      iconWrap.innerHTML = window.MapIcons[tier.iconKey] || '';

      var text = document.createElement('span');
      text.className = 'checkbox-label';
      text.textContent = tier.label;

      label.appendChild(input);
      label.appendChild(iconWrap);
      label.appendChild(text);
      dom.tierFilters.appendChild(label);
    });
  }

  function renderCategoryFilters() {
    dom.categoryFilters.innerHTML = '';

    CATEGORIES.forEach(function (cat) {
      var label = document.createElement('label');
      label.className = 'checkbox-row';

      var input = document.createElement('input');
      input.type = 'checkbox';
      input.className = 'sys-checkbox';
      input.value = cat.id;
      input.checked = state.activeCategories.has(cat.id);

      input.addEventListener('change', function () {
        if (input.checked) {
          state.activeCategories.add(cat.id);
        } else {
          state.activeCategories.delete(cat.id);
        }
        updateMapMarkers();
      });

      var iconWrap = document.createElement('span');
      iconWrap.className = 'cat-icon';
      iconWrap.innerHTML = window.MapIcons[cat.id] || '';

      var text = document.createElement('span');
      text.className = 'checkbox-label';
      text.textContent = cat.label;

      label.appendChild(input);
      label.appendChild(iconWrap);
      label.appendChild(text);
      dom.categoryFilters.appendChild(label);
    });
  }

  function renderHud(stats) {
    var percent = stats.total > 0 ? Math.round((stats.discovered / stats.total) * 100) : 0;
    dom.progressText.textContent = stats.discovered + ' / ' + stats.total;
    dom.progressFill.style.width = percent + '%';
    dom.progressBar.setAttribute('aria-valuenow', String(percent));

    dom.districtList.innerHTML = '';

    state.districts.forEach(function (district) {
      var stat = stats.perDistrict[district.id] || { discovered: 0, total: 0 };
      var isCleared = stat.total > 0 && stat.discovered === stat.total;
      var isSelected = district.id === state.selectedDistrictId;

      var li = document.createElement('li');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'district-item';
      if (isSelected) {
        btn.classList.add('is-selected');
      }
      if (isCleared) {
        btn.classList.add('is-cleared');
      }

      var nameSpan = document.createElement('span');
      nameSpan.className = 'district-item__name';
      nameSpan.textContent = district.name + (isCleared ? ' ✓' : '');

      var countSpan = document.createElement('span');
      countSpan.className = 'district-item__count';
      countSpan.textContent = stat.discovered + ' / ' + stat.total;

      btn.appendChild(nameSpan);
      btn.appendChild(countSpan);

      btn.addEventListener('click', function () {
        selectDistrict(district.id);
      });

      li.appendChild(btn);
      dom.districtList.appendChild(li);
    });
  }

  function updateSoundButton() {
    var enabled = window.SoundFX.isEnabled();
    dom.btnSound.innerHTML = enabled ? window.MapIcons.soundOn : window.MapIcons.soundOff;
    dom.btnSound.setAttribute('aria-pressed', String(enabled));
    dom.btnSound.title = enabled ? 'Звук включён' : 'Звук выключен';
  }

  function updateMapMarkers() {
    var filtered = getFilteredPlaces();
    window.SpbMap.renderPlaces(filtered, state.discoveredIds);
  }

  function updateQuickNavButtons() {
    if (dom.btnQuickCity) {
      dom.btnQuickCity.classList.toggle('is-visited', !state.selectedDistrictId);
    }
    if (dom.btnQuickDistrict) {
      var targetId = state.selectedDistrictId || state.lastSelectedDistrictId;
      if (targetId) {
        dom.btnQuickDistrict.disabled = false;
        dom.btnQuickDistrict.classList.toggle('is-visited', Boolean(state.selectedDistrictId));
        dom.btnQuickDistrict.title = 'Масштаб района: ' + (state.districtNameById[targetId] || targetId);
      } else {
        dom.btnQuickDistrict.disabled = true;
        dom.btnQuickDistrict.classList.remove('is-visited');
        dom.btnQuickDistrict.title = 'Сначала выберите район на карте или в списке';
      }
    }
  }

  function refreshView(options) {
    var stats = computeStats();
    renderHud(stats);
    updateAchievements(stats, Boolean(options && options.announceRewards));
    updateQuickNavButtons();
    window.SpbMap.updateDistrictStyles(stats.perDistrict, state.selectedDistrictId);
    updateMapMarkers();
    if (state.activePlaceId) {
      updateVisitedButtonState(state.activePlaceId);
    }
  }

  function getActiveTitleDisplay(res) {
    if (state.selectedTitle && res) {
      var stillUnlocked = res.items.some(function (item) {
        return item.unlocked && item.rewardTitle === state.selectedTitle;
      });
      if (stillUnlocked) {
        return {
          title: state.selectedTitle,
          icon: state.selectedTitleIcon || res.defaultIcon
        };
      }
      state.selectedTitle = null;
      state.selectedTitleIcon = null;
    }
    return {
      title: res ? res.defaultTitle : 'Новичок',
      icon: res ? res.defaultIcon : ''
    };
  }

  function applyMapTheme(themeId) {
    var res = state.achievementsResult;
    if (themeId !== 'parchment' && (!res || !res.unlockedThemes[themeId])) {
      themeId = 'parchment';
    }
    state.activeMapTheme = themeId;
    if (window.SpbMap && window.SpbMap.setMapTheme) {
      window.SpbMap.setMapTheme(themeId);
    }
    updateThemeButtons();
  }

  function updateThemeButtons() {
    if (!dom.rewardsThemes) {
      return;
    }
    var res = state.achievementsResult;
    var buttons = dom.rewardsThemes.querySelectorAll('[data-map-theme]');
    buttons.forEach(function (btn) {
      var themeId = btn.getAttribute('data-map-theme');
      var unlocked = themeId === 'parchment' || Boolean(res && res.unlockedThemes[themeId]);
      btn.disabled = !unlocked;
      btn.classList.toggle('is-visited', state.activeMapTheme === themeId);
    });
  }

  function renderRewardsModal() {
    var res = state.achievementsResult;
    if (!res || !dom.rewardsGrid) {
      return;
    }

    var pct = res.totalCount > 0 ? Math.round((res.unlockedCount / res.totalCount) * 100) : 0;
    var activeDisplay = getActiveTitleDisplay(res);

    if (dom.rewardsProgressText) {
      dom.rewardsProgressText.textContent = 'ОТКРЫТО: ' + res.unlockedCount + ' / ' + res.totalCount;
    }
    if (dom.rewardsActiveTitle) {
      dom.rewardsActiveTitle.textContent = 'ТИТУЛ: ' + activeDisplay.title.toUpperCase();
    }
    if (dom.rewardsProgressFill) {
      dom.rewardsProgressFill.style.width = pct + '%';
    }
    if (dom.rewardsProgressBar) {
      dom.rewardsProgressBar.setAttribute('aria-valuenow', String(pct));
    }

    updateThemeButtons();

    var filtered = res.items.filter(function (item) {
      if (state.rewardsTab === 'unlocked') return item.unlocked;
      if (state.rewardsTab === 'locked') return !item.unlocked;
      if (state.rewardsTab === 'contract') return item.group === 'contract';
      return true;
    });

    dom.rewardsGrid.innerHTML = '';

    if (filtered.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'rewards-empty';
      empty.textContent = 'В этой вкладке пока нет наград.';
      dom.rewardsGrid.appendChild(empty);
      return;
    }

    filtered.forEach(function (item) {
      var card = document.createElement('article');
      card.className = 'reward-card' + (item.unlocked ? ' is-unlocked' : '');

      var top = document.createElement('div');
      top.className = 'reward-card__top';

      var iconBox = document.createElement('div');
      iconBox.className = 'reward-card__icon';
      iconBox.innerHTML = item.icon;

      var head = document.createElement('div');
      head.className = 'reward-card__head';

      var titleRow = document.createElement('div');
      titleRow.className = 'reward-card__title-row';

      var h3 = document.createElement('h3');
      h3.className = 'reward-card__title';
      h3.textContent = item.title;

      var grp = document.createElement('span');
      grp.className = 'reward-card__group';
      grp.textContent = item.unlocked ? item.groupLabel + ' ✓' : item.groupLabel;

      titleRow.appendChild(h3);
      titleRow.appendChild(grp);

      var cond = document.createElement('p');
      cond.className = 'reward-card__cond';
      cond.textContent = item.conditionText;

      head.appendChild(titleRow);
      head.appendChild(cond);
      top.appendChild(iconBox);
      top.appendChild(head);

      var progRow = document.createElement('div');
      progRow.className = 'reward-card__prog-row';

      var bar = document.createElement('div');
      bar.className = 'reward-card__bar';
      var fill = document.createElement('div');
      fill.className = 'reward-card__bar-fill';
      fill.style.width = item.percent + '%';
      bar.appendChild(fill);

      var ratio = document.createElement('span');
      ratio.className = 'reward-card__ratio';
      ratio.textContent = item.current + ' / ' + item.target;

      progRow.appendChild(bar);
      progRow.appendChild(ratio);

      var footer = document.createElement('div');
      footer.className = 'reward-card__footer';

      var rewardText = document.createElement('span');
      rewardText.className = 'reward-card__reward';
      rewardText.textContent = 'Награда: ' + item.rewardLabel;
      footer.appendChild(rewardText);

      if (item.unlocked && item.rewardFeature === 'witcherSense') {
        var senseBtn = document.createElement('button');
        senseBtn.type = 'button';
        senseBtn.className = 'sys-btn sys-btn--mini';
        senseBtn.textContent = 'ЧУТЬЁ';
        senseBtn.addEventListener('click', function () {
          closeRewardsModal();
          activateWitcherSense();
        });
        footer.appendChild(senseBtn);
      } else if (item.unlocked && item.rewardTheme) {
        var themeBtn = document.createElement('button');
        themeBtn.type = 'button';
        var isCurrentTheme = state.activeMapTheme === item.rewardTheme;
        themeBtn.className = 'sys-btn sys-btn--mini' + (isCurrentTheme ? ' is-visited' : '');
        themeBtn.textContent = isCurrentTheme ? 'АКТИВНО' : 'СТИЛЬ';
        themeBtn.addEventListener('click', function () {
          applyMapTheme(isCurrentTheme ? 'parchment' : item.rewardTheme);
          renderRewardsModal();
        });
        footer.appendChild(themeBtn);
      } else if (item.unlocked && item.rewardTitle) {
        var titleBtn = document.createElement('button');
        titleBtn.type = 'button';
        var isEquipped = activeDisplay.title === item.rewardTitle;
        titleBtn.className = 'sys-btn sys-btn--mini' + (isEquipped ? ' is-visited' : '');
        titleBtn.textContent = isEquipped ? 'НАДЕТ' : 'ТИТУЛ';
        titleBtn.addEventListener('click', function () {
          state.selectedTitle = item.rewardTitle;
          state.selectedTitleIcon = item.icon;
          updateAchievements(computeStats(), false);
        });
        footer.appendChild(titleBtn);
      }

      card.appendChild(top);
      card.appendChild(progRow);
      card.appendChild(footer);
      dom.rewardsGrid.appendChild(card);
    });
  }

  function updateAchievements(stats, announceNew) {
    if (!window.Achievements) {
      return;
    }
    var prevIds = state.unlockedAchievementIds;
    var res = window.Achievements.evaluateAll(state.places, state.discoveredIds, stats);
    var newlyUnlocked = announceNew ? window.Achievements.diffNewlyUnlocked(prevIds, res) : [];

    state.achievementsResult = res;
    state.unlockedAchievementIds = res.unlockedIds;

    if (!res.unlockedThemes[state.activeMapTheme]) {
      applyMapTheme('parchment');
    }

    var activeDisplay = getActiveTitleDisplay(res);
    if (dom.hudRankSeal) {
      dom.hudRankSeal.innerHTML = activeDisplay.icon;
    }
    if (dom.hudRankLabel) {
      dom.hudRankLabel.textContent = activeDisplay.title;
      dom.hudRankLabel.title = 'Текущий титул: ' + activeDisplay.title;
    }
    if (dom.btnRewards) {
      dom.btnRewards.textContent = 'НАГРАДЫ ' + res.unlockedCount + '/' + res.totalCount;
    }
    if (dom.hud) {
      dom.hud.classList.toggle('is-legend', Boolean(res.isLegend));
    }
    if (dom.btnWitcherSense) {
      dom.btnWitcherSense.hidden = !res.hasWitcherSense;
    }

    if (dom.rewardsModal && !dom.rewardsModal.hidden) {
      renderRewardsModal();
    }

    if (newlyUnlocked.length > 0) {
      if (state.trophyBannerTimer) {
        clearTimeout(state.trophyBannerTimer);
      }
      var first = newlyUnlocked[0];
      var extra = newlyUnlocked.length > 1 ? ' (+' + (newlyUnlocked.length - 1) + ')' : '';
      state.trophyBannerTimer = setTimeout(function () {
        showBanner('ПОЛУЧЕН ТРОФЕЙ: ' + first.title.toUpperCase() + extra, 3000);
        state.trophyBannerTimer = null;
      }, 2650);
    }
  }

  function openRewardsModal() {
    if (!dom.rewardsModal) {
      return;
    }
    closeMobileHud();
    renderRewardsModal();
    dom.rewardsModal.hidden = false;
    dom.rewardsModal.setAttribute('aria-hidden', 'false');
  }

  function closeRewardsModal() {
    if (!dom.rewardsModal) {
      return;
    }
    dom.rewardsModal.hidden = true;
    dom.rewardsModal.setAttribute('aria-hidden', 'true');
  }

  function activateWitcherSense() {
    if (!state.achievementsResult || !state.achievementsResult.hasWitcherSense) {
      return;
    }
    if (window.SpbMap && window.SpbMap.pulseWitcherSense) {
      window.SpbMap.pulseWitcherSense();
    }
    showBanner('ВЕДЬМАЧЬЕ ЧУТЬЁ: НЕОРДИНАРНЫЕ МЕСТА', 2400);
  }

  function selectDistrict(districtId) {
    state.selectedDistrictId = districtId;
    state.lastSelectedDistrictId = districtId;
    refreshView();
    var districtPlaces = state.places.filter(function (place) {
      return place.district === districtId;
    });
    window.SpbMap.focusDistrict(districtId, districtPlaces);
    closeMobileHud();
  }

  function resetToAllCity() {
    state.selectedDistrictId = null;
    refreshView();
    window.SpbMap.resetView();
    closeMobileHud();
  }

  function showBanner(text, durationMs) {
    if (state.bannerTimer) {
      clearTimeout(state.bannerTimer);
    }
    dom.banner.textContent = text;
    dom.banner.classList.add('is-visible');
    dom.banner.setAttribute('aria-hidden', 'false');

    state.bannerTimer = setTimeout(function () {
      dom.banner.classList.remove('is-visible');
      dom.banner.setAttribute('aria-hidden', 'true');
      state.bannerTimer = null;
    }, Number.isFinite(durationMs) ? durationMs : 2500);
  }

  function locateUser() {
    if (!navigator.geolocation) {
      showBanner('ГЕОЛОКАЦИЯ НЕДОСТУПНА');
      return;
    }
    showBanner('ОПРЕДЕЛЯЮ МЕСТОПОЛОЖЕНИЕ...', 1800);
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        var lat = pos.coords.latitude;
        var lng = pos.coords.longitude;
        var inSpbBounds = lat >= 59.55 && lat <= 60.35 && lng >= 29.40 && lng <= 30.90;
        if (inSpbBounds) {
          window.SpbMap.showUserLocation(lat, lng);
          showBanner('ВЫ ЗДЕСЬ');
        } else {
          showBanner('ВЫ ЗА ПРЕДЕЛАМИ СПБ', 3000);
        }
      },
      function () {
        showBanner('НЕТ ДОСТУПА К ГЕОЛОКАЦИИ', 3000);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  }

  function showDiscoveryBanner() {
    showBanner('ОБНАРУЖЕНО НОВОЕ МЕСТО');
  }

  function pickRandomUndiscoveredPlace() {
    var candidates = getFilteredPlaces().filter(function (place) {
      return !state.discoveredIds.has(place.id);
    });
    if (candidates.length === 0) {
      showBanner('НЕТ НЕОТКРЫТЫХ ТОЧЕК ПО ФИЛЬТРАМ');
      return;
    }
    var pool = candidates.length > 1
      ? candidates.filter(function (place) { return place.id !== state.lastRandomPlaceId; })
      : candidates;
    var pick = pool[Math.floor(Math.random() * pool.length)];
    state.lastRandomPlaceId = pick.id;

    if (!state.selectedDistrictId) {
      selectDistrict(pick.district);
    }
    closePlaceCard();
    closeMobileHud();
    window.SpbMap.highlightTargetPlace(pick);
    showBanner('ЦЕЛЬ НАМЕЧЕНА');
  }

  function updateVisitedButtonState(placeId) {
    var isVisited = state.discoveredIds.has(placeId);
    dom.btnToggleVisited.textContent = isVisited ? 'БЫЛ ЗДЕСЬ ✓' : 'БЫЛ ЗДЕСЬ';
    dom.btnToggleVisited.classList.toggle('is-visited', isVisited);
    dom.btnToggleVisited.setAttribute('aria-pressed', String(isVisited));
  }

  function showImageFallback(place) {
    dom.cardImage.hidden = true;
    dom.cardFallbackIcon.innerHTML = window.MapIcons[place.category] || window.MapIcons.history;
    dom.cardImageFallback.hidden = false;
  }

  function openPlaceCard(place) {
    state.activePlaceId = place.id;
    closeMobileHud();

    var catLabel = CATEGORY_LABEL_MAP[place.category] || place.category;
    var districtLabel = state.districtNameById[place.district] || place.district;
    var tierSuffix = '';
    if (place.tier === 'famous') {
      tierSuffix = ' • ИЗВЕСТНОЕ';
    } else if (place.tier === 'unusual') {
      tierSuffix = ' • НЕОРДИНАРНОЕ';
    }

    dom.cardTitle.textContent = place.name;
    dom.cardSubtitle.textContent = catLabel.toUpperCase() + ' • ' + districtLabel.toUpperCase() + tierSuffix;
    var cleanQuote = String(place.quote || '').replace(/^[«"]+|[»"]+$/g, '').trim();
    if (cleanQuote) {
      dom.cardQuote.textContent = '«' + cleanQuote + '»';
      dom.cardQuote.hidden = false;
    } else {
      dom.cardQuote.textContent = '';
      dom.cardQuote.hidden = true;
    }
    dom.cardDescription.textContent = place.description;

    // Ссылка для построения пешего маршрута в Яндекс.Картах
    dom.btnRoute.href = 'https://yandex.ru/maps/?rtext=~' + place.lat + ',' + place.lng + '&rtt=pd';

    // Загрузка фото с аккуратной плоской заглушкой при ошибке
    dom.cardImage.onload = function () {
      dom.cardImage.hidden = false;
      dom.cardImageFallback.hidden = true;
    };
    dom.cardImage.onerror = function () {
      showImageFallback(place);
    };

    if (place.image) {
      dom.cardImageFallback.hidden = true;
      dom.cardImage.hidden = false;
      dom.cardImage.alt = place.name;
      dom.cardImage.src = place.image;
    } else {
      showImageFallback(place);
    }

    updateVisitedButtonState(place.id);
    dom.placeCard.classList.add('is-open');
    dom.placeCard.setAttribute('aria-hidden', 'false');
  }

  function closePlaceCard() {
    state.activePlaceId = null;
    dom.placeCard.classList.remove('is-open');
    dom.placeCard.setAttribute('aria-hidden', 'true');
  }

  function toggleVisitedForActivePlace() {
    if (!state.activePlaceId) {
      return;
    }

    var placeId = state.activePlaceId;
    var wasDiscovered = state.discoveredIds.has(placeId);

    if (wasDiscovered) {
      state.discoveredIds.delete(placeId);
    } else {
      state.discoveredIds.add(placeId);
      var activePlace = state.places.find(function (p) { return p.id === placeId; });
      var updatedStats = computeStats();
      var dStat = activePlace && updatedStats.perDistrict[activePlace.district];
      if (dStat && dStat.total > 0 && dStat.discovered === dStat.total) {
        var dName = state.districtNameById[activePlace.district] || activePlace.district;
        showBanner('РАЙОН ЗАЧИЩЕН: ' + dName.toUpperCase(), 3200);
        window.SoundFX.playDistrictCleared();
      } else {
        showDiscoveryBanner();
        window.SoundFX.playDiscovery();
      }
    }

    saveDiscoveredIds();
    if (window.CloudSync) {
      window.CloudSync.schedulePush(state.discoveredIds);
    }
    refreshView({ announceRewards: !wasDiscovered });
  }

  function closeMobileHud() {
    dom.hud.classList.remove('is-mobile-open');
    dom.hudToggle.setAttribute('aria-expanded', 'false');
  }

  function bindEvents() {
    dom.btnAllCity.addEventListener('click', resetToAllCity);
    if (dom.btnQuickCity) {
      dom.btnQuickCity.addEventListener('click', resetToAllCity);
    }
    if (dom.btnQuickDistrict) {
      dom.btnQuickDistrict.addEventListener('click', function () {
        var targetId = state.selectedDistrictId || state.lastSelectedDistrictId;
        if (targetId) {
          selectDistrict(targetId);
        }
      });
    }
    if (dom.btnLocate) {
      dom.btnLocate.addEventListener('click', locateUser);
    }
    if (dom.btnWitcherSense) {
      dom.btnWitcherSense.addEventListener('click', activateWitcherSense);
    }
    if (dom.btnRewards) {
      dom.btnRewards.addEventListener('click', openRewardsModal);
    }
    if (dom.btnCloud) {
      dom.btnCloud.addEventListener('click', openCloudModal);
    }
    if (dom.btnCloseCloud) {
      dom.btnCloseCloud.addEventListener('click', closeCloudModal);
    }
    if (dom.cloudModalBackdrop) {
      dom.cloudModalBackdrop.addEventListener('click', closeCloudModal);
    }
    if (dom.cloudLoginForm) {
      dom.cloudLoginForm.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!window.CloudSync) return;
        var email = String(dom.cloudEmail.value || '').trim();
        dom.btnCloudSend.disabled = true;
        setCloudMessage('Отправляем код...', false);
        window.CloudSync.sendOtp(email).then(function (res) {
          dom.btnCloudSend.disabled = false;
          if (!res.ok) {
            setCloudMessage(res.error || 'Не удалось отправить код.', true);
            return;
          }
          cloudPendingEmail = email;
          cloudStep = 'otp';
          dom.cloudOtpInput.value = '';
          renderCloudUI();
          setCloudMessage('Проверьте почту и введите код.', false);
          dom.cloudOtpInput.focus();
        });
      });
    }
    if (dom.cloudOtpForm) {
      dom.cloudOtpForm.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!window.CloudSync) return;
        var code = String(dom.cloudOtpInput.value || '').trim();
        dom.btnCloudVerify.disabled = true;
        setCloudMessage('Проверяем код...', false);
        window.CloudSync.verifyOtp(cloudPendingEmail, code).then(function (res) {
          dom.btnCloudVerify.disabled = false;
          if (!res.ok) {
            setCloudMessage(res.error || 'Не удалось подтвердить код.', true);
            return;
          }
          cloudStep = 'email';
          setCloudMessage('', false);
          renderCloudUI();
        });
      });
    }
    if (dom.btnCloudChangeEmail) {
      dom.btnCloudChangeEmail.addEventListener('click', function () {
        cloudStep = 'email';
        setCloudMessage('', false);
        renderCloudUI();
      });
    }
    if (dom.btnCloudSyncNow) {
      dom.btnCloudSyncNow.addEventListener('click', function () {
        if (window.CloudSync) {
          window.CloudSync.pullAndMerge();
        }
      });
    }
    if (dom.btnCloudLogout) {
      dom.btnCloudLogout.addEventListener('click', function () {
        if (window.CloudSync) {
          cloudStep = 'email';
          setCloudMessage('', false);
          window.CloudSync.signOut();
        }
      });
    }
    if (dom.btnCloudShare) {
      dom.btnCloudShare.addEventListener('click', function () {
        if (!dom.cloudSharePanel) return;
        if (!dom.cloudSharePanel.hidden) {
          dom.cloudSharePanel.hidden = true;
          dom.btnCloudShare.textContent = 'ПОКАЗАТЬ ССЫЛКУ И QR';
          return;
        }
        setCloudMessage('', false);
        refreshShareLinkAndQr();
        if (!dom.cloudSharePanel.hidden) {
          dom.btnCloudShare.textContent = 'СКРЫТЬ ССЫЛКУ И QR';
        }
      });
    }
    if (dom.btnCloudCopy) {
      dom.btnCloudCopy.addEventListener('click', function () {
        if (!dom.cloudShareUrl || !dom.cloudShareUrl.value) return;
        var val = dom.cloudShareUrl.value;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val)
            .then(function () {
              setCloudMessage('Ссылка скопирована.', false);
            })
            .catch(function () {
              dom.cloudShareUrl.select();
              document.execCommand('copy');
              setCloudMessage('Ссылка скопирована.', false);
            });
        } else {
          dom.cloudShareUrl.select();
          document.execCommand('copy');
          setCloudMessage('Ссылка скопирована.', false);
        }
      });
    }
    if (dom.btnCloseRewards) {
      dom.btnCloseRewards.addEventListener('click', closeRewardsModal);
    }
    if (dom.rewardsModalBackdrop) {
      dom.rewardsModalBackdrop.addEventListener('click', closeRewardsModal);
    }
    if (dom.rewardsTabs) {
      dom.rewardsTabs.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-rewards-tab]');
        if (!btn) {
          return;
        }
        state.rewardsTab = btn.getAttribute('data-rewards-tab') || 'all';
        dom.rewardsTabs.querySelectorAll('[data-rewards-tab]').forEach(function (tabBtn) {
          var isActive = tabBtn === btn;
          tabBtn.classList.toggle('is-visited', isActive);
          tabBtn.setAttribute('aria-selected', String(isActive));
        });
        renderRewardsModal();
      });
    }
    if (dom.rewardsThemes) {
      dom.rewardsThemes.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-map-theme]');
        if (!btn || btn.disabled) {
          return;
        }
        applyMapTheme(btn.getAttribute('data-map-theme') || 'parchment');
        renderRewardsModal();
      });
    }
    if (dom.btnRandomPlace) {
      dom.btnRandomPlace.addEventListener('click', pickRandomUndiscoveredPlace);
    }

    dom.filterHideDiscovered.addEventListener('change', function () {
      state.hideDiscovered = dom.filterHideDiscovered.checked;
      updateMapMarkers();
    });

    dom.filterShowMetro.addEventListener('change', function () {
      state.showMetro = dom.filterShowMetro.checked;
      window.SpbMap.setMetroVisible(state.showMetro);
    });

    if (dom.filterShowRail) {
      dom.filterShowRail.addEventListener('change', function () {
        state.showRail = dom.filterShowRail.checked;
        window.SpbMap.setRailVisible(state.showRail);
      });
    }

    if (dom.filterShowPorts) {
      dom.filterShowPorts.addEventListener('change', function () {
        state.showPorts = dom.filterShowPorts.checked;
        window.SpbMap.setPortsVisible(state.showPorts);
      });
    }

    dom.btnSound.addEventListener('click', function () {
      var enabled = window.SoundFX.toggle();
      updateSoundButton();
      if (enabled && window.SoundFX.playToggleOn) {
        window.SoundFX.playToggleOn();
      }
    });

    dom.btnCloseCard.addEventListener('click', closePlaceCard);
    dom.btnToggleVisited.addEventListener('click', toggleVisitedForActivePlace);

    dom.hudToggle.addEventListener('click', function () {
      var isOpen = dom.hud.classList.toggle('is-mobile-open');
      dom.hudToggle.setAttribute('aria-expanded', String(isOpen));
    });

    if (dom.btnCloseHud) {
      dom.btnCloseHud.addEventListener('click', closeMobileHud);
    }

    if (dom.map) {
      dom.map.addEventListener('click', function () {
        if (dom.hud.classList.contains('is-mobile-open')) {
          closeMobileHud();
        }
      });
    }

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        if (dom.cloudModal && !dom.cloudModal.hidden) {
          closeCloudModal();
        } else if (dom.rewardsModal && !dom.rewardsModal.hidden) {
          closeRewardsModal();
        } else if (state.activePlaceId) {
          closePlaceCard();
        } else if (dom.hud.classList.contains('is-mobile-open')) {
          closeMobileHud();
        }
      }
    });
  }

  function bootstrap() {
    cacheDom();
    state.discoveredIds = loadDiscoveredIds();

    renderTierFilters();
    renderCategoryFilters();
    updateSoundButton();
    bindEvents();

    window.SpbMap.init({
      onDistrictClick: function (districtId) {
        selectDistrict(districtId);
      },
      onPlaceClick: function (place) {
        openPlaceCard(place);
      },
      onAutoExitDistrict: function () {
        state.selectedDistrictId = null;
        var stats = computeStats();
        renderHud(stats);
        updateQuickNavButtons();
        updateMapMarkers();
      }
    });
    window.SpbMap.setMarkerScale(state.markerScale);
    updateQuickNavButtons();

    // Параллельная загрузка границ районов и списка точек
    Promise.all([
      fetch('data/districts.geojson').then(function (res) {
        if (!res.ok) {
          throw new Error('Не удалось загрузить data/districts.geojson');
        }
        return res.json();
      }),
      fetch('data/places.json').then(function (res) {
        if (!res.ok) {
          throw new Error('Не удалось загрузить data/places.json');
        }
        return res.json();
      }),
      fetch('data/metro.json')
        .then(function (res) {
          return res.ok ? res.json() : [];
        })
        .catch(function () {
          return [];
        }),
      fetch('data/fog-bands.geojson')
        .then(function (res) {
          return res.ok ? res.json() : null;
        })
        .catch(function () {
          return null;
        }),
      fetch('data/rail.json')
        .then(function (res) {
          return res.ok ? res.json() : [];
        })
        .catch(function () {
          return [];
        }),
      fetch('data/ports.json')
        .then(function (res) {
          return res.ok ? res.json() : [];
        })
        .catch(function () {
          return [];
        })
    ])
      .then(function (results) {
        var rawGeojson = results[0];
        var places = results[1];
        var metro = results[2];
        var fogBands = results[3];
        var rail = results[4];
        var ports = results[5];

        var normalizedFeatures = (rawGeojson.features || []).map(normalizeDistrictFeature);
        var normalizedGeojson = {
          type: 'FeatureCollection',
          features: normalizedFeatures
        };

        state.places = Array.isArray(places) ? places : [];
        state.metroStations = Array.isArray(metro) ? metro : [];
        state.railStations = Array.isArray(rail) ? rail : [];
        state.ports = Array.isArray(ports) ? ports : [];
        state.districts = normalizedFeatures.map(function (feature) {
          return {
            id: feature.properties.id,
            name: feature.properties.name
          };
        });

        state.districtNameById = {};
        state.districts.forEach(function (d) {
          state.districtNameById[d.id] = d.name;
        });

        var stats = computeStats();
        renderHud(stats);
        updateAchievements(stats, false);
        if (fogBands) {
          window.SpbMap.setFogBands(fogBands);
        }
        window.SpbMap.setDistricts(normalizedGeojson, stats.perDistrict, state.selectedDistrictId);
        window.SpbMap.renderMetro(state.metroStations, state.showMetro);
        window.SpbMap.renderRail(state.railStations, state.showRail);
        window.SpbMap.renderPorts(state.ports, state.showPorts);
        updateMapMarkers();
        window.SpbMap.resetView();

        importShareHashIfPresent();

        if (window.CloudSync) {
          window.CloudSync.init({
            getLocalIds: function () {
              return state.discoveredIds;
            },
            onRemoteMerge: function (mergedIds) {
              state.discoveredIds = new Set(mergedIds);
              saveDiscoveredIds();
              refreshView({ announceRewards: false });
              showBanner('ПРОГРЕСС ОБЪЕДИНЁН С ОБЛАКОМ', 2400);
            },
            onStateChange: function (cloudState) {
              renderCloudUI(cloudState);
            }
          });
        }
      })
      .catch(function (error) {
        console.error('Ошибка инициализации карты:', error);
        dom.progressText.textContent = 'ОШИБКА ЗАГРУЗКИ ДАННЫХ';
      });
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
