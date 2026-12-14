const test = require('node:test');
const assert = require('node:assert/strict');
const Offers = require('./offer-results.js');
const Cards = require('./platform-catalog.js');
test('默认优先四个不同平台，不足时同平台补满四个，保留原排序且不修改输入', () => {
  for (const [platforms, expected] of [
    [[], []],
    [['a'], [0]],
    [
      ['a', 'a'],
      [0, 1],
    ],
    [
      ['a', 'b'],
      [0, 1],
    ],
    [['a', 'a', 'a', 'a', 'a'], [0, 1, 2, 3]],
    [['a', 'a', 'a', 'b', 'c'], [0, 1, 3, 4]],
    [['a', 'b', 'a', 'c', 'd'], [0, 1, 3, 4]],
  ]) {
    const candidates = platforms.map((slug, index) => ({ id: String(index), platform: { slug } }));
    const before = JSON.stringify(candidates);
    assert.deepEqual(
      Offers.initialOffers(candidates).map((item) => Number(item.id)),
      expected
    );
    assert.equal(JSON.stringify(candidates), before);
  }
});
function offer(overrides = {}) {
  return {
    id: 'test-offer',
    platform: {
      slug: 'test-platform',
      name: '平台',
      action: 'https://example.com/platform',
      platformStatus: 'open',
      supportsHarnessApi: true,
    },
    plan: {
      slug: 'test-plan',
      name: '套餐',
      action: 'https://example.com/plan',
      billingMode: 'subscription',
      firstMonthPrice: 20,
      monthlyPrice: 20,
      currency: '$',
    },
    models: [
      { slug: 'one', name: '模型一' },
      { slug: 'two', name: '模型二' },
    ],
    rows: [
      { slug: 'one-tier', modelSlug: 'one', usage: { monthlyTokenInM: 0, unitPriceCnyPerM: 0 } },
      {
        slug: 'two-tier',
        modelSlug: 'two',
        usage: { monthlyTokenInM: 'unknown', unitPriceCnyPerM: null },
      },
    ],
    cost: 136,
    reasons: [],
    cautions: [],
    ...overrides,
  };
}
test('匹配模型标签和明细统一头部在前，档位保序且不改变候选输入', () => {
  const item = offer();
  item.rows.push({ ...item.rows[0], slug: 'one-extra' });
  const before = JSON.stringify(item);
  const groups = [
    { id: 'high-volume-models', modelSlugs: ['one'] },
    { id: 'sota-models', modelSlugs: ['two'] },
  ];
  const html = Offers.card(item, { tokenUnit: 'yi' }, groups);
  const tags = html.match(/class="ui-model-tags[\s\S]*?<\/div>/)[0];
  assert.ok(tags.indexOf('模型二') < tags.indexOf('模型一'));
  const table = html.match(/<tbody>([\s\S]*?)<\/tbody>/)[1];
  assert.deepEqual(
    [...table.matchAll(/<th scope="row">([^<]+)/g)].map((match) => match[1]),
    ['模型二', '模型一', '模型一']
  );
  assert.equal(JSON.stringify(item), before);
});

test('套餐导航遵守购买状态和安全地址，复用平台外链图标', () => {
  const item = offer(),
    html = Offers.card(item, { tokenUnit: 'yi' });
  assert.ok(html.includes(Cards.EXTERNAL_LINK_ICON));
  assert.match(html, /class="offer-open-link" href="https:\/\/example.com\/plan"/);
  for (const plan of [
    { ...item.plan, planStatus: 'delisted' },
    { ...item.plan, planStatus: 'restricted' },
    { ...item.plan, action: 'javascript:alert(1)' },
  ])
    assert.doesNotMatch(
      Offers.card({ ...item, plan }, { tokenUnit: 'yi' }),
      /class="offer-open-link" href=/
    );
  assert.doesNotMatch(
    Offers.card(
      { ...item, platform: { ...item.platform, platformStatus: 'restricted' } },
      { tokenUnit: 'yi' }
    ),
    /class="offer-open-link" href=/
  );
  assert.match(
    Offers.card({ ...item, plan: { ...item.plan, planStatus: 'restricted' } }, { tokenUnit: 'yi' }),
    />购买受限<\/span>/
  );
  assert.match(
    Offers.card({ ...item, plan: { ...item.plan, action: null } }, { tokenUnit: 'yi' }),
    /class="offer-open-link" href="https:\/\/example.com\/platform"/
  );
});
test('订阅价格与额度摘要收敛，套餐链接不限定第一个模型', () => {
  const html = Offers.card(offer(), { tokenUnit: 'yi' });
  assert.match(html, /rec-price.*¥136.*\/ 首月/);
  assert.match(html, /offer-original-price[^>]*>\$20 \/ 首月/);
  assert.doesNotMatch(html, /原价 |约等于|≈|查看开通|查看 2 个模型/);
  assert.match(html, /offer-summary-label">月额度 <\/span><span class="offer-summary-value">0 亿/);
  assert.doesNotMatch(html, /月额度参考|部分模型未知/);
  assert.match(html, /额度未知/);
  assert.match(html, />¥0<\/td>/);
  assert.match(html, /单价未知/);
  assert.match(html, /\/pricing\/\?platform=test-platform&amp;plan=test-plan/);
  assert.doesNotMatch(html, /&model=|&relation=/);
  assert.match(html, /aria-haspopup="dialog"/);
});
test('价格锚点卡片使用真实匹配理由，常规月价保留原币且不推断优惠期限', () => {
  const item = offer({
    plan: { slug: 'sale', name: 'Plus', billingMode: 'subscription', currency: '$',
      firstMonthPrice: 10, monthlyPrice: 20, action: 'https://example.com/plan' },
    reasons: ['最高 AA 分 50：模型一', '支持 2 个所选型号'],
    cautions: ['网络或支付需要境外条件'],
  });
  const before = JSON.stringify(item);
  const html = Offers.card(item, { tokenUnit: 'yi' });
  assert.match(html, /平台 Plus/);
  assert.match(html, /offer-reasons[\s\S]*支持 2 个所选型号/);
  assert.match(html, /offer-price-note">常规月价 \$20/);
  assert.match(html, /offer-reasons[\s\S]*网络或支付需要境外条件/);
  assert.match(html, /aria-haspopup="dialog"[^>]*>额度与限制/);
  assert.match(html, /rec-buy[^>]*href="https:\/\/example.com\/plan"/);
  assert.doesNotMatch(html, /第.*月|前两月/);
  const restricted = Offers.card({ ...item, plan: { ...item.plan, planStatus: 'restricted' } },
    { tokenUnit: 'yi' });
  assert.doesNotMatch(restricted, /rec-buy/);
  assert.equal(JSON.stringify(item), before);
});
test('完整模型标签在额度明细中展示，不再嵌套第二层名单折叠', () => {
  const item = offer({
    models: Array.from({ length: 5 }, (_, i) => ({ slug: 'm' + i, name: '模型' + i })),
  });
  const html = Offers.card(item, { tokenUnit: 'yi' });
  assert.match(html, /offer-model-details"><div[^>]+aria-label="匹配模型"/);
  assert.equal((html.match(/class="model-tag"/g) || []).length, 5);
  assert.doesNotMatch(html, /data-toggle-models|data-extra-model hidden/);
  assert.doesNotMatch(html, /<a[^>]*class="model-tag/);
});
test('按量卡片汇总模型档位，价格链接打开整个 API，零与未知保持语义', () => {
  const item = offer(),
    api = { ...item, plan: { ...item.plan, billingMode: 'payg' } };
  const html = Offers.card(api, { tokenUnit: 'B' });
  assert.match(html, /offer-price-note">估算/);
  assert.doesNotMatch(html, /&relation=|&model=/);
  assert.match(html, /无固定月额度/);
  assert.doesNotMatch(html, /offer-original-price/);
  assert.match(html, /aria-haspopup="dialog">价格与限制/);
  assert.doesNotMatch(html, /<details class="offer-models" open/);
  assert.match(html, /offer-summary-label">已知单价/);
  assert.doesNotMatch(html, />月额度 \/ B<\/th>/);
  const unknown = Offers.card({ ...api, cost: null }, { tokenUnit: 'yi' });
  assert.match(unknown, /按量计费/);
  assert.doesNotMatch(unknown, /offer-price-note/);
  assert.equal(Offers.quota(125, 'B', false), '0.125 B');
  assert.equal(Offers.quota(0, 'M', false), '0 M');
  assert.equal(Offers.quota('unlimited', 'yi', false), '不限量');
});

test('API 单价摘要保留零价、范围和未知，亿/M/B 仅转换展示', () => {
  const api = offer({
    plan: { slug: 'api', name: '按量 API', billingMode: 'payg' },
    cost: null,
    rows: [
      { slug: 'low', modelSlug: 'one', usage: { unitPriceCnyPerM: 0 } },
      { slug: 'high', modelSlug: 'two', usage: { unitPriceCnyPerM: 2 } },
    ],
  });
  for (const [unit, value] of [
    ['yi', '¥0～200 /亿'],
    ['M', '¥0～2 /M'],
    ['B', '¥0～2,000 /B'],
  ]) {
    const html = Offers.card(api, { tokenUnit: unit });
    assert.ok(html.includes(value));
    assert.match(html, /offer-summary-label">单价/);
  }
  const unknown = Offers.card(
    { ...api, rows: api.rows.map((row) => ({ ...row, usage: { unitPriceCnyPerM: null } })) },
    { tokenUnit: 'yi' }
  );
  assert.match(unknown, /aria-haspopup="dialog">价格与限制/);
  assert.match(unknown, /offer-summary-value">未知/);
});

test('按量多档位显示独立月支出和已知范围，不相加或掩盖未知费用', () => {
  const api = offer({
    plan: { slug: 'api', name: '按量 API', billingMode: 'payg' },
    cost: 0,
    apiEstimates: [
      { relationSlug: 'one-tier', cost: 0 },
      { relationSlug: 'two-tier', cost: 250 },
    ],
    costRange: { min: 0, max: 250, hasUnknown: false },
  });
  const s = { tokenUnit: 'B', monthlyTokenRange: { min: 1000 } };
  const html = Offers.card(api, s);
  assert.match(html, /¥0<wbr>～250/);
  assert.match(html, /估算范围/);
  assert.match(html, /月支出估算/);
  assert.match(html, /<td>¥0<\/td>/);
  assert.match(html, /<td>¥250<\/td>/);
  assert.match(html, /独立估算，费用不相加/);
  const partial = Offers.card(
    {
      ...api,
      apiEstimates: [
        { relationSlug: 'one-tier', cost: 0 },
        { relationSlug: 'two-tier', cost: null },
      ],
      costRange: { min: 0, max: 0, hasUnknown: true },
    },
    s
  );
  assert.match(partial, /已知费用估算/);
  assert.match(partial, /费用未知/);
  const unknown = Offers.card(
    {
      ...api,
      cost: null,
      costRange: null,
      apiEstimates: api.apiEstimates.map((x) => ({ ...x, cost: null })),
    },
    s
  );
  assert.match(unknown, /按量计费/);
  assert.match(unknown, /费用未知/);
  assert.doesNotMatch(unknown, /offer-price-note/);
});

test('按选择顺序对齐，区分未匹配与额度未知，精简版不显示统计行', () => {
  const item = offer();
  const models = [...item.models, { slug: 'three', name: '模型三' }];
  const html = Offers.card(item, { modelSlugs: ['two', 'three', 'one'], tokenUnit: 'yi' }, [],
    { modelBySlug: new Map(models.map(m => [m.slug, m])) }).split('<template>')[0];
  assert.match(html, /模型二.*未知.*模型三.*未匹配.*模型一.*0亿/);
  assert.doesNotMatch(html, /参考月额度|匹配.*款/);
});
test('仅谷时符合月用量时保留峰时对照并提示限制', () => {
  const item = offer();
  item.models.pop();
  const tiers = ['峰','谷'].map((timeTier,i) => ({modelSlug:'one', timeTier, usage:{monthlyTokenInM:100+i*200}}));
  item.rows = [tiers[1]];
  const html = Offers.card(item, { tokenUnit:'yi', monthlyTokenRange:{min:200} }, [],
    {relationsByPlanSlug:new Map([[item.plan.slug, tiers]])});
  assert.match(html, /muted.*峰.*1亿.*谷.*3亿.*仅谷时额度达标/);
});

test('公共套餐详情保留限制、窗口和价值，默认峰在谷前，标准在高速前', () => {
  const item = offer();
  item.plan.note = '仅限新购';
  item.rows = [{timeTier:'谷'}, {timeTier:'峰',serviceTier:'高速'}, {timeTier:'峰'}]
    .map((tier,i) => ({...item.rows[0], ...tier, slug:String(i),
      usage:{weeklyTokenInM:12, fiveHourTokenInM:2, monthlyTokenInM:100 + i}}));
  const html = Offers.card(item, {tokenUnit:'M'});
  assert.match(html, /5 小时 \/ M.*每周 \/ M.*月额度 \/ M.*价值倍数/);
  assert.match(html, /<tbody>.*>102<.*>101<.*>100</);
  assert.match(html, /仅限新购/);
});
