(function (root, factory) {
  const api = factory(
    root.CodingPlanFilters || (typeof require === 'function' ? require('./filter-state.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PlanDirectory = api;
})(globalThis, function (Filters) {
  'use strict';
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
    return `${plan.platformName} ${plan.name} ${plan.slug}`
      .toLocaleLowerCase('zh-CN')
      .includes(text);
  }
  function normalizeSearch(query) {
    return String(query).trim().toLocaleLowerCase('zh-CN');
  }
  function hasSearchMatch(plans, query) {
    const text = normalizeSearch(query);
    return plans.some((plan) => matchesText(plan, text));
  }
  function modelSuggestions(plans, state, query, options) {
    const key = (value) => normalizeSearch(value).replace(/[\s._-]+/g, '');
    const text = key(query);
    if (!text) return [];
    const matches = options.context.models
      .map(({ name, slug }) => {
        const keys = [key(name), key(slug)];
        return {
          name,
          slug,
          rank: Math.min(
            ...keys.map((k) => (k === text ? 0 : k.startsWith(text) ? 1 : k.includes(text) ? 2 : 3))
          ),
        };
      })
      .filter((item) => item.rank < 3)
      .sort((a, b) => a.rank - b.rank);
    const suggestions = [];
    for (const model of matches) {
      const count = Filters.filterPlans(
        plans,
        {
          ...state,
          billingMode: 'subscription',
          modelSlugs: [model.slug],
          modelMatch: 'any',
        },
        options
      ).length;
      if (count) suggestions.push({ ...model, count });
      if (suggestions.length === 5) break;
    }
    return suggestions;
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

  function alternatives(state, match) {
    const results = [];
    for (const { key, value, label } of Filters.relaxationOptions(state)) {
      if (key === 'modelSlugs' && !state.modelSlugs?.length) continue;
      const patch = key === 'modelSlugs' ? { modelSlugs: [] } : { [key]: value };
      const count = match({ ...state, ...patch }).length;
      if (count)
        results.push({
          patch,
          count,
          label: key === 'modelMatch' ? '改为满足任一模型' : `不限${label}`,
        });
    }
    return results;
  }

  function select(plans, state, options = {}) {
    const {
      context,
      config = {},
      query = '',
      sort = { key: 'platformOrder', direction: 'asc' },
    } = options;
    const featuredState = Filters.createViewPolicy({ mode: 'full', view: 'plans' }).createDefaults(
      config,
      state.tokenUnit
    );
    const filterOptions = {
      context,
      usdToCnyRate: config.usdToCnyRate,
      priceBasis: options.priceBasis,
    };
    const featured = new Set(
      plans
        .filter((plan) => plan.featured === true && plan.planStatus !== 'delisted')
        .map((plan) => plan.slug)
    );
    const effectiveState = options.featuredOnly ? featuredState : state;
    const pinned = new Set(sanitizePins(options.pins, plans));
    const text = normalizeSearch(query);
    const searched = text ? plans.filter((plan) => matchesText(plan, text)) : plans;
    const match = (filters) =>
      Filters.filterPlans(searched, { ...filters, billingMode: 'subscription' }, filterOptions);
    const matched = options.featuredOnly
      ? plans.filter((plan) => featured.has(plan.slug))
      : match(state);
    const matchedIds = new Set(matched.map((plan) => plan.slug));
    const visible = plans.filter((plan) => matchedIds.has(plan.slug) || pinned.has(plan.slug));
    // Platform-only rows describe the catalog, not a purchasable or matching plan.
    const subscribedPlatforms = new Set(plans.map((plan) => plan.platformSlug));
    const emptyPlatforms = (context.platforms || []).filter(
      (platform) =>
        !subscribedPlatforms.has(platform.slug) &&
        (options.featuredOnly
          ? context.featuredPlatformSlugs?.includes(platform.slug)
          : (!state.platformSlugs?.length || state.platformSlugs.includes(platform.slug)) &&
            `${platform.name} ${platform.slug}`.toLocaleLowerCase('zh-CN').includes(text)) &&
        (platform.platformStatus !== 'delisted' || effectiveState.includeDiscontinued)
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
        return Value.summary(plan, context, effectiveState, config.usdToCnyRate, options.priceBasis)
          .max;
      }
      if (sort.key === 'monthlyToken' || sort.key.startsWith('token:')) {
        const selected =
          sort.key === 'monthlyToken' ? effectiveState.modelSlugs : [sort.key.slice(6)];
        const values = (plan.monthlyTokenOptions || [])
          .filter((row) => !selected?.length || selected.includes(row.modelSlug))
          .map((row) => (row.value === 'unlimited' ? Infinity : row.value))
          .filter((value) => typeof value === 'number' && !Number.isNaN(value));
        return values.length ? Math.max(...values) : null;
      }
      if (sort.key === 'platformOrder')
        return Filters.subscriptionCost(plan, config.usdToCnyRate, options.priceBasis);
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
      rows,
      pinned,
      featured,
      effectiveState,
      featuredOnly: !!options.featuredOnly,
      extraPinnedCount: [...pinned].filter((slug) => !matchedIds.has(slug)).length,
      matchedCount: matched.length,
      alternatives: matched.length || options.featuredOnly ? [] : alternatives(state, match),
      pickerCounts: options.includeCounts ? pickerCounts(searched, state, filterOptions) : null,
      totalCount: plans.length,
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
    select,
    countLabel,
  };
});
