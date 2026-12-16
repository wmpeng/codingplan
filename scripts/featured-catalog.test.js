const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const E = require('./entity-data.js'),
  F = require('./filter-state.js'),
  G = require('./purchase-guide.js'),
  Directory = require('./model-directory.js'),
  C = require('./featured-catalog.js'),
  M = require('./model-comparison-core.js'),
  R = require('./offer-results.js');
const read = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', n + '.json'), 'utf8'));
const config = read('config'),
  preset = read('featured-catalog');
const ctx = E.buildContext(read('platforms'), read('plans'), read('models'));
ctx.modelGroups = preset.groups;

test('精选表同单价和首月价时依次按模型、平台和关系排序，不改变普通明细', () => {
  const row = (slug, modelSlug, platformSlug, monthlyFeeCny = 10, unitPriceCnyPerM = 1) => ({
    slug, modelSlug, platformSlug, monthlyFeeCny, unitPriceCnyPerM,
    billingMode: 'subscription', featured: true, planStatus: 'open',
  });
  const rows = [
    row('a', 'old', 'first'),
    row('b', 'new', 'second'),
    row('d', 'new', 'first'),
    row('c', 'new', 'first'),
    row('e', 'old', 'second', 9),
    row('f', 'old', 'second', 20, 0.9),
  ];
  const group = { modelSlugs: ['new', 'old'] };
  const platforms = ['first', 'second'];
  const slugs = (points) => points.map((point) => point.slug);
  assert.deepEqual(slugs(M.buildPresetComparisonRows(rows, group, 'featured', platforms)),
    ['f', 'e', 'c', 'd', 'b', 'a']);
  assert.deepEqual(slugs(M.sortComparisonRows(rows, 'unitPriceCnyPerM', 'asc')),
    ['f', 'e', 'a', 'b', 'c', 'd']);
});

test('下载图片逐套餐配对费用和额度，保留原币、零、未知与按量状态', () => {
  const point = {
    platformSlug: 'test-platform',
    modelSlug: 'test-model',
    platformName: '测试平台',
    modelName: '模型',
    relationLabel: '模型 [低谷]',
    billingMode: 'subscription',
    unitPriceCnyPerM: 0.05,
    officialUnitPriceCnyPerM: 0.5,
    originalCurrency: '$',
    planName: 'Pro',
    originalMonthlyFee: 20,
    monthlyTokenInM: 1000,
  };
  assert.deepEqual(
    C.tableExportRows([
      [
        point,
        {
          ...point,
          planName: 'Max',
          originalMonthlyFee: 100,
          monthlyTokenInM: 5000,
        },
      ],
    ]),
    [
      {
        platformSlug: 'test-platform',
        modelSlug: 'test-model',
        platform: '测试平台',
        model: '模型 [低谷]',
        unitPrice: '¥5',
        multiple: '10×',
        plans: [
          { name: 'Pro', price: '$20', quota: '10亿' },
          { name: 'Max', price: '$100', quota: '50亿' },
        ],
      },
    ]
  );
  const [zero, unknown, api, monthly] = C.tableExportRows([
    [{ ...point, originalMonthlyFee: 0, unitPriceCnyPerM: 0, monthlyTokenInM: 0 }],
    [{ ...point, originalMonthlyFee: null, unitPriceCnyPerM: null, monthlyTokenInM: null }],
    [{ ...point, billingMode: 'payg', monthlyTokenInM: null }],
    [{ ...point, priceBasis: 'monthly', regularMonthlyFee: 30 }],
  ]);
  assert.equal(zero.unitPrice, '¥0');
  assert.deepEqual(zero.plans[0], { name: 'Pro', price: '$0', quota: '0亿' });
  assert.equal(unknown.unitPrice, '—');
  assert.deepEqual(unknown.plans[0], { name: 'Pro', price: '未知', quota: '未知' });
  assert.deepEqual(api.plans[0], { name: 'Pro', price: '按量', quota: '—' });
  assert.equal(monthly.plans[0].price, '$20');
});

test('两页精选表与下载优先无额外后缀，缺少时才取其他最低价档并保留名称', () => {
  const group = { id: 'test', title: '模型', kind: 'multi', modelSlugs: ['m'] };
  const standard = {
    slug: 'standard',
    platformSlug: 'p',
    planSlug: 'plan',
    modelSlug: 'm',
    platformName: '平台',
    planName: '套餐',
    modelName: '模型',
    relationLabel: '模型',
    billingMode: 'subscription',
    planStatus: 'open',
    unitPriceCnyPerM: 1,
    originalCurrency: '$',
    originalMonthlyFee: 10,
    monthlyTokenInM: 100,
  };
  const economy = {
    ...standard,
    slug: 'economy',
    serviceTier: 'Economy',
    relationLabel: '模型 [Economy]',
    unitPriceCnyPerM: 0.5,
  };
  const points = [
    standard,
    { ...standard, slug: 'fast', serviceTier: 'Fast', unitPriceCnyPerM: 2 },
    economy,
    { ...standard, slug: 'peak', timeTier: '峰', relationLabel: '模型 [峰]' },
    { ...standard, slug: 'valley', timeTier: '谷', relationLabel: '模型 [谷]' },
    { ...standard, slug: 'long', contextTier: '>200K', relationLabel: '模型 [>200K]' },
  ];
  const options = C.presetTableOptions();
  const groups = M.buildPresetComparisonGroups(points, group, 'all', options);
  assert.deepEqual(
    new Set(groups.flat().map((point) => point.slug)),
    new Set(['standard', 'long', 'peak', 'valley'])
  );
  const html = M.presetComparisonTableHtml(group, points, 'yi', 'all', options);
  assert.match(html, /data-point-id="standard"/);
  assert.doesNotMatch(html, /data-point-id="(?:economy|fast)"/);
  assert.deepEqual(
    new Set(C.tableExportRows(groups).map((row) => row.model)),
    new Set(['模型', '模型 [>200K]', '模型 [峰]', '模型 [谷]'])
  );
  const fallback = M.buildPresetComparisonGroups(
    points.filter((point) => point !== standard),
    group,
    'all',
    options
  );
  assert.ok(C.tableExportRows(fallback).some((row) => row.model === '模型 [Economy]'));
});

test('精选来源完整、唯一，首页默认选择直接取同一名单', () => {
  C.validate(preset, ctx);
  assert.equal(preset.groups.length, 2);
  assert.deepEqual(
    preset.groups.map((group) => [group.label, group.title]),
    [
      ['头部级', '头部级模型'],
      ['甜品级', '甜品级模型'],
    ]
  );
  const state = F.createDefaultState(config, { featuredPreset: preset });
  assert.deepEqual(state.platformSlugs, preset.platformSlugs);
  const expected = ['sota-models', 'high-volume-models'].flatMap(
    (id) => preset.groups.find((group) => group.id === id).modelSlugs
  );
  assert.deepEqual(state.modelSlugs, expected);
  assert.equal(config.recommendationGroups, undefined);
  assert.throws(() => C.validate({ ...preset, platformSlugs: ['missing'] }, ctx), /无效平台/);
  assert.throws(
    () =>
      C.validate(
        {
          ...preset,
          groups: [
            preset.groups[0],
            { ...preset.groups[1], modelSlugs: preset.groups[0].modelSlugs },
          ],
        },
        ctx
      ),
    /重复分组/
  );
});

test('所有符合条件的套餐和API关系都保留，筛选不能跨套餐拼接', () => {
  for (const patch of [
    {},
    { platformSlugs: null, modelSlugs: null },
    { modelSlugs: [preset.groups[0].modelSlugs[0]] },
    { budgetCny: { max: 100, min: null }, monthlyTokenRange: { min: 100, max: null } },
    { platformStatusMax: 'delisted', includeDiscontinued: true },
  ]) {
    const state = F.normalizeState({
      ...F.createDefaultState(config, { featuredPreset: preset }),
      ...patch,
    });
    const offers = F.matchingOffers(ctx, state, {
      usdToCnyRate: config.usdToCnyRate,
    });
    const result = G.recommend(ctx, state, config, { allMatching: true });
    const expected = offers.map((o) => o.plan.slug);
    assert.deepEqual(new Set(result.candidates.map((c) => c.id)), new Set(expected));
    assert.equal(result.candidates.length, new Set(expected).size);
    for (const item of result.candidates) {
      const offer = offers.find((o) => o.plan.slug === item.plan.slug);
      assert.deepEqual(
        new Set(item.rows.map((r) => r.slug)),
        new Set(offer.rows.map((r) => r.slug))
      );
      assert.ok(item.rows.every((r) => r.planSlug === item.plan.slug));
      assert.match(R.card(item, state), /data-offer-id/);
    }
  }
});

test('未知、零与按量费用分开显示，固定表不吞未知额度或混入下架方案', () => {
  const group = { id: 'test', title: '模型', kind: 'multi', modelSlugs: ['m'] };
  const points = [
    {
      slug: 'unknown',
      platformSlug: 'p',
      modelSlug: 'm',
      billingMode: 'subscription',
      unitPriceCnyPerM: null,
      monthlyTokenInM: null,
    },
    {
      slug: 'zero',
      platformSlug: 'p',
      modelSlug: 'm',
      billingMode: 'subscription',
      unitPriceCnyPerM: 0,
      monthlyTokenInM: 0,
      monthlyFeeCny: 0,
    },
    { slug: 'api', platformSlug: 'p', modelSlug: 'm', billingMode: 'payg', unitPriceCnyPerM: 1 },
    {
      slug: 'old',
      platformSlug: 'p',
      modelSlug: 'm',
      billingMode: 'subscription',
      planStatus: 'delisted',
    },
    {
      slug: 'restricted',
      platformSlug: 'p',
      modelSlug: 'm',
      billingMode: 'subscription',
      available: false,
    },
  ];
  assert.equal(M.buildPresetComparisonRows(points, group, 'all').length, 3);
  const html = M.presetComparisonTableHtml(group, points, 'yi', 'all');
  assert.match(html, /未知/);
  assert.match(
    html,
    /usage-preset-unit-amount">¥0<\/span> <span class="usage-preset-unit-suffix">\/ 亿/
  );
  assert.match(html, /按量/);
  assert.match(M.unitPriceVisualHtml(points[0], 'yi', {}), /usage-price-bar-empty/);
  assert.doesNotMatch(M.unitPriceVisualHtml(points[0], 'yi', {}), /¥0/);
  assert.equal(M.tokenAmountInUnit(null, 'M'), null);
  assert.equal(M.unitPriceInTokenUnit(null, 'M'), null);
  assert.equal(R.quota('unknown', 'yi'), '额度未知');
  assert.equal(R.quota(0, 'yi'), '0 亿 Token');
});

test('精选与完整范围可复用同一固定表，保留具体模型档位和安全文本', () => {
  const points = C.points(ctx, config);
  for (const group of preset.groups) {
    const featured = M.buildPresetComparisonRows(points, group, 'featured', preset.platformSlugs);
    const all = M.buildPresetComparisonRows(points, group, 'all', preset.platformSlugs);
    assert.ok(all.length >= featured.length);
    assert.ok(
      featured.every(
        (p) => E.isFeaturedOffer(p, preset.platformSlugs) && group.modelSlugs.includes(p.modelSlug)
      )
    );
    assert.ok(all.every((p) => p.planStatus !== 'delisted' && p.available !== false));
  }
  const model = {
    slug: 'test',
    name: '<script>oops</script>',
    scores: { artificialAnalysis: { score: 0 } },
    modalities: null,
  };
  const html = Directory.cardHtml(model, ctx);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /0\.0/);
  assert.match(html, /待确认/);
  const speechModel = ctx.models.find((m) => m.modalities?.input?.includes('speech'));
  assert.ok(speechModel);
  const speechCard = Directory.cardHtml(speechModel, ctx);
  assert.match(speechCard, /音频/);
  assert.doesNotMatch(speechCard, /\bspeech\b/);
});

test('订阅精选变更同步报价表与价格精选，API 沿用平台名单，普通筛选保留全部', () => {
  const context = E.buildContext(read('platforms'), read('plans'), read('models'));
  context.modelGroups = preset.groups;
  context.featuredPlatformSlugs = preset.platformSlugs;
  const state = F.createFeaturedState(context, config, 'pricing');
  const options = { context, usdToCnyRate: config.usdToCnyRate };
  const original = C.points(context, config);
  const before = F.filterFeaturedPoints(original, state, options);
  const subscription = before.find((p) => p.billingMode === 'subscription' && p.available);
  const api = before.find((p) => p.billingMode === 'payg' && p.available);
  assert.ok(subscription && api);
  const plan = context.planBySlug.get(subscription.planSlug);
  plan.featured = false;
  const after = C.points(context, config);
  assert.ok(F.filterPoints(after, state, options).some((p) => p.planSlug === plan.slug));
  assert.ok(!F.filterFeaturedPoints(after, state, options).some((p) => p.planSlug === plan.slug));
  assert.ok(F.filterFeaturedPoints(after, state, options).some((p) => p.slug === api.slug));
  const tableRows = context.modelGroups.flatMap((g) =>
    M.buildPresetComparisonRows(after, g, 'featured', preset.platformSlugs)
  );
  assert.ok(!tableRows.some((p) => p.planSlug === plan.slug));
  assert.ok(tableRows.some((p) => p.slug === api.slug));
  context.featuredPlatformSlugs = preset.platformSlugs.filter((slug) => slug !== api.platformSlug);
  const changedState = F.createFeaturedState(context, config, 'pricing');
  assert.ok(!F.filterFeaturedPoints(after, changedState, options).some((p) => p.slug === api.slug));
  assert.deepEqual(F.filterFeaturedPoints(after, { ...state, modelSlugs: [] }, options), []);
});

test('移除平台精选保留其精选订阅报价，普通平台筛选仍按所选名单', () => {
  const context = E.buildContext(read('platforms'), read('plans'), read('models'));
  context.modelGroups = preset.groups;
  context.featuredPlatformSlugs = preset.platformSlugs;
  const points = C.points(context, config);
  const options = { context, usdToCnyRate: config.usdToCnyRate };
  const before = F.createFeaturedState(context, config, 'pricing');
  const subscription = F.filterFeaturedPoints(points, before, options).find(
    (point) => point.billingMode === 'subscription' && point.available
  );
  assert.ok(subscription);
  context.featuredPlatformSlugs = preset.platformSlugs.filter(
    (slug) => slug !== subscription.platformSlug
  );
  const featured = F.createFeaturedState(context, config, 'pricing');
  assert.ok(featured.platformSlugs.includes(subscription.platformSlug));
  const selected = F.filterFeaturedPoints(points, featured, options);
  assert.ok(selected.some((point) => point.slug === subscription.slug));
  assert.ok(
    !selected.some(
      (point) => point.billingMode === 'payg' && point.platformSlug === subscription.platformSlug
    )
  );
  const rows = preset.groups.flatMap((group) =>
    M.buildPresetComparisonRows(points, group, 'featured', context.featuredPlatformSlugs)
  );
  assert.ok(rows.some((point) => point.slug === subscription.slug));
  const defaults = F.createDefaultState(config, {
    featuredPreset: { ...preset, platformSlugs: context.featuredPlatformSlugs },
  });
  assert.ok(!defaults.platformSlugs.includes(subscription.platformSlug));
  assert.ok(
    !F.filterPoints(points, defaults, options).some((point) => point.slug === subscription.slug)
  );
});
