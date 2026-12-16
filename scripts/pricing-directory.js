(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PricingDirectory = api;
})(globalThis, function () {
  'use strict';
  const UI = globalThis.CodingPlanUI || require('./ui-core.js');
  const Comparison = globalThis.ModelComparisonCore || require('./model-comparison-core.js');
  const pinKey = 'codingplanPinnedPriceRows';
  function cycleSort(sort, key) {
    if (sort.key !== key) return { key, direction: 'asc' };
    return sort.direction === 'asc'
      ? { key, direction: 'desc' }
      : { key: 'unitPriceCnyPerM', direction: 'asc' };
  }
  const { sanitizePins, readPins, writePins } = UI.pinStore(pinKey);
  function search(points, query) {
    const text = UI.searchKey(query);
    return text
      ? points.filter((point) =>
          UI.searchKey(
            `${point.platformName} ${point.planName} ${point.modelName} ${point.relationLabel}`
          ).includes(text)
        )
      : points;
  }
  function previews(points, state, query, options, empty) {
    const filters = globalThis.CodingPlanFilters || require('./filter-state.js');
    const matching = (next) => Comparison.preferredServiceRows(
      search(filters.filterPoints(points, next, options), query), options.retainSlugs
    );
    const allPlatforms = { platformSlugs: [], planSlugs: [] };
    const byPlatform = matching({ ...state, ...allPlatforms });
    const byModel = matching({ ...state, modelSlugs: [] });
    const counts = {
      platformSlugs: filters.countBy(byPlatform, 'platformSlug'),
      planSlugs: filters.countBy(byPlatform, 'planSlug'),
      modelSlugs: filters.countBy(byModel, 'modelSlug'),
    };
    const alternatives = empty ? filters.singleRelaxations(state, matching) : [];
    if (empty && query.trim() && (state.platformSlugs?.length || state.planSlugs?.length)) {
      if (byPlatform.length) {
        alternatives.push({ patch: allPlatforms, label: '不限平台和套餐', count: byPlatform.length });
      } else if (state.modelSlugs?.length) {
        const patch = { ...allPlatforms, modelSlugs: [] };
        const count = matching({ ...state, ...patch }).length;
        if (count > byModel.length) alternatives.push({ patch, label: '不限平台、套餐和模型', count });
      }
    }
    return { counts, alternatives };
  }

  function tableRows(matched, all, pins, sortRows, sort, sortOptions) {
    const pinned = new Set(sanitizePins(pins, all));
    const selected = Comparison.preferredServiceRows(matched, sortOptions?.retainSlugs);
    const ids = new Set(selected.map((point) => point.slug));
    const rows = [
      ...selected,
      ...all.filter((point) => pinned.has(point.slug) && !ids.has(point.slug)),
    ];
    return sortRows(rows, sort.key, sort.direction, sortOptions).sort(
      (a, b) => Number(pinned.has(b.slug)) - Number(pinned.has(a.slug))
    );
  }

  function paginate(rows, pins, index, { size = 200, locateSlug } = {}) {
    const pinned = new Set(pins),
      fixed = rows.filter((row) => pinned.has(row.slug));
    const normal = rows.filter((row) => !pinned.has(row.slug));
    const pages = Math.max(1, Math.ceil(normal.length / size));
    const locatedIndex = locateSlug ? normal.findIndex((row) => row.slug === locateSlug) : -1;
    const targetPage = locatedIndex >= 0 ? Math.floor(locatedIndex / size) : index;
    const page = Math.max(0, Math.min(pages - 1, targetPage));
    return { page, pages, rows: [...fixed, ...normal.slice(page * size, (page + 1) * size)] };
  }
  function sourcePlatform(referrer, origin) {
    if (!referrer) return null;
    const previous = new URL(referrer);
    return previous.origin === origin
      ? previous.pathname.match(/^\/platforms\/([\w-]+)\/$/)?.[1] || null
      : null;
  }
  function quoteSummary(models, matched, sorted, source) {
    if (models?.length !== 1 || !matched.length) return null;
    const count = new Set(matched.map((point) => point.platformSlug)).size;
    const ids = new Set(matched.map((point) => point.slug));
    const target = source && count > 1
      ? sorted.find((point) => point.platformSlug === source && ids.has(point.slug))
      : null;
    return { model: models[0], count, target };
  }
  return { pinKey, previews, cycleSort, sanitizePins, readPins, writePins, search, tableRows, paginate,
    sourcePlatform, quoteSummary };
});
