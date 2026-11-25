const { fixtureContext } = require('./test-fixtures.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const E = require('./entity-data.js');
const F = require('./filter-state.js');
const G = require('./purchase-guide.js');
const Cards = require('./platform-catalog.js');
const Detail = require('./platform-detail.js');
const Offers = require('./offer-results.js');

function context() {
  const platforms = [
    { slug: 'yes', supportsHarnessApi: true },
    { slug: 'no', supportsHarnessApi: false },
    { slug: 'unknown', supportsHarnessApi: null },
  ];
  const plans = [
    { slug: 'inherit', platformSlug: 'yes' },
    { slug: 'go', platformSlug: 'yes', supportsHarnessApi: false },
    { slug: 'opt-in', platformSlug: 'no', supportsHarnessApi: true },
    { slug: 'closed', platformSlug: 'no' },
    { slug: 'unknown', platformSlug: 'unknown' },
    { slug: 'api', platformSlug: 'yes', billingMode: 'payg' },
  ].map((p) => ({ name: p.slug, billingMode: 'subscription', monthlyPrice: 10, ...p }));
  const models = [
    { slug: 'a', name: 'A' },
    { slug: 'b', name: 'B' },
  ];
  const planModels = plans.map((p) => ({
    slug: p.slug + '-a',
    planSlug: p.slug,
    modelSlug: 'a',
    usage: { monthlyTokenInM: 100, unitPriceCnyPerM: 1 },
  }));
  planModels.push({
    slug: 'go-b',
    planSlug: 'go',
    modelSlug: 'b',
    usage: { monthlyTokenInM: 100 },
  });
  return fixtureContext(
    ...[platforms, plans, models, planModels].map((items, i) => ({
      schemaVersion: 1,
      [['platforms', 'plans', 'models', 'planModels'][i]]: items,
    }))
  );
}
const all = (patch) =>
  F.normalizeState({ platformStatusMax: 'delisted', includeDiscontinued: true, ...patch });

test('三态平台默认与 boolean 套餐覆盖，false 不回落，不改源实体', () => {
  for (const value of [true, false, null]) {
    const platform = { supportsHarnessApi: value };
    for (const override of [true, false, undefined]) {
      const plan = override === undefined ? {} : { supportsHarnessApi: override };
      assert.equal(E.resolveHarnessApi(platform, plan), override === undefined ? value : override);
    }
    assert.equal(E.resolveHarnessApi(platform), value);
  }
  assert.equal(E.resolveHarnessApi(null, {}), null);
  const c = context(),
    before = JSON.stringify(c.plans);
  const catalog = E.buildPlanCatalog(c);
  assert.equal(catalog.find((p) => p.slug === 'go').supportsHarnessApi, false);
  assert.equal(catalog.find((p) => p.slug === 'inherit').supportsHarnessApi, true);
  assert.equal(catalog.find((p) => p.slug === 'unknown').supportsHarnessApi, null);
  assert.equal(JSON.stringify(c.plans), before);
});

test('接入能力筛选使用套餐覆盖，未知不当成支持，目录与方案结果一致', () => {
  const c = context();
  const state = all({ harnessApiRequired: true });
  const options = { context: c };
  const expected = ['inherit', 'opt-in', 'api'];
  assert.deepEqual(
    F.matchingOffers(c, state).map((item) => item.plan.slug),
    expected
  );
  assert.deepEqual(
    F.filterPlans(E.buildPlanCatalog(c), state, options).map((plan) => plan.slug),
    expected
  );
  const points = E.buildComparisonPoints(c, 7, { includeUnknown: true });
  assert.deepEqual(
    F.filterPoints(points, state, options).map((point) => point.planSlug),
    expected
  );
  assert.deepEqual(
    F.matchingOffers(c, all({ harnessApiRequired: true, apiOnly: true })).map(
      (item) => item.plan.slug
    ),
    ['api']
  );
  assert.equal(
    F.matchingOffers(c, all({ harnessApiRequired: true, platformSlugs: ['unknown'] })).length,
    0
  );
});

test('未知能力隐藏，混合套餐平台显示可接入，具体套餐保留覆盖值', () => {
  const c = context(),
    platform = c.platforms[0];
  for (const unknown of [null, undefined]) assert.equal(E.harnessApiBadge(unknown), '');
  assert.match(E.harnessApiBadge(true), />可用于其他智能体框架<\/span>/);
  assert.match(E.harnessApiBadge(false), />不可用于其他智能体框架<\/span>/);
  assert.match(
    Cards.buildPlatformCardHtml(platform, c.plans),
    /data-harness-api="true"[^>]*>可用于其他智能体框架/
  );
  const html = Detail.buildDetailBodyHtml(platform, { plans: c.plans });
  assert.match(html, /可用于其他智能体框架/);
  assert.match(html, /不可用于其他智能体框架/);
  assert.doesNotMatch(html, /Harness API|部分套餐|data-harness-api="(?:partial|unknown)"/);
  assert.doesNotMatch(Cards.buildPlatformCardHtml(c.platforms[2], c.plans), /data-harness-api/);
  assert.doesNotMatch(
    Detail.buildDetailBodyHtml(c.platforms[2], { plans: c.plans }),
    /data-harness-api/
  );
  assert.match(E.platformHarnessApiBadge(c.platforms[1], c.plans), /data-harness-api="true"/);
  assert.match(
    E.platformHarnessApiBadge({ slug: 'pending', supportsHarnessApi: null }, [
      { platformSlug: 'pending', supportsHarnessApi: true },
    ]),
    /data-harness-api="true"/
  );
  assert.match(
    E.platformHarnessApiBadge({ slug: 'closed', supportsHarnessApi: false }, [
      { platformSlug: 'closed', supportsHarnessApi: true, planStatus: 'delisted' },
    ]),
    />不可用于其他智能体框架/
  );
  const offer = G.recommend(
    c,
    all({ platformSlugs: ['yes'] }),
    {},
    { allMatching: true }
  ).candidates.find((x) => x.plan.slug === 'go');
  assert.match(Offers.card(offer, all({})), /data-harness-api="false"/);
  assert.doesNotMatch(Offers.card(offer, all({})), /data-harness-api="true"/);
});

test('方案卡片只显示非开放状态和明确不支持的能力，不渲染空标签行', () => {
  const base = G.recommend(context(), all({}), {}, { allMatching: true }).candidates.find(
    (x) => x.plan.slug === 'inherit'
  );
  for (const [platformStatus, capability, isDelisted, expectedStatus] of [
    ['open', true, false, null],
    ['open', null, false, null],
    ['open', false, false, null],
    ['restricted', true, false, '购买受限'],
    ['restricted', false, false, '购买受限'],
    ['delisted', null, false, '已下架'],
    ['open', true, true, '已下架'],
  ]) {
    const item = {
      ...base,
      platform: { ...base.platform, platformStatus, supportsHarnessApi: capability },
      plan: { ...base.plan, planStatus: isDelisted ? 'delisted' : platformStatus },
    };
    const html = Offers.card(item, all({}));
    assert.doesNotMatch(html, />可以购买</);
    assert.doesNotMatch(html, /data-harness-api="(?:true|unknown)"/);
    assert.equal(
      html.includes('class="offer-capabilities"'),
      !!expectedStatus || capability === false
    );
    assert.equal(html.includes('class="offer-status"'), !!expectedStatus);
    if (expectedStatus) assert.ok(html.includes(`>${expectedStatus}</span>`));
    assert.equal(html.includes('data-harness-api="false"'), capability === false);
  }
});

test('公开目录完整保留维护源中的接入能力与套餐覆盖，不依赖平台数量', () => {
  const read = (file) => JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8'));
  const platforms = read('platforms.json').platforms;
  const plans = read('plans.json').plans;
  const sources = read('../data/platforms/platform_sources.json').platforms;
  const groups = read('../data/plans/plan_model_sources.json').platforms;
  const sourcePlatforms = new Map(sources.map((platform) => [platform.slug, platform]));
  const sourcePlans = new Map(
    groups
      .flatMap((group) => [...(group.plans || []), ...(group.payAsYouGo ? [group.payAsYouGo] : [])])
      .map((plan) => [plan.planSlug, plan])
  );
  assert.deepEqual(
    new Set(platforms.map((platform) => platform.slug)),
    new Set(sourcePlatforms.keys())
  );
  assert.deepEqual(new Set(plans.map((plan) => plan.slug)), new Set(sourcePlans.keys()));
  for (const platform of platforms) {
    assert.ok([true, false, null].includes(platform.supportsHarnessApi), platform.slug);
    assert.equal(
      platform.supportsHarnessApi,
      sourcePlatforms.get(platform.slug).supportsHarnessApi,
      platform.slug
    );
  }
  for (const plan of plans) {
    const source = sourcePlans.get(plan.slug);
    assert.equal(
      Object.hasOwn(plan, 'supportsHarnessApi'),
      Object.hasOwn(source, 'supportsHarnessApi'),
      plan.slug
    );
    assert.equal(plan.supportsHarnessApi, source.supportsHarnessApi, plan.slug);
  }
});
