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
    const text = String(query || '')
      .trim()
      .toLocaleLowerCase('zh-CN');
    return text
      ? points.filter((point) =>
          `${point.platformName} ${point.planName} ${point.modelName} ${point.relationLabel}`
            .toLocaleLowerCase('zh-CN')
            .includes(text)
        )
      : points;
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
  return { pinKey, cycleSort, sanitizePins, readPins, writePins, search, tableRows, paginate };
});
