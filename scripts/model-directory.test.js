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
test('所有排序始终置顶、精选、普通优先，默认精选按配置顺序，分数未知排后', () => {
  const ids = (sort) =>
    Directory.select(models, groups, { sort }, ['pinned']).visible.map((model) => model.slug);
  assert.deepEqual(ids('default'), ['pinned', 'featured-a', 'featured-b', 'ordinary', 'unknown']);
  for (const sort of ['name', 'artificialAnalysis', 'deepSWE'])
    assert.deepEqual(ids(sort), ['pinned', 'featured-a', 'featured-b', 'ordinary', 'unknown']);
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

test('精选模式互斥且忽略搜索与图片输入，保留置顶、去重并仅统计额外置顶', () => {
  const grouped = [
    { id: 'high-volume-models', modelSlugs: ['featured-a'] },
    { id: 'sota-models', modelSlugs: ['featured-b'] },
    groups[1],
  ];
  const all = Directory.select(
    models,
    grouped,
    { featuredMode: 'all', query: 'missing', imageInput: true },
    ['pinned', 'featured-a']
  );
  assert.deepEqual(
    all.visible.map((model) => model.slug),
    ['pinned', 'featured-a', 'featured-b']
  );
  assert.equal(Directory.countLabel(all), '精选 2 个 · 置顶 1 个');
  for (const [mode, slug] of [
    ['high-volume-models', 'featured-a'],
    ['sota-models', 'featured-b'],
  ]) {
    const selection = Directory.select(
      models,
      grouped,
      { featuredMode: mode, query: 'missing', imageInput: true },
      ['ordinary']
    );
    assert.deepEqual(
      selection.visible.map((model) => model.slug),
      ['ordinary', slug]
    );
    assert.equal(Directory.countLabel(selection), '精选 1 个 · 置顶 1 个');
  }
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

test('全部和单组精选暂停只看在售，关闭精选恢复原条件及置顶过滤', () => {
  const counts = new Map([['featured-a', 1]]);
  const pins = ['pinned'];
  const state = { onSale: true };
  for (const featuredMode of ['all', 'featured']) {
    const featured = Directory.select(models, groups, { ...state, featuredMode }, pins, counts);
    assert.deepEqual(
      featured.visible.map((model) => model.slug),
      ['pinned', 'featured-a', 'featured-b']
    );
    assert.equal(Directory.countLabel(featured), '精选 2 个 · 置顶 1 个');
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
  const html = Catalog.modelCard(models[0], context);
  assert.match(html, /2 个平台收录/);
  assert.doesNotMatch(html, /data-model-pin|model-featured-badge/);
  const decorated = Catalog.modelCard(models[0], context, {
    directory: true,
    featured: true,
    pinned: true,
  });
  assert.match(decorated, /is-featured is-pinned/);
  assert.match(decorated, /model-featured-badge/);
  assert.match(decorated, /aria-pressed="true"/);
});

test('模型表头三态排序沿用名称升序、评分和平台数降序的首次方向', () => {
  for (const key of [
    'name',
    'artificialAnalysis',
    'deepSWE',
    'liveBench',
    'arena',
    'platformCount',
  ]) {
    const first = key === 'name' ? 'asc' : 'desc',
      second = first === 'asc' ? 'desc' : 'asc';
    let state = Directory.cycleSort({ key: 'default', direction: 'asc' }, key);
    assert.deepEqual(state, { key, direction: first });
    state = Directory.cycleSort(state, key);
    assert.deepEqual(state, { key, direction: second });
    assert.deepEqual(Directory.cycleSort(state, key), { key: 'default', direction: 'asc' });
  }
});

test('模型双向排序保留置顶和精选层级、未知评分排后，收录数沿用去重计数', () => {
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
    'featured-a',
    'featured-b',
    'ordinary',
    'unknown',
  ]);
  assert.deepEqual(ids('name', 'desc'), [
    'pinned',
    'featured-b',
    'featured-a',
    'unknown',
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
    'featured-b',
    'featured-a',
    'unknown',
    'ordinary',
  ]);
  assert.deepEqual(ids('platformCount', 'desc', counts), [
    'pinned',
    'featured-a',
    'featured-b',
    'ordinary',
    'unknown',
  ]);
});

test('0平台模型不输出死链，区分纯按量与订阅+按量平台计数，支持大陆可用筛选', () => {
  const zeroHtml = Catalog.modelCard(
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
  const mixedCard = Catalog.modelCard({ slug: 'mixed', name: 'Mixed', scores: {} }, ctx);
  assert.match(mixedCard, /2 个平台收录（1 个订阅）· 查看套餐/);
  assert.match(mixedCard, /比较价格与额度（含按量）/);

  const apiOnlyCtx = {
    ...ctx,
    planModels: [{ modelSlug: 'api-only', planSlug: 'api1' }],
  };
  const apiOnlyCard = Catalog.modelCard(
    { slug: 'api-only', name: 'ApiOnly', scores: {} },
    apiOnlyCtx
  );
  assert.doesNotMatch(apiOnlyCard, /\/plans\//);
  assert.match(apiOnlyCard, /1 个按量 API 平台 · 比较价格与额度/);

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
