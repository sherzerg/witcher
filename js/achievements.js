/* ==========================================================================
   js/achievements.js — Система наград, трофеев и ведьмачьих контрактов
   Все статусы пересчитываются из связки places.json + discoveredIds
   без хранения лишних данных в localStorage и без спойлеров названий мест.
   ========================================================================== */

(function () {
  'use strict';

  var SUBURB_DISTRICTS = {
    kronshtadtsky: true,
    petrodvortsovy: true,
    pushkinsky: true,
    kurortny: true,
    kolpinsky: true
  };

  var ISLAND_DISTRICTS = {
    kronshtadtsky: true,
    vasileostrovsky: true
  };

  var THEME_REGEX = {
    lighthouses: /маяк|створн/i,
    forts: /форт|крепост|бастион|батаре/i,
    towers: /башн|каланч|колокольн|водонапорн/i,
    courtyards: /двор|колодец|подворотн|арк/i,
    industrial: /завод|фабрик|газгольдер|депо|верф|водонапорн|электростанц/i,
    palaces: /дворец|усадьб|особняк/i
  };

  // Единый набор плоских SVG-печатей (stroke-width="1.75", острые углы)
  var ICONS = {
    boot:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M7 4v10l-2 2v4h14v-3l-5-3V4z"/><path d="M5 17h14"/>' +
      '</svg>',
    compass:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<circle cx="12" cy="12" r="8"/><polygon points="12,6.5 14.2,12 12,17.5 9.8,12"/>' +
      '</svg>',
    shield:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M5 4h14v8l-7 8-7-8z"/><path d="M12 4v16"/>' +
      '</svg>',
    crown:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M3 18h18V8l-4.5 4L12 5l-4.5 7L3 8z"/>' +
      '</svg>',
    anchor:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<circle cx="12" cy="5.5" r="2"/><path d="M12 7.5v12M8.5 10.5h7"/><path d="M5.5 13.5a6.5 6.5 0 0 0 13 0"/>' +
      '</svg>',
    flag:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M6 20V4h12l-3 4.5L18 13H6"/>' +
      '</svg>',
    star:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<polygon points="12,3 14.8,9.2 21,9.8 16.2,14 17.6,20.5 12,17 6.4,20.5 7.8,14 3,9.8 9.2,9.2"/>' +
      '</svg>',
    spark:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z"/>' +
      '</svg>',
    columns:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M3 9l9-5 9 5M5 9v10M9.5 9v10M14.5 9v10M19 9v10M3 19h18"/>' +
      '</svg>',
    scroll:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M6 4h11v16H6zM9 8h5M9 12h5M9 16h3M17 7h2v11h-2"/>' +
      '</svg>',
    tree:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M12 3l6 8h-3.5l4 6H5.5l4-6H6zM12 17v4"/>' +
      '</svg>',
    frame:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<rect x="4" y="4" width="16" height="16"/><path d="M4 16l5-5 4 4 3-3 4 4"/><circle cx="9" cy="8.5" r="1.25"/>' +
      '</svg>',
    lighthouse:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M9 20h6l-1.2-11h-3.6zM8 9h8M10 9V6h4v3M12 3v2M5 7h2M17 7h2"/>' +
      '</svg>',
    fort:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M4 20h16V8h-3v3h-3V8h-4v3H7V8H4zM10 20v-5h4v5"/>' +
      '</svg>',
    tower:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M7 20h10M9 20V9l3-6 3 6v11M9 12h6M9 16h6"/>' +
      '</svg>',
    arch:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M4 20V5h16v15M8 20v-7a4 4 0 0 1 8 0v7"/>' +
      '</svg>',
    factory:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M3 20h18V10l-6 4v-4l-6 4V5H5v15"/>' +
      '</svg>',
    palace:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">' +
      '<path d="M3 19h18M5 19v-7h14v7M8 12a4 4 0 0 1 8 0M12 5v3M10 19v-4h4v4"/>' +
      '</svg>'
  };

  function buildContext(places, discoveredSet, stats) {
    var totalPlaces = places.length;
    var discoveredCount = 0;
    var districtsVisited = {};
    var clearedDistricts = 0;
    var islandCount = 0;
    var suburbCount = 0;
    var tierCounts = { famous: 0, standard: 0, unusual: 0 };
    var catCounts = { architecture: 0, viewpoint: 0, history: 0, nature: 0, art: 0 };
    var themeCounts = {
      lighthouses: 0,
      forts: 0,
      towers: 0,
      courtyards: 0,
      industrial: 0,
      palaces: 0
    };

    for (var i = 0; i < places.length; i++) {
      var p = places[i];
      if (!discoveredSet.has(p.id)) {
        continue;
      }
      discoveredCount += 1;
      if (p.district) {
        districtsVisited[p.district] = true;
        if (ISLAND_DISTRICTS[p.district]) islandCount += 1;
        if (SUBURB_DISTRICTS[p.district]) suburbCount += 1;
      }
      var tier = p.tier || 'standard';
      if (tierCounts[tier] !== undefined) tierCounts[tier] += 1;
      if (catCounts[p.category] !== undefined) catCounts[p.category] += 1;

      var hay = (p.name || '') + ' ' + (p.description || '');
      if (THEME_REGEX.lighthouses.test(hay)) themeCounts.lighthouses += 1;
      if (THEME_REGEX.forts.test(hay)) themeCounts.forts += 1;
      if (THEME_REGEX.towers.test(hay)) themeCounts.towers += 1;
      if (THEME_REGEX.courtyards.test(hay)) themeCounts.courtyards += 1;
      if (THEME_REGEX.industrial.test(hay)) themeCounts.industrial += 1;
      if (THEME_REGEX.palaces.test(hay)) themeCounts.palaces += 1;
    }

    var perDistrict = (stats && stats.perDistrict) || {};
    var districtKeys = Object.keys(perDistrict);
    for (var d = 0; d < districtKeys.length; d++) {
      var st = perDistrict[districtKeys[d]];
      if (st && st.total > 0 && st.discovered >= st.total) {
        clearedDistricts += 1;
      }
    }

    return {
      totalPlaces: totalPlaces,
      totalDistricts: districtKeys.length || 18,
      discoveredCount: discoveredCount,
      districtsVisitedCount: Object.keys(districtsVisited).length,
      clearedDistricts: clearedDistricts,
      islandCount: islandCount,
      suburbCount: suburbCount,
      tierCounts: tierCounts,
      catCounts: catCounts,
      themeCounts: themeCounts
    };
  }

  // 25 трофеев в 4 группах (условия без спойлеров конкретных мест)
  var DEFINITIONS = [
    // --- Группа 1: Вехи исследователя ---
    {
      id: 'milestone-1',
      group: 'milestone',
      groupLabel: 'Вехи',
      title: 'Первый шаг',
      conditionText: 'Откройте 1 любое место на карте',
      rewardLabel: 'Титул «Путник у ворот»',
      rewardType: 'title',
      rewardTitle: 'Путник у ворот',
      rankOrder: 1,
      icon: ICONS.boot,
      progress: function (c) { return { current: c.discoveredCount, target: 1 }; }
    },
    {
      id: 'milestone-10',
      group: 'milestone',
      groupLabel: 'Вехи',
      title: 'Следопыт Невы',
      conditionText: 'Откройте 10 мест в Санкт-Петербурге',
      rewardLabel: 'Титул «Следопыт Невы» + стиль карты «Гравюра»',
      rewardType: 'theme',
      rewardTitle: 'Следопыт Невы',
      rewardTheme: 'engraving',
      rewardThemeLabel: 'Гравюра',
      rankOrder: 2,
      icon: ICONS.compass,
      progress: function (c) { return { current: c.discoveredCount, target: 10 }; }
    },
    {
      id: 'milestone-50',
      group: 'milestone',
      groupLabel: 'Вехи',
      title: 'Знаток кварталов',
      conditionText: 'Откройте 50 мест в городе',
      rewardLabel: 'Титул «Знаток кварталов» + стиль карты «Сумерки»',
      rewardType: 'theme',
      rewardTitle: 'Знаток кварталов',
      rewardTheme: 'dusk',
      rewardThemeLabel: 'Сумерки',
      rankOrder: 3,
      icon: ICONS.shield,
      progress: function (c) { return { current: c.discoveredCount, target: 50 }; }
    },
    {
      id: 'milestone-150',
      group: 'milestone',
      groupLabel: 'Вехи',
      title: 'Хранитель переулков',
      conditionText: 'Откройте 150 мест в Санкт-Петербурге',
      rewardLabel: 'Титул «Хранитель переулков»',
      rewardType: 'title',
      rewardTitle: 'Хранитель переулков',
      rankOrder: 4,
      icon: ICONS.star,
      progress: function (c) { return { current: c.discoveredCount, target: 150 }; }
    },
    {
      id: 'milestone-500',
      group: 'milestone',
      groupLabel: 'Вехи',
      title: 'Магистр Петербурга',
      conditionText: 'Откройте 500 мест на карте',
      rewardLabel: 'Титул «Магистр Петербурга»',
      rewardType: 'title',
      rewardTitle: 'Магистр Петербурга',
      rankOrder: 5,
      icon: ICONS.crown,
      progress: function (c) { return { current: c.discoveredCount, target: 500 }; }
    },
    {
      id: 'milestone-all',
      group: 'milestone',
      groupLabel: 'Вехи',
      title: 'Легенда Пальмиры',
      conditionText: 'Откройте все места Санкт-Петербурга',
      rewardLabel: 'Титул «Легенда Северной Пальмиры» + золотая рамка HUD',
      rewardType: 'legend',
      rewardTitle: 'Легенда Северной Пальмиры',
      rankOrder: 6,
      icon: ICONS.crown,
      progress: function (c) { return { current: c.discoveredCount, target: Math.max(1, c.totalPlaces) }; }
    },

    // --- Группа 2: География и районы ---
    {
      id: 'geo-5-districts',
      group: 'geography',
      groupLabel: 'Районы',
      title: 'По всем берегам',
      conditionText: 'Откройте хотя бы по 1 месту в 5 разных районах',
      rewardLabel: 'Печать «Пять берегов»',
      rewardType: 'seal',
      icon: ICONS.compass,
      progress: function (c) { return { current: c.districtsVisitedCount, target: 5 }; }
    },
    {
      id: 'geo-all-districts',
      group: 'geography',
      groupLabel: 'Районы',
      title: 'Большой обход',
      conditionText: 'Откройте хотя бы по 1 месту во всех 18 районах СПб',
      rewardLabel: 'Титул «Вездесущий» + печать компаса',
      rewardType: 'title',
      rewardTitle: 'Вездесущий',
      icon: ICONS.compass,
      progress: function (c) { return { current: c.districtsVisitedCount, target: c.totalDistricts }; }
    },
    {
      id: 'geo-islands',
      group: 'geography',
      groupLabel: 'Районы',
      title: 'Островная стража',
      conditionText: 'Откройте 10 мест в Кронштадтском или Василеостровском',
      rewardLabel: 'Титул «Островной страж»',
      rewardType: 'title',
      rewardTitle: 'Островной страж',
      icon: ICONS.anchor,
      progress: function (c) { return { current: c.islandCount, target: 10 }; }
    },
    {
      id: 'geo-suburbs',
      group: 'geography',
      groupLabel: 'Районы',
      title: 'Пригородный тракт',
      conditionText: 'Откройте 15 мест в пригородах (Петергоф, Пушкин, Кронштадт, Курортный, Колпино)',
      rewardLabel: 'Титул «Странник пригородов»',
      rewardType: 'title',
      rewardTitle: 'Странник пригородов',
      icon: ICONS.flag,
      progress: function (c) { return { current: c.suburbCount, target: 15 }; }
    },
    {
      id: 'geo-clear-1',
      group: 'geography',
      groupLabel: 'Районы',
      title: 'Первая зачистка',
      conditionText: 'Зачистите любой район Санкт-Петербурга на 100%',
      rewardLabel: 'Титул «Зачистивший район»',
      rewardType: 'title',
      rewardTitle: 'Зачистивший район',
      icon: ICONS.shield,
      progress: function (c) { return { current: c.clearedDistricts, target: 1 }; }
    },
    {
      id: 'geo-clear-3',
      group: 'geography',
      groupLabel: 'Районы',
      title: 'Повелитель районов',
      conditionText: 'Зачистите 3 района на 100%',
      rewardLabel: 'Титул «Повелитель районов»',
      rewardType: 'title',
      rewardTitle: 'Повелитель районов',
      icon: ICONS.crown,
      progress: function (c) { return { current: c.clearedDistricts, target: 3 }; }
    },

    // --- Группа 3: Мастерство категорий и знаков ? ---
    {
      id: 'mastery-famous-10',
      group: 'mastery',
      groupLabel: 'Мастерство',
      title: 'Классика жанра',
      conditionText: 'Откройте 10 зелёных (известных) знаков ?',
      rewardLabel: 'Печать «Знаток классики»',
      rewardType: 'seal',
      icon: ICONS.star,
      progress: function (c) { return { current: c.tierCounts.famous, target: 10 }; }
    },
    {
      id: 'mastery-unusual-10',
      group: 'mastery',
      groupLabel: 'Мастерство',
      title: 'Охотник за диковинками',
      conditionText: 'Откройте 10 янтарных (неординарных) знаков ?',
      rewardLabel: 'Титул «Охотник за диковинками» + «Ведьмачье чутьё»',
      rewardType: 'feature',
      rewardFeature: 'witcherSense',
      rewardTitle: 'Охотник за диковинками',
      icon: ICONS.spark,
      progress: function (c) { return { current: c.tierCounts.unusual, target: 10 }; }
    },
    {
      id: 'mastery-arch-20',
      group: 'mastery',
      groupLabel: 'Мастерство',
      title: 'Каменная летопись',
      conditionText: 'Откройте 20 мест категории «Архитектура»',
      rewardLabel: 'Титул «Зодчий»',
      rewardType: 'title',
      rewardTitle: 'Зодчий',
      icon: ICONS.columns,
      progress: function (c) { return { current: c.catCounts.architecture, target: 20 }; }
    },
    {
      id: 'mastery-view-10',
      group: 'mastery',
      groupLabel: 'Мастерство',
      title: 'Взгляд с высоты',
      conditionText: 'Откройте 10 мест категории «Смотровые»',
      rewardLabel: 'Титул «Дозорный»',
      rewardType: 'title',
      rewardTitle: 'Дозорный',
      icon: ICONS.compass,
      progress: function (c) { return { current: c.catCounts.viewpoint, target: 10 }; }
    },
    {
      id: 'mastery-history-20',
      group: 'mastery',
      groupLabel: 'Мастерство',
      title: 'Шёпот веков',
      conditionText: 'Откройте 20 мест категории «История»',
      rewardLabel: 'Титул «Летописец»',
      rewardType: 'title',
      rewardTitle: 'Летописец',
      icon: ICONS.scroll,
      progress: function (c) { return { current: c.catCounts.history, target: 20 }; }
    },
    {
      id: 'mastery-nature-15',
      group: 'mastery',
      groupLabel: 'Мастерство',
      title: 'Зелёный щит',
      conditionText: 'Откройте 15 мест категории «Природа»',
      rewardLabel: 'Титул «Хранитель садов»',
      rewardType: 'title',
      rewardTitle: 'Хранитель садов',
      icon: ICONS.tree,
      progress: function (c) { return { current: c.catCounts.nature, target: 15 }; }
    },
    {
      id: 'mastery-art-15',
      group: 'mastery',
      groupLabel: 'Мастерство',
      title: 'Уличный меценат',
      conditionText: 'Откройте 15 мест категории «Арт»',
      rewardLabel: 'Титул «Ценитель арта»',
      rewardType: 'title',
      rewardTitle: 'Ценитель арта',
      icon: ICONS.frame,
      progress: function (c) { return { current: c.catCounts.art, target: 15 }; }
    },

    // --- Группа 4: Тематические контракты ---
    {
      id: 'contract-lighthouses',
      group: 'contract',
      groupLabel: 'Контракт',
      title: 'Смотритель маяков',
      conditionText: 'Откройте 3 маяка или створных знака в черте СПб',
      rewardLabel: 'Титул «Смотритель маяков» + печать маяка',
      rewardType: 'title',
      rewardTitle: 'Смотритель маяков',
      icon: ICONS.lighthouse,
      progress: function (c) { return { current: c.themeCounts.lighthouses, target: 3 }; }
    },
    {
      id: 'contract-forts',
      group: 'contract',
      groupLabel: 'Контракт',
      title: 'Комендант фортов',
      conditionText: 'Откройте 5 фортов, крепостей или бастионов',
      rewardLabel: 'Титул «Комендант фортов»',
      rewardType: 'title',
      rewardTitle: 'Комендант фортов',
      icon: ICONS.fort,
      progress: function (c) { return { current: c.themeCounts.forts, target: 5 }; }
    },
    {
      id: 'contract-towers',
      group: 'contract',
      groupLabel: 'Контракт',
      title: 'Покоритель башен',
      conditionText: 'Откройте 5 башен, каланчей или колоколен',
      rewardLabel: 'Титул «Покоритель башен»',
      rewardType: 'title',
      rewardTitle: 'Покоритель башен',
      icon: ICONS.tower,
      progress: function (c) { return { current: c.themeCounts.towers, target: 5 }; }
    },
    {
      id: 'contract-courtyards',
      group: 'contract',
      groupLabel: 'Контракт',
      title: 'Тайны дворов',
      conditionText: 'Откройте 15 дворов, колодцев и арок',
      rewardLabel: 'Титул «Тень дворов»',
      rewardType: 'title',
      rewardTitle: 'Тень дворов',
      icon: ICONS.arch,
      progress: function (c) { return { current: c.themeCounts.courtyards, target: 15 }; }
    },
    {
      id: 'contract-industrial',
      group: 'contract',
      groupLabel: 'Контракт',
      title: 'Хранитель заводов',
      conditionText: 'Откройте 5 индустриальных памятников (заводы, депо, газгольдеры)',
      rewardLabel: 'Титул «Мастер цеха»',
      rewardType: 'title',
      rewardTitle: 'Мастер цеха',
      icon: ICONS.factory,
      progress: function (c) { return { current: c.themeCounts.industrial, target: 5 }; }
    },
    {
      id: 'contract-palaces',
      group: 'contract',
      groupLabel: 'Контракт',
      title: 'Дворцовый круг',
      conditionText: 'Откройте 10 дворцов, усадеб или особняков',
      rewardLabel: 'Титул «Гость дворцов»',
      rewardType: 'title',
      rewardTitle: 'Гость дворцов',
      icon: ICONS.palace,
      progress: function (c) { return { current: c.themeCounts.palaces, target: 10 }; }
    }
  ];

  function evaluateAll(places, discoveredSet, stats) {
    var ctx = buildContext(places || [], discoveredSet || new Set(), stats);
    var unlockedIds = new Set();
    var unlockedThemes = { parchment: true };
    var hasWitcherSense = false;
    var isLegend = false;
    var bestRank = { order: 0, title: 'Новичок', icon: ICONS.boot };

    var items = DEFINITIONS.map(function (def) {
      var res = def.progress(ctx);
      var target = Math.max(1, res.target);
      var current = Math.min(target, Math.max(0, res.current));
      var unlocked = res.current >= target;

      if (unlocked) {
        unlockedIds.add(def.id);
        if (def.rewardTheme) {
          unlockedThemes[def.rewardTheme] = true;
        }
        if (def.rewardFeature === 'witcherSense') {
          hasWitcherSense = true;
        }
        if (def.rewardType === 'legend') {
          isLegend = true;
        }
        if (def.rankOrder && def.rankOrder > bestRank.order) {
          bestRank = { order: def.rankOrder, title: def.rewardTitle, icon: def.icon };
        }
      }

      return {
        id: def.id,
        group: def.group,
        groupLabel: def.groupLabel,
        title: def.title,
        conditionText: def.conditionText,
        rewardLabel: def.rewardLabel,
        rewardType: def.rewardType,
        rewardTitle: def.rewardTitle || null,
        rewardTheme: def.rewardTheme || null,
        rewardThemeLabel: def.rewardThemeLabel || null,
        rewardFeature: def.rewardFeature || null,
        icon: def.icon,
        current: current,
        target: target,
        percent: Math.round((current / target) * 100),
        unlocked: unlocked
      };
    });

    return {
      items: items,
      unlockedCount: unlockedIds.size,
      totalCount: items.length,
      unlockedIds: unlockedIds,
      unlockedThemes: unlockedThemes,
      hasWitcherSense: hasWitcherSense,
      isLegend: isLegend,
      defaultTitle: bestRank.title,
      defaultIcon: bestRank.icon
    };
  }

  function diffNewlyUnlocked(prevUnlockedIds, nextResult) {
    if (!prevUnlockedIds || !nextResult || !Array.isArray(nextResult.items)) {
      return [];
    }
    return nextResult.items.filter(function (item) {
      return item.unlocked && !prevUnlockedIds.has(item.id);
    });
  }

  window.Achievements = {
    evaluateAll: evaluateAll,
    diffNewlyUnlocked: diffNewlyUnlocked
  };
})();
