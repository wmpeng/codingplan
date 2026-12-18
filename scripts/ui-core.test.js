const test = require('node:test');
const assert = require('node:assert/strict');
const UI = require('./ui-core');

test('平台原名优先，模型关联不扩大价格结果，短词不会误中全拼', () => {
  const codex = { name: 'Codex', slug: 'codex', aliases: ['OpenAI', 'ChatGPT'], modelAliases: ['GPT'] };
  const quote = { platformName: 'Codex', searchPlatform: codex, modelName: 'Other' };
  assert.equal(UI.platformMatch(codex, 'code').kind, 'name');
  assert.equal(UI.platformMatch(codex, 'gpt').alias, 'GPT');
  assert.equal(UI.platformMatch(quote, 'gpt', 'price'), null);
  assert.equal(UI.platformMatch(quote, 'openai', 'price').kind, 'alias');
  assert.equal(UI.platformMatch(codex, 'op'), null);
  assert.equal(UI.platformMatch({ ...quote, modelName: 'GPT-6' }, 'gpt', 'price').kind, 'other');
});

test('字段开关共享结构，静态套餐等待接管，动态价格开关默认可用且未选中', () => {
  const plans = UI.columnsControl({ attribute: 'data-plan-columns', staticDisabled: true });
  const pricing = UI.columnsControl({ attribute: 'data-price-columns' });
  assert.match(
    plans,
    /<input type="checkbox" role="switch" data-plan-columns disabled data-static-disabled>/
  );
  assert.match(pricing, /<input type="checkbox" role="switch" data-price-columns>/);
  assert.equal(
    plans.replace('data-plan-columns disabled data-static-disabled', 'data-price-columns'),
    pricing
  );
  assert.match(pricing, /<span class="plan-columns-text">更多字段<\/span>/);
  assert.throws(() => UI.columnsControl({ attribute: 'onclick' }), /不支持/);
  assert.throws(
    () => UI.columnsControl({ attribute: 'data-columns onclick="alert(1)"' }),
    /不支持/
  );
});

test('共享置顶存储保留顺序，隔离目录键，并容忍损坏或不可用的存储', () => {
  const values = new Map(),
    storage = {
      getItem: (key) => values.get(key),
      setItem: (key, value) => values.set(key, value),
    };
  const models = UI.pinStore('models'),
    plans = UI.pinStore('plans');
  const items = [{ slug: 'a' }, { slug: 'b' }];
  models.writePins(storage, ['b', 'b', 'missing', null, 'a']);
  assert.deepEqual(models.readPins(storage, items), ['b', 'a']);
  assert.deepEqual(plans.readPins(storage, items), []);
  values.set('models', '{broken');
  assert.deepEqual(models.readPins(storage, items), []);
  const denied = {
    getItem() {
      throw Error('denied');
    },
    setItem() {
      throw Error('denied');
    },
  };
  assert.deepEqual(models.readPins(denied, items), []);
  assert.doesNotThrow(() => models.writePins(denied, ['a']));
});

test('弹层定位保留视口偏移、顶栏避让和调用方的间距与对齐', () => {
  const options = {
    anchor: { left: 290, bottom: 510 },
    panel: { width: 180, height: 200 },
    viewport: { left: 20, top: 50, width: 320, height: 500 },
    minTop: 120,
  };
  assert.deepEqual(UI.anchoredPanelPosition(options), { left: 146, top: 336 });
  assert.deepEqual(UI.anchoredPanelPosition({ ...options, anchor: { left: 0, bottom: 0 } }), {
    left: 34,
    top: 120,
  });
  assert.deepEqual(
    UI.anchoredPanelPosition({
      ...options,
      anchor: { left: 100, bottom: 200 },
      gap: 6,
      preferredLeft: 80,
    }),
    { left: 80, top: 206 }
  );
});

test('公共提示提供评分按钮变体，所有可见文字与可访问标签均转义', () => {
  const Help = require('./ui-help');
  const html = Help.html('score', '评分', '', {
    contentHtml: '<p>详情</p>',
    buttonClass: 'benchmark-score-button',
    buttonText: '<0 & 1',
    closeLabel: '关闭"评分',
  });
  assert.match(html, /class="ui-help-button benchmark-score-button"/);
  assert.match(html, /<span>&lt;0 &amp; 1<\/span>/);
  assert.match(html, /aria-label="关闭&quot;评分"/);
  assert.doesNotMatch(html, /关闭变更预告/);
  assert.match(
    Help.html('value', '价值', '', { buttonText: '2×', buttonSuffix: '（<$10）' }),
    /2×<span class="ui-help-button-suffix">（&lt;\$10）<\/span>/
  );
});

test('精选名单统一先头部级再甜品级，单组保序、排除禁用与失效项并去重', () => {
  const groups = [
    { id: 'high-volume-models', modelSlugs: ['sweet-b', 'shared', 'sweet-a', 'missing'] },
    { id: 'disabled', enabled: false, modelSlugs: ['disabled'] },
    { id: 'sota-models', modelSlugs: ['top-b', 'shared', 'top-a', 'top-b'] },
  ];
  const models = ['sweet-a', 'sweet-b', 'top-a', 'top-b', 'shared'].map((slug) => ({ slug }));
  const snapshot = JSON.stringify(groups);
  const expected = ['top-b', 'shared', 'top-a', 'sweet-b', 'sweet-a'];
  assert.deepEqual(UI.modelPresetSlugs(groups, 'featured', models), expected);
  assert.deepEqual(UI.modelPresetSlugs([...groups].reverse(), 'featured', models), expected);
  assert.deepEqual(UI.modelPresetSlugs(groups, 'sota-models', models), [
    'top-b',
    'shared',
    'top-a',
  ]);
  assert.deepEqual(UI.modelPresetSlugs(groups, 'high-volume-models', models), [
    'sweet-b',
    'shared',
    'sweet-a',
  ]);
  assert.deepEqual(UI.modelPresetSlugs(groups, 'disabled', models), []);
  assert.deepEqual(UI.modelPresetSlugs(groups, 'missing', models), []);
  assert.deepEqual(UI.modelPresetSlugs(undefined), []);
  assert.equal(JSON.stringify(groups), snapshot);
});

test('模型展示按头部和甜品配置顺序排序，其余稳定保序且不修改输入', () => {
  const groups = [
    { id: 'high-volume-models', modelSlugs: ['sweet-b', 'sweet-a'] },
    { id: 'sota-models', modelSlugs: ['top-b', 'top-a'] },
  ];
  const models = ['other-b', 'sweet-a', 'top-a', 'other-a', 'top-b', 'sweet-b'].map((slug) => ({
    slug,
  }));
  const before = JSON.stringify(models);
  assert.deepEqual(
    UI.prioritizeFeaturedModels(models, groups).map((m) => m.slug),
    ['top-b', 'top-a', 'sweet-b', 'sweet-a', 'other-b', 'other-a']
  );
  assert.deepEqual(UI.prioritizeFeaturedModels(models, []), models);
  assert.equal(JSON.stringify(models), before);
});

test('模型分组入口读取配置短名称，未加载时不复制旧分组名', () => {
  const groups = [{ id: 'sota-models', title: '能力模型', label: '能力级' }];
  assert.equal(UI.modelGroupLabel(groups, 'sota-models'), '能力级');
  assert.equal(
    UI.modelGroupLabel([{ id: 'sota-models', title: '能力模型' }], 'sota-models'),
    '能力模型'
  );
  assert.equal(UI.modelGroupLabel(undefined, 'sota-models'), '精选分组');
});
test('公共链接保留参数并阻止脚本及协议相对地址', () => {
  assert.equal(
    UI.route('pricing', { platform: '中文 & x', plan: 'a/b', model: null }),
    '/pricing/?platform=%E4%B8%AD%E6%96%87+%26+x&plan=a%2Fb'
  );
  for (const input of ['javascript:alert(1)', '//outside.example', 'data:text/html,x', '', null])
    assert.equal(UI.sanitizeUrl(input), null);
  assert.equal(UI.sanitizeUrl(' HTTPS://example.com/a '), 'HTTPS://example.com/a');
  assert.equal(UI.sanitizeUrl('/pricing/?model=x'), '/pricing/?model=x');
});
test('模型名单完整保留但按配置收起，标签和可访问名称均转义', () => {
  const html = UI.modelTags(['A', 'B', '<C & D>', 'E'], {
    limit: 2,
    id: 'models-x',
    ariaLabel: '套餐"模型',
  });
  assert.match(html, /&lt;C &amp; D&gt;/);
  assert.match(html, /aria-label="套餐&quot;模型"/);
  assert.equal((html.match(/data-extra-model hidden/g) || []).length, 2);
  assert.match(html, /aria-controls="models-x"/);
  assert.match(html, />\+2<\/button>/);
  assert.doesNotMatch(UI.modelTags(['A'], { limit: 5 }), /<button/);
  assert.doesNotMatch(UI.modelTags(['A', 'B'], { limit: 1, expanded: true }), / hidden/);
});
test('置顶按钮保留实体属性和可访问状态，不将名称解释成 HTML', () => {
  const html = UI.pinButton({
    pinned: true,
    label: '取消置顶 <套餐>',
    attributes: { 'data-plan-pin': 'a" & b' },
  });
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /aria-label="取消置顶 &lt;套餐&gt;"/);
  assert.match(html, /data-plan-pin="a&quot; &amp; b"/);
  assert.match(html, /fill="currentColor"/);
  assert.doesNotMatch(html, /[☆★]/);
  assert.throws(() => UI.pinButton({ attributes: { onclick: 'alert(1)' } }), /不支持/);
});

test('搜索兼容常见版本分隔符，保留加号和纯标点查询', () => {
  for (const term of ['GLM-5.4', 'glm 5.4', 'glm5_4', 'GLM‑5.4'])
    assert.equal(UI.searchKey(term), 'glm54');
  assert.equal(UI.searchKey('Pro+'), 'pro+');
  assert.equal(UI.searchKey('-'), '-');
  assert.equal(UI.searchKey('  '), '');
});
