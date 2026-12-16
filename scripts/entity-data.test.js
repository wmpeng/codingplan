const { fixtureContext } = require('./test-fixtures.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const EntityData = require('./entity-data.js');

test('verified Ultra uses each model weekly capacity for five-hour comparison without changing shorter plans', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const docs = ['platforms', 'plans', 'models'].map((name) =>
    JSON.parse(fs.readFileSync(path.join(__dirname, '..', `${name}.json`), 'utf8'))
  );
  const context = EntityData.buildContext(...docs);
  const points = EntityData.buildComparisonPoints(context, 6.8);
  const ultra = context.planBySlug.get('claude-max20');
  assert.equal(ultra.name, 'Ultra');
  assert.match(ultra.note, /已验证账号/);
  assert.match(ultra.note, /未验证账号仍有临时限制/);
  for (const relation of context.relationsByPlanSlug
    .get(ultra.slug)
    .filter((row) => row.usage.fiveHourTokenInM === 'unlimited')) {
    const point = points.find((row) => row.slug === relation.slug);
    assert.equal(point.fiveHourTokenInM, relation.usage.weeklyTokenInM);
    assert.equal(point.weeklyTokenInM, relation.usage.weeklyTokenInM);
    assert.match(point.note, /未验证.*临时限制/);
  }
  const opus = points.find((row) => row.slug === 'claude-max20--claude-opus-5-5');
  const fable = points.find((row) => row.slug === 'claude-max20--claude-fable-5-1');
  assert.ok(fable.fiveHourTokenInM < opus.fiveHourTokenInM);
  for (const slug of ['claude-pro', 'claude-max5']) {
    const point = points.find((row) => row.slug === `${slug}--claude-opus-5-5`);
    assert.ok(point.fiveHourTokenInM < point.weeklyTokenInM);
    assert.equal(typeof context.relationsByPlanSlug.get(slug)[0].usage.fiveHourTokenInM, 'number');
  }
});

test('display price basis defaults to first month without changing the regular source points', () => {
  const E = require('./entity-data.js'),
    saved = globalThis.CodingPlanDisplaySettings;
  try {
    delete globalThis.CodingPlanDisplaySettings;
    assert.equal(E.displayPriceBasis(), 'firstMonth');
    globalThis.CodingPlanDisplaySettings = { getPriceBasis: () => 'monthly' };
    assert.equal(E.displayPriceBasis(), 'monthly');
    const plan = { billingMode: 'subscription', monthlyPrice: 100, firstMonthPrice: 25 };
    assert.equal(E.comparisonUnitPrice(2, plan, 'firstMonth'), 0.5);
    assert.equal(E.comparisonUnitPrice(2, plan, 'monthly'), 2);
    assert.equal(E.comparisonUnitPrice(2, { ...plan, billingMode: 'payg' }, 'firstMonth'), 2);
    assert.equal(plan.monthlyPrice, 100);
  } finally {
    if (saved === undefined) delete globalThis.CodingPlanDisplaySettings;
    else globalThis.CodingPlanDisplaySettings = saved;
  }
});

test('value multiple uses the model default reference tier and current comparison price basis', () => {
  const context = fixture();
  const model = context.modelBySlug.get('model-a');
  model.officialPricing = {
    defaultTierId: 'standard',
    tiers: [
      { id: 'long', unitPriceCnyPerM: 20 },
      { id: 'standard', unitPriceCnyPerM: 8 },
    ],
  };
  context.planBySlug.get('plan-a').firstMonthPrice = 5;
  const options = { includeUnknown: true, priceBasis: 'monthly' };
  const monthly = EntityData.buildComparisonPoints(context, 6.8, options)[0];
  const firstMonth = EntityData.buildComparisonPoints(context, 6.8, {
    ...options,
    priceBasis: 'firstMonth',
  })[0];
  assert.equal(monthly.officialUnitPriceCnyPerM, 8);
  assert.equal(
    EntityData.comparisonValueMultiple(firstMonth),
    EntityData.comparisonValueMultiple(monthly) * 2
  );
  context.planBySlug.get('plan-a').billingMode = 'payg';
  const api = EntityData.buildComparisonPoints(context, 6.8, {
    ...options,
    priceBasis: 'firstMonth',
  })[0];
  assert.equal(
    EntityData.comparisonValueMultiple(api),
    EntityData.comparisonValueMultiple(monthly)
  );
  assert.equal(EntityData.officialReferenceUnitPrice({}), null);
  assert.equal(
    EntityData.officialReferenceUnitPrice({
      officialPricing: { ...model.officialPricing, defaultTierId: 'missing' },
    }),
    null
  );
  for (const unitPriceCnyPerM of [null, 0, -1, Infinity]) {
    assert.equal(EntityData.comparisonValueMultiple({ ...monthly, unitPriceCnyPerM }), null);
  }
  assert.equal(
    EntityData.comparisonValueMultiple({ ...monthly, officialUnitPriceCnyPerM: null }),
    null
  );
  assert.equal(EntityData.comparisonValueMultiple({ ...monthly, officialUnitPriceCnyPerM: 0 }), 0);
});

test('official monthly value uses the matched quote and plan currency independently of fees and price basis', () => {
  const context = fixture();
  context.modelBySlug.get('model-a').officialPricing = officialModel([
    { id: 'peak', timeTier: '峰', unitPriceCnyPerM: 13.6 },
    { id: 'valley', timeTier: '谷', unitPriceCnyPerM: 6.8 },
  ]).officialPricing;
  const plan = context.planBySlug.get('plan-a');
  plan.firstMonthPrice = 5;
  const read = (rate = 6.8, priceBasis = 'monthly') =>
    EntityData.buildComparisonPoints(context, rate, { includeUnknown: true, priceBasis })[0];
  const before = JSON.stringify(context.planModels);
  const monthly = read();
  const firstMonth = read(6.8, 'firstMonth');
  assert.equal(monthly.officialMonthlyValueCny, 680);
  assert.equal(monthly.officialMonthlyValue, 100);
  assert.equal(firstMonth.officialMonthlyValue, 100);
  assert.equal(
    EntityData.comparisonValueMultiple(firstMonth),
    EntityData.comparisonValueMultiple(monthly) * 2
  );
  assert.equal(JSON.stringify(context.planModels), before);
  // A cost share is already applied in the published unit price, never in the token cap.
  context.planModels[0].usage.unitPriceCnyPerM /= 2;
  for (const original of [monthly, firstMonth]) {
    const shared = read(6.8, original === monthly ? 'monthly' : 'firstMonth');
    assert.equal(shared.officialMonthlyValue, original.officialMonthlyValue);
    assert.equal(EntityData.comparisonValueMultiple(shared), EntityData.comparisonValueMultiple(original) * 2);
  }
  plan.currency = '¥';
  assert.equal(read().officialMonthlyValue, 680);
  plan.firstMonthPrice = plan.monthlyPrice = '不适用';
  context.planModels[0].usage.unitPriceCnyPerM = null;
  assert.equal(
    read().officialMonthlyValue,
    680,
    'known quota and reference do not require a known fee'
  );
  assert.equal(EntityData.comparisonValueMultiple(read()), null);
});

test('official monthly value preserves zero and leaves missing quota, quote, exchange rate and API unknown', () => {
  const context = fixture();
  const model = context.modelBySlug.get('model-a');
  model.officialPricing = officialModel([
    { id: 'standard', unitPriceCnyPerM: 6.8 },
  ]).officialPricing;
  const relation = context.planModels[0],
    plan = context.planBySlug.get('plan-a');
  const read = (rate = 6.8) =>
    EntityData.buildComparisonPoints(context, rate, { includeUnknown: true })[0];
  relation.usage.monthlyTokenInM = 0;
  assert.equal(read().officialMonthlyValue, 0);
  for (const quota of ['unknown', 'unlimited', null, -1, Infinity]) {
    relation.usage.monthlyTokenInM = quota;
    assert.equal(read().officialMonthlyValue, null);
  }
  relation.usage.monthlyTokenInM = 100;
  model.officialPricing.tiers[0].unitPriceCnyPerM = 0;
  assert.equal(read().officialMonthlyValue, 0);
  model.officialPricing.tiers[0].unitPriceCnyPerM = null;
  assert.equal(read().officialMonthlyValue, null);
  model.officialPricing.tiers[0].unitPriceCnyPerM = 6.8;
  for (const rate of [0, -1, NaN, Infinity]) assert.equal(read(rate).officialMonthlyValue, null);
  plan.currency = '₹';
  assert.equal(read().officialMonthlyValue, null);
  plan.currency = '$';
  plan.billingMode = 'payg';
  assert.equal(read().officialMonthlyValueCny, null);
  assert.equal(read().officialMonthlyValue, null);
});

function officialModel(tiers, defaultTierId = tiers[0]?.id) {
  return { officialPricing: { defaultTierId, tiers } };
}

test('official references match peak/off-peak and exact service without silently using a default', () => {
  const peak = { id: 'peak', timeTier: '峰', unitPriceCnyPerM: 8 };
  const valley = { id: 'valley', timeTier: '谷', unitPriceCnyPerM: 4 };
  const model = officialModel([peak, valley]);
  assert.equal(EntityData.officialReferenceTier(model), peak);
  assert.equal(EntityData.officialReferenceTier(model, { timeTier: '谷' }), valley);
  assert.equal(EntityData.officialReferenceUnitPrice(model, { timeTier: '谷' }), 4);
  for (const serviceTier of ['Fast', 'Ultrafast', '原厂直供', '标准路由']) {
    assert.equal(EntityData.officialReferenceTier(model, { serviceTier }), null, serviceTier);
  }
  const universal = {
    id: 'universal',
    name: '名称含 Fast 峰 12小时，不参与匹配',
    unitPriceCnyPerM: 2,
  };
  assert.equal(
    EntityData.officialReferenceTier(officialModel([universal]), {
      timeTier: '谷',
      contextTier: '>1M',
      serviceTier: '标准',
    }),
    universal
  );
  const standard = { id: 'standard', serviceTier: '标准', unitPriceCnyPerM: 3 };
  const highspeed = { id: 'highspeed', serviceTier: '高速', unitPriceCnyPerM: 6 };
  assert.equal(
    EntityData.officialReferenceTier(officialModel([standard, highspeed]), { serviceTier: '高速' }),
    highspeed
  );
});

test('official context matching requires full containment on the same axis and prefers exact ranges', () => {
  const short = { id: 'short', contextTier: '≤272K', unitPriceCnyPerM: 1 };
  const long = { id: 'long', contextTier: '>272K', unitPriceCnyPerM: 2 };
  const model = officialModel([short, long]);
  assert.equal(EntityData.officialReferenceTier(model, { contextTier: '>272K' }), long);
  assert.equal(EntityData.officialReferenceTier(model, { contextTier: '272K<上下文≤512K' }), long);
  assert.equal(
    EntityData.officialReferenceTier(model, { contextTier: '≤512K' }),
    null,
    'a range crossing the pricing boundary cannot borrow one side'
  );
  const input = { id: 'input', contextTier: '128K<输入≤512K', unitPriceCnyPerM: 3 };
  assert.equal(
    EntityData.officialReferenceTier(officialModel([input]), { contextTier: '256K<上下文≤512K' }),
    null
  );
  const broad = { id: 'broad', contextTier: '≤2M', unitPriceCnyPerM: 9 };
  const exact = { id: 'exact', contextTier: '≤1000K', unitPriceCnyPerM: 4 };
  assert.equal(
    EntityData.officialReferenceTier(officialModel([broad, exact]), { contextTier: '≤1M' }),
    exact
  );
  const nested = { id: 'nested', contextTier: '≤512K', unitPriceCnyPerM: 5 };
  assert.equal(
    EntityData.officialReferenceTier(officialModel([broad, nested]), { contextTier: '≤272K' }),
    null,
    'different applicable context tiers remain ambiguous'
  );
});

test('official context boundaries tolerate one Token without accepting wider gaps or changing axes', () => {
  const short = { id: 'short', contextTier: '≤199.999K', unitPriceCnyPerM: 1 };
  const long = { id: 'long', contextTier: '>199.999K', unitPriceCnyPerM: 2 };
  const broad = { id: 'broad', contextTier: '≤1M', unitPriceCnyPerM: 3 };
  const model = officialModel([broad, short, long]);
  assert.equal(EntityData.officialReferenceTier(model, { contextTier: '≤200K' }), short);
  assert.equal(EntityData.officialReferenceTier(model, { contextTier: '>200K' }), long);
  assert.equal(
    EntityData.officialReferenceTier(officialModel([short]), { contextTier: '≤200.001K' }),
    null,
    'a two-Token overrun is outside the endpoint tolerance'
  );
  assert.equal(
    EntityData.officialReferenceTier(officialModel([long]), { contextTier: '>199.997K' }),
    null,
    'the lower endpoint uses the same one-Token limit'
  );
  const middle = { id: 'middle', contextTier: '32K<输入≤256K', unitPriceCnyPerM: 4 };
  for (const contextTier of ['31.999K<输入≤256.001K', '0.032M<输入≤0.256M']) {
    assert.equal(
      EntityData.officialReferenceTier(officialModel([middle]), { contextTier }),
      middle
    );
  }
  for (const contextTier of ['31.999K<上下文≤256K', '31.998K<输入≤256K', 'invalid']) {
    assert.equal(EntityData.officialReferenceTier(officialModel([middle]), { contextTier }), null);
  }
});

test('official cache options use the default when eligible and otherwise preserve array order', () => {
  const short30m = {
    id: 'short-first',
    name: '缓存30分钟',
    contextTier: '≤272K',
    cacheWriteRatio: 1,
    unitPriceCnyPerM: 2,
  };
  const short12h = {
    id: 'short-default',
    name: '缓存12小时',
    contextTier: '≤272K',
    cacheWriteRatio: 0.5,
    unitPriceCnyPerM: 3,
  };
  const long12h = {
    id: 'z-long',
    name: '缓存12小时',
    contextTier: '>272K',
    cacheWriteRatio: 0.5,
    unitPriceCnyPerM: 6,
  };
  const long30m = {
    id: 'a-long',
    name: '缓存30分钟',
    contextTier: '>272K',
    cacheWriteRatio: 1,
    unitPriceCnyPerM: 4,
  };
  const model = officialModel([short30m, short12h, long12h, long30m], short12h.id);
  assert.equal(EntityData.officialReferenceTier(model), short12h);
  assert.equal(EntityData.officialReferenceTier(model, { contextTier: '≤272K' }), short12h);
  assert.equal(EntityData.officialReferenceTier(model, { contextTier: '>272K' }), long12h);
  assert.equal(EntityData.officialReferenceTier(officialModel([short30m], 'missing')), null);
  assert.equal(EntityData.officialReferenceTier({ officialPricing: null }), null);
  assert.equal(
    EntityData.officialReferenceUnitPrice(officialModel([{ ...short30m, unitPriceCnyPerM: null }])),
    null
  );

  const context = fixture();
  context.modelBySlug.get('model-a').officialPricing = model.officialPricing;
  const relation = context.planModels[0];
  relation.contextTier = '>272K';
  const point = EntityData.buildComparisonPoints(context, 6.8, { includeUnknown: true })[0];
  assert.equal(point.officialUnitPriceCnyPerM, long12h.unitPriceCnyPerM);
  assert.equal(point.officialPricingTier, long12h);
});

test('real official references distinguish DeepSeek valley, GPT long context and Kimi highspeed', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const docs = ['platforms', 'plans', 'models'].map((name) =>
    JSON.parse(fs.readFileSync(path.join(__dirname, '..', `${name}.json`), 'utf8'))
  );
  const context = EntityData.buildContext(...docs);
  const deepseek = context.modelBySlug.get('deepseek-v4-1-flash-1214');
  const valley = EntityData.officialReferenceTier(deepseek, { timeTier: '谷' });
  assert.equal(valley.timeTier, '谷');
  const points = EntityData.buildComparisonPoints(context, 6.8, {
    includeUnknown: true,
    priceBasis: 'firstMonth',
  });
  const go = points.find((point) => point.slug === 'opencode-go--deepseek-v4-1-flash--gu');
  assert.equal(go.officialUnitPriceCnyPerM, valley.unitPriceCnyPerM);
  assert.equal(EntityData.comparisonValueMultiple(go).toFixed(2), '9.80');
  const official = points.find(
    (point) =>
      point.platformSlug === 'deepseek-official' &&
      point.modelSlug === deepseek.slug &&
      point.timeTier === '谷' &&
      !point.serviceTier
  );
  assert.ok(official);
  assert.ok(Math.abs(EntityData.comparisonValueMultiple(official) - 1) < 1e-10);
  const gpt = EntityData.officialReferenceTier(context.modelBySlug.get('gpt-6-1-sol'), {
    contextTier: '>272K',
  });
  assert.equal(gpt.contextTier, '>272K');
  assert.equal(gpt.name, '缓存30分钟');
  const kimi = EntityData.officialReferenceTier(context.modelBySlug.get('kimi-k3-1-pro'), {
    serviceTier: '高速',
  });
  assert.equal(kimi.serviceTier, '高速');
  for (const [modelSlug, contextTier] of [
    ['claude-haiku-5-5', '>100K'],
    ['gpt-6-luna', '>272K'],
    ['gpt-5-6-luna', '>272K'],
    ['grok-4-7', '>200K'],
    ['qwen-3-7-plus', '>256K'],
  ]) {
    const point = points.find((row) => row.slug === `opencode-go--${modelSlug}`);
    assert.equal(point.contextTier, contextTier);
    const tier = EntityData.officialReferenceTier(context.modelBySlug.get(modelSlug), {
      contextTier,
    });
    assert.ok(tier, modelSlug);
    assert.equal(point.officialUnitPriceCnyPerM, tier.unitPriceCnyPerM);
  }
  const grokShort = points.find((row) => row.slug === 'opencode-go--grok-4-7--ctx-200k');
  assert.ok(grokShort);
  const grokTier = EntityData.officialReferenceTier(context.modelBySlug.get('grok-4-7'), grokShort);
  assert.equal(grokTier.contextTier, '≤199.999K');
  assert.equal(grokShort.officialUnitPriceCnyPerM, grokTier.unitPriceCnyPerM);
  assert.ok(grokShort.officialMonthlyValue > 0);
});

test('nested public plans unfold parent identities without changing the document', () => {
  const platforms = { schemaVersion: 1, platforms: [{ slug: 'platform-a' }] };
  const models = { schemaVersion: 1, models: [{ slug: 'model-a' }] };
  const doc = {
    schemaVersion: 3,
    workload: { tokensPerRequest: 120000 },
    plans: [
      { slug: 'empty', platformSlug: 'platform-a', planModels: [] },
      {
        slug: 'plan-a',
        platformSlug: 'platform-a',
        planModels: [
          { slug: 'stable', modelSlug: 'model-a', timeTier: '峰', usage: { monthlyTokenInM: 0 } },
          {
            slug: 'unknown',
            modelSlug: 'model-a',
            timeTier: '谷',
            usage: { monthlyTokenInM: 'unknown' },
          },
        ],
      },
    ],
  };
  const before = JSON.stringify(doc);
  const c = EntityData.buildContext(platforms, doc, models);
  assert.deepEqual(
    c.plans.map((p) => p.slug),
    ['empty', 'plan-a']
  );
  assert.deepEqual(c.relationsByPlanSlug.get('empty') || [], []);
  assert.deepEqual(
    c.relationsByPlanSlug.get('plan-a').map((r) => r.slug),
    ['stable', 'unknown']
  );
  assert.ok(c.planModels.every((r) => r.planSlug === 'plan-a'));
  assert.ok(c.plans.every((p) => !Object.hasOwn(p, 'planModels')));
  assert.deepEqual(c.workload, doc.workload);
  assert.equal(JSON.stringify(doc), before);
  const conflict = structuredClone(doc);
  conflict.plans[1].planModels[0].planSlug = 'wrong';
  assert.throws(() => EntityData.buildContext(platforms, conflict, models), /planSlug/);
  assert.throws(
    () => EntityData.buildContext(platforms, { ...doc, schemaVersion: 1 }, models),
    /schemaVersion/
  );
  assert.throws(
    () => EntityData.buildContext(platforms, { ...doc, schemaVersion: 2 }, models),
    /schemaVersion/
  );
  const missing = structuredClone(doc);
  delete missing.plans[0].planModels;
  assert.throws(() => EntityData.buildContext(platforms, missing, models), /planModels/);
});

test('inventory ignores every billing tier while detailed rows retain all variants', () => {
  const context = fixture();
  const plan = context.plans[0];
  plan.billingMode = 'payg';
  const relations = ['谷', '峰'].map((timeTier, i) => ({
    slug: `variant-${i}`,
    planSlug: plan.slug,
    modelSlug: 'model-a',
    timeTier,
    contextTier: '≤256K',
    serviceTier: '高速',
    usage: { unitPriceCnyPerM: i + 1 },
  }));
  context.planModels = relations;
  context.relationsByPlanSlug.set(plan.slug, relations);
  assert.deepEqual(EntityData.platformModels(context, plan.platformSlug), [
    { slug: 'model-a', name: 'Model A' },
  ]);
  assert.deepEqual(EntityData.buildPlanCatalog(context)[0].modelLabels, ['Model A']);
  const rows = EntityData.buildApiPricingGroups(context, plan.platformSlug)[0].rows;
  assert.equal(rows.length, 2);
  assert.equal(rows[0].modelName, 'Model A');
  assert.equal(rows[0].tierLabel, '[高速] [≤256K] [峰]');
  assert.equal(rows[1].relationLabel, 'Model A [高速] [≤256K] [谷]');
  assert.equal(EntityData.buildComparisonPoints(context, 7).length, 2);
  const point = EntityData.buildComparisonPoints(context, 7)[0];
  assert.equal(point.timeTier, '谷');
  assert.equal(point.contextTier, '≤256K');
  assert.equal(point.serviceTier, '高速');
  plan.planStatus = 'delisted';
  assert.deepEqual(EntityData.platformModels(context, plan.platformSlug), []);
});

test('real catalogs keep bare identities and API platform cards do not duplicate peak rows', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const docs = ['platforms', 'plans', 'models'].map((name) =>
    JSON.parse(fs.readFileSync(path.join(__dirname, '..', `${name}.json`), 'utf8'))
  );
  const context = EntityData.buildContext(...docs);
  for (const plan of EntityData.buildPlanCatalog(context)) {
    assert.deepEqual(
      plan.modelLabels,
      plan.supportedModels.map((model) => context.modelBySlug.get(model.slug).name)
    );
    assert.equal(
      new Set(plan.supportedModels.map((model) => model.slug)).size,
      plan.supportedModels.length
    );
  }
  const models = EntityData.platformModels(context, 'deepseek-official');
  assert.ok(models.length > 0);
  const html = require('./platform-catalog.js').buildPlatformCardHtml(
    context.platformBySlug.get('deepseek-official'),
    [],
    { hasApiPlan: true, supportedModels: models }
  );
  assert.ok(!html.includes('[谷]'));
  assert.ok(!html.includes('[峰]'));
  assert.ok(
    EntityData.buildApiPricingGroups(context, 'deepseek-official')
      .flatMap((group) => group.rows)
      .some((row) => row.tierLabel.includes('[峰]'))
  );
});

test('header counts use non-delisted platforms, active subscriptions and model identities', () => {
  const context = fixture();
  context.platforms.push({ slug: 'retired', platformStatus: 'delisted' });
  context.plans.push(
    {
      slug: 'old',
      platformSlug: 'platform-a',
      billingMode: 'subscription',
      planStatus: 'delisted',
    },
    { slug: 'api', platformSlug: 'platform-a', billingMode: 'payg' },
    { slug: 'extra', platformSlug: 'platform-a', billingMode: 'subscription' }
  );
  assert.deepEqual(EntityData.catalogCounts(context), { platforms: 1, plans: 2, models: 2 });
  assert.equal(
    EntityData.headerSubtitle(context, '31 大平台 介绍'),
    '1 大平台 · 2 个在售套餐 · 2 个模型<br>介绍'
  );
  assert.equal(EntityData.headerSubtitle(null, '介绍'), '介绍');
  context.models.push({ slug: 'model-c' });
  assert.equal(EntityData.catalogCounts(context).models, 3);
});

test('catalogues retain historical platforms and both billing modes for callers to filter', () => {
  const context = fixture();
  context.platforms.push({ slug: 'retired', platformStatus: 'delisted' });
  context.plans.push({ slug: 'api', platformSlug: 'platform-a', billingMode: 'payg' });
  assert.deepEqual(
    EntityData.listPlatforms(context).map((p) => p.slug),
    ['platform-a', 'retired']
  );
  assert.deepEqual(
    EntityData.buildPlanCatalog(context).map((p) => p.slug),
    ['plan-a', 'api']
  );
});

function fixture() {
  return fixtureContext(
    { schemaVersion: 1, platforms: [{ slug: 'platform-a', name: '平台A' }] },
    {
      schemaVersion: 1,
      plans: [
        {
          slug: 'plan-a',
          platformSlug: 'platform-a',
          name: 'Pro',
          billingMode: 'subscription',
          monthlyPrice: 10,
          firstMonthPrice: 10,
          currency: '$',
        },
      ],
    },
    {
      schemaVersion: 1,
      models: [
        {
          slug: 'model-a',
          name: 'Model A',
          multimodal: false,
          scores: {
            artificialAnalysis: {
              score: 10,
              scoreExact: 10.2,
              modelSlug: 'internal-source-key',
              sourceUrl: 'https://example.com',
            },
          },
        },
        { slug: 'model-b', name: 'Model B', multimodal: false, scores: {} },
      ],
    },
    {
      schemaVersion: 1,
      planModels: [
        {
          slug: 'plan-a--model-a--gu',
          planSlug: 'plan-a',
          modelSlug: 'model-a',
          timeTier: '谷',
          contextTier: null,
          serviceTier: null,
          usage: { monthlyTokenInM: 100, unitPriceCnyPerM: 0.68 },
          note: null,
        },
        {
          slug: 'plan-a--model-b--ctx-256k',
          planSlug: 'plan-a',
          modelSlug: 'model-b',
          timeTier: null,
          contextTier: '≤256K',
          serviceTier: null,
          usage: {},
          note: null,
        },
        {
          slug: 'plan-a--model-a',
          planSlug: 'plan-a',
          modelSlug: 'model-a',
          timeTier: null,
          contextTier: null,
          serviceTier: null,
          usage: {},
          note: null,
        },
      ],
    }
  );
}

test('builds explicit catalog presentation fields from slug joins', () => {
  const plan = EntityData.buildPlanCatalog(fixture())[0];
  assert.equal(plan.platformName, '平台A');
  assert.equal(plan.name, 'Pro');
  assert.deepEqual(plan.modelLabels, ['Model A', 'Model B']);
  assert.deepEqual(
    plan.supportedModels.map((model) => model.slug),
    ['model-a', 'model-b']
  );
});

test('builds comparison points without name-based joins', () => {
  const point = EntityData.buildComparisonPoints(fixture(), 6.8)[0];
  assert.equal(point.platformSlug, 'platform-a');
  assert.equal(point.planSlug, 'plan-a');
  assert.equal(point.modelSlug, 'model-a');
  assert.equal(point.platformName, '平台A');
  assert.equal(point.planName, 'Pro');
  const context = fixture();
  context.plans[0].name = '套餐正式名称';
  assert.equal(EntityData.buildComparisonPoints(context, 6.8)[0].planName, '套餐正式名称');
  assert.equal(point.billingMode, 'subscription');
  assert.equal(point.monthlyFeeCny, 68);
  assert.deepEqual(point.scores, {
    artificialAnalysis: { score: 10, scoreExact: 10.2, sourceUrl: 'https://example.com' },
  });
});

test('builds API pricing groups and keeps raw input cache output prices', () => {
  const context = fixtureContext(
    { schemaVersion: 1, platforms: [{ slug: 'platform-a', name: '平台A' }] },
    {
      schemaVersion: 1,
      plans: [
        {
          slug: 'platform-a-api',
          platformSlug: 'platform-a',
          name: '按量 API',
          billingMode: 'payg',
          note: '活动说明',
        },
      ],
    },
    { schemaVersion: 1, models: [{ slug: 'model-a', name: 'Model A', multimodal: false }] },
    {
      schemaVersion: 1,
      planModels: [
        {
          slug: 'platform-a-api--model-a--feng',
          planSlug: 'platform-a-api',
          modelSlug: 'model-a',
          timeTier: '峰',
          contextTier: null,
          serviceTier: null,
          method: 'calculated',
          usage: { unitPriceCnyPerM: 0.25 },
          pricing: { currency: '¥', inputPerM: 1, cachePerM: 0.1, outputPerM: 2 },
          note: '高峰价格',
        },
      ],
    }
  );
  const groups = EntityData.buildApiPricingGroups(context, 'platform-a');
  assert.equal(groups.length, 1);
  assert.equal(groups[0].planSlug, 'platform-a-api');
  assert.equal(groups[0].planNote, '活动说明');
  assert.deepEqual(groups[0].rows[0], {
    slug: 'platform-a-api--model-a--feng',
    modelSlug: 'model-a',
    modelName: 'Model A',
    tierLabel: '[峰]',
    relationLabel: 'Model A [峰]',
    method: 'calculated',
    currency: '¥',
    inputPerM: 1,
    cachePerM: 0.1,
    outputPerM: 2,
    unitPriceCnyPerM: 0.25,
    note: '高峰价格',
  });
  const point = EntityData.buildComparisonPoints(context, 6.8)[0];
  assert.equal(point.billingMode, 'payg');
  assert.deepEqual(point.apiPricing, {
    currency: '¥',
    inputPerM: 1,
    cachePerM: 0.1,
    outputPerM: 2,
  });
  context.planModels[0].pricing.cacheWritePerM = 0;
  assert.equal(
    EntityData.buildApiPricingGroups(context, 'platform-a')[0].rows[0].cacheWritePerM,
    0
  );
  assert.equal(EntityData.buildComparisonPoints(context, 6.8)[0].apiPricing.cacheWritePerM, 0);
});

test('comparison fees use generated first-month prices, preserving zero and unavailable prices', () => {
  const context = fixture(),
    plan = context.plans[0];
  for (const [first, expected] of [
    [5, 34],
    [0, 0],
    ['不适用', null],
  ]) {
    plan.firstMonthPrice = first;
    const point = EntityData.buildComparisonPoints(context, 6.8, { includeUnknown: true })[0];
    assert.equal(point.monthlyFeeCny, expected);
    assert.equal(point.originalMonthlyFee, first === '不适用' ? null : first);
    assert.equal(point.unitPriceCnyPerM, 0.68);
    assert.equal(plan.monthlyPrice, 10);
  }
});
