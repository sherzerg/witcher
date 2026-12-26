/* ==========================================================================
   js/map.js — Карта Leaflet, слой 18 районов, кластеры, маркеры и SVG-иконки
   ========================================================================== */

(function () {
  'use strict';

  var SPB_CENTER = [59.938, 30.314];
  var SPB_DEFAULT_ZOOM = 10;
  var SPB_WORLD_MAX_ZOOM = 10.5;
  var STREET_NEIGHBORS_ZOOM = 14.25;
  var AUTO_EXIT_MAX_ZOOM = 11.75;
  var WORLD_OVERVIEW_BOUNDS = L.latLngBounds([59.68, 29.66], [60.21, 30.72]);
  var SPB_MAX_BOUNDS = L.latLngBounds([59.46, 28.90], [60.42, 31.10]);
  var IS_TOUCH_DEVICE = Boolean(window.matchMedia && window.matchMedia('(hover: none)').matches);

  // Единый набор минималистичных плоских SVG (одинаковая толщина линий stroke-width="1.75")
  var MapIcons = {
    architecture:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M3 10L12 4l9 6"/>' +
      '<path d="M5 10v9M9.5 10v9M14.5 10v9M19 10v9"/>' +
      '<path d="M3 19h18"/>' +
      '</svg>',
    viewpoint:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<circle cx="12" cy="12" r="7.5"/>' +
      '<path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>' +
      '<polygon points="12,7.5 14,12 12,16.5 10,12"/>' +
      '</svg>',
    rail:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<rect x="5" y="4" width="14" height="12"/>' +
      '<path d="M5 10h14M12 4v6"/>' +
      '<path d="M8 16l-2.5 4.5M16 16l2.5 4.5M7 19h10"/>' +
      '<path d="M8.5 13h1.5M14 13h1.5"/>' +
      '</svg>',
    port:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<circle cx="12" cy="5.5" r="2"/>' +
      '<path d="M12 7.5v12M8.5 10.5h7"/>' +
      '<path d="M5.5 13.5a6.5 6.5 0 0 0 13 0"/>' +
      '</svg>',
    history:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M6 4h11v16H6z"/>' +
      '<path d="M9 8h5M9 12h5M9 16h3"/>' +
      '<path d="M17 7h2v11h-2"/>' +
      '</svg>',
    nature:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M12 3l6 8h-3.5l4 6H5.5l4-6H6l6-8z"/>' +
      '<path d="M12 17v4"/>' +
      '</svg>',
    art:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<rect x="4" y="4" width="16" height="16"/>' +
      '<path d="M4 16l5-5 4 4 3-3 4 4"/>' +
      '<circle cx="9" cy="8.5" r="1.25"/>' +
      '</svg>',
    unknownFamous:
      '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<text x="12" y="19" text-anchor="middle" font-family="PT Sans, Arial, sans-serif" font-size="22" font-weight="700" fill="#67CC62" stroke="#151412" stroke-width="3.4" paint-order="stroke">?</text>' +
      '</svg>',
    unknownStandard:
      '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<text x="12" y="19" text-anchor="middle" font-family="PT Sans, Arial, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF" stroke="#151412" stroke-width="3.4" paint-order="stroke">?</text>' +
      '</svg>',
    unknownUnusual:
      '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<text x="12" y="19" text-anchor="middle" font-family="PT Sans, Arial, sans-serif" font-size="22" font-weight="700" fill="#F0A835" stroke="#151412" stroke-width="3.4" paint-order="stroke">?</text>' +
      '</svg>',
    soundOn:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" stroke="none"/>' +
      '<path d="M16.5 8.5a5 5 0 0 1 0 7"/>' +
      '<path d="M19 6a8.5 8.5 0 0 1 0 12"/>' +
      '</svg>',
    soundOff:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" stroke="none"/>' +
      '<path d="M16 9l5 6M21 9l-5 6"/>' +
      '</svg>'
  };

  // Уникальные плоские гербы для всех 18 районов (режим карты мира как в «Ведьмаке 3»)
  var DISTRICT_ICONS = {
    tsentralny:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M4 19h16M6 19v-5l6-5 6 5v5"/><path d="M12 9V4M10 6h4"/><path d="M10 19v-3a2 2 0 0 1 4 0v3"/>' +
      '</svg>',
    petrogradsky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M4 20h16M6 20v-7l6-4 6 4v7"/><path d="M12 9V3"/><path d="M12 3l3 1.5L12 6"/>' +
      '</svg>',
    vasileostrovsky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M8 20h8M10 20V6h4v14"/><path d="M7 10h10M8 14h8"/><path d="M12 6V3M10 4h4"/>' +
      '</svg>',
    admiralteysky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M3 19h18M5 19v-5h14v5M7 14a5 5 0 0 1 10 0M10 9.2V7h4v2.2M12 7V3"/>' +
      '</svg>',
    kronshtadtsky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<circle cx="12" cy="5.5" r="2"/><path d="M12 7.5v12M8.5 11h7"/><path d="M5 14a7 7 0 0 0 14 0"/>' +
      '</svg>',
    petrodvortsovy:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M4 19h16M6 16h12M12 16V7"/><path d="M12 7c-2.5 0-4.5 2-4.5 4.5M12 7c2.5 0 4.5 2 4.5 4.5"/><path d="M12 4v3"/>' +
      '</svg>',
    pushkinsky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M4 18h16M4 18V9l4 4 4-6 4 6 4-4v9"/>' +
      '</svg>',
    primorsky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M12 3l3 14H9l3-14z"/><path d="M4 20c2-1.5 4-1.5 6 0s4 1.5 6 0 3-.8 4 0"/>' +
      '</svg>',
    moskovsky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M3 19h18M4 6h16v3H4zM6 9v10M9.5 9v10M14.5 9v10M18 9v10M9.5 14h5"/>' +
      '</svg>',
    nevsky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M3 16h18M7 16V6M17 16V6"/><path d="M7 6l-4 10M7 6l5 10M17 6l-5 10M17 6l4 10"/>' +
      '</svg>',
    vyborgsky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M3 19l6-11 4 7 3-4 5 8z"/>' +
      '</svg>',
    kurortny:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M12 3l4.5 6.5h-2.5L17 15H7l3-5.5H7.5L12 3z"/><path d="M4 20c2-1.5 4-1.5 6 0s4 1.5 6 0 3-.8 4 0"/>' +
      '</svg>',
    kalininsky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M8 20h8M10 20v-9l-2-3h8l-2 3v9"/><path d="M9 5h6v3H9z"/>' +
      '</svg>',
    kirovsky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M4 20h16M5 20V8h14v12"/><path d="M9 20v-6a3 3 0 0 1 6 0v6"/><path d="M7 5h10v3H7z"/>' +
      '</svg>',
    krasnogvardeysky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M3 18h18M7 18V7h2v11M15 18V7h2v11"/><path d="M7 9h10M7 13h10"/>' +
      '</svg>',
    krasnoselsky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M3 19c3-8 6-11 9-11s6 3 9 11"/><path d="M6 19c2-4 4-6 6-6s4 2 6 6"/>' +
      '</svg>',
    frunzensky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<circle cx="12" cy="9" r="5"/><path d="M12 14v5M5 20c2-1 4-1 7 0s5 1 7 0"/>' +
      '</svg>',
    kolpinsky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M4 7h16v4H4z"/><path d="M7 11v8M12 11v8M17 11v8"/><path d="M4 19h16"/>' +
      '</svg>'
  };

  // Расстановка гербов и сторон подписей так, чтобы все 18 районов не перекрывались на обзоре
  var DISTRICT_BADGE_ANCHORS = {
    tsentralny: [59.936, 30.365],
    petrogradsky: [59.968, 30.295],
    vasileostrovsky: [59.936, 30.228],
    admiralteysky: [59.914, 30.298],
    kronshtadtsky: [60.002, 29.740],
    petrodvortsovy: [59.878, 29.880],
    pushkinsky: [59.718, 30.408],
    primorsky: [60.036, 30.165],
    moskovsky: [59.798, 30.315],
    nevsky: [59.888, 30.470],
    vyborgsky: [60.085, 30.315],
    kurortny: [60.162, 29.885],
    kalininsky: [60.024, 30.405],
    kirovsky: [59.855, 30.255],
    krasnogvardeysky: [59.968, 30.468],
    krasnoselsky: [59.770, 30.125],
    frunzensky: [59.842, 30.405],
    kolpinsky: [59.752, 30.610]
  };

  var DISTRICT_PLATE_POS = {
    vyborgsky: 'top',
    primorsky: 'top',
    petrogradsky: 'top',
    kalininsky: 'right',
    krasnogvardeysky: 'right',
    tsentralny: 'right',
    nevsky: 'right',
    frunzensky: 'right',
    vasileostrovsky: 'left',
    kirovsky: 'left',
    krasnoselsky: 'left'
  };

  var map = null;
  var mapEl = null;
  var baseTileLayer = null;
  var usingFallbackTiles = false;
  var fogRenderer = null;
  var outsideMaskLayer = null;
  var districtsLayer = null;
  var districtBadgesLayer = null;
  var directPlacesLayer = null;
  var clusterGroup = null;
  var allFilteredPlaces = [];
  var currentDiscoveredSet = new Set();
  var activePlaceMarkersById = {};
  var metroLayer = null;
  var railLayer = null;
  var portsLayer = null;
  var userLocationLayer = null;
  var targetLayer = null;
  var targetTimer = null;
  var districtLayerById = {};
  var districtVertsById = {};
  var districtMetaList = [];
  var hoveredDistrictId = null;
  var currentStats = {};
  var currentSelectedDistrictId = null;
  var isFittingDistrict = false;
  var selectedDistrictBaseZoom = null;
  var preferredDistrictZoom = null;
  var worldOverviewZoom = 10;
  var currentMarkerScale = 1.2;
  var deconflictRafId = null;
  var witcherSenseTimer = null;
  var isMapDragging = false;
  var isPointerDown = false;
  var districtHoverTooltip = null;
  var metroVisible = true;
  var railVisible = true;
  var portsVisible = true;
  var callbacks = {
    onDistrictClick: function () {},
    onPlaceClick: function () {},
    onAutoExitDistrict: function () {}
  };

  function init(options) {
    if (options && options.onDistrictClick) {
      callbacks.onDistrictClick = options.onDistrictClick;
    }
    if (options && options.onPlaceClick) {
      callbacks.onPlaceClick = options.onPlaceClick;
    }
    if (options && options.onAutoExitDistrict) {
      callbacks.onAutoExitDistrict = options.onAutoExitDistrict;
    }

    mapEl = document.getElementById('map');

    map = L.map('map', {
      center: SPB_CENTER,
      zoom: SPB_DEFAULT_ZOOM,
      minZoom: 9.25,
      maxZoom: 18,
      maxBounds: SPB_MAX_BOUNDS,
      maxBoundsViscosity: 0.9,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      zoomControl: false
    });

    if (map.attributionControl) {
      map.attributionControl.setPrefix(false);
    }

    var fogPane = map.createPane('outsideFogPane');
    fogPane.style.zIndex = '350';
    fogPane.style.pointerEvents = 'none';
    fogRenderer = L.svg({ pane: 'outsideFogPane', padding: 2.0 });

    setMarkerScale(1.2);

    districtHoverTooltip = L.tooltip({
      direction: 'top',
      offset: [0, -12],
      className: 'map-tooltip',
      interactive: false
    });

    map.on('mousedown', function () {
      isPointerDown = true;
      closeAllDistrictTooltips();
    });
    window.addEventListener('mouseup', function () {
      isPointerDown = false;
    });
    map.on('dragstart', function () {
      isMapDragging = true;
      closeAllDistrictTooltips();
    });
    map.on('drag', closeAllDistrictTooltips);
    map.on('dragend', function () {
      isMapDragging = false;
      closeAllDistrictTooltips();
    });
    map.on('zoomstart', closeAllDistrictTooltips);
    map.on('mouseout', closeAllDistrictTooltips);
    map.on('mousemove', function (e) {
      if (isMapDragging || isPointerDown || currentSelectedDistrictId) {
        closeAllDistrictTooltips();
        return;
      }
      if (!e.originalEvent || !e.originalEvent.target || !e.originalEvent.target.classList || !e.originalEvent.target.classList.contains('leaflet-interactive')) {
        closeAllDistrictTooltips();
      }
    });

    map.on('zoomend', function () {
      if (!isFittingDistrict && currentSelectedDistrictId && selectedDistrictBaseZoom !== null) {
        var zoom = map.getZoom();
        var exitThreshold = Math.max(worldOverviewZoom + 0.25, Math.min(AUTO_EXIT_MAX_ZOOM, selectedDistrictBaseZoom - 0.5));
        if (zoom <= selectedDistrictBaseZoom - 0.5 && zoom <= exitThreshold) {
          currentSelectedDistrictId = null;
          selectedDistrictBaseZoom = null;
          if (districtsLayer) {
            districtsLayer.eachLayer(function (layer) {
              var props = layer.feature && layer.feature.properties;
              if (props) {
                layer.setStyle(getDistrictStyle(props.id));
              }
            });
          }
          renderDistrictBadges();
          callbacks.onAutoExitDistrict();
        }
      }
      syncZoomMode();
    });
    map.on('moveend', function () {
      if (isFittingDistrict) {
        isFittingDistrict = false;
        selectedDistrictBaseZoom = currentSelectedDistrictId ? map.getZoom() : null;
        syncZoomMode();
      } else {
        syncVisiblePlaceMarkers();
        scheduleDeconfliction();
      }
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Подложка OpenStreetMap (единый HTTP/2 хост + увеличенный буфер тайлов для плавного скролла)
    // с автоматическим резервом на CARTO при недоступности OSM
    var osmTileErrors = 0;
    var osmTileLoaded = false;
    baseTileLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
      keepBuffer: 6,
      updateWhenZooming: false,
      updateWhenIdle: false
    }).addTo(map);

    baseTileLayer.on('tileload', function () {
      osmTileLoaded = true;
    });

    baseTileLayer.on('tileerror', function () {
      if (usingFallbackTiles || osmTileLoaded) {
        return;
      }
      osmTileErrors += 1;
      if (osmTileErrors >= 4) {
        usingFallbackTiles = true;
        map.removeLayer(baseTileLayer);
        baseTileLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
          attribution: '&copy; OpenStreetMap &copy; CARTO',
          subdomains: 'abcd',
          maxZoom: 19,
          keepBuffer: 6,
          updateWhenZooming: false,
          updateWhenIdle: false
        }).addTo(map);
      }
    });

    // Прямой слой для выбранного района: все точки видны сразу без кластеризации
    directPlacesLayer = L.layerGroup();

    // Группа кластеров: используется только при свободном ручном зуме в режиме «Весь город»
    clusterGroup = L.markerClusterGroup({
      maxClusterRadius: 34,
      disableClusteringAtZoom: 13,
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      iconCreateFunction: function (cluster) {
        var count = cluster.getChildCount();
        return L.divIcon({
          html: '<div class="marker-cluster-badge">? ' + count + '</div>',
          className: 'marker-cluster-wrapper',
          iconSize: [44, 24],
          iconAnchor: [22, 12]
        });
      }
    });

    // Отдельный слой указателей станций метро, электричек и причалов
    metroLayer = L.layerGroup();
    railLayer = L.layerGroup();
    portsLayer = L.layerGroup();

    // Отдельный слой гербов 18 районов для режима карты мира
    districtBadgesLayer = L.layerGroup();

    // Плоский слой прицела для кнопки «КУДА ПОЙТИ?» и геопозиции пользователя
    targetLayer = L.layerGroup().addTo(map);
    userLocationLayer = L.layerGroup().addTo(map);

    syncZoomMode();
  }

  function isWorldMapMode() {
    if (!map) {
      return true;
    }
    return !currentSelectedDistrictId && map.getZoom() < STREET_NEIGHBORS_ZOOM;
  }

  function isStreetZoom() {
    return Boolean(map && map.getZoom() >= STREET_NEIGHBORS_ZOOM);
  }

  function syncZoomMode() {
    if (!map || !mapEl) {
      return;
    }

    var zoom = map.getZoom();
    var worldMode = isWorldMapMode();
    var streetZoom = isStreetZoom();
    var districtMode = !worldMode && Boolean(currentSelectedDistrictId) && !streetZoom;

    mapEl.classList.toggle('map-world-mode', worldMode);
    mapEl.classList.toggle('map-district-mode', districtMode);
    mapEl.classList.toggle('map-zoom-overview', worldMode && zoom <= 10.75);
    mapEl.classList.toggle('map-zoom-compact', worldMode && zoom <= 10.0);
    mapEl.classList.toggle('map-show-discovered-labels', !worldMode && zoom >= 13);
    mapEl.classList.toggle('map-show-rail-labels', !worldMode && zoom >= 13.5);
    mapEl.classList.toggle('map-show-port-labels', !worldMode && zoom >= 14.5);
    mapEl.classList.toggle('map-show-metro-labels', !worldMode && zoom >= 14.5);
    mapEl.classList.toggle('map-zoom-far', zoom <= 11.25);

    // Гербы районов: на обзоре города — все 18; в выбранном районе (< 14.25) — 17 соседних
    if (districtBadgesLayer) {
      if (worldMode || districtMode) {
        if (!map.hasLayer(districtBadgesLayer)) map.addLayer(districtBadgesLayer);
      } else if (map.hasLayer(districtBadgesLayer)) {
        map.removeLayer(districtBadgesLayer);
      }
    }

    if (directPlacesLayer) {
      if (!worldMode) {
        if (!map.hasLayer(directPlacesLayer)) map.addLayer(directPlacesLayer);
        syncVisiblePlaceMarkers();
      } else if (map.hasLayer(directPlacesLayer)) {
        map.removeLayer(directPlacesLayer);
        directPlacesLayer.clearLayers();
        activePlaceMarkersById = {};
      }
    }

    if (clusterGroup && map.hasLayer(clusterGroup)) {
      map.removeLayer(clusterGroup);
    }

    if (metroLayer) {
      if (!worldMode && metroVisible) {
        if (!map.hasLayer(metroLayer)) map.addLayer(metroLayer);
      } else if (map.hasLayer(metroLayer)) {
        map.removeLayer(metroLayer);
      }
    }

    if (railLayer) {
      if (!worldMode && railVisible) {
        if (!map.hasLayer(railLayer)) map.addLayer(railLayer);
      } else if (map.hasLayer(railLayer)) {
        map.removeLayer(railLayer);
      }
    }

    if (portsLayer) {
      if (!worldMode && portsVisible) {
        if (!map.hasLayer(portsLayer)) map.addLayer(portsLayer);
      } else if (map.hasLayer(portsLayer)) {
        map.removeLayer(portsLayer);
      }
    }

    scheduleDeconfliction();
  }

  function resetLayerNudges(layerGroup) {
    if (!layerGroup) {
      return;
    }
    layerGroup.eachLayer(function (marker) {
      var el = marker.getElement && marker.getElement();
      if (el) {
        el.style.setProperty('--nudge-x', '0px');
        el.style.setProperty('--nudge-y', '0px');
      }
    });
  }

  function scheduleDeconfliction() {
    if (deconflictRafId !== null) {
      cancelAnimationFrame(deconflictRafId);
    }
    deconflictRafId = requestAnimationFrame(function () {
      deconflictRafId = null;
      applyMarkerDeconfliction();
    });
  }

  // Экранное разведение перекрывающихся значков без искажения координат маршрутов
  function applyMarkerDeconfliction() {
    if (!map) {
      return;
    }

    var zoom = map.getZoom();
    if (isWorldMapMode() || zoom >= 15.5) {
      resetLayerNudges(directPlacesLayer);
      resetLayerNudges(metroLayer);
      resetLayerNudges(railLayer);
      resetLayerNudges(portsLayer);
      return;
    }

    var scale = currentMarkerScale;
    var placeMinDist = 15 * scale;
    var placeMaxNudge = 14;
    var transitMinDist = 24 * scale;
    var transitMaxNudge = 28;
    var margin = 90;
    var size = map.getSize();

    var places = [];
    var transits = [];

    function collect(layerGroup, bucket, defaultMobility) {
      if (!layerGroup || !map.hasLayer(layerGroup)) {
        return;
      }
      layerGroup.eachLayer(function (marker) {
        var el = marker.getElement && marker.getElement();
        if (!el) {
          return;
        }
        var cp = map.latLngToContainerPoint(marker.getLatLng());
        if (cp.x < -margin || cp.y < -margin || cp.x > size.x + margin || cp.y > size.y + margin) {
          el.style.setProperty('--nudge-x', '0px');
          el.style.setProperty('--nudge-y', '0px');
          return;
        }
        var lp = map.latLngToLayerPoint(marker.getLatLng());
        bucket.push({
          el: el,
          bx: lp.x,
          by: lp.y,
          dx: 0,
          dy: 0,
          mobility: marker._deconflictMobility !== undefined ? marker._deconflictMobility : defaultMobility
        });
      });
    }

    collect(directPlacesLayer, places, 1.0);
    collect(metroLayer, transits, 0.35);
    collect(railLayer, transits, 0.65);
    collect(portsLayer, transits, 0.65);

    function clampNudge(item, maxR) {
      var len = Math.hypot(item.dx, item.dy);
      if (len > maxR) {
        var k = maxR / len;
        item.dx *= k;
        item.dy *= k;
      }
    }

    var iter;
    var i;
    var j;
    var a;
    var b;
    var vx;
    var vy;
    var dist;
    var push;
    var ux;
    var uy;
    var angle;

    // Проход 1: мягкое разведение слишком плотных пар знаков «?» и открытых мест
    for (iter = 0; iter < 2; iter++) {
      for (i = 0; i < places.length; i++) {
        a = places[i];
        for (j = i + 1; j < places.length; j++) {
          b = places[j];
          vx = (b.bx + b.dx) - (a.bx + a.dx);
          vy = (b.by + b.dy) - (a.by + a.dy);
          dist = Math.hypot(vx, vy);
          if (dist < placeMinDist) {
            if (dist < 0.01) {
              angle = ((i * 2.39996 + j * 1.1) % (Math.PI * 2));
              ux = Math.cos(angle);
              uy = Math.sin(angle);
            } else {
              ux = vx / dist;
              uy = vy / dist;
            }
            push = (placeMinDist - dist) * 0.5;
            a.dx -= ux * push;
            a.dy -= uy * push;
            b.dx += ux * push;
            b.dy += uy * push;
          }
        }
      }
      for (i = 0; i < places.length; i++) {
        clampNudge(places[i], placeMaxNudge);
      }
    }

    // Проход 2: транспорт отступает от мест (двигается только транспорт) и друг от друга
    for (iter = 0; iter < 3; iter++) {
      for (i = 0; i < transits.length; i++) {
        a = transits[i];
        for (j = 0; j < places.length; j++) {
          b = places[j];
          vx = (a.bx + a.dx) - (b.bx + b.dx);
          vy = (a.by + a.dy) - (b.by + b.dy);
          dist = Math.hypot(vx, vy);
          if (dist < transitMinDist) {
            if (dist < 0.01) {
              angle = ((i * 2.39996 + j * 0.7) % (Math.PI * 2));
              ux = Math.cos(angle);
              uy = Math.sin(angle);
            } else {
              ux = vx / dist;
              uy = vy / dist;
            }
            push = (transitMinDist - dist);
            a.dx += ux * push;
            a.dy += uy * push;
          }
        }
      }

      for (i = 0; i < transits.length; i++) {
        a = transits[i];
        for (j = i + 1; j < transits.length; j++) {
          b = transits[j];
          vx = (b.bx + b.dx) - (a.bx + a.dx);
          vy = (b.by + b.dy) - (a.by + a.dy);
          dist = Math.hypot(vx, vy);
          if (dist < transitMinDist) {
            if (dist < 0.01) {
              angle = ((i * 2.39996 + j * 1.3) % (Math.PI * 2));
              ux = Math.cos(angle);
              uy = Math.sin(angle);
            } else {
              ux = vx / dist;
              uy = vy / dist;
            }
            var totalMob = a.mobility + b.mobility;
            var overlap = transitMinDist - dist;
            a.dx -= ux * overlap * (a.mobility / totalMob);
            a.dy -= uy * overlap * (a.mobility / totalMob);
            b.dx += ux * overlap * (b.mobility / totalMob);
            b.dy += uy * overlap * (b.mobility / totalMob);
          }
        }
      }

      for (i = 0; i < transits.length; i++) {
        clampNudge(transits[i], transitMaxNudge);
      }
    }

    for (i = 0; i < places.length; i++) {
      places[i].el.style.setProperty('--nudge-x', (Math.round(places[i].dx * 2) / 2) + 'px');
      places[i].el.style.setProperty('--nudge-y', (Math.round(places[i].dy * 2) / 2) + 'px');
    }
    for (i = 0; i < transits.length; i++) {
      transits[i].el.style.setProperty('--nudge-x', (Math.round(transits[i].dx * 2) / 2) + 'px');
      transits[i].el.style.setProperty('--nudge-y', (Math.round(transits[i].dy * 2) / 2) + 'px');
    }

    applyNeighborBadgeDeconfliction();
  }

  function extractSampledVerts(feature) {
    var out = [];
    var geom = feature && feature.geometry;
    if (!geom) return out;
    var polys = geom.type === 'Polygon' ? [geom.coordinates] : (geom.type === 'MultiPolygon' ? geom.coordinates : []);
    for (var p = 0; p < polys.length; p += 1) {
      var ring = polys[p] && polys[p][0];
      if (!Array.isArray(ring) || ring.length === 0) continue;
      var step = Math.max(1, Math.floor(ring.length / 120));
      for (var i = 0; i < ring.length; i += step) {
        out.push([ring[i][1], ring[i][0]]);
      }
    }
    return out;
  }

  function approxDistMeters(a, b) {
    var dy = (a[0] - b[0]) * 111320;
    var dx = (a[1] - b[1]) * 111320 * 0.5;
    return Math.hypot(dx, dy);
  }

  // Вычисляет точку герба соседнего района прямо у общей границы с открытым районом
  function computeBorderAnchor(activeId, neighborMeta) {
    var vA = districtVertsById[activeId];
    var vB = districtVertsById[neighborMeta.id];
    var fallback = {
      anchor: neighborMeta.anchor,
      platePos: DISTRICT_PLATE_POS[neighborMeta.id] || 'bottom',
      isAdjacent: false
    };
    if (!vA || !vB || vA.length === 0 || vB.length === 0) {
      return fallback;
    }

    var minD = Infinity;
    var dists = new Array(vB.length);
    for (var i = 0; i < vB.length; i += 1) {
      var pb = vB[i];
      var best = Infinity;
      for (var j = 0; j < vA.length; j += 1) {
        var d = approxDistMeters(vA[j], pb);
        if (d < best) best = d;
      }
      if (best < minD) minD = best;
      dists[i] = best;
    }

    // Притягиваем к границе только реальных смежных соседей (<= 450 м по границе / через реку)
    if (minD > 450) {
      return fallback;
    }

    var sumLat = 0;
    var sumLng = 0;
    var count = 0;
    var band = minD + 850;
    for (var k = 0; k < vB.length; k += 1) {
      if (dists[k] <= band) {
        sumLat += vB[k][0];
        sumLng += vB[k][1];
        count += 1;
      }
    }
    if (count === 0) {
      return fallback;
    }

    var midLat = sumLat / count;
    var midLng = sumLng / count;
    var homeB = neighborMeta.anchor;
    var homeA = DISTRICT_BADGE_ANCHORS[activeId] || [midLat, midLng];

    // Сдвигаем герб чуть вглубь соседнего района, чтобы не закрывал знаки «?» активного района
    var stepMeters = 320;
    var activeLayer = districtLayerById[activeId];
    if (activeLayer && activeLayer.getBounds) {
      var bA = activeLayer.getBounds();
      var spanMeters = approxDistMeters([bA.getSouth(), bA.getWest()], [bA.getNorth(), bA.getEast()]);
      stepMeters = Math.min(760, Math.max(220, spanMeters * 0.042));
    }

    var vy = homeB[0] - midLat;
    var vx = (homeB[1] - midLng) * 0.5;
    var len = Math.hypot(vx, vy) || 1;
    var pLat = midLat + (vy / len) * (stepMeters / 111320);
    var pLng = midLng + (vx / len) * (stepMeters / (111320 * 0.5));

    // Направляем подпись наружу от центра активного района
    var outY = pLat - homeA[0];
    var outX = (pLng - homeA[1]) * 0.5;
    var platePos;
    if (Math.abs(outY) >= Math.abs(outX)) {
      platePos = outY >= 0 ? 'top' : 'bottom';
    } else {
      platePos = outX >= 0 ? 'right' : 'left';
    }

    return {
      anchor: [pLat, pLng],
      platePos: platePos,
      isAdjacent: true
    };
  }

  function applyNeighborBadgeDeconfliction() {
    if (!map || !districtBadgesLayer || !currentSelectedDistrictId || isWorldMapMode() || isStreetZoom()) {
      return;
    }
    var items = [];
    districtBadgesLayer.eachLayer(function (marker) {
      var el = marker.getElement && marker.getElement();
      if (!el) return;
      el.style.setProperty('--nudge-x', '0px');
      el.style.setProperty('--nudge-y', '0px');
      var lp = map.latLngToLayerPoint(marker.getLatLng());
      items.push({ el: el, bx: lp.x, by: lp.y, dx: 0, dy: 0 });
    });

    var minDist = 66;
    var maxNudge = 44;
    for (var iter = 0; iter < 4; iter += 1) {
      for (var i = 0; i < items.length; i += 1) {
        for (var j = i + 1; j < items.length; j += 1) {
          var a = items[i];
          var b = items[j];
          var vx = (b.bx + b.dx) - (a.bx + a.dx);
          var vy = (b.by + b.dy) - (a.by + a.dy);
          var dist = Math.hypot(vx, vy);
          if (dist < minDist) {
            var ux = dist < 0.01 ? Math.cos(i * 1.7 + j) : vx / dist;
            var uy = dist < 0.01 ? Math.sin(i * 1.7 + j) : vy / dist;
            var push = (minDist - dist) * 0.5;
            a.dx -= ux * push;
            a.dy -= uy * push;
            b.dx += ux * push;
            b.dy += uy * push;
          }
        }
      }
      for (var k = 0; k < items.length; k += 1) {
        var len = Math.hypot(items[k].dx, items[k].dy);
        if (len > maxNudge) {
          items[k].dx *= maxNudge / len;
          items[k].dy *= maxNudge / len;
        }
      }
    }

    for (var m = 0; m < items.length; m += 1) {
      items[m].el.style.setProperty('--nudge-x', Math.round(items[m].dx) + 'px');
      items[m].el.style.setProperty('--nudge-y', Math.round(items[m].dy) + 'px');
    }
  }

  function renderDistrictBadges() {
    if (!districtBadgesLayer) {
      return;
    }
    districtBadgesLayer.clearLayers();

    districtMetaList.forEach(function (meta) {
      // В выбранном районе скрываем его собственный герб, оставляя 17 гербов соседей для перехода в 1 клик
      if (currentSelectedDistrictId && meta.id === currentSelectedDistrictId) {
        return;
      }

      var stat = currentStats[meta.id] || { discovered: 0, total: 0 };
      var pct = stat.total > 0 ? Math.floor((stat.discovered / stat.total) * 100) : 0;
      var isCleared = stat.total > 0 && stat.discovered === stat.total;
      var milestone = '';
      if (isCleared) milestone = '✓';
      else if (pct >= 75) milestone = '75%';
      else if (pct >= 50) milestone = '50%';
      else if (pct >= 25) milestone = '25%';

      var iconSvg = DISTRICT_ICONS[meta.id] || DISTRICT_ICONS.tsentralny;
      var placement = currentSelectedDistrictId
        ? computeBorderAnchor(currentSelectedDistrictId, meta)
        : { anchor: meta.anchor, platePos: DISTRICT_PLATE_POS[meta.id] || 'bottom', isAdjacent: false };
      var platePos = placement.platePos;
      var clearedMark = isCleared ? ' ✓' : '';
      var barHtml = stat.discovered > 0
        ? '<span class="district-badge__bar" style="width:' + Math.min(100, pct) + '%"></span>'
        : '';
      var milestoneHtml = milestone
        ? '<span class="district-badge__milestone">' + milestone + '</span>'
        : '';

      var html =
        '<div class="district-badge district-badge--plate-' + platePos +
        (isCleared ? ' is-cleared' : '') +
        (placement.isAdjacent ? ' is-border-neighbor' : '') + '">' +
        '<div class="district-badge__icon">' + iconSvg + barHtml + milestoneHtml + '</div>' +
        '<div class="district-badge__plate">' +
        '<span class="district-badge__name">' + escapeHtml(meta.name) + clearedMark + '</span>' +
        '<span class="district-badge__count">' + stat.discovered + '/' + stat.total + '</span>' +
        '</div>' +
        '</div>';

      var marker = L.marker(placement.anchor, {
        icon: L.divIcon({
          html: html,
          className: 'district-badge-wrapper',
          iconSize: [44, 44],
          iconAnchor: [22, 22]
        }),
        zIndexOffset: placement.isAdjacent ? 260 : 200
      });

      marker.on('click', function () {
        callbacks.onDistrictClick(meta.id);
      });

      marker.on('mouseover', function () {
        var layer = districtLayerById[meta.id];
        hoveredDistrictId = meta.id;
        if (layer) {
          layer.setStyle(getDistrictStyle(meta.id));
        }
      });

      marker.on('mouseout', function () {
        var layer = districtLayerById[meta.id];
        hoveredDistrictId = null;
        if (layer) {
          layer.setStyle(getDistrictStyle(meta.id));
        }
      });

      districtBadgesLayer.addLayer(marker);
    });
  }

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderMetro(stations, visible) {
    if (!metroLayer || !map) {
      return;
    }
    metroLayer.clearLayers();

    (stations || []).forEach(function (station) {
      var linesArr = Array.isArray(station.lines) && station.lines.length > 0
        ? station.lines
        : [{ line: station.line, color: station.color, name: station.name }];

      var barsHtml = linesArr
        .map(function (ln) {
          return '<span class="metro-bar" style="background-color:' + escapeHtml(ln.color) + '"></span>';
        })
        .join('');

      var html =
        '<div class="metro-marker">' +
        '<img class="metro-icon" src="assets/metro-line-' + station.line + '.png" alt="">' +
        '<span class="metro-label">' +
        '<span class="metro-bars">' + barsHtml + '</span>' +
        '<span class="metro-label__text">' + escapeHtml(station.name) + '</span>' +
        '</span>' +
        '</div>';

      var icon = L.divIcon({
        html: html,
        className: 'metro-marker-wrapper',
        iconSize: [20, 25],
        iconAnchor: [0, 0]
      });

      var marker = L.marker([station.lat, station.lng], {
        icon: icon,
        zIndexOffset: -100
      });
      marker._deconflictMobility = 0.35;

      marker.bindTooltip(escapeHtml(station.name + ' · ' + station.lineName), {
        direction: 'top',
        offset: [0, -24],
        className: 'map-tooltip'
      });

      marker.on('click', function () {
        marker.closeTooltip();
        var targetZoom = Math.max(map.getZoom(), 14);
        map.setView([station.lat, station.lng], targetZoom, { animate: true });
      });

      metroLayer.addLayer(marker);
    });

    setMetroVisible(visible !== false);
  }

  function setMetroVisible(visible) {
    metroVisible = Boolean(visible);
    syncZoomMode();
  }

  function renderRail(stations, visible) {
    if (!railLayer || !map) {
      return;
    }
    railLayer.clearLayers();

    (stations || []).forEach(function (station) {
      var isTerminal = station.type === 'terminal';
      var markerClass = isTerminal
        ? 'transit-marker transit-marker--rail transit-marker--terminal'
        : 'transit-marker transit-marker--rail';
      var size = isTerminal ? 23 : 20;
      var anchor = isTerminal ? 11.5 : 10;
      var typeLabel = isTerminal ? 'Вокзал' : (station.type === 'station' ? 'ЖД-станция' : 'Платформа');

      var html =
        '<div class="' + markerClass + '">' +
        '<span class="transit-marker__icon">' + MapIcons.rail + '</span>' +
        '<span class="transit-marker__label">' + escapeHtml(station.name) + '</span>' +
        '</div>';

      var marker = L.marker([station.lat, station.lng], {
        icon: L.divIcon({
          html: html,
          className: 'transit-marker-wrapper',
          iconSize: [size, size],
          iconAnchor: [anchor, anchor]
        }),
        zIndexOffset: isTerminal ? -60 : -110
      });
      marker._deconflictMobility = isTerminal ? 0.35 : 0.65;

      marker.bindTooltip(escapeHtml(station.name + ' · ' + typeLabel), {
        direction: 'top',
        offset: [0, -14],
        className: 'map-tooltip'
      });

      marker.on('click', function () {
        marker.closeTooltip();
        var targetZoom = Math.max(map.getZoom(), 14);
        map.setView([station.lat, station.lng], targetZoom, { animate: true });
      });

      railLayer.addLayer(marker);
    });

    setRailVisible(visible !== false);
  }

  function setRailVisible(visible) {
    railVisible = Boolean(visible);
    syncZoomMode();
  }

  function renderPorts(ports, visible) {
    if (!portsLayer || !map) {
      return;
    }
    portsLayer.clearLayers();

    (ports || []).forEach(function (port) {
      var html =
        '<div class="transit-marker transit-marker--port">' +
        '<span class="transit-marker__icon">' + MapIcons.port + '</span>' +
        '<span class="transit-marker__label">' + escapeHtml(port.name) + '</span>' +
        '</div>';

      var marker = L.marker([port.lat, port.lng], {
        icon: L.divIcon({
          html: html,
          className: 'transit-marker-wrapper',
          iconSize: [20, 20],
          iconAnchor: [10, 10]
        }),
        zIndexOffset: -90
      });
      marker._deconflictMobility = 0.65;

      var tip = port.note ? port.name + ' · ' + port.note : port.name;
      marker.bindTooltip(escapeHtml(tip), {
        direction: 'top',
        offset: [0, -14],
        className: 'map-tooltip'
      });

      marker.on('click', function () {
        marker.closeTooltip();
        var targetZoom = Math.max(map.getZoom(), 14);
        map.setView([port.lat, port.lng], targetZoom, { animate: true });
      });

      portsLayer.addLayer(marker);
    });

    setPortsVisible(visible !== false);
  }

  function setPortsVisible(visible) {
    portsVisible = Boolean(visible);
    syncZoomMode();
  }

  function getDistrictStyle(districtId) {
    var stat = currentStats[districtId] || { discovered: 0, total: 0 };
    var isCleared = stat.total > 0 && stat.discovered === stat.total;
    var isSelected = districtId === currentSelectedDistrictId;
    var isHovered = districtId === hoveredDistrictId;

    if (isSelected) {
      return {
        color: isCleared ? '#C9A45C' : '#8A6F43',
        weight: 2,
        opacity: 0.95,
        fillColor: '#C9A45C',
        fillOpacity: isHovered ? 0.22 : 0.14
      };
    }

    if (isHovered) {
      return {
        color: isCleared ? '#C9A45C' : '#7A633E',
        weight: 1.5,
        opacity: 0.9,
        fillColor: '#C9A45C',
        fillOpacity: isCleared ? 0.2 : 0.13
      };
    }

    if (isCleared) {
      return {
        color: '#C9A45C',
        weight: 1.4,
        opacity: 0.85,
        fillColor: '#C9A45C',
        fillOpacity: 0.08
      };
    }

    return {
      color: '#5C4B32',
      weight: 1,
      opacity: 0.65,
      fillColor: '#8B744F',
      fillOpacity: 0.03
    };
  }

  function formatDistrictTooltip(name, districtId) {
    var stat = currentStats[districtId] || { discovered: 0, total: 0 };
    var pct = stat.total > 0 ? Math.floor((stat.discovered / stat.total) * 100) : 0;
    var isCleared = stat.total > 0 && stat.discovered === stat.total;
    var suffix = '';
    if (isCleared) suffix = ' ✓';
    else if (pct >= 75) suffix = ' (75%)';
    else if (pct >= 50) suffix = ' (50%)';
    else if (pct >= 25) suffix = ' (25%)';
    return name + ' · ' + stat.discovered + ' / ' + stat.total + suffix;
  }

  function closeAllDistrictTooltips() {
    hoveredDistrictId = null;
    if (districtHoverTooltip && map && map.hasLayer(districtHoverTooltip)) {
      map.removeLayer(districtHoverTooltip);
    }
    if (!districtsLayer) {
      return;
    }
    districtsLayer.eachLayer(function (layer) {
      var props = layer.feature && layer.feature.properties;
      if (props) {
        layer.setStyle(getDistrictStyle(props.id));
      }
    });
  }

  function showDistrictHoverTooltip(districtName, districtId, latlng) {
    if (!map || !districtHoverTooltip || isMapDragging || isPointerDown || currentSelectedDistrictId || !latlng) {
      return;
    }
    districtHoverTooltip.setContent(formatDistrictTooltip(escapeHtml(districtName), districtId));
    districtHoverTooltip.setLatLng(latlng);
    if (!map.hasLayer(districtHoverTooltip)) {
      districtHoverTooltip.addTo(map);
    }
  }

  function setFogBands(fogGeojson) {
    if (!map || !fogGeojson || !Array.isArray(fogGeojson.features)) {
      return;
    }

    if (!fogRenderer) {
      fogRenderer = L.svg({ pane: 'outsideFogPane', padding: 2.0 });
    }

    if (outsideMaskLayer) {
      map.removeLayer(outsideMaskLayer);
    }

    // 8 вложенных сглаженных полос светлого тумана с буфером 5 км вокруг СПб и чистой акваторией
    outsideMaskLayer = L.geoJSON(fogGeojson, {
      pane: 'outsideFogPane',
      renderer: fogRenderer,
      interactive: false,
      style: function (feature) {
        var props = feature && feature.properties;
        return {
          stroke: false,
          fill: true,
          fillColor: '#CCC6B8',
          fillOpacity: props && Number.isFinite(props.fillOpacity) ? props.fillOpacity : 0.2,
          fillRule: 'evenodd'
        };
      }
    }).addTo(map);
  }

  function setDistricts(geojson, stats, selectedDistrictId) {
    currentStats = stats || {};
    currentSelectedDistrictId = selectedDistrictId || null;
    districtLayerById = {};
    districtVertsById = {};
    districtMetaList = [];

    if (districtsLayer) {
      map.removeLayer(districtsLayer);
    }

    districtsLayer = L.geoJSON(geojson, {
      style: function (feature) {
        return getDistrictStyle(feature.properties.id);
      },
      onEachFeature: function (feature, layer) {
        var districtId = feature.properties.id;
        var districtName = feature.properties.name;
        districtLayerById[districtId] = layer;
        districtVertsById[districtId] = extractSampledVerts(feature);

        var fallbackCenter = layer.getBounds().getCenter();
        var anchor = DISTRICT_BADGE_ANCHORS[districtId] || [fallbackCenter.lat, fallbackCenter.lng];
        districtMetaList.push({
          id: districtId,
          name: districtName,
          anchor: anchor
        });

        layer.on('mouseover', function (e) {
          if (isMapDragging || isPointerDown || currentSelectedDistrictId) {
            closeAllDistrictTooltips();
            return;
          }
          hoveredDistrictId = districtId;
          layer.setStyle(getDistrictStyle(districtId));
          showDistrictHoverTooltip(districtName, districtId, e.latlng);
        });

        layer.on('mousemove', function (e) {
          if (isMapDragging || isPointerDown || currentSelectedDistrictId) {
            closeAllDistrictTooltips();
            return;
          }
          if (hoveredDistrictId !== districtId) {
            hoveredDistrictId = districtId;
            layer.setStyle(getDistrictStyle(districtId));
          }
          showDistrictHoverTooltip(districtName, districtId, e.latlng);
        });

        layer.on('mouseout', function () {
          hoveredDistrictId = null;
          layer.setStyle(getDistrictStyle(districtId));
          if (districtHoverTooltip && map && map.hasLayer(districtHoverTooltip)) {
            map.removeLayer(districtHoverTooltip);
          }
        });

        layer.on('click', function () {
          closeAllDistrictTooltips();
          callbacks.onDistrictClick(districtId);
        });
      }
    }).addTo(map);

    renderDistrictBadges();
    syncZoomMode();
  }

  function updateDistrictStyles(stats, selectedDistrictId) {
    currentStats = stats || {};
    currentSelectedDistrictId = selectedDistrictId || null;

    if (!districtsLayer) {
      return;
    }

    districtsLayer.eachLayer(function (layer) {
      var props = layer.feature && layer.feature.properties;
      if (!props) {
        return;
      }
      layer.setStyle(getDistrictStyle(props.id));
    });

    renderDistrictBadges();
    syncZoomMode();
  }

  function createPlaceMarker(place, isDiscovered) {
    var icon;
    var tooltipText;
    var zOffset = 100;

    if (isDiscovered) {
      var catSvg = MapIcons[place.category] || MapIcons.history;
      icon = L.divIcon({
        html:
          '<div class="marker-discovered-wrap">' +
          '<div class="marker-discovered">' + catSvg + '</div>' +
          '<span class="marker-discovered__label">' + escapeHtml(place.name) + '</span>' +
          '</div>',
        className: 'custom-marker',
        iconSize: [22, 22],
        iconAnchor: [11, 11]
      });
      tooltipText = escapeHtml(place.name);
    } else {
      var tier = place.tier || 'standard';
      var unknownSvg = MapIcons.unknownStandard;
      tooltipText = 'Неизвестное место';

      if (tier === 'famous') {
        unknownSvg = MapIcons.unknownFamous;
        zOffset = 90;
        tooltipText = 'Известное место';
      } else if (tier === 'unusual') {
        unknownSvg = MapIcons.unknownUnusual;
        zOffset = 120;
        tooltipText = 'Неординарное место';
      }

      icon = L.divIcon({
        html: '<div class="marker-unknown marker-unknown--' + tier + '">' + unknownSvg + '</div>',
        className: 'custom-marker',
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      });
    }

    var marker = L.marker([place.lat, place.lng], {
      icon: icon,
      zIndexOffset: isDiscovered ? 75 : zOffset
    });
    marker._isDiscovered = isDiscovered;

    if (!IS_TOUCH_DEVICE || isDiscovered) {
      marker.bindTooltip(tooltipText, {
        direction: 'top',
        offset: [0, -10],
        className: 'map-tooltip'
      });
    }

    marker.on('click', function () {
      marker.closeTooltip();
      clearTargetHighlight();
      callbacks.onPlaceClick(place);
    });

    return marker;
  }

  // Логика показа маркеров (Вариант 2):
  // - На обзоре района (zoom < 14.25): только знаки активного района (соседи свёрнуты в гербы)
  // - На уровне улиц (zoom >= 14.25): активный + ближайшие соседние точки в видимой области
  function syncVisiblePlaceMarkers() {
    if (!map || !directPlacesLayer || isWorldMapMode()) {
      return;
    }

    var streetZoom = isStreetZoom();
    var paddedBounds = map.getBounds().pad(streetZoom ? 0.35 : 0.45);
    var shouldKeep = {};

    for (var i = 0; i < allFilteredPlaces.length; i += 1) {
      var place = allFilteredPlaces[i];
      if (!streetZoom && currentSelectedDistrictId && place.district !== currentSelectedDistrictId) {
        continue;
      }
      if (!paddedBounds.contains([place.lat, place.lng])) {
        continue;
      }
      shouldKeep[place.id] = true;
      var isDiscovered = currentDiscoveredSet.has(place.id);
      var existing = activePlaceMarkersById[place.id];

      if (existing && existing._isDiscovered === isDiscovered) {
        continue;
      }
      if (existing) {
        directPlacesLayer.removeLayer(existing);
      }
      var marker = createPlaceMarker(place, isDiscovered);
      activePlaceMarkersById[place.id] = marker;
      directPlacesLayer.addLayer(marker);
    }

    var ids = Object.keys(activePlaceMarkersById);
    for (var k = 0; k < ids.length; k += 1) {
      var id = ids[k];
      if (!shouldKeep[id]) {
        directPlacesLayer.removeLayer(activePlaceMarkersById[id]);
        delete activePlaceMarkersById[id];
      }
    }
  }

  function renderPlaces(places, discoveredSet) {
    if (!directPlacesLayer) {
      return;
    }

    allFilteredPlaces = Array.isArray(places) ? places : [];
    currentDiscoveredSet = discoveredSet instanceof Set ? discoveredSet : new Set();

    if (isWorldMapMode()) {
      directPlacesLayer.clearLayers();
      activePlaceMarkersById = {};
      return;
    }

    syncVisiblePlaceMarkers();
    scheduleDeconfliction();
  }

  function getFitPadding() {
    if (window.innerWidth > 768) {
      return {
        paddingTopLeft: [300, 56],
        paddingBottomRight: [56, 84]
      };
    }
    return {
      paddingTopLeft: [24, 66],
      paddingBottomRight: [24, 34]
    };
  }

  function clearTargetHighlight() {
    if (targetTimer) {
      clearTimeout(targetTimer);
      targetTimer = null;
    }
    if (targetLayer) {
      targetLayer.clearLayers();
    }
  }

  function highlightTargetPlace(place) {
    if (!map || !targetLayer || !place) {
      return;
    }
    clearTargetHighlight();

    var targetZoom = Math.max(map.getZoom(), 13);
    isFittingDistrict = true;
    map.setView([place.lat, place.lng], targetZoom, { animate: false });
    if (window.innerWidth > 768) {
      var pt = map.latLngToContainerPoint([place.lat, place.lng]);
      if (pt.x < 280) {
        map.panBy([-(280 - pt.x + 80), 0], { animate: false });
      }
    }
    isFittingDistrict = false;
    syncZoomMode();

    var reticle = L.marker([place.lat, place.lng], {
      icon: L.divIcon({
        html: '<div class="target-reticle"></div>',
        className: 'target-reticle-wrapper',
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      }),
      interactive: false,
      zIndexOffset: 500
    });
    targetLayer.addLayer(reticle);

    targetTimer = setTimeout(clearTargetHighlight, 6000);
  }

  function focusDistrict(districtId, districtPlaces) {
    clearTargetHighlight();
    closeAllDistrictTooltips();
    var layer = districtLayerById[districtId];
    if (!layer || !map) {
      return;
    }

    var bounds = null;
    if (Array.isArray(districtPlaces) && districtPlaces.length > 0) {
      var latLngs = districtPlaces
        .filter(function (p) { return p && Number.isFinite(p.lat) && Number.isFinite(p.lng); })
        .map(function (p) { return [p.lat, p.lng]; });
      if (latLngs.length > 0) {
        bounds = L.latLngBounds(latLngs);
      }
    }
    if (!bounds || !bounds.isValid()) {
      bounds = layer.getBounds();
    }

    if (bounds && bounds.isValid()) {
      isFittingDistrict = true;
      currentSelectedDistrictId = districtId;
      if (preferredDistrictZoom !== null) {
        map.setView(bounds.getCenter(), preferredDistrictZoom, { animate: false });
        if (window.innerWidth > 768) {
          map.panBy([-130, 0], { animate: false });
        }
      } else {
        var pad = getFitPadding();
        map.fitBounds(bounds, {
          paddingTopLeft: pad.paddingTopLeft,
          paddingBottomRight: pad.paddingBottomRight,
          maxZoom: 15,
          animate: false
        });
      }
      isFittingDistrict = false;
      selectedDistrictBaseZoom = map.getZoom();
    }
    renderDistrictBadges();
    syncZoomMode();
  }

  function setPreferredDistrictZoom(zoomValue, currentDistrictPlaces) {
    preferredDistrictZoom = Number.isFinite(zoomValue) ? zoomValue : null;
    if (!map || !currentSelectedDistrictId) {
      return;
    }
    if (preferredDistrictZoom !== null) {
      isFittingDistrict = true;
      map.setZoom(preferredDistrictZoom, { animate: false });
      isFittingDistrict = false;
      selectedDistrictBaseZoom = map.getZoom();
      syncZoomMode();
    } else {
      focusDistrict(currentSelectedDistrictId, currentDistrictPlaces);
    }
  }

  function setMarkerScale(scale) {
    if (!mapEl) {
      return;
    }
    var num = parseFloat(scale);
    var clamped = Number.isFinite(num) ? Math.min(2, Math.max(0.8, num)) : 1.2;
    currentMarkerScale = clamped;
    mapEl.style.setProperty('--marker-scale', String(clamped));
    scheduleDeconfliction();
  }

  function setMapTheme(themeId) {
    if (!mapEl) {
      return;
    }
    mapEl.classList.remove('map-theme-engraving', 'map-theme-dusk');
    if (themeId === 'engraving') {
      mapEl.classList.add('map-theme-engraving');
    } else if (themeId === 'dusk') {
      mapEl.classList.add('map-theme-dusk');
    }
  }

  function pulseWitcherSense() {
    if (!mapEl) {
      return;
    }
    if (witcherSenseTimer) {
      clearTimeout(witcherSenseTimer);
    }
    mapEl.classList.add('map-witcher-sense');
    witcherSenseTimer = setTimeout(function () {
      mapEl.classList.remove('map-witcher-sense');
      witcherSenseTimer = null;
    }, 5000);
  }

  function showUserLocation(lat, lng) {
    if (!map || !userLocationLayer || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      return;
    }
    userLocationLayer.clearLayers();

    var marker = L.marker([lat, lng], {
      icon: L.divIcon({
        html: '<div class="user-loc-pin"></div>',
        className: 'user-loc-wrapper',
        iconSize: [18, 18],
        iconAnchor: [9, 9]
      }),
      zIndexOffset: 450
    });
    marker.bindTooltip('Вы здесь', {
      direction: 'top',
      offset: [0, -12],
      className: 'map-tooltip'
    });
    userLocationLayer.addLayer(marker);

    var targetZoom = Math.max(map.getZoom(), 14);
    isFittingDistrict = true;
    map.setView([lat, lng], targetZoom, { animate: true });
    isFittingDistrict = false;
    syncZoomMode();
  }

  function resetView() {
    clearTargetHighlight();
    closeAllDistrictTooltips();
    if (!map) {
      return;
    }
    isFittingDistrict = true;
    currentSelectedDistrictId = null;
    selectedDistrictBaseZoom = null;
    var isDesktop = window.innerWidth > 768;
    map.setMinZoom(isDesktop ? 9.25 : 8.25);
    var padTopLeft = isDesktop ? [288, 28] : [36, 66];
    var padBottomRight = isDesktop ? [28, 76] : [36, 36];
    map.fitBounds(WORLD_OVERVIEW_BOUNDS, {
      paddingTopLeft: padTopLeft,
      paddingBottomRight: padBottomRight,
      maxZoom: isDesktop ? SPB_WORLD_MAX_ZOOM : 9.25,
      animate: false
    });
    worldOverviewZoom = map.getZoom();
    map.setMinZoom(worldOverviewZoom);
    isFittingDistrict = false;
    renderDistrictBadges();
    syncZoomMode();
  }

  function focusPlace(place) {
    if (!map || !place) {
      return;
    }
    var targetZoom = Math.max(map.getZoom(), 13);
    map.setView([place.lat, place.lng], targetZoom, { animate: true });
  }

  window.MapIcons = MapIcons;
  window.SpbMap = {
    init: init,
    setFogBands: setFogBands,
    setDistricts: setDistricts,
    updateDistrictStyles: updateDistrictStyles,
    renderPlaces: renderPlaces,
    renderMetro: renderMetro,
    setMetroVisible: setMetroVisible,
    renderRail: renderRail,
    setRailVisible: setRailVisible,
    renderPorts: renderPorts,
    setPortsVisible: setPortsVisible,
    setMarkerScale: setMarkerScale,
    setMapTheme: setMapTheme,
    pulseWitcherSense: pulseWitcherSense,
    focusDistrict: focusDistrict,
    setPreferredDistrictZoom: setPreferredDistrictZoom,
    highlightTargetPlace: highlightTargetPlace,
    clearTargetHighlight: clearTargetHighlight,
    showUserLocation: showUserLocation,
    resetView: resetView,
    focusPlace: focusPlace
  };
})();
