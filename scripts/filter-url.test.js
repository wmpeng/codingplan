const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Url = require('./filter-url');
const Filters = require('./filter-state');
const context = {
  platforms: [{ slug: 'codex' }, { slug: 'zhipu' }],
  models: [{ slug: 'gpt-6-astra' }, { slug: 'glm-5-3' }],
};
const schema = Url.sharedSchema(
  context,
  Filters.createViewPolicy({ mode: 'full', view: 'pricing' })
);

test('价格页平台与套餐混选链接往返，复数套餐参数不占用单个套餐定位参数', () => {
  const selectionContext = { ...context, plans: [{ slug: 'plus' }, { slug: 'pro' }] };
  const pricing = Url.sharedSchema(selectionContext, Filters.createViewPolicy({ mode: 'full', view: 'pricing' }));
  for (const platformSlugs of [[], ['zhipu']]) {
    const url = Url.update('https://codingplan.fyi/pricing/?plan=pro#pricingDetails', pricing, {
      snapshot: true, platformSlugs, planSlugs: ['plus'],
    });
    const restored = Filters.cloneState(Url.read(pricing, url.search));
    assert.deepEqual(restored.platformSlugs, platformSlugs);
    assert.deepEqual(restored.planSlugs, ['plus']);
    assert.equal(url.searchParams.get('plan'), 'pro');
    assert.equal(url.hash, '#pricingDetails');
  }
  assert.deepEqual(Url.read(pricing, '?plans=missing'), {});
  assert.deepEqual(Url.read(pricing, '?plans=plus,missing,plus').planSlugs, ['plus']);
  assert.equal(Url.update('https://codingplan.fyi/', pricing, { planSlugs: [] }).search, '');
  for (const view of ['plans', 'platforms']) {
    assert.deepEqual(Url.read(Url.sharedSchema(selectionContext, Filters.createViewPolicy({ mode:'full', view })), '?plans=plus'), {});
  }
});

test('计费类型与预算上下限往返，旧 API 链接迁移且明确新值优先', () => {
  for (const billingMode of ['all', 'subscription', 'payg']) {
    const budgetCny = { min: 0.5, max: 100.5 };
    const url = Url.update('https://codingplan.fyi/?api=1', schema, {
      snapshot: true, billingMode, budgetCny,
    });
    const restored = Filters.normalizeState(Url.read(schema, url.search));
    assert.equal(restored.billingMode, billingMode);
    assert.deepEqual(restored.budgetCny, budgetCny);
    assert.equal(url.searchParams.has('api'), false);
    assert.equal(url.searchParams.get('billing'), billingMode === 'all' ? null : billingMode);
  }
  assert.equal(Url.read(schema, '?billing=payg').billingMode, 'payg');
  assert.equal(Url.read(schema, '?filters=1&api=1').billingMode, 'payg');
  assert.equal(Url.read(schema, '?api=1&billing=subscription').billingMode, 'subscription');
  assert.equal(Url.read(schema, '?api=1&billing=all').billingMode, 'all');
  assert.deepEqual(Url.read(schema, '?api=garbage&billing=unknown'), {});
  const cleared = Url.update('https://codingplan.fyi/?api=1&billing=payg', schema, { billingMode: undefined });
  assert.equal(cleared.search, '');
});

test('首页排序只存一个值，旧多选与 order 仅在 URL 入口转换', () => {
  const home = Url.sharedSchema(context, Filters.createViewPolicy({}));
  for (const sort of ['balanced', 'cost', 'volume', 'quality']) {
    const url = Url.update('https://codingplan.fyi/', home, {
      snapshot: true,
      usageEntry: 'codex',
      sort,
    });
    const restored = Filters.normalizeState(Url.read(home, url.search));
    assert.equal(restored.sort, sort);
    assert.equal(restored.usageEntry, 'codex');
    assert.equal(Object.hasOwn(restored, 'priorities'), false);
  }
  assert.equal(Url.read(home, '?priorities=volume,cost,volume,bogus').sort, 'volume');
  assert.equal(Url.read(home, '?priorities=bogus,quality,cost').sort, 'quality');
  assert.equal(Url.read(home, '?priorities=none').sort, 'balanced');
  assert.equal(Url.read(home, '?order=variety').sort, 'quality');
  assert.equal(Url.read(home, '?priorities=cost&order=quality').sort, 'cost');
  assert.deepEqual(Url.read(home, '?entry=not-a-tool&priorities=bogus'), {});
});

test('价格页忽略旧大陆参数，平台页仍通过 domestic 恢复独立条件', () => {
  for (const value of ['0', '1', 'unknown']) {
    assert.deepEqual(Url.read(schema, '?mainland=' + value), {});
    const restored = Url.read(schema, '?filters=1&mainland=' + value + '&platforms=codex');
    const policy = Filters.createViewPolicy({ mode: 'full', view: 'pricing' });
    const state = policy.constrain({ ...policy.createDefaults({}), ...restored });
    assert.equal(state.mainlandRequired, false);
    assert.deepEqual(state.platformSlugs, ['codex']);
  }
  for (const options of [
    {},
    { mode: 'full', view: 'pricing' },
    { mode: 'full', view: 'plans' },
    { mode: 'full', view: 'platforms' },
  ]) {
    const other = Url.sharedSchema(context, Filters.createViewPolicy(options));
    assert.equal(Object.hasOwn(other, 'mainlandRequired'), false);
  }
  const platforms = Url.sharedSchema(
    context,
    Filters.createViewPolicy({ mode: 'full', view: 'platforms' })
  );
  assert.equal(Url.read(platforms, '?filters=1&domestic=1').domestic, true);
});

test('筛选链接区分不限、空勾选与部分勾选，名单去重且保持选择顺序', () => {
  for (const selected of [null, [], ['glm-5-3', 'gpt-6-astra']]) {
    const url = Url.update('https://codingplan.fyi/pricing/', schema, {
      snapshot: true,
      modelSlugs: selected,
    });
    assert.deepEqual(Url.read(schema, url.search).modelSlugs, selected);
  }
  assert.deepEqual(Url.read(schema, '?models=glm-5-3,missing,glm-5-3,gpt-6-astra').modelSlugs, [
    'glm-5-3',
    'gpt-6-astra',
  ]);
  assert.deepEqual(Url.read(schema, '?models=removed'), {});
});

test('共享筛选链接忽略退役条件，模型目录继续恢复图片输入', () => {
  const retired = new URLSearchParams({
    requestRanges: '{"weekly":{"min":100}}',
    aaScoreMin: '60',
    deepSWEScoreMin: '70',
    imageInput: '1',
    imageRequired: '1',
    image: '1',
    multimodal: '1',
  });
  assert.deepEqual(Url.read(schema, `?filters=1&models=none&${retired}`), {
    snapshot: true,
    modelSlugs: [],
  });
  const modelDirectory = { imageInput: Url.flag('image') };
  assert.equal(Url.read(modelDirectory, '?image=1').imageInput, true);
  assert.equal(Url.read(modelDirectory, '?multimodal=1').imageInput, true);
});

test('预算和原始 M Token 数保留真实零、单侧及小数范围，无效值不生效', () => {
  for (const value of [
    { min: 0, max: null },
    { min: null, max: 200.5 },
    { min: 0.5, max: 10 },
    { min: 1e-7, max: 1e21 },
  ]) {
    const url = Url.update('https://codingplan.fyi/', schema, { monthlyTokenRange: value });
    assert.deepEqual(Url.read(schema, url.search).monthlyTokenRange, value);
  }
  for (const tokens of ['NaN,', 'Infinity,', '-1,', '100,2', ',', '1,2,3', 'true,']) {
    assert.deepEqual(Url.read(schema, '?tokens=' + encodeURIComponent(tokens)), {});
  }
  assert.deepEqual(Url.read(schema, '?api=garbage&order=unknown&match=unexpected'), {});
});

test('只写所属参数，保留套餐关系深链、来源参数和章节锚点', () => {
  const input =
    'https://codingplan.fyi/pricing/?platform=codex&model=old&billing=payg&plan=codex-plus&relation=r1&utm_source=test#pricingMethod';
  const url = Url.update(
    input,
    schema,
    { snapshot: true, platformSlugs: ['zhipu'], modelSlugs: [], billingMode: 'all' },
    ['platform', 'model']
  );
  assert.equal(url.searchParams.get('platform'), null);
  assert.equal(url.searchParams.get('plan'), 'codex-plus');
  assert.equal(url.searchParams.get('relation'), 'r1');
  assert.equal(url.searchParams.get('utm_source'), 'test');
  assert.equal(url.hash, '#pricingMethod');
  assert.equal(url.searchParams.get('api'), null);
  const local = { query: Url.text('q'), key: Url.choice('sort', ['default', 'price'], 'default') };
  const withSearch = Url.update(url.href, local, { query: '中文 + & 模型', key: 'price' });
  assert.equal(Url.read(local, withSearch.search).query, '中文 + & 模型');
  assert.equal(withSearch.searchParams.get('models'), 'none');
  assert.equal(withSearch.searchParams.get('sort'), 'price');
});

test('URL 更新只替换当前历史，滑块待写值与其他区域更新合并，存储受限不阻断', () => {
  const events = {},
    calls = [];
  const root = {
    URL,
    URLSearchParams,
    Symbol,
    setTimeout,
    clearTimeout,
    location: new URL('https://codingplan.fyi/pricing/#chart'),
    history: {
      state: { router: 'preserve' },
      replaceState(state, unused, url) {
        calls.push({ state, url });
        root.location = new URL(url, root.location);
      },
    },
    addEventListener(name, handler) {
      events[name] = handler;
    },
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('./filter-url'), 'utf8'), root);
  const api = root.CodingPlanFilterUrl;
  api.replace({ query: api.text('q') }, { query: 'codex' }, { delay: true });
  assert.equal(calls.length, 0);
  api.replace({ sort: api.choice('sort', ['price'], 'default') }, { sort: 'default' });
  assert.equal(calls.length, 0, '未变的局部状态不能提前写入滑块的待处理值');
  api.replace({ sort: api.choice('sort', ['price'], 'default') }, { sort: 'price' });
  assert.equal(calls.length, 1);
  assert.equal(root.location.searchParams.get('q'), 'codex');
  assert.equal(root.location.searchParams.get('sort'), 'price');
  assert.deepEqual(calls[0].state, { router: 'preserve' });
  api.replace({ query: api.text('q') }, { query: 'codex' });
  assert.equal(calls.length, 1);
  api.replace({ query: api.text('q') }, { query: 'glm' }, { delay: true });
  events.pagehide();
  assert.equal(root.location.searchParams.get('q'), 'glm');
  let reloads = 0;
  root.location.reload = () => {
    reloads++;
  };
  events.popstate();
  assert.equal(reloads, 0);
  root.location.search = '';
  events.popstate();
  assert.equal(reloads, 1);
  root.history.replaceState = () => {
    throw new Error('denied');
  };
  assert.doesNotThrow(() => api.clear({ query: api.text('q') }));
});
