const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('./pricing-directory.js');
const E = require('./entity-data.js');
const M = require('./model-comparison-core.js');

test('无额外后缀优先于更便宜的服务档，保留峰谷、上下文、套餐、平台和模型边界', () => {
  const point = {
    platformSlug: 'vendor',
    planSlug: 'plan',
    modelSlug: 'model',
    timeTier: '谷',
    contextTier: '≤256K',
    serviceTier: null,
    slug: 'ordinary',
    unitPriceCnyPerM: 1,
    monthlyTokenInM: 10,
    relationLabel: '模型 [谷]',
    note: '普通档限制',
  };
  const contributor = {
    ...point,
    slug: 'contributor',
    serviceTier: 'Contributor',
    unitPriceCnyPerM: 0.12345678,
    monthlyTokenInM: 80,
    relationLabel: '模型 [Contributor] [谷]',
    note: '需同意数据使用',
  };
  const boundaries = [
    { timeTier: '峰' },
    { contextTier: '>256K' },
    { planSlug: 'other-plan' },
    { platformSlug: 'other-vendor' },
    { modelSlug: 'other-model' },
  ].map((change, index) => ({ ...point, ...change, slug: 'boundary-' + index }));
  const points = [point, contributor, ...boundaries];
  const before = structuredClone(points);
  assert.deepEqual(M.preferredServiceRows(points), [point, ...boundaries]);
  assert.equal(M.preferredServiceRows(points)[0], point);
  assert.deepEqual(M.preferredServiceRows([contributor]), [contributor]);
  assert.deepEqual(points, before);
  assert.deepEqual(M.preferredServiceRows(points, ['contributor']), points);
});

test('多个无额外后缀候选或完全没有时再取最低价，零和未知保留原义，同价稳定选择', () => {
  const row = (slug, price, serviceTier = 'Fast') => ({
    slug,
    platformSlug: 'v',
    planSlug: 'p',
    modelSlug: 'm',
    serviceTier,
    unitPriceCnyPerM: price,
  });
  const unknown = row('unknown', null);
  const zero = row('free', 0, 'Free');
  const ordinary = row('ordinary', 0.100000001, null);
  const fast = row('fast', 0.100000002);
  assert.deepEqual(M.preferredServiceRows([unknown, fast, ordinary, zero]), [ordinary]);
  assert.deepEqual(M.preferredServiceRows([unknown, fast, zero]), [zero]);
  assert.deepEqual(M.preferredServiceRows([unknown, fast, ordinary]), [ordinary]);
  assert.deepEqual(M.preferredServiceRows([row('base-high', 2, null), fast, ordinary]), [ordinary]);
  assert.deepEqual(M.preferredServiceRows([ordinary, row('base-free', 0, null)]).map(p => p.slug), ['base-free']);
  assert.deepEqual(M.preferredServiceRows([row('base-unknown', null, null), fast]).map(p => p.slug), ['base-unknown']);
  assert.deepEqual(M.preferredServiceRows([row('default', 1, '默认路由'), row('economy', 0.5, 'Economy')]).map(p => p.slug), ['economy']);
  assert.deepEqual(M.preferredServiceRows([row('standard-route', 0, '标准路由'), ordinary]), [ordinary]);
  assert.deepEqual(
    M.preferredServiceRows([row('fast', 1), row('standard', 1, null)]).map((p) => p.slug),
    ['standard']
  );
  assert.deepEqual(
    M.preferredServiceRows([row('a', 1), row('b', 1)]).map((p) => p.slug),
    ['a']
  );
  assert.deepEqual(M.preferredServiceRows([row('a', 1, null), row('b', 1, null)]).map(p => p.slug), ['a']);
  for (const invalid of [null, undefined, NaN, Infinity, -1, false, '']) {
    assert.deepEqual(M.preferredServiceRows([row('invalid', invalid, null), ordinary]), [ordinary]);
    assert.deepEqual(M.preferredServiceRows([row('invalid', invalid), fast]), [fast]);
  }
  assert.deepEqual(
    M.preferredServiceRows([unknown, row('ordinary', null, null)]).map((p) => p.slug),
    ['ordinary']
  );
});

test('明细在搜索后优先无额外后缀，置顶和明确定位仍能显示指定原记录', () => {
  const ordinary = {
    slug: 'ordinary',
    platformSlug: 'v',
    planSlug: 'p',
    modelSlug: 'm',
    platformName: '平台',
    planName: '套餐',
    modelName: '模型',
    relationLabel: '模型',
    serviceTier: null,
    unitPriceCnyPerM: 1,
  };
  const fast = {
    ...ordinary,
    slug: 'fast',
    serviceTier: 'Fast',
    relationLabel: '模型 [Fast]',
    unitPriceCnyPerM: 2,
  };
  const points = [ordinary, fast],
    sort = { key: 'unitPriceCnyPerM', direction: 'asc' };
  const select = (matched, pins = [], options) =>
    D.tableRows(matched, points, pins, M.sortComparisonRows, sort, options);
  assert.deepEqual(select(points), [ordinary]);
  assert.deepEqual(select(D.search(points, 'Fast')), [fast]);
  assert.deepEqual(select(D.search(points, 'Fast'), ['ordinary']), [ordinary, fast]);
  assert.deepEqual(select(D.search(points, 'Fast'), ['fast']), [fast]);
  assert.deepEqual(select(points, ['fast']), [fast, ordinary]);
  assert.deepEqual(select(points, [], { retainSlugs: ['fast'] }), points);
  assert.deepEqual(select([], [], { retainSlugs: ['fast'] }), []);
});

test('只有显式启用的精选表合并服务档，静态价格页与浏览器口径一致', () => {
  const group = { id: 'test', title: '测试', kind: 'multi', modelSlugs: ['m'] };
  const ordinary = {
    slug: 'ordinary',
    platformSlug: 'v',
    planSlug: 'p',
    modelSlug: 'm',
    modelName: '模型',
    platformName: '平台',
    planName: '套餐',
    relationLabel: '模型',
    billingMode: 'subscription',
    planStatus: 'open',
    unitPriceCnyPerM: 1,
  };
  const fast = {
    ...ordinary,
    slug: 'fast',
    serviceTier: 'Fast',
    relationLabel: '模型 [Fast]',
    unitPriceCnyPerM: 2,
  };
  const html = (options) =>
    M.presetComparisonTableHtml(group, [ordinary, fast], 'M', 'all', options);
  assert.match(html(), /共 2 条/);
  assert.match(html({ dedupeServiceTiers: true }), /共 1 条/);
  assert.doesNotMatch(html({ dedupeServiceTiers: true }), /data-point-id="fast"/);
  const fs = require('node:fs'),
    path = require('node:path');
  const read = (name) =>
    JSON.parse(fs.readFileSync(path.join(__dirname, '..', name + '.json'), 'utf8'));
  const context = E.buildContext(read('platforms'), read('plans'), read('models'));
  const config = read('config'),
    preset = read('featured-catalog');
  context.modelGroups = preset.groups;
  context.featuredPlatformSlugs = preset.platformSlugs;
  const snapshots = require('../../scripts/codingplan/tool-snapshots.js');
  const filters = require('./filter-state.js');
  const points = E.buildComparisonPoints(context, config.usdToCnyRate, {
    includeUnknown: true,
    priceBasis: 'firstMonth',
  });
  const matched = filters.filterPoints(points, filters.createPricingDefaultState(context, config), {
    context,
    usdToCnyRate: config.usdToCnyRate,
  });
  assert.deepEqual(
    snapshots.pricingSelection(context, config).matched,
    M.preferredServiceRows(matched)
  );
  const featured = require('./featured-catalog.js').points(context, config);
  const expected = preset.groups.map(
    (g) =>
      M.groupPresetSubscriptionRows(
        M.preferredServiceRows(
          M.buildPresetComparisonRows(featured, g, 'featured', preset.platformSlugs)
        )
      ).length
  );
  assert.deepEqual(
    [...snapshots.presetHtml(context, config, preset).matchAll(/共 (\d+) 条/g)].map((m) =>
      Number(m[1])
    ),
    expected
  );
});

test('首月综合单价按售价比例换算，原始精度、常规月费与额度不变', () => {
  const context = { planBySlug: new Map([['p', { monthlyPrice: 100, firstMonthPrice: 25 }]]) };
  const points = [
    {
      slug: 'r',
      planSlug: 'p',
      billingMode: 'subscription',
      monthlyFeeCny: 680,
      unitPriceCnyPerM: 0.234567,
      monthlyTokenInM: 2900,
    },
  ];
  const before = structuredClone(points),
    first = E.withComparisonPriceBasis(points, context, 'firstMonth');
  assert.ok(Math.abs(first[0].unitPriceCnyPerM - 0.234567 / 4) < 1e-14);
  assert.equal(first[0].monthlyFeeCny, 680);
  assert.equal(first[0].monthlyTokenInM, 2900);
  assert.deepEqual(points, before);
  const monthly = E.withComparisonPriceBasis(points, context, 'monthly');
  assert.equal(monthly[0].unitPriceCnyPerM, points[0].unitPriceCnyPerM);
  assert.equal(monthly[0].monthlyFeeCny, 680);
  assert.deepEqual(points, before);
});

test('首月缺省回退、真实零、未知月价及 API 不相互混淆', () => {
  const plans = [
    ['missing', { monthlyPrice: 100, firstMonthPrice: '-' }],
    ['free', { monthlyPrice: 100, firstMonthPrice: 0 }],
    ['unknown', { firstMonthPrice: 5 }],
    ['zero', { monthlyPrice: 0, firstMonthPrice: 0 }],
  ];
  const context = { planBySlug: new Map(plans) };
  const points = plans.map(([slug]) => ({
    slug,
    planSlug: slug,
    billingMode: 'subscription',
    unitPriceCnyPerM: slug === 'zero' ? 0 : 1,
  }));
  points.push({
    slug: 'api',
    billingMode: 'payg',
    unitPriceCnyPerM: 5,
    apiPricing: { inputPerM: 6 },
  });
  points.push({
    slug: 'unknownUsage',
    planSlug: 'free',
    billingMode: 'subscription',
    unitPriceCnyPerM: null,
  });
  const first = E.withComparisonPriceBasis(points, context, 'firstMonth');
  assert.equal(first[0], points[0]);
  assert.equal(first[1].unitPriceCnyPerM, 0);
  assert.equal(first[2].unitPriceCnyPerM, null);
  assert.equal(first[3].unitPriceCnyPerM, 0);
  assert.equal(first[4], points[4]);
  assert.equal(first[5].unitPriceCnyPerM, null);
  const free = { ...first[1], scores: { artificialAnalysis: { scoreExact: 30 } } };
  assert.deepEqual(M.buildIntelligenceChartPoints([free], 'artificialAnalysis', 'log'), []);
  assert.deepEqual(M.buildIntelligenceChartPoints([free], 'artificialAnalysis', 'value'), [free]);
});

test('明细置顶去重并保留非匹配记录，只改变表格，未知排序仍最后', () => {
  const points = [
    { slug: 'a', platformName: '平台', planName: '套餐', modelName: '模型', unitPriceCnyPerM: 1 },
    { slug: 'b', platformName: '其他', unitPriceCnyPerM: 2 },
    { slug: 'c', unitPriceCnyPerM: null },
  ];
  assert.deepEqual(D.sanitizePins(['b', 'missing', 'b', 7], points), ['b']);
  const matched = D.search(points, '套餐');
  assert.deepEqual(matched, [points[0]]);
  assert.deepEqual(
    D.tableRows(matched, points, ['b'], M.sortComparisonRows, {
      key: 'unitPriceCnyPerM',
      direction: 'asc',
    }).map((x) => x.slug),
    ['b', 'a']
  );
  assert.deepEqual(matched, [points[0]]);
  let sort = { key: 'unitPriceCnyPerM', direction: 'asc' };
  sort = D.cycleSort(sort, 'model');
  assert.deepEqual(sort, { key: 'model', direction: 'asc' });
  sort = D.cycleSort(sort, 'model');
  assert.deepEqual(sort, { key: 'model', direction: 'desc' });
  sort = D.cycleSort(sort, 'model');
  assert.deepEqual(sort, { key: 'unitPriceCnyPerM', direction: 'asc' });
  assert.deepEqual(D.readPins({ getItem: () => '{bad' }, points), []);
});

test('已下架明细无开通链接，提示展示状态和首月价格，评分保留原分数', () => {
  const point = {
    slug: 'retired',
    platformName: '平台',
    planName: '套餐',
    relationLabel: '模型',
    billingMode: 'subscription',
    planStatus: 'delisted',
    actionUrl: 'https://example.com',
    unitPriceCnyPerM: 1,
    unitPriceBasis: 'firstMonth',
    firstMonthPrice: 10,
    monthlyFeeCny: 10,
    scores: { artificialAnalysis: { score: 42 } },
  };
  const row = M.comparisonTableRowHtml(point, 'M', { compactIdentity: true, pinned: true });
  assert.match(row, /已下架/);
  assert.doesNotMatch(row, /<a /);
  assert.match(row, /data-price-pin="retired"/);
  assert.match(row, /is-pinned/);
  assert.match(row, />42\.0</);
  assert.equal((row.match(/<td\b/g) || []).length, M.comparisonTableColumns(true).length);
  const tooltip = M.tooltipHtml(point, 'artificialAnalysis', 'vendor', 'M');
  assert.match(tooltip, /已下架/);
  assert.match(tooltip, /首月价格：¥10 \/ 首月/);
  assert.equal((tooltip.match(/首月价格：/g) || []).length, 1);
});

test('分页只限制明细DOM，完整结果不丢失，置顶在每页保留且边界安全', () => {
  const rows = Array.from({ length: 453 }, (_, index) => ({ slug: String(index) })),
    pins = ['400'];
  const all = new Set();
  for (let index = 0; index < 3; index++) {
    const page = D.paginate(rows, pins, index);
    assert.equal(page.pages, 3);
    assert.equal(page.page, index);
    assert.equal(page.rows[0].slug, '400');
    assert.ok(page.rows.length <= 201);
    page.rows.forEach((row) => all.add(row.slug));
  }
  assert.equal(all.size, rows.length);
  assert.equal(D.paginate(rows, pins, 99).page, 2);
  const located = D.paginate(rows, pins, 0, { size: 50, locateSlug: '451' });
  assert.equal(located.page, 9);
  assert.deepEqual(
    located.rows.map((row) => row.slug),
    ['400', '451', '452']
  );
  assert.equal(D.paginate(rows, pins, 1, { locateSlug: '400' }).page, 1);
  assert.equal(D.paginate(rows, pins, 1, { locateSlug: 'missing' }).page, 1);
  assert.deepEqual(D.paginate([], [], 0), { page: 0, pages: 1, rows: [] });
});

test('单模型报价按全量匹配平台去重，定位忽略额外置顶、保留排序并跨页', () => {
  const origin = 'https://example.org';
  assert.equal(D.sourcePlatform(origin + '/platforms/b/?foo=1', origin), 'b');
  assert.equal(D.sourcePlatform('https://external.org/platforms/b/', origin), null);
  assert.equal(D.sourcePlatform(origin + '/platforms/', origin), null);
  const rows = ['a', 'a', 'b', 'b'].map((platformSlug, i) => ({ platformSlug, slug: String(i) }));
  const sorted = [{ platformSlug: 'c', slug: 'other' }, ...rows];
  const result = D.quoteSummary(['model'], rows, sorted, 'b');
  assert.equal(result.count, 2);
  assert.equal(result.target.slug, '2');
  assert.equal(D.paginate(sorted, ['other'], 0, { size: 2, locateSlug: result.target.slug }).page, 1);
  assert.equal(D.quoteSummary(['model'], rows, sorted, 'c').target, undefined);
  assert.equal(D.quoteSummary(['a', 'b'], rows, sorted, 'b'), null);
  assert.equal(D.quoteSummary(['a'], [], sorted, 'b'), null);
});
