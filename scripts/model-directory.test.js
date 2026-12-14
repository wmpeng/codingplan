const test = require('node:test');
const assert = require('node:assert/strict');
const Directory = require('./model-directory');
const Catalog = require('./featured-catalog');
const models = [
  {
    slug: 'ordinary',
    name: 'A',
    scores: { artificialAnalysis: { score: 100 }, deepSWE: { score: 50 } },
  },
  {
    slug: 'featured-b',
    name: 'C',
    scores: { artificialAnalysis: { score: 5 }, deepSWE: { score: 20 } },
  },
  {
    slug: 'pinned',
    name: 'Z',
    scores: { artificialAnalysis: { score: 1 } },
    multimodal: false,
    modalities: { input: ['text'] },
  },
  {
    slug: 'featured-a',
    name: 'B',
    scores: { artificialAnalysis: { score: 10 }, deepSWE: { score: 30 } },
    multimodal: true,
    modalities: { input: ['image'] },
  },
  { slug: 'unknown', name: 'D', scores: {} },
];
const groups = [
  { id: 'featured', enabled: true, modelSlugs: ['featured-a', 'featured-b'] },
  { id: 'disabled', enabled: false, modelSlugs: ['ordinary'] },
];

test('模型系列由slug首段归一，名称保留大小写并优先无版本数字形式，数量排序稳定且单型号归其他', () => {
  const entries = [
    { slug: 'beta1-first', name: 'Beta1-First' },
    { slug: 'alpha-first', name: 'Alpha First' },
    { slug: 'qwen3-first', name: 'Qwen3.5-First' },
    { slug: 'hy4-preview', name: 'Hy4-preview' },
    { slug: 'beta-second', name: 'Beta Second' },
    { slug: 'alpha-second', name: 'Alpha-Second' },
    { slug: 'qwen-second', name: 'Qwen Second' },
    { slug: 'hy-t1', name: 'HY-T1' },
    { slug: 'qwen-last', name: 'Qwen4-Last' },
    { slug: 'delta', name: 'Delta' },
    { slug: 'epsilon', name: 'Epsilon' },
    { slug: 'zeta', name: 'Zeta' },
  ];
  const before = JSON.stringify(entries);
  const catalog = Directory.seriesCatalog(entries);
  assert.deepEqual(catalog.options, [
    { key: 'qwen', label: 'Qwen', count: 3 },
    { key: 'beta', label: 'Beta', count: 2 },
    { key: 'alpha', label: 'Alpha', count: 2 },
    { key: 'hy', label: 'HY', count: 2 },
    { key: 'other', label: '其他', count: 3 },
  ]);
  assert.deepEqual(
    [...catalog.bySlug],
    [
      ['beta1-first', 'beta'],
      ['beta-second', 'beta'],
      ['alpha-first', 'alpha'],
      ['alpha-second', 'alpha'],
      ['qwen3-first', 'qwen'],
      ['qwen-second', 'qwen'],
      ['qwen-last', 'qwen'],
      ['hy4-preview', 'hy'],
      ['hy-t1', 'hy'],
      ['delta', 'other'],
      ['epsilon', 'other'],
      ['zeta', 'other'],
    ]
  );
  assert.equal(JSON.stringify(entries), before);
  assert.deepEqual(Directory.seriesCatalog([]), { options: [], bySlug: new Map() });
  assert.deepEqual(Directory.seriesCatalog(entries.slice(0, 1)).options, [
    { key: 'other', label: '其他', count: 1 },
  ]);
  assert.deepEqual(
    Directory.seriesCatalog([
      { slug: 'mimo-one', name: 'MiMo-One' },
      { slug: 'mimo-two', name: 'MiMo Two' },
    ]).options,
    [{ key: 'mimo', label: 'MiMo', count: 2 }]
  );
});

test('系列多选取并集，与精选及全部条件取交集，缓存索引与自动计算一致且保持置顶例外', () => {
  const model = (slug, changes = {}) => ({
    slug,
    name: '目标',
    modalities: { input: ['image'] },
    supportsDomestic: true,
    ...changes,
  });
  const entries = [
    model('alpha-match'),
    model('alpha-query', { name: '其他' }),
    model('alpha-image', { modalities: { input: ['text'] } }),
    model('alpha-domestic', { supportsDomestic: false }),
    model('alpha-sale'),
    model('beta-match'),
    model('beta-extra'),
    model('solo'),
  ];
  const preset = [
    { id: 'sota-models', modelSlugs: entries.slice(0, 6).map((entry) => entry.slug) },
  ];
  const counts = new Map(entries.map((entry) => [entry.slug, entry.slug === 'alpha-sale' ? 0 : 1]));
  const catalog = Directory.seriesCatalog(entries);
  const state = {
    series: ['alpha'],
    featuredMode: 'all',
    query: '目标',
    imageInput: true,
    mainland: true,
    onSale: true,
  };
  const select = (changes = {}, pins = [], index = catalog.bySlug) =>
    Directory.select(entries, preset, { ...state, ...changes }, pins, counts, index);
  const ids = (selection) => selection.visible.map((entry) => entry.slug);
  assert.deepEqual(ids(select()), ['alpha-match']);
  assert.deepEqual(
    [...select().seriesCounts],
    [
      ['alpha', 1],
      ['beta', 1],
    ]
  );
  assert.equal(select({ query: '' }).seriesCounts.get('alpha'), 2);
  for (const [changes, expected] of [
    [{ series: ['alpha', 'beta', 'alpha'] }, ['alpha-match', 'beta-match']],
    [{ series: ['beta'] }, ['beta-match']],
    [{ series: [] }, ['alpha-match', 'beta-match']],
    [{ series: ['other'], featuredMode: '' }, ['solo']],
    [{ series: ['missing'] }, []],
    [{ query: '' }, ['alpha-match', 'alpha-query']],
    [{ imageInput: false }, ['alpha-match', 'alpha-image']],
    [{ mainland: false }, ['alpha-match', 'alpha-domestic']],
    [{ onSale: false }, ['alpha-match', 'alpha-sale']],
  ]) {
    assert.deepEqual(ids(select(changes)), expected);
    assert.deepEqual(
      ids(Directory.select(entries, preset, { ...state, ...changes }, [], counts)),
      expected
    );
  }
  const pinned = select({}, ['beta-match', 'alpha-sale', 'solo']);
  assert.deepEqual(ids(pinned), ['beta-match', 'solo', 'alpha-match']);
  assert.equal(Directory.countLabel(pinned), '精选 1 个 · 置顶 2 个');
  assert.equal(pinned.pinned.has('alpha-sale'), false);
  assert.deepEqual(ids(select({ onSale: false }, ['beta-match', 'alpha-sale', 'solo'])), [
    'alpha-sale',
    'beta-match',
    'solo',
    'alpha-match',
  ]);
});
test('默认精选按配置顺序，主动排序仅保留置顶优先，未知分数排后', () => {
  const ids = (sort) =>
    Directory.select(models, groups, { sort }, ['pinned']).visible.map((model) => model.slug);
  assert.deepEqual(ids('default'), ['pinned', 'featured-a', 'featured-b', 'ordinary', 'unknown']);
  for (const sort of ['name', 'artificialAnalysis', 'deepSWE'])
    assert.deepEqual(ids(sort), ['pinned', 'ordinary', 'featured-a', 'featured-b', 'unknown']);
  assert.deepEqual(
    models.map((model) => model.slug),
    ['ordinary', 'featured-b', 'pinned', 'featured-a', 'unknown']
  );
});
test('置顶绕过搜索和图片输入条件，不计入匹配数，重复和失效置顶去除', () => {
  const empty = Directory.select(models, groups, { query: 'missing', imageInput: true }, [
    'pinned',
    'pinned',
    'missing',
  ]);
  assert.deepEqual(
    empty.visible.map((model) => model.slug),
    ['pinned']
  );
  assert.equal(empty.matchedCount, 0);
  assert.equal(Directory.countLabel(empty), '符合条件 0 个 · 置顶 1 个');
  assert.deepEqual(
    Directory.select(models, groups, { imageInput: true }, ['pinned']).visible.map(
      (model) => model.slug
    ),
    ['pinned', 'featured-a']
  );
});

test('精选分组与搜索、图片、大陆、在售取交集，置顶去重且仅统计额外项', () => {
  const entries = [
    { slug: 'match', name: '目标', modalities: { input: ['image'] }, supportsDomestic: true },
    { slug: 'query', name: '其他', modalities: { input: ['image'] }, supportsDomestic: true },
    { slug: 'image', name: '目标', modalities: { input: ['text'] }, supportsDomestic: true },
    { slug: 'domestic', name: '目标', modalities: { input: ['image'] }, supportsDomestic: false },
    { slug: 'sale', name: '目标', modalities: { input: ['image'] }, supportsDomestic: true },
    { slug: 'other-group', name: '目标', modalities: { input: ['image'] }, supportsDomestic: true },
    { slug: 'ordinary', name: '目标', modalities: { input: ['image'] }, supportsDomestic: true },
  ];
  const grouped = [
    { id: 'sota-models', modelSlugs: ['match', 'query', 'image', 'domestic', 'sale'] },
    { id: 'high-volume-models', modelSlugs: ['other-group'] },
    { id: 'disabled', enabled: false, modelSlugs: ['ordinary'] },
  ];
  const counts = new Map(entries.map((model) => [model.slug, model.slug === 'sale' ? 0 : 1]));
  const state = {
    featuredMode: 'sota-models',
    query: '目标',
    imageInput: true,
    mainland: true,
    onSale: true,
  };
  const select = (change = {}, pins = []) =>
    Directory.select(entries, grouped, { ...state, ...change }, pins, counts);
  const ids = (selection) => selection.visible.map((model) => model.slug);
  assert.deepEqual(ids(select()), ['match']);
  for (const [change, expected] of [
    [{ query: '' }, ['match', 'query']],
    [{ imageInput: false }, ['match', 'image']],
    [{ mainland: false }, ['match', 'domestic']],
    [{ onSale: false }, ['match', 'sale']],
    [{ featuredMode: 'all' }, ['match', 'other-group']],
    [{ featuredMode: 'high-volume-models' }, ['other-group']],
    [{ featuredMode: '' }, ['match', 'other-group', 'ordinary']],
  ])
    assert.deepEqual(ids(select(change)), expected);
  const pinned = select({}, ['ordinary', 'match', 'image', 'sale', 'ordinary', 'missing']);
  assert.deepEqual(ids(pinned), ['match', 'image', 'ordinary']);
  assert.equal(Directory.countLabel(pinned), '精选 1 个 · 置顶 2 个');
  assert.equal(pinned.pinned.has('sale'), false);
  assert.equal(
    Directory.countLabel(select({ query: 'missing' }, ['ordinary'])),
    '精选 0 个 · 置顶 1 个'
  );
  assert.deepEqual(ids(select({ query: 'missing', onSale: false }, ['ordinary', 'sale'])), [
    'sale',
    'ordinary',
  ]);
  assert.equal(Directory.select(models, grouped, { featuredMode: 'disabled' }).featuredMode, false);
  assert.equal(
    Directory.select(models, grouped, { featuredMode: '' }).visible.length,
    models.length
  );
});

test('普通浏览和全部精选默认先头部级再甜品级，保留组内顺序、置顶及主动排序', () => {
  const grouped = [
    { id: 'high-volume-models', modelSlugs: ['featured-a'] },
    { id: 'sota-models', modelSlugs: ['featured-b', 'unknown'] },
  ];
  const ids = (state, pins = []) =>
    Directory.select(models, grouped, state, pins).visible.map((model) => model.slug);
  assert.deepEqual(ids({ featuredMode: 'all' }), ['featured-b', 'unknown', 'featured-a']);
  assert.deepEqual(ids({ featuredMode: 'all' }, ['ordinary', 'featured-a']), [
    'ordinary',
    'featured-a',
    'featured-b',
    'unknown',
  ]);
  for (const sort of ['name', 'artificialAnalysis', 'deepSWE']) {
    assert.deepEqual(ids({ featuredMode: 'all', sort }), ['featured-a', 'featured-b', 'unknown']);
  }
  assert.deepEqual(ids({ featuredMode: 'sota-models' }), ['featured-b', 'unknown']);
  assert.deepEqual(ids({}), ['featured-b', 'unknown', 'featured-a', 'ordinary', 'pinned']);
  assert.deepEqual(ids({ query: 'featured' }), ['featured-b', 'featured-a']);
  assert.deepEqual(ids({}, ['ordinary', 'featured-a']), [
    'ordinary',
    'featured-a',
    'featured-b',
    'unknown',
    'pinned',
  ]);
});

test('图片输入筛选不纳入纯音频、图片输出、旧布尔标记或未知模态', () => {
  const models = [
    { slug: 'image', name: '图片输入', modalities: { input: ['text', 'image'] } },
    { slug: 'audio', name: '音频', multimodal: true, modalities: { input: ['text', 'audio'] } },
    {
      slug: 'output',
      name: '图片输出',
      multimodal: true,
      modalities: { input: ['text'], output: ['image'] },
    },
    { slug: 'legacy', name: '旧标记', multimodal: true },
    { slug: 'unknown', name: '未知' },
  ];
  assert.deepEqual(
    Directory.select(models, [], { imageInput: true }).visible.map((model) => model.slug),
    ['image']
  );
});

test('只看在售默认关闭，开启后隐藏无在售置顶并保留存储，关闭恢复', () => {
  const counts = new Map([
    ['ordinary', 2],
    ['featured-a', 1],
    ['featured-b', 0],
    ['pinned', 0],
  ]);
  const values = new Map(),
    storage = {
      getItem: (key) => values.get(key),
      setItem: (key, value) => values.set(key, value),
    };
  Directory.writePins(storage, ['pinned', 'ordinary']);
  const pins = Directory.readPins(storage, models);
  const select = (state) => Directory.select(models, groups, state, pins, counts);
  assert.equal(select({}).visible.length, models.length);
  const onSale = select({ onSale: true });
  assert.deepEqual(
    onSale.visible.map((model) => model.slug),
    ['ordinary', 'featured-a']
  );
  assert.equal(Directory.countLabel(onSale), '符合条件 2 个 · 置顶 1 个');
  const filtered = select({ onSale: true, query: 'missing', imageInput: true, mainland: true });
  assert.deepEqual(
    filtered.visible.map((model) => model.slug),
    ['ordinary']
  );
  assert.equal(Directory.countLabel(filtered), '符合条件 0 个 · 置顶 1 个');
  assert.deepEqual(Directory.readPins(storage, models), ['pinned', 'ordinary']);
  const restored = select({ onSale: false });
  assert.equal(restored.visible.length, models.length);
  assert.equal(restored.pinned.has('pinned'), true);
});

test('全部和单组精选均遵守在售条件，零渠道置顶仅在关闭在售后恢复', () => {
  const counts = new Map([['featured-a', 1]]);
  const pins = ['pinned'];
  const state = { onSale: true };
  for (const featuredMode of ['all', 'featured']) {
    const featured = Directory.select(models, groups, { ...state, featuredMode }, pins, counts);
    assert.deepEqual(
      featured.visible.map((model) => model.slug),
      ['featured-a']
    );
    assert.equal(Directory.countLabel(featured), '精选 1 个');
    assert.deepEqual(
      Directory.select(models, groups, { featuredMode }, pins, counts).visible.map(
        (model) => model.slug
      ),
      ['pinned', 'featured-a', 'featured-b']
    );
  }
  const restored = Directory.select(models, groups, { ...state, featuredMode: '' }, pins, counts);
  assert.deepEqual(
    restored.visible.map((model) => model.slug),
    ['featured-a']
  );
  assert.equal(Directory.countLabel(restored), '符合条件 1 个');
});

test('模型置顶独立持久化，失效值和存储失败不会破坏目录', () => {
  const values = new Map(),
    storage = {
      getItem: (key) => values.get(key),
      setItem: (key, value) => values.set(key, value),
    };
  Directory.writePins(storage, ['ordinary', 'ordinary', 'missing']);
  assert.deepEqual(Directory.readPins(storage, models), ['ordinary']);
  const broken = {
    getItem: () => {
      throw Error('blocked');
    },
    setItem: () => {
      throw Error('blocked');
    },
  };
  assert.deepEqual(Directory.readPins(broken, models), []);
  assert.doesNotThrow(() => Directory.writePins(broken, []));
});
test('模型收录平台数排除下架套餐及平台，保留受限渠道并去重；首页卡片不增加标记与置顶', () => {
  const plans = [
    { slug: 'active', platformSlug: 'p', planStatus: 'open' },
    { slug: 'restricted', platformSlug: 'r', planStatus: 'restricted' },
    { slug: 'old-plan', platformSlug: 'x', planStatus: 'delisted' },
    { slug: 'old-platform', platformSlug: 'old', planStatus: 'open' },
  ];
  const context = {
    planModels: [...plans, plans[0]].map((plan) => ({
      modelSlug: 'ordinary',
      planSlug: plan.slug,
    })),
    planBySlug: new Map(plans.map((plan) => [plan.slug, plan])),
    platformBySlug: new Map(
      ['p', 'r', 'x', 'old'].map((slug) => [
        slug,
        { platformStatus: slug === 'old' ? 'delisted' : slug === 'r' ? 'restricted' : 'open' },
      ])
    ),
  };
  const counts = new Map(
    models.map((model) => [model.slug, Catalog.modelPlatformCount(model, context)])
  );
  assert.deepEqual(
    Directory.select(models, groups, { onSale: true }, [], counts).visible.map(
      (model) => model.slug
    ),
    ['ordinary']
  );
  const html = Directory.cardHtml(models[0], context, { showPin: false });
  assert.match(html, /<b>2<\/b> 平台/);
  assert.ok(html.includes('href="/pricing/?model=ordinary#pricingDetails"'));
  assert.doesNotMatch(html, /data-model-pin|model-featured-badge/);
  const decorated = Directory.cardHtml(models[0], context, {
    featured: true,
    pinned: true,
  });
  assert.match(decorated, /is-featured is-pinned/);
  assert.ok(decorated.includes('href="/pricing/?model=ordinary#pricingDetails"'));
  assert.match(decorated, /model-featured-badge/);
  assert.match(decorated, /aria-pressed="true"/);
});

test('AA 与 Token 消耗组合筛选按原始值处理持平、零和缺失，双向排序均把缺失项排后', () => {
  const items = [
    { slug: 'none' },
    { slug: 'equal', tokenConsumptionRate: 1 },
    {
      slug: 'low',
      tokenConsumptionRate: 0.8,
      scores: { artificialAnalysis: { score: 50, scoreExact: 49.99 } },
    },
    { slug: 'high', tokenConsumptionRate: 1.2, scores: { artificialAnalysis: { score: 0 } } },
    { slug: 'zero', tokenConsumptionRate: 0, scores: { artificialAnalysis: { score: 50 } } },
  ];
  const ids = (state, pins) =>
    Directory.select(items, [], { sort: 'tokenConsumptionRate', ...state }, pins).visible.map(
      (m) => m.slug
    );
  assert.deepEqual(ids({}), ['zero', 'low', 'equal', 'high', 'none']);
  assert.deepEqual(ids({ direction: 'desc' }), ['high', 'equal', 'low', 'zero', 'none']);
  assert.deepEqual(ids({ consumption: 'known' }), ['zero', 'low', 'equal', 'high']);
  assert.deepEqual(ids({ consumption: 'below', aa: '50' }), ['zero']);
  assert.deepEqual(ids({ consumption: 'above', aa: 'rated' }), ['high']);
  assert.deepEqual(ids({ consumption: 'below' }, ['none']), ['none', 'zero', 'low']);
});

test('全部支持按平台判断，共同订阅按同一套餐去重，排除按量、下架及单模型', () => {
  const plans = [
    { slug: 'a', platformSlug: 'split' },
    { slug: 'b', platformSlug: 'split' },
    { slug: 'both', platformSlug: 'shared', planStatus: 'restricted' },
    { slug: 'old', platformSlug: 'shared', planStatus: 'delisted' },
    { slug: 'api', platformSlug: 'api', billingMode: 'payg' },
    { slug: 'removed', platformSlug: 'gone' },
  ];
  const context = {
    featuredPlatformSlugs: ['split'],
    platformBySlug: new Map(
      ['split', 'shared', 'api', 'gone'].map((slug) => [
        slug,
        { slug, platformStatus: slug === 'gone' ? 'delisted' : 'open' },
      ])
    ),
    planBySlug: new Map(plans.map((plan) => [plan.slug, plan])),
    planModels: ['a', 'b'].flatMap((modelSlug) =>
      [modelSlug, 'both', 'both', 'api', 'old', 'removed'].map((planSlug) => ({
        modelSlug,
        planSlug,
      }))
    ),
  };
  const pair = [{ slug: 'a' }, { slug: 'b' }];
  const result = Directory.compareChannels(pair, context);
  assert.equal(result.commonCount, 1);
  assert.deepEqual(
    result.rows.map((row) => [row.platform.slug, row.supported, row.common.length]),
    [
      ['shared', 2, 1],
      ['split', 2, 0],
      ['api', 2, 0],
    ]
  );
  assert.equal(result.columns[0].apiCount, 1);
  assert.equal(result.columns[0].subscriptions.length, 2);
  assert.equal(Directory.compareChannels(pair.slice(0, 1), context).commonCount, 0);
});

test('模型表头三态排序沿用名称和 Token 消耗升序、评分和平台数降序的首次方向', () => {
  for (const key of [
    'name',
    'artificialAnalysis',
    'deepSWE',
    'liveBench',
    'arena',
    'tokenConsumptionRate',
    'platformCount',
  ]) {
    const first = ['name', 'tokenConsumptionRate'].includes(key) ? 'asc' : 'desc',
      second = first === 'asc' ? 'desc' : 'asc';
    let state = Directory.cycleSort({ key: 'default', direction: 'asc' }, key);
    assert.deepEqual(state, { key, direction: first });
    state = Directory.cycleSort(state, key);
    assert.deepEqual(state, { key, direction: second });
    assert.deepEqual(Directory.cycleSort(state, key), { key: 'default', direction: 'asc' });
  }
});

test('模型双向排序仅保留置顶层级、未知评分排后，收录数沿用去重计数', () => {
  const ids = (sort, direction, counts) =>
    Directory.select(models, groups, { sort, direction }, ['pinned'], counts).visible.map(
      (m) => m.slug
    );
  assert.deepEqual(ids('artificialAnalysis', 'asc'), [
    'pinned',
    'featured-b',
    'featured-a',
    'ordinary',
    'unknown',
  ]);
  assert.deepEqual(ids('artificialAnalysis', 'desc'), [
    'pinned',
    'ordinary',
    'featured-a',
    'featured-b',
    'unknown',
  ]);
  assert.deepEqual(ids('name', 'desc'), [
    'pinned',
    'unknown',
    'featured-b',
    'featured-a',
    'ordinary',
  ]);
  const counts = new Map([
    ['pinned', 1],
    ['featured-a', 8],
    ['featured-b', 2],
    ['ordinary', 5],
    ['unknown', 0],
  ]);
  assert.deepEqual(ids('platformCount', 'asc', counts), [
    'pinned',
    'unknown',
    'featured-b',
    'ordinary',
    'featured-a',
  ]);
  assert.deepEqual(ids('platformCount', 'desc', counts), [
    'pinned',
    'featured-a',
    'ordinary',
    'featured-b',
    'unknown',
  ]);
});

test('0平台模型不输出死链，区分纯按量与订阅+按量平台计数，支持大陆可用筛选', () => {
  const zeroHtml = Directory.cardHtml(
    { slug: 'none', name: 'None', scores: {} },
    {
      planModels: [],
      planBySlug: new Map(),
      platformBySlug: new Map(),
    }
  );
  assert.match(zeroHtml, /暂无在售平台收录/);
  assert.doesNotMatch(zeroHtml, /\/(plans|pricing)\//);

  const plans = [
    { slug: 'sub1', platformSlug: 'p1', billingMode: 'subscription', planStatus: 'open' },
    { slug: 'api1', platformSlug: 'p2', billingMode: 'payg', planStatus: 'open' },
  ];
  const ctx = {
    planModels: plans.map((plan) => ({ modelSlug: 'mixed', planSlug: plan.slug })),
    planBySlug: new Map(plans.map((plan) => [plan.slug, plan])),
    platformBySlug: new Map([
      ['p1', { platformStatus: 'open' }],
      ['p2', { platformStatus: 'open' }],
    ]),
  };
  const mixedCard = Directory.cardHtml({ slug: 'mixed', name: 'Mixed', scores: {} }, ctx);
  assert.match(mixedCard, /<b>2<\/b> 平台.*<b>1<\/b> 套餐/);
  assert.match(mixedCard, /<b>1<\/b> 按量方案/);

  const apiOnlyCtx = {
    ...ctx,
    planModels: [{ modelSlug: 'api-only', planSlug: 'api1' }],
  };
  const apiOnlyCard = Directory.cardHtml(
    { slug: 'api-only', name: 'ApiOnly', scores: {} },
    apiOnlyCtx
  );
  assert.doesNotMatch(apiOnlyCard, /\/plans\//);
  assert.ok(apiOnlyCard.includes('href="/pricing/?model=api-only#pricingDetails"'));
  assert.match(apiOnlyCard, /<b>1<\/b> 平台.*<b>1<\/b> 按量方案/);
  assert.match(apiOnlyCard, /暂无评分/);
  assert.doesNotMatch(apiOnlyCard, /class="model-scores"/);

  const tableRows = Directory.tableRowsHtml(
    {
      visible: [
        { slug: 'none', name: 'None', scores: {} },
        { slug: 'mixed', name: 'Mixed', scores: {} },
      ],
      pinned: new Set(),
      featured: new Set(),
    },
    ctx
  );
  assert.match(tableRows, /暂无在售方案/);
  assert.ok(tableRows.includes('href="/pricing/?model=mixed#pricingDetails"'));
  assert.match(tableRows, /订阅套餐（1）→/);

  const domModels = [
    { slug: 'cn', name: 'CN', supportsDomestic: true, scores: {} },
    { slug: 'intl', name: 'Intl', supportsDomestic: false, scores: {} },
    { slug: 'unk', name: 'Unk', supportsDomestic: null, scores: {} },
  ];
  assert.deepEqual(
    Directory.select(domModels, [], { mainland: true }).visible.map((m) => m.slug),
    ['cn']
  );
});

test('目录主评分跟随评分排序，Token 消耗复用价格页的相对值，首页不变', () => {
  const model = { ...models[0], slug: 'gpt-example', name: 'Example' };
  const context = { planModels: [] };
  const card = (sort) => Directory.cardHtml(model, context, { sort });
  assert.match(card(), /class="model-series-icon" src="\/assets\/model-series\/openai.svg"/);
  assert.match(card('arena'), /class="model-scores"><div class="model-score" data-score="arena"/);
  assert.match(
    card('name'),
    /class="model-scores"><div class="model-score" data-score="artificialAnalysis"/
  );
  const home = Directory.modelGroups(
    { groups: [{ id: 'sota-models', title: '示例', modelSlugs: [model.slug] }] },
    { ...context, modelBySlug: new Map([[model.slug, model]]) }
  );
  assert.ok(home.includes(Directory.cardHtml(model, context, { showPin: false })));
  assert.doesNotMatch(home, /data-model-pin|model-featured-badge/);
  for (const [value, state, text] of [
    [0, 'lower', '-100%'],
    [0.75, 'lower', '-25%'],
    [1, 'neutral', '0%'],
    [1.125, 'higher', '+12.50%'],
    [null, 'neutral', '—'],
  ]) {
    model.tokenConsumptionRate = value;
    const html = card();
    assert.ok(html.includes(`data-consumption="${state}"`));
    assert.ok(html.includes(`<span>${text}</span>`), text);
  }
});

test('型号搜索兼容分隔符，名称和标识之间不拼接', () => {
  const one = [{ name: 'Test-5.4', slug: 'test-5-4' }];
  for (const query of ['Test 5.4', 'test5.4', 'test_5_4'])
    assert.equal(Directory.select(one, [], { query }).matchedCount, 1);
  assert.equal(Directory.select(one, [], { query: '4test' }).matchedCount, 0);
});
