const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const E = require('./entity-data.js'),
  F = require('./filter-state.js'),
  G = require('./purchase-guide.js'),
  C = require('./featured-catalog.js'),
  M = require('./model-comparison-core.js'),
  R = require('./offer-results.js');
const read = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', n + '.json'), 'utf8'));
const config = read('config'),
  preset = read('featured-catalog');
const ctx = E.buildContext(read('platforms'), read('plans'), read('models'));
ctx.modelGroups = preset.groups;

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
      platformCatalog: config.platformCatalog,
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
  assert.match(html, /¥0 \/ 亿/);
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
  const html = C.modelCard(model, ctx);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /0\.0/);
  assert.match(html, /待确认/);
  const speechModel = ctx.models.find((m) => m.modalities?.input?.includes('speech'));
  assert.ok(speechModel);
  const speechCard = C.modelCard(speechModel, ctx);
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
  const tableRows = preset.groups.flatMap((g) =>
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
