const test = require('node:test');
const assert = require('node:assert/strict');
const Platforms = require('./platform-catalog.js');
const Detail = require('./platform-detail.js');
const Offers = require('./offer-results.js');
const Plans = require('./plan-table.js');
const Prices = require('./model-comparison-core.js');
const { fixtureContext } = require('./test-fixtures.cjs');

test('平台详情提供真实站内链接，无介绍的平台回退到预选平台目录', () => {
  assert.match(Platforms.buildPlatformDetailLinkHtml('minimax'), /href="\/platforms\/minimax\/"/);
  assert.match(
    Platforms.buildPlatformDetailLinkHtml('unlisted-vendor'),
    /href="\/platforms\/\?platform=unlisted-vendor"/
  );
  assert.equal(Platforms.buildPlatformDetailLinkHtml(''), '');
});

test('推荐卡与比较表提供平台详情，套餐购买入口保持独立', () => {
  const platform = {
    slug: 'minimax',
    name: 'MiniMax',
    platformStatus: 'open',
    action: 'https://example.com/platform',
  };
  const plan = {
    slug: 'standard',
    name: '标准',
    platformSlug: platform.slug,
    platformName: platform.name,
    action: 'https://example.com/buy',
    billingMode: 'subscription',
    planStatus: 'open',
    monthlyPrice: 20,
    firstMonthPrice: 20,
  };
  const point = {
    ...plan,
    slug: 'standard-model',
    planSlug: plan.slug,
    planName: plan.name,
    modelSlug: 'model',
    actionUrl: plan.action,
    platformActionUrl: platform.action,
    unitPriceCnyPerM: 1,
    monthlyTokenInM: 20,
  };
  const card = Offers.card(
    { id: plan.slug, platform, plan, models: [], rows: [], reasons: [], cautions: [], cost: 20 },
    { tokenUnit: 'yi' }
  );
  const row = Plans.rowsHtml(
    {
      visible: [plan],
      rows: [plan],
      featured: new Set(),
      pinned: new Set(),
      effectiveState: { tokenUnit: 'yi' },
    },
    fixtureContext(
      { schemaVersion: 1, platforms: [platform] },
      { plans: [plan] },
      { schemaVersion: 1, models: [] }
    )
  );
  const price = Prices.comparisonTableRowHtml(point, 'yi', { compactIdentity: true });
  for (const html of [card, row, price]) {
    assert.match(html, /href="https:\/\/example.com\/buy" target="_blank"/);
  }
  assert.match(card, /class="platform-guide-link"/);
  assert.match(card, /href="\/platforms\/minimax\/" data-platform-detail="minimax"/);
  assert.match(card, />平台介绍 →<\/a>/);
  for (const html of [row, price]) {
    assert.match(html, /href="\/platforms\/minimax\/" data-platform-detail="minimax"/);
    assert.match(html, /href="https:\/\/example.com\/platform" target="_blank"/);
    assert.match(html.replace(/<[^>]*>/g, ''), /MiniMax/);
    assert.match(html, /class="ui-icon-button platform-table-detail"/);
    assert.doesNotMatch(html, />平台介绍 →<\/a>/);
  }
  const featured = Prices.presetComparisonTableHtml(
    { id: 'sample', title: '精选', kind: 'single', modelSlugs: ['model'] },
    [point],
    'yi',
    'all'
  );
  assert.doesNotMatch(featured, /data-platform-detail=/);
  assert.match(featured, /href="https:\/\/example.com\/buy" target="_blank"/);
});

test('平台详情委托保留修饰键、中键、已处理点击与未知平台的原生导航', () => {
  let click;
  const link = { dataset: { platformDetail: 'minimax' } };
  const platformBySlug = new Map([['minimax', { slug: 'minimax' }]]);
  const host = {
    addEventListener(_name, handler) {
      click = handler;
    },
    contains: () => true,
  };
  Detail.bindLinks(host, { platformBySlug });
  const dispatch = (extra) => {
    let prevented = false;
    click({
      button: 0,
      target: { closest: () => link },
      preventDefault() {
        prevented = true;
      },
      ...extra,
    });
    return prevented;
  };
  for (const extra of [
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
    { defaultPrevented: true },
  ])
    assert.equal(dispatch(extra), false);
  platformBySlug.clear();
  assert.equal(dispatch({}), false);
});
