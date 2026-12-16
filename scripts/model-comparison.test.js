const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  ATTRACTIVE_UNIT_PRICE_CNY_PER_YI,
  COMPARISON_TABLE_COLUMNS,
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
  buildVendorColorMap,
  buildModelColorMap,
  getPointColorKey,
  filterBySelectedColorKeys,
  getSoloPointLabelField,
  getPointLabelText,
  sortComparisonRows,
  normalizePresetConfig,
  buildPresetComparisonRows,
  getPresetModelQualifier,
  groupPresetSubscriptionRows,
  presetComparisonTableHtml,
  tokenAmountInUnit,
  unitPriceInTokenUnit,
  formatTokenAmount,
  formatUnitPrice,
  formatApiPricing,
  platformCellHtml,
  unitPriceVisualHtml,
  comparisonTableRowHtml,
  tooltipHtml,
} = require('./model-comparison-core.js');

const points = [
  {
    platformSlug: 'a-token',
    platformName: 'A Token',
    modelSlug: 'm1',
    multimodal: true,
    billingMode: 'subscription',
    monthlyFeeCny: 100,
    monthlyTokenInM: 500,
    unitPriceCnyPerM: 0.2,
    scores: { artificialAnalysis: { scoreExact: 60 }, deepSWE: { scoreExact: 30 } },
  },
  {
    platformSlug: 'b-api',
    platformName: 'B',
    modelSlug: 'm2',
    multimodal: false,
    billingMode: 'payg',
    unitPriceCnyPerM: 1.2,
    scores: { artificialAnalysis: { scoreExact: 45 }, deepSWE: null },
  },
  {
    platformSlug: 'a-coding',
    platformName: 'A Coding',
    modelSlug: 'm3',
    multimodal: 'unknown',
    billingMode: 'subscription',
    monthlyFeeCny: 50,
    monthlyTokenInM: 'unknown',
    unitPriceCnyPerM: 0.5,
    scores: { artificialAnalysis: null, deepSWE: { scoreExact: 55 } },
  },
];

test('chart builders exclude invalid coordinates and benchmark gaps', () => {
  assert.deepEqual(buildUsageChartPoints(points), [points[0]]);
  assert.deepEqual(buildIntelligenceChartPoints(points, 'artificialAnalysis'), [
    points[0],
    points[1],
  ]);
  assert.deepEqual(buildIntelligenceChartPoints(points, 'deepSWE'), [points[0], points[2]]);
  assert.equal(getPointScore(points[0], 'artificialAnalysis'), 60);
});

test('inline unit price bars share a logarithmic scale without inventing unknown values', () => {
  const scale = buildUnitPriceVisualScale([...points, { unitPriceCnyPerM: 'unknown' }]);
  assert.deepEqual(scale, { min: 0.2, max: 1.2, type: 'log' });
  assert.equal(getUnitPriceVisualPercent(0, scale), 0);
  assert.equal(getUnitPriceVisualPercent(0, { min: null, max: null }), 0);
  assert.equal(getUnitPriceVisualPercent(1.2, scale), 100);
  assert.ok(getUnitPriceVisualPercent(0.5, scale) > getUnitPriceVisualPercent(0.2, scale));
  assert.equal(getUnitPriceVisualPercent(null, scale), null);
  assert.equal(getUnitPriceVisualPercent('unknown', scale), null);

  const html = unitPriceVisualHtml(points[0], 'yi', { scale, color: '#2563eb' });
  assert.match(html, /usage-price-bar-fill/);
  assert.match(html, /--usage-price-bar-color:#2563eb/);
  assert.match(html, /综合单价 ¥20 \/ 亿 Token/);
  assert.equal(
    unitPriceVisualHtml({ unitPriceCnyPerM: 'unknown' }, 'M', { scale }),
    '<span class="usage-price-bar-empty">—</span>'
  );
});

test('linear price bars preserve price ratios, zero and unknown values', () => {
  const scale = buildUnitPriceVisualScale(
    [
      { unitPriceCnyPerM: 2 },
      { unitPriceCnyPerM: 10 },
      { unitPriceCnyPerM: 0 },
      { unitPriceCnyPerM: null },
    ],
    'value'
  );
  assert.equal(getUnitPriceVisualPercent(2, scale), 20);
  assert.equal(getUnitPriceVisualPercent(5, scale), 50);
  assert.equal(getUnitPriceVisualPercent(10, scale), 100);
  assert.equal(getUnitPriceVisualPercent(20, scale), 100);
  assert.equal(getUnitPriceVisualPercent(0, scale), 0);
  assert.equal(getUnitPriceVisualPercent(null, scale), null);
  assert.equal(getUnitPriceVisualPercent(-1, scale), null);
  assert.equal(getUnitPriceVisualPercent(2, buildUnitPriceVisualScale([], 'value')), null);
  assert.match(unitPriceVisualHtml({ unitPriceCnyPerM: 2 }, 'M', { scale }), /线性尺度/);
  assert.ok(
    getUnitPriceVisualPercent(
      2,
      buildUnitPriceVisualScale([{ unitPriceCnyPerM: 2 }, { unitPriceCnyPerM: 10 }])
    ) > 20
  );
});

test('15 yuan per yi attractive zones keep the unit-price boundary consistent', () => {
  assert.equal(ATTRACTIVE_UNIT_PRICE_CNY_PER_YI, 15);
  assert.equal(getAttractiveUnitPriceThreshold('M'), 0.15);
  assert.equal(getAttractiveUnitPriceThreshold('yi'), 15);
  const bounds = getChartAxisBounds([39, 1360], 'log');
  assert.ok(bounds.min < 39 && bounds.min > 19 && bounds.max > 1360 && bounds.max < 2720);
  assert.deepEqual(getChartAxisBounds([390, 13600], 'log'), {
    min: bounds.min * 10,
    max: bounds.max * 10,
  });

  const xBounds = { min: 10, max: 10000 };
  const yBounds = { min: 10, max: 100000 };
  const polygon = clipRectangleAboveUnitPriceLine(xBounds, yBounds, 0.15);
  assert.ok(polygon.length >= 3);
  assert.equal(
    polygon.every(([x, y]) => y + 1e-8 >= x / 0.15),
    true
  );
  assert.equal(getUnitPriceBoundaryPoints(xBounds, yBounds, 0.15).length, 2);

  const zoneM = buildUsageAttractiveZone(
    [
      { monthlyFeeCny: 39, monthlyTokenInM: 100 },
      { monthlyFeeCny: 1360, monthlyTokenInM: 96000 },
    ],
    'M',
    'log'
  );
  const zoneYi = buildUsageAttractiveZone(
    [
      { monthlyFeeCny: 39, monthlyTokenInM: 100 },
      { monthlyFeeCny: 1360, monthlyTokenInM: 96000 },
    ],
    'yi',
    'log'
  );
  assert.equal(zoneM.threshold, 0.15);
  assert.equal(zoneYi.threshold, 15);
  assert.deepEqual(zoneM.xBounds, zoneYi.xBounds);
});

test('platform colors are stable regardless of input order', () => {
  const first = buildVendorColorMap(['B', 'A']);
  const second = buildVendorColorMap(['A', 'B']);
  assert.deepEqual(first, second);
  const manyPlatforms = Array.from({ length: 30 }, (_, index) => `platform-${index}`);
  const manyColors = buildVendorColorMap(manyPlatforms);
  assert.deepEqual(manyColors, buildVendorColorMap([...manyPlatforms].reverse()));
  assert.equal(new Set(Object.values(manyColors)).size, manyPlatforms.length);
  assert.equal(
    Object.values(manyColors).every((color) => /^#[0-9a-f]{6}$/.test(color)),
    true
  );
  const models = buildModelColorMap(['m3', 'm1', 'm2']);
  assert.deepEqual(models, buildModelColorMap(['m2', 'm1', 'm3']));
  assert.equal(new Set(Object.values(models)).size, 3);
  assert.equal(
    Object.values(models).every((color) => /^#[0-9a-f]{6}$/.test(color)),
    true
  );
});

test('legend selection filters by the active color dimension', () => {
  assert.equal(getPointColorKey(points[0], 'vendor'), getPointPlatformKey(points[0]));
  assert.equal(getPointColorKey(points[0], 'model'), 'm1');
  assert.deepEqual(
    filterBySelectedColorKeys(points, 'vendor', new Set([getPointPlatformKey(points[0])])),
    [points[0]]
  );
  assert.deepEqual(filterBySelectedColorKeys(points, 'model', new Set(['m2'])), [points[1]]);
  assert.deepEqual(filterBySelectedColorKeys(points, 'vendor', new Set()), points);
  assert.deepEqual(filterBySelectedColorKeys(points, 'model', new Set(['m1', 'm2'])), [
    points[0],
    points[1],
  ]);
});

test('single visible model or platform selects the opposite point label', () => {
  const samePlatformModel = { ...points[0], modelSlug: 'm4' };
  assert.equal(getSoloPointLabelField([points[0]]), 'vendor');
  assert.equal(getSoloPointLabelField([points[0], samePlatformModel]), 'model');
  assert.equal(getSoloPointLabelField([points[0], points[2]]), null);
  assert.equal(getSoloPointLabelField([points[0], points[1]]), null);
});

test('platform filter key uses stable platform slugs', () => {
  assert.notEqual(getPointPlatformKey(points[0]), getPointPlatformKey(points[2]));
  assert.equal(getPointPlatformKey(points[0]), 'a-token');
  assert.equal(/[\u0000-\u001f]/.test(getPointPlatformKey(points[0])), false);
  assert.notEqual(getPointColorKey(points[0], 'vendor'), getPointColorKey(points[2], 'vendor'));
  assert.deepEqual(
    filterBySelectedColorKeys(points, 'vendor', new Set([getPointPlatformKey(points[0])])),
    [points[0]]
  );
});

test('model point labels preserve complete bracket qualifiers', () => {
  assert.equal(
    getPointLabelText({ relationLabel: 'GLM-5.3-Flash [谷]', modelName: 'GLM-5.3-Flash' }, 'model'),
    'GLM-5.3-Flash [谷]'
  );
  assert.equal(
    getPointLabelText({ relationLabel: 'Kimi-K3 【256K】', modelName: 'Kimi-K3' }, 'model'),
    'Kimi-K3 【256K】'
  );
  assert.equal(
    getPointLabelText({ relationLabel: 'Model-X (peak)', modelName: 'Model-X' }, 'model'),
    'Model-X (peak)'
  );
  assert.equal(getPointLabelText({ platformName: '智谱国际版' }, 'vendor'), '智谱国际版');
  assert.equal(
    getPointLabelText({ platformName: '阿里·百炼 Coding Plan' }, 'vendor'),
    '阿里·百炼 Coding Plan'
  );
  assert.equal(getPointLabelText({ platformName: 'DeepSeek' }, 'vendor'), 'DeepSeek');
  assert.equal(getPointLabelText({ platformName: '未知平台' }, 'vendor'), '未知平台');
});

test('model color tooltip leads with the model and keeps platform second', () => {
  const point = {
    ...points[0],
    platformName: 'MiniMax',
    planName: '新Ultra',
    relationLabel: 'MiniMax-M3',
  };
  const byModel = tooltipHtml(point, 'artificialAnalysis', 'model');
  assert.ok(
    byModel.indexOf('<strong>MiniMax-M3</strong>') < byModel.indexOf('<div>MiniMax · 新Ultra</div>')
  );

  const byVendor = tooltipHtml(point, 'artificialAnalysis', 'vendor');
  assert.ok(
    byVendor.indexOf('<strong>MiniMax · 新Ultra</strong>') <
      byVendor.indexOf('<div>MiniMax-M3</div>')
  );
});

test('comparison tables sort text and numeric values with missing values last', () => {
  const rows = [
    {
      slug: 'b',
      platformName: '平台B',
      relationLabel: 'Model 10',
      monthlyFeeCny: 100,
      monthlyTokenInM: 50,
      unitPriceCnyPerM: 2,
    },
    {
      slug: 'a',
      platformName: '平台A',
      relationLabel: 'Model 2',
      monthlyFeeCny: 50,
      monthlyTokenInM: 100,
      unitPriceCnyPerM: 0.5,
    },
    { slug: 'c', platformName: '平台C', relationLabel: 'Model 1', unitPriceCnyPerM: 1 },
  ];
  assert.deepEqual(
    sortComparisonRows(rows, 'vendor', 'asc').map((row) => row.slug),
    ['a', 'b', 'c']
  );
  assert.deepEqual(
    sortComparisonRows(rows, 'model', 'asc').map((row) => row.slug),
    ['c', 'a', 'b']
  );
  assert.deepEqual(
    sortComparisonRows(rows, 'price', 'asc').map((row) => row.slug),
    ['a', 'b', 'c']
  );
  assert.deepEqual(
    sortComparisonRows(rows, 'price', 'desc').map((row) => row.slug),
    ['b', 'a', 'c']
  );
  assert.deepEqual(
    sortComparisonRows(rows, 'monthlyTokenInM', 'desc').map((row) => row.slug),
    ['a', 'b', 'c']
  );
});

test('unit price sorting uses package price ascending as the tie breaker', () => {
  const rows = [
    { slug: 'higher-package', monthlyFeeCny: 200, unitPriceCnyPerM: 0.5 },
    { slug: 'lower-package', monthlyFeeCny: 100, unitPriceCnyPerM: 0.5 },
    { slug: 'missing-package', unitPriceCnyPerM: 0.5 },
    { slug: 'lower-unit-price', monthlyFeeCny: 500, unitPriceCnyPerM: 0.4 },
  ];
  assert.deepEqual(
    sortComparisonRows(rows, 'unitPriceCnyPerM', 'asc').map((row) => row.slug),
    ['lower-unit-price', 'lower-package', 'higher-package', 'missing-package']
  );
});

test('one source defines the featured platforms and exactly two model groups', () => {
  const source = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'featured-catalog.json'), 'utf8')
  );
  const config = normalizePresetConfig(source);
  assert.deepEqual(
    config.groups.map((g) => g.id),
    ['sota-models', 'high-volume-models']
  );
  assert.deepEqual(config.platformSlugs, source.platformSlugs);
  for (const group of config.groups) {
    assert.deepEqual(
      group.modelSlugs,
      source.groups.find((item) => item.id === group.id).modelSlugs
    );
  }
});

test('preset rows include subscriptions and API while sorting by unit and package price', () => {
  const group = { kind: 'single', modelSlugs: ['m1'] };
  const defaultPlatform = { platformSlug: 'zhipu', platformName: '智谱AI', featured: true };
  const rows = [
    {
      ...defaultPlatform,
      slug: 'expensive',
      billingMode: 'subscription',
      modelSlug: 'm1',
      monthlyFeeCny: 100,
      monthlyTokenInM: 100,
      unitPriceCnyPerM: 1,
    },
    {
      ...defaultPlatform,
      slug: 'cheap',
      billingMode: 'subscription',
      modelSlug: 'm1',
      monthlyFeeCny: 50,
      monthlyTokenInM: 100,
      unitPriceCnyPerM: 0.5,
    },
    {
      platformSlug: 'deepseek-official',
      platformName: 'DeepSeek',
      slug: 'api',
      billingMode: 'payg',
      modelSlug: 'm1',
      unitPriceCnyPerM: 0.1,
    },
    {
      ...defaultPlatform,
      slug: 'unknown',
      billingMode: 'subscription',
      modelSlug: 'm1',
      monthlyFeeCny: 20,
      monthlyTokenInM: 'unknown',
      unitPriceCnyPerM: 0.2,
    },
    {
      ...defaultPlatform,
      slug: 'other',
      billingMode: 'subscription',
      modelSlug: 'm2',
      monthlyFeeCny: 10,
      monthlyTokenInM: 100,
      unitPriceCnyPerM: 0.1,
    },
    {
      platformSlug: 'zhipu-coding-legacy',
      platformName: '智谱AI Coding Plan（已下架）',
      slug: 'not-default-platform',
      billingMode: 'subscription',
      modelSlug: 'm1',
      monthlyFeeCny: 10,
      monthlyTokenInM: 100,
      unitPriceCnyPerM: 0.1,
    },
  ];
  assert.deepEqual(
    buildPresetComparisonRows(rows, group, 'featured', ['zhipu', 'deepseek-official']).map(
      (row) => row.slug
    ),
    ['api', 'unknown', 'cheap', 'expensive']
  );
  assert.deepEqual(
    buildPresetComparisonRows(rows, group, 'all').map((row) => row.slug),
    ['not-default-platform', 'api', 'unknown', 'cheap', 'expensive']
  );
});

test('同价订阅跨套餐合并仅容忍浮点误差，不跨平台、模型和档位或吞未知', () => {
  const base = {
    platformSlug: 'p',
    modelSlug: 'm',
    billingMode: 'subscription',
    unitPriceCnyPerM: 0.7,
  };
  const row = (slug, patch = {}) => ({ ...base, slug, planSlug: slug, ...patch });
  const points = [
    row('a'),
    row('b', { unitPriceCnyPerM: 0.7000000000000001 }),
    row('rounded', { unitPriceCnyPerM: 0.7000001 }),
    ...['platformSlug', 'modelSlug', 'timeTier', 'contextTier', 'serviceTier', 'tierLabel'].map(
      (key) => row(key, { [key]: 'other' })
    ),
    row('unknown', { unitPriceCnyPerM: null }),
    row('unknown2', { unitPriceCnyPerM: null }),
    row('invalid', { unitPriceCnyPerM: -1 }),
    row('api', { billingMode: 'payg' }),
    row('missing', { planSlug: undefined }),
    row('same-plan', { planSlug: 'a' }),
    row('zero', { unitPriceCnyPerM: 0 }),
    row('zero2', { unitPriceCnyPerM: 0 }),
  ];
  const groups = groupPresetSubscriptionRows(points);
  assert.deepEqual(
    groups.filter((g) => g.length > 1).map((g) => g.map((p) => p.slug)),
    [
      ['a', 'b'],
      ['zero', 'zero2'],
    ]
  );
  assert.equal(groups.flat().length, points.length);
  assert.equal(points[0].slug, 'a');
  assert.equal(points[1].unitPriceCnyPerM, 0.7000000000000001);
});

test('同价套餐并列原币价格及对应额度，保留各开通入口且按合并行折叠', () => {
  const point = {
    platformSlug: 'p',
    platformName: '平台',
    modelSlug: 'm',
    modelName: '模型',
    billingMode: 'subscription',
    unitPriceCnyPerM: 0.1,
    originalCurrency: 'USD',
  };
  const members = [
    {
      ...point,
      slug: 'pro',
      planSlug: 'pro',
      planName: 'Pro',
      originalMonthlyFee: 20,
      monthlyFeeCny: 136,
      monthlyTokenInM: 100,
      actionUrl: 'https://example.com/pro',
    },
    {
      ...point,
      slug: 'max',
      planSlug: 'max',
      planName: 'Max',
      originalMonthlyFee: 100,
      monthlyFeeCny: 680,
      monthlyTokenInM: null,
      actionUrl: 'https://example.com/max',
    },
    { ...point, slug: 'api', billingMode: 'payg', unitPriceCnyPerM: 0.2 },
  ];
  for (const kind of ['single', 'multi']) {
    const html = presetComparisonTableHtml(
      { id: 'g', title: '表', kind, modelSlugs: ['m'] },
      members,
      'yi',
      'all',
      { limit: 1 }
    );
    assert.match(html, /data-point-ids="\[&quot;pro&quot;,&quot;max&quot;\]"/);
    assert.match(html, /data-preset-member="pro" href="https:\/\/example.com\/pro"/);
    assert.match(html, /data-preset-member="max" href="https:\/\/example.com\/max"/);
    assert.match(html, /usage-preset-price">\$20<\/span>/);
    assert.match(html, /usage-preset-price">\$100<\/span>/);
    assert.doesNotMatch(html, /（约/);
    assert.match(html, /aria-label="Pro：月额度 1亿"/);
    assert.match(html, /aria-label="Max：月额度 未知"/);
    assert.match(html, /共 2 条/);
    assert.match(html, /data-point-id="api" hidden data-preset-extra/);
    assert.equal((html.match(/class="usage-preset-plan-option"/g) || []).length, 3);
  }
});

test('preset tables add model only for multi groups and preserve single-model qualifiers', () => {
  const point = {
    slug: 'row',
    billingMode: 'subscription',
    platformSlug: 'zhipu',
    platformName: '智谱AI',
    planName: 'Pro',
    relationLabel: 'GLM-5.3-Flash [谷]',
    modelName: 'GLM-5.3-Flash',
    tierLabel: '[谷]',
    modelSlug: 'glm-5-3-flash',
    originalCurrency: 'USD',
    originalMonthlyFee: 20,
    monthlyFeeCny: 100,
    monthlyTokenInM: 1000,
    unitPriceCnyPerM: 0.1,
  };
  assert.equal(getPresetModelQualifier(point), '[谷]');
  const single = presetComparisonTableHtml(
    { id: 'single', title: '单模型', kind: 'single', modelSlugs: ['glm-5-3-flash'] },
    [point],
    'M',
    'all'
  );
  const multi = presetComparisonTableHtml(
    { id: 'multi', title: '多模型', kind: 'multi', modelSlugs: ['glm-5-3-flash'] },
    [point],
    'yi',
    'all'
  );
  assert.match(single, /平台 \/ 套餐/);
  assert.equal(single.includes('平台 / 模型 / 套餐'), false);
  assert.equal(single.includes('按综合单价从低到高'), false);
  assert.equal(single.includes('包含：'), false);
  assert.match(single, /usage-preset-qualifier">\[谷\]/);
  assert.match(single, /usage-preset-price">\$20<\/span>/);
  assert.doesNotMatch(single, /（约/);
  assert.match(
    single,
    /usage-preset-unit-amount">¥0\.1<\/span> <span class="usage-preset-unit-suffix">\/ M/
  );
  assert.match(multi, /平台 \/ 套餐 · 首月/);
  assert.match(multi, /参考月额度/);
  assert.equal(multi.includes('<th scope="col">模型</th>'), true);
  assert.match(multi, /aria-label="包含模型">GLM-5\.3-Flash/);
  assert.match(multi, /GLM-5\.3-Flash \[谷\]/);
  assert.match(multi, /usage-preset-price">\$20<\/span>/);
  assert.doesNotMatch(multi, /（约/);
  assert.match(
    multi,
    /usage-preset-unit-amount">¥10<\/span> <span class="usage-preset-unit-suffix">\/ 亿/
  );
  assert.match(multi, /10亿/);
});

test('精选仅常显倍数，同价套餐月价值逐档放入提示且参考档不重复', () => {
  const base = {
    platformSlug: 'p',
    platformName: '平台',
    modelSlug: 'm',
    modelName: '模型',
    billingMode: 'subscription',
    unitPriceCnyPerM: 2,
    officialUnitPriceCnyPerM: 8,
    originalCurrency: 'USD',
    officialPricingTier: {
      name: '标准',
      pricing: { currency: 'USD', inputPerM: 2, outputPerM: 8, cachePerM: 0.2 },
    },
  };
  const points = [
    {
      ...base,
      slug: 'pro',
      planSlug: 'pro',
      planName: 'Pro',
      monthlyFeeCny: 136,
      monthlyTokenInM: 100,
      officialMonthlyValue: 200,
    },
    {
      ...base,
      slug: 'max',
      planSlug: 'max',
      planName: 'Max',
      monthlyFeeCny: 680,
      monthlyTokenInM: 500,
      officialMonthlyValue: 1000,
    },
  ];
  for (const kind of ['single', 'multi']) {
    const html = presetComparisonTableHtml(
      { id: kind, title: '表', kind, modelSlugs: ['m'] },
      points,
      'yi',
      'all'
    );
    const row = html.match(/<tbody>([\s\S]*?)<\/tbody>/)[1];
    assert.equal((row.match(/<td /g) || []).length, kind === 'multi' ? 4 : 2);
    assert.equal((row.match(/class="ui-help-button value-multiple-button"/g) || []).length, 1);
    assert.match(row, /<span>4×<\/span>/);
    assert.match(row, /Pro：估算月价值 \$200；月额度 1亿/);
    assert.match(row, /Max：估算月价值 \$1,000；月额度 5亿/);
    assert.equal((row.match(/模型 · 标准/g) || []).length, 1);
    assert.match(row, new RegExp(`id="preset-${kind}-value-pro" popover="auto"`));
    const visible = row.replace(/<span class="ui-help-content"[\s\S]*?<\/span>/g, '');
    assert.doesNotMatch(visible, /\$200|\$1,000|估算月价值/);
    assert.match(
      visible,
      /usage-preset-unit-amount">¥200<\/span> <span class="usage-preset-unit-suffix">\/ 亿/
    );
    assert.match(visible, /Pro：月额度 1亿/);
    assert.match(visible, /Max：月额度 5亿/);
  }
});

test('精选倍数保留按量、未知和零价语义，不编造月价值', () => {
  const group = { id: 'g', title: '表', kind: 'multi', modelSlugs: ['m'] };
  const point = {
    slug: 'p',
    modelSlug: 'm',
    modelName: '模型',
    unitPriceCnyPerM: 2,
    officialUnitPriceCnyPerM: 8,
  };
  const render = (p) =>
    presetComparisonTableHtml(group, [p], 'M', 'all').match(/<tbody>([\s\S]*?)<\/tbody>/)[1];
  const api = render({ ...point, billingMode: 'payg' });
  assert.match(api, /<span>4×<\/span>/);
  assert.match(api, /按量 API，无固定月额度或月价值/);
  assert.doesNotMatch(api, /估算月价值/);
  for (const patch of [{ officialUnitPriceCnyPerM: null }, { unitPriceCnyPerM: 0 }]) {
    const html = render({ ...point, billingMode: 'subscription', ...patch });
    assert.match(html, /aria-label="价值倍数未知">—/);
    assert.doesNotMatch(html, /Infinity|NaN|<span>0×/);
  }
  const zeroAmount = render({
    ...point,
    billingMode: 'subscription',
    originalCurrency: 'CNY',
    officialMonthlyValue: 0,
  });
  assert.match(zeroAmount, /估算月价值 ¥0；月额度 未知/);
  const unknownAmount = render({
    ...point,
    billingMode: 'subscription',
    officialMonthlyValue: null,
  });
  assert.match(unknownAmount, /估算月价值 未知/);
});

test('preset model multi-selection keeps the union of rows, tiers and empty states', () => {
  const group = { id: 'local', title: '本表', kind: 'multi', modelSlugs: ['a', 'b', 'empty'] };
  const points = [
    {
      slug: 'a-low',
      billingMode: 'payg',
      platformSlug: 'p',
      modelSlug: 'a',
      modelName: '模型 A',
      planName: '套餐 A',
      unitPriceCnyPerM: 0,
      monthlyFeeCny: 10,
      relationLabel: '模型 A [谷]',
    },
    {
      slug: 'a-high',
      billingMode: 'payg',
      platformSlug: 'p',
      modelSlug: 'a',
      modelName: '模型 A',
      planName: '套餐 B',
      unitPriceCnyPerM: 2,
      monthlyFeeCny: 20,
      relationLabel: '模型 A [峰]',
    },
    {
      slug: 'b',
      billingMode: 'subscription',
      platformSlug: 'p',
      modelSlug: 'b',
      modelName: '模型 B',
      planName: '套餐 C',
      unitPriceCnyPerM: null,
      monthlyFeeCny: 30,
    },
  ];
  const options = { modelFilter: true, selectedModelSlugs: ['a'] };
  const selected = presetComparisonTableHtml(group, points, 'B', 'all', options);
  assert.match(selected, /data-preset-model="a" aria-pressed="true"/);
  assert.match(selected, /data-preset-model="b" aria-pressed="false"/);
  assert.match(selected, /data-point-id="a-low"/);
  assert.match(selected, /data-point-id="a-high"/);
  assert.doesNotMatch(selected, /data-point-id="b"/);
  assert.match(selected, />共 2 条<\/span>/);
  assert.match(selected, /模型 A \[谷\]/);
  assert.match(selected, /模型 A \[峰\]/);
  const multi = presetComparisonTableHtml(group, points, 'B', 'all', {
    modelFilter: true,
    selectedModelSlugs: ['a', 'b', 'a', 'not-in-group'],
  });
  assert.match(multi, /data-preset-model="a" aria-pressed="true"/);
  assert.match(multi, /data-preset-model="b" aria-pressed="true"/);
  assert.match(multi, /data-preset-model="" aria-pressed="false"/);
  assert.match(multi, />共 3 条<\/span>/);
  assert.equal((multi.match(/data-point-id=/g) || []).length, 3);
  const all = presetComparisonTableHtml(group, points, 'B', 'all', {
    modelFilter: true,
    selectedModelSlugs: ['not-in-group'],
  });
  assert.match(all, /data-preset-model="" aria-pressed="true"/);
  assert.match(all, /data-point-id="b"/);
  const empty = presetComparisonTableHtml(group, points, 'yi', 'all', {
    modelFilter: true,
    selectedModelSlugs: ['empty'],
  });
  assert.match(empty, />共 0 条<\/span>/);
  assert.match(empty, /当前暂无可比较的套餐/);
  assert.match(empty, /data-preset-model=""/);
});

test('preset tables show API rows with explicit unavailable subscription fields', () => {
  const apiPoint = {
    slug: 'api',
    billingMode: 'payg',
    platformSlug: 'deepseek-official',
    platformName: 'DeepSeek',
    planName: '按量 API',
    relationLabel: 'DeepSeek-V4-Flash-0731',
    modelName: 'DeepSeek-V4-Flash-0731',
    modelSlug: 'deepseek-v4-flash-0731',
    unitPriceCnyPerM: 0.1,
  };
  const html = presetComparisonTableHtml(
    {
      id: 'api',
      title: 'API',
      kind: 'single',
      modelSlugs: ['deepseek-v4-flash-0731'],
    },
    [apiPoint],
    'yi',
    'all'
  );
  assert.match(html, /usage-preset-price">按量<\/span>/);
  assert.match(
    html,
    /usage-preset-unit-amount">¥10<\/span> <span class="usage-preset-unit-suffix">\/ 亿/
  );
  assert.match(html, /usage-preset-quota" aria-label="按量 API：月额度 —">—<\/span>/);
});

test('comparison table rows format subscription and API semantics', () => {
  const subscription = comparisonTableRowHtml({
    slug: 'sub',
    billingMode: 'subscription',
    platformName: '平台A',
    planName: 'Pro',
    relationLabel: 'Model A [峰]',
    monthlyFeeCny: 70,
    fiveHourTokenInM: 12.5,
    weeklyTokenInM: 50,
    monthlyTokenInM: 100,
    unitPriceCnyPerM: 0.7,
    scores: {
      artificialAnalysis: { score: 52, scoreExact: 51.6 },
      deepSWE: { score: 41, scoreExact: 40.7, confidenceInterval: 3 },
    },
    note: '按官方额度推算',
  });
  assert.match(subscription, /平台A/);
  assert.match(subscription, /<td class="numeric">¥70<\/td>/);
  assert.match(subscription, /Model A \[峰\]/);
  assert.match(subscription, /12\.5M/);
  assert.match(subscription, /50M/);
  assert.match(subscription, /100M/);
  assert.match(subscription, /¥0\.7 \/ M/);
  assert.match(subscription, />51\.6</);
  assert.match(subscription, /40\.7 ±3/);
  assert.match(subscription, /按官方额度推算/);

  const usdSubscription = comparisonTableRowHtml({
    slug: 'usd-sub',
    billingMode: 'subscription',
    platformName: '平台B',
    planName: 'Go',
    originalMonthlyFee: 10,
    originalCurrency: '$',
    monthlyFeeCny: 68,
    relationLabel: 'Model B',
    unitPriceCnyPerM: 1,
  });
  assert.match(usdSubscription, /<td class="numeric">\$10<\/td>/);
  for (const [fees, expected] of [
    [{ originalMonthlyFee: 0, originalCurrency: '$', monthlyFeeCny: 0 }, '$0'],
    [{ monthlyFeeCny: 68 }, '¥68'],
    [{}, '未知'],
  ]) {
    const row = comparisonTableRowHtml({ billingMode: 'subscription', ...fees });
    assert.ok(row.includes(`<td class="numeric">${expected}</td>`));
  }

  const api = comparisonTableRowHtml({
    slug: 'api',
    billingMode: 'payg',
    platformName: 'DeepSeek',
    planName: '按量 API',
    relationLabel: 'Model A',
    unitPriceCnyPerM: 0.1444,
    apiPricing: { currency: '¥', inputPerM: 1.5, cachePerM: 0.05, outputPerM: 4.5 },
  });
  assert.match(api, /按量/);
  assert.match(api, /¥0\.144 \/ M/);
  assert.match(api, /输入 ¥1\.50 · 缓存 ¥0\.05 · 输出 ¥4\.50 \/ M/);
  assert.equal(api.includes('0M'), false);
  assert.equal(api.includes('undefined'), false);
});

test('API pricing formatter preserves raw price components and unknowns', () => {
  assert.equal(
    formatApiPricing({ currency: '$', inputPerM: 2, cachePerM: 0.2, outputPerM: 8 }),
    '输入 $2 · 缓存 $0.2 · 输出 $8 / M'
  );
  assert.equal(formatApiPricing(null), '—');
  assert.equal(
    formatApiPricing({
      currency: '$',
      inputPerM: 2,
      cacheWritePerM: 0,
      cachePerM: 0.2,
      outputPerM: 8,
    }),
    '输入 $2 · 缓存写入 $0 · 缓存读取 $0.2 · 输出 $8 / M'
  );
});

test('platform table cell links to safe plan actions', () => {
  const linked = platformCellHtml({
    platformName: '平台A',
    actionUrl: 'https://example.com/plan?a=1&b=2',
  });
  assert.match(linked, /class="usage-platform-link"/);
  assert.match(linked, /href="https:\/\/example\.com\/plan\?a=1&amp;b=2"/);
  assert.match(linked, /target="_blank"/);
  assert.doesNotMatch(linked, /\bnoreferrer\b/);
  assert.match(linked, /平台A/);

  const unlinked = platformCellHtml({ platformName: '平台B', actionUrl: 'javascript:alert(1)' });
  assert.equal(unlinked.includes('<a '), false);
  assert.match(unlinked, /平台B/);
});

test('pricing detail separates platform details from plan purchase while preserving column order', () => {
  const Core = require('./model-comparison-core.js');
  const point = {
    slug: 'sample-relation',
    platformSlug: 'example-platform',
    platformName: 'Example & Platform',
    planName: 'Pro & Team',
    modelSlug: 'example-model',
    relationLabel: 'Long Model Preview [Fast / 1M context]',
    actionUrl: 'https://example.com/purchase?a=1&b=2',
    platformActionUrl: 'https://example.com/platform',
    billingMode: 'subscription',
    monthlyFeeCny: 49.5,
    planStatus: 'restricted',
    supportsHarnessApi: true,
  };
  assert.deepEqual(
    Core.comparisonTableColumns(true)
      .slice(0, 4)
      .map((column) => column.key),
    ['vendor', 'plan', 'price', 'model']
  );
  const row = Core.comparisonTableRowHtml(point, 'M', {
    compactIdentity: true,
    featured: true,
    pinned: true,
  });
  const cells = [...row.matchAll(/<td\b[^>]*>[\s\S]*?<\/td>/g)].map((match) => match[0]);
  assert.match(
    cells[0],
    /data-price-pin="sample-relation"[\s\S]*data-platform-detail="example-platform"/
  );
  assert.match(cells[0], /href="\/platforms\/\?platform=example-platform"/);
  assert.match(cells[0], /Example &amp; Platform/);
  assert.match(cells[0], /href="https:\/\/example.com\/platform" target="_blank"/);
  assert.doesNotMatch(cells[0], /example\.com\/purchase|>Pro &amp; Team</);
  assert.match(cells[2], /data-comparison-col="price">¥49\.50/);
  assert.match(
    cells[3],
    /data-comparison-col="model"[\s\S]*Long Model Preview \[Fast \/ 1M context\]/
  );
  assert.match(
    cells[1],
    /data-comparison-col="plan"[\s\S]*href="https:\/\/example\.com\/purchase\?a=1&amp;b=2"[\s\S]*Pro &amp; Team/
  );
  assert.match(cells[1], /购买受限/);
  assert.match(cells[1], /platform-featured-badge/);
  assert.doesNotMatch(row, /data-harness-api|其他智能体框架/);
  const retired = Core.comparisonTableRowHtml({ ...point, planStatus: 'delisted' }, 'M', {
    compactIdentity: true,
  });
  assert.match(retired, /data-platform-detail="example-platform"/);
  assert.doesNotMatch(retired, /example\.com\/purchase/);
  assert.match(retired, /已下架/);
  const unsafe = Core.comparisonTableRowHtml({ ...point, actionUrl: 'javascript:alert(1)' }, 'M', {
    compactIdentity: true,
  });
  assert.doesNotMatch(unsafe, /javascript:|usage-plan-link/);
});

test('token unit conversion keeps amount and unit price mathematically aligned', () => {
  assert.equal(tokenAmountInUnit(250, 'M'), 250);
  assert.equal(tokenAmountInUnit(250, 'yi'), 2.5);
  assert.equal(unitPriceInTokenUnit(0.2, 'M'), 0.2);
  assert.equal(unitPriceInTokenUnit(0.2, 'yi'), 20);
  assert.equal(formatTokenAmount(250, 'M'), '250M');
  assert.equal(formatTokenAmount(250, 'yi'), '2.5亿');
  assert.equal(formatUnitPrice(0.2, 'M'), '¥0.2 / M');
  assert.equal(formatUnitPrice(0.2, 'yi'), '¥20 / 亿');

  const yiRow = comparisonTableRowHtml(
    {
      slug: 'sub-yi',
      billingMode: 'subscription',
      platformName: '平台A',
      planName: 'Pro',
      relationLabel: 'Model A',
      monthlyFeeCny: 70,
      fiveHourTokenInM: 250,
      weeklyTokenInM: 500,
      monthlyTokenInM: 1000,
      unitPriceCnyPerM: 0.2,
    },
    'yi'
  );
  assert.match(yiRow, /¥20 \/ 亿/);
  assert.match(yiRow, /2\.5亿/);
  assert.match(yiRow, /5亿/);
  assert.match(yiRow, /10亿/);
});

test('unit price precedes all three usage columns and API pricing follows monthly usage', () => {
  const keys = COMPARISON_TABLE_COLUMNS.map((column) => column.key);
  const unitPriceIndex = keys.indexOf('unitPriceCnyPerM');
  const apiPricingIndex = keys.indexOf('apiPricing');
  assert.equal(keys.includes('unitPriceVisual'), false);
  assert.equal(unitPriceIndex, keys.indexOf('valueMultiple') + 1);
  assert.equal(keys.includes('officialMonthlyValue'), false);
  assert.equal(keys.indexOf('valueMultiple'), keys.indexOf('model') + 1);
  assert.equal(keys.indexOf('tokenConsumptionRate'), unitPriceIndex + 1);
  assert.equal(keys.indexOf('priceIndexCnyPerM'), keys.indexOf('tokenConsumptionRate') + 1);
  assert.equal(keys.indexOf('fiveHourTokenInM'), keys.indexOf('priceIndexCnyPerM') + 1);
  assert.equal(apiPricingIndex, keys.indexOf('monthlyTokenInM') + 1);
  assert.ok(unitPriceIndex < keys.indexOf('fiveHourTokenInM'));
  assert.ok(unitPriceIndex < keys.indexOf('weeklyTokenInM'));
  assert.ok(unitPriceIndex < keys.indexOf('monthlyTokenInM'));
});

test('monthly values follow multiples as auxiliary amounts in the plan currency, preserving zero and unknown', () => {
  const Core = require('./model-comparison-core.js');
  const rows = [
    { slug: 'usd', originalCurrency: '$', officialMonthlyValue: 100, officialMonthlyValueCny: 680 },
    { slug: 'cny', originalCurrency: '¥', officialMonthlyValue: 200, officialMonthlyValueCny: 200 },
    {
      slug: 'unknown',
      originalCurrency: '$',
      officialMonthlyValue: null,
      officialMonthlyValueCny: null,
    },
    { slug: 'zero', originalCurrency: '$', officialMonthlyValue: 0, officialMonthlyValueCny: 0 },
  ];
  for (const [row, expected] of rows.map((row, i) => [row, ['$100', '¥200', '—', '$0'][i]])) {
    const html = Core.comparisonTableRowHtml(row, 'M', { compactIdentity: true });
    if (expected === '—') assert.match(html, /data-comparison-col="valueMultiple">—<\/td>/);
    else assert.ok(html.includes(`<span class="ui-help-button-suffix">(${expected})</span>`));
    assert.doesNotMatch(html, /data-comparison-col="officialMonthlyValue"/);
    assert.doesNotMatch(
      Core.comparisonTableRowHtml(row, 'M'),
      /data-comparison-col="officialMonthlyValue"/
    );
  }
  assert.equal(
    Core.comparisonTableColumns(false).some((c) => c.key === 'officialMonthlyValue'),
    false
  );
  assert.match(Core.comparisonTableHeadHtml('prices', true), /括号内金额 = 月 Token 参考额度/);
});

test('value multiples sort numerically with unknown and zero-price rows last in full details', () => {
  const Core = require('./model-comparison-core.js');
  const rows = [
    { slug: 'low', officialUnitPriceCnyPerM: 8, unitPriceCnyPerM: 4 },
    { slug: 'high', officialUnitPriceCnyPerM: 8, unitPriceCnyPerM: 2 },
    { slug: 'unknown', unitPriceCnyPerM: 1 },
    { slug: 'zero', officialUnitPriceCnyPerM: 8, unitPriceCnyPerM: 0 },
  ];
  assert.deepEqual(
    sortComparisonRows(rows, 'valueMultiple', 'asc').map((p) => p.slug),
    ['low', 'high', 'unknown', 'zero']
  );
  assert.deepEqual(
    sortComparisonRows(rows, 'valueMultiple', 'desc').map((p) => p.slug),
    ['high', 'low', 'unknown', 'zero']
  );
  const options = { compactIdentity: true };
  assert.match(
    Core.comparisonTableRowHtml(rows[0], 'M', options),
    /value-multiple-button[^>]*><span>2×<\/span>/
  );
  assert.match(
    Core.comparisonTableRowHtml(rows[3], 'M', options),
    /data-comparison-col="valueMultiple">—<\/td>/
  );
  assert.doesNotMatch(
    Core.comparisonTableRowHtml(rows[0], 'M'),
    /data-comparison-col="valueMultiple"/
  );
  assert.equal(
    Core.comparisonTableColumns(false).some((c) => c.key === 'valueMultiple'),
    false
  );
});

test('comparison tables sort both benchmark scores by exact value', () => {
  const rows = [
    {
      slug: 'a',
      scores: { artificialAnalysis: { scoreExact: 50.2 }, deepSWE: { scoreExact: 20.1 } },
    },
    {
      slug: 'b',
      scores: { artificialAnalysis: { scoreExact: 50.8 }, deepSWE: { scoreExact: 30.4 } },
    },
    { slug: 'c', scores: { artificialAnalysis: null, deepSWE: null } },
  ];
  assert.deepEqual(
    sortComparisonRows(rows, 'artificialAnalysis', 'desc').map((row) => row.slug),
    ['b', 'a', 'c']
  );
  assert.deepEqual(
    sortComparisonRows(rows, 'deepSWE', 'asc').map((row) => row.slug),
    ['a', 'b', 'c']
  );
});

test('B 表示十亿 Token，用量与单价反向换算且未知和零保持语义', () => {
  const M = require('./model-comparison-core.js');
  assert.equal(M.normalizeTokenUnit('B'), 'B');
  assert.equal(M.tokenAmountInUnit(1000, 'B'), 1);
  assert.equal(M.unitPriceInTokenUnit(0.15, 'B'), 150);
  assert.equal(M.formatTokenAmount(125, 'B'), '0.125B');
  assert.equal(M.formatTokenAmount(0.1, 'B'), '0.0001B');
  assert.equal(M.formatUnitPrice(0.15, 'B'), '¥150 / B');
  assert.equal(M.formatUnitPrice(0, 'B'), '¥0 / B');
  assert.equal(M.tokenAmountInUnit(null, 'B'), null);
  assert.equal(M.formatTokenAmount('unknown', 'B'), '—');
  assert.equal(M.getAttractiveUnitPriceThreshold('B'), 150);
  const F = require('./filter-state.js'),
    R = require('./offer-results.js');
  assert.equal(
    F.normalizeState({ tokenUnit: 'B', monthlyTokenRange: { min: 125 } }).tokenUnit,
    'B'
  );
  assert.equal(R.quota(125, 'B'), '0.125 B Token');
});

test('shared rendering loads without the pricing runtime and keeps one owner per browser API', () => {
  const vm = require('node:vm');
  const context = vm.createContext({ require: require('node:module').createRequire(__filename) });
  const coreSource = fs.readFileSync(path.join(__dirname, 'model-comparison-core.js'), 'utf8');
  const runtimeSource = fs.readFileSync(path.join(__dirname, 'model-comparison.js'), 'utf8');
  vm.runInContext(coreSource, context);
  const core = context.ModelComparisonCore;
  assert.equal(context.ModelComparison, undefined);
  assert.match(
    core.comparisonTableHtml(true, '<tr><td>静态正文</td></tr>'),
    /<tbody data-table-body="comparison"><tr><td>静态正文<\/td><\/tr><\/tbody>/
  );
  vm.runInContext(runtimeSource, context);
  assert.equal(context.ModelComparisonCore, core);
  assert.equal(typeof context.ModelComparison.mountModelComparisonView, 'function');
  assert.equal(context.mountModelComparisonView, undefined);
});

test('table rendering applies the selected benchmark to headers and rows without changing other columns', () => {
  const Core = require('./model-comparison-core.js');
  const keys = ['artificialAnalysis', 'deepSWE', 'liveBench', 'arena'];
  for (const benchmark of keys) {
    const options = { benchmark, compactIdentity: true };
    const head = Core.comparisonTableHeadHtml('comparison', true, options);
    const row = Core.comparisonTableRowHtml(points[0], 'yi', options);
    for (const key of keys) {
      for (const html of [head, row]) {
        const cell = html.match(
          new RegExp('<t[hd]\\b[^>]*data-comparison-col="' + key + '"[^>]*>')
        )[0];
        assert.equal(/\bhidden\b/.test(cell), key !== benchmark, `${benchmark}: ${key}`);
      }
    }
    assert.doesNotMatch(
      head,
      /<th[^>]*data-comparison-col="(?:tokenConsumptionRate|priceIndexCnyPerM|vendor)"[^>]*\bhidden\b/
    );
  }
  assert.doesNotMatch(Core.comparisonTableHeadHtml('comparison', true), /<th\b[^>]* hidden(?: |>)/);
  assert.doesNotMatch(
    Core.comparisonTableRowHtml(points[0], 'yi'),
    /data-comparison-col="(?:artificialAnalysis|deepSWE|liveBench|arena)" hidden/
  );
  assert.equal(
    Core.comparisonTableRowHtml(points[0], 'yi', null),
    Core.comparisonTableRowHtml(points[0], 'yi')
  );
  assert.equal(
    Core.comparisonTableHeadHtml('comparison', true, null),
    Core.comparisonTableHeadHtml('comparison', true)
  );
});

test('static table sorting declares only the active header and preserves the caller-provided body', () => {
  const Core = require('./model-comparison-core.js');
  const body = '<tr><td colspan="16">当前默认条件下没有匹配明细。</td></tr>';
  for (const [direction, ariaSort] of [
    ['asc', 'ascending'],
    ['desc', 'descending'],
  ]) {
    const html = Core.comparisonTableHtml(true, body, {
      sort: { key: 'unitPriceCnyPerM', direction },
    });
    assert.match(
      html,
      new RegExp(
        'aria-sort="' + ariaSort + '" data-table-sort="comparison" data-sort-key="unitPriceCnyPerM"'
      )
    );
    assert.equal((html.match(/aria-sort="(?:ascending|descending)"/g) || []).length, 1);
    assert.ok(html.includes('<tbody data-table-body="comparison">' + body + '</tbody>'));
  }
  assert.doesNotMatch(Core.comparisonTableHtml(true, body), /aria-sort="(?:ascending|descending)"/);
});
