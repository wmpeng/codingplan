const test = require('node:test');
const assert = require('node:assert/strict');
const Directory = require('./plan-directory');
const Filters = require('./filter-state');
const state = { ...Filters.DEFAULTS };
const platforms = [
  { slug: 'z', platformStatus: 'open' },
  { slug: 'a', platformStatus: 'open' },
];
const plans = [
  {
    slug: 'usd',
    platformSlug: 'z',
    platformName: 'Z平台',
    name: '标准',
    monthlyPrice: 10,
    currency: '$',
    planStatus: 'open',
    monthlyTokenOptions: [{ value: 100 }],
  },
  {
    slug: 'free',
    platformSlug: 'z',
    platformName: 'Z平台',
    name: '免费',
    monthlyPrice: 0,
    currency: '¥',
    planStatus: 'open',
    monthlyTokenOptions: [{ value: 'unlimited' }],
  },
  {
    slug: 'unknown',
    platformSlug: 'a',
    platformName: 'A平台',
    name: '未知',
    monthlyPrice: null,
    currency: '¥',
    planStatus: 'open',
  },
  {
    slug: 'retired',
    platformSlug: 'a',
    platformName: 'A平台',
    name: '旧版',
    monthlyPrice: 5,
    currency: '¥',
    planStatus: 'delisted',
  },
  {
    slug: 'cny',
    platformSlug: 'a',
    platformName: 'A平台',
    name: '标准',
    monthlyPrice: 50,
    currency: '¥',
    planStatus: 'open',
  },
].map((plan) => ({ billingMode: 'subscription', firstMonthPrice: plan.monthlyPrice, ...plan }));
// No entity relations are needed for this catalog fixture; shared eligibility is tested separately.
const options = { context: { platforms }, config: { usdToCnyRate: 7 } };
const ids = (selection) => selection.visible.map((plan) => plan.slug);

test('搜索无匹配时只建议能恢复结果的条件，额外置顶不计入数量', () => {
  const search = { ...options, query: 'A平台', pins: ['usd'] };
  const filtered = { ...state, platformSlugs: ['z'], budgetCny: { max: 60 } };
  const { alternatives } = Directory.select(plans, filtered, search);
  assert.deepEqual(alternatives, [{ patch: { platformSlugs: [] }, count: 1, label: '不限平台' }]);
  assert.deepEqual(Directory.select(plans, filtered, { ...search, query: '无此平台' }).alternatives, []);
  const featured = Directory.select(plans, state, { ...search, featuredOnly: true });
  assert.deepEqual(featured.alternatives, [{ patch: { featuredOnly: false }, count: 2, label: '取消精选限制' }]);
});

test('模型建议优先完整名称，替换模型时仍按平台、预算和状态计数', () => {
  const models = [
    { slug: 'demo-pro', name: 'Demo 2.0 Pro' },
    { slug: 'demo', name: 'Demo 2.0' },
  ];
  const catalog = plans.map((plan) => ({ ...plan, modelSlugs: ['demo', 'demo-pro'] }));
  const query = (text) =>
    Directory.modelSuggestions(
      catalog,
      {
        ...state,
        modelSlugs: ['other'],
        platformSlugs: ['z'],
        budgetCny: { max: 20 },
        planStatusOnly: true,
      },
      text,
      { context: { platforms, models }, usdToCnyRate: 7 }
    );
  assert.deepEqual(
    query('dEmO-20').map((m) => [m.slug, m.count]),
    [
      ['demo', 1],
      ['demo-pro', 1],
    ]
  );
  assert.deepEqual(query(' -- '), []);
  assert.deepEqual(query('no match'), []);
});

test('无订阅平台按名单、搜索补提示行，精选套餐不补行，不计入套餐数或误判被过滤的套餐', () => {
  const api = { slug: 'api', name: '按量平台', platformStatus: 'open' };
  const otherApi = { slug: 'other-api', name: '另一个按量平台', platformStatus: 'open' };
  const context = {
    platforms: [platforms[0], api, platforms[1], otherApi],
    featuredPlatformSlugs: ['z', 'api'],
  };
  const select = (patch = {}, extra = {}) =>
    Directory.select(plans, { ...state, ...patch }, { ...options, context, ...extra });
  const missing = (result) => result.rows.filter((row) => row.noSubscription);
  const all = select();
  assert.deepEqual(
    missing(all).map((row) => row.platformSlug),
    ['api', 'other-api']
  );
  assert.equal(Directory.countLabel(all), '4 / 5 个套餐');
  assert.deepEqual(
    all.rows.map((row) => row.platformSlug),
    ['z', 'z', 'api', 'a', 'a', 'other-api']
  );
  const onlyApi = select({ platformSlugs: ['api'] });
  assert.equal(onlyApi.visible.length, 0);
  assert.equal(onlyApi.rows.length, 1);
  assert.equal(Directory.countLabel(onlyApi), '0 / 5 个套餐');
  const mixed = select({ platformSlugs: ['api', 'z'] });
  assert.equal(mixed.visible.length, 2);
  assert.equal(mixed.rows.length, 3);
  assert.equal(
    select({ platformSlugs: ['z'], budgetCny: { max: 0 } }, { query: '标准' }).rows.length,
    0
  );
  assert.deepEqual(
    missing(select({}, { query: '按量平台' })).map((row) => row.platformSlug),
    ['api', 'other-api']
  );
  assert.equal(missing(select({}, { query: '不存在' })).length, 0);
  const featured = select({}, { featuredOnly: true });
  assert.deepEqual(missing(featured), []);
  assert.equal(Directory.countLabel(featured), '精选 0 个套餐');
  const pinned = select({ platformSlugs: ['api'] }, { pins: ['usd'] });
  assert.equal(pinned.rows[0].slug, 'usd');
  assert.equal(Directory.countLabel(pinned), '0 / 5 个套餐 · 置顶 1 个');
  assert.deepEqual(
    missing(select({}, { sort: { key: 'monthlyPrice', direction: 'desc' } })).map(
      (row) => row.platformSlug
    ),
    ['api', 'other-api']
  );
});

test('已下架订阅不视作无订阅平台，平台提示遵守包含已下架设置', () => {
  const context = {
    platforms: [
      { slug: 'retired-api', name: '已下架平台', platformStatus: 'delisted' },
      ...platforms,
    ],
  };
  const onlyRetiredPlans = plans.map((plan) => ({ ...plan, planStatus: 'delisted' }));
  const select = (includeDiscontinued) =>
    Directory.select(onlyRetiredPlans, { ...state, includeDiscontinued }, { ...options, context });
  assert.equal(select(false).rows.length, 0);
  assert.equal(select(true).rows.filter((row) => row.noSubscription).length, 1);
  assert.equal(select(true).visible.length, plans.length);
});

test('套餐精选与条件和搜索取交集，保留状态及范围外置顶', () => {
  const rows = [
    { ...plans[0], slug: 'selected', featured: true, supportedModels: [{ slug: 'm1' }] },
    { ...plans[0], slug: 'unselected', featured: false, supportedModels: [{ slug: 'm1' }] },
    { ...plans[0], slug: 'new-plan', supportedModels: [{ slug: 'm1' }] },
    { ...plans[0], slug: 'no-models', featured: true, supportedModels: [] },
    { ...plans[0], slug: 'restricted', featured: true, planStatus: 'restricted' },
    { ...plans[0], slug: 'delisted', featured: true, planStatus: 'delisted' },
  ];
  const context = {
    platforms,
    models: [{ slug: 'm1' }],
    featuredPlatformSlugs: ['z'],
    modelGroups: [{ modelSlugs: ['m1'] }],
  };
  const saved = {
    ...state,
    budgetCny: { max: 0 },
    modelSlugs: ['m1'],
    excludedPlanStatuses: ['restricted'],
    includeDiscontinued: true,
  };
  const snapshot = JSON.stringify(saved);
  const selection = Directory.select(rows, saved, {
    ...options,
    context,
    featuredOnly: true,
    query: '不会匹配',
    pins: ['unselected', 'delisted'],
  });
  assert.deepEqual([...selection.featured], ['selected', 'no-models', 'restricted']);
  assert.equal(selection.matchedCount, 0);
  assert.equal(selection.extraPinnedCount, 2);
  assert.equal(Directory.countLabel(selection), '精选 0 个套餐 · 置顶 2 个');
  assert.deepEqual(new Set(ids(selection)), new Set(['unselected', 'delisted']));
  assert.deepEqual(selection.effectiveState.modelSlugs, ['m1']);
  const scope = { ...options, context, featuredOnly: true };
  assert.equal(Directory.select(rows, state, scope).matchedCount, 3);
  assert.equal(Directory.select(rows, saved, scope).matchedCount, 0);
  const affordable = { ...saved, budgetCny: { max: 70 } };
  assert.deepEqual(ids(Directory.select(rows, affordable, scope)), ['selected']);
  assert.equal(Directory.select(rows, affordable, { ...scope, query: '不存在' }).matchedCount, 0);
  assert.equal(JSON.stringify(saved), snapshot);
  for (const patch of [{ modelGroups: [] }, { modelGroups: [{ modelSlugs: ['other'] }] }]) {
    const changed = Directory.select(rows, saved, {
      ...options,
      context: { ...context, ...patch },
      featuredOnly: true,
    });
    assert.deepEqual([...changed.featured], [...selection.featured]);
  }
  rows[0].featured = false;
  assert.equal(
    Directory.select(rows, state, { ...options, context }).featured.has('selected'),
    false
  );
});

test('默认按套餐源的平台顺序与首月价排序，未知排后；价格统一换算且零价有效', () => {
  assert.deepEqual(ids(Directory.select(plans, state, options)), ['free', 'usd', 'cny', 'unknown']);
  const sorted = (direction) =>
    ids(Directory.select(plans, state, { ...options, sort: { key: 'monthlyPrice', direction } }));
  assert.deepEqual(sorted('asc'), ['free', 'cny', 'usd', 'unknown']);
  assert.deepEqual(sorted('desc'), ['usd', 'cny', 'free', 'unknown']);
});
test('置顶不被搜索、预算与历史筛选隐藏，不重复计入匹配数量', () => {
  const result = Directory.select(
    plans,
    { ...state, budgetCny: { max: 1 } },
    { ...options, pins: ['usd', 'retired', 'missing'], query: '标准' }
  );
  assert.deepEqual(ids(result), ['usd', 'retired']);
  assert.equal(result.matchedCount, 0);
  assert.equal(Directory.countLabel(result), '0 / 5 个套餐 · 置顶 2 个');
  assert.equal(
    Directory.select(plans, state, { ...options, pins: ['usd'], query: '标准' }).visible.filter(
      (p) => p.slug === 'usd'
    ).length,
    1
  );
});
test('套餐置顶独立存储并过滤失效身份、重复身份和损坏记录', () => {
  const store = new Map(),
    storage = { getItem: (key) => store.get(key), setItem: (key, value) => store.set(key, value) };
  Directory.writePins(storage, ['usd', 'usd', 'missing']);
  assert.deepEqual(Directory.readPins(storage, plans), ['usd']);
  assert.equal(store.has('codingplanPinnedModels'), false);
  storage.setItem(Directory.pinKey, 'bad JSON');
  assert.deepEqual(Directory.readPins(storage, plans), []);
});

test('月额度排序保留无限制与未知的区别，API 参数不使订阅目录清空', () => {
  assert.deepEqual(
    ids(
      Directory.select(plans, state, {
        ...options,
        sort: { key: 'monthlyToken', direction: 'desc' },
      })
    ),
    ['free', 'usd', 'unknown', 'cny']
  );
  assert.deepEqual(
    ids(Directory.select(plans, { ...state, billingMode: 'payg' }, options)),
    ids(Directory.select(plans, state, options))
  );
});

test('请求额度排序读取嵌套窗口，零值有效，未知与缺省排后', () => {
  const rows = [
    { ...plans[0], slug: 'known', requestQuota: { weekly: 4200 } },
    { ...plans[0], slug: 'zero', requestQuota: { weekly: 0 } },
    { ...plans[0], slug: 'unlimited', requestQuota: { weekly: 'unlimited' } },
    { ...plans[0], slug: 'unknown', requestQuota: { weekly: 'unknown' } },
    { ...plans[0], slug: 'absent' },
  ];
  const sorted = (direction) =>
    ids(
      Directory.select(rows, state, { ...options, sort: { key: 'requestQuota.weekly', direction } })
    );
  assert.deepEqual(sorted('asc'), ['zero', 'known', 'unlimited', 'unknown', 'absent']);
  assert.deepEqual(sorted('desc'), ['unlimited', 'known', 'zero', 'unknown', 'absent']);
});

test('月 Token 按当前所选模型的最大档位排序，忽略未知并保留零值与无限制', () => {
  const row = (slug, values) => ({
    ...plans[0],
    slug,
    modelSlugs: ['m1', 'm2', 'm3'],
    monthlyTokenOptions: values.map(([modelSlug, value]) => ({ modelSlug, value })),
  });
  const rows = [
    row('a', [
      ['m1', 1],
      ['m1', 100],
      ['m2', 10],
      ['m3', 'unlimited'],
    ]),
    row('b', [
      ['m1', 30],
      ['m2', 50],
    ]),
    row('zero', [['m2', 0]]),
    row('unknown', [['m2', null]]),
  ];
  const sorted = (modelSlugs, direction = 'desc') =>
    ids(
      Directory.select(
        rows,
        { ...state, modelSlugs },
        { ...options, sort: { key: 'monthlyToken', direction } }
      )
    );
  assert.deepEqual(sorted(null), ['a', 'b', 'zero', 'unknown']);
  assert.deepEqual(sorted(['m1']), ['a', 'b', 'zero', 'unknown']);
  assert.deepEqual(sorted(['m1', 'm2']), ['a', 'b', 'zero', 'unknown']);
  assert.deepEqual(sorted(['m2']), ['b', 'a', 'zero', 'unknown']);
  assert.deepEqual(sorted(['m2'], 'asc'), ['zero', 'a', 'b', 'unknown']);
});

test('表头按升序、降序、默认循环，切换字段从升序开始', () => {
  let sort = { key: 'platformOrder', direction: 'asc' };
  sort = Directory.cycleSort(sort, 'monthlyPrice');
  assert.deepEqual(sort, { key: 'monthlyPrice', direction: 'asc' });
  sort = Directory.cycleSort(sort, 'monthlyPrice');
  assert.deepEqual(sort, { key: 'monthlyPrice', direction: 'desc' });
  sort = Directory.cycleSort(sort, 'monthlyPrice');
  assert.deepEqual(sort, { key: 'platformOrder', direction: 'asc' });
  sort = Directory.cycleSort({ key: 'monthlyPrice', direction: 'desc' }, 'rating');
  assert.deepEqual(sort, { key: 'rating', direction: 'asc' });
});

test('使用生成后首月价格，不适用与真实零元保持区别且不反推月价', () => {
  const rows = [
    { ...plans[0], slug: 'monthly', firstMonthPrice: 10 },
    { ...plans[4], slug: 'offer', firstMonthPrice: 20 },
    { ...plans[4], slug: 'free', firstMonthPrice: 0 },
    { ...plans[2], slug: 'unknown', firstMonthPrice: '不适用' },
    { ...plans[4], slug: 'regular', firstMonthPrice: 50 },
  ];
  assert.equal(Directory.priceValue(rows[0], 'firstMonthPrice'), 10);
  assert.equal(Directory.priceValue(rows[1], 'firstMonthPrice'), 20);
  assert.equal(Directory.priceValue(rows[2], 'firstMonthPrice'), 0);
  assert.equal(Directory.priceValue(rows[3], 'firstMonthPrice'), '不适用');
  assert.equal(
    Directory.priceValue({ monthlyPrice: '不适用', quarterlyPrice: 120 }, 'monthlyPrice'),
    '不适用'
  );
  for (const [direction, expected] of [
    ['asc', ['free', 'offer', 'regular', 'monthly', 'unknown']],
    ['desc', ['monthly', 'regular', 'offer', 'free', 'unknown']],
  ]) {
    assert.deepEqual(
      ids(
        Directory.select(rows, state, { ...options, sort: { key: 'firstMonthPrice', direction } })
      ),
      expected
    );
  }
  assert.equal(rows[3].firstMonthPrice, '不适用');
});

test('平台 / 套餐按平台名称自然排序，置顶优先，旧套餐名称排序不可恢复', () => {
  const rows = [
    { ...plans[0], slug: 'ten', platformName: '平台 10' },
    { ...plans[0], slug: 'two', platformName: '平台 2' },
    { ...plans[0], slug: 'missing', platformName: '' },
    { ...plans[0], slug: 'pin', platformName: '平台 20' },
  ];
  const sorted = (direction) =>
    ids(
      Directory.select(rows, state, {
        ...options,
        pins: ['pin'],
        sort: { key: 'platformName', direction },
      })
    );
  assert.deepEqual(sorted('asc'), ['pin', 'two', 'ten', 'missing']);
  assert.deepEqual(sorted('desc'), ['pin', 'ten', 'two', 'missing']);
  assert.equal(
    Directory.sortOptions.some(([key]) => key === 'name'),
    false
  );
  let sort = Directory.cycleSort({ key: 'platformOrder', direction: 'asc' }, 'platformName');
  assert.deepEqual(sort, { key: 'platformName', direction: 'asc' });
  sort = Directory.cycleSort(sort, 'platformName');
  assert.deepEqual(sort, { key: 'platformName', direction: 'desc' });
  assert.deepEqual(Directory.cycleSort(sort, 'platformName'), {
    key: 'platformOrder',
    direction: 'asc',
  });
});

test('套餐平台顺序独立于精选目录，过滤后仍保留分组顺序', () => {
  const rows = [plans[2], plans[4], plans[0], plans[1]];
  const context = { platforms, featuredPlatformSlugs: ['z'] };
  assert.deepEqual(ids(Directory.select(rows, state, { ...options, context })), [
    'cny',
    'unknown',
    'free',
    'usd',
  ]);
  assert.deepEqual(ids(Directory.select(rows, state, { ...options, context, query: '标准' })), [
    'cny',
    'usd',
  ]);
});

test('价值按当前模型范围的最大倍数排序，口径切换重算且未知始终排后', () => {
  const Entity = require('./entity-data');
  const row = (slug, modelSlug, unitPriceCnyPerM) => ({
    slug,
    modelSlug,
    usage: { unitPriceCnyPerM, monthlyTokenInM: 100 },
  });
  const context = Entity.buildContext(
    { schemaVersion: 1, platforms: [{ slug: 'p', name: '平台', platformStatus: 'open' }] },
    {
      schemaVersion: 3,
      plans: [
        {
          slug: 'a',
          platformSlug: 'p',
          name: 'A',
          billingMode: 'subscription',
          planStatus: 'open',
          currency: '¥',
          monthlyPrice: 100,
          firstMonthPrice: 50,
          planModels: [row('a1', 'm1', 2), row('a2', 'm2', 0.5)],
        },
        {
          slug: 'b',
          platformSlug: 'p',
          name: 'B',
          billingMode: 'subscription',
          planStatus: 'open',
          currency: '¥',
          monthlyPrice: 100,
          firstMonthPrice: 100,
          planModels: [row('b1', 'm1', 1), row('b2', 'm2', 1.25)],
        },
        {
          slug: 'unknown',
          platformSlug: 'p',
          name: '未知',
          billingMode: 'subscription',
          planStatus: 'open',
          planModels: [row('u1', 'm1', null), row('u2', 'm2', null)],
        },
      ],
    },
    {
      schemaVersion: 1,
      models: ['m1', 'm2'].map((slug) => ({
        slug,
        name: slug,
        officialPricing: {
          defaultTierId: 'standard',
          tiers: [{ id: 'standard', unitPriceCnyPerM: 10 }],
        },
      })),
    }
  );
  const catalog = Entity.buildPlanCatalog(context);
  const sorted = (modelSlugs, priceBasis = 'firstMonth', direction = 'desc') =>
    ids(
      Directory.select(
        catalog,
        { ...state, modelSlugs },
        { context, config: { usdToCnyRate: 7 }, priceBasis, sort: { key: 'value', direction } }
      )
    );
  assert.deepEqual(sorted(null), ['a', 'b', 'unknown']);
  assert.deepEqual(sorted(['m1'], 'firstMonth'), ['a', 'b', 'unknown']);
  assert.deepEqual(sorted(['m1'], 'monthly'), ['b', 'a', 'unknown']);
  assert.deepEqual(sorted(['m2'], 'monthly'), ['a', 'b', 'unknown']);
  assert.deepEqual(sorted(['m2'], 'monthly', 'asc'), ['b', 'a', 'unknown']);
});

test('单平台按当前顺序对比；置顶优先，定向比价只取真正匹配的套餐', () => {
  const filters = { ...state, platformSlugs: ['z'], budgetCny: { min: null, max: 100 } };
  const selection = Directory.select(plans, filters, options);
  const actions = Directory.actions(selection, '');
  assert.deepEqual(actions.compareIds, ['free', 'usd']);
  assert.deepEqual(actions.pricing.platformSlugs, ['z']);
  assert.deepEqual(actions.pricing.budgetCny, filters.budgetCny);
  assert.equal(actions.pricing.billingMode, 'subscription');
  const pinned = Directory.select(plans, filters, { ...options, pins: ['cny'], query: '标准' });
  const exact = Directory.actions(pinned, '标准');
  assert.deepEqual(exact.compareIds, []);
  assert.deepEqual(exact.pricing.planSlugs, ['usd']);
  assert.deepEqual(exact.pricing.platformSlugs, []);
  assert.equal(Directory.actions(Directory.select(plans, state, options), '').pricing, null);
});

test('完整系列名按任一型号统计，跨型号套餐只计一次，保留精选限制', () => {
  const models = [
    { slug: 'qwen3-max', name: 'Qwen3 Max' },
    { slug: 'qwen-plus', name: 'Qwen Plus' },
    { slug: 'single', name: 'Single' },
  ];
  const catalog = plans.slice(0, 2).map((plan, i) => ({
    ...plan, featured: i === 1, modelSlugs: i ? ['qwen-plus'] : ['qwen3-max', 'qwen-plus'],
  }));
  const suggest = (text, featuredOnly = false) => Directory.modelSuggestions(
    catalog, { ...state, modelSlugs: ['single'], modelMatch: 'all' }, text,
    { context: { platforms, models }, featuredOnly, usdToCnyRate: 7 }
  );
  const [family, ...items] = suggest(' QWEN ');
  assert.equal(family.series, 'qwen');
  assert.deepEqual(family.modelSlugs, ['qwen3-max', 'qwen-plus']);
  assert.equal(family.count, 2);
  assert.equal(items.length, 2);
  assert.equal(suggest('qwen', true)[0].count, 1);
  for (const text of ['qw', 'qwen3', '其他', 'single']) {
    assert.ok(!suggest(text).some((item) => item.series));
  }
});
