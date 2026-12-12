const { fixtureContext } = require('./test-fixtures.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('./filter-state.js'),
  G = require('./purchase-guide.js'),
  E = require('./entity-data.js');
const state = (patch) =>
  F.normalizeState({
    platformSlugs: null,
    modelSlugs: null,
    platformStatusMax: 'open',
    ...patch,
  });
function fixture() {
  const platforms = [
    {
      slug: 'p',
      rating: 5,
      platformStatus: 'open',
      supportsHarnessApi: true,
      supportsDomestic: true,
    },
    {
      slug: 'codex',
      rating: 4,
      platformStatus: 'open',
      supportsHarnessApi: false,
      supportsDomestic: false,
    },
  ];
  const plans = [
    {
      slug: 'cheap',
      platformSlug: 'p',
      monthlyPrice: 10,
      currency: '¥',
      billingMode: 'subscription',
    },
    {
      slug: 'strong',
      platformSlug: 'p',
      monthlyPrice: 100,
      currency: '¥',
      billingMode: 'subscription',
    },
    {
      slug: 'api',
      platformSlug: 'p',
      billingMode: 'payg',
    },
    {
      slug: 'closed',
      platformSlug: 'codex',
      monthlyPrice: 30,
      currency: '¥',
      billingMode: 'subscription',
    },
  ];
  const models = [
    {
      slug: 'small',
      name: 'Small',
      scores: { artificialAnalysis: { score: 30 } },
    },
    {
      slug: 'strong',
      name: 'Strong',
      scores: { artificialAnalysis: { score: 80 } },
    },
  ];
  const rows = [
    {
      slug: 'cheap-small',
      planSlug: 'cheap',
      modelSlug: 'small',
      usage: { monthlyTokenInM: 100 },
    },
    {
      slug: 'strong-strong',
      planSlug: 'strong',
      modelSlug: 'strong',
      usage: { monthlyTokenInM: 1000 },
    },
    {
      slug: 'strong-small',
      planSlug: 'strong',
      modelSlug: 'small',
      usage: { monthlyTokenInM: 20 },
    },
    {
      slug: 'api-strong',
      planSlug: 'api',
      modelSlug: 'strong',
      usage: { unitPriceCnyPerM: 2 },
    },
    {
      slug: 'api-small',
      planSlug: 'api',
      modelSlug: 'small',
      usage: { unitPriceCnyPerM: 0 },
    },
    {
      slug: 'closed-strong',
      planSlug: 'closed',
      modelSlug: 'strong',
      usage: { monthlyTokenInM: 'unknown' },
    },
  ];
  const doc = (key, list) => ({ schemaVersion: 1, [key]: list });
  const c = fixtureContext(
    doc('platforms', platforms),
    doc('plans', plans),
    doc('models', models),
    doc('planModels', rows)
  );
  c.modelGroups = [{ id: 'sota-models', modelSlugs: ['strong'] }];
  return c;
}

test('首页筛选数量按方案去重，保留另一维度和预算条件', () => {
  const context = fixture();
  const current = state({
    platformSlugs: ['p'], modelSlugs: ['strong'], billingMode: 'subscription',
    budgetCny: { max: 50 },
  });
  const counts = G.pickerCounts(context, current, {});
  assert.deepEqual([...counts.platformSlugs], [['codex', 1]]);
  assert.deepEqual([...counts.modelSlugs], [['small', 1]]);
  const all = G.pickerCounts(context, state({ billingMode: 'subscription' }), {});
  assert.equal(all.platformSlugs.get('p'), 2);
  assert.equal(all.modelSlugs.get('small'), 2);
});

test('首页全量推荐保留购买状态排除，明确解除排除后恢复结果', () => {
  const context = fixture();
  context.platformBySlug.get('p').platformStatus = 'restricted';
  const current = state({
    platformSlugs: ['p'],
    platformStatusMax: 'restricted',
    excludedPlatformStatuses: ['restricted'],
  });
  const result = G.recommend(context, current, {}, { allMatching: true });
  assert.equal(result.candidates.length, 0);
  assert.ok(
    G.recommend(context, { ...current, excludedPlatformStatuses: [] }, {}, { allMatching: true })
      .candidates.length > 0
  );
});

test('购买推荐要求平台和套餐均可购买，全量浏览保留受限原因', () => {
  const context = fixture(),
    current = state({ platformSlugs: ['p'], platformStatusMax: 'restricted' });
  context.platformBySlug.get('p').platformStatus = 'restricted';
  assert.equal(G.recommend(context, current, {}).candidates.length, 0);
  assert.ok(
    G.recommend(context, current, {}, { allMatching: true }).candidates.every((item) =>
      item.cautions.includes('购买受限，请在平台页面核实当前开放情况')
    )
  );
  context.platformBySlug.get('p').platformStatus = 'open';
  context.planBySlug.get('cheap').planStatus = 'restricted';
  assert.ok(
    !G.recommend(context, current, {}).candidates.some((item) => item.plan.slug === 'cheap')
  );
  const restricted = G.recommend(context, current, {}, { allMatching: true }).candidates.find(
    (item) => item.plan.slug === 'cheap'
  );
  assert.ok(restricted && restricted.cautions.includes('购买受限，请在平台页面核实当前开放情况'));
});

test('引导只按使用方式分流；API 限制与金额独立，未知 API 费用不当作零', () => {
  const c = fixture();
  const api = state({ billingMode: 'payg' });
  assert.equal(api.billingMode, 'payg');
  assert.equal(api.budgetCny, null);
  assert.equal(Object.hasOwn(api, 'tool'), false);
  const offers = F.matchingOffers(c, api, options);
  assert.deepEqual(
    offers.map((x) => x.plan.slug),
    ['api']
  );
  const subscriptions = c.plans.filter((plan) => plan.billingMode === 'subscription');
  assert.deepEqual(F.filterPlans(subscriptions, api, { ...options, context: c }), []);
  assert.deepEqual(
    F.filterPlatforms(c.platforms, api, { ...options, context: c }).map((x) => x.slug),
    ['p']
  );
  const budget = state({ ...api, budgetCny: { max: 0 } });
  assert.equal(F.matchingOffers(c, budget, options).length, 1);
  const knownCost = F.matchingOffers(
    c,
    state({ ...budget, monthlyTokenRange: { min: 100 } }),
    options
  );
  assert.deepEqual(
    knownCost[0].rows.map((x) => x.modelSlug),
    ['small']
  );
  assert.ok(
    F.matchingOffers(c, state({ billingMode: 'all' }), options).some(
      (x) => x.plan.billingMode === 'subscription'
    )
  );
});
const options = { usdToCnyRate: 7 };
test('预算、模型与额度不能跨套餐拼接，三个视图使用同一批关系', () => {
  const c = fixture(),
    s = state({
      modelSlugs: ['strong'],
      budgetCny: { max: 20 },
      monthlyTokenRange: { min: 100 },
    });
  assert.deepEqual(F.matchingOffers(c, s, options), []);
  assert.deepEqual(F.filterPlatforms(c.platforms, s, { context: c, ...options }), []);
  assert.deepEqual(F.filterPlans(E.buildPlanCatalog(c), s, { context: c, ...options }), []);
  assert.deepEqual(
    F.filterPoints(E.buildComparisonPoints(c, 7), s, {
      context: c,
      ...options,
    }),
    []
  );
});
test('月Token保留按量、排除未知订阅；组合预算按实际目标估算，零价不视为未知', () => {
  const c = fixture(),
    s = state({ monthlyTokenRange: { min: 100 } });
  assert.deepEqual(
    F.matchingOffers(c, s, options).map((x) => x.plan.slug),
    ['cheap', 'strong', 'api']
  );
  const api = F.matchingOffers(c, { ...s, budgetCny: { max: 100 } }, options).find(
    (x) => x.plan.slug === 'api'
  );
  assert.deepEqual(
    api.rows.map((x) => x.slug),
    ['api-small']
  );
  assert.equal(F.apiCost(c.planModels[3], s), 200);
  assert.equal(F.apiCost({ usage: { unitPriceCnyPerM: 'unknown' } }, s), null);
  assert.equal(
    F.matchingOffers(c, state({ billingMode: 'payg', budgetCny: { max: 1 } }), options).length,
    1
  );
});
test('Harness API 不影响资格，计费类型、网络支付与模型名单分别生效', () => {
  const c = fixture();
  assert.deepEqual(
    F.matchingOffers(c, state({ harnessApiOnly: true }), options),
    F.matchingOffers(c, state({}), options)
  );
  assert.ok(
    F.matchingOffers(c, state({ tool: 'other' }), options).some((x) => x.plan.slug === 'closed')
  );
  assert.deepEqual(
    F.matchingOffers(c, state({ billingMode: 'payg' }), options).map((x) => x.plan.slug),
    ['api']
  );
  assert.ok(
    F.matchingOffers(c, state({ mainlandRequired: true }), options).every(
      (x) => x.platform.slug === 'p'
    )
  );
  assert.ok(
    F.matchingOffers(c, state({ mainlandRequired: true }), options).every(
      (x) => x.platform.slug === 'p'
    )
  );
  assert.ok(
    F.matchingOffers(c, state({ modelSlugs: ['strong'] }), options).every((x) =>
      x.rows.every((r) => r.modelSlug === 'strong')
    )
  );
  assert.equal(
    F.matchingOffers(
      c,
      state({
        modelSlugs: ['small', 'strong'],
        modelMatch: 'all',
        monthlyTokenRange: { min: 100 },
      }),
      options
    ).some((x) => x.plan.slug === 'strong'),
    false
  );
});
test('推荐排序使用符合条件的模型最高分、去重数量、平台评分及真实月支出', () => {
  const c = fixture();
  assert.equal(G.recommend(c, state({ sort: 'cost' }), options).candidates[0].plan.slug, 'cheap');
  assert.equal(
    G.recommend(c, state({ sort: 'quality', modelSlugs: ['small'] }), options).candidates.find(
      (x) => x.plan.slug === 'strong'
    ).score,
    30
  );
  const r = G.recommend(c, state({ sort: 'quality' }), options);
  assert.equal(r.candidates[0].plan.slug, 'strong');
  assert.equal(r.candidates[0].models.length, 2);
  c.plans[1].planStatus = 'delisted';
  assert.ok(
    !G.recommend(c, state({ includeDiscontinued: true }), options).candidates.some(
      (x) => x.plan.slug === 'strong'
    )
  );
});
test('无结果备选写明需要放宽的限制，且不修改输入', () => {
  const c = fixture(),
    s = state({
      budgetCny: { max: 1 },
      monthlyTokenRange: { min: 100 },
      modelSlugs: ['strong'],
    });
  const before = JSON.stringify(s),
    r = G.recommend(c, s, options);
  assert.equal(r.candidates.length, 0);
  assert.ok(r.alternatives.some((x) => x.sacrifices.includes('月价格')));
  assert.equal(JSON.stringify(s), before);
});
test('免费与日常使用仍进入选购流程，估算只在用户选择时应用', () => {
  const Flow = require('./purchase-guide-flow');
  const c = fixture();
  for (const model of c.models) model.modalities = { output: ['text'] };
  const free = Flow.compile(c, { task: 'everyday', budgetMode: 'free', usageMode: 'unsure' });
  assert.deepEqual(free.errors, []);
  assert.equal(free.state.budgetCny.max, 0);
  assert.equal(free.state.monthlyTokenRange, null);
  assert.equal(
    Flow.compile(c, { entry: 'program' }).state.billingMode,
    'all',
    '使用方式自身限制按量，不在预算控件重复留下类型条件'
  );
  const program = Flow.compile(c, { entry: 'program' }, { billingMode: 'subscription' }).state;
  assert.equal(program.billingMode, 'all', '重新应用引导清除旧的手动计费限制');
  assert.deepEqual(F.matchingOffers(c, program).map((offer) => offer.plan.slug), ['api']);
  assert.ok(F.matchingOffers(c, { ...program, usageEntry: 'any' })
    .some((offer) => offer.plan.billingMode === 'subscription'));
});

test('真实目录的推荐引用完整，AA无分数不冒充零，分组模型存在', () => {
  const c = E.buildContext(
    require('../platforms.json'),
    require('../plans.json'),
    require('../models.json')
  );
  c.modelGroups = require('../featured-catalog.json').groups;
  for (const group of c.modelGroups.filter((x) =>
    ['sota-models', 'high-volume-models'].includes(x.id)
  ))
    for (const slug of group.modelSlugs) assert.ok(c.modelBySlug.has(slug));
  for (const sort of ['balanced', 'cost', 'quality', 'quality']) {
    const r = G.recommend(c, state({ sort }), require('../config.json'));
    assert.ok(r.candidates.length);
    for (const x of r.candidates) {
      assert.ok(x.rows.every((row) => row.planSlug === x.plan.slug));
      assert.ok(x.reasons.length);
    }
  }
});

test('严格模型无结果可单独放宽，说明缺额度或跨套餐冲突且不修改条件', () => {
  const context = fixture();
  const config = { usdToCnyRate: 6.8 };
  const s = state({
    modelSlugs: ['small', 'strong'],
    modelMatch: 'all',
    monthlyTokenRange: { min: 100 },
    budgetCny: { max: 50 },
  });
  const before = JSON.stringify(s);
  const result = G.recommend(context, s, config, { allMatching: true });
  assert.equal(result.candidates.length, 0);
  assert.match(result.modelConflict, /Strong.*没有匹配方案/);
  assert.equal(JSON.stringify(s), before);
  const split = G.recommend(
    { ...context, plans: context.plans.filter((p) => p.billingMode !== 'payg') },
    state({ modelSlugs: ['small', 'strong'], modelMatch: 'all', monthlyTokenRange: { min: 100 } }),
    config,
    { allMatching: true }
  );
  assert.equal(split.candidates.length, 0);
  assert.match(split.modelConflict, /没有同一个套餐/);
});

test('API 同产品合成一个候选，保留峰谷档位、去重模型和独立估算范围', () => {
  const c = fixture();
  const valley = c.planModels.find((row) => row.slug === 'api-strong');
  valley.timeTier = '谷';
  c.planModels.push({
    ...valley,
    slug: 'api-strong-peak',
    timeTier: '峰',
    usage: { unitPriceCnyPerM: 4 },
  });
  c.relationsByPlanSlug.set(
    'api',
    c.planModels.filter((row) => row.planSlug === 'api')
  );
  const s = state({ billingMode: 'payg', monthlyTokenRange: { min: 100 }, sort: 'cost' });
  const r = G.recommend(c, s, options, { allMatching: true });
  assert.equal(r.candidates.length, 1);
  const api = r.candidates[0];
  assert.equal(api.id, 'api');
  assert.equal(api.rows.length, 3);
  assert.equal(api.models.length, 2);
  assert.ok(api.reasons.every((reason) => !reason.includes('所选型号')));
  const selectedModels = { ...s, modelSlugs: ['small', 'strong'] };
  const selected = G.recommend(c, selectedModels, options, { allMatching: true }).candidates[0];
  assert.ok(selected.reasons.includes('支持 2 个所选型号'));
  const selectedWithinBudget = G.recommend(
    c,
    { ...selectedModels, budgetCny: { max: 100 } },
    options,
    { allMatching: true }
  ).candidates[0];
  assert.deepEqual(
    selectedWithinBudget.models.map((model) => model.slug),
    ['small']
  );
  assert.ok(selectedWithinBudget.reasons.includes('支持 1 个所选型号'));
  assert.equal(api.cost, 0);
  assert.deepEqual(api.costRange, { min: 0, max: 400, hasUnknown: false });
  assert.deepEqual(
    api.apiEstimates.map((x) => x.cost),
    [200, 0, 400]
  );
  assert.equal(api.score, 80);
  assert.equal(api.rows.find((x) => x.timeTier === '谷').usage.unitPriceCnyPerM, 2);
  assert.equal(api.rows.find((x) => x.timeTier === '峰').usage.unitPriceCnyPerM, 4);
  const budget = G.recommend(c, { ...s, budgetCny: { max: 250 } }, options, { allMatching: true })
    .candidates[0];
  assert.deepEqual(
    budget.rows.map((x) => x.slug),
    ['api-strong', 'api-small']
  );
  assert.deepEqual(budget.costRange, { min: 0, max: 200, hasUnknown: false });
  const strict = G.recommend(
    c,
    { ...s, budgetCny: { max: 100 }, modelSlugs: ['small', 'strong'], modelMatch: 'all' },
    options,
    { allMatching: true }
  );
  assert.equal(strict.candidates.length, 0);
});

test('推荐限制只说明综合境内条件，保留未知且不推断具体网络或支付要求', () => {
  for (const [value, caution] of [
    [false, '网络或支付需要境外条件'],
    [null, '境内使用支持情况待确认'],
  ]) {
    const c = fixture();
    c.platformBySlug.get('p').supportsDomestic = value;
    const items = G.recommend(c, state({}), options, { allMatching: true }).candidates.filter(
      (item) => item.platform.slug === 'p'
    );
    assert.ok(items.length);
    assert.ok(items.every((item) => item.cautions.includes(caution)));
  }
});

test('API 合并不把未知费用变成零，也不跨产品拼接严格模型要求', () => {
  const c = fixture(),
    s = state({ billingMode: 'payg', monthlyTokenRange: { min: 100 } });
  c.planModels.find((x) => x.slug === 'api-strong').usage.unitPriceCnyPerM = null;
  let api = G.recommend(c, s, options, { allMatching: true }).candidates[0];
  assert.deepEqual(api.costRange, { min: 0, max: 0, hasUnknown: true });
  assert.deepEqual(
    api.apiEstimates.map((x) => x.cost),
    [null, 0]
  );
  c.planModels.find((x) => x.slug === 'api-small').usage.unitPriceCnyPerM = null;
  api = G.recommend(c, s, options, { allMatching: true }).candidates[0];
  assert.equal(api.cost, null);
  assert.equal(api.costRange, null);
  c.plans.push({ ...c.plans.find((p) => p.slug === 'api'), slug: 'api-second' });
  c.planModels.find((x) => x.slug === 'api-small').planSlug = 'api-second';
  for (const slug of ['api', 'api-second'])
    c.relationsByPlanSlug.set(
      slug,
      c.planModels.filter((row) => row.planSlug === slug)
    );
  const separate = G.recommend(
    c,
    { ...s, modelSlugs: ['small', 'strong'], modelMatch: 'all' },
    options,
    { allMatching: true }
  );
  assert.equal(separate.candidates.length, 0);
});
