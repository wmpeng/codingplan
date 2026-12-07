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
    const matched = options.featuredOnly
      ? plans.filter((plan) => featured.has(plan.slug))
      : Filters.filterPlans(plans, { ...state, billingMode: 'subscription' }, filterOptions).filter(
          (plan) => matchesText(plan, text)
        );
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
      if (sort.key === 'monthlyToken') {
        const values = (plan.monthlyTokenOptions || [])
          .filter(
            (row) =>
              !effectiveState.modelSlugs?.length ||
              effectiveState.modelSlugs.includes(row.modelSlug)
          )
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
    select,
    countLabel,
  };
});
