(function (root, factory) {
  const api = factory(
    root.CodingPlanFilters || (typeof require === 'function' ? require('./filter-state.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PlanDirectory = api;
})(globalThis, function (Filters) {
  'use strict';
  const EntityData = globalThis.EntityData || require('./entity-data.js');
  const UI = globalThis.CodingPlanUI || require('./ui-core.js');
  const pinKey = 'codingplanPinnedPlans';
  const sortOptions = [
    ['platformOrder', '默认'],
    ['platformName', '平台名称'],
    ['rating', '评分'],
    ['firstMonthPrice', '首月价格'],
    ['monthlyPrice', '每月价格'],
    ['quarterlyPrice', '包季价格'],
    ['yearlyPrice', '包年价格'],
    ['modelLabels', '支持模型'],
    ['monthlyToken', '月 Token 参考'],
    ['value', '价值'],
    ['requestQuota.fiveHours', '5 小时请求'],
    ['requestQuota.weekly', '每周请求'],
    ['requestQuota.monthly', '每月请求'],
    ['benefits', '其他权益'],
    ['note', '备注'],
  ];
  const { sanitizePins, readPins, writePins } = UI.pinStore(pinKey);

  function cycleSort(sort, key) {
    if (sort.key !== key) return { key, direction: 'asc' };
    return sort.direction === 'asc'
      ? { key, direction: 'desc' }
      : { key: 'platformOrder', direction: 'asc' };
  }
  function priceValue(plan, key) {
    return plan[key];
  }
  function matchesText(plan, text) {
    return !!UI.platformMatch(plan, text, 'plan');
  }
  function hasSearchMatch(plans, query) {
    const text = UI.searchKey(query);
    return plans.some((plan) => matchesText(plan, text));
  }
  function isFeatured(plan) {
    return plan.featured === true && plan.planStatus !== 'delisted';
  }
  function modelSuggestions(plans, state, query, options) {
    const candidates = options.featuredOnly ? plans.filter(isFeatured) : plans;
    const models = options.context.models;
    const countFor = (modelSlugs) =>
      Filters.filterPlans(
        candidates,
        { ...state, billingMode: 'subscription', modelSlugs, modelMatch: 'any' },
        options
      ).length;
    const matches = Filters.modelSuggestions(models, query, (slug) => countFor([slug]));
    const text = UI.searchKey(query);
    if (!text) return matches;
    const { bySlug, options: families } = EntityData.seriesCatalog(models);
    const family = families.find(({ key, label }) =>
      key !== 'other' && (key === text || UI.searchKey(label) === text)
    );
    if (family) {
      const modelSlugs = models.map((m) => m.slug).filter((slug) => bySlug.get(slug) === family.key);
      const count = countFor(modelSlugs);
      if (count) matches.unshift({ series: family.key, name: family.label, modelSlugs, count });
    }
    return matches;
  }

  function pickerCounts(plans, state, options) {
    const platformSlugs = new Map(),
      modelSlugs = new Map();
    const add = (map, slug) => map.set(slug, (map.get(slug) || 0) + 1);
    for (const plan of Filters.filterPlans(plans, { ...state, platformSlugs: null }, options)) {
      add(platformSlugs, plan.platformSlug);
    }
    // Count a plan only once per model, even with multiple billing tiers.
    const offers = Filters.matchingOffers(
      { ...options.context, plans },
      { ...state, modelSlugs: null },
      options
    );
    for (const { rows } of offers) {
      for (const slug of new Set(rows.map((row) => row.modelSlug))) add(modelSlugs, slug);
    }
    return { platformSlugs, modelSlugs };
  }

  function orderedModels(supported, context, state) {
    const selected = state.modelSlugs;
    return UI.orderedModels(supported, context, selected?.length > 3 ? selected : []);
  }

  function select(plans, state, options = {}) {
    const {
      context,
      config = {},
      query = '',
      sort = { key: 'platformOrder', direction: 'asc' },
    } = options;
    const filterOptions = {
      context,
      usdToCnyRate: config.usdToCnyRate,
      priceBasis: options.priceBasis,
    };
    const featuredPlans = plans.filter(isFeatured);
    const featured = new Set(featuredPlans.map((plan) => plan.slug));
    const pinned = new Set(sanitizePins(options.pins, plans));
    const text = UI.searchKey(query);
    const candidates = options.featuredOnly ? featuredPlans : plans;
    const searched = text ? candidates.filter((plan) => matchesText(plan, text)) : candidates;
    const match = (filters, source = searched) =>
      Filters.filterPlans(source, { ...filters, billingMode: 'subscription' }, filterOptions);
    const matched = match(state);
    const alternatives = matched.length ? [] : Filters.singleRelaxations(state, match);
    if (!matched.length && text && state.platformSlugs?.length) {
      const patch = { platformSlugs: [] };
      const count = match({ ...state, ...patch }).length;
      if (count) alternatives.push({ patch, count, label: '不限平台' });
    }
    if (!matched.length && text && options.featuredOnly) {
      const count = match(state, plans.filter((plan) => matchesText(plan, text))).length;
      if (count) alternatives.push({ patch: { featuredOnly: false }, count, label: '取消精选限制' });
    }
    const matchedIds = new Set(matched.map((plan) => plan.slug));
    const visible = plans.filter((plan) => matchedIds.has(plan.slug) || pinned.has(plan.slug));
    // Platform-only rows describe the catalog, not a purchasable or matching plan.
    const subscribedPlatforms = new Set(plans.map((plan) => plan.platformSlug));
    const emptyPlatforms = (context.platforms || []).filter(
      (platform) =>
        !options.featuredOnly &&
        !subscribedPlatforms.has(platform.slug) &&
        (!state.platformSlugs?.length || state.platformSlugs.includes(platform.slug)) &&
        UI.platformMatch(platform, text) &&
        (platform.platformStatus !== 'delisted' || state.includeDiscontinued)
    );
    const rows = visible.concat(
      emptyPlatforms.map((platform) => ({
        platformSlug: platform.slug,
        platformName: platform.name,
        noSubscription: true,
      }))
    );
    const platformSlugs = [...new Set(plans.map((plan) => plan.platformSlug))];
    // Keep plan-source order; insert missing platforms beside their catalog neighbors.
    for (const platform of emptyPlatforms) {
      const index = context.platforms.indexOf(platform);
      const next = context.platforms.slice(index + 1).find((p) => platformSlugs.includes(p.slug));
      const position = next ? platformSlugs.indexOf(next.slug) : platformSlugs.length;
      platformSlugs.splice(position, 0, platform.slug);
    }
    const platformOrder = new Map(platformSlugs.map((slug, index) => [slug, index]));
    const value = (plan) => {
      if (sort.key === 'value') {
        if (plan.noSubscription) return null;
        const Value = globalThis.ComparisonValue || require('./comparison-value.js');
        return Value.summary(plan, context, state, config.usdToCnyRate, options.priceBasis)
          .max;
      }
      if (sort.key === 'monthlyToken' || sort.key.startsWith('token:')) {
        const selected =
          sort.key === 'monthlyToken' ? state.modelSlugs : [sort.key.slice(6)];
        const values = (plan.monthlyTokenOptions || [])
          .filter((row) => !selected?.length || selected.includes(row.modelSlug))
          .map((row) => (row.value === 'unlimited' ? Infinity : row.value))
          .filter((value) => typeof value === 'number' && !Number.isNaN(value));
        return values.length ? Math.max(...values) : null;
      }
      if (sort.key === 'platformOrder')
        return Filters.subscriptionCost(plan, config.usdToCnyRate);
      const key = sort.key;
      if (key.startsWith('requestQuota.')) {
        const requests = plan.requestQuota?.[key.slice('requestQuota.'.length)];
        return requests === 'unlimited' ? Infinity : typeof requests === 'number' ? requests : null;
      }
      const result = priceValue(plan, key);
      if (key.endsWith('Price')) return Filters.toCny(result, plan.currency, config.usdToCnyRate);
      if (key === 'rating') return result > 0 ? result : null;
      return Array.isArray(result) ? result.join('、') : result;
    };
    rows.sort((a, b) => {
      if (pinned.has(a.slug) !== pinned.has(b.slug)) return pinned.has(a.slug) ? -1 : 1;
      if (sort.key === 'platformOrder') {
        const delta =
          (platformOrder.get(a.platformSlug) ?? platformOrder.size) -
          (platformOrder.get(b.platformSlug) ?? platformOrder.size);
        if (delta) return delta;
      }
      const left = value(a),
        right = value(b);
      if (sort.key === 'platformName') {
        const missingA = left == null || left === '',
          missingB = right == null || right === '';
        if (missingA !== missingB) return missingA ? 1 : -1;
        const delta = String(left || '').localeCompare(String(right || ''), 'zh-CN', {
          numeric: true,
          sensitivity: 'base',
        });
        return delta
          ? sort.direction === 'desc'
            ? -delta
            : delta
          : String(a.slug || '').localeCompare(String(b.slug || ''), 'zh-CN');
      }
      if (left == null || right == null) return left == null ? (right == null ? 0 : 1) : -1;
      const delta =
        left === right
          ? 0
          : typeof left === 'number' && typeof right === 'number'
            ? left - right
            : String(left).localeCompare(String(right), 'zh-CN');
      return sort.direction === 'desc' ? -delta : delta;
    });
    return {
      visible: rows.filter((row) => !row.noSubscription),
      matched,
      matchedIds,
      rows,
      pinned,
      featured,
      effectiveState: state,
      featuredOnly: !!options.featuredOnly,
      extraPinnedCount: [...pinned].filter((slug) => !matchedIds.has(slug)).length,
      matchedCount: matched.length,
      alternatives,
      pickerCounts: options.includeCounts ? pickerCounts(searched, state, filterOptions) : null,
      totalCount: plans.length,
    };
  }
  function actions(selection, query) {
    const state = selection.effectiveState;
    const single = state.platformSlugs?.length === 1 ? state.platformSlugs[0] : null;
    const matched = selection.visible.filter((plan) => selection.matchedIds.has(plan.slug));
    const auto = single && !selection.pinned.size && matched.length > 1 &&
      matched.every((plan) => plan.planStatus !== 'delisted');
    const exact = selection.featuredOnly || !!query.trim() || state.harnessApiRequired;
    const restricted = state.excludedPlanStatuses?.includes('restricted') || false;
    const history = !!state.includeDiscontinued;
    const hasNeeds = state.modelSlugs?.length || state.budgetCny || state.monthlyTokenRange ||
      state.harnessApiRequired;
    const filtered = hasNeeds || state.platformSlugs?.length || exact || restricted || history;
    const platforms = selection.pickerCounts?.platformSlugs;
    return {
      single,
      compareIds: auto ? matched.map((plan) => plan.slug) : [],
      expandCount: single && hasNeeds && platforms?.size > 1 ? platforms.size : 0,
      pricing: filtered && matched.length ? {
        snapshot: true,
        modelSlugs: state.modelSlugs?.length ? state.modelSlugs : null,
        modelMatch: state.modelMatch,
        budgetCny: state.budgetCny,
        monthlyTokenRange: state.monthlyTokenRange,
        billingMode: 'subscription',
        restricted,
        history,
        // Whole platforms and specific plans are alternatives on the pricing page.
        platformSlugs: exact ? [] : state.platformSlugs?.length ? state.platformSlugs : null,
        planSlugs: exact ? [...selection.matchedIds] : [],
      } : null,
    };
  }
  function countLabel(selection) {
    const count = selection.featuredOnly
      ? `精选 ${selection.matchedCount} 个套餐`
      : `${selection.matchedCount} / ${selection.totalCount} 个套餐`;
    const pins = selection.featuredOnly ? selection.extraPinnedCount : selection.pinned.size;
    return count + (pins ? ` · 置顶 ${pins} 个` : '');
  }
  return {
    pinKey,
    sortOptions,
    sanitizePins,
    readPins,
    writePins,
    cycleSort,
    priceValue,
    hasSearchMatch,
    modelSuggestions,
    orderedModels,
    select,
    actions,
    countLabel,
  };
});
