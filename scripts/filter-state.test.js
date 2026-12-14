const test = require('node:test');
const assert = require('node:assert/strict');
const Filters = require('./filter-state.js');

test('计费类型只保留一个状态，旧 API 输入只在没有明确新值时迁移', () => {
  for (const billingMode of ['all', 'subscription', 'payg']) {
    const state = Filters.normalizeState({ billingMode, apiOnly: true });
    assert.equal(state.billingMode, billingMode);
    assert.equal(Object.hasOwn(state, 'apiOnly'), false);
    assert.equal(Filters.cloneState(state).billingMode, billingMode);
  }
  assert.equal(Filters.normalizeState({ apiOnly: true }).billingMode, 'payg');
  for (const apiOnly of [false, undefined, 'true', 1])
    assert.equal(Filters.normalizeState({ apiOnly }).billingMode, 'all');
  assert.equal(Filters.normalizeState({ billingMode: 'unknown' }).billingMode, 'all');
});

test('计费类型和价格双边范围在方案、目录、图表和推荐中使用同一关系', () => {
  const { fixtureContext } = require('./test-fixtures.cjs');
  const E = require('./entity-data');
  const Hub = require('./platform-hub');
  const Guide = require('./purchase-guide');
  const prices = [0, 10, 20, null];
  const plans = prices.map((price, index) => ({
    slug: `s${index}`, platformSlug: 'sub', billingMode: 'subscription',
    currency: 'CNY', firstMonthPrice: price, monthlyPrice: price === null ? null : price * 3,
  })).concat({ slug: 'api', platformSlug: 'api', billingMode: 'payg' });
  const relations = prices.map((price, index) => ({
    slug: `s${index}-m`, planSlug: `s${index}`, modelSlug: 'm',
    usage: { monthlyTokenInM: 100 },
  })).concat(prices.map((price, index) => ({
    slug: `a${index}-m`, planSlug: 'api', modelSlug: 'm',
    usage: { unitPriceCnyPerM: price === null ? null : price / 100 },
  })));
  const context = fixtureContext(
    { schemaVersion: 1, platforms: ['sub', 'api', 'empty'].map((slug) => ({ slug, platformStatus: 'open' })) },
    { plans }, { schemaVersion: 1, models: [{ slug: 'm' }] }, { planModels: relations }
  );
  const options = { context, usdToCnyRate: 7 };
  const rows = (state, extra = {}) => Filters.matchingOffers(context, state, { ...options, ...extra })
    .flatMap((offer) => offer.rows.map((row) => row.slug));
  const base = { budgetCny: { min: 10, max: 10 }, monthlyTokenRange: { min: 100 } };
  for (const [billingMode, expected] of [
    ['all', ['s1-m', 'a1-m']], ['subscription', ['s1-m']], ['payg', ['a1-m']],
  ]) {
    const state = Filters.normalizeState({ ...base, billingMode });
    assert.deepEqual(rows(state), expected);
    assert.deepEqual(Filters.filterPoints(relations, state, options).map((row) => row.slug), expected);
    const offers = Filters.matchingOffers(context, state, options);
    assert.deepEqual(
      Filters.filterPlans(E.buildPlanCatalog(context), state, options).map((plan) => plan.slug),
      offers.map((offer) => offer.plan.slug)
    );
    assert.deepEqual(
      new Set(Hub.select(context.platforms, state, { filterOptions: options }).visible.map((p) => p.slug)),
      new Set(offers.map((offer) => offer.platform.slug))
    );
    const recommendation = Guide.recommend(context, state, {});
    assert.deepEqual(recommendation.candidates.map((item) => item.plan.slug), offers.map((offer) => offer.plan.slug));
    assert.ok(recommendation.candidates.every((item) => item.reasons.some((reason) => reason.includes('10–10 元'))));
  }
  assert.deepEqual(rows({ ...base, budgetCny: { min: 10 } }), ['s1-m', 's2-m', 'a1-m', 'a2-m']);
  assert.deepEqual(rows({ ...base, budgetCny: { max: 10 } }), ['s0-m', 's1-m', 'a0-m', 'a1-m']);
  assert.deepEqual(rows({ ...base, budgetCny: { max: 0 } }), ['s0-m', 'a0-m']);
  assert.deepEqual(rows(base, { priceBasis: 'monthly' }), ['s1-m', 'a1-m']);
  assert.deepEqual(rows({ ...base, billingMode: 'subscription' }, { priceBasis: 'monthly' }), ['s1-m']);
  const knownContext = {
    ...context,
    relationsByPlanSlug: new Map([...context.relationsByPlanSlug].map(([slug, rows]) =>
      [slug, rows.filter((row) => row.slug !== 'a3-m')]
    )),
  };
  for (const billingMode of ['subscription', 'payg']) {
    const state = Filters.normalizeState({ ...base, billingMode, budgetCny: { min: 11, max: 19 } });
    const result = Guide.recommend(knownContext, state, {});
    assert.deepEqual(result.candidates, []);
    assert.ok(result.alternatives.length);
    assert.ok(result.alternatives.every((item) =>
      item.plan.billingMode === billingMode && item.relaxedState.billingMode === billingMode
    ), '备选只能放宽预算、用量或模型，不能偷偷切换计费类型');
  }
  assert.deepEqual(
    Hub.select(context.platforms, Filters.normalizeState({ billingMode: 'subscription' }), { filterOptions: options })
      .visible.map((platform) => platform.slug),
    ['sub'], '只选订阅也需要存在匹配套餐，不把无套餐平台纳入'
  );
});

test('各 Agent 框架统一使用最终 Harness 能力，Codex 和 Claude Code 额外纳入自身套餐', () => {
  const cases = [
    [{ slug: 'arbitrary', supportsHarnessApi: true }, {}, true],
    [{ slug: 'bytedance-ark', supportsHarnessApi: true }, { billingMode: 'subscription' }, true],
    [{ slug: 'arbitrary', supportsHarnessApi: false }, { supportsHarnessApi: true }, true],
    [{ slug: 'arbitrary', supportsHarnessApi: true }, { supportsHarnessApi: false }, false],
    [{ slug: 'arbitrary', supportsHarnessApi: true }, { supportsHarnessApi: null }, true],
    [{ slug: 'arbitrary', supportsHarnessApi: false }, {}, false],
    [{ slug: 'arbitrary', supportsHarnessApi: null }, {}, null],
    [{ slug: 'arbitrary' }, {}, null],
  ];
  for (const entry of ['codex', 'claude-code', 'third-party'])
    for (const [platform, plan, expected] of cases)
      assert.equal(
        Filters.toolCompatibility(platform, plan, entry),
        expected,
        `${entry}: ${JSON.stringify([platform, plan])}`
      );
  const codex = { slug: 'codex', supportsHarnessApi: false },
    claude = { slug: 'claude', supportsHarnessApi: false };
  assert.equal(Filters.toolCompatibility(codex, { supportsHarnessApi: false }, 'codex'), true);
  assert.equal(
    Filters.toolCompatibility(claude, { supportsHarnessApi: false }, 'claude-code'),
    true
  );
  assert.equal(Filters.toolCompatibility(codex, {}, 'claude-code'), false);
  assert.equal(Filters.toolCompatibility(claude, {}, 'codex'), false);
  for (const platform of [codex, claude])
    assert.equal(Filters.toolCompatibility(platform, {}, 'third-party'), false);
});

test('排序状态仅保留单值，未知输入恢复综合排序', () => {
  for (const sort of ['balanced', 'volume', 'cost', 'quality'])
    assert.equal(Filters.normalizeState({ sort }).sort, sort);
  assert.equal(Filters.normalizeState({ sort: 'unknown' }).sort, 'balanced');
});

test('平台只读取境内支持字段，未知、缺失和非布尔值不算支持', () => {
  for (const value of [false, null, undefined, 'true', 1])
    assert.equal(Filters.isMainlandPlatform({ supportsDomestic: value }), false);
  assert.equal(Filters.isMainlandPlatform(null), false);
  assert.equal(Filters.isMainlandPlatform({ supportsDomestic: true }), true);
  const platforms = [
    { slug: 'yes', supportsDomestic: true },
    { slug: 'no', supportsDomestic: false },
    { slug: 'unknown', supportsDomestic: null },
    { slug: 'missing' },
  ];
  for (const patch of [{ mainlandRequired: true }])
    assert.deepEqual(
      Filters.filterPlatforms(platforms, patch).map((p) => p.slug),
      ['yes']
    );
});

test('大陆可用条件直接取平台与模型的境内支持字段交集，不改勾选，严格模型匹配仍逐项满足', () => {
  const { fixtureContext } = require('./test-fixtures.cjs'),
    E = require('./entity-data.js');
  const platforms = [
    { slug: 'yes', supportsDomestic: true },
    { slug: 'network', supportsDomestic: false },
    { slug: 'payment', supportsDomestic: false },
    { slug: 'unknown', supportsDomestic: null },
    { slug: 'missing' },
  ].map((p) => ({ ...p, platformStatus: 'open' }));
  const models = [
    ['glm-5-3', true],
    ['grok-4-7', true],
    ['gpt-6-luna', false],
    ['gpt-oss-120b', false],
    ['muse-spark-open', false],
    ['unknown-preview', false],
  ].map(([slug, supportsDomestic]) => ({ slug, supportsDomestic }));
  const plans = platforms.map((p) => ({
    slug: p.slug,
    platformSlug: p.slug,
    billingMode: 'subscription',
    firstMonthPrice: 10,
    monthlyPrice: 10,
  }));
  plans.push({ slug: 'api', platformSlug: 'yes', billingMode: 'payg' });
  const relations = plans.flatMap((p) =>
    models.map((m) => ({ slug: `${p.slug}--${m.slug}`, planSlug: p.slug, modelSlug: m.slug }))
  );
  const c = fixtureContext(
    { schemaVersion: 1, platforms },
    { plans },
    { schemaVersion: 1, models },
    { planModels: relations }
  );
  const state = Filters.normalizeState({
    mainlandRequired: true,
    platformSlugs: platforms.map((p) => p.slug),
    modelSlugs: models.map((m) => m.slug),
  });
  const before = JSON.stringify(state),
    opts = { context: c };
  const offers = Filters.matchingOffers(c, state);
  assert.deepEqual(
    offers.map((o) => o.plan.slug),
    ['yes', 'api']
  );
  assert.ok(offers.every((o) => o.rows.map((r) => r.modelSlug).join(',') === 'glm-5-3,grok-4-7'));
  const points = relations.map((r) => ({
    ...r,
    platformSlug: c.planBySlug.get(r.planSlug).platformSlug,
    billingMode: c.planBySlug.get(r.planSlug).billingMode,
  }));
  const expected = offers.flatMap((o) => o.rows.map((r) => r.slug));
  assert.deepEqual(
    Filters.filterPoints(points, state, opts).map((p) => p.slug),
    expected
  );
  assert.deepEqual(Filters.matchingOffers(c, { ...state, modelSlugs: ['gpt-6-luna'] }), []);
  assert.deepEqual(Filters.matchingOffers(c, { ...state, modelMatch: 'all' }), []);
  assert.deepEqual(Filters.filterPoints(points, { ...state, modelMatch: 'all' }, opts), []);
  assert.equal(
    Filters.matchingOffers(c, { ...state, modelMatch: 'all', modelSlugs: ['glm-5-3', 'grok-4-7'] })
      .length,
    2
  );
  assert.equal(
    Filters.matchingOffers(c, { ...state, mainlandRequired: false }).length,
    plans.length
  );
  assert.equal(JSON.stringify(state), before);
  const D = require('./pricing-directory'),
    M = require('./model-comparison-core');
  const pinned = points.find((p) => p.slug === 'yes--gpt-6-luna');
  const rows = D.tableRows(
    Filters.filterPoints(points, state, opts),
    points,
    [pinned.slug],
    M.sortComparisonRows,
    { key: 'unitPriceCnyPerM', direction: 'asc' }
  );
  assert.equal(rows[0].slug, pinned.slug, '置顶明细继续突破大陆条件显示');
  c.modelBySlug.get('gpt-6-luna').supportsDomestic = true;
  c.modelBySlug.get('glm-5-3').supportsDomestic = false;
  assert.deepEqual(
    Filters.matchingOffers(c, state)[0].rows.map((row) => row.modelSlug),
    ['grok-4-7', 'gpt-6-luna']
  );
  assert.deepEqual(
    Filters.filterPoints(points, state, opts)
      .filter((point) => point.planSlug === 'yes')
      .map((point) => point.modelSlug),
    ['grok-4-7', 'gpt-6-luna']
  );
});

test('模型只读取境内支持字段，不按名称或系列推断，未知与缺失不算支持', () => {
  assert.equal(Filters.isMainlandModel({ slug: 'gpt-example', supportsDomestic: true }), true);
  for (const supportsDomestic of [false, null, undefined, 'true', 1])
    assert.equal(Filters.isMainlandModel({ slug: 'glm-example', supportsDomestic }), false);
  for (const model of [null, undefined, 'glm-example'])
    assert.equal(Filters.isMainlandModel(model), false);
});

test('其他智能体框架条件采用套餐覆盖与平台默认，未确认不匹配，所有资格入口保持一致', () => {
  const { fixtureContext } = require('./test-fixtures.cjs'),
    E = require('./entity-data.js');
  const platforms = [
    { slug: 'yes', platformStatus: 'open', supportsHarnessApi: true },
    { slug: 'no', platformStatus: 'open', supportsHarnessApi: false },
    { slug: 'unknown', platformStatus: 'open' },
  ];
  const plans = [
    { slug: 'inherited', platformSlug: 'yes' },
    { slug: 'override-no', platformSlug: 'yes', supportsHarnessApi: false },
    { slug: 'override-yes', platformSlug: 'no', supportsHarnessApi: true },
    { slug: 'no', platformSlug: 'no' },
    { slug: 'unknown', platformSlug: 'unknown' },
  ].map((plan) => ({
    ...plan,
    billingMode: 'subscription',
    firstMonthPrice: 10,
    monthlyPrice: 10,
  }));
  const c = fixtureContext(
    { schemaVersion: 1, platforms },
    { plans },
    { schemaVersion: 1, models: [{ slug: 'm' }] },
    { planModels: plans.map((plan) => ({ slug: plan.slug, planSlug: plan.slug, modelSlug: 'm' })) }
  );
  const state = { harnessApiRequired: true },
    expected = ['inherited', 'override-yes'];
  assert.deepEqual(
    Filters.matchingOffers(c, state).map((offer) => offer.plan.slug),
    expected
  );
  assert.deepEqual(
    Filters.filterPlans(E.buildPlanCatalog(c), state, { context: c }).map((plan) => plan.slug),
    expected
  );
  assert.deepEqual(
    Filters.filterPlans(plans, state, {
      context: { platformBySlug: c.platformBySlug, modelBySlug: c.modelBySlug },
    }).map((plan) => plan.slug),
    expected
  );
  const points = plans.map((plan) => ({
    ...plan,
    platformSlug: plan.platformSlug,
    supportsHarnessApi: E.resolveHarnessApi(c.platformBySlug.get(plan.platformSlug), plan),
  }));
  assert.deepEqual(
    Filters.filterPoints(points, state, { context: c }).map((point) => point.slug),
    expected
  );
  assert.equal(Filters.matchingOffers(c, {}).length, plans.length);
});

test('退役的高级筛选字段不影响共享购买筛选', () => {
  const { fixtureContext } = require('./test-fixtures.cjs');
  const models = [
    { slug: 'image-input', modalities: { input: ['text', 'image'] } },
    { slug: 'text-input', modalities: { input: ['text'] } },
  ];
  const context = fixtureContext(
    { schemaVersion: 1, platforms: [{ slug: 'p' }] },
    {
      plans: [
        { slug: 'plan', platformSlug: 'p', billingMode: 'subscription' },
        { slug: 'no-relations', platformSlug: 'p', billingMode: 'subscription' },
      ],
    },
    { schemaVersion: 1, models },
    {
      planModels: models.map((model) => ({
        slug: model.slug,
        planSlug: 'plan',
        modelSlug: model.slug,
      })),
    }
  );
  const retired = {
    requestRanges: { weekly: { min: 100 } },
    aaScoreMin: 60,
    deepSWEScoreMin: 70,
    imageInput: true,
  };
  assert.deepEqual(Filters.normalizeState(retired), Filters.normalizeState({}));
  const points = models.map((model) => ({ slug: model.slug }));
  assert.deepEqual(Filters.filterPoints(points, retired, { context }), points);
  assert.deepEqual(
    Filters.filterPlans(context.plans, { ...retired, planStatusOnly: true }, { context }),
    context.plans
  );
});

const unrestricted = (overrides = {}) =>
  Filters.normalizeState({
    platformSlugs: null,
    modelSlugs: null,
    platformStatusMax: 'delisted',
    includeDiscontinued: true,
    ...overrides,
  });

test('three plan statuses retain independent platform and delisted-plan gates', () => {
  const { fixtureContext } = require('./test-fixtures.cjs');
  const E = require('./entity-data.js');
  const statuses = ['open', 'restricted', 'delisted'];
  const platforms = statuses.map((platformStatus) => ({ slug: platformStatus, platformStatus }));
  const plans = platforms.flatMap((p) =>
    statuses.map((planStatus) => ({
      slug: `${p.slug}-${planStatus}`,
      platformSlug: p.slug,
      planStatus,
      billingMode: 'subscription',
      firstMonthPrice: 10,
      monthlyPrice: 10,
    }))
  );
  const c = fixtureContext(
    { schemaVersion: 1, platforms },
    { plans },
    { schemaVersion: 1, models: [{ slug: 'm' }] },
    {
      planModels: plans.map((p) => ({
        slug: p.slug,
        planSlug: p.slug,
        modelSlug: 'm',
        usage: { monthlyTokenInM: 100 },
      })),
    }
  );
  const opts = { context: c };
  for (const includeDiscontinued of [false, true])
    for (const platformStatusMax of ['restricted', 'delisted']) {
      const state = Filters.normalizeState({ includeDiscontinued, platformStatusMax });
      const expected = plans
        .filter(
          (p) =>
            (platformStatusMax === 'delisted' || p.platformSlug !== 'delisted') &&
            (includeDiscontinued || p.planStatus !== 'delisted')
        )
        .map((p) => p.slug);
      assert.deepEqual(
        Filters.matchingOffers(c, state).map((o) => o.plan.slug),
        expected
      );
      assert.deepEqual(
        Filters.filterPlans(E.buildPlanCatalog(c), state, opts).map((p) => p.slug),
        expected
      );
    }
  const restrictedPlatformOpenPlan = Filters.normalizeState({
    platformSlugs: ['restricted'],
    platformStatusMax: 'open',
  });
  assert.deepEqual(Filters.matchingOffers(c, restrictedPlatformOpenPlan), []);
});

test('购买状态排除受限平台，并保留完整页的累积状态筛选', () => {
  const platforms = ['open', 'restricted', 'delisted'].map((status) => ({
    slug: status,
    platformStatus: status,
  }));
  const plans = platforms.map((p) => ({
    slug: p.slug,
    platformSlug: p.slug,
    billingMode: 'subscription',
    firstMonthPrice: 10,
    monthlyPrice: 10,
  }));
  const context = {
    platforms,
    plans,
    platformBySlug: new Map(platforms.map((p) => [p.slug, p])),
    relationsByPlanSlug: new Map(plans.map((p) => [p.slug, [{ slug: p.slug, modelSlug: 'm' }]])),
    modelBySlug: new Map([['m', { slug: 'm' }]]),
  };
  const cases = [
    [[], ['open', 'restricted']],
    [['restricted'], ['open']],
  ];
  for (const [excluded, expected] of cases) {
    const state = Filters.normalizeState({ excludedPlatformStatuses: excluded });
    assert.deepEqual(
      Filters.matchingOffers(context, state).map((o) => o.platform.slug),
      expected
    );
    assert.deepEqual(
      Filters.filterPlatforms(platforms, state).map((p) => p.slug),
      expected
    );
    // Also exercise adapter paths without the offer-level context.
    assert.deepEqual(
      Filters.filterPlans(plans, state, {
        context: { platformBySlug: context.platformBySlug },
      }).map((p) => p.slug),
      expected
    );
    assert.deepEqual(
      Filters.filterPoints(plans, state, { context }).map((p) => p.slug),
      expected
    );
  }
  const full = Filters.createDefaultState({}, { mode: 'full' });
  assert.deepEqual(
    Filters.matchingOffers(context, full).map((o) => o.platform.slug),
    platforms.map((p) => p.slug)
  );
  assert.deepEqual(
    Filters.matchingOffers(context, { ...full, platformStatusMax: 'restricted' }).map(
      (o) => o.platform.slug
    ),
    ['open', 'restricted']
  );
  assert.deepEqual(
    Filters.normalizeState({
      excludedPlatformStatuses: ['restricted', 'restricted', 'unknown', 'delisted'],
    }).excludedPlatformStatuses,
    ['restricted']
  );
  for (const previous of ['limited', 'paused']) {
    const migrated = Filters.normalizeState({
      platformStatusMax: previous,
      excludedPlatformStatuses: ['limited', 'paused'],
    });
    assert.equal(migrated.platformStatusMax, 'restricted');
    assert.deepEqual(migrated.excludedPlatformStatuses, ['restricted']);
  }
});

test('月 Token 按同一模型关系匹配，不相加；未知订阅在范围启用时排除，按量 API 保留', () => {
  const plan = {
    slug: 'p',
    supportedModels: ['a', 'b'],
    monthlyTokenOptions: [
      { modelSlug: 'a', value: 100 },
      { modelSlug: 'b', value: 300 },
      { modelSlug: 'b', value: null },
    ],
  };
  const state = unrestricted({ monthlyTokenRange: { min: 200 }, modelSlugs: ['a'] });
  assert.deepEqual(Filters.filterPlans([plan], state), []);
  state.modelSlugs = ['b'];
  assert.deepEqual(Filters.filterPlans([plan], state), [plan]);
  state.modelSlugs = ['a', 'b'];
  state.modelMatch = 'all';
  assert.deepEqual(Filters.filterPlans([plan], state), []);
  assert.equal(
    Filters.formatMonthlyTokens(plan, unrestricted({ tokenUnit: 'yi' })),
    '1–3 亿（部分）'
  );
  assert.equal(
    Filters.formatMonthlyTokens(plan, unrestricted({ tokenUnit: 'M', modelSlugs: ['a'] })),
    '100 M'
  );
  assert.equal(Filters.tokenInRange('unlimited', { min: 200, max: null }), true);
  assert.equal(Filters.tokenInRange('unlimited', { min: null, max: 200 }), false);
  assert.deepEqual(Filters.cloneState(state).monthlyTokenRange, { min: 200, max: null });
});

test('套餐月 Token 摘要区分不限量与未知，保留模型选择、零值及未知提示', () => {
  const plan = {
    monthlyTokenOptions: [
      { modelSlug: 'a', value: 13 },
      { modelSlug: 'a', value: 200 },
      { modelSlug: 'b', value: 'unlimited' },
      { modelSlug: 'c', value: null },
      { modelSlug: 'zero', value: 0 },
    ],
  };
  const snapshot = JSON.stringify(plan);
  const summary = (modelSlugs, tokenUnit = 'yi') =>
    Filters.formatMonthlyTokens(plan, unrestricted({ modelSlugs, tokenUnit }));
  assert.equal(summary(['a', 'b']), '0.13 亿–不限量');
  assert.equal(summary(['a', 'b'], 'M'), '13 M–不限量');
  assert.equal(summary(['a', 'b'], 'B'), '0.013 B–不限量');
  assert.equal(summary(['a', 'b', 'c']), '0.13 亿–不限量（部分）');
  assert.equal(summary(['zero', 'b']), '0 亿–不限量');
  assert.equal(summary(['b']), '不限量');
  assert.equal(summary(['b', 'c']), '不限量（部分）');
  assert.equal(summary(['c']), '未知');
  assert.equal(summary(['missing']), '未收录');
  assert.equal(
    Filters.formatMonthlyTokens(
      {
        monthlyTokenOptions: [
          { modelSlug: 'a', value: 13 },
          { modelSlug: 'b', value: 'unlimited' },
        ],
      },
      unrestricted({ tokenUnit: 'yi' })
    ),
    '0.13 亿–不限量'
  );
  assert.equal(JSON.stringify(plan), snapshot);
});

test('公开套餐不保留标签字段，默认筛选不再限制套餐名单', () => {
  const plans = require('../plans.json').plans;
  assert.ok(plans.every((plan) => !Object.hasOwn(plan, 'tags')));
  const config = require('../config.json');
  const state = Filters.createDefaultState(config);
  assert.deepEqual(state.planSlugs, []);
  assert.equal(Object.hasOwn(state, 'planTags'), false);
});

test('整个平台与具体套餐取并集，套餐单选经过重复克隆不扩成全平台', () => {
  const plans = [
    { slug: 'a-small', platformSlug: 'a', billingMode: 'subscription', firstMonthPrice: 10, monthlyPrice: 10 },
    { slug: 'a-large', platformSlug: 'a', billingMode: 'subscription', firstMonthPrice: 20, monthlyPrice: 20 },
    { slug: 'b-small', platformSlug: 'b', billingMode: 'subscription', firstMonthPrice: 30, monthlyPrice: 30 },
  ];
  const state = Filters.cloneState(Filters.cloneState({ platformSlugs: [], planSlugs: ['a-small'] }));
  assert.deepEqual(state.platformSlugs, []);
  assert.deepEqual(Filters.filterPlans(plans, state).map((plan) => plan.slug), ['a-small']);
  const mixed = { platformSlugs: ['b'], planSlugs: ['a-small'] };
  assert.deepEqual(Filters.filterPlans(plans, mixed).map((plan) => plan.slug), ['a-small', 'b-small']);
  assert.deepEqual(Filters.filterPlans(plans, { ...mixed, budgetCny: { max: 15 } }, { priceBasis: 'monthly' }).map((p) => p.slug), ['a-small']);
  const { fixtureContext } = require('./test-fixtures.cjs');
  const context = fixtureContext(
    { schemaVersion: 1, platforms: [{ slug: 'a' }, { slug: 'b' }] }, { plans },
    { schemaVersion: 1, models: [{ slug: 'm' }] },
    { planModels: plans.map((plan) => ({ slug: plan.slug + '-m', planSlug: plan.slug, modelSlug: 'm', usage: { monthlyTokenInM: 100 } })) }
  );
  const points = context.planModels;
  assert.deepEqual(Filters.filterPoints(points, mixed, { context }).map((p) => p.slug), ['a-small-m', 'b-small-m']);
  for (const view of ['home', 'plans', 'platforms']) {
    const policy = Filters.createViewPolicy(view === 'home' ? {} : { mode: 'full', view });
    assert.deepEqual(policy.constrain(Filters.cloneState(mixed)).planSlugs, []);
  }
});

test('单侧范围在多次规范化后仍保持开放，未知值不转换成零', () => {
  for (const range of [
    { min: 50, max: null },
    { min: null, max: 100 },
  ]) {
    const state = unrestricted({ budgetCny: range });
    assert.deepEqual(Filters.cloneState(state).budgetCny, range);
  }
  assert.equal(unrestricted({ budgetCny: { min: '', max: null } }).budgetCny, null);
  for (const value of [null, undefined, '', ' ', 'unknown', false]) {
    assert.equal(Filters.toCny(value, '¥', 7), null);
    assert.equal(Filters.inRange(value, { min: null, max: 100 }), false);
    assert.equal(Filters.inRange(value, null), true);
  }
  assert.equal(Filters.toCny(0, '¥', 7), 0);
  assert.equal(Filters.inRange(0, { min: null, max: 100 }), true);
  const plans = [0, 50, 100, null, 'unknown'].map((monthlyPrice, i) => ({
    slug: String(i),
    firstMonthPrice: monthlyPrice,
    monthlyPrice,
    currency: '¥',
  }));
  assert.deepEqual(
    Filters.filterPlans(plans, unrestricted({ budgetCny: { min: 50, max: null } })).map(
      (p) => p.slug
    ),
    ['1', '2']
  );
  assert.deepEqual(
    Filters.filterPlans(plans, unrestricted({ budgetCny: { min: null, max: 50 } })).map(
      (p) => p.slug
    ),
    ['0', '1']
  );
});

test('默认精选配置可读取并校验稳定 slug', () => {
  const config = {
    homepageFilters: {
      defaults: {
        platformSlugs: ['p1'],
        modelSlugs: ['m1'],
        modelMatch: 'all',
        budgetCny: null,
      },
    },
  };
  const state = Filters.createDefaultState(config);
  assert.deepEqual(state.platformSlugs, ['p1']);
  assert.equal(state.modelMatch, 'all');
  const context = {
    platformBySlug: new Map([['p1', { slug: 'p1' }]]),
    planBySlug: new Map([['plan1', { slug: 'plan1', platformSlug: 'p1' }]]),
    modelBySlug: new Map([['m1', { slug: 'm1' }]]),
  };
  assert.deepEqual(Filters.validateDefaults(config.homepageFilters.defaults, context).errors, []);
  assert.equal(
    Filters.validateDefaults(
      { ...config.homepageFilters.defaults, modelSlugs: ['missing'] },
      context
    ).ok,
    false
  );
});

test('显式精选参数取平台与两组模型并集，完整页基础状态为全量', () => {
  const config = {
    homepageFilters: {
      defaults: { platformSlugs: ['old'], modelSlugs: ['old'], budgetCny: { max: 200 } },
    },
  };
  const featuredPreset = {
    platformSlugs: ['p1', 'p2'],
    groups: [
      { id: 'high-volume-models', modelSlugs: ['m1', 'm2'] },
      { id: 'sota-models', modelSlugs: ['m2', 'm3'] },
      { id: 'disabled', enabled: false, modelSlugs: ['disabled'] },
    ],
  };
  const state = Filters.createDefaultState(config, { mode: 'home', featuredPreset });
  assert.deepEqual(state.platformSlugs, ['p1', 'p2']);
  assert.deepEqual(state.modelSlugs, ['m2', 'm3', 'm1']);
  assert.deepEqual(state.budgetCny, { min: null, max: 200 });
  assert.equal(state.platformStatusMax, 'restricted');
  assert.equal(state.modelMatch, 'any');
  state.platformSlugs.push('extra');
  state.modelSlugs.pop();
  const restored = Filters.createDefaultState(config, { featuredPreset });
  assert.deepEqual(restored.platformSlugs, ['p1', 'p2']);
  assert.deepEqual(restored.modelSlugs, ['m2', 'm3', 'm1']);
  const full = Filters.createDefaultState(config, { mode: 'full', featuredPreset });
  assert.equal(full.platformSlugs, null);
  assert.equal(full.modelSlugs, null);
  assert.equal(full.budgetCny, null);
});

test('模型任意/全部匹配与实体跨维度交集', () => {
  const plans = [
    {
      slug: 'p-a',
      platformSlug: 'a',
      supportedModels: ['m1', 'm2'],
      firstMonthPrice: 10,
      monthlyPrice: 10,
      currency: '¥',
    },
    {
      slug: 'p-b',
      platformSlug: 'a',
      supportedModels: ['m1'],
      firstMonthPrice: 20,
      monthlyPrice: 20,
      currency: '¥',
    },
    {
      slug: 'p-c',
      platformSlug: 'b',
      supportedModels: ['m2'],
      firstMonthPrice: 30,
      monthlyPrice: 30,
      currency: '¥',
    },
  ];
  const any = unrestricted({ platformSlugs: ['a'], modelSlugs: ['m2'], modelMatch: 'any' });
  assert.deepEqual(
    Filters.filterPlans(plans, any).map((plan) => plan.slug),
    ['p-a']
  );
  const all = unrestricted({ platformSlugs: ['a'], modelSlugs: ['m1', 'm2'], modelMatch: 'all' });
  assert.deepEqual(
    Filters.filterPlans(plans, all).map((plan) => plan.slug),
    ['p-a']
  );
  assert.deepEqual(
    Filters.filterPlans(
      plans,
      unrestricted({ platformSlugs: [], modelSlugs: [], modelMatch: 'all' })
    ),
    plans
  );
  assert.deepEqual(
    Filters.filterPlans(plans, unrestricted({ platformSlugs: ['a'] })).map((plan) => plan.slug),
    ['p-a', 'p-b']
  );
});

test('removed platform label state cannot silently restrict results', () => {
  const plans = [{ slug: 'a', platformSlug: 'a', supportedModels: [] }];
  const state = unrestricted({ platformTags: ['old-label'] });
  assert.equal(Object.hasOwn(state, 'platformTags'), false);
  assert.deepEqual(Filters.filterPlans(plans, state), plans);
});

test('平台模型筛选、状态和清空/全选语义', () => {
  const platforms = [
    { slug: 'a', platformStatus: 'open' },
    { slug: 'b', platformStatus: 'restricted' },
    { slug: 'c', platformStatus: 'delisted' },
  ];
  const context = { platformBySlug: new Map(platforms.map((item) => [item.slug, item])) };
  const entityData = {
    platformModels: (_context, slug) =>
      slug === 'a' ? [{ slug: 'm1' }, { slug: 'm2' }] : [{ slug: 'm1' }],
  };
  assert.deepEqual(
    Filters.filterPlatforms(
      platforms,
      unrestricted({
        platformSlugs: null,
        modelSlugs: ['m1', 'm2'],
        modelMatch: 'all',
        platformStatusMax: 'restricted',
      }),
      { context, entityData }
    ).map((item) => item.slug),
    ['a']
  );
  assert.deepEqual(
    Filters.filterPlatforms(platforms, unrestricted({ platformSlugs: [] }), {
      context,
      entityData,
    }),
    platforms
  );
  assert.deepEqual(
    Filters.filterPlatforms(
      platforms,
      unrestricted({ platformSlugs: platforms.map((item) => item.slug) }),
      { context, entityData }
    ).map((item) => item.slug),
    ['a', 'b', 'c']
  );
});

test('人民币换算、未知值和范围筛选', () => {
  assert.equal(Filters.toCny(10, '$', 7.2), 72);
  assert.equal(Filters.toCny('unknown', '$', 7.2), null);
  const plans = [
    {
      slug: 'cny',
      platformSlug: 'p',
      supportedModels: [],
      firstMonthPrice: 70,
      monthlyPrice: 70,
      currency: '¥',
    },
    {
      slug: 'usd',
      platformSlug: 'p',
      supportedModels: [],
      firstMonthPrice: 10,
      monthlyPrice: 10,
      currency: '$',
    },
    {
      slug: 'unknown',
      platformSlug: 'p',
      supportedModels: [],
      firstMonthPrice: 'unknown',
      monthlyPrice: 'unknown',
      currency: '$',
    },
  ];
  const state = unrestricted({ budgetCny: { min: 70, max: 72 } });
  assert.deepEqual(
    Filters.filterPlans(plans, state, { usdToCnyRate: 7.2 }).map((plan) => plan.slug),
    ['cny', 'usd']
  );
  assert.deepEqual(
    Filters.filterPlans(plans, unrestricted(), { usdToCnyRate: 7.2 }).map((plan) => plan.slug),
    ['cny', 'usd', 'unknown']
  );
  assert.deepEqual(
    Filters.filterPlans(
      [{ slug: 'retired', platformSlug: 'p', planStatus: 'delisted' }],
      unrestricted({ includeDiscontinued: false })
    ),
    []
  );
});

test('清空单个实体维度不取消其他条件，全部模型模式下空选择也不限', () => {
  const plans = [
    { slug: 'a', platformSlug: 'p', firstMonthPrice: 50, monthlyPrice: 50 },
    { slug: 'b', platformSlug: 'q', firstMonthPrice: 50, monthlyPrice: 50 },
    { slug: 'c', platformSlug: 'p', firstMonthPrice: 100, monthlyPrice: 100 },
  ];
  const state = unrestricted({
    platformSlugs: ['p'],
    modelSlugs: [],
    modelMatch: 'all',
    budgetCny: { max: 60 },
  });
  assert.deepEqual(
    Filters.filterPlans(plans, state).map((p) => p.slug),
    ['a']
  );
  assert.equal(Filters.modelMatch([], [], 'all'), true);
});

test('空模型清单保留勾选状态但不限制业务，不能令未知额度通过用量要求', () => {
  const cleared = Filters.normalizeState({
    modelSlugs: [],
    modelMatch: 'all',
    monthlyTokenRange: { min: 100 },
  });
  assert.deepEqual(Filters.cloneState(cleared).modelSlugs, []);
  const plans = [
    { slug: 'known', monthlyTokenOptions: [{ modelSlug: 'm', value: 100 }] },
    { slug: 'unknown', monthlyTokenOptions: [{ modelSlug: 'm', value: null }] },
  ];
  assert.deepEqual(
    Filters.filterPlans(plans, cleared).map((p) => p.slug),
    ['known']
  );
});

test('价格点复用同一套餐资格：全模型不跨套餐拼接，零预算正常生效', () => {
  const { fixtureContext } = require('./test-fixtures.cjs');
  const context = fixtureContext(
    { schemaVersion: 1, platforms: [{ slug: 'p', supportsDomestic: true }] },
    {
      plans: [
        { slug: 'both', platformSlug: 'p', billingMode: 'subscription', firstMonthPrice: 0 },
        { slug: 'single', platformSlug: 'p', billingMode: 'subscription', firstMonthPrice: 20 },
        { slug: 'api', platformSlug: 'p', billingMode: 'payg' },
      ],
    },
    {
      schemaVersion: 1,
      models: [
        { slug: 'a', supportsDomestic: false },
        { slug: 'b', supportsDomestic: true },
      ],
    },
    {
      planModels: [
        { slug: 'both-a', planSlug: 'both', modelSlug: 'a', usage: { monthlyTokenInM: 100 } },
        { slug: 'both-b', planSlug: 'both', modelSlug: 'b', usage: { monthlyTokenInM: 200 } },
        { slug: 'single-a', planSlug: 'single', modelSlug: 'a', usage: { monthlyTokenInM: 300 } },
        { slug: 'api-a', planSlug: 'api', modelSlug: 'a', usage: { unitPriceCnyPerM: 2 } },
        { slug: 'api-b', planSlug: 'api', modelSlug: 'b', usage: { unitPriceCnyPerM: null } },
      ],
    }
  );
  const points = [...context.relationsByPlanSlug.values()].flat();
  const ids = (state) => Filters.filterPoints(points, state, { context }).map((row) => row.slug);
  assert.deepEqual(ids({ modelSlugs: ['a', 'b'], modelMatch: 'all' }), [
    'both-a',
    'both-b',
    'api-a',
    'api-b',
  ]);
  assert.deepEqual(
    ids({ modelSlugs: ['a', 'b'], modelMatch: 'all', monthlyTokenRange: { min: 150 } }),
    ['api-a', 'api-b']
  );
  assert.deepEqual(ids({ budgetCny: { max: 0 } }), ['both-a', 'both-b', 'api-a', 'api-b']);
  assert.deepEqual(ids({ budgetCny: { max: 0 }, monthlyTokenRange: { min: 1 } }), [
    'both-a',
    'both-b',
  ]);
  assert.deepEqual(ids({ mainlandRequired: true, modelSlugs: ['a'] }), []);
  assert.deepEqual(
    Filters.filterPlatforms(
      context.platforms,
      { mainlandRequired: true, modelSlugs: ['a'], budgetCny: { max: 0 } },
      { context }
    ).map((platform) => platform.slug),
    ['p']
  );
});
