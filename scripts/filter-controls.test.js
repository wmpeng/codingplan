const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const UI = require('./ui-core');
const Filters = require('./filter-state');
const NumberDisplay = require('./number-display');

function loadControls(document = { querySelector: () => null }) {
  const sandbox = vm.createContext({
    CodingPlanUI: UI,
    NumberDisplay,
    EntityData: require('./entity-data'),
    document,
    PurchaseGuide: require('./purchase-guide.js'),
  });
  vm.runInContext(fs.readFileSync(require.resolve('./platform-plan-picker'), 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync(require.resolve('./filter-controls'), 'utf8'), sandbox);
  return sandbox.CodingPlanFilterControls;
}

test('实体摘要按精选集合识别，保留全部、空选和自定义计数且不修改条件', () => {
  const controls = loadControls();
  const context = {
    platforms: ['p1', 'p2', 'p3'].map((slug) => ({ slug })),
    models: ['m1', 'm2', 'm3'].map((slug) => ({ slug })),
    featuredPlatformSlugs: ['p1', 'p2', 'missing'],
    modelGroups: [
      { id: 'sota-models', modelSlugs: ['m1', 'missing'] },
      { id: 'high-volume-models', modelSlugs: ['m2', 'm1'] },
      { id: 'disabled', enabled: false, modelSlugs: ['m3'] },
    ],
  };
  const state = { platformSlugs: ['p2', 'p1'], modelSlugs: ['m2', 'm1'] };
  const before = JSON.stringify({ state, context });
  assert.equal(controls.pickerSummary('platformSlugs', state, context), '精选');
  assert.equal(controls.pickerSummary('modelSlugs', state, context), '精选');
  assert.equal(JSON.stringify({ state, context }), before);
  for (const key of ['platformSlugs', 'modelSlugs']) {
    assert.equal(controls.pickerSummary(key, { [key]: null }, context), '全部');
    assert.equal(controls.pickerSummary(key, { [key]: [] }, context), '不限');
    assert.equal(controls.pickerSummary(key, { [key]: ['custom'] }, context), '1 项');
    assert.equal(controls.pickerSummary(key, { [key]: ['other', 'custom'] }, context), '2 项');
    assert.equal(
      controls.pickerSummary(key, state, {
        ...context,
        modelGroups: [],
        featuredPlatformSlugs: [],
      }),
      '2 项'
    );
  }
  const policy = Filters.createViewPolicy({});
  const html = controls.render({
    policy,
    state: { ...policy.createDefaults({}, 'M'), ...state },
    context,
  });
  assert.match(html, /<summary><span>平台<\/span><span[^>]*data-picker-count>精选<\/span>/);
  assert.match(html, /<summary><span>模型<\/span><span[^>]*data-picker-count>精选<\/span>/);
  const customHtml = controls.render({
    policy,
    state: { ...policy.createDefaults({}, 'M'), platformSlugs: ['p3'], modelSlugs: ['m3'] },
    context,
  });
  assert.match(customHtml, /<summary><span>平台<\/span><span[^>]*data-picker-count>1 项<\/span>/);
  assert.match(customHtml, /<summary><span>模型<\/span><span[^>]*data-picker-count>m3<\/span>/);
});

test('首页、平台、套餐与价格单模型摘要显示名称，保留分组优先', () => {
  const controls = loadControls();
  const context = {
    platforms: [{ slug: 'p', name: '平台' }],
    models: [
      { slug: 'head', name: '头部模型' },
      { slug: 'sweet', name: '甜品模型' },
      { slug: 'custom', name: 'Model <A> & B' },
      { slug: 'unnamed' },
    ],
    modelGroups: [
      { id: 'sota-models', modelSlugs: ['head'] },
      { id: 'high-volume-models', modelSlugs: ['sweet'] },
    ],
  };
  const before = JSON.stringify(context);
  const summary = (modelSlugs) => controls.pickerSummary(
    'modelSlugs', { modelSlugs }, context
  );
  assert.equal(summary(['custom']), 'Model <A> & B');
  assert.equal(summary(['unnamed']), 'unnamed');
  assert.equal(summary(['missing']), '1 项');
  assert.equal(summary(['head']), '头部');
  assert.equal(summary(['sweet']), '甜品');
  assert.equal(summary(['sweet', 'head']), '精选');
  assert.equal(summary(['custom', 'unnamed']), '2 项');
  assert.equal(summary(null), '全部');
  assert.equal(summary([]), '不限');
  for (const view of ['home', 'platforms', 'plans', 'pricing']) {
    const policy = Filters.createViewPolicy(view === 'home' ? {} : { mode: 'full', view });
    const state = { ...policy.createDefaults({}, 'M'), modelSlugs: ['custom'] };
    const stateBefore = JSON.stringify(state);
    const html = controls.render({ policy, state, context });
    const expected = 'Model &lt;A&gt; &amp; B';
    assert.match(html, new RegExp(`<summary><span>模型</span><span[^>]*data-picker-count>${expected}</span>`));
    assert.equal(JSON.stringify(state), stateBefore);
  }
  assert.equal(JSON.stringify(context), before);
});

test('价格页摘要统计所选平台和套餐的覆盖范围，父子混选去重且不改其他页', () => {
  const controls = loadControls();
  const context = {
    platforms: [{ slug: 'p1' }, { slug: 'p2' }],
    plans: [
      { slug: 'a', platformSlug: 'p1' },
      { slug: 'b', platformSlug: 'p2' },
      { slug: 'c', platformSlug: 'p2', billingMode: 'payg' },
      { slug: 'old', platformSlug: 'p1', planStatus: 'delisted' },
    ],
  };
  const summary = (platformSlugs, planSlugs) =>
    controls.pickerSummary('platformSlugs', { platformSlugs, planSlugs }, context, {
      platformPlans: true,
    });
  assert.equal(summary(['p1'], ['a', 'b']), '2·2');
  assert.equal(summary([], ['b']), '1·1');
  assert.equal(summary([], []), '0·0');
  assert.equal(summary(null, ['a', 'b']), '2·3');
  assert.equal(summary([], ['b', 'c']), '1·2');
  assert.equal(summary([], ['old']), '0·0');
  assert.equal(controls.pickerSummary('platformSlugs', {
    platformSlugs: ['p1'], includeDiscontinued: true,
  }, context, { platformPlans: true }), '1·2');
  assert.equal(controls.pickerSummary('platformSlugs', { platformSlugs: null }, context), '全部');
});

test('共享筛选模板保留各页控件范围、状态对象和不可信目录名称转义', () => {
  const controls = loadControls();
  const context = {
    platforms: [{ slug: 'p', name: '平台 <测试>' }],
    models: [{ slug: 'm', name: '模型 & 测试' }],
    modelGroups: [],
  };
  for (const view of ['home', 'platforms', 'plans', 'pricing']) {
    const policy = Filters.createViewPolicy(view === 'home' ? {} : { mode: 'full', view });
    const state = policy.createDefaults({}, 'M');
    const before = JSON.stringify({ state, context });
    const html = controls.render({ policy, state, context });
    assert.equal(JSON.stringify({ state, context }), before);
    for (const id of [
      'homeModelPicker',
      'homeBudgetPicker',
      'homeTokenPicker',
      'homeStatusPicker',
    ]) {
      assert.equal((html.match(new RegExp('id="' + id + '"', 'g')) || []).length, 1);
    }
    assert.equal(html.includes('id="homePlatformPicker"'), view !== 'platforms');
    assert.equal(html.includes('data-picker-action="featured-plans"'), view === 'pricing');
    assert.equal(html.includes('data-budget-billing="api"'), view !== 'plans');
    assert.equal(html.includes('data-platform-domestic'), view === 'platforms' || view === 'pricing');
    for (const bound of ['min', 'max']) {
      assert.ok(html.includes(`data-budget-part="${bound}"`));
      assert.ok(html.includes(`data-budget-handle="${bound}"`));
    }
    assert.match(
      html,
      /data-budget-clear><svg aria-hidden="true"[^>]*>[\s\S]*?<\/svg>清除价格<\/button>/
    );
    assert.doesNotMatch(html, /data-budget-mode|data-budget-help|data-range-picker="budget"/);
    assert.match(html, /data-range-picker="token"/);
    assert.match(html, /data-budget-knot="0"/);
    assert.match(html, /data-budget-knot="unlimited"/);
    assert.equal(html.includes('data-filter-field="mainlandRequired"'), false);
    assert.equal(html.includes('data-filter-field="harnessApiRequired"'), view === 'plans');
    assert.equal(html.includes('data-home-sort'), view === 'home');
    if (view === 'home') {
      assert.match(html, /data-filter-action="reset"[^>]*>恢复默认<\/button>/);
      assert.match(html, /id="homeSort" data-custom-select/);
      assert.match(html, /value="balanced" selected>综合排序/);
      assert.doesNotMatch(html, /ui-priority-number|data-priority-options|>优先级/);
    }
    assert.doesNotMatch(html, />默认推荐<\/button>/);
    assert.equal(html.includes('包含已下架'), view !== 'home');
    assert.match(html, /模型 &amp; 测试/);
    assert.doesNotMatch(html, /平台 <测试>/);
  }
});

test('目录摘要沿用控件身份、顺序和实时状态，空名单与不限仍有不同活动标记', () => {
  const summaries = new Map([
    ['homePlatformPicker', { attribute: 'data-picker-count', textContent: '不限' }],
    ['homeModelPicker', { attribute: 'data-picker-count', textContent: '全部' }],
    ['homeBudgetPicker', { attribute: 'data-budget-label', textContent: '仅按量' }],
    ['homeTokenPicker', { attribute: 'data-token-label', textContent: '不限' }],
    ['homeStatusPicker', { attribute: 'data-status-label', textContent: '不限' }],
  ]);
  const elements = new Map(
    [...summaries].map(([id, summary]) => [
      '#' + id,
      {
        id,
        querySelector: (selector) => (selector === '[' + summary.attribute + ']' ? summary : null),
      },
    ])
  );
  const controls = loadControls();
  let state = {
    platformSlugs: [],
    modelSlugs: null,
    billingMode: 'payg',
    budgetCny: null,
    monthlyTokenRange: null,
  };
  const specs = controls.directoryControls(
    { querySelector: (selector) => elements.get(selector) },
    'pricing',
    () => state
  );
  assert.deepEqual(
    Array.from(specs, (spec) => spec.label),
    ['平台和套餐', '模型', '月价格', '月 Token 数', '状态']
  );
  assert.deepEqual(
    Array.from(specs, (spec) => spec.read(spec.element)[0]),
    [true, false, true, false, false]
  );
  assert.ok(specs.every((spec) => spec.picker && spec.paused));
  state = {
    ...state,
    platformSlugs: null,
    modelSlugs: ['m'],
    billingMode: 'all',
    monthlyTokenRange: { min: 0, max: null },
  };
  summaries.get('homeStatusPicker').textContent = '包含已下架';
  assert.deepEqual(
    Array.from(specs, (spec) => spec.read(spec.element)[0]),
    [false, true, false, true, true]
  );
  assert.equal(specs[4].read(specs[4].element)[1], '包含已下架');
});

test('目录精选入口按页面标注范围，展示分段保留独立分组', () => {
  const controls = loadControls();
  const element = {};
  const selectors = new Set([
    '.platform-access-filter',
    '.pricing-access',
    '.platform-featured-control',
    '.usage-color-control',
    '.usage-benchmark-control',
    '.usage-scale-control',
  ]);
  const host = (platformHub) => ({
    querySelector: (selector) =>
      selectors.has(selector) && (platformHub || selector !== '.platform-access-filter')
        ? element
        : null,
  });
  const pricing = controls.directoryControls(host(false), 'pricing', () => ({}));
  const platforms = controls.directoryControls(host(true), 'platforms', () => ({}));
  assert.equal(
    pricing.find((spec) => spec.label === '中国大陆可用').paused,
    false
  );
  assert.equal(
    pricing.some((spec) => spec.label === '计费方式'),
    false
  );
  assert.equal(platforms.find((spec) => spec.label === '中国大陆可用').paused, true);
  assert.equal(pricing.find((spec) => spec.label === '显示精选').paused, false);
  assert.equal(platforms.find((spec) => spec.label === '只看精选平台').paused, false);
  const plans = controls.directoryControls(host(false), 'plans', () => ({}));
  assert.equal(plans.find((spec) => spec.label === '只看精选套餐').paused, false);
  assert.equal(
    platforms.some((spec) => spec.label === '计费方式'),
    false
  );
  assert.deepEqual(
    Array.from(
      pricing.filter((spec) => spec.display),
      (spec) => spec.label
    ),
    ['颜色', '评分', '坐标轴']
  );
});
