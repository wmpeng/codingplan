const test = require('node:test');
const assert = require('node:assert/strict');
const { select, render } = require('./recommended-plans.js');

function fixture() {
  const models = ['a', 'b', 'c', 'extra'].map((slug) => ({ slug, name: slug }));
  const featuredPlatformSlugs = ['e', 'a', 'd', 'b', 'c'];
  const context = {
    models,
    modelBySlug: new Map(models.map((m) => [m.slug, m])),
    modelGroups: [{ id: 'sota-models', modelSlugs: ['a', 'b', 'c'] }],
    featuredPlatformSlugs,
    platformBySlug: new Map(featuredPlatformSlugs.map((slug) =>
      [slug, { slug, name: slug, platformStatus: 'open' }])),
    plans: [],
    relationsByPlanSlug: new Map(),
  };
  function plan(slug, price, overrides = {}, rows = [row('a', 10)]) {
    context.plans.push({
      slug, name: slug, platformSlug: slug[0], billingMode: 'subscription',
      featured: true, planStatus: 'open', currency: '¥', action: '/sample',
      firstMonthPrice: price, monthlyPrice: price, ...overrides,
    });
    context.relationsByPlanSlug.set(slug, rows);
  }
  return { context, plan };
}

function row(modelSlug, monthlyTokenInM, tiers = {}, unitPriceCnyPerM = 1) {
  return { modelSlug, usage: { monthlyTokenInM, unitPriceCnyPerM }, ...tiers };
}

test('按当前人民币价格分档，同平台取最低价，按精选平台顺序最多四个，空档消失', () => {
  const { context, plan } = fixture();
  for (const slug of 'abcde') plan(slug, 70);
  plan('a-cheap', 39);
  plan('a-same', 39);
  plan('b-trial', 15, { monthlyPrice: 38 });
  plan('b-standard', 110);
  plan('b-usd', 20, { currency: '$', monthlyPrice: 50 });
  plan('c-high', 700);
  plan('a-gap', 109);
  const ids = (basis) => select(context, 10, basis).map((g) => g.items.map((i) => i.plan.slug));
  assert.deepEqual(ids('firstMonth'), [
    ['b-trial'], ['e', 'a-cheap', 'd', 'b'], ['b-standard'], ['c-high'],
  ]);
  assert.deepEqual(ids('monthly'), [
    ['e', 'a-cheap', 'd', 'b'], ['b-standard'], ['b-usd', 'c-high'],
  ]);
});

test('仅在售且含精选模型的精选订阅入选，零元有效，未知价格不能按零元处理', () => {
  const { context, plan } = fixture();
  plan('a', null);
  plan('a-inactive', 1, { planStatus: 'closed' });
  plan('b', 1, { featured: false });
  plan('c', 2, { billingMode: 'payg' });
  plan('d', 3, {}, [row('extra', 100)]);
  plan('e', 4);
  context.platformBySlug.get('e').platformStatus = 'closed';
  assert.deepEqual(select(context, 7), []);
  assert.equal(render([], {}), '');
  plan('a-zero', 0);
  assert.equal(select(context, 7)[0].items[0].cost, 0);
});

test('先按价格页去重，再以峰谷和上下文上限降序排精选模型，卡片最多三行', () => {
  const { context, plan } = fixture();
  plan('a', 120, {}, [
    row('a', 15, { timeTier: '峰' }),
    row('a', 90, { timeTier: '峰', serviceTier: 'Fast' }),
    row('a', 18, { timeTier: '谷' }),
    row('b', 30, { contextTier: '短', serviceTier: 'Special' }, 2),
    row('b', 20, { contextTier: '短', serviceTier: 'Extra' }, 3),
    row('b', 12, { contextTier: '长' }),
    row('c', 'unknown'),
    row('extra', 999),
  ]);
  const groups = select(context, 7);
  const item = groups[0].items[0];
  assert.deepEqual(item.models.map((m) => m.rows.map((r) => r.usage.monthlyTokenInM)),
    [[30, 12], [15, 18], ['unknown'], [999]]);
  assert.equal(item.rows.length, 8);
  const html = render(groups, { logos: {}, basis: 'firstMonth', unit: 'M', rate: 7 });
  assert.equal(html.match(/class="rec-line"/g).length, 3);
  assert.match(html, /12～30M/);
  assert.doesNotMatch(html, /Fast|999M/);
});
