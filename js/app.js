/* ==========================================================================
   js/app.js — Загрузка данных, состояние в localStorage, фильтры, карточка
   ========================================================================== */

(function () {
  'use strict';

  var STORAGE_KEY = 'spb_witcher_discovered';
  var AUTO_ZOOM_THRESHOLD = 10.25;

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
    districtZoom: null,
    markerScale: 1.2,
    activePlaceId: null,
    lastRandomPlaceId: null,
    bannerTimer: null
  };

  // Ссылки на элементы DOM
  var dom = {};

  function cacheDom() {
    dom.hud = document.getElementById('hud');
    dom.hudToggle = document.getElementById('hud-toggle');
    dom.progressText = document.getElementById('progress-text');
    dom.progressBar = document.getElementById('progress-bar');
    dom.progressFill = document.getElementById('progress-fill');
    dom.districtList = document.getElementById('district-list');
    dom.btnAllCity = document.getElementById('btn-all-city');
    dom.btnQuickCity = document.getElementById('btn-quick-city');
    dom.btnQuickDistrict = document.getElementById('btn-quick-district');
    dom.btnLocate = document.getElementById('btn-locate');
    dom.btnRandomPlace = document.getElementById('btn-random-place');
    dom.tierFilters = document.getElementById('tier-filters');
    dom.categoryFilters = document.getElementById('category-filters');
    dom.filterHideDiscovered = document.getElementById('filter-hide-discovered');
    dom.filterShowMetro = document.getElementById('filter-show-metro');
    dom.filterShowRail = document.getElementById('filter-show-rail');
    dom.filterShowPorts = document.getElementById('filter-show-ports');
    dom.zoomSlider = document.getElementById('zoom-slider');
    dom.zoomSliderValue = document.getElementById('zoom-slider-value');
    dom.iconScaleSlider = document.getElementById('icon-scale-slider');
    dom.iconScaleValue = document.getElementById('icon-scale-value');
    dom.btnSound = document.getElementById('btn-sound');
    dom.btnExportProgress = document.getElementById('btn-export-progress');
    dom.btnImportProgress = document.getElementById('btn-import-progress');
    dom.inputImportProgress = document.getElementById('input-import-progress');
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

  function refreshView() {
    var stats = computeStats();
    renderHud(stats);
    updateQuickNavButtons();
    window.SpbMap.updateDistrictStyles(stats.perDistrict, state.selectedDistrictId);
    updateMapMarkers();
    if (state.activePlaceId) {
      updateVisitedButtonState(state.activePlaceId);
    }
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

  function exportProgress() {
    var payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      discovered: Array.from(state.discoveredIds)
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var datePart = payload.exportedAt.slice(0, 10);
    a.href = url;
    a.download = 'spb-witcher-progress-' + datePart + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showBanner('ПРОГРЕСС СОХРАНЁН');
  }

  function importProgress(file) {
    if (!file) {
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || ''));
        var ids = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.discovered) ? parsed.discovered : null);
        if (!ids) {
          throw new Error('Неверный формат файла');
        }
        var validIds = new Set(state.places.map(function (p) { return p.id; }));
        var added = 0;
        ids.forEach(function (id) {
          if (typeof id === 'string' && validIds.has(id) && !state.discoveredIds.has(id)) {
            state.discoveredIds.add(id);
            added += 1;
          }
        });
        saveDiscoveredIds();
        refreshView();
        showBanner('ИМПОРТИРОВАНО: +' + added);
      } catch (err) {
        showBanner('ОШИБКА ФАЙЛА ПРОГРЕССА');
      } finally {
        if (dom.inputImportProgress) {
          dom.inputImportProgress.value = '';
        }
      }
    };
    reader.onerror = function () {
      showBanner('ОШИБКА ФАЙЛА ПРОГРЕССА');
      if (dom.inputImportProgress) {
        dom.inputImportProgress.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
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
    refreshView();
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
    if (dom.btnRandomPlace) {
      dom.btnRandomPlace.addEventListener('click', pickRandomUndiscoveredPlace);
    }
    if (dom.btnExportProgress) {
      dom.btnExportProgress.addEventListener('click', exportProgress);
    }
    if (dom.btnImportProgress && dom.inputImportProgress) {
      dom.btnImportProgress.addEventListener('click', function () {
        dom.inputImportProgress.click();
      });
      dom.inputImportProgress.addEventListener('change', function () {
        var file = dom.inputImportProgress.files && dom.inputImportProgress.files[0];
        importProgress(file);
      });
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

    if (dom.zoomSlider && dom.zoomSliderValue) {
      dom.zoomSlider.addEventListener('input', function () {
        var val = parseFloat(dom.zoomSlider.value);
        if (!Number.isFinite(val) || val <= AUTO_ZOOM_THRESHOLD) {
          state.districtZoom = null;
          dom.zoomSliderValue.textContent = 'АВТО';
        } else {
          state.districtZoom = val;
          dom.zoomSliderValue.textContent = Number.isInteger(val) ? val.toFixed(1) : String(val);
        }
        var districtPlaces = state.selectedDistrictId
          ? state.places.filter(function (place) { return place.district === state.selectedDistrictId; })
          : [];
        window.SpbMap.setPreferredDistrictZoom(state.districtZoom, districtPlaces);
      });
    }

    if (dom.iconScaleSlider && dom.iconScaleValue) {
      dom.iconScaleSlider.addEventListener('input', function () {
        var val = parseFloat(dom.iconScaleSlider.value);
        if (!Number.isFinite(val)) {
          val = 1.2;
        }
        state.markerScale = val;
        dom.iconScaleValue.textContent = Math.round(val * 100) + '%';
        window.SpbMap.setMarkerScale(val);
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

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && state.activePlaceId) {
        closePlaceCard();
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
        if (fogBands) {
          window.SpbMap.setFogBands(fogBands);
        }
        window.SpbMap.setDistricts(normalizedGeojson, stats.perDistrict, state.selectedDistrictId);
        window.SpbMap.renderMetro(state.metroStations, state.showMetro);
        window.SpbMap.renderRail(state.railStations, state.showRail);
        window.SpbMap.renderPorts(state.ports, state.showPorts);
        updateMapMarkers();
        window.SpbMap.resetView();
      })
      .catch(function (error) {
        console.error('Ошибка инициализации карты:', error);
        dom.progressText.textContent = 'ОШИБКА ЗАГРУЗКИ ДАННЫХ';
      });
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
