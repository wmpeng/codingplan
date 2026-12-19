(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ModelComparisonCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const EntityData =
    root.EntityData || (typeof require === 'function' ? require('./entity-data.js') : null);
  const UI = root.CodingPlanUI || (typeof require === 'function' ? require('./ui-core.js') : null);
  const Numbers =
    root.NumberDisplay || (typeof require === 'function' ? require('./number-display.js') : null);
  const Help =
    root.CodingPlanHelp || (typeof require === 'function' ? require('./ui-help.js') : null);
  const Notices =
    root.ChangeNotices || (typeof require === 'function' ? require('./change-notices.js') : null);
  const PlatformCatalog =
    root.PlatformCatalog ||
    (typeof require === 'function' ? require('./platform-catalog.js') : null);

  const Scores =
    root.BenchmarkScores ||
    (typeof require === 'function' ? require('./benchmark-scores.js') : null);
  const Values = root.ComparisonValue || require('./comparison-value.js');
  const FeaturedColors = root.FeaturedTableColors || require('./featured-table-colors.js');
  const { currencySymbol, referenceText: valueReferenceText, formatOfficialMonthlyValue } = Values;
  const BENCHMARKS = Scores.definitions;
  const ATTRACTIVE_UNIT_PRICE_CNY_PER_YI = 15;
  const ATTRACTIVE_UNIT_PRICE_CNY_PER_M = ATTRACTIVE_UNIT_PRICE_CNY_PER_YI / 100;
  const PLATFORM_COLORS = [
    '#2563eb',
    '#dc2626',
    '#059669',
    '#7c3aed',
    '#d97706',
    '#0891b2',
    '#db2777',
    '#4f46e5',
    '#65a30d',
    '#9333ea',
    '#ea580c',
    '#0f766e',
    '#475569',
    '#a16207',
    '#be123c',
    '#0369a1',
  ];
  const COMPARISON_TABLE_COLUMNS = [
    { key: 'vendor', label: '平台' },
    { key: 'plan', label: '套餐', sortable: false },
    { key: 'price', label: '首月价格' },
    { key: 'model', label: '模型' },
    { key: 'valueMultiple', label: '月价值' },
    { key: 'unitPriceCnyPerM', label: '综合单价' },
    { key: 'tokenConsumptionRate', label: 'Token 消耗' },
    { key: 'priceIndexCnyPerM', label: '价格指数' },
    { key: 'fiveHourTokenInM', label: '5 小时额度' },
    { key: 'weeklyTokenInM', label: '周额度' },
    { key: 'monthlyTokenInM', label: '月额度' },
    { key: 'apiPricing', label: 'API 单价（输入 / 缓存 / 输出）', sortable: false },
    ...Scores.keys.map((key) => ({ key, label: BENCHMARKS[key].label })),
    { key: 'note', label: '备注' },
  ];
  const PRESET_TABLE_COLUMNS = {
    single: [
      { key: 'identity', label: '平台 / 套餐 · 月额度' },
      { key: 'metrics', label: '综合单价 / 倍数' },
    ],
    multi: [
      { key: 'identity', label: '平台 / 套餐 · 首月' },
      { key: 'model', label: '模型' },
      { key: 'quotas', label: '参考月额度' },
      { key: 'metrics', label: '综合单价 / 倍数' },
    ],
  };

  function finitePositive(value) {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : null;
  }

  function finiteNonnegative(value) {
    if (value == null || value === '' || typeof value === 'boolean') return null;
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : null;
  }

  function getPointScore(point, benchmark) {
    return Scores.value(point?.scores?.[benchmark]);
  }

  function getPointPlatformKey(point) {
    return String(point.platformSlug || point.platformName || '');
  }

  function buildUsageChartPoints(points) {
    return (points || []).filter(
      (point) =>
        point.billingMode === 'subscription' &&
        finitePositive(point.monthlyFeeCny) !== null &&
        finitePositive(point.monthlyTokenInM) !== null
    );
  }

  function buildIntelligenceChartPoints(points, benchmark, scale = 'log') {
    return (points || []).filter(
      (point) =>
        (scale === 'value'
          ? finiteNonnegative(point.unitPriceCnyPerM)
          : finitePositive(point.unitPriceCnyPerM)) !== null &&
        getPointScore(point, benchmark) !== null
    );
  }

  function buildUnitPriceVisualScale(points, type = 'log') {
    const values = (points || [])
      .map((point) => finitePositive(point && point.unitPriceCnyPerM))
      .filter((value) => value !== null);
    return values.length
      ? { min: Math.min(...values), max: Math.max(...values), type }
      : { min: null, max: null, type };
  }

  function getUnitPriceVisualPercent(value, scale) {
    if (value === null || value === undefined || value === '') return null;
    const price = Number(value);
    if (!Number.isFinite(price) || price < 0) return null;
    if (price === 0) return 0;
    const min = scale && Number(scale.min);
    const max = scale && Number(scale.max);
    if (scale?.type === 'value')
      return Number.isFinite(max) && max > 0
        ? Math.max(0, Math.min(100, (price / max) * 100))
        : null;
    if (!Number.isFinite(min) || min <= 0 || !Number.isFinite(max) || max <= 0) return null;
    if (max <= min) return 100;
    const percent = (Math.log1p(price / min) / Math.log1p(max / min)) * 100;
    return Math.max(0, Math.min(100, percent));
  }

  function getAttractiveUnitPriceThreshold(tokenUnit) {
    return unitPriceInTokenUnit(ATTRACTIVE_UNIT_PRICE_CNY_PER_M, tokenUnit);
  }

  function getChartAxisBounds(values, scale) {
    const valid = (values || []).map(Number).filter((value) => Number.isFinite(value) && value > 0);
    if (!valid.length) return scale === 'log' ? { min: 1, max: 10 } : { min: 0, max: 1 };
    const minValue = Math.min(...valid);
    const maxValue = Math.max(...valid);
    if (scale === 'log') {
      // Leave room for edge markers without wasting almost an entire decade.
      if (maxValue / minValue >= 10) return { min: minValue / 1.25, max: maxValue * 1.25 };
      let min = Math.pow(10, Math.floor(Math.log10(minValue)));
      let max = Math.pow(10, Math.ceil(Math.log10(maxValue)));
      if (max <= min) max = min * 10;
      return { min, max };
    }
    return { min: 0, max: Math.max(1, maxValue * 1.05) };
  }

  function clipRectangleAboveUnitPriceLine(xBounds, yBounds, threshold) {
    let polygon = [
      [xBounds.min, yBounds.min],
      [xBounds.max, yBounds.min],
      [xBounds.max, yBounds.max],
      [xBounds.min, yBounds.max],
    ];
    const signedDistance = (point) => point[1] - point[0] / threshold;
    const output = [];
    polygon.forEach((current, index) => {
      const previous = polygon[(index + polygon.length - 1) % polygon.length];
      const currentDistance = signedDistance(current);
      const previousDistance = signedDistance(previous);
      const currentInside = currentDistance >= -1e-10;
      const previousInside = previousDistance >= -1e-10;
      if (currentInside !== previousInside) {
        const ratio = previousDistance / (previousDistance - currentDistance);
        output.push([
          previous[0] + ratio * (current[0] - previous[0]),
          previous[1] + ratio * (current[1] - previous[1]),
        ]);
      }
      if (currentInside) output.push(current);
    });
    return output;
  }

  function getUnitPriceBoundaryPoints(xBounds, yBounds, threshold) {
    const candidates = [
      [xBounds.min, xBounds.min / threshold],
      [xBounds.max, xBounds.max / threshold],
      [yBounds.min * threshold, yBounds.min],
      [yBounds.max * threshold, yBounds.max],
    ];
    const points = [];
    candidates.forEach((point) => {
      if (point[0] < xBounds.min - 1e-10 || point[0] > xBounds.max + 1e-10) return;
      if (point[1] < yBounds.min - 1e-10 || point[1] > yBounds.max + 1e-10) return;
      if (
        !points.some(
          (existing) =>
            Math.abs(existing[0] - point[0]) < 1e-8 && Math.abs(existing[1] - point[1]) < 1e-8
        )
      ) {
        points.push(point);
      }
    });
    return points.sort((a, b) => a[0] - b[0]).slice(0, 2);
  }

  function buildUsageAttractiveZone(points, tokenUnit, scale) {
    const threshold = getAttractiveUnitPriceThreshold(tokenUnit);
    const xBounds = getChartAxisBounds(
      (points || []).map((point) => point.monthlyFeeCny),
      scale
    );
    const yBounds = getChartAxisBounds(
      (points || []).map((point) => tokenAmountInUnit(point.monthlyTokenInM, tokenUnit)),
      scale
    );
    return {
      threshold,
      tokenUnit,
      xBounds,
      yBounds,
      polygon: clipRectangleAboveUnitPriceLine(xBounds, yBounds, threshold),
      boundary: getUnitPriceBoundaryPoints(xBounds, yBounds, threshold),
    };
  }

  function attractiveZoneLabel(unit) {
    return `≤ ${formatUnitPrice(ATTRACTIVE_UNIT_PRICE_CNY_PER_M, unit)} Token`;
  }

  function buildUsageAttractiveZoneSeries(zone) {
    return {
      id: 'usage-attractive-zone',
      type: 'custom',
      coordinateSystem: 'cartesian2d',
      silent: true,
      clip: true,
      z: 0,
      data: [0],
      renderItem: function (params, api, includeLabel = false) {
        const children = [];
        const polygonPoints = zone.polygon.map((point) => api.coord(point));
        if (polygonPoints.length >= 3) {
          children.push({
            type: 'polygon',
            shape: { points: polygonPoints },
            style: { fill: 'rgba(34, 197, 94, 0.07)' },
          });
        }
        const boundaryPoints = zone.boundary.map((point) => api.coord(point));
        if (boundaryPoints.length === 2) {
          children.push({
            type: 'polyline',
            shape: { points: boundaryPoints },
            style: { stroke: '#22a447', lineWidth: 1.5, lineDash: [6, 4] },
          });
          if (includeLabel)
            children.push({
              type: 'text',
              style: {
                x: params.coordSys.x + params.coordSys.width / 2,
                y: params.coordSys.y + 12,
                textAlign: 'center',
                text: attractiveZoneLabel(zone.tokenUnit),
                fill: '#15803d',
                font: '600 11px sans-serif',
                backgroundColor: 'rgba(240, 253, 244, 0.9)',
                padding: [3, 5],
                borderRadius: 4,
              },
            });
        }
        return { type: 'group', children };
      },
    };
  }

  function buildVendorColorMap(vendors) {
    const map = {};
    const used = new Set();
    [...new Set(vendors || [])]
      .sort((a, b) => a.localeCompare(b, 'zh-CN'))
      .forEach((vendor, index) => {
        let color = PLATFORM_COLORS[index];
        let seed = index;
        while (!color || used.has(color)) {
          const hue = Math.round((seed * 137.508) % 360);
          color = hslToHex(hue, 68 + (seed % 3) * 4, 42 + (seed % 4) * 3);
          seed += 1;
        }
        map[vendor] = color;
        used.add(color);
      });
    return map;
  }

  function hslToHex(hue, saturation, lightness) {
    const s = saturation / 100;
    const l = lightness / 100;
    const chroma = (1 - Math.abs(2 * l - 1)) * s;
    const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
    const match = l - chroma / 2;
    let rgb;
    if (hue < 60) rgb = [chroma, x, 0];
    else if (hue < 120) rgb = [x, chroma, 0];
    else if (hue < 180) rgb = [0, chroma, x];
    else if (hue < 240) rgb = [0, x, chroma];
    else if (hue < 300) rgb = [x, 0, chroma];
    else rgb = [chroma, 0, x];
    return `#${rgb
      .map((channel) =>
        Math.round((channel + match) * 255)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')}`;
  }

  function buildModelColorMap(modelSlugs) {
    const map = {};
    [...new Set(modelSlugs || [])].sort().forEach((modelSlug, index) => {
      const hue = Math.round((index * 137.508) % 360);
      const saturation = 62 + (index % 3) * 5;
      const lightness = 42 + (index % 4) * 4;
      map[modelSlug] = hslToHex(hue, saturation, lightness);
    });
    return map;
  }

  function getPointColorKey(point, colorMode) {
    return colorMode === 'model' ? point.modelSlug : getPointPlatformKey(point);
  }

  function filterBySelectedColorKeys(points, colorMode, selectedColorKeys) {
    if (!selectedColorKeys.size) return points || [];
    return (points || []).filter((point) =>
      selectedColorKeys.has(getPointColorKey(point, colorMode))
    );
  }

  function getSoloPointLabelField(points) {
    const visible = points || [];
    const modelSlugs = new Set(visible.map((point) => point.modelSlug));
    const platforms = new Set(visible.map(getPointPlatformKey));
    if (modelSlugs.size === 1) return 'vendor';
    if (platforms.size === 1) return 'model';
    return null;
  }

  function getPointLabelText(point, pointLabelField) {
    if (pointLabelField === 'vendor') {
      return point.platformName;
    }
    if (pointLabelField === 'model') return point.relationLabel || point.modelName;
    return '';
  }

  const escapeHtml = UI.escapeHtml;

  const presetLogos = {
    claude: 'svg',
    codex: 'png',
    'google-ai': 'svg',
    'command-code': 'png',
    'bytedance-ark-agent': 'svg',
    'bytedance-ark': 'svg',
    'deepseek-official': 'svg',
    minimax: 'png',
    opencode: 'png',
    zhipu: 'png',
    kimi: 'png',
  };

  function presetLogo(slug) {
    return Object.hasOwn(presetLogos, slug)
      ? `<img class="usage-preset-logo" alt="" width="17" height="17" src="/platforms/${slug}/assets/official-logo.${presetLogos[slug]}">`
      : '';
  }

  function platformCellHtml(point, label = point.platformName) {
    const vendor = escapeHtml(label);
    const actionUrl = String(point.actionUrl || '').trim();
    if (point.planStatus === 'delisted' || !/^https?:\/\//i.test(actionUrl))
      return `<strong>${vendor}</strong>`;
    return `<a class="usage-platform-link" data-track-platform="${escapeHtml(point.platformSlug)}" data-track-plan="${escapeHtml(point.planSlug)}" href="${escapeHtml(UI.sanitizeUrl(actionUrl))}" target="_blank"><strong>${vendor}</strong>${UI.externalLinkIcon}</a>`;
  }

  function comparisonPlatformHtml(point) {
    const slug = String(point.platformSlug || '').trim();
    const name = escapeHtml(point.platformName);
    if (!slug) return `<strong>${name}</strong>`;
    return PlatformCatalog.buildPlatformTableLinksHtml(
      slug,
      point.platformName,
      point.platformActionUrl,
      'usage-platform-link'
    );
  }

  function comparisonPlanHtml(point) {
    const name = escapeHtml(
      point.planName || (point.billingMode === 'subscription' ? '订阅' : '按量 API')
    );
    const action = String(point.actionUrl || '').trim();
    if (point.planStatus === 'delisted' || !/^https?:\/\//i.test(action))
      return `<strong>${name}</strong>`;
    return `<a class="usage-plan-link" data-track-platform="${escapeHtml(point.platformSlug)}" data-track-plan="${escapeHtml(point.planSlug)}" href="${escapeHtml(UI.sanitizeUrl(action))}" target="_blank">${name}${UI.externalLinkIcon}</a>`;
  }

  function formatNumber(value, maximumFractionDigits) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '—';
    return number.toLocaleString('zh-CN', { maximumFractionDigits });
  }

  function normalizeTokenUnit(unit) {
    return unit === 'B' ? 'B' : unit === 'yi' ? 'yi' : 'M';
  }

  function tokenAmountInUnit(value, unit) {
    if (value == null || value === '' || typeof value === 'boolean') return null;
    const number = Number(value);
    if (!Number.isFinite(number)) return null;
    return number / Numbers.tokenFactor(normalizeTokenUnit(unit));
  }

  function unitPriceInTokenUnit(value, unit) {
    if (value == null || value === '' || typeof value === 'boolean') return null;
    const number = Number(value);
    if (!Number.isFinite(number)) return null;
    return number * Numbers.tokenFactor(normalizeTokenUnit(unit));
  }

  function formatTokenAmount(value, unit) {
    if (value === 'unlimited') return '不限量';
    if (value === null || value === undefined || value === '') return '—';
    const normalized = normalizeTokenUnit(unit);
    const number = tokenAmountInUnit(value, normalized);
    if (!Number.isFinite(number)) return '—';
    return `${Numbers.tokens(number)}${Numbers.tokenUnit(normalized)}`;
  }

  function formatUnitPrice(value, unit) {
    const normalized = normalizeTokenUnit(unit);
    const number = unitPriceInTokenUnit(value, normalized);
    if (!Number.isFinite(number) || number < 0) return '—';
    return `${Numbers.unitPrice(number)} / ${Numbers.tokenUnit(normalized)}`;
  }

  function formatApiPricing(pricing) {
    if (!pricing || typeof pricing !== 'object') return '—';
    const currency = String(pricing.currency || '¥');
    const format = (value) => {
      return Numbers.unitPrice(value, currency);
    };
    const write =
      pricing.cacheWritePerM === undefined ? '' : ` · 缓存写入 ${format(pricing.cacheWritePerM)}`;
    const cacheLabel = pricing.cacheWritePerM === undefined ? '缓存' : '缓存读取';
    return `输入 ${format(pricing.inputPerM)}${write} · ${cacheLabel} ${format(pricing.cachePerM)} · 输出 ${format(pricing.outputPerM)} / M`;
  }

  function firstMonthFee(point) {
    return {
      original: finiteNonnegative(point && point.originalMonthlyFee),
      cny: finiteNonnegative(point && point.monthlyFeeCny),
    };
  }

  function formatSubscriptionMonthlyPrice(
    point,
    { includePeriod = true, includeConversion = true } = {}
  ) {
    const { original, cny } = firstMonthFee(point);
    if (original === null && cny === null) return '未知';
    const originalCurrency = currencySymbol(point && point.originalCurrency);
    const originalText =
      original === null ? Numbers.monthlyFee(cny) : Numbers.monthlyFee(original, originalCurrency);
    const isCny = originalCurrency === '¥';
    const converted =
      includeConversion && !isCny && cny !== null ? `（约 ${Numbers.monthlyFee(cny)}）` : '';
    const period = ' / 首月';
    return `${originalText}${converted}${includePeriod ? period : ''}`;
  }

  function comparisonSortValue(point, key, options) {
    if (key === 'price') return firstMonthFee(point).cny;
    if (key === 'priceIndexCnyPerM') return priceIndexCnyPerM(point);
    if (key === 'valueMultiple') return EntityData.comparisonValueMultiple(point);
    if (Scores.keys.includes(key)) return getPointScore(point, key);
    if (key === 'vendor') return point.platformName || '';
    if (key === 'note') return point[key] || '';
    if (key === 'model') return point.relationLabel || point.modelName || '';
    return finiteNonnegative(point[key]);
  }

  function sortComparisonRows(points, key, direction, options) {
    const multiplier = direction === 'desc' ? -1 : 1;
    return [...(points || [])].sort((left, right) => {
      const a = comparisonSortValue(left, key, options);
      const b = comparisonSortValue(right, key, options);
      const aMissing = a === null || a === '';
      const bMissing = b === null || b === '';
      if (aMissing !== bMissing) return aMissing ? 1 : -1;
      let compared = 0;
      if (typeof a === 'number' && typeof b === 'number') {
        compared = (a - b) * multiplier;
      } else if (!aMissing || !bMissing) {
        compared =
          String(a).localeCompare(String(b), 'zh-CN', { numeric: true, sensitivity: 'base' }) *
          multiplier;
      }
      if (compared) return compared;
      if (key === 'unitPriceCnyPerM') {
        const aPrice = comparisonSortValue(left, 'price', options);
        const bPrice = comparisonSortValue(right, 'price', options);
        const aPriceMissing = aPrice === null || aPrice === '';
        const bPriceMissing = bPrice === null || bPrice === '';
        if (aPriceMissing !== bPriceMissing) return aPriceMissing ? 1 : -1;
        if (!aPriceMissing && !bPriceMissing && aPrice !== bPrice) return aPrice - bPrice;
        const priority = options?.compareEqualPrices?.(left, right);
        if (priority) return priority;
      }
      return String(left.slug || '').localeCompare(String(right.slug || ''), 'zh-CN');
    });
  }

  function comparisonTableColumns(compact) {
    return COMPARISON_TABLE_COLUMNS.filter(
      (column) =>
        compact ||
        !['valueMultiple', 'tokenConsumptionRate', 'priceIndexCnyPerM'].includes(column.key)
    );
  }

  function comparisonColumnAttributes(key, options = {}) {
    const hidden =
      Scores.keys.includes(options?.benchmark) &&
      Scores.keys.includes(key) &&
      key !== options.benchmark;
    return `data-comparison-col="${key}"${hidden ? ' hidden' : ''}`;
  }

  function comparisonTableHeadHtml(tableName, compact, options = {}) {
    return `<tr>${comparisonTableColumns(compact)
      .map((column) => {
        const sortable = column.sortable !== false;
        const classes =
          column.key === 'vendor' ? `sticky-first${compact ? ' table-pin-cell' : ''}` : '';
        const ariaSort =
          options?.sort?.key === column.key
            ? options.sort.direction === 'desc'
              ? 'descending'
              : 'ascending'
            : 'none';
        const sorting = sortable
          ? ` aria-sort="${ariaSort}" data-table-sort="${tableName}" data-sort-key="${column.key}"`
          : '';
        const label = column.hint
          ? `<span class="usage-table-heading"><span>${column.label}</span><small>${column.hint}</small></span>`
          : column.label;
        const helpText =
          column.key === 'valueMultiple'
            ? '倍数 = 对应官方档位综合参考价 ÷ 当前口径综合单价。例如，Claude Max 的 Fable 系列最多用掉一半共享周额度，单价按一半月费折算。括号内金额 = 月 Token 参考额度 × 同一官方档位综合参考价，按套餐币种显示，不代表可兑现余额；按量 API 无固定月额度或月价值未知时不显示金额。倍数跟随首月或每月单价口径，月价值不变；本列按倍数排序，未知始终排后。按时段、上下文和服务档匹配，未指定条件沿用默认档；无法对应时显示“—”。按统一输入、输出和缓存比例估算，同一套餐各模型的共享额度不能相加。参考价或单价未知、单价为零时倍数显示“—”。'
            : column.key === 'tokenConsumptionRate'
              ? '该模型比平均多或少消耗多少输出 Token：正数为多，负数为少，0% 为平均。基于本站模型的 AA 评测（含思考与答案），不代表完成质量。'
              : column.key === 'priceIndexCnyPerM'
                ? '价格指数 = 当前口径综合单价 × token消耗倍率。例如 +50% 对应 1.5 倍，-20% 对应 0.8 倍。数值越低，考虑 Token 消耗后的参考成本越低；不代表实际账单或完成质量。单价或消耗倍率未知时显示“—”。'
                : column.key === 'unitPriceCnyPerM'
                  ? '横条按当前结果比较，并跟随上方坐标轴的对数或线性尺度；条越短，综合单价越低。线性尺度下，条长与单价成正比。'
                  : ['fiveHourTokenInM', 'weeklyTokenInM', 'monthlyTokenInM'].includes(column.key)
                    ? '按量 API 没有周期额度时显示“—”；订阅的未知额度不表示零。'
                    : '';
        const help = helpText
          ? Help.html(`${tableName}-${column.key}-help`, `${column.label}说明`, helpText)
          : '';
        const heading = sortable
          ? `<button type="button" class="table-sort-button" aria-label="${column.label}排序">${compact && column.key === 'price' ? `<span class="usage-table-price-label">${label}</span>` : label}</button>`
          : label;
        const content =
          column.key === 'unitPriceCnyPerM'
            ? `<div class="usage-table-price-heading">${heading}${help}</div>`
            : heading + help;
        return `<th scope="col" ${comparisonColumnAttributes(column.key, options)}${classes ? ` class="${classes}"` : ''}${sorting}>${content}</th>`;
      })
      .join('')}</tr>`;
  }

  function comparisonTableHtml(compact, body = '', options = {}) {
    return `<section class="usage-table-section" aria-label="价格与额度数据明细"><div class="usage-table-scroll"><table class="usage-data-table" id="pricingComparisonTable" data-table="comparison"><thead>${comparisonTableHeadHtml('comparison', compact, options)}</thead><tbody data-table-body="comparison">${body}</tbody></table></div></section>`;
  }

  function unitPriceVisualHtml(point, tokenUnit, visualOptions) {
    const value = point && point.unitPriceCnyPerM;
    const percent = getUnitPriceVisualPercent(value, visualOptions && visualOptions.scale);
    if (percent === null) return '<span class="usage-price-bar-empty">—</span>';
    const color =
      visualOptions && /^#[0-9a-f]{6}$/i.test(visualOptions.color || '')
        ? visualOptions.color
        : '#2563eb';
    const label =
      value === 0
        ? `综合单价为 ¥0 / ${normalizeTokenUnit(tokenUnit) === 'B' ? 'B' : normalizeTokenUnit(tokenUnit) === 'yi' ? '亿' : 'M'} Token`
        : `综合单价 ${formatUnitPrice(value, tokenUnit)} Token；当前筛选结果中的相对条长采用${visualOptions?.scale?.type === 'value' ? '线性' : '对数'}尺度`;
    return (
      `<span class="usage-price-bar" role="img" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">` +
      `<span class="usage-price-bar-track"><span class="usage-price-bar-fill" style="--usage-price-bar-width:${formatNumber(percent, 2)}%;--usage-price-bar-color:${color}"></span></span>` +
      `</span>`
    );
  }

  function tokenConsumptionState(value) {
    const rate = finiteNonnegative(value);
    return rate === null || rate === 1 ? 'neutral' : rate < 1 ? 'lower' : 'higher';
  }

  function formatTokenConsumptionRate(value) {
    const rate = finiteNonnegative(value);
    if (rate === null) return '—';
    // Remove floating-point noise from the ratio-to-percentage conversion.
    const percent = Number(((rate - 1) * 100).toPrecision(12));
    return `${percent > 0 ? '+' : ''}${Numbers.percentage(percent)}`;
  }

  function priceIndexCnyPerM(point) {
    const price = finiteNonnegative(point?.unitPriceCnyPerM),
      rate = finiteNonnegative(point?.tokenConsumptionRate);
    if (price === null || rate === null) return null;
    const index = price * rate;
    return Number.isFinite(index) ? index : null;
  }

  function presetValueHtml(members, tokenUnit, id) {
    const multiple = EntityData.comparisonValueMultiple(members[0]);
    if (multiple === null && members.every((point) => formatOfficialMonthlyValue(point) === null))
      return '<span class="usage-preset-value-unknown" aria-label="价值倍数未知">—</span>';
    const amounts = members.map((point) => {
      if (point.billingMode === 'payg') return '按量 API，无固定月额度或月价值。';
      const quota =
        point.monthlyTokenInM == null
          ? '未知'
          : formatTokenAmount(point.monthlyTokenInM, tokenUnit);
      return `${point.planName || '订阅'}：估算月价值 ${formatOfficialMonthlyValue(point) ?? '未知'}；月额度 ${quota}`;
    });
    const references = [...new Set(members.map(valueReferenceText))];
    return Help.html(
      id,
      `${members[0].modelName || '模型'}价值与月额度详情`,
      `${amounts.join('\n')}\n\n${references.join('\n\n')}`,
      {
        buttonText: multiple === null ? '—' : `${Numbers.amount(multiple)}×`,
        buttonClass: 'value-multiple-button',
      }
    );
  }

  function modelLink(point, quickView) {
    const label = escapeHtml(point.relationLabel || point.modelName || '—');
    if (!point.modelSlug) return label;
    const detail = quickView
      ? ` data-model-detail data-model-slug="${escapeHtml(point.modelSlug)}" aria-haspopup="dialog"`
      : '';
    return `<a class="price-chart-model-link" href="/models/?q=${encodeURIComponent(point.modelSlug)}"${detail}>${label}</a>`;
  }

  function comparisonTableRowHtml(point, tokenUnit, visualOptions) {
    const scope = { ...point, type: 'point' };
    const today = visualOptions?.today ?? Notices.day();
    const records = Notices.select(visualOptions?.changes, scope, today);
    const notice = (key) =>
      Notices.forField(visualOptions?.changes, scope, key, {
        seen: visualOptions?.noticeSeen,
        today,
        records,
      });
    const subscription = point.billingMode === 'subscription';
    const feeInfo = firstMonthFee(point);
    const price = subscription
      ? Numbers.monthlyFee(
          feeInfo.original ?? feeInfo.cny,
          feeInfo.original === null ? '¥' : currencySymbol(point.originalCurrency),
          '未知'
        )
      : '按量';
    const unitPrice = formatUnitPrice(point.unitPriceCnyPerM, tokenUnit);
    const valueMultipleHtml = Values.detail(point, 'value-multiple');
    const aaScore = point.scores && point.scores.artificialAnalysis;
    const deepSWEScore = point.scores && point.scores.deepSWE;
    const compact = visualOptions?.compactIdentity;
    const status = point.planStatus || 'open';
    const statusHtml =
      status === 'open'
        ? ''
        : `<span class="tool-tag plan-status" data-price-status="${escapeHtml(status)}">${escapeHtml(UI.statusLabels[status] || status)}</span>`;
    const pin = compact
      ? UI.pinButton({
          pinned: visualOptions.pinned,
          label: `${visualOptions.pinned ? '取消置顶' : '置顶'} ${point.platformName} ${point.planName} ${point.relationLabel || point.modelName}`,
          attributes: { 'data-price-pin': point.slug },
        })
      : '';
    const generalNotice = notice('general');
    const featuredBadge =
      compact && visualOptions.featured ? '<span class="platform-featured-badge">精选</span>' : '';
    const identity = compact
      ? `<div class="table-pin-identity">${pin}<div>${comparisonPlatformHtml(point)}</div></div>`
      : platformCellHtml(point) + generalNotice;
    const plan = compact
      ? `<td class="usage-table-plan" data-comparison-col="plan"><div class="price-identity-title">${comparisonPlanHtml(point)}${featuredBadge}${generalNotice}</div>${statusHtml ? `<div class="price-identity-meta">${statusHtml}</div>` : ''}</td>`
      : `<td>${escapeHtml(point.planName || (subscription ? '订阅' : '按量 API'))}</td>`;
    const deepSWEInterval =
      deepSWEScore && Number.isFinite(Number(deepSWEScore.confidenceInterval))
        ? ` ±${formatNumber(deepSWEScore.confidenceInterval, 0)}`
        : '';
    const rowClasses = [
      visualOptions?.focused ? 'price-focus-row' : '',
      visualOptions?.pinned ? 'is-pinned' : '',
      compact && visualOptions.featured ? 'is-featured' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return (
      `<tr data-point-id="${escapeHtml(point.slug)}"${rowClasses ? ` class="${rowClasses}"` : ''}>` +
      `<td class="sticky-first${compact ? ' table-pin-cell' : ''}" data-comparison-col="vendor">${identity}</td>` +
      plan +
      `<td class="numeric"${compact ? ' data-comparison-col="price"' : ''}>${price}${notice('price')}</td>` +
      `<td class="usage-table-model"${compact ? ' data-comparison-col="model"' : ''}>${modelLink(point, compact)}${notice('models')}</td>` +
      (compact
        ? `<td class="numeric" data-comparison-col="valueMultiple">${valueMultipleHtml}</td>`
        : '') +
      `<td class="numeric" data-comparison-col="unitPriceCnyPerM"><div class="usage-table-price"><span class="usage-table-price-visual">${unitPriceVisualHtml(point, tokenUnit, visualOptions)}</span><span class="usage-table-unit-price">${unitPrice}</span></div></td>` +
      (compact
        ? `<td class="numeric" data-comparison-col="tokenConsumptionRate" data-consumption="${tokenConsumptionState(point.tokenConsumptionRate)}" title="${escapeHtml(aaScore?.configuration || '')}">${escapeHtml(formatTokenConsumptionRate(point.tokenConsumptionRate))}</td>`
        : '') +
      (compact
        ? `<td class="numeric" data-comparison-col="priceIndexCnyPerM">${formatUnitPrice(priceIndexCnyPerM(point), tokenUnit)}</td>`
        : '') +
      `<td class="numeric" data-comparison-col="fiveHourTokenInM">${subscription ? formatTokenAmount(point.fiveHourTokenInM, tokenUnit) : '—'}</td>` +
      `<td class="numeric" data-comparison-col="weeklyTokenInM">${subscription ? formatTokenAmount(point.weeklyTokenInM, tokenUnit) : '—'}</td>` +
      `<td class="numeric">${subscription ? formatTokenAmount(point.monthlyTokenInM, tokenUnit) : '—'}${notice('quota')}</td>` +
      `<td class="usage-table-api-pricing" data-comparison-col="apiPricing">${subscription ? '—' : escapeHtml(formatApiPricing(point.apiPricing))}</td>` +
      Scores.keys
        .map(
          (key) =>
            `<td class="numeric" ${comparisonColumnAttributes(key, visualOptions)} title="${escapeHtml(Scores.details(point.scores?.[key], key))}">${escapeHtml(Scores.format(point.scores?.[key], key))}${key === 'deepSWE' && deepSWEScore ? deepSWEInterval : ''}</td>`
        )
        .join('') +
      `<td class="usage-table-note">${UI.notePreview(point.note)}</td></tr>`
    );
  }

  function normalizePresetConfig(config) {
    const source = config && typeof config === 'object' ? config : {};
    const seenIds = new Set();
    const groups = (Array.isArray(source.groups) ? source.groups : []).flatMap((group) => {
      if (!group || group.enabled === false) return [];
      const id = String(group.id || '').trim();
      const title = String(group.title || '').trim();
      const kind = group.kind === 'multi' ? 'multi' : group.kind === 'single' ? 'single' : '';
      const modelSlugs = [
        ...new Set(
          (Array.isArray(group.modelSlugs) ? group.modelSlugs : [])
            .map((value) => String(value || '').trim())
            .filter(Boolean)
        ),
      ];
      if (!id || !title || !kind || !modelSlugs.length || seenIds.has(id)) return [];
      if (kind === 'single' && modelSlugs.length !== 1) return [];
      seenIds.add(id);
      return [{ id, title, kind, modelSlugs }];
    });
    return {
      platformSlugs: [...new Set(source.platformSlugs || [])],
      title: String(source.title || '').trim() || '常见对比',
      description: String(source.description || '').trim(),
      groups,
    };
  }

  function normalizePresetPlatformScope(value) {
    return value === 'all' ? 'all' : 'featured';
  }

  function buildPresetComparisonRows(points, group, platformScope, platformSlugs) {
    const modelOrder = new Map((group?.modelSlugs || []).map((slug, i) => [slug, i]));
    const platformOrder = new Map((platformSlugs || []).map((slug, i) => [slug, i]));
    const platformRank = (point) => platformOrder.get(point.platformSlug) ?? platformOrder.size;
    const scope = normalizePresetPlatformScope(platformScope);
    return sortComparisonRows(
      (points || []).filter(
        (point) =>
          (point.billingMode === 'subscription' || point.billingMode === 'payg') &&
          (scope === 'all' || EntityData.isFeaturedOffer(point, platformSlugs)) &&
          modelOrder.has(point.modelSlug) &&
          point.planStatus !== 'delisted' &&
          point.available !== false
      ),
      'unitPriceCnyPerM',
      'asc',
      {
        compareEqualPrices: (a, b) =>
          modelOrder.get(a.modelSlug) - modelOrder.get(b.modelSlug) ||
          platformRank(a) - platformRank(b),
      }
    );
  }

  function preferredServiceRows(points, retainSlugs = []) {
    const retained = new Set(retainSlugs);
    const key = (point) =>
      JSON.stringify([
        point.platformSlug,
        point.planSlug,
        point.modelSlug,
        point.timeTier ?? null,
        point.contextTier ?? null,
      ]);
    const price = (point) => finiteNonnegative(point.unitPriceCnyPerM) ?? Infinity;
    // 展示后缀由服务档位、上下文和峰谷组成；后两项已在分组中分别保留。
    const noExtraSuffix = (point) => !point.serviceTier;
    const selected = new Map();
    for (const point of points) {
      const group = key(point);
      const previous = selected.get(group);
      if (
        !previous ||
        (noExtraSuffix(point) && !noExtraSuffix(previous)) ||
        (noExtraSuffix(point) === noExtraSuffix(previous) && price(point) < price(previous))
      )
        selected.set(group, point);
    }
    return points.filter((point) => selected.get(key(point)) === point || retained.has(point.slug));
  }

  function getPresetModelQualifier(point) {
    return String((point && point.tierLabel) || '').trim();
  }

  function groupPresetSubscriptionRows(points) {
    const groups = [];
    const candidates = new Map();
    for (const point of points) {
      const price = finiteNonnegative(point.unitPriceCnyPerM);
      if (
        point.billingMode !== 'subscription' ||
        price === null ||
        !point.platformSlug ||
        !point.modelSlug ||
        !point.planSlug
      ) {
        groups.push([point]);
        continue;
      }
      const key = JSON.stringify([
        point.platformSlug,
        point.modelSlug,
        point.timeTier ?? null,
        point.contextTier ?? null,
        point.serviceTier ?? null,
        point.tierLabel ?? null,
      ]);
      const matches = candidates.get(key) || [];
      const group = matches.find((members) => {
        const previous = finiteNonnegative(members[0].unitPriceCnyPerM);
        // Only absorb floating-point arithmetic noise, never display rounding.
        const samePrice =
          Math.abs(previous - price) <=
          Number.EPSILON * 8 * Math.max(Math.abs(previous), Math.abs(price));
        return samePrice && members.every((member) => member.planSlug !== point.planSlug);
      });
      if (group) {
        group.push(point);
      } else {
        const members = [point];
        groups.push(members);
        matches.push(members);
        candidates.set(key, matches);
      }
    }
    return groups;
  }

  function selectedPresetModels(group, options) {
    return new Set(
      options.modelFilter && Array.isArray(options.selectedModelSlugs)
        ? options.selectedModelSlugs.filter((slug) => group.modelSlugs.includes(slug))
        : []
    );
  }

  function buildPresetComparisonGroups(points, group, platformScope, options = {}) {
    const selectedModels = selectedPresetModels(group, options);
    let rows = buildPresetComparisonRows(
      points,
      group,
      platformScope,
      options.platformSlugs
    ).filter((point) => !selectedModels.size || selectedModels.has(point.modelSlug));
    if (options.dedupeServiceTiers) rows = preferredServiceRows(rows);
    return groupPresetSubscriptionRows(rows);
  }

  function presetComparisonTableHtml(group, points, tokenUnit, platformScope, options = {}) {
    const kind = group && group.kind === 'multi' ? 'multi' : 'single';
    const columns = PRESET_TABLE_COLUMNS[kind];
    const priceLabel =
      kind === 'multi'
        ? `单价 / ${Numbers.tokenUnit(normalizeTokenUnit(tokenUnit))} · 倍数`
        : '综合单价 / 倍数';
    const selectedModels = selectedPresetModels(group, options);
    const groupedRows = buildPresetComparisonGroups(points, group, platformScope, options);
    const modelNamesBySlug = new Map(
      (points || []).map((point) => [point.modelSlug, point.modelName])
    );
    const includedModels =
      kind === 'multi'
        ? group.modelSlugs.map((slug) => modelNamesBySlug.get(slug) || slug).join('、')
        : '';
    const modelOption = (slug, label) =>
      `<button type="button" data-preset-model="${escapeHtml(slug)}" aria-pressed="${slug ? selectedModels.has(slug) : !selectedModels.size}">${escapeHtml(label)}</button>`;
    const subtitle = includedModels
      ? options.modelFilter
        ? `<div class="preset-model-filters" role="group" aria-label="${escapeHtml(group.title)}表格的模型筛选，可多选">${modelOption('', '全部')}${group.modelSlugs.map((slug) => modelOption(slug, modelNamesBySlug.get(slug) || slug)).join('')}</div>`
        : `<p class="preset-model-list" aria-label="包含模型">${escapeHtml(includedModels)}</p>`
      : '';
    const head = `<tr>${columns
      .map((column) => {
        const label =
          column.key === 'metrics'
            ? `<span class="usage-preset-metrics-heading">${priceLabel}${Help.html(`preset-${group.id}-priceHelp`, '综合单价与倍数说明', '订阅综合单价＝该模型分摊的首月或每月费用 ÷ 参考月额度，假设额度用满。倍数＝对应模型官方档位的综合参考价 ÷ 当前综合单价；5×表示官方参考单价是套餐综合单价的5倍，不代表模型能力或推荐排名。月价值按月额度和同一官方参考价估算，不是可用余额；各模型共享额度不能相加。右上角切换单价口径时倍数跟随变化，月价值不变；首月价格未知时使用每月价格。按量 API 无固定月额度或月价值；实际成本还受输入、输出及缓存比例影响。未知额度不等于零；参考价或单价未知、单价为零时倍数显示“—”。')}</span>`
            : column.label;
        return `<th scope="col">${label}</th>`;
      })
      .join('')}</tr>`;
    const limit = options.limit || groupedRows.length;
    const body = groupedRows.length
      ? groupedRows
          .map((members, index) => {
            const point = members[0];
            const combined = members.length > 1;
            const qualifier = kind === 'single' ? getPresetModelQualifier(point) : '';
            const quota = (member) =>
              member.billingMode === 'payg'
                ? '—'
                : member.monthlyTokenInM == null
                  ? '未知'
                  : formatTokenAmount(member.monthlyTokenInM, tokenUnit);
            const quotas = [];
            const packages = members
              .map((member) => {
                const planName =
                  member.planName || (member.billingMode === 'payg' ? '按量 API' : '订阅');
                const fee =
                  member.billingMode === 'payg'
                    ? '按量'
                    : formatSubscriptionMonthlyPrice(member, {
                        includeConversion: false,
                        includePeriod: false,
                      });
                const price = `<span class="usage-preset-price">${fee}</span>`;
                const includesFee = planName.endsWith(' ' + fee);
                const name = includesFee
                  ? escapeHtml(planName.slice(0, -fee.length)) + price
                  : escapeHtml(planName);
                const action = String(member.actionUrl || '').trim();
                const linked = member.planStatus !== 'delisted' && /^https?:\/\//i.test(action);
                const tag = linked ? 'a' : 'span';
                const link = linked
                  ? ` href="${escapeHtml(UI.sanitizeUrl(action))}" data-track-platform="${escapeHtml(member.platformSlug)}" data-track-plan="${escapeHtml(member.planSlug)}" target="_blank"`
                  : '';
                const amount = `<span class="usage-preset-quota" aria-label="${escapeHtml(planName)}：月额度 ${escapeHtml(quota(member))}">${quota(member)}</span>`;
                quotas.push(amount);
                return `<${tag} class="usage-preset-plan-option" data-preset-member="${escapeHtml(member.slug)}"${link}><span class="usage-preset-plan">${name}</span>${qualifier ? `<small class="usage-preset-qualifier">${escapeHtml(qualifier)}</small>` : ''}${includesFee ? '' : ' ' + price}${kind === 'single' ? `<span class="usage-preset-quota-group"><span class="usage-preset-quota-arrow" aria-hidden="true">→</span>${amount}</span>` : ''}</${tag}>`;
              })
              .join('');
            const [amount, unit] = formatUnitPrice(point.unitPriceCnyPerM, tokenUnit).split(' / ');
            const unitPrice = unit
              ? `<span class="usage-preset-unit-amount">${amount}</span> <span class="usage-preset-unit-suffix">/ ${unit}</span>`
              : amount;
            const values = {
              identity:
                `<div class="usage-preset-identity-grid"><div class="usage-preset-platform" style="--entity-color:${FeaturedColors.platform[point.platformSlug] || '#344258'}">${presetLogo(point.platformSlug)}<span>${platformCellHtml(point, point.platformSlug === 'bytedance-ark-agent' ? '方舟 Agent' : point.platformName)}</span></div>` +
                `<div class="usage-preset-package-list">${packages}</div></div>`,
              model: `<span class="usage-table-model usage-preset-model" style="--entity-color:${FeaturedColors.model[point.modelSlug] || '#26364c'}">${options.modelDetail ? modelLink(point, true) : escapeHtml(point.relationLabel || point.modelName || '—')}</span>`,
              quotas: quotas.join(''),
              metrics: `<div class="usage-preset-metric-primary${point.unitPriceCnyPerM == null ? ' is-unknown' : ''}"><span class="usage-preset-unit-price">${unitPrice}</span>${presetValueHtml(members, tokenUnit, `preset-${group.id}-value-${point.slug}`)}</div>`,
            };
            return `<tr data-point-id="${escapeHtml(point.slug)}"${combined ? ` data-point-ids="${escapeHtml(JSON.stringify(members.map((member) => member.slug)))}" style="--plan-count:${members.length}"` : ''}${index >= limit ? ' hidden data-preset-extra' : ''}>${columns
              .map((column) => {
                return `<td class="usage-preset-${column.key}-cell">${values[column.key]}</td>`;
              })
              .join('')}</tr>`;
          })
          .join('')
      : `<tr><td class="usage-table-empty" colspan="${columns.length}">当前暂无可比较的套餐。</td></tr>`;
    const groupHelp =
      group.id === 'sota-models'
        ? Help.html(
            `preset-${group.id}-groupHelp`,
            `${group.title}说明`,
            '头部级模型指综合能力处于当前第一梯队的主力模型，通常适合复杂架构、多文件重构与高难度推理。'
          )
        : group.id === 'high-volume-models'
          ? Help.html(
              `preset-${group.id}-groupHelp`,
              `${group.title}说明`,
              '甜品级模型指综合能力与单位成本更均衡的高性价比模型，通常适合日常高频编码与大吞吐任务。'
            )
          : '';
    return (
      `<article class="usage-preset-card usage-preset-card--${kind}" data-preset-id="${escapeHtml(group.id)}">` +
      `<header><div><h4>${escapeHtml(group.title)}${groupHelp ? ` ${groupHelp}` : ''}</h4>${subtitle}</div>` +
      (options.download
        ? `<button type="button" class="ui-icon-button ui-icon-button--soft" data-preset-export aria-label="保存${escapeHtml(group.title)}图片" title="保存图片"${groupedRows.length ? '' : ' disabled'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/></svg></button>`
        : '') +
      '</header>' +
      `<div class="usage-preset-table-scroll" tabindex="0" role="region" aria-label="${escapeHtml(group.title)}价格与额度"><table class="usage-preset-table"><thead>${head}</thead><tbody>${body}</tbody></table></div>` +
      `<footer class="preset-footer"><span class="preset-total"${options.modelFilter ? ' data-preset-count aria-live="polite" aria-atomic="true"' : ''}>共 ${groupedRows.length} 条</span>` +
      (groupedRows.length > limit
        ? `<button type="button" class="preset-expand" data-preset-expand aria-expanded="false"><span>展开全部</span></button>`
        : '') +
      '</footer></article>'
    );
  }

  function renderPresetComparisons(host, config, points, tokenUnit, platformScope, options = {}) {
    if (!host) return [];
    const normalized = normalizePresetConfig(config);
    const scope = normalizePresetPlatformScope(platformScope);
    const singles = normalized.groups.filter((group) => group.kind === 'single');
    const multis = normalized.groups.filter((group) => group.kind === 'multi');
    if (!normalized.groups.length) {
      host.hidden = true;
      host.innerHTML = '';
      return [];
    }
    host.hidden = false;
    host.innerHTML =
      (options.hideHeading
        ? ''
        : `<div class="usage-preset-heading"><div><h3>${escapeHtml(normalized.title)}</h3>${normalized.description && !options.hideDescription ? `<p>${escapeHtml(normalized.description)}</p>` : ''}</div></div>`) +
      (singles.length
        ? `<div class="usage-preset-grid usage-preset-grid--single">${singles.map((group) => presetComparisonTableHtml(group, points, tokenUnit, scope, { ...options, platformSlugs: normalized.platformSlugs })).join('')}</div>`
        : '') +
      (multis.length
        ? `<div class="usage-preset-grid usage-preset-grid--multi">${multis.map((group) => presetComparisonTableHtml(group, points, tokenUnit, scope, { ...options, selectedModelSlugs: options.selectedModels?.[group.id], platformSlugs: normalized.platformSlugs })).join('')}</div>`
        : '');
    return normalized.groups;
  }

  function scoreText(point, benchmark) {
    const score = point.scores && point.scores[benchmark];
    if (!score) return '暂无评分';
    const ci =
      benchmark === 'deepSWE' && Number.isFinite(score.confidenceIntervalExact)
        ? ` ±${formatNumber(score.confidenceIntervalExact, 1)}`
        : benchmark === 'arena'
          ? ` [${formatNumber(score.confidenceLowerExact, 2)}%, ${formatNumber(score.confidenceUpperExact, 2)}%]`
          : '';
    const config = score.configuration ? ` · ${escapeHtml(score.configuration)}` : '';
    const date = score.publishedAt ? ` · ${escapeHtml(score.publishedAt)}` : '';
    return `${BENCHMARKS[benchmark].short} ${Scores.format(score, benchmark)}${ci}${config}${date}`;
  }

  function tooltipHtml(point, benchmark, colorMode, tokenUnit) {
    const modality =
      point.multimodal === true
        ? '多模态'
        : point.multimodal === false
          ? '纯文本'
          : '多模态状态未知';
    const billing =
      point.billingMode === 'subscription' ? escapeHtml(point.planName || '订阅') : '按量 API';
    const platformLine = `${escapeHtml(point.platformName)} · ${billing}`;
    const modelLine = escapeHtml(point.relationLabel);
    const status =
      point.planStatus && point.planStatus !== 'open'
        ? `<div>${escapeHtml(UI.statusLabels[point.planStatus] || point.planStatus)}</div>`
        : '';
    const fee =
      point.billingMode === 'subscription'
        ? `<div>首月价格：${formatSubscriptionMonthlyPrice(point)}</div><div>月额度：${formatTokenAmount(point.monthlyTokenInM, tokenUnit)} Token</div>`
        : '';
    const apiPricing =
      point.billingMode === 'payg'
        ? `<div>API 单价：${escapeHtml(formatApiPricing(point.apiPricing))}</div>`
        : '';
    const heading =
      colorMode === 'model'
        ? `<strong>${modelLine}</strong><div>${platformLine}</div>`
        : `<strong>${platformLine}</strong><div>${modelLine}</div>`;
    const unitPrice = formatUnitPrice(point.unitPriceCnyPerM, tokenUnit).replace(
      /^([^/]+?)(?= \/)/,
      '<b class="usage-tooltip-price">$1</b>'
    );
    return (
      `<div class="usage-tooltip">${heading}` +
      `<div>综合单价：${unitPrice} Token</div>` +
      `<div class="usage-tooltip-secondary">${status}<div>${modality}</div>${fee}${apiPricing}` +
      `<div>${scoreText(point, benchmark)}</div></div></div>`
    );
  }

  return {
    BENCHMARKS,
    ATTRACTIVE_UNIT_PRICE_CNY_PER_YI,
    ATTRACTIVE_UNIT_PRICE_CNY_PER_M,
    PLATFORM_COLORS,
    COMPARISON_TABLE_COLUMNS,
    PRESET_TABLE_COLUMNS,
    escapeHtml,
    finitePositive,
    finiteNonnegative,
    getPointScore,
    getPointPlatformKey,
    buildUsageChartPoints,
    buildIntelligenceChartPoints,
    buildUnitPriceVisualScale,
    getUnitPriceVisualPercent,
    getAttractiveUnitPriceThreshold,
    getChartAxisBounds,
    clipRectangleAboveUnitPriceLine,
    getUnitPriceBoundaryPoints,
    buildUsageAttractiveZone,
    attractiveZoneLabel,
    buildUsageAttractiveZoneSeries,
    buildVendorColorMap,
    hslToHex,
    buildModelColorMap,
    getPointColorKey,
    filterBySelectedColorKeys,
    getSoloPointLabelField,
    getPointLabelText,
    platformCellHtml,
    formatNumber,
    normalizeTokenUnit,
    tokenAmountInUnit,
    unitPriceInTokenUnit,
    formatTokenAmount,
    formatUnitPrice,
    formatApiPricing,
    currencySymbol,
    formatSubscriptionMonthlyPrice,
    comparisonSortValue,
    sortComparisonRows,
    comparisonTableColumns,
    comparisonTableHeadHtml,
    comparisonTableHtml,
    unitPriceVisualHtml,
    formatTokenConsumptionRate,
    tokenConsumptionState,
    priceIndexCnyPerM,
    comparisonTableRowHtml,
    normalizePresetConfig,
    normalizePresetPlatformScope,
    buildPresetComparisonRows,
    preferredServiceRows,
    groupPresetSubscriptionRows,
    buildPresetComparisonGroups,
    getPresetModelQualifier,
    presetComparisonTableHtml,
    renderPresetComparisons,
    scoreText,
    tooltipHtml,
  };
});
