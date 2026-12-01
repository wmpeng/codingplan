const test = require('node:test'),
  assert = require('node:assert/strict');
const F = require('./filter-state'),
  E = require('./entity-data'),
  G = require('./purchase-guide'),
  D = require('./plan-directory'),
  Flow = require('./purchase-guide-flow'),
  Cards = require('./offer-results');
const { fixtureContext } = require('./test-fixtures.cjs');
function context() {
  const plans = [
    { slug: 'discount', monthlyPrice: 100, firstMonthPrice: 9 },
    { slug: 'regular-cheap', monthlyPrice: 10, firstMonthPrice: 20 },
    { slug: 'free', monthlyPrice: 50, firstMonthPrice: 0 },
    { slug: 'unknown', monthlyPrice: 1, firstMonthPrice: '不适用' },
    { slug: 'usd', monthlyPrice: 100, firstMonthPrice: 2, currency: '$' },
    { slug: 'api', monthlyPrice: 0, firstMonthPrice: 0, billingMode: 'payg' },
  ].map((p) => ({
    name: p.slug,
    platformSlug: 'p',
    currency: '¥',
    billingMode: 'subscription',
    ...p,
  }));
  return fixtureContext(
    {
      schemaVersion: 1,
      platforms: [{ slug: 'p', name: '平台', platformStatus: 'open', rating: 5 }],
    },
    { plans },
    { schemaVersion: 1, models: [{ slug: 'm', name: '模型' }] },
    {
      planModels: plans.map((p) => ({
        slug: p.slug + '--m',
        planSlug: p.slug,
        modelSlug: 'm',
        usage: { monthlyTokenInM: 100, unitPriceCnyPerM: 2 },
      })),
    }
  );
}
const config = { usdToCnyRate: 7 };
const subscriptions = (offers) =>
  offers.filter((o) => o.plan.billingMode === 'subscription').map((o) => o.plan.slug);

test('首月费用保留零元、未知和外币边界，不回退常规月价也不冒充 API 固定费用', () => {
  assert.equal(F.subscriptionCost({ firstMonthPrice: 0, monthlyPrice: 100 }), 0);
  for (const firstMonthPrice of [undefined, null, '不适用'])
    assert.equal(F.subscriptionCost({ firstMonthPrice, monthlyPrice: 1 }), null);
  assert.equal(F.subscriptionCost(undefined), null);
  assert.equal(F.subscriptionCost({ firstMonthPrice: 2, monthlyPrice: 100, currency: '$' }, 7), 14);
  assert.equal(F.subscriptionCost({ firstMonthPrice: 2, currency: '$' }), null);
  assert.equal(F.subscriptionCost({ firstMonthPrice: 2, currency: 'EUR' }, 7), null);
  assert.equal(
    F.subscriptionCost({ billingMode: 'payg', firstMonthPrice: 0, monthlyPrice: 0 }),
    null
  );
});

test('预算在方案、套餐目录、平台和比较点入口使用同一首月费用，源对象不变', () => {
  const c = context(),
    before = JSON.stringify(c.plans),
    state = { budgetCny: { max: 15 } },
    opts = { context: c, ...config };
  const plans = E.buildPlanCatalog(c).filter((p) => p.billingMode === 'subscription');
  const expected = ['discount', 'free', 'usd'];
  assert.deepEqual(subscriptions(F.matchingOffers(c, state, config)), expected);
  for (const options of [opts, config])
    assert.deepEqual(
      F.filterPlans(plans, state, options).map((p) => p.slug),
      expected
    );
  const points = E.buildComparisonPoints(c, 7, { includeUnknown: true });
  assert.deepEqual(
    F.filterPoints(points, state, opts)
      .filter((p) => p.billingMode === 'subscription')
      .map((p) => p.planSlug),
    expected
  );
  assert.equal(F.filterPlatforms(c.platforms, { budgetCny: { min: 9, max: 9 } }, opts).length, 1);
  assert.equal(
    F.filterPlatforms(
      c.platforms,
      { budgetCny: { min: 10, max: 13 }, monthlyTokenRange: { min: 10 } },
      opts
    ).length,
    0
  );
  assert.equal(JSON.stringify(c.plans), before);
});

test('首页价格优先级、卡片原币和原套餐比较使用首月费用', () => {
  const c = context(),
    result = G.recommend(c, { sort: 'cost' }, config, { allMatching: true });
  assert.deepEqual(subscriptions(result.candidates), [
    'free',
    'discount',
    'usd',
    'regular-cheap',
    'unknown',
  ]);
  const usd = result.candidates.find((o) => o.plan.slug === 'usd');
  assert.equal(usd.cost, 14);
  const html = Cards.card(usd, F.normalizeState({}));
  assert.match(html, /\$2 \/ 首月/);
  assert.match(html, /<small>\/ 首月<\/small>/);
  assert.match(html, /offer-price-note">常规月价 \$100/);
  const regular = result.candidates.find((o) => o.plan.slug === 'regular-cheap');
  assert.deepEqual(
    Flow.baselineSummary(c, { start: 'existing', plan: 'discount', pains: ['cost'] }, regular, 7),
    ['首月费用比原套餐首月多 11 元']
  );
  assert.deepEqual(
    Flow.baselineSummary(
      c,
      { start: 'existing', plan: 'discount', pains: ['cost'] },
      { ...regular, cost: 9.05 },
      7
    ),
    ['首月费用比原套餐首月多 0.05 元']
  );
  const budget = G.recommend(c, { budgetCny: { max: 15 } }, config, { allMatching: true });
  assert.ok(!budget.candidates.some((o) => o.plan.slug === 'unknown'));
  assert.ok(!budget.alternatives.some((o) => o.plan.slug === 'unknown'));
  assert.ok(
    budget.candidates
      .find((o) => o.plan.slug === 'discount')
      .reasons.some((r) => r.includes('首月费用 9 元'))
  );
});

test('套餐默认平台内按首月价排序，明确每月价格列仍按常规月价排序', () => {
  const c = context(),
    plans = E.buildPlanCatalog(c).filter((p) => p.billingMode === 'subscription');
  const options = { context: c, config },
    ids = (patch) => D.select(plans, {}, { ...options, ...patch }).visible.map((p) => p.slug);
  assert.deepEqual(ids({}), ['free', 'discount', 'usd', 'regular-cheap', 'unknown']);
  assert.deepEqual(ids({ sort: { key: 'monthlyPrice', direction: 'asc' } }), [
    'unknown',
    'regular-cheap',
    'free',
    'discount',
    'usd',
  ]);
});

test('按量 API 继续按月用量估算并按同一预算筛选，不以零元首月价当免费', () => {
  const c = context();
  const candidate = (max) =>
    G.recommend(
      c,
      { platformSlugs: ['p'], monthlyTokenRange: { min: 10 }, budgetCny: { max } },
      config,
      { allMatching: true }
    ).candidates.find((o) => o.plan.slug === 'api');
  assert.equal(candidate(15), undefined);
  const api = candidate(20);
  assert.equal(api.cost, 20);
  const html = Cards.card(api, F.normalizeState({ monthlyTokenRange: { min: 10 } }));
  assert.match(html, /<small>\/ 月<\/small>/);
  assert.doesNotMatch(html, /\/ 首月/);
  assert.deepEqual(
    Flow.baselineSummary(c, { start: 'existing', plan: 'discount', pains: ['cost'] }, api, 7),
    ['按量 API 月支出估算比原套餐首月多 11 元']
  );
});

test('每月口径统一预算、推荐排序、原币主价和原套餐差额，明确周期列仍独立', () => {
  const c = context(),
    before = JSON.stringify(c.plans);
  const state = { budgetCny: { max: 15 }, sort: 'cost' };
  const opts = { context: c, ...config, priceBasis: 'monthly' };
  const plans = E.buildPlanCatalog(c).filter((p) => p.billingMode === 'subscription');
  const expected = ['regular-cheap', 'unknown'];
  assert.deepEqual(subscriptions(F.matchingOffers(c, state, opts)), expected);
  assert.deepEqual(
    F.filterPlans(plans, state, opts).map((p) => p.slug),
    expected
  );
  assert.equal(F.filterPlatforms(c.platforms, { budgetCny: { min: 10, max: 10 } }, opts).length, 1);
  const points = E.buildComparisonPoints(c, 7, { includeUnknown: true, priceBasis: 'monthly' });
  assert.deepEqual(
    F.filterPoints(points, state, opts)
      .filter((p) => p.billingMode === 'subscription')
      .map((p) => p.planSlug),
    expected
  );
  assert.equal(points.find((p) => p.planSlug === 'usd').monthlyFeeCny, 700);
  assert.equal(points.find((p) => p.planSlug === 'usd').originalMonthlyFee, 100);
  const result = G.recommend(c, { sort: 'cost' }, config, {
    allMatching: true,
    priceBasis: 'monthly',
  });
  assert.deepEqual(subscriptions(result.candidates), [
    'unknown',
    'regular-cheap',
    'free',
    'discount',
    'usd',
  ]);
  const usd = result.candidates.find((p) => p.plan.slug === 'usd');
  assert.equal(usd.cost, 700);
  const html = Cards.card(usd, F.normalizeState({}));
  assert.match(html, /\$100 \/ 月/);
  assert.match(html, /<small>\/ 月<\/small>/);
  assert.doesNotMatch(html, /\/ 首月|常规月价/);
  assert.deepEqual(
    Flow.baselineSummary(c, { start: 'existing', plan: 'discount', pains: ['cost'] }, usd, 7),
    ['每月费用比原套餐每月多 600 元']
  );
  assert.deepEqual(
    D.select(plans, state, { context: c, config, priceBasis: 'monthly' }).visible.map(
      (p) => p.slug
    ),
    ['unknown', 'regular-cheap']
  );
  assert.deepEqual(
    D.select(
      plans,
      {},
      {
        context: c,
        config,
        priceBasis: 'monthly',
        sort: { key: 'firstMonthPrice', direction: 'asc' },
      }
    ).visible.map((p) => p.slug),
    ['free', 'discount', 'usd', 'regular-cheap', 'unknown']
  );
  for (const monthlyPrice of [undefined, null, '不适用'])
    assert.equal(F.subscriptionCost({ firstMonthPrice: 10, monthlyPrice }, 7, 'monthly'), null);
  assert.equal(F.subscriptionCost({ firstMonthPrice: 10, monthlyPrice: 0 }, 7, 'monthly'), 0);
  assert.equal(JSON.stringify(c.plans), before);
});
