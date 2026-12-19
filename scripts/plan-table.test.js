const test = require('node:test');
const assert = require('node:assert/strict');
const Table = require('./plan-table.js');
const emptyContext = require('./entity-data.js').buildContext(
  {
    schemaVersion: 1,
    platforms: [{ slug: 'minimax', name: 'MiniMax', action: 'https://example.com/platform' }],
  },
  { schemaVersion: 3, plans: [] },
  { schemaVersion: 1, models: [] }
);

const plan = {
  slug: 'standard',
  platformSlug: 'minimax',
  platformName: 'MiniMax',
  name: '标准套餐',
  action: 'https://example.com/buy',
  planStatus: 'open',
  firstMonthPrice: 0,
  currency: '¥',
  supportedModels: [{ slug: 'model', name: '模型' }],
};
const selection = (row) => ({
  visible: [row],
  rows: [row],
  featured: new Set(['standard']),
  pinned: new Set(['standard']),
  effectiveState: { tokenUnit: 'yi' },
});
const cell = (html, key) =>
  html.match(new RegExp(`<td(?: class="[^"]*")? data-plan-col="${key}">([\\s\\S]*?)<\\/td>`))[1];

test('同一次渲染只读取一次香港日期，跨午夜再次渲染会重新取值', (t) => {
  const notices = require('./change-notices.js');
  const RealDate = Date;
  let now = '2026-12-19T15:59:59Z';
  class Clock extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [now]));
    }
  }
  t.after(() => { global.Date = RealDate; });
  global.Date = Clock;
  const day = t.mock.method(notices, 'day');
  const view = selection(plan);
  view.rows.push({ ...plan, slug: 'second' });
  Table.rowsHtml(view, emptyContext);
  now = '2026-12-19T16:00:00Z';
  Table.rowsHtml(view, emptyContext);
  Table.rowsHtml(view, emptyContext, { today: '2026-12-21' });
  assert.deepEqual(day.mock.calls.map((call) => call.result), ['2026-12-19', '2026-12-20']);
});

test('选中超过三个模型时仅前置高亮套餐支持的所选项，全选或清空恢复原序', () => {
  const models = ['a', 'b', 'c', 'd', 'e', 'f'].map((slug) => ({ slug, name: slug }));
  const context = { ...emptyContext, models, modelGroups: [{ modelSlugs: ['b', 'a'] }] };
  const supportedModels = models.slice(0, 4);
  const tags = (modelSlugs) => {
    const view = selection({ ...plan, supportedModels });
    view.effectiveState.modelSlugs = modelSlugs;
    const html = cell(Table.rowsHtml(view, context), 'models');
    return [...html.matchAll(/<span class="model-tag( is-selected)?"[^>]*>(.*?)<\/span>/g)].map(
      ([, selected, name]) => (selected ? '*' : '') + name
    );
  };
  assert.deepEqual(tags(['d', 'e', 'c', 'f']), ['*d', '*c', 'b', 'a']);
  assert.deepEqual(tags(['c', 'd', 'a', 'b']), ['*c', '*d', '*a', '*b']);
  assert.deepEqual(tags(['f', 'e', 'd', 'c', 'b', 'a']), ['b', 'a', 'c', 'd']);
  assert.deepEqual(tags([]), ['b', 'a', 'c', 'd']);
  assert.deepEqual(supportedModels.map((model) => model.slug), ['a', 'b', 'c', 'd']);
});

test('无订阅提示保留平台详情、携带平台跳转价格页，合并列并且不产生套餐操作', () => {
  const row = {
    platformSlug: 'deepseek-official',
    platformName: 'DeepSeek <API>',
    noSubscription: true,
  };
  const html = Table.rowsHtml(selection(row), emptyContext);
  assert.match(html, /data-plan-platform-only="deepseek-official"/);
  assert.match(html, /data-platform-detail="deepseek-official"/);
  assert.match(html, /DeepSeek &lt;API&gt;/);
  assert.match(html, /colspan="7"/);
  assert.match(html, /暂无订阅套餐，点击查看按量付费/);
  assert.match(html, /href="\/pricing\/\?platform=deepseek-official#pricingDetails"/);
  assert.doesNotMatch(html, /data-plan-pin|data-plan-row|data-plan-quota|plan-rating/);
  assert.match(
    Table.rowsHtml(selection(row), emptyContext, { showAllColumns: true }),
    /colspan="14"/
  );
});

test('平台、首月价与套餐分列，前置按钮仍置顶套餐，平台和套餐链接各自保留语义', () => {
  const html = Table.rowsHtml(selection(plan), emptyContext);
  const platform = cell(html, 'platform'),
    identity = cell(html, 'identity');
  assert.deepEqual(
    [...html.matchAll(/<td(?: class="[^"]*")? data-plan-col="([^"]+)"/g)]
      .slice(0, 4)
      .map((match) => match[1]),
    ['platform', 'identity', 'rating', 'firstMonthPrice']
  );
  assert.match(platform, /data-plan-pin="standard"/);
  assert.ok(platform.indexOf('data-plan-pin') < platform.indexOf('data-platform-detail'));
  assert.match(platform, /href="\/platforms\/minimax\/" data-platform-detail="minimax"/);
  assert.match(platform.replace(/<[^>]*>/g, ''), /MiniMax/);
  assert.match(platform, /href="https:\/\/example.com\/platform" target="_blank"/);
  assert.match(platform, /class="ui-icon-button platform-table-detail"/);
  assert.match(identity, /href="https:\/\/example.com\/buy" target="_blank"/);
  assert.match(identity, /aria-label="开通 MiniMax 标准套餐"/);
  assert.match(identity, />标准套餐 <svg/);
  assert.doesNotMatch(identity, /data-plan-pin|>MiniMax/);
  assert.match(identity, /data-plan-featured-badge/);
  assert.match(cell(html, 'firstMonthPrice'), /¥0/);
  assert.match(html, /<td colspan="8">/);
  assert.match(
    Table.rowsHtml(selection(plan), emptyContext, { showAllColumns: true }),
    /colspan="15"/
  );
});

test('下架或缺失开通地址只移除套餐购买链接，平台详情仍可查看', () => {
  for (const row of [
    { ...plan, planStatus: 'delisted' },
    { ...plan, action: '' },
  ]) {
    const html = Table.rowsHtml(selection(row), emptyContext);
    assert.match(cell(html, 'platform'), /data-platform-detail="minimax"/);
    assert.doesNotMatch(cell(html, 'identity'), /<a /);
    assert.match(cell(html, 'identity'), /<strong class="plan-title">标准套餐<\/strong>/);
  }
  const restricted = Table.rowsHtml(selection({ ...plan, planStatus: 'restricted' }), emptyContext);
  assert.match(cell(restricted, 'identity'), /aria-label="去官网查看 MiniMax 标准套餐"/);
  assert.match(cell(restricted, 'identity'), /data-plan-status="restricted"/);
});
