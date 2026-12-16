const test = require('node:test');
const assert = require('node:assert/strict');
const Filters = require('./filter-state');

const views = [
  {
    name: 'home',
    options: {},
    platformSlugs: null,
    modelSlugs: null,
    history: false,
    max: 'restricted',
    planOnly: false,
  },
  {
    name: 'pricing',
    options: { mode: 'full', view: 'pricing' },
    platformSlugs: null,
    modelSlugs: null,
    history: false,
    max: 'delisted',
    planOnly: true,
  },
  {
    name: 'platforms',
    options: { mode: 'full', view: 'platforms' },
    platformSlugs: null,
    modelSlugs: [],
    history: false,
    max: 'restricted',
    planOnly: false,
  },
  {
    name: 'plans',
    options: { mode: 'full', view: 'plans' },
    platformSlugs: [],
    modelSlugs: [],
    history: false,
    max: 'delisted',
    planOnly: true,
  },
];

test('四类页面的默认条件和重置快照保持各自口径，单位和配置输入不被修改', () => {
  for (const view of views) {
    const config = { homepageFilters: { defaults: { modelMatch: 'all' } } };
    const before = JSON.stringify(config),
      policy = Filters.createViewPolicy(view.options);
    const initial = policy.createDefaults(config, 'B'),
      reset = Filters.cloneControlState(initial);
    assert.deepEqual(initial.platformSlugs, view.platformSlugs, view.name);
    assert.deepEqual(initial.modelSlugs, view.modelSlugs, view.name);
    assert.equal(initial.includeDiscontinued, view.history, view.name);
    assert.equal(initial.platformStatusMax, view.max, view.name);
    assert.equal(initial.planStatusOnly, view.planOnly, view.name);
    assert.equal(initial.mainlandRequired, false, view.name);
    assert.equal(initial.modelMatch, 'any');
    assert.equal(initial.billingMode, view.name === 'plans' ? 'subscription' : 'all');
    assert.equal(initial.tokenUnit, 'B');
    reset.budgetCny = { max: 10 };
    reset.modelSlugs = ['custom'];
    assert.deepEqual(policy.createDefaults(config, 'B'), initial);
    assert.deepEqual(policy.constrain(Filters.cloneControlState(initial)), initial);
    assert.equal(JSON.stringify(config), before);
  }
});

test('公开状态规范化保持兼容，控件快照保留空勾选并隔离所有可变字段', () => {
  const raw = {
    platformSlugs: [],
    modelSlugs: [],
    excludedPlatformStatuses: ['restricted'],
    excludedPlanStatuses: ['restricted'],
    budgetCny: { max: 50 },
    monthlyTokenRange: { min: 100 },
  };
  const before = JSON.stringify(raw),
    copy = Filters.cloneControlState(raw);
  assert.equal(Filters.cloneState(raw).platformSlugs, null);
  assert.deepEqual(copy.platformSlugs, []);
  assert.deepEqual(copy.modelSlugs, []);
  copy.platformSlugs.push('platform');
  copy.modelSlugs.push('model');
  copy.excludedPlatformStatuses.length = 0;
  copy.excludedPlanStatuses.length = 0;
  copy.budgetCny.max = 0;
  copy.monthlyTokenRange.min = 0;
  assert.equal(JSON.stringify(raw), before);
  for (const platformSlugs of [null, [' a ', 'a', null]]) {
    const input = { platformSlugs };
    assert.deepEqual(Filters.cloneControlState(input), Filters.cloneState(input));
  }
});

test('每次更新重施页面限制，不能通过控制器打开不适用的历史、工具或境内条件', () => {
  for (const view of views) {
    const policy = Filters.createViewPolicy(view.options);
    const input = Filters.cloneControlState({
      platformSlugs: ['p'],
      modelSlugs: ['m'],
      budgetCny: { max: 25 },
      platformStatusMax: 'open',
      excludedPlatformStatuses: ['restricted'],
      excludedPlanStatuses: ['restricted'],
      includeDiscontinued: true,
      planStatusOnly: !view.planOnly,
      billingMode: 'payg',
      harnessApiRequired: true,
      mainlandRequired: true,
    });
    const result = policy.constrain(input);
    assert.equal(result, input, '约束只更新调用者持有的控件状态');
    assert.equal(result.planStatusOnly, view.planOnly);
    assert.deepEqual(result.excludedPlatformStatuses, view.planOnly ? [] : ['restricted']);
    assert.deepEqual(result.excludedPlanStatuses, view.planOnly ? ['restricted'] : []);
    assert.equal(result.includeDiscontinued, !['home', 'platforms'].includes(view.name));
    assert.equal(result.billingMode, view.name === 'plans' ? 'subscription' : 'payg');
    assert.equal(result.harnessApiRequired, view.name === 'plans');
    assert.equal(result.mainlandRequired, view.name === 'platforms' || view.name === 'pricing');
    assert.deepEqual(result.platformSlugs, view.name === 'platforms' ? null : ['p']);
    assert.deepEqual(result.modelSlugs, ['m']);
    assert.deepEqual(result.budgetCny, { min: null, max: 25 });
    const snapshot = Filters.cloneControlState(result);
    assert.deepEqual(policy.constrain(result), snapshot, '重复施加约束不再改变状态');
  }
});

test('价格页保留大陆条件，克隆和约束保留原有平台与模型勾选', () => {
  const policy = Filters.createViewPolicy({ mode: 'full', view: 'pricing' });
  const state = policy.createDefaults({});
  state.platformSlugs = ['opencode', 'codex'];
  state.modelSlugs = ['glm-5-3', 'gpt-6-luna'];
  state.mainlandRequired = true;
  const normalized = policy.constrain(Filters.cloneControlState(state));
  assert.equal(normalized.mainlandRequired, true);
  assert.deepEqual(normalized.platformSlugs, state.platformSlugs);
  assert.deepEqual(normalized.modelSlugs, state.modelSlugs);
  assert.equal(policy.createDefaults({}).mainlandRequired, false, '进入和恢复默认均不启用大陆条件');
});

test('目录全选模型与不限等价，严格同时支持和部分选择不被放宽', () => {
  const models = [{ slug: 'a' }, { slug: 'b' }];
  for (const selected of [null, [], ['a'], ['a', 'b']]) {
    const before = JSON.stringify(selected);
    const any = Filters.catalogModelSelection(selected, 'any', models);
    assert.deepEqual(any, selected?.length === 2 ? null : selected);
    assert.deepEqual(Filters.catalogModelSelection(selected, 'all', models), selected);
    assert.deepEqual(Filters.catalogModelSelection(selected, 'any', []), selected);
    assert.equal(JSON.stringify(selected), before);
  }
});

test('价格页静态快照与默认筛选一致，清除千元上限后与临时精选一致', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const E = require('./entity-data');
  const Snapshots = require('../../scripts/codingplan/tool-snapshots');
  const read = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', n + '.json'), 'utf8'));
  const config = read('config');
  const preset = read('featured-catalog');
  const context = E.buildContext(read('platforms'), read('plans'), read('models'));
  context.modelGroups = preset.groups;
  context.featuredPlatformSlugs = preset.platformSlugs;
  const snapshot = Snapshots.pricingSelection(context, config);
  const browserDefault = Filters.createPricingDefaultState(context, config, 'yi');
  const options = { context, usdToCnyRate: config.usdToCnyRate };
  const browserMatched = Filters.filterPoints(snapshot.points, browserDefault, options);
  const temporaryFeatured = Filters.filterFeaturedPoints(
    snapshot.points,
    Filters.createFeaturedState(context, config, 'pricing'),
    options
  );
  assert.deepEqual(browserDefault.budgetCny, { min: null, max: 1000 });
  assert.deepEqual(
    Filters.filterPoints(snapshot.points, { ...browserDefault, budgetCny: null }, options),
    temporaryFeatured
  );
  assert.deepEqual(
    snapshot.matched,
    require('./model-comparison-core').preferredServiceRows(browserMatched)
  );
});
